// Drives the real telegram-teacher-bot handler with stubbed Telegram,
// Supabase and OpenAI endpoints. Run with:
//   node --test supabase/functions/telegram-teacher-bot/index.test.mjs
import { test, beforeEach } from "node:test";
import assert from "node:assert/strict";

let handler = null;
const env = {
  SUPABASE_URL: "https://db.local",
  SUPABASE_SERVICE_ROLE_KEY: "service-key",
  TELEGRAM_BOT_TOKEN: "123456:TEST-TOKEN",
  TELEGRAM_WEBHOOK_SECRET: "hook-secret",
  OPENAI_API_KEY: "sk-test",
  TEACHER_BOT_TODAY: "2026-12-20",
  TEACHER_BOT_MODEL: "gpt-4o-mini",
  TEACHER_BOT_VISION_MODEL: "gpt-4o-mini",
};

globalThis.Deno = {
  env: { get: (key) => env[key], set: () => {} },
  serve: (served) => {
    handler = served;
  },
};

const C1 = "11111111-1111-4111-8111-111111111111";
const C2 = "22222222-2222-4222-8222-222222222222";
const T1 = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa";
const T2 = "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb";
const S1 = "33333333-3333-4333-8333-333333333331";
const S2 = "33333333-3333-4333-8333-333333333332";
const S3 = "33333333-3333-4333-8333-333333333333";
const P1 = "55555555-5555-4555-8555-555555555551";
const P2 = "55555555-5555-4555-8555-555555555552";
const P3 = "55555555-5555-4555-8555-555555555553";

const authRows = [
  { teacher_id: T1, telegram_chat_id: 555, teacher_name: "الأستاذ عمر", assigned_class_ids: [C1], is_active: true },
  { teacher_id: T2, telegram_chat_id: 666, teacher_name: "الأستاذة سلمى", assigned_class_ids: [C2], is_active: true },
];
const classes = [
  { id: C1, name: "الأولى إعدادي 1", level_id: "level-1", academic_year: "2026-2027" },
  { id: C2, name: "الأولى إعدادي 2", level_id: "level-1", academic_year: "2026-2027" },
];
const rosters = {
  [C1]: [
    { student_id: S1, student_name: "أنوار العمراني" },
    { student_id: S2, student_name: "أناس العمراني" },
  ],
  [C2]: [{ student_id: S3, student_name: "طفل القسم الثاني" }],
};
const studentAccounts = [
  { id: S1, full_name: "أنوار العمراني", parent_id: P1 },
  { id: S2, full_name: "أناس العمراني", parent_id: P2 },
  { id: S3, full_name: "طفل القسم الثاني", parent_id: P3 },
];
const parentAccounts = [
  { id: P1, full_name: "والد أنوار", phone: "0600000001", email: "p1@test.local" },
  { id: P2, full_name: "والد أناس", phone: "0600000002", email: "p2@test.local" },
  { id: P3, full_name: "والد القسم الثاني", phone: "0600000003", email: "p3@test.local" },
];

const state = {
  sent: [],
  telegramCalls: [],
  openaiQueue: [],
  openaiCalls: [],
  visionReply: null,
  transcript: "",
  transcriptionCalls: [],
  attendance: [],
  grades: [],
  notifications: [],
  supabase: [],
};

const json = (status, payload) =>
  new Response(JSON.stringify(payload), { status, headers: { "content-type": "application/json" } });

function resetState() {
  state.sent = [];
  state.telegramCalls = [];
  state.openaiQueue = [];
  state.openaiCalls = [];
  state.visionReply = null;
  state.transcript = "";
  state.transcriptionCalls = [];
  state.attendance = [];
  state.grades = [];
  state.notifications = [];
  state.supabase = [];
}

function inFilter(searchParams, key) {
  const raw = searchParams.get(key) ?? "";
  const match = raw.match(/^in\.\(([^)]*)\)$/);
  return match ? match[1].split(",").filter(Boolean) : null;
}

function eqFilter(searchParams, key) {
  const raw = searchParams.get(key) ?? "";
  return raw.startsWith("eq.") ? raw.slice(3) : null;
}

globalThis.fetch = async (url, init = {}) => {
  const href = String(url);
  const method = (init.method ?? "GET").toUpperCase();
  let body = null;
  if (init.body) {
    try {
      body = JSON.parse(init.body);
    } catch {
      body = init.body;
    }
  }

  if (href.startsWith("https://db.local/rest/v1/")) {
    const parsed = new URL(href);
    const table = parsed.pathname.split("/").pop();
    state.supabase.push({ table, method, query: parsed.search, body });
    if (table === "teacher_bot_auth") {
      const chatId = Number(eqFilter(parsed.searchParams, "telegram_chat_id"));
      return json(200, authRows.filter((row) => row.telegram_chat_id === chatId && row.is_active));
    }
    if (table === "classes") {
      const ids = inFilter(parsed.searchParams, "id");
      return json(200, ids ? classes.filter((row) => ids.includes(row.id)) : classes);
    }
    if (table === "class_students") {
      const classId = eqFilter(parsed.searchParams, "class_id");
      return json(200, rosters[classId] ?? []);
    }
    if (table === "student_accounts") {
      const ids = inFilter(parsed.searchParams, "id") ?? [];
      return json(200, studentAccounts.filter((row) => ids.includes(row.id)));
    }
    if (table === "parent_accounts") {
      const ids = inFilter(parsed.searchParams, "id") ?? [];
      return json(200, parentAccounts.filter((row) => ids.includes(row.id)));
    }
    if (table === "attendance_records" && method === "POST") {
      assert.match(parsed.search, /on_conflict=class_id%2Cstudent_id%2Cdate%2Csession_period|on_conflict=class_id,student_id,date,session_period/);
      state.attendance.push(...body);
      return json(201, body);
    }
    if (table === "student_grades" && method === "POST") {
      assert.match(parsed.search, /on_conflict=/);
      state.grades.push(...body);
      return json(201, body);
    }
    if (table === "parent_notifications" && method === "POST") {
      state.notifications.push(...body);
      return new Response("", { status: 201 });
    }
    return json(200, []);
  }

  if (href.startsWith("https://api.telegram.org/")) {
    state.telegramCalls.push({ href, method, body });
    if (href.includes("/sendMessage")) {
      state.sent.push(body);
      return json(200, { ok: true, result: { message_id: state.sent.length } });
    }
    if (href.includes("/answerCallbackQuery")) {
      return json(200, { ok: true, result: true });
    }
    if (href.includes("/getFile")) {
      return json(200, { ok: true, result: { file_path: "photos/grade-sheet.jpg" } });
    }
    if (href.includes("/file/bot")) {
      return new Response(new Uint8Array([0xff, 0xd8, 0xff, 0xd9]), { status: 200 });
    }
    return json(404, { ok: false });
  }

  if (href === "https://api.openai.com/v1/audio/transcriptions") {
    state.transcriptionCalls.push(body);
    return json(200, { text: state.transcript });
  }

  if (href === "https://api.openai.com/v1/chat/completions") {
    state.openaiCalls.push(body);
    const content = body?.messages?.[0]?.content;
    if (Array.isArray(content)) {
      return json(200, { choices: [{ message: { content: JSON.stringify(state.visionReply ?? { rows: [] }) } }] });
    }
    const next = state.openaiQueue.shift();
    if (!next) return json(500, { error: { message: "no scripted OpenAI reply" } });
    return json(200, { choices: [{ message: next }] });
  }

  throw new Error(`unexpected fetch ${method} ${href}`);
};

await import("./index.ts");

function toolCall(name, args, id = "call_1") {
  return {
    content: null,
    tool_calls: [{ id, type: "function", function: { name, arguments: JSON.stringify(args) } }],
  };
}

function updateRequest(text, { chatId = 555, extra = {}, secret = "hook-secret" } = {}) {
  return new Request("https://fn.local/telegram-teacher-bot", {
    method: "POST",
    headers: { "content-type": "application/json", "x-telegram-bot-api-secret-token": secret },
    body: JSON.stringify({
      update_id: 1,
      message: {
        message_id: 10,
        date: 1797760000,
        chat: { id: chatId, type: "private" },
        from: { id: chatId, first_name: "Test" },
        ...(text !== null ? { text } : {}),
        ...extra,
      },
    }),
  });
}

beforeEach(() => resetState());

test("GET health and webhook secret check", async () => {
  const health = await handler(new Request("https://fn.local/", { method: "GET" }));
  assert.equal(health.status, 200);
  assert.deepEqual(await health.json(), { ok: true, service: "telegram-teacher-bot" });

  const response = await handler(updateRequest("/start", { secret: "wrong" }));
  assert.equal(response.status, 401);
  assert.equal(state.sent.length, 0);
  assert.equal(state.openaiCalls.length, 0);
});

test("unauthenticated chat is told it is not enabled and gets its chat id", async () => {
  const response = await handler(updateRequest("/start", { chatId: 777 }));
  assert.equal(response.status, 200);
  assert.equal(state.sent.length, 1);
  assert.match(state.sent[0].text, /مرحباً بك في منصة رفيق\. حساب تيليغرام هذا غير مفعل كأستاذ معتمد\. يرجى ربطه من لوحة التحكم\./);
  assert.match(state.sent[0].text, /777/);
  assert.equal(state.openaiCalls.length, 0);
});

test("authorized /start greets the teacher with only assigned classes", async () => {
  const response = await handler(updateRequest("/start"));
  assert.equal(response.status, 200);
  assert.equal(state.sent.length, 1);
  assert.match(state.sent[0].text, /الأستاذ عمر/);
  assert.match(state.sent[0].text, /الأولى إعدادي 1/);
  assert.doesNotMatch(state.sent[0].text, /الأولى إعدادي 2/);
  assert.equal(state.openaiCalls.length, 0);
});

test("attendance tool call upserts records and alerts only absent students' parents", async () => {
  state.openaiQueue.push(
    toolCall("mark_attendance", {
      class_id: C1,
      session_period: "الحصة الثانية",
      records: [
        { student_id: S1, status: "absent" },
        { student_id: S2, status: "present" },
      ],
    }),
    { content: "تم تسجيل غياب أنوار وحضور أناس، وأُرسل إشعار لولي أمر أنوار." },
  );

  const response = await handler(updateRequest("سجّل غياب أنوار وحضور أناس في الحصة الثانية"));
  assert.equal(response.status, 200);
  assert.equal(state.attendance.length, 2);
  assert.deepEqual(
    state.attendance.map((row) => [row.student_id, row.status, row.date, row.session_period, row.recorded_by]),
    [
      [S1, "absent", "2026-12-20", "الحصة الثانية", T1],
      [S2, "present", "2026-12-20", "الحصة الثانية", T1],
    ],
  );
  assert.equal(state.notifications.length, 1);
  assert.equal(state.notifications[0].parent_id, P1);
  assert.equal(state.notifications[0].student_id, S1);
  assert.equal(state.notifications[0].type, "attendance_alert");
  assert.match(state.notifications[0].title, /أنوار العمراني/);
  assert.match(state.notifications[0].body, /الحصة الثانية/);
  assert.match(state.sent.at(-1).text, /إشعار/);

  const secondCall = state.openaiCalls[1];
  const toolMessage = secondCall.messages.find((message) => message.role === "tool");
  const toolOutput = JSON.parse(toolMessage.content);
  assert.equal(toolOutput.ok, true);
  assert.equal(toolOutput.alerts_sent, 1);
  assert.equal(toolOutput.counts.absent, 1);
  assert.equal(toolOutput.counts.present, 1);
});

test("tools refuse a class that is not assigned to the teacher", async () => {
  state.openaiQueue.push(
    toolCall("mark_attendance", {
      class_id: C2,
      records: [{ student_id: S3, status: "absent" }],
    }),
    { content: "هذا القسم غير مسند إليك، لذلك لم أسجّل أي غياب." },
  );

  await handler(updateRequest("سجّل غياب طفل القسم الثاني"));
  assert.equal(state.attendance.length, 0);
  assert.equal(state.notifications.length, 0);
  const toolMessage = state.openaiCalls[1].messages.find((message) => message.role === "tool");
  assert.equal(JSON.parse(toolMessage.content).error, "class_not_assigned");
  assert.match(state.sent.at(-1).text, /غير مسند/);
});

test("grades tool call saves grades and sends grade alerts to parents", async () => {
  state.openaiQueue.push(
    toolCall("save_grades", {
      class_id: C1,
      subject: "الرياضيات",
      assessment_title: "الفرض الأول",
      grades: [
        { student_id: S1, score: 17.5 },
        { student_id: S2, score: 14 },
      ],
    }),
    { content: "حفظت نقطة الفرض الأول وأرسلت تنبيهين لأولياء الأمور." },
  );

  await handler(updateRequest("أدخل نقط الفرض الأول في الرياضيات: أنوار 17.5 وأناس 14"));
  assert.equal(state.grades.length, 2);
  assert.deepEqual(
    state.grades.map((row) => [row.student_id, row.score, row.max_score, row.assessment_title, row.subject]),
    [
      [S1, 17.5, 20, "الفرض الأول", "الرياضيات"],
      [S2, 14, 20, "الفرض الأول", "الرياضيات"],
    ],
  );
  assert.equal(state.notifications.length, 2);
  assert.ok(state.notifications.every((row) => row.type === "grade_alert"));
  assert.match(state.notifications[0].title, /تنبيه نقطة/);
  assert.match(state.notifications[0].body, /17\.5\/20/);
  assert.match(state.notifications[1].body, /14\/20/);
  assert.match(state.sent.at(-1).text, /تنبيهين/);
});

test("parent contacts tool returns phones only for students of an assigned class", async () => {
  state.openaiQueue.push(toolCall("get_parent_contacts", { class_id: C1 }), { content: "هذه أرقام أولياء الأمور." });
  await handler(updateRequest("أعطني أرقام أولياء أمور القسم"));
  const toolMessage = state.openaiCalls[1].messages.find((message) => message.role === "tool");
  const output = JSON.parse(toolMessage.content);
  assert.equal(output.ok, true);
  assert.deepEqual(
    output.contacts.map((row) => [row.student_name, row.phone]),
    [
      ["أنوار العمراني", "0600000001"],
      ["أناس العمراني", "0600000002"],
    ],
  );
  assert.ok(!JSON.stringify(output).includes("0600000003"));
});

test("photo message extracts grade-sheet JSON with Vision then lets the agent save grades", async () => {
  state.visionReply = {
    sheet_type: "grades",
    assessment_title: "الفرض الأول",
    subject: "الرياضيات",
    max_score: 20,
    rows: [{ name: "أنوار العمراني", score: 16 }],
  };
  state.openaiQueue.push(
    toolCall("save_grades", {
      class_id: C1,
      subject: "الرياضيات",
      assessment_title: "الفرض الأول",
      grades: [{ student_id: S1, score: 16 }],
    }),
    { content: "استخرجت نقطة أنوار 16/20 من الصورة وحفظتها." },
  );

  const response = await handler(
    updateRequest(null, {
      extra: {
        caption: "الفرض الأول رياضيات",
        photo: [
          { file_id: "small-photo", width: 90, height: 90 },
          { file_id: "large-photo", width: 900, height: 1200 },
        ],
      },
    }),
  );
  assert.equal(response.status, 200);
  assert.equal(state.sent[0].text, "جارٍ قراءة الورقة…");
  assert.ok(state.telegramCalls.some((call) => call.href.includes("getFile?file_id=large-photo")));

  const visionCall = state.openaiCalls[0];
  assert.ok(Array.isArray(visionCall.messages[0].content));
  assert.match(visionCall.messages[0].content[1].image_url.url, /^data:image\/jpeg;base64,/);
  assert.match(visionCall.messages[0].content[0].text, /الفرض الأول رياضيات/);

  const agentCall = state.openaiCalls[1];
  assert.match(agentCall.messages[1].content, /أنوار العمراني/);
  assert.equal(state.grades.length, 1);
  assert.equal(state.grades[0].score, 16);
  assert.equal(state.notifications.length, 1);
  assert.equal(state.notifications[0].type, "grade_alert");
  assert.match(state.sent.at(-1).text, /16\/20/);
});

test("unreadable photo gets a clear fallback without saving anything", async () => {
  state.visionReply = { sheet_type: "unknown", rows: [], note: "الصورة غير واضحة" };
  await handler(
    updateRequest(null, { extra: { photo: [{ file_id: "blurry-photo" }] } }),
  );
  assert.equal(state.grades.length, 0);
  assert.equal(state.notifications.length, 0);
  assert.match(state.sent.at(-1).text, /لم أتمكن من العثور على أسماء أو نقط واضحة/);
  assert.match(state.sent.at(-1).text, /الصورة غير واضحة/);
});

test("attendance sheet photo lets the agent mark absences and alert parents", async () => {
  state.visionReply = {
    sheet_type: "attendance",
    rows: [{ name: "أنوار العمراني", status: "absent" }],
  };
  state.openaiQueue.push(
    toolCall("mark_attendance", {
      class_id: C1,
      session_period: "الحصة الثانية",
      records: [{ student_id: S1, status: "absent" }],
    }),
    { content: "✅ تم تسجيل الحضور بنجاح!" },
  );

  await handler(
    updateRequest(null, {
      extra: { caption: "ورقة الغياب", photo: [{ file_id: "attendance-photo" }] },
    }),
  );
  assert.match(state.openaiCalls[0].messages[0].content[0].text, /ورقة حضور\/غياب/);
  const agentCall = state.openaiCalls[1];
  assert.match(agentCall.messages[1].content, /"sheet_type":"attendance"/);
  assert.match(agentCall.messages[1].content, /mark_attendance/);
  assert.equal(state.attendance.length, 1);
  assert.equal(state.attendance[0].student_id, S1);
  assert.equal(state.attendance[0].status, "absent");
  assert.equal(state.notifications.length, 1);
  assert.equal(state.notifications[0].type, "attendance_alert");
  assert.ok(state.sent.at(-1).reply_markup?.inline_keyboard?.length);
});

test("voice note is transcribed and processed as teacher text", async () => {
  state.transcript = "سجّل غياب أنوار في الحصة الثانية";
  state.openaiQueue.push(
    toolCall("mark_attendance", {
      class_id: C1,
      session_period: "الحصة الثانية",
      records: [{ student_id: S1, status: "absent" }],
    }),
    { content: "✅ تم تسجيل الحضور بنجاح!" },
  );

  await handler(
    updateRequest(null, {
      extra: { voice: { file_id: "voice-1", mime_type: "audio/ogg", duration: 4 } },
    }),
  );
  assert.equal(state.sent[0].text, "جارٍ تفريغ الرسالة الصوتية…");
  assert.equal(state.transcriptionCalls.length, 1);
  assert.ok(state.transcriptionCalls[0] instanceof FormData);
  assert.match(state.openaiCalls[1].messages[1].content, /رسالة صوتية من الأستاذ/);
  assert.match(state.openaiCalls[1].messages[1].content, /سجّل غياب أنوار/);
  assert.equal(state.attendance.length, 1);
  assert.equal(state.notifications.length, 1);
  assert.ok(state.sent.at(-1).reply_markup?.inline_keyboard?.length);
});

test("inline action buttons answer the callback and run the requested command", async () => {
  const response = await handler(
    new Request("https://fn.local/telegram-teacher-bot", {
      method: "POST",
      headers: { "content-type": "application/json", "x-telegram-bot-api-secret-token": "hook-secret" },
      body: JSON.stringify({
        update_id: 2,
        callback_query: {
          id: "cb-1",
          from: { id: 555, first_name: "Test" },
          message: { message_id: 10, chat: { id: 555, type: "private" } },
          data: "classes",
        },
      }),
    }),
  );
  assert.equal(response.status, 200);
  assert.ok(state.telegramCalls.some((call) => call.href.includes("/answerCallbackQuery")));
  assert.equal(state.sent.length, 1);
  assert.match(state.sent[0].text, /الأولى إعدادي 1/);
});
