// Supabase Edge Function: curriculum-agent
//
// Arabic chat agent for the Super Admin. An admin describes what to build or
// reorganise ("أنشئ وحدة … ثم أضف فيها درساً … ورتّب الدروس وانشرها"); the model
// calls the curriculum tools below, which read and write rafiq.* through the
// admin's own session (RLS is_super_admin() decides), so no service key is
// needed and every change stays attributed to the signed-in admin.
//
// BYOK: body.apiKey > x-custom-api-key > OPENAI_API_KEY secret. `mock: true`
// answers without OpenAI or DB writes (dry run in the studio).
//
// Request: { message, history?, context?, fileBase64?, fileMime?, fileName?,
//            apiKey?, model?, mock? }
// Response: { mode, model, reply, actions: [{ tool, summary, ok, detail? }] }

const CORS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type, x-custom-api-key",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

const MODELS = ["gpt-4o-mini", "gpt-4o"] as const;
type Model = (typeof MODELS)[number];
const DEFAULT_MODEL: Model = "gpt-4o-mini";

const INVALID_KEY_MESSAGE =
  "مفتاح OpenAI المدخل غير صالح أو منتهي الصلاحية — افتح «إعدادات الذكاء الاصطناعي» في الاستوديو وألصق مفتاحاً جديداً.";
const QUOTA_MESSAGE =
  "انتهت صلاحية المفتاح أو حصته (429 quota) — ألصق مفتاحاً آخر من «إعدادات الذكاء الاصطناعي» في الاستوديو وأعد المحاولة.";

const EXTRACT_PROMPT =
  "استخرج كل النص التعليمي من هذا الملف كما هو دون تلخيص أو إضافة. أعد النص فقط.";

const SYSTEM_PROMPT = `أنت «وكيل المقررات» في لوحة تحكم رفيق (تطبيق تعليمي مغربي).
تساعد المشرف على إنشاء المحتوى وتنظيمه: إنشاء الوحدات والدروس الكاملة، ترتيب الدروس داخل الوحدات، النشر والإخفاء، الحذف عند الطلب الصريح، واستعراض شجرة المنهج.
قواعد:
1) نفّذ طلبات المشرف فعلياً بأدواتك، ولا تكتفِ بالوصف. ابحث بـ list_curriculum أولاً عندما تحتاج معرّفات أو للتأكد من وجود وحدة/درس.
2) الدرس يُنشأ بحالة مسودة ذكاء اصطناعي (ai_draft) افتراضياً؛ لا تنشره إلا إذا طلب المشرف النشر أو الاعتماد صراحة.
3) لا تحذف درساً أو وحدة إلا إذا طلب المشرف الحذف صراحة في رسالته.
4) المحتوى عربي فصيح مناسب للمنهج المغربي، بصيغة بلوكات content: [{"type":"heading|text|definition|rule|example|tip","text/term":...}].
5) بعد كل عملية لخّص للمشرف بالعربية ماذا فعلت وما المعرّفات الناتجة، باختصار ودون مبالغة.`;

const TOOLS = [
  {
    type: "function",
    function: {
      name: "list_curriculum",
      description: "اعرض شجرة المنهج: الأسلاك والمستويات والمواد والوحدات والدروس مع معرّفاتها وحالاتها.",
      parameters: {
        type: "object",
        additionalProperties: false,
        properties: {
          level: { type: "string", description: "تصفية باسم المستوى (اختياري)" },
          subject: { type: "string", description: "تصفية باسم المادة (اختياري)" },
          unit: { type: "string", description: "تصفية باسم الوحدة (اختياري)" },
          status: { type: "string", description: "تصفية بحالة الدرس: draft, published, hidden, ai_draft…" },
        },
      },
    },
  },
  {
    type: "function",
    function: {
      name: "create_unit",
      description: "أنشئ وحدة جديدة داخل مادة (ويمكن تحديد المستوى والسلك بالاسم).",
      parameters: {
        type: "object",
        additionalProperties: false,
        required: ["title", "subject"],
        properties: {
          title: { type: "string" },
          subject: { type: "string", description: "اسم المادة" },
          level: { type: "string", description: "اسم المستوى (لتمييز مادة بين مستويات)" },
          cycle: { type: "string", description: "اسم السلك (اختياري)" },
          summary: { type: "string" },
          entry: { type: "string", description: "المدخل البيداغوجي" },
        },
      },
    },
  },
  {
    type: "function",
    function: {
      name: "create_lesson",
      description: "أنشئ درساً كاملاً داخل وحدة (عنوان، ملخص، أهداف، محتوى بلوكات، أسئلة).",
      parameters: {
        type: "object",
        additionalProperties: false,
        required: ["title", "unit"],
        properties: {
          title: { type: "string" },
          unit: { type: "string", description: "عنوان الوحدة أو معرّفها" },
          subject: { type: "string", description: "اسم المادة (لتمييز الوحدة)" },
          level: { type: "string", description: "اسم المستوى (اختياري)" },
          summary: { type: "string" },
          duration: { type: "integer", description: "المدة بالدقائق" },
          objectives: { type: "array", items: { type: "string" } },
          content: {
            type: "array",
            description: "بلوكات المحتوى",
            items: {
              type: "object",
              properties: {
                type: { type: "string", enum: ["heading", "text", "definition", "rule", "example", "tip", "quote"] },
                text: { type: "string" },
                term: { type: "string" },
              },
            },
          },
          questions: {
            type: "array",
            items: {
              type: "object",
              required: ["prompt"],
              properties: {
                prompt: { type: "string" },
                options: { type: "array", items: { type: "string" } },
                answer: { type: "integer", description: "فهرس الجواب الصحيح في options" },
                explanation: { type: "string" },
                difficulty: { type: "string", enum: ["easy", "medium", "hard"] },
              },
            },
          },
          status: { type: "string", enum: ["draft", "ai_draft", "in_review"] },
        },
      },
    },
  },
  {
    type: "function",
    function: {
      name: "arrange_lessons",
      description: "رتّب الدروس بهذا الترتيب داخل وحدة (مع نقلها إلى الوحدة إن لزم).",
      parameters: {
        type: "object",
        additionalProperties: false,
        required: ["unit", "order"],
        properties: {
          unit: { type: "string", description: "عنوان الوحدة الهدف أو معرّفها" },
          order: {
            type: "array",
            items: { type: "string" },
            description: "معرّفات الدروس أو عناوينها بالترتيب المطلوب",
          },
        },
      },
    },
  },
  {
    type: "function",
    function: {
      name: "publish_lesson",
      description: "اعتمد الدرس وانشره في المنصة (ينشئ نسخة منشورة).",
      parameters: {
        type: "object",
        additionalProperties: false,
        properties: {
          lesson_id: { type: "string" },
          lesson_title: { type: "string" },
          note: { type: "string" },
        },
      },
    },
  },
  {
    type: "function",
    function: {
      name: "hide_lesson",
      description: "أخفِ درساً منشوراً عن المنصة.",
      parameters: {
        type: "object",
        additionalProperties: false,
        properties: {
          lesson_id: { type: "string" },
          lesson_title: { type: "string" },
        },
      },
    },
  },
  {
    type: "function",
    function: {
      name: "delete_lesson",
      description: "احذف درساً نهائياً (فقط عند الطلب الصريح من المشرف).",
      parameters: {
        type: "object",
        additionalProperties: false,
        properties: {
          lesson_id: { type: "string" },
          lesson_title: { type: "string" },
        },
      },
    },
  },
];

type AgentAction = { tool: string; summary: string; ok: boolean; detail?: string };
type AgentContext = { cycle?: string; level?: string; subject?: string; unit?: string; entry?: string };
type AgentRequest = {
  message?: string;
  history?: { role: "user" | "assistant"; content: string }[];
  context?: AgentContext;
  fileBase64?: string;
  fileMime?: string;
  fileName?: string;
  apiKey?: string;
  model?: string;
  mock?: boolean;
};

type Env = { get: (key: string) => string | undefined };

const json = (status: number, payload: unknown) =>
  new Response(JSON.stringify(payload), {
    status,
    headers: { ...CORS, "Content-Type": "application/json; charset=utf-8" },
  });

type OpenAiError = { message: string; code: string; type: string };

async function readOpenAiError(res: Response): Promise<OpenAiError> {
  try {
    const body = await res.json();
    const err = body?.error ?? {};
    return {
      message: typeof err.message === "string" ? err.message : "",
      code: typeof err.code === "string" ? err.code : "",
      type: typeof err.type === "string" ? err.type : "",
    };
  } catch {
    return { message: "", code: "", type: "" };
  }
}

function classifyOpenAiError(error: OpenAiError): "key" | "quota" | "other" {
  const signal = `${error.code} ${error.type} ${error.message}`.toLowerCase();
  if (/invalid_api_key|invalid api key|incorrect api key|authentication|unauthorized/.test(signal)) return "key";
  if (/insufficient_quota|quota|rate_limit|rate limit|billing/.test(signal)) return "quota";
  return "other";
}

function keyErrorMessage(status: number, error: OpenAiError): string {
  const kind = classifyOpenAiError(error);
  if (kind === "key") return INVALID_KEY_MESSAGE;
  if (kind === "quota") return QUOTA_MESSAGE;
  return `خطأ من OpenAI (HTTP ${status}).`;
}

// ---------------------------------------------------------------------------
// PostgREST access with the caller's JWT (RLS enforces super-admin)
// ---------------------------------------------------------------------------
class Db {
  private env: Env;
  private auth: string;
  constructor(env: Env, auth: string) {
    this.env = env;
    this.auth = auth;
  }

  private headers(extra: Record<string, string> = {}) {
    return {
      apikey: this.env.get("SUPABASE_ANON_KEY") ?? "",
      Authorization: this.auth,
      "Accept-Profile": "rafiq",
      "Content-Profile": "rafiq",
      "Content-Type": "application/json",
      ...extra,
    };
  }

  async request(method: string, path: string, body?: unknown, prefer?: string): Promise<{ ok: boolean; status: number; data: unknown; error?: string }> {
    const url = `${(this.env.get("SUPABASE_URL") ?? "").replace(/\/$/, "")}/rest/v1${path}`;
    const headers = this.headers(prefer ? { Prefer: prefer } : undefined);
    const res = await fetch(url, {
      method,
      headers,
      body: body === undefined ? undefined : JSON.stringify(body),
    });
    const text = await res.text();
    let data: unknown = null;
    if (text) {
      try {
        data = JSON.parse(text);
      } catch {
        data = text;
      }
    }
    if (!res.ok) {
      const err = data && typeof data === "object" ? ((data as Record<string, unknown>).message ?? (data as Record<string, unknown>).error_details) : null;
      return { ok: false, status: res.status, data, error: typeof err === "string" ? err : `HTTP ${res.status}` };
    }
    return { ok: true, status: res.status, data };
  }

  get(path: string) {
    return this.request("GET", path);
  }
  post(path: string, body: unknown) {
    return this.request("POST", path, body, "return=representation");
  }
  patch(path: string, body: unknown) {
    return this.request("PATCH", path, body, "return=representation");
  }
  del(path: string) {
    return this.request("DELETE", path, undefined, "return=representation");
  }
  rpc(name: string, body: unknown) {
    return this.request("POST", `/rpc/${name}`, body);
  }
}

const q = (value: string) => encodeURIComponent(value);

type LevelRow = { id: string; name: string; cycle_id: string | null };
type SubjectRow = { id: string; name: string; level_id: string };
type UnitRow = { id: string; title: string; subject_id: string };
type LessonRow = { id: string; title: string; status: string; unit_id: string; sort: number };

async function loadTree(db: Db) {
  const [cycles, levels, subjects, units, lessons] = await Promise.all([
    db.get(`/cycles?select=id,name&order=sort.asc&limit=50`),
    db.get(`/levels?select=id,name,cycle_id&order=sort.asc&limit=200`),
    db.get(`/subjects?select=id,name,level_id&order=sort.asc&limit=500`),
    db.get(`/units?select=id,title,subject_id,entry&order=sort.asc&limit=1000`),
    db.get(`/lessons?select=id,title,unit_id,status,duration,sort,updated_at&order=sort.asc&limit=2000`),
  ]);
  const failed = [cycles, levels, subjects, units, lessons].find((r) => !r.ok);
  if (failed) throw new Error(failed.error ?? "تعذّر قراءة شجرة المنهج.");
  return {
    cycles: (cycles.data ?? []) as { id: string; name: string }[],
    levels: (levels.data ?? []) as LevelRow[],
    subjects: (subjects.data ?? []) as SubjectRow[],
    units: (units.data ?? []) as (UnitRow & { entry?: string | null })[],
    lessons: (lessons.data ?? []) as LessonRow[],
  };
}

type Tree = Awaited<ReturnType<typeof loadTree>>;

const norm = (s: unknown) => String(s ?? "").trim().toLowerCase();

function matchByName<T extends { name: string }>(rows: T[], name?: string): T | null {
  const needle = norm(name);
  if (!needle) return null;
  return (
    rows.find((r) => norm(r.name) === needle) ??
    rows.find((r) => norm(r.name).includes(needle) || needle.includes(norm(r.name))) ??
    null
  );
}

function resolveSubject(tree: Tree, args: { subject?: string; level?: string; cycle?: string }) {
  if (!args.subject) return { error: "اسم المادة مطلوب." };
  const cycle = args.cycle
    ? tree.cycles.find((c) => norm(c.name) === norm(args.cycle) || norm(c.name).includes(norm(args.cycle)))
    : null;
  const level = args.level ? matchByName(tree.levels, args.level) : null;
  if (args.level && !level) return { error: `المستوى «${args.level}» غير موجود.` };
  if (args.cycle && !cycle) return { error: `السلك «${args.cycle}» غير موجود.` };
  const matches = tree.subjects.filter((s) => {
    const nameOk = norm(s.name) === norm(args.subject) || norm(s.name).includes(norm(args.subject)) || norm(args.subject).includes(norm(s.name));
    if (!nameOk) return false;
    const l = tree.levels.find((x) => x.id === s.level_id);
    if (level && s.level_id !== level.id) return false;
    if (cycle && l?.cycle_id !== cycle.id) return false;
    return true;
  });
  if (!matches.length) return { error: `المادة «${args.subject}» غير موجودة في المنهج.` };
  if (matches.length > 1 && !level && !cycle) {
    const names = matches.map((s) => `${s.name} (${tree.levels.find((l) => l.id === s.level_id)?.name ?? "?"})`).join("، ");
    return { error: `المادة «${args.subject}» توجد في أكثر من مستوى: ${names}. حدّد المستوى.` };
  }
  return { subject: matches[0] };
}

function resolveUnit(tree: Tree, args: { unit?: string; unit_id?: string; subject?: string; level?: string }) {
  if (args.unit_id) {
    const byId = tree.units.find((u) => u.id === args.unit_id);
    return byId ? { unit: byId } : { error: `الوحدة ${args.unit_id} غير موجودة.` };
  }
  if (!args.unit) return { error: "الوحدة مطلوبة." };
  let pool = tree.units;
  if (args.subject) {
    const resolved = resolveSubject(tree, { subject: args.subject, level: args.level });
    if ("error" in resolved) return { error: resolved.error };
    pool = pool.filter((u) => u.subject_id === resolved.subject!.id);
  }
  const needle = norm(args.unit);
  const matches = pool.filter((u) => u.id === args.unit || norm(u.title) === needle || norm(u.title).includes(needle) || needle.includes(norm(u.title)));
  if (!matches.length) return { error: `الوحدة «${args.unit}» غير موجودة.` };
  if (matches.length > 1) {
    const exact = matches.find((u) => norm(u.title) === needle);
    if (exact) return { unit: exact };
    return { error: `وجدت أكثر من وحدة مطابقة: ${matches.map((u) => `«${u.title}»`).join("، ")}. استعمل العنوان الكامل أو المعرّف.` };
  }
  return { unit: matches[0] };
}

function resolveLesson(tree: Tree, args: { lesson_id?: string; lesson_title?: string }) {
  if (args.lesson_id) {
    const lesson = tree.lessons.find((l) => l.id === args.lesson_id);
    return lesson ? { lesson } : { error: `الدرس ${args.lesson_id} غير موجود.` };
  }
  if (!args.lesson_title) return { error: "معرّف الدرس أو عنوانه مطلوب." };
  const needle = norm(args.lesson_title);
  const matches = tree.lessons.filter((l) => l.id === args.lesson_title || norm(l.title) === needle || norm(l.title).includes(needle));
  if (!matches.length) return { error: `الدرس «${args.lesson_title}» غير موجود.` };
  if (matches.length > 1) {
    const exact = matches.find((l) => norm(l.title) === needle);
    if (exact) return { lesson: exact };
    return { error: `وجدت أكثر من درس مطابق: ${matches.slice(0, 5).map((l) => `«${l.title}»`).join("، ")}. استعمل المعرّف.` };
  }
  return { lesson: matches[0] };
}

function sanitizeContent(input: unknown): unknown[] {
  const list = Array.isArray(input) ? input : [];
  const allowed = new Set(["heading", "text", "definition", "rule", "example", "tip", "quote"]);
  const out: unknown[] = [];
  for (const item of list) {
    if (typeof item === "string" && item.trim()) {
      out.push({ type: "text", text: item.trim() });
      continue;
    }
    if (!item || typeof item !== "object") continue;
    const obj = item as Record<string, unknown>;
    const type = allowed.has(String(obj.type)) ? String(obj.type) : "text";
    if (typeof obj.text === "string" && obj.text.trim()) out.push({ ...obj, type, text: obj.text });
    else if (typeof obj.term === "string" && typeof obj.text === "string") out.push({ type, term: obj.term, text: obj.text });
  }
  return out;
}

async function runTool(db: Db, name: string, args: Record<string, unknown>): Promise<{ result: unknown; summary: string; ok: boolean; detail?: string }> {
  const str = (key: string) => (typeof args[key] === "string" ? (args[key] as string).trim() : "");
  try {
    if (name === "list_curriculum") {
      const tree = await loadTree(db);
      const level = str("level") ? matchByName(tree.levels, str("level")) : null;
      const subject = str("subject") ? matchByName(tree.subjects, str("subject")) : null;
      const unit = str("unit") ? matchByName(tree.units.map((u) => ({ ...u, name: u.title })), str("unit")) : null;
      const status = str("status");
      const subjects = tree.subjects.filter((s) => (!level || s.level_id === level.id) && (!subject || s.id === subject.id));
      const units = tree.units.filter((u) => subjects.some((s) => s.id === u.subject_id) && (!unit || u.id === unit.id));
      const lessons = tree.lessons
        .filter((l) => units.some((u) => u.id === l.unit_id) && (!status || l.status === status))
        .slice(0, 150);
      const summary = `استعراض المنهج (${units.length} وحدة، ${lessons.length} درس)`;
      return { result: { cycles: tree.cycles, levels: tree.levels, subjects, units, lessons }, summary, ok: true };
    }

    if (name === "create_unit") {
      const title = str("title");
      if (!title) return { result: { error: "عنوان الوحدة مطلوب." }, summary: "إنشاء وحدة", ok: false, detail: "عنوان الوحدة مطلوب." };
      const tree = await loadTree(db);
      const resolved = resolveSubject(tree, { subject: str("subject"), level: str("level"), cycle: str("cycle") });
      if ("error" in resolved) return { result: { error: resolved.error }, summary: "إنشاء وحدة", ok: false, detail: resolved.error };
      const subject = resolved.subject!;
      const existing = tree.units.filter((u) => u.subject_id === subject.id);
      const payload: Record<string, unknown> = {
        subject_id: subject.id,
        title,
        summary: str("summary") || null,
        entry: str("entry") || null,
        sort: existing.length + 1,
      };
      const inserted = await db.post("/units", payload);
      if (!inserted.ok) return { result: { error: inserted.error }, summary: `إنشاء وحدة «${title}»`, ok: false, detail: inserted.error };
      const unit = Array.isArray(inserted.data) ? (inserted.data as Record<string, unknown>[])[0] : inserted.data;
      return {
        result: { unit },
        summary: `إنشاء وحدة «${title}» في مادة ${subject.name}`,
        ok: true,
        detail: typeof (unit as Record<string, unknown>)?.id === "string" ? `المعرّف: ${(unit as Record<string, unknown>).id}` : undefined,
      };
    }

    if (name === "create_lesson") {
      const title = str("title");
      if (!title) return { result: { error: "عنوان الدرس مطلوب." }, summary: "إنشاء درس", ok: false, detail: "عنوان الدرس مطلوب." };
      const tree = await loadTree(db);
      const resolved = resolveUnit(tree, { unit: str("unit"), subject: str("subject"), level: str("level") });
      if ("error" in resolved) return { result: { error: resolved.error }, summary: `إنشاء درس «${title}»`, ok: false, detail: resolved.error };
      const unit = resolved.unit!;
      const existing = tree.lessons.filter((l) => l.unit_id === unit.id);
      const duration = Number.isFinite(Number(args.duration)) && Number(args.duration) > 0 ? Math.round(Number(args.duration)) : 30;
      const status = ["draft", "ai_draft", "in_review"].includes(str("status")) ? str("status") : "ai_draft";
      const objectives = Array.isArray(args.objectives) ? args.objectives.filter((o): o is string => typeof o === "string" && o.trim().length > 0) : [];
      const content = sanitizeContent(args.content);
      const inserted = await db.post("/lessons", {
        unit_id: unit.id,
        title,
        summary: str("summary") || null,
        duration,
        status,
        content,
        objectives,
        skills: [],
        sort: existing.length + 1,
      });
      if (!inserted.ok) return { result: { error: inserted.error }, summary: `إنشاء درس «${title}»`, ok: false, detail: inserted.error };
      const lesson = Array.isArray(inserted.data) ? (inserted.data as Record<string, unknown>[])[0] : (inserted.data as Record<string, unknown>);
      const lessonId = typeof lesson?.id === "string" ? lesson.id : "";
      let questionsCount = 0;
      const rawQuestions = Array.isArray(args.questions) ? (args.questions as Record<string, unknown>[]) : [];
      if (lessonId && rawQuestions.length) {
        const rows = rawQuestions
          .filter((item) => typeof item?.prompt === "string" && item.prompt.trim())
          .map((item, i) => ({
            lesson_id: lessonId,
            type: "mcq",
            prompt: String(item.prompt).trim(),
            options: Array.isArray(item.options) ? item.options : [],
            answer: item.answer ?? null,
            explanation: typeof item.explanation === "string" ? item.explanation : null,
            points: 1,
            difficulty: ["easy", "medium", "hard"].includes(String(item.difficulty)) ? String(item.difficulty) : "medium",
            sort: i,
          }));
        if (rows.length) {
          const qRes = await db.post("/questions", rows);
          if (!qRes.ok) {
            return {
              result: { lesson, warning: `أُنشئ الدرس لكن فشل حفظ الأسئلة: ${qRes.error}` },
              summary: `إنشاء درس «${title}» في وحدة «${unit.title}»`,
              ok: true,
              detail: `أُنشئ الدرس (${lessonId}) دون الأسئلة: ${qRes.error}`,
            };
          }
          questionsCount = rows.length;
        }
      }
      return {
        result: { lesson, questions: questionsCount },
        summary: `إنشاء درس «${title}» في وحدة «${unit.title}»`,
        ok: true,
        detail: `${questionsCount} سؤال · الحالة: ${status}${lessonId ? ` · المعرّف: ${lessonId}` : ""}`,
      };
    }

    if (name === "arrange_lessons") {
      const orderRaw = args.order;
      const order = Array.isArray(orderRaw) ? orderRaw.map((x) => String(x).trim()).filter(Boolean) : [];
      if (!order.length) return { result: { error: "قائمة الترتيب فارغة." }, summary: "ترتيب الدروس", ok: false, detail: "قائمة الترتيب فارغة." };
      const tree = await loadTree(db);
      const resolvedUnit = resolveUnit(tree, { unit: str("unit") });
      if ("error" in resolvedUnit) return { result: { error: resolvedUnit.error }, summary: "ترتيب الدروس", ok: false, detail: resolvedUnit.error };
      const unit = resolvedUnit.unit!;
      const pool = tree.lessons.filter((l) => l.unit_id === unit.id);
      const matched: LessonRow[] = [];
      for (const ref of order) {
        const byRef =
          tree.lessons.find((l) => l.id === ref) ??
          pool.find((l) => norm(l.title) === norm(ref)) ??
          pool.find((l) => norm(l.title).includes(norm(ref))) ??
          tree.lessons.find((l) => norm(l.title) === norm(ref));
        if (!byRef) {
          return { result: { error: `لم أجد الدرس «${ref}».` }, summary: `ترتيب دروس «${unit.title}»`, ok: false, detail: `لم أجد الدرس «${ref}».` };
        }
        if (matched.some((m) => m.id === byRef.id)) continue;
        matched.push(byRef);
      }
      let updated = 0;
      const failures: string[] = [];
      for (let i = 0; i < matched.length; i++) {
        const lesson = matched[i];
        const res = await db.patch(`/lessons?id=eq.${q(lesson.id)}`, {
          unit_id: unit.id,
          sort: i + 1,
          updated_at: new Date().toISOString(),
        });
        if (res.ok) updated++;
        else failures.push(`${lesson.title}: ${res.error}`);
      }
      if (failures.length) {
        return { result: { arranged: updated, failures }, summary: `ترتيب دروس «${unit.title}»`, ok: false, detail: failures.join("؛ ") };
      }
      return {
        result: { unit_id: unit.id, arranged: updated, order: matched.map((l) => ({ id: l.id, title: l.title })) },
        summary: `ترتيب ${updated} دراساً داخل وحدة «${unit.title}»`,
        ok: true,
      };
    }

    if (name === "publish_lesson") {
      const tree = await loadTree(db);
      const resolved = resolveLesson(tree, { lesson_id: str("lesson_id"), lesson_title: str("lesson_title") });
      if ("error" in resolved) return { result: { error: resolved.error }, summary: "نشر درس", ok: false, detail: resolved.error };
      const lesson = resolved.lesson!;
      const approved = await db.patch(`/lessons?id=eq.${q(lesson.id)}`, { status: "approved", updated_at: new Date().toISOString() });
      if (!approved.ok) return { result: { error: approved.error }, summary: `نشر «${lesson.title}»`, ok: false, detail: approved.error };
      const published = await db.rpc("publish_lesson", { p_lesson_id: lesson.id, p_note: str("note") || "نُشر عبر الوكيل الذكي" });
      if (!published.ok) return { result: { error: published.error }, summary: `نشر «${lesson.title}»`, ok: false, detail: published.error };
      return {
        result: { lesson_id: lesson.id, version: published.data },
        summary: `اعتماد ونشر درس «${lesson.title}»`,
        ok: true,
        detail: `الإصدار المنشور: ${typeof published.data === "number" ? published.data : JSON.stringify(published.data)}`,
      };
    }

    if (name === "hide_lesson") {
      const tree = await loadTree(db);
      const resolved = resolveLesson(tree, { lesson_id: str("lesson_id"), lesson_title: str("lesson_title") });
      if ("error" in resolved) return { result: { error: resolved.error }, summary: "إخفاء درس", ok: false, detail: resolved.error };
      const lesson = resolved.lesson!;
      const res = await db.patch(`/lessons?id=eq.${q(lesson.id)}`, { status: "hidden", updated_at: new Date().toISOString() });
      if (!res.ok) return { result: { error: res.error }, summary: `إخفاء «${lesson.title}»`, ok: false, detail: res.error };
      return { result: { lesson_id: lesson.id, status: "hidden" }, summary: `إخفاء درس «${lesson.title}»`, ok: true };
    }

    if (name === "delete_lesson") {
      const tree = await loadTree(db);
      const resolved = resolveLesson(tree, { lesson_id: str("lesson_id"), lesson_title: str("lesson_title") });
      if ("error" in resolved) return { result: { error: resolved.error }, summary: "حذف درس", ok: false, detail: resolved.error };
      const lesson = resolved.lesson!;
      const res = await db.del(`/lessons?id=eq.${q(lesson.id)}`);
      if (!res.ok) return { result: { error: res.error }, summary: `حذف «${lesson.title}»`, ok: false, detail: res.error };
      return { result: { deleted: lesson.id, title: lesson.title }, summary: `حذف درس «${lesson.title}»`, ok: true };
    }

    return { result: { error: `أداة غير معروفة: ${name}` }, summary: name, ok: false, detail: "أداة غير معروفة." };
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    return { result: { error: message }, summary: name, ok: false, detail: message };
  }
}

async function extractFileText(openaiKey: string, model: Model, file: { base64: string; mime: string; name: string }): Promise<string> {
  const isText = file.mime.startsWith("text/") || /\.(txt|md|markdown|csv|json)$/i.test(file.name);
  if (isText) {
    try {
      return new TextDecoder().decode(Uint8Array.from(atob(file.base64), (c) => c.charCodeAt(0))).slice(0, 20000);
    } catch {
      return "";
    }
  }
  const isPdf = file.mime === "application/pdf" || /\.pdf$/i.test(file.name);
  if (isPdf) {
    const res = await fetch("https://api.openai.com/v1/responses", {
      method: "POST",
      headers: { Authorization: `Bearer ${openaiKey}`, "Content-Type": "application/json" },
      body: JSON.stringify({
        model,
        input: [
          {
            role: "user",
            content: [
              { type: "input_text", text: EXTRACT_PROMPT },
              { type: "input_file", filename: file.name, file_data: `data:application/pdf;base64,${file.base64}` },
            ],
          },
        ],
      }),
    });
    if (!res.ok) {
      const err = await readOpenAiError(res);
      throw new Error(`openai_pdf_extract_failed: ${keyErrorMessage(res.status, err)} ${err.message}`);
    }
    const payload = await res.json();
    return typeof payload?.output_text === "string" ? payload.output_text.trim().slice(0, 20000) : "";
  }
  const res = await fetch("https://api.openai.com/v1/chat/completions", {
    method: "POST",
    headers: { Authorization: `Bearer ${openaiKey}`, "Content-Type": "application/json" },
    body: JSON.stringify({
      model,
      messages: [
        {
          role: "user",
          content: [
            { type: "text", text: EXTRACT_PROMPT },
            { type: "image_url", image_url: { url: `data:${file.mime || "image/jpeg"};base64,${file.base64}` } },
          ],
        },
      ],
    }),
  });
  if (!res.ok) {
    const err = await readOpenAiError(res);
    throw new Error(`openai_image_extract_failed: ${keyErrorMessage(res.status, err)} ${err.message}`);
  }
  const payload = await res.json();
  const content = payload?.choices?.[0]?.message?.content;
  return typeof content === "string" ? content.trim().slice(0, 20000) : "";
}

function contextLine(ctx: AgentContext | undefined): string {
  if (!ctx) return "";
  const parts = [
    ctx.cycle ? `السلك: ${ctx.cycle}` : "",
    ctx.level ? `المستوى: ${ctx.level}` : "",
    ctx.subject ? `المادة: ${ctx.subject}` : "",
    ctx.unit ? `الوحدة: ${ctx.unit}` : "",
    ctx.entry ? `المدخل: ${ctx.entry}` : "",
  ].filter(Boolean);
  return parts.length ? `سياق الاختيار الحالي في الاستوديو: ${parts.join(" · ")}` : "";
}

function mockReply(message: string, ctx: AgentContext | undefined): string {
  const where = ctx?.subject ? ` في مادة ${ctx.subject}` : "";
  const unit = ctx?.unit ? ` ضمن وحدة «${ctx.unit}»` : "";
  const goal = message.length > 80 ? `${message.slice(0, 80)}…` : message;
  return `وضع التجربة (بدون OpenAI): لم أنفّذ أي تغيير في قاعدة البيانات. الطلب «${goal}»${where}${unit} كان سيُنفَّذ عبر أدوات الوكيل (إنشاء وحدة/درس، ترتيب، نشر…). أضف مفتاح OpenAI من إعدادات الذكاء الاصطناعي ليعمل الوكيل فعلياً.`;
}

async function handle(req: Request, env: Env): Promise<Response> {
  if (req.method === "OPTIONS") return new Response("ok", { headers: CORS });
  if (req.method !== "POST") return json(405, { error: "method_not_allowed" });

  let body: AgentRequest;
  try {
    body = await req.json();
  } catch {
    return json(400, { error: "invalid_json" });
  }

  const message = body.message?.trim() ?? "";
  if (!message) return json(400, { error: "message_required", message: "الرسالة مطلوبة." });

  const authHeader = req.headers.get("Authorization") ?? "";
  if (!authHeader.startsWith("Bearer ")) {
    return json(401, { error: "unauthorized", message: "يجب تسجيل الدخول كمشرف." });
  }

  const db = new Db(env, authHeader);
  const who = await db.rpc("is_super_admin", {});
  if (!who.ok) {
    const detail = `${who.error ?? ""} ${JSON.stringify(who.data ?? "")}`.toLowerCase();
    if (/jwt|token|unauthori[sz]ed|session|not authenticated|invalid/.test(detail)) {
      return json(401, { error: "unauthorized", message: "الجلسة غير صالحة، أعد تسجيل الدخول." });
    }
    return json(502, { error: "admin_check_failed", message: `تعذّر التحقق من صلاحية المشرف: ${who.error}` });
  }
  if (who.data !== true) {
    return json(403, { error: "admin_required", message: "هذه الدالة مخصّصة لمشرفي المنصة فقط." });
  }

  const model: Model = MODELS.includes(body.model as Model) ? (body.model as Model) : DEFAULT_MODEL;

  if (body.mock) {
    return json(200, { mode: "mock", model: DEFAULT_MODEL, reply: mockReply(message, body.context), actions: [] });
  }

  const openaiKey =
    body.apiKey?.trim() || req.headers.get("x-custom-api-key")?.trim() || env.get("OPENAI_API_KEY") || "";
  if (!openaiKey) {
    return json(503, {
      error: "openai_key_missing",
      message:
        "مفتاح OpenAI غير مهيأ — أضف مفتاحاً من «إعدادات الذكاء الاصطناعي» في الاستوديو، أو شغّل وضع التجربة (Mock).",
    });
  }

  let attachmentText = "";
  if (body.fileBase64) {
    try {
      attachmentText = await extractFileText(openaiKey, model, {
        base64: body.fileBase64,
        mime: body.fileMime ?? "application/octet-stream",
        name: body.fileName ?? "source",
      });
    } catch (err) {
      return json(502, {
        error: "source_extract_failed",
        message: `تعذّر استخراج النص من الملف المرفق: ${err instanceof Error ? err.message : String(err)}`,
      });
    }
  }

  const messages: Record<string, unknown>[] = [
    { role: "system", content: `${SYSTEM_PROMPT}\n\n${contextLine(body.context)}` },
    ...(Array.isArray(body.history) ? body.history : [])
      .filter((m) => (m.role === "user" || m.role === "assistant") && typeof m.content === "string" && m.content.trim())
      .slice(-12)
      .map((m) => ({ role: m.role, content: m.content })),
    {
      role: "user",
      content: attachmentText
        ? `${message}\n\n--- نص الملف المرفق (${body.fileName ?? "ملف"}) ---\n${attachmentText}`
        : message,
    },
  ];

  const actions: AgentAction[] = [];
  let reply = "";

  for (let round = 0; round < 6; round++) {
    const res = await fetch("https://api.openai.com/v1/chat/completions", {
      method: "POST",
      headers: { Authorization: `Bearer ${openaiKey}`, "Content-Type": "application/json" },
      body: JSON.stringify({ model, messages, tools: TOOLS, tool_choice: "auto" }),
    });
    if (!res.ok) {
      const err = await readOpenAiError(res);
      const kind = classifyOpenAiError(err);
      const status = kind === "key" ? 401 : kind === "quota" ? 429 : 502;
      return json(status, {
        error: kind === "quota" ? "openai_quota" : "openai_error",
        message: keyErrorMessage(res.status, err),
      });
    }
    const payload = await res.json();
    const choice = payload?.choices?.[0]?.message;
    if (!choice) return json(502, { error: "openai_empty", message: "لم يعد OpenAI أي رد. أعد المحاولة." });
    const toolCalls = Array.isArray(choice.tool_calls) ? choice.tool_calls : [];
    messages.push({
      role: "assistant",
      content: choice.content ?? null,
      ...(toolCalls.length ? { tool_calls: toolCalls } : {}),
    });
    if (!toolCalls.length) {
      reply = typeof choice.content === "string" ? choice.content.trim() : "";
      break;
    }
    for (const call of toolCalls) {
      const name = String(call?.function?.name ?? "");
      let args: Record<string, unknown> = {};
      try {
        args = JSON.parse(call?.function?.arguments || "{}");
      } catch {
        args = {};
      }
      const outcome = await runTool(db, name, args && typeof args === "object" ? args : {});
      actions.push({ tool: name, summary: outcome.summary, ok: outcome.ok, detail: outcome.detail });
      messages.push({
        role: "tool",
        tool_call_id: call?.id ?? `call_${round}`,
        content: JSON.stringify(outcome.result),
      });
    }
  }

  if (!reply) {
    reply = actions.length
      ? `تم تنفيذ ${actions.length} عملية.`
      : "لم أتمكن من إتمام الطلب — أعد صياغته من فضلك.";
  }

  return json(200, { mode: "openai", model, reply, actions });
}

Deno.serve((req: Request) => handle(req, Deno.env));
