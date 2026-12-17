export type AdminNavItem = { href: string; label: string; icon: string };
export type AdminNavGroup = { title?: string; items: AdminNavItem[] };

export const navGroups: AdminNavGroup[] = [
  {
    items: [{ href: "/admin", label: "نظرة عامة", icon: "chart" }],
  },
  {
    title: "الإدارة العامة",
    items: [
      { href: "/admin/analytics", label: "الإحصائيات والمراقبة", icon: "trending" },
      { href: "/admin/settings", label: "إعدادات التطبيق", icon: "sparkles" },
      { href: "/admin/settings/languages", label: "اللغات والترجمات", icon: "languages" },
      { href: "/admin/settings/points", label: "النقاط والباقات", icon: "medal" },
      { href: "/admin/settings/backups", label: "النسخ الاحتياطي", icon: "save" },
      { href: "/admin/releases", label: "الإصدارات والمزايا", icon: "layers" },
      { href: "/admin/security", label: "الأمان والسجلات", icon: "shield" },
    ],
  },
  {
    title: "المحتوى التعليمي",
    items: [
      { href: "/admin/years", label: "السنوات الدراسية", icon: "calendar" },
      { href: "/admin/cycles", label: "الأسلاك التعليمية", icon: "layers" },
      { href: "/admin/levels", label: "المستويات", icon: "layers" },
      { href: "/admin/terms", label: "الدورات الدراسية", icon: "calendar" },
      { href: "/admin/subjects", label: "المواد", icon: "book" },
      { href: "/admin/skills", label: "المهارات", icon: "target" },
      { href: "/admin/units", label: "الوحدات", icon: "list" },
      { href: "/admin/lessons", label: "الدروس", icon: "book-open" },
      { href: "/admin/ai", label: "مركز الذكاء الاصطناعي", icon: "sparkles" },
      { href: "/admin/agent", label: "الوكيل الذكي", icon: "sparkles" },
      { href: "/admin/curriculum/ai-studio", label: "استوديو المقررات الذكي", icon: "brain" },
      { href: "/admin/experience", label: "تجربة الدرس التفاعلية", icon: "sparkles" },
      { href: "/admin/questions", label: "بنك الأسئلة", icon: "medal" },
      { href: "/admin/review", label: "المراجعة والاعتماد", icon: "check-circle" },
      { href: "/admin/schedule", label: "الجدول الدراسي", icon: "calendar-days" },
      { href: "/admin/content-stats", label: "إحصاءات المحتوى", icon: "chart" },
    ],
  },
  {
    title: "المستخدمون والحسابات",
    items: [
      { href: "/admin/users", label: "نظرة عامة", icon: "users" },
      { href: "/admin/users/parents", label: "الآباء والأمهات", icon: "users" },
      { href: "/admin/users/students", label: "الأطفال والتلاميذ", icon: "graduation" },
      { href: "/admin/users/teachers", label: "الأساتذة", icon: "school" },
      { href: "/admin/users/roles", label: "الأدوار والصلاحيات", icon: "shield" },
      { href: "/admin/users/reports", label: "الحسابات المبلَّغ عنها", icon: "warning" },
      { href: "/admin/users/support", label: "طلبات الدعم", icon: "message" },
    ],
  },
  {
    title: "منصة الأستاذ",
    items: [
      { href: "/admin/teacher-platform", label: "لوحة المتابعة", icon: "target" },
      { href: "/admin/teacher-platform/classes", label: "الأقسام", icon: "layers" },
      { href: "/admin/teacher-platform/attendance", label: "الحضور والغياب", icon: "calendar" },
      { href: "/admin/teacher-platform/assessments", label: "التقييمات", icon: "medal" },
      { href: "/admin/teacher-platform/reports", label: "التقارير المرسلة", icon: "send" },
    ],
  },
  {
    title: "الإشعارات والرسائل",
    items: [
      { href: "/admin/notifications", label: "الإعلانات والإشعارات", icon: "bell" },
      { href: "/admin/notifications/templates", label: "قوالب الرسائل", icon: "mail" },
    ],
  },
  {
    title: "النظام",
    items: [{ href: "/admin/audit", label: "سجل العمليات", icon: "shield" }],
  },
];

export function isActive(pathname: string, href: string) {
  const path = pathname.replace(/\/+$/, "") || "/";
  if (href === "/admin" || href === "/admin/users" || href === "/admin/teacher-platform") return path === href;
  return path === href || path.startsWith(`${href}/`);
}

export const flatNav: (AdminNavItem & { group?: string })[] = navGroups.flatMap((group) =>
  group.items.map((item) => ({ ...item, group: group.title })),
);
