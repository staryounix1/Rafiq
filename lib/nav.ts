export type NavItem = { href: string; label: string; icon: string };

export const navConfig: Record<"parent" | "teacher" | "student", NavItem[]> = {
  parent: [
    { href: "/parent", label: "الرئيسية", icon: "home" },
    { href: "/parent/children", label: "الأبناء", icon: "users" },
    { href: "/parent/progress", label: "التقدّم", icon: "trending" },
    { href: "/parent/reports", label: "التقارير", icon: "chart" },
    { href: "/parent/settings", label: "حسابي", icon: "settings" },
  ],
  teacher: [
    { href: "/teacher", label: "الرئيسية", icon: "home" },
    { href: "/teacher/classes", label: "الأقسام", icon: "school" },
    { href: "/teacher/evaluate", label: "التقييم", icon: "clipboard" },
    { href: "/teacher/schedule", label: "الاستعمال", icon: "calendar" },
    { href: "/teacher/reports", label: "التقارير", icon: "chart" },
  ],
  student: [
    { href: "/student", label: "الرئيسية", icon: "home" },
    { href: "/student/lessons", label: "الدروس", icon: "book-open" },
    { href: "/student/achievements", label: "الإنجازات", icon: "trophy" },
    { href: "/student/profile", label: "حسابي", icon: "user" },
  ],
};
