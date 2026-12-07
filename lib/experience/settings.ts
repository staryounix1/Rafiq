import { supabase, supabaseConfigured } from "@/lib/supabase";
import type { QuestionType } from "@/lib/content/types";

export type StageKey =
  | "explain"
  | "examples"
  | "practice"
  | "answer"
  | "feedback"
  | "explain_error"
  | "retry"
  | "final_test"
  | "result";

export type StageConfig = { key: StageKey; label: string; enabled: boolean };

export type ExperienceSettings = {
  lesson_id: string | null;
  stages: StageConfig[];
  question_count: number;
  question_types: QuestionType[];
  difficulties: ("easy" | "medium" | "hard")[];
  max_attempts: number;
  feedback_timing: "immediate" | "after_stage" | "after_lesson";
  show_hints: boolean;
  points_correct: number;
  points_attempt_penalty: number;
  pass_percent: number;
  gate: { require_correct_to_advance: boolean; require_attempt_before_next: boolean };
  encouragement: string[];
};

export const stageLabels: Record<StageKey, string> = {
  explain: "عرض الشرح",
  examples: "الأمثلة التوضيحية",
  practice: "أسئلة التجربة",
  answer: "استقبال الإجابة",
  feedback: "التصحيح",
  explain_error: "شرح سبب الخطأ",
  retry: "محاولة جديدة",
  final_test: "الاختبار النهائي",
  result: "النتيجة والتقدم",
};

export const defaultStages: StageConfig[] = (Object.keys(stageLabels) as StageKey[]).map((key) => ({
  key,
  label: stageLabels[key],
  enabled: true,
}));

export const defaultExperience: ExperienceSettings = {
  lesson_id: null,
  stages: defaultStages,
  question_count: 4,
  question_types: ["mcq", "short"],
  difficulties: ["easy", "medium"],
  max_attempts: 2,
  feedback_timing: "immediate",
  show_hints: true,
  points_correct: 10,
  points_attempt_penalty: 3,
  pass_percent: 60,
  gate: { require_correct_to_advance: false, require_attempt_before_next: true },
  encouragement: ["أحسنت! واصل التقدم", "محاولة جيدة، جرّب مرة أخرى", "أنت قادر على ذلك!"],
};

function asArray<T>(value: unknown, fallback: T[]): T[] {
  return Array.isArray(value) && value.length ? (value as T[]) : fallback;
}

export function normalizeExperience(row: Record<string, any> | null | undefined): ExperienceSettings {
  if (!row) return { ...defaultExperience, stages: defaultStages.map((s) => ({ ...s })) };

  const rawStages = Array.isArray(row.stages) ? (row.stages as StageConfig[]) : [];
  const stages = defaultStages.map((fallback) => {
    const found = rawStages.find((s) => s?.key === fallback.key);
    return {
      key: fallback.key,
      label: stageLabels[fallback.key],
      enabled: found ? Boolean(found.enabled) : fallback.enabled,
    };
  });
  const ordered = rawStages
    .map((s) => stages.find((f) => f.key === s?.key))
    .filter((s): s is StageConfig => Boolean(s));
  const missing = stages.filter((s) => !ordered.some((o) => o.key === s.key));
  const gate = row.gate && typeof row.gate === "object" ? row.gate : {};

  return {
    lesson_id: row.lesson_id ?? null,
    stages: [...ordered, ...missing],
    question_count: Number(row.question_count ?? defaultExperience.question_count) || defaultExperience.question_count,
    question_types: asArray<QuestionType>(row.question_types, defaultExperience.question_types),
    difficulties: asArray<"easy" | "medium" | "hard">(row.difficulties, defaultExperience.difficulties),
    max_attempts: Number(row.max_attempts ?? defaultExperience.max_attempts) || defaultExperience.max_attempts,
    feedback_timing: (["immediate", "after_stage", "after_lesson"] as const).includes(row.feedback_timing)
      ? row.feedback_timing
      : defaultExperience.feedback_timing,
    show_hints: row.show_hints ?? defaultExperience.show_hints,
    points_correct: Number(row.points_correct ?? defaultExperience.points_correct),
    points_attempt_penalty: Number(row.points_attempt_penalty ?? defaultExperience.points_attempt_penalty),
    pass_percent: Number(row.pass_percent ?? defaultExperience.pass_percent),
    gate: {
      require_correct_to_advance: Boolean(gate.require_correct_to_advance),
      require_attempt_before_next: gate.require_attempt_before_next !== false,
    },
    encouragement: asArray<string>(row.encouragement, defaultExperience.encouragement).filter(
      (m) => typeof m === "string" && m.trim(),
    ),
  };
}

/** Settings of one lesson, falling back to the platform default row. */
export async function loadExperience(lessonId?: string | null): Promise<ExperienceSettings> {
  if (!supabaseConfigured) return normalizeExperience(null);

  if (lessonId) {
    const { data, error } = await supabase
      .from("lesson_experience_public")
      .select("*")
      .eq("lesson_id", lessonId)
      .maybeSingle();
    if (!error && data) return normalizeExperience(data);
  }

  const { data, error } = await supabase
    .from("lesson_experience_public")
    .select("*")
    .is("lesson_id", null)
    .maybeSingle();
  if (error || !data) return normalizeExperience(null);
  return normalizeExperience(data);
}

/** The ordered screens actually executed, derived from the admin stage order. */
export function executableFlow(settings: ExperienceSettings): StageKey[] {
  const runnable: StageKey[] = ["explain", "examples", "practice", "final_test", "result"];
  const order = settings.stages.filter((s) => s.enabled && runnable.includes(s.key)).map((s) => s.key);
  const unique = order.filter((key, i) => order.indexOf(key) === i);
  if (!unique.includes("result")) unique.push("result");
  return unique;
}
