import { supabase, supabaseConfigured } from "@/lib/supabase";
import { isUuid } from "@/lib/experience/progress";
import type { Question } from "@/lib/content/types";

/**
 * The learner's question payload: the database serves it without the answer key,
 * for a published lesson at the learner's own level. `null` means the question
 * could not be loaded from the platform (offline, or no session).
 */
export async function fetchLessonQuestions(lessonId: string): Promise<Question[] | null> {
  if (!supabaseConfigured || !isUuid(lessonId)) return null;
  const { data, error } = await supabase.rpc("student_questions", { p_lesson_id: lessonId });
  if (error) return null;
  return (data ?? []) as Question[];
}

export type GradedAnswer = { correct: boolean; explanation: string | null };

/**
 * Sends the answer to the database, which grades it against the stored key and
 * records the attempt. `null` means no verdict was obtained — the caller must not
 * treat the answer as correct on its own.
 */
export async function submitAnswer(input: {
  lessonId: string;
  questionId: string;
  value: string;
  seconds?: number;
}): Promise<GradedAnswer | null> {
  if (!supabaseConfigured || !isUuid(input.lessonId) || !isUuid(input.questionId)) return null;
  const { data, error } = await supabase.rpc("submit_student_answer", {
    p_lesson_id: input.lessonId,
    p_question_id: input.questionId,
    p_answer: input.value,
    p_seconds: input.seconds ?? null,
  });
  if (error || !data) return null;
  const row = (Array.isArray(data) ? data[0] : data) as { correct?: boolean; explanation?: string | null } | undefined;
  if (!row || typeof row.correct !== "boolean") return null;
  return { correct: row.correct, explanation: row.explanation ?? null };
}
