"use client";

// Editorial model of the live lesson studio: sessions, their stages, and the
// quality score computed from what the editor currently holds. Pure functions, so
// the studio component stays about state and layout.

export type LessonStatus = "draft" | "in_review" | "approved" | "published" | "hidden";

export type StageRow = {
  id: string;
  title: string;
  minutes: number;
  teacher: string;
  learner: string;
  tool: string;
  media: string;
};

export type SessionRow = {
  id: string;
  title: string;
  minutes: number;
  stages: StageRow[];
};

export type LessonPlan = { sessions: SessionRow[] };

export const STAGE_TOOLS = [
  "سبورة",
  "بطاقات",
  "تسجيل صوتي",
  "مقطع مرئي",
  "الكتاب المدرسي",
  "عمل ثنائي",
  "لوحة رقمية",
];

export function uid(prefix: string): string {
  const c = typeof globalThis !== "undefined" ? globalThis.crypto : undefined;
  if (c && typeof c.randomUUID === "function") return `${prefix}-${c.randomUUID()}`;
  return `${prefix}-${Math.random().toString(36).slice(2, 10)}`;
}

export function clampMinutes(value: unknown, fallback = 10): number {
  const n = typeof value === "number" ? value : Number.parseInt(String(value ?? ""), 10);
  if (!Number.isFinite(n)) return fallback;
  return Math.min(240, Math.max(1, Math.round(n)));
}

export function emptyStage(): StageRow {
  return { id: uid("stage"), title: "", minutes: 5, teacher: "", learner: "", tool: "سبورة", media: "" };
}

export function emptySession(index: number): SessionRow {
  return { id: uid("session"), title: `الحصة ${index}`, minutes: 45, stages: [] };
}

export function emptyPlan(): LessonPlan {
  return { sessions: [] };
}

function text(value: unknown, fallback = ""): string {
  return typeof value === "string" ? value : fallback;
}

function parseStage(raw: unknown): StageRow {
  const item = (raw ?? {}) as Record<string, unknown>;
  return {
    id: text(item.id) || uid("stage"),
    title: text(item.title),
    minutes: clampMinutes(item.minutes, 5),
    teacher: text(item.teacher),
    learner: text(item.learner),
    tool: text(item.tool, "سبورة"),
    media: text(item.media),
  };
}

function parseSession(raw: unknown, index: number): SessionRow {
  const item = (raw ?? {}) as Record<string, unknown>;
  const stages = Array.isArray(item.stages) ? item.stages.map(parseStage) : [];
  return {
    id: text(item.id) || uid("session"),
    title: text(item.title) || `الحصة ${index + 1}`,
    minutes: clampMinutes(item.minutes, 45),
    stages,
  };
}

/** Tolerates an empty column, a half-written plan, or a plan from an older shape. */
export function parsePlan(value: unknown): LessonPlan {
  if (!value) return emptyPlan();
  const raw = typeof value === "string" ? safeJson(value) : value;
  const sessions = (raw as Record<string, unknown> | null)?.sessions;
  if (!Array.isArray(sessions)) return emptyPlan();
  return { sessions: sessions.map(parseSession) };
}

function safeJson(value: string): unknown {
  try {
    return JSON.parse(value);
  } catch {
    return null;
  }
}

export function totalMinutes(plan: LessonPlan): number {
  return plan.sessions.reduce((sum, session) => {
    const stageMinutes = session.stages.reduce((s, stage) => s + clampMinutes(stage.minutes, 0), 0);
    return sum + (stageMinutes || clampMinutes(session.minutes, 0));
  }, 0);
}

export type QualityItem = {
  key: string;
  label: string;
  hint: string;
  weight: number;
  done: boolean;
};

export type QualityReport = {
  score: number;
  items: QualityItem[];
  missing: QualityItem[];
  verdict: string;
};

export type QualityInput = {
  unitId: string;
  title: string;
  summary: string;
  duration: number;
  objectives: string[];
  plan: LessonPlan;
};

/** 0–100 for the reference's quality gauge, plus the exact line that is missing. */
export function qualityReport(input: QualityInput): QualityReport {
  const sessions = input.plan.sessions;
  const filledObjectives = input.objectives.filter((o) => o.trim().length >= 3);
  const stages = sessions.flatMap((s) => s.stages);
  const stagedSessions = sessions.filter((s) => s.stages.length >= 2).length;
  const fullRoles = stages.filter((s) => s.teacher.trim().length >= 3 && s.learner.trim().length >= 3).length;
  const plannedMinutes = totalMinutes(input.plan);

  const items: QualityItem[] = [
    {
      key: "unit",
      label: "الوحدة من الإطار المنهجي",
      hint: "اختر السلك والمستوى والمادة والوحدة",
      weight: 12,
      done: Boolean(input.unitId),
    },
    {
      key: "title",
      label: "عنوان واضح للتلميذ",
      hint: "العنوان من 6 أحرف على الأقل",
      weight: 12,
      done: input.title.trim().length >= 6,
    },
    {
      key: "summary",
      label: "خلاصة تشرح الدرس",
      hint: "سطران يوضحان ماذا سيتعلم التلميذ",
      weight: 10,
      done: input.summary.trim().length >= 20,
    },
    {
      key: "objectives",
      label: "هدفان تعلميان على الأقل",
      hint: "الأهداف تصاغ بصيغة «أن يتعرف…»",
      weight: 16,
      done: filledObjectives.length >= 2,
    },
    {
      key: "sessions",
      label: "حصتان على الأقل",
      hint: "قسّم الدرس إلى حصص متتابعة",
      weight: 14,
      done: sessions.length >= 2,
    },
    {
      key: "stages",
      label: "مرحلتان في كل حصة",
      hint: "التهيئة ثم البناء ثم التقويم",
      weight: 12,
      done: sessions.length > 0 && stagedSessions === sessions.length,
    },
    {
      key: "roles",
      label: "دور الأستاذ ودور المتعلم",
      hint: "كل مرحلة تشرح ما يفعله الطرفان",
      weight: 14,
      done: stages.length > 0 && fullRoles === stages.length,
    },
    {
      key: "time",
      label: "زمن الحصص يطابق المدة التقديرية",
      hint: `المدة ${input.duration} دقيقة لكل حصة`,
      weight: 10,
      done:
        sessions.length > 0 &&
        plannedMinutes > 0 &&
        Math.abs(plannedMinutes / sessions.length - input.duration) <= 5,
    },
  ];

  const earned = items.reduce((sum, item) => sum + (item.done ? item.weight : 0), 0);
  const score = Math.round(earned);
  const missing = items.filter((item) => !item.done);
  const verdict =
    score >= 90
      ? "مطابق لإطار المنهج المغربي"
      : score >= 65
        ? "قريب من الجاهزية — أكمل الناقص"
        : "يحتاج بناءً قبل النشر";

  return { score, items, missing, verdict };
}

export const STATUS_META: Record<string, { label: string; tone: string }> = {
  draft: { label: "مسودة", tone: "text-amber-300 border-amber-400/30 bg-amber-400/10" },
  in_review: { label: "قيد المراجعة", tone: "text-sky-300 border-sky-400/30 bg-sky-400/10" },
  approved: { label: "معتمد", tone: "text-emerald-300 border-emerald-400/30 bg-emerald-400/10" },
  published: { label: "منشور", tone: "text-emerald-300 border-emerald-400/30 bg-emerald-400/10" },
  hidden: { label: "مخفي", tone: "text-slate-300 border-white/15 bg-white/5" },
};

/**
 * Deterministic extraction from a pasted ministry guide (جذاذة): numbered or
 * objective-shaped lines become objectives, lines that start with «الحصة» become
 * sessions. No network and no guessing — what the text does not contain is not invented.
 */
export function planFromPastedText(source: string): { objectives: string[]; sessions: SessionRow[] } {
  const lines = source
    .split(/\r?\n/)
    .map((line) => line.replace(/^[\s•·*\-–—]+/, "").replace(/\s+/g, " ").trim())
    .filter(Boolean);

  const objectives: string[] = [];
  const sessions: SessionRow[] = [];

  for (const line of lines) {
    if (/^الحصة\s/.test(line)) {
      sessions.push({
        id: uid("session"),
        title: line.slice(0, 120),
        minutes: 45,
        stages: [],
      });
      continue;
    }
    const numbered = line.match(/^\d{1,2}\s*[.)\-]\s*(.{4,})$/);
    const objectiveLike = /^(أن\s|يتعرف|يستنتج|يحفظ|يميّز|يميز|يوظف|يعبّر|يعبر|يقرأ|يستمع|يقدّر|يقدر)/.test(line);
    const candidate = numbered ? numbered[1].trim() : objectiveLike ? line : "";
    if (candidate.length >= 6) objectives.push(candidate.slice(0, 160));
  }

  return { objectives: objectives.slice(0, 12), sessions: sessions.slice(0, 8) };
}
