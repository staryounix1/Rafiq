export type LessonBlock =
  | { type: "heading"; text: string }
  | { type: "text"; text: string }
  | { type: "definition"; term: string; text: string }
  | { type: "rule"; text: string }
  | { type: "example"; text: string }
  | { type: "formula"; text: string }
  | { type: "image"; url: string; caption?: string }
  | { type: "table"; headers: string[]; rows: string[][] }
  | { type: "list"; items: string[] };

export type QuestionType = "mcq" | "short" | "long" | "problem";

export type Question = {
  id: string;
  lesson_id: string;
  type: QuestionType;
  prompt: string;
  options: string[];
  answer: unknown;
  explanation: string | null;
  hint: string | null;
  points: number;
  difficulty: "easy" | "medium" | "hard";
  sort: number;
};

// Mirrors the `lessons_status_check` constraint in 0014_curriculum.sql.
export type LessonStatus = "draft" | "ai_draft" | "in_review" | "approved" | "published" | "hidden" | "archived";

export type LessonRecord = {
  id: string;
  unit_id: string;
  slug: string | null;
  title: string;
  summary: string | null;
  duration: number;
  status: LessonStatus;
  content: LessonBlock[];
  objectives: string[];
  skills: string[];
  sort: number;
  published_version: number;
  published_at: string | null;
  updated_at: string;
};

export type UnitRecord = {
  id: string;
  subject_id: string;
  title: string;
  summary: string | null;
  active: boolean;
  sort: number;
  updated_at: string;
};

export type SubjectRecord = {
  id: string;
  level_id: string;
  name: string;
  description: string | null;
  icon: string;
  tone: string;
  active: boolean;
  sort: number;
  updated_at: string;
};

export type LevelRecord = {
  id: string;
  year_id: string;
  name: string;
  stage: string;
  active: boolean;
  sort: number;
  updated_at: string;
};

export type YearRecord = {
  id: string;
  name: string;
  starts_on: string | null;
  ends_on: string | null;
  active: boolean;
  sort: number;
  updated_at: string;
};

export type ContentBundle = {
  years: YearRecord[];
  levels: LevelRecord[];
  subjects: SubjectRecord[];
  units: UnitRecord[];
  lessons: LessonRecord[];
  fetchedAt: string;
};

export const blockLabels: Record<LessonBlock["type"], string> = {
  heading: "عنوان",
  text: "شرح",
  definition: "تعريف",
  rule: "قاعدة",
  example: "مثال",
  formula: "صيغة",
  image: "صورة",
  table: "جدول",
  list: "قائمة",
};

export function emptyBlock(type: LessonBlock["type"]): LessonBlock {
  switch (type) {
    case "heading":
      return { type, text: "" };
    case "definition":
      return { type, term: "", text: "" };
    case "image":
      return { type, url: "", caption: "" };
    case "table":
      return { type, headers: ["", ""], rows: [["", ""]] };
    case "list":
      return { type, items: [""] };
    default:
      return { type, text: "" } as LessonBlock;
  }
}
