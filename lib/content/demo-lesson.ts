import analysis from "@/lessons/rafiq-fatiha-n1-s1/analysis.json";
import assessment from "@/lessons/rafiq-fatiha-n1-s1/assessment.json";
import content from "@/lessons/rafiq-fatiha-n1-s1/content.json";
import design from "@/lessons/rafiq-fatiha-n1-s1/design.json";
import objectives from "@/lessons/rafiq-fatiha-n1-s1/objectives.json";
import type { LessonBlock, LessonRecord, Question } from "@/lib/content/types";

type SourcedBlock = LessonBlock & { audience?: "student" | "teacher" };

export const DEMO_LESSON_ID = "rafiq-fatiha-n1-s1";

function studentBlocks(): LessonBlock[] {
  return (content.blocks as unknown as SourcedBlock[])
    .filter((block) => block.audience !== "teacher")
    .map((block) => {
      const { audience, ...rest } = block;
      void audience;
      return rest;
    });
}

function buildQuestions(): Question[] {
  return (assessment.questions as unknown as Omit<Question, "lesson_id">[]).map((question) => ({
    ...question,
    lesson_id: DEMO_LESSON_ID,
  }));
}

export const demoLesson: LessonRecord = {
  id: DEMO_LESSON_ID,
  unit_id: "rafiq-fatiha-n1-u1",
  slug: "rafiq-fatiha-n1-s1",
  title: analysis.lesson.title,
  summary:
    "المدخل: التزكية (القرآن الكريم) · الوحدة 1 · المستوى الأول. الأسبوع والسنة الدراسية غير محددين في وثيقة الدرس.",
  duration: design.session_minutes.value,
  status: "published",
  content: studentBlocks(),
  objectives: objectives.objectives.map((objective) => objective.text),
  skills: objectives.objectives.map((objective) => objective.domain),
  sort: 1,
  published_version: 1,
  published_at: null,
  updated_at: new Date().toISOString(),
};

export const demoQuestions: Question[] = buildQuestions();
