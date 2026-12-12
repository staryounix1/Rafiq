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
