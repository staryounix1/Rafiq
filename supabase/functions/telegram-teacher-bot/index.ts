// Supabase Edge Function: telegram-teacher-bot
//
// Telegram webhook for 「مساعد الأستاذ الذكي」. Teachers are authorised by an
// active row in rafiq.teacher_bot_auth keyed by telegram_chat_id; each tool
// checks assigned_class_ids before reading or writing school data. Attendance
// and grade writes create parent_notifications for the child's parent.
//
// Required secrets: TELEGRAM_BOT_TOKEN, OPENAI_API_KEY, SUPABASE_URL and
// SUPABASE_SERVICE_ROLE_KEY (provided by Supabase), plus optional
// TELEGRAM_WEBHOOK_SECRET, TEACHER_BOT_MODEL, TEACHER_BOT_VISION_MODEL,
// TEACHER_BOT_TRANSCRIBE_MODEL.

import {
  ProviderError,
  chat,
  type AiMessage,
  type ToolCall,
  type ToolDef,
} from "../_shared/ai-providers.ts";
import {
  buildSchoolSheetPrompt,
  buildSystemPrompt,
  commandName,
  extractJsonObject,
  formatScore,
  isUuid,
  messageText,
  normalizeArabic,
  normalizeDate,
  normalizeStatus,
  parseNumber,
  statusLabel,
  todayInTimeZone,
  truncateTelegram,
  type AttendanceStatus,
  type ClassRow,
  type StudentRow,
  type TeacherBotAuth,
  type TelegramMessage,
  type TelegramUpdate,
} from "./core.ts";

const CORS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "content-type, x-telegram-bot-api-secret-token",
  "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
};

function envValue(name: string): string {
  try {
    return (Deno.env.get(name) ?? "").trim();
  } catch {
    return "";
  }
}

function json(status: number, payload: unknown): Response {
  return new Response(JSON.stringify(payload), {
    status,
    headers: { ...CORS, "Content-Type": "application/json" },
  });
}

function errorText(error: unknown): string {
  return error instanceof Error ? error.message : String(error);
}

function today(): string {
  const forced = normalizeDate(envValue("TEACHER_BOT_TODAY"));
  return forced ?? todayInTimeZone("Africa/Casablanca");
}

function requireSupabase(): { url: string; key: string } {
  const url = envValue("SUPABASE_URL").replace(/\/$/, "");
  const key = envValue("SUPABASE_SERVICE_ROLE_KEY") || envValue("SUPABASE_SECRET_KEY");
  if (!url || !key) throw new Error("supabase_not_configured");
  return { url, key };
}

async function supabase(path: string, init: RequestInit = {}): Promise<unknown> {
  const { url, key } = requireSupabase();
  const headers: Record<string, string> = {
    apikey: key,
    Authorization: `Bearer ${key}`,
    "Accept-Profile": "rafiq",
    "Content-Profile": "rafiq",
    ...(init.body ? { "Content-Type": "application/json" } : {}),
    ...((init.headers as Record<string, string> | undefined) ?? {}),
  };
  const response = await fetch(`${url}/rest/v1/${path}`, { ...init, headers });
  const text = await response.text();
  let data: unknown = null;
  if (text) {
    try {
      data = JSON.parse(text);
    } catch {
      data = text;
    }
  }
  if (!response.ok) {
    const detail =
      data && typeof data === "object" && "message" in data
        ? String((data as { message?: unknown }).message ?? "")
        : text;
    throw new Error(`supabase_error:${response.status}:${detail.slice(0, 180)}`);
  }
  return data;
}

function asArray<T>(value: unknown): T[] {
  return Array.isArray(value) ? (value as T[]) : [];
}

function stringIds(value: unknown): string[] {
  if (Array.isArray(value)) return value.filter(isUuid);
  if (typeof value === "string") {
    return value
      .replace(/^\{|\}$/g, "")
      .split(",")
      .map((part) => part.replace(/^"|"$/g, ""))
      .filter(isUuid);
  }
  return [];
}

async function loadAuth(chatId: number): Promise<TeacherBotAuth | null> {
  const rows = asArray<{
    teacher_id?: unknown;
    teacher_name?: unknown;
    assigned_class_ids?: unknown;
  }>(
    await supabase(
      `teacher_bot_auth?telegram_chat_id=eq.${chatId}&is_active=eq.true&select=teacher_id,teacher_name,assigned_class_ids&limit=1`,
    ),
  );
  const row = rows[0];
  if (!row || !isUuid(row.teacher_id)) return null;
  return {
    teacher_id: row.teacher_id,
    teacher_name: typeof row.teacher_name === "string" && row.teacher_name.trim() ? row.teacher_name.trim() : null,
    assigned_class_ids: stringIds(row.assigned_class_ids),
  };
}

async function loadClasses(auth: TeacherBotAuth): Promise<ClassRow[]> {
  if (!auth.assigned_class_ids.length) return [];
  const ids = auth.assigned_class_ids.join(",");
  return asArray<ClassRow>(
    await supabase(`classes?id=in.(${ids})&select=id,name,level_id,academic_year&order=name.asc`),
  );
}

async function loadRoster(classId: string): Promise<StudentRow[]> {
  return asArray<StudentRow>(
    await supabase(
      `class_students?class_id=eq.${classId}&select=student_id,student_name&order=student_name.asc`,
    ),
  );
}

async function resolveClass(auth: TeacherBotAuth, value: unknown): Promise<ClassRow | null> {
  const raw = String(value ?? "").trim();
  if (!raw) return null;
  const classes = await loadClasses(auth);
  const byId = classes.find((cls) => cls.id === raw);
  if (byId) return byId;
  const wanted = normalizeArabic(raw);
  return classes.find((cls) => normalizeArabic(cls.name) === wanted) ?? null;
}

async function rosterFor(classId: string): Promise<StudentRow[]> {
  return loadRoster(classId);
}

function classNotAssigned(value: unknown): Record<string, unknown> {
  return {
    ok: false,
    error: "class_not_assigned",
    message: `القسم «${String(value ?? "")}» غير مسند لهذا الأستاذ. اختر قسماً من قائمة أقسامك.`,
  };
}

const TOOLS: ToolDef[] = [
  {
    name: "list_classes",
    description: "اعرض الأقسام المسندة للأستاذ مع أسماء التلاميذ ومعرفاتهم.",
    parameters: { type: "object", additionalProperties: false, properties: {} },
  },
  {
    name: "list_students",
    description: "اعرض تلاميذ قسم مسند إلى الأستاذ.",
    parameters: {
      type: "object",
      additionalProperties: false,
      required: ["class_id"],
      properties: { class_id: { type: "string", description: "معرّف القسم من السياق" } },
    },
  },
  {
    name: "mark_attendance",
    description:
      "سجّل الحضور أو الغياب أو التأخر لتلاميذ قسم، وأرسل إشعار غياب لأولياء أمور الغائبين.",
    parameters: {
      type: "object",
      additionalProperties: false,
      required: ["class_id", "records"],
      properties: {
        class_id: { type: "string" },
        date: { type: "string", description: "YYYY-MM-DD، افتراضياً اليوم" },
        session_period: { type: "string", description: "الحصة أو الفترة، افتراضياً صباحي" },
        records: {
          type: "array",
          items: {
            type: "object",
            additionalProperties: false,
            required: ["student_id", "status"],
            properties: {
              student_id: { type: "string" },
              status: { type: "string", enum: ["absent", "late", "present"] },
            },
          },
        },
      },
    },
  },
  {
    name: "save_grades",
    description: "احفظ نقط تلاميذ قسم في فرض أو اختبار، وأرسل إشعار نقطة لأولياء أمورهم.",
    parameters: {
      type: "object",
      additionalProperties: false,
      required: ["class_id", "assessment_title", "grades"],
      properties: {
        class_id: { type: "string" },
        subject: { type: "string" },
        assessment_title: { type: "string" },
        max_score: { type: "number", description: "النقطة القصوى، افتراضياً 20" },
        date: { type: "string", description: "YYYY-MM-DD، افتراضياً اليوم" },
        grades: {
          type: "array",
          items: {
            type: "object",
            additionalProperties: false,
            required: ["student_id", "score"],
            properties: {
              student_id: { type: "string" },
              score: { type: "number" },
            },
          },
        },
      },
    },
  },
  {
    name: "get_parent_contacts",
    description: "اعرض أسماء وأرقام هواتف أولياء أمور تلاميذ قسم مسند إلى الأستاذ.",
    parameters: {
      type: "object",
      additionalProperties: false,
      required: ["class_id"],
      properties: { class_id: { type: "string" } },
    },
  },
];

async function toolListClasses(auth: TeacherBotAuth): Promise<unknown> {
  const classes = await loadClasses(auth);
  const result = [];
  for (const cls of classes) {
    const roster = await rosterFor(cls.id);
    result.push({ ...cls, students_count: roster.length });
  }
  return { ok: true, classes: result };
}

async function toolListStudents(auth: TeacherBotAuth, args: Record<string, unknown>): Promise<unknown> {
  const cls = await resolveClass(auth, args.class_id);
  if (!cls) return classNotAssigned(args.class_id);
  return { ok: true, class: cls, students: await rosterFor(cls.id) };
}

async function toolMarkAttendance(auth: TeacherBotAuth, args: Record<string, unknown>): Promise<unknown> {
  const cls = await resolveClass(auth, args.class_id);
  if (!cls) return classNotAssigned(args.class_id);
  const roster = await rosterFor(cls.id);
  const byId = new Map(roster.map((student) => [student.student_id, student.student_name]));
  const rawRecords = asArray<Record<string, unknown>>(args.records);
  const date = normalizeDate(args.date) ?? today();
  const sessionPeriod = String(args.session_period ?? "").trim() || "صباحي";
  const accepted = new Map<string, AttendanceStatus>();
  const rejected: string[] = [];

  for (const record of rawRecords) {
    const studentId = String(record?.student_id ?? "").trim();
    const status = normalizeStatus(record?.status);
    if (!status || !byId.has(studentId)) {
      rejected.push(studentId || "سجل بدون معرّف");
      continue;
    }
    accepted.set(studentId, status);
  }

  if (!accepted.size) {
    return {
      ok: false,
      error: "no_valid_records",
      message: "لم أجد أي تلميذ صحيح ضمن هذا القسم. تأكد من الأسماء أو المعرّفات ثم أعد المحاولة.",
      rejected,
    };
  }

  const rows = [...accepted.entries()].map(([studentId, status]) => ({
    class_id: cls.id,
    student_id: studentId,
    date,
    session_period: sessionPeriod,
    status,
    recorded_by: auth.teacher_id,
  }));

  await supabase("attendance_records?on_conflict=class_id,student_id,date,session_period", {
    method: "POST",
    headers: { Prefer: "resolution=merge-duplicates,return=representation" },
    body: JSON.stringify(rows),
  });

  const absentIds = rows.filter((row) => row.status === "absent").map((row) => row.student_id);
  let alertsSent = 0;
  if (absentIds.length) {
    const students = asArray<{ id: string; full_name?: string; parent_id?: string | null }>(
      await supabase(
        `student_accounts?id=in.(${absentIds.join(",")})&select=id,full_name,parent_id`,
      ),
    );
    const notifications = students
      .filter((student) => student.parent_id)
      .map((student) => {
        const name = student.full_name || byId.get(student.id) || "التلميذ";
        return {
          parent_id: student.parent_id,
          student_id: student.id,
          type: "attendance_alert",
          title: `تنبيه غياب: ${name}`,
          body:
            `تم تسجيل غياب ${name} في قسم ${cls.name} (${sessionPeriod}) بتاريخ ${date}. ` +
            "يرجى متابعة ابنكم/ابنتكم والتواصل مع الأستاذ عند الحاجة.",
        };
      });
    if (notifications.length) {
      await supabase("parent_notifications", {
        method: "POST",
        headers: { Prefer: "return=minimal" },
        body: JSON.stringify(notifications),
      });
      alertsSent = notifications.length;
    }
  }

  const statuses = { present: 0, absent: 0, late: 0 };
  for (const status of accepted.values()) statuses[status]++;
  return {
    ok: true,
    class_id: cls.id,
    class_name: cls.name,
    date,
    session_period: sessionPeriod,
    saved: rows.length,
    counts: statuses,
    alerts_sent: alertsSent,
    rejected,
    records: rows.map((row) => ({
      student_id: row.student_id,
      student_name: byId.get(row.student_id),
      status: row.status,
      status_label: statusLabel(row.status),
    })),
  };
}

async function toolSaveGrades(auth: TeacherBotAuth, args: Record<string, unknown>): Promise<unknown> {
  const cls = await resolveClass(auth, args.class_id);
  if (!cls) return classNotAssigned(args.class_id);
  const roster = await rosterFor(cls.id);
  const byId = new Map(roster.map((student) => [student.student_id, student.student_name]));
  const assessmentTitle = String(args.assessment_title ?? "").trim();
  const subject = String(args.subject ?? "").trim() || null;
  const maxScore = parseNumber(args.max_score) ?? 20;
  const date = normalizeDate(args.date) ?? today();

  if (!assessmentTitle) {
    return { ok: false, error: "assessment_title_missing", message: "حدد عنوان الفرض أو الاختبار أولاً." };
  }
  if (!(maxScore > 0) || maxScore > 1000) {
    return { ok: false, error: "invalid_max_score", message: "النقطة القصوى يجب أن تكون رقماً موجباً." };
  }

  const rawGrades = asArray<Record<string, unknown>>(args.grades);
  const accepted = new Map<string, number>();
  const rejected: string[] = [];
  for (const item of rawGrades) {
    const studentId = String(item?.student_id ?? "").trim();
    const score = parseNumber(item?.score);
    if (score === null || score < 0 || score > maxScore || !byId.has(studentId)) {
      rejected.push(studentId || "سطر بدون معرّف");
      continue;
    }
    accepted.set(studentId, Math.round(score * 100) / 100);
  }

  if (!accepted.size) {
    return {
      ok: false,
      error: "no_valid_grades",
      message: "لم أجد أي نقطة صحيحة ضمن هذا القسم. تأكد من الأسماء والنقط ثم أعد المحاولة.",
      rejected,
    };
  }

  const rows = [...accepted.entries()].map(([studentId, score]) => ({
    class_id: cls.id,
    student_id: studentId,
    subject,
    assessment_title: assessmentTitle,
    score,
    max_score: maxScore,
    date,
    recorded_by: auth.teacher_id,
  }));

  await supabase("student_grades?on_conflict=class_id,student_id,assessment_title,date", {
    method: "POST",
    headers: { Prefer: "resolution=merge-duplicates,return=representation" },
    body: JSON.stringify(rows),
  });

  const studentIds = rows.map((row) => row.student_id);
  const students = asArray<{ id: string; full_name?: string; parent_id?: string | null }>(
    await supabase(`student_accounts?id=in.(${studentIds.join(",")})&select=id,full_name,parent_id`),
  );
  const notifications = students
    .filter((student) => student.parent_id)
    .map((student) => {
      const name = student.full_name || byId.get(student.id) || "التلميذ";
      const score = accepted.get(student.id) ?? 0;
      return {
        parent_id: student.parent_id,
        student_id: student.id,
        type: "grade_alert",
        title: `تنبيه نقطة: ${name}`,
        body:
          `حصل ${name} على ${formatScore(score)}/${formatScore(maxScore)} في ${assessmentTitle}` +
          `${subject ? ` (${subject})` : ""} بتاريخ ${date}.`,
      };
    });

  let alertsSent = 0;
  if (notifications.length) {
    await supabase("parent_notifications", {
      method: "POST",
      headers: { Prefer: "return=minimal" },
      body: JSON.stringify(notifications),
    });
    alertsSent = notifications.length;
  }

  return {
    ok: true,
    class_id: cls.id,
    class_name: cls.name,
    assessment_title: assessmentTitle,
    subject,
    max_score: maxScore,
    date,
    saved: rows.length,
    alerts_sent: alertsSent,
    rejected,
    grades: rows.map((row) => ({
      student_id: row.student_id,
      student_name: byId.get(row.student_id),
      score: row.score,
      max_score: row.max_score,
    })),
  };
}

async function toolParentContacts(auth: TeacherBotAuth, args: Record<string, unknown>): Promise<unknown> {
  const cls = await resolveClass(auth, args.class_id);
  if (!cls) return classNotAssigned(args.class_id);
  const roster = await rosterFor(cls.id);
  if (!roster.length) return { ok: true, class_id: cls.id, class_name: cls.name, contacts: [] };

  const ids = roster.map((student) => student.student_id).join(",");
  const students = asArray<{ id: string; full_name?: string; parent_id?: string | null }>(
    await supabase(`student_accounts?id=in.(${ids})&select=id,full_name,parent_id`),
  );
  const parentIds = [...new Set(students.map((student) => student.parent_id).filter(isUuid))];
  const parents = parentIds.length
    ? asArray<{ id: string; full_name?: string; phone?: string | null; email?: string | null }>(
        await supabase(
          `parent_accounts?id=in.(${parentIds.join(",")})&select=id,full_name,phone,email`,
        ),
      )
    : [];
  const parentsById = new Map(parents.map((parent) => [parent.id, parent]));

  return {
    ok: true,
    class_id: cls.id,
    class_name: cls.name,
    contacts: students.map((student) => {
      const parent = student.parent_id ? parentsById.get(student.parent_id) : undefined;
      return {
        student_id: student.id,
        student_name: student.full_name || roster.find((r) => r.student_id === student.id)?.student_name,
        parent_name: parent?.full_name ?? null,
        phone: parent?.phone ?? null,
        email: parent?.email ?? null,
      };
    }),
  };
}

async function executeTool(call: ToolCall, auth: TeacherBotAuth): Promise<string> {
  let args: Record<string, unknown> = {};
  try {
    const parsed = JSON.parse(call.arguments || "{}");
    if (parsed && typeof parsed === "object" && !Array.isArray(parsed)) {
      args = parsed as Record<string, unknown>;
    }
  } catch {
    return JSON.stringify({ ok: false, error: "invalid_tool_arguments", message: "صيغة معطيات الأداة غير صالحة." });
  }

  try {
    let result: unknown;
    switch (call.name) {
      case "list_classes":
        result = await toolListClasses(auth);
        break;
      case "list_students":
        result = await toolListStudents(auth, args);
        break;
      case "mark_attendance":
        result = await toolMarkAttendance(auth, args);
        break;
      case "save_grades":
        result = await toolSaveGrades(auth, args);
        break;
      case "get_parent_contacts":
        result = await toolParentContacts(auth, args);
        break;
      default:
        result = { ok: false, error: "unknown_tool", message: `الأداة ${call.name} غير معروفة.` };
    }
    return JSON.stringify(result);
  } catch (error) {
    console.error(`teacher bot tool ${call.name} failed: ${errorText(error)}`);
    return JSON.stringify({ ok: false, error: "tool_failed", message: "تعذر تنفيذ العملية بسبب خطأ مؤقت." });
  }
}

async function runTeacherAgent(
  auth: TeacherBotAuth,
  classes: ClassRow[],
  rosters: Record<string, StudentRow[]>,
  userText: string,
): Promise<string> {
  const apiKey = envValue("OPENAI_API_KEY");
  if (!apiKey) {
    return "مفتاح الذكاء الاصطناعي غير مهيأ على الخادم. أضف OPENAI_API_KEY إلى أسرار الدالة ثم أعد المحاولة.";
  }
  const model = envValue("TEACHER_BOT_MODEL") || "gpt-4o-mini";
  const messages: AiMessage[] = [
    {
      role: "system",
      content: buildSystemPrompt({
        teacherName: auth.teacher_name || "الأستاذ(ة)",
        classes,
        rosters,
        today: today(),
      }),
    },
    { role: "user", content: userText },
  ];

  for (let step = 0; step < 6; step++) {
    const result = await chat({
      provider: "openai",
      apiKey,
      model,
      messages,
      tools: TOOLS,
      maxTokens: 900,
      timeoutMs: 45_000,
    });

    if (!result.toolCalls.length) {
      return result.content.trim() || "تم. هل تحتاج شيئاً آخر؟";
    }

    messages.push({ role: "assistant", content: result.content || null, toolCalls: result.toolCalls });
    for (const call of result.toolCalls) {
      const output = await executeTool(call, auth);
      messages.push({ role: "tool", toolCallId: call.id, name: call.name, content: output });
    }
  }

  return "تعذر إكمال الطلب في الوقت المحدد. حاول مرة أخرى برسالة أقصر.";
}

function bytesToBase64(bytes: Uint8Array): string {
  let binary = "";
  const chunk = 0x8000;
  for (let offset = 0; offset < bytes.length; offset += chunk) {
    binary += String.fromCharCode(...bytes.subarray(offset, offset + chunk));
  }
  return btoa(binary);
}

async function downloadTelegramFile(fileId: string): Promise<Uint8Array> {
  const token = envValue("TELEGRAM_BOT_TOKEN");
  if (!token) throw new Error("telegram_token_missing");

  const fileInfoResponse = await fetch(
    `https://api.telegram.org/bot${token}/getFile?file_id=${encodeURIComponent(fileId)}`,
  );
  if (!fileInfoResponse.ok) throw new Error(`telegram_get_file_failed:${fileInfoResponse.status}`);
  const fileInfo = (await fileInfoResponse.json()) as { ok?: boolean; result?: { file_path?: string } };
  const filePath = fileInfo?.result?.file_path;
  if (!fileInfo.ok || !filePath) throw new Error("telegram_file_path_missing");

  const download = await fetch(`https://api.telegram.org/file/bot${token}/${filePath}`);
  if (!download.ok) throw new Error(`telegram_download_failed:${download.status}`);
  const bytes = new Uint8Array(await download.arrayBuffer());
  if (!bytes.length) throw new Error("telegram_file_empty");
  return bytes;
}

async function extractSchoolSheet(fileId: string, caption: string): Promise<Record<string, unknown>> {
  const apiKey = envValue("OPENAI_API_KEY");
  if (!apiKey) throw new Error("ai_key_missing");
  const bytes = await downloadTelegramFile(fileId);

  const model = envValue("TEACHER_BOT_VISION_MODEL") || "gpt-4o-mini";
  const response = await fetch("https://api.openai.com/v1/chat/completions", {
    method: "POST",
    headers: { Authorization: `Bearer ${apiKey}`, "Content-Type": "application/json" },
    body: JSON.stringify({
      model,
      messages: [
        {
          role: "user",
          content: [
            { type: "text", text: buildSchoolSheetPrompt(caption) },
            {
              type: "image_url",
              image_url: { url: `data:image/jpeg;base64,${bytesToBase64(bytes)}` },
            },
          ],
        },
      ],
      max_tokens: 1600,
      response_format: { type: "json_object" },
    }),
  });
  if (!response.ok) throw new Error(`vision_failed:${response.status}`);
  const payload = (await response.json()) as {
    choices?: { message?: { content?: string | null } }[];
  };
  const content = payload?.choices?.[0]?.message?.content;
  const parsed = extractJsonObject(String(content ?? ""));
  if (!parsed) throw new Error("vision_invalid_json");
  return parsed;
}

async function transcribeVoice(fileId: string, mimeType: string | undefined): Promise<string> {
  const apiKey = envValue("OPENAI_API_KEY");
  if (!apiKey) throw new Error("ai_key_missing");
  const bytes = await downloadTelegramFile(fileId);
  const mime = mimeType || "audio/ogg";
  const extension = mime.includes("wav") ? "wav" : mime.includes("mp4") || mime.includes("m4a") ? "m4a" : "ogg";
  const model = envValue("TEACHER_BOT_TRANSCRIBE_MODEL") || "gpt-4o-mini-transcribe";

  const form = new FormData();
  form.append("file", new Blob([bytes], { type: mime }), `voice.${extension}`);
  form.append("model", model);
  form.append("language", "ar");
  const response = await fetch("https://api.openai.com/v1/audio/transcriptions", {
    method: "POST",
    headers: { Authorization: `Bearer ${apiKey}` },
    body: form,
  });
  if (!response.ok) throw new Error(`transcription_failed:${response.status}`);
  const payload = (await response.json()) as { text?: string };
  return String(payload?.text ?? "").trim();
}

type InlineButton = { text: string; callback_data: string };

async function sendTelegram(chatId: number, text: string, buttons?: InlineButton[][]): Promise<boolean> {
  const token = envValue("TELEGRAM_BOT_TOKEN");
  if (!token) {
    console.error("TELEGRAM_BOT_TOKEN is not configured");
    return false;
  }
  const payload: Record<string, unknown> = { chat_id: chatId, text: truncateTelegram(text) };
  if (buttons?.length) payload.reply_markup = { inline_keyboard: buttons };
  const response = await fetch(`https://api.telegram.org/bot${token}/sendMessage`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });
  if (!response.ok) {
    console.error(`telegram sendMessage failed: ${response.status}`);
    return false;
  }
  return true;
}

const REPLY_BUTTONS: InlineButton[][] = [
  [
    { text: "أقسامي", callback_data: "classes" },
    { text: "المساعدة", callback_data: "help" },
  ],
];

async function sendAgentReply(chatId: number, text: string): Promise<void> {
  await sendTelegram(chatId, text, REPLY_BUTTONS);
}

function classCounts(classes: ClassRow[], rosters: Record<string, StudentRow[]>): string {
  if (!classes.length) return "لا توجد أقسام مسندة لحسابك بعد.";
  return classes
    .map((cls) => `• ${cls.name} — ${(rosters[cls.id] ?? []).length} تلميذاً`)
    .join("\n");
}

function welcomeText(
  auth: TeacherBotAuth,
  classes: ClassRow[],
  rosters: Record<string, StudentRow[]>,
): string {
  return (
    `مرحباً ${auth.teacher_name || "أستاذ(ة)"} 👋\n` +
    "أنا «مساعد الأستاذ الذكي» في رفيق.\n\n" +
    `أقسامك:\n${classCounts(classes, rosters)}\n\n` +
    "يمكنك أن تطلب مني:\n" +
    "• تسجيل الغياب أو الحضور أو التأخر لتلاميذ قسم.\n" +
    "• إدخال نقط فرض أو اختبار وإرسال تنبيهات لأولياء الأمور.\n" +
    "• إرسال صورة ورقة نقط أو ورقة حضور/غياب وسأستخرج البيانات وأطابقها مع أسماء التلاميذ.\n" +
    "• إرسال رسالة صوتية وسأفرّغها وأعالج طلبك.\n" +
    "• الاستفسار عن أرقام هواتف أولياء الأمور.\n\n" +
    "اكتب /help لعرض الأوامر."
  );
}

async function handleMessage(msg: TelegramMessage, update: TelegramUpdate): Promise<void> {
  void update;
  const chatId = msg.chat?.id;
  if (!chatId) return;

  try {
    const auth = await loadAuth(chatId);
    if (!auth) {
      await sendTelegram(
        chatId,
        "مرحباً بك في منصة رفيق. حساب تيليغرام هذا غير مفعل كأستاذ معتمد. يرجى ربطه من لوحة التحكم.\n" +
          `معرّف المحادثة: ${chatId}`,
      );
      return;
    }

    const text = messageText(msg);
    const command = commandName(text);
    const normalized = normalizeArabic(text);
    const classes = await loadClasses(auth);
    const rosters: Record<string, StudentRow[]> = {};
    for (const cls of classes) rosters[cls.id] = await rosterFor(cls.id);

    if (command === "start" || normalized === "ابدأ" || normalized === "بدء") {
      await sendTelegram(chatId, welcomeText(auth, classes, rosters));
      return;
    }
    if (command === "classes" || normalized === "اقسامي") {
      await sendTelegram(chatId, `أقسامك المسندة:\n${classCounts(classes, rosters)}`);
      return;
    }
    if (command === "help" || normalized === "مساعده" || command === "help@") {
      await sendTelegram(
        chatId,
        "الأوامر المتاحة:\n" +
          "/start — بدء المحادثة وعرض أقسامك\n" +
          "/classes — عرض أقسامك\n" +
          "/help — هذه المساعدة\n\n" +
          "أو اكتب طلبك مباشرة، مثلاً: «سجّل غياب أنوار اليوم في الحصة الثانية» أو «أدخل نقط الفرض الأول: أنوار 17.5، أناس 14»، أو أرسل صورة ورقة نقط أو ورقة حضور/غياب، أو أرسل رسالة صوتية.",
      );
      return;
    }

    if (msg.photo?.length) {
      const photo = msg.photo[msg.photo.length - 1];
      const fileId = photo?.file_id;
      if (!fileId) {
        await sendTelegram(chatId, "تعذر قراءة الصورة. أعد إرسالها من فضلك.");
        return;
      }
      await sendTelegram(chatId, "جارٍ قراءة الورقة…");
      try {
        const extracted = await extractSchoolSheet(fileId, msg.caption ?? "");
        const rows = asArray<Record<string, unknown>>(extracted.rows);
        const declared = String(extracted.sheet_type ?? "").toLowerCase();
        const hasStatus = rows.some((row) => normalizeStatus(row.status) !== null);
        const hasScore = rows.some((row) => parseNumber(row.score) !== null);
        const sheetType =
          declared === "attendance" || declared === "grades"
            ? declared
            : hasStatus
              ? "attendance"
              : hasScore
                ? "grades"
                : "unknown";
        if (!rows.length || sheetType === "unknown") {
          const note = typeof extracted.note === "string" && extracted.note.trim() ? `\n${extracted.note.trim()}` : "";
          await sendTelegram(
            chatId,
            `لم أتمكن من العثور على أسماء أو نقط واضحة في الصورة. أرسل صورة أوضح أو أدخل البيانات نصاً.${note}`,
          );
          return;
        }
        const instruction =
          sheetType === "attendance"
            ? "أرسل الأستاذ صورة ورقة حضور/غياب. طابق الأسماء مع تلاميذ الأقسام المسندة إليك، ثم استدعِ mark_attendance بعد تحديد القسم والتاريخ والحصة. اعتبر التلميذ غائباً إن ورد دون حالة أخرى. إن كان اسم غير واضح أو ينطبق على أكثر من تلميذ أو كان القسم أو الحصة غير محدد فاسأل الأستاذ قبل الحفظ."
            : "أرسل الأستاذ صورة ورقة نقط. طابق الأسماء مع تلاميذ الأقسام المسندة إليك، ثم استدعِ save_grades بعد تحديد القسم وعنوان الفرض. إن كان اسم غير واضح أو ينطبق على أكثر من تلميذ أو كان القسم غير محدد فاسأل الأستاذ قبل الحفظ.";
        const userText =
          `أرسل الأستاذ صورة ورقة (النوع: ${sheetType}). هذه البيانات المستخرجة منها:\n` +
          `${JSON.stringify(extracted)}\n` +
          `تعليق الأستاذ على الصورة: ${msg.caption?.trim() || "بدون تعليق"}\n` +
          instruction;
        const reply = await runTeacherAgent(auth, classes, rosters, userText);
        await sendAgentReply(chatId, reply);
      } catch (error) {
        const message = errorText(error);
        if (message === "ai_key_missing") {
          await sendTelegram(chatId, "مفتاح الذكاء الاصطناعي غير مهيأ على الخادم. أضف OPENAI_API_KEY إلى أسرار الدالة ثم أعد المحاولة.");
        } else {
          console.error(`teacher bot photo failed: ${message}`);
          await sendTelegram(chatId, "تعذر قراءة الصورة الآن. حاول مرة أخرى أو أدخل البيانات نصاً.");
        }
      }
      return;
    }

    const voice = msg.voice ?? msg.audio;
    if (voice?.file_id) {
      await sendTelegram(chatId, "جارٍ تفريغ الرسالة الصوتية…");
      try {
        const transcript = await transcribeVoice(voice.file_id, voice.mime_type);
        if (!transcript) {
          await sendTelegram(chatId, "لم أتمكن من تفريغ الرسالة الصوتية. أعد إرسالها بصوت أوضح أو اكتب طلبك نصاً.");
          return;
        }
        const reply = await runTeacherAgent(
          auth,
          classes,
          rosters,
          `رسالة صوتية من الأستاذ (تفريغ آلي):\n${transcript}`,
        );
        await sendAgentReply(chatId, reply);
      } catch (error) {
        const message = errorText(error);
        if (message === "ai_key_missing") {
          await sendTelegram(chatId, "مفتاح الذكاء الاصطناعي غير مهيأ على الخادم. أضف OPENAI_API_KEY إلى أسرار الدالة ثم أعد المحاولة.");
        } else {
          console.error(`teacher bot voice failed: ${message}`);
          await sendTelegram(chatId, "تعذر تفريغ الرسالة الصوتية الآن. حاول مرة أخرى أو اكتب طلبك نصاً.");
        }
      }
      return;
    }

    if (!text) {
      await sendTelegram(chatId, "أرسل رسالة نصية أو صوتية أو صورة ورقة نقط أو حضور/غياب حتى أتمكن من مساعدتك.");
      return;
    }

    try {
      const reply = await runTeacherAgent(auth, classes, rosters, text);
      await sendAgentReply(chatId, reply);
    } catch (error) {
      console.error(`teacher bot agent failed: ${errorText(error)}`);
      if (error instanceof ProviderError && (error.kind === "key" || error.kind === "quota")) {
        await sendTelegram(chatId, "خدمة الذكاء الاصطناعي غير متاحة حالياً بسبب إعداد المفتاح. تواصل مع الإدارة.");
      } else {
        await sendTelegram(chatId, "تعذر إكمال طلبك الآن. حاول مرة أخرى بعد قليل.");
      }
    }
  } catch (error) {
    console.error(`teacher bot update failed: ${errorText(error)}`);
    try {
      await sendTelegram(chatId, "حدث خطأ مؤقت أثناء معالجة رسالتك. حاول مرة أخرى بعد قليل.");
    } catch {
      // Nothing else can be done if Telegram itself is unreachable.
    }
  }
}

async function handleCallbackQuery(
  query: NonNullable<TelegramUpdate["callback_query"]>,
  update: TelegramUpdate,
): Promise<void> {
  const token = envValue("TELEGRAM_BOT_TOKEN");
  if (token && query.id) {
    try {
      await fetch(`https://api.telegram.org/bot${token}/answerCallbackQuery`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ callback_query_id: query.id }),
      });
    } catch (error) {
      console.error(`telegram answerCallbackQuery failed: ${errorText(error)}`);
    }
  }
  const chatId = query.message?.chat?.id;
  const action = String(query.data ?? "").trim().replace(/^\//, "");
  if (!chatId || (action !== "classes" && action !== "help")) return;
  await handleMessage({ chat: { id: chatId, type: "private" }, from: query.from, text: `/${action}` }, update);
}

Deno.serve(async (req: Request): Promise<Response> => {
  if (req.method === "OPTIONS") return new Response(null, { status: 204, headers: CORS });
  if (req.method === "GET") return json(200, { ok: true, service: "telegram-teacher-bot" });
  if (req.method !== "POST") return json(405, { ok: false, error: "method_not_allowed" });

  const webhookSecret = envValue("TELEGRAM_WEBHOOK_SECRET");
  if (webhookSecret) {
    const received = req.headers.get("x-telegram-bot-api-secret-token") ?? "";
    if (received !== webhookSecret) return json(401, { ok: false, error: "unauthorized" });
  }

  let update: TelegramUpdate;
  try {
    update = (await req.json()) as TelegramUpdate;
  } catch {
    return json(400, { ok: false, error: "invalid_json" });
  }

  if (update?.callback_query) await handleCallbackQuery(update.callback_query, update);
  else if (update?.message) await handleMessage(update.message, update);
  return json(200, { ok: true });
});
