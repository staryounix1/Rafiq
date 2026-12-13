export const JUNIOR_LEVEL_KEYS = ["preschool", "primary_1", "primary_2", "primary_3"] as const;

// The DB carries level names, not codes: preschool, first, second and third
// primary years are the four levels that wear the «البراعم» theme.
const JUNIOR_LEVEL_PATTERNS: RegExp[] = [
  /التعليم الأولي/,
  /التحضيري/,
  /السنة الأولى ابتدائي/,
  /السنة الثانية ابتدائي/,
  /السنة الثالثة ابتدائي/,
];

export function isJuniorLevel(level?: { name?: string | null } | null): boolean {
  const name = (level?.name ?? "").replace(/\s+/g, " ").trim();
  if (!name) return false;
  return JUNIOR_LEVEL_PATTERNS.some((pattern) => pattern.test(name));
}

export type JuniorSubjectStyle = {
  icon: string;
  accent: string;
  soft: string;
  ring: string;
};

// Pastel card per subject, matching the junior theme's four colours.
export function juniorSubjectStyle(name: string, icon?: string | null): JuniorSubjectStyle {
  const subject = name ?? "";
  if (/إسلام/.test(subject)) {
    return { icon: icon || "book-open", accent: "#2F9E63", soft: "#E9F7EE", ring: "#BFE8CE" };
  }
  if (/عربي|عربية/.test(subject)) {
    return { icon: icon || "book-text", accent: "#E4695E", soft: "#FDEDE9", ring: "#F7CDC5" };
  }
  if (/رياض/.test(subject)) {
    return { icon: icon || "calculator", accent: "#2E9BC0", soft: "#E8F5FB", ring: "#BFE3F1" };
  }
  if (/علم|نشاط/.test(subject)) {
    return { icon: icon || "flask", accent: "#D98A2B", soft: "#FCF3E4", ring: "#F1DCB6" };
  }
  return { icon: icon || "book-open", accent: "#2F9E63", soft: "#E9F7EE", ring: "#BFE8CE" };
}

// A lesson has two sessions in the junior view: listening and memorising.
// Saved progress belongs to the memorising session; listening reads as done
// as soon as the learner has started.
export function juniorSessions(pct: number, completed: boolean) {
  return {
    listen: pct > 0 || completed ? 100 : 0,
    memorize: completed ? 100 : pct,
  };
}

// ---------- Explorer theme (نمط الفتيان والمستكشف): primary 4, 5 and 6 ----------

// Same name-based matching as the junior levels: the DB stores «السنة الرابعة
// ابتدائي» and so on, not a code.
const EXPLORER_LEVEL_PATTERNS: RegExp[] = [
  /السنة الرابعة ابتدائي/,
  /الرابعة ابتدائي/,
  /السنة الخامسة ابتدائي/,
  /الخامسة ابتدائي/,
  /السنة السادسة ابتدائي/,
  /السادسة ابتدائي/,
];

export function isExplorerLevel(level?: { name?: string | null } | null): boolean {
  const name = (level?.name ?? "").replace(/\s+/g, " ").trim();
  if (!name) return false;
  // The junior theme owns preschool→3rd year; keep the two scopes exclusive.
  if (isJuniorLevel({ name })) return false;
  return EXPLORER_LEVEL_PATTERNS.some((pattern) => pattern.test(name));
}

export type StudentTheme = "junior" | "explorer" | "standard";

export function studentTheme(level?: { name?: string | null } | null): StudentTheme {
  if (isJuniorLevel(level)) return "junior";
  if (isExplorerLevel(level)) return "explorer";
  return "standard";
}

export type ExplorerSubjectStyle = {
  icon: string;
  accent: string;
  soft: string;
};

// Deeper, less pastel colours than the junior set: grade 4–6 learners read the
// same tiles as a map legend rather than a toy shelf.
export function explorerSubjectStyle(name: string, icon?: string | null): ExplorerSubjectStyle {
  const subject = name ?? "";
  if (/إسلام|قرآن/.test(subject)) {
    return { icon: icon || "book-open", accent: "#0f766e", soft: "#e3f6f2" };
  }
  if (/عربي|عربية|لغة/.test(subject)) {
    return { icon: icon || "book-text", accent: "#9a5b1a", soft: "#fdf1df" };
  }
  if (/رياض/.test(subject)) {
    return { icon: icon || "calculator", accent: "#0369a1", soft: "#e6f2fb" };
  }
  if (/علم|نشاط/.test(subject)) {
    return { icon: icon || "flask", accent: "#15803d", soft: "#e8f6ec" };
  }
  if (/اجتماع|تاريخ|جغراف/.test(subject)) {
    return { icon: icon || "compass", accent: "#9a3412", soft: "#fbede6" };
  }
  if (/فرنسي/.test(subject)) {
    return { icon: icon || "languages", accent: "#3f5d66", soft: "#edf3f4" };
  }
  return { icon: icon || "book-open", accent: "#0e7c93", soft: "#e1f5f9" };
}

const EXPLORER_XP_STEP = 750;

// XP is the learner's saved points, shown with a level and a rank derived from
// them (no new columns): every 750 points is one explorer level.
export function explorerXp(points: number) {
  const xp = Math.max(0, Math.round(Number.isFinite(points) ? points : 0));
  const level = Math.floor(xp / EXPLORER_XP_STEP) + 1;
  const into = xp % EXPLORER_XP_STEP;
  return {
    xp,
    level,
    into,
    toNext: EXPLORER_XP_STEP - into,
    pct: Math.round((into / EXPLORER_XP_STEP) * 100),
    rank: explorerRank(level),
  };
}

export function explorerRank(level: number): string {
  if (level >= 10) return "قائد المستكشفين";
  if (level >= 6) return "مستكشف ذهبي";
  if (level >= 3) return "مستكشف ماهر";
  return "مستكشف مبتدئ";
}
