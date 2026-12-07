import { supabase, supabaseConfigured } from "@/lib/supabase";

const KEY = "rafiq.student.key";
const NAME = "rafiq.student.name";
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export function isUuid(value: string | null | undefined): boolean {
  return Boolean(value && UUID.test(value));
}

export function studentKey(): string {
  if (typeof window === "undefined") return "";
  try {
    let key = window.localStorage.getItem(KEY);
    if (!key) {
      key = typeof crypto !== "undefined" && crypto.randomUUID ? crypto.randomUUID() : `guest-${Date.now()}-${Math.random().toString(16).slice(2)}`;
      window.localStorage.setItem(KEY, key);
    }
    return key;
  } catch {
    return "";
  }
}

export function studentName(): string | null {
  if (typeof window === "undefined") return null;
  try {
    return window.localStorage.getItem(NAME);
  } catch {
    return null;
  }
}

export function rememberStudent(code: string, name?: string) {
  try {
    if (code) window.localStorage.setItem(KEY, code);
    if (name) window.localStorage.setItem(NAME, name);
  } catch {
    /* storage unavailable */
  }
}

export type SavedProgress = {
  lesson_id: string;
  score: number;
  max_score: number;
  passed: boolean;
  attempts: number;
  stage: string;
  updated_at: string;
};

export async function fetchProgress(): Promise<SavedProgress[]> {
  if (!supabaseConfigured) return [];
  const key = studentKey();
  if (!key) return [];
  const { data, error } = await supabase.rpc("lesson_progress_for", { p_student_key: key });
  if (error || !data) return [];
  return data as SavedProgress[];
}

export async function saveProgress(input: {
  lessonId: string;
  score: number;
  maxScore: number;
  passed: boolean;
  stage: string;
  answers: unknown;
  studentName?: string | null;
}): Promise<{ ok: boolean; error?: string }> {
  if (!supabaseConfigured || !isUuid(input.lessonId)) return { ok: false, error: "offline" };
  const key = studentKey();
  if (!key) return { ok: false, error: "no_key" };

  const { error } = await supabase.rpc("save_lesson_progress", {
    p_lesson_id: input.lessonId,
    p_student_key: key,
    p_score: Math.round(input.score),
    p_max_score: Math.round(input.maxScore),
    p_passed: input.passed,
    p_stage: input.stage,
    p_answers: input.answers,
    p_student_name: input.studentName ?? studentName(),
  });
  return error ? { ok: false, error: error.message } : { ok: true };
}
