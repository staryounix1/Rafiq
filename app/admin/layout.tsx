"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { Icon } from "@/components/icon";
import { Wordmark } from "@/components/logo";
import { AdminProvider, useAdmin } from "@/lib/admin/auth";

const navGroups: { title?: string; items: { href: string; label: string; icon: string }[] }[] = [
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
      { href: "/admin/experience", label: "تجربة الدرس التفاعلية", icon: "sparkles" },
      { href: "/admin/import", label: "استيراد الكتب", icon: "save" },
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

function isActive(pathname: string, href: string) {
  const path = pathname.replace(/\/+$/, "") || "/";
  if (href === "/admin" || href === "/admin/users" || href === "/admin/teacher-platform") return path === href;
  return path === href || path.startsWith(`${href}/`);
}

function Sidebar({ onNavigate }: { onNavigate?: () => void }) {
  const pathname = usePathname();
  const { profile, signOut } = useAdmin();

  return (
    <div className="flex h-full flex-col bg-brand text-white">
      <div className="flex items-center justify-between px-5 pb-5 pt-6">
        <Wordmark tone="light" />
        <span className="rounded-full border border-white/25 px-2 py-0.5 text-[10px] font-bold tracking-wide text-white/80">ADMIN</span>
      </div>

      <nav className="flex-1 space-y-4 overflow-y-auto px-2 pb-4" aria-label="أقسام لوحة التحكم">
        {navGroups.map((group, gi) => (
          <div key={group.title ?? `group-${gi}`} className="space-y-0.5">
            {group.title ? (
              <p className="px-3 pb-1 pt-2 text-[10px] font-bold uppercase tracking-wider text-white/40">{group.title}</p>
            ) : null}
            {group.items.map((item) => {
              const active = isActive(pathname, item.href);
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  onClick={onNavigate}
                  aria-current={active ? "page" : undefined}
                  className={`flex items-center gap-3 rounded-md px-3 py-2 text-[13px] font-semibold transition ${
                    active ? "bg-white/12 text-white" : "text-white/70 hover:bg-white/8 hover:text-white"
                  }`}
                >
                  <Icon name={item.icon} className="h-[18px] w-[18px]" />
                  {item.label}
                </Link>
              );
            })}
          </div>
        ))}
      </nav>

      <div className="border-t border-white/15 p-3">
        <div className="mb-2 flex items-center gap-2 px-1">
          <span className="flex h-8 w-8 items-center justify-center rounded-full bg-white/15 text-[12px] font-bold">
            {(profile?.display_name ?? profile?.email ?? "A").slice(0, 1).toUpperCase()}
          </span>
          <div className="min-w-0">
            <p className="truncate text-[12px] font-bold text-white">{profile?.display_name ?? "مالك التطبيق"}</p>
            <p className="truncate text-[11px] text-white/60">{profile?.email}</p>
          </div>
        </div>
        <button
          type="button"
          onClick={() => void signOut()}
          className="flex w-full items-center gap-2 rounded-md px-3 py-2 text-[12px] font-semibold text-white/70 transition hover:bg-white/10 hover:text-white"
        >
          <Icon name="logout" className="h-4 w-4" />
          تسجيل الخروج
        </button>
      </div>
    </div>
  );
}

function Shell({ children }: { children: React.ReactNode }) {
  const { profile, sessionEmail, loading, error, reload, signOut } = useAdmin();
  const [drawer, setDrawer] = useState(false);
  const pathname = usePathname();
  const isGate = pathname.replace(/\/+$/, "") === "/admin/gate";

  useEffect(() => {
    setDrawer(false);
  }, [pathname]);

  if (isGate) return <>{children}</>;

  if (loading) {
    return (
      <main className="flex min-h-dvh items-center justify-center bg-surface-low">
        <div className="flex items-center gap-2 text-[13px] text-outline" role="status">
          <span className="h-4 w-4 animate-spin rounded-full border-2 border-brand-tint border-t-brand" />
          جارٍ التحقق من الجلسة…
        </div>
      </main>
    );
  }

  if (!profile) {
    // Three separate states: no session at all, a signed-in account that is not an
    // administrator, and a failed profile query. They used to collapse into one message,
    // so a real session was reported as "تعذّر قراءة صلاحيات الحساب".
    const signedIn = Boolean(sessionEmail);
    const title = !signedIn
      ? "جلسة إدارية مطلوبة"
      : error
        ? "تعذّر قراءة صلاحيات الحساب"
        : "هذا الحساب لا يملك صلاحية الدخول";
    const body = !signedIn
      ? error ?? "افتح شاشة التحقق الإدارية وسجّل الدخول بحساب المدير."
      : error
        ? error
        : `الحساب المسجَّل الآن ${sessionEmail} ليس حساب مدير، ولوحة التحكم لا تمنحه أي صلاحية.`;
    return (
      <main className="flex min-h-dvh items-center justify-center bg-surface-low px-4">
        <div className="w-full max-w-sm rounded-xl border border-surface-high bg-white p-6 text-center">
          <Icon name="lock" className="mx-auto h-8 w-8 text-brand" />
          <h1 className="mt-3 font-display text-[18px] font-bold text-ink">{title}</h1>
          <p className="mt-1 break-words text-[13px] leading-6 text-outline">{body}</p>
          {signedIn ? (
            <div className="mt-4 flex flex-col items-stretch gap-2">
              {error ? (
                <button
                  type="button"
                  onClick={() => void reload()}
                  className="inline-flex min-h-[40px] items-center justify-center rounded-md border border-surface-high px-4 text-[13px] font-bold text-brand"
                >
                  إعادة المحاولة
                </button>
              ) : null}
              <button
                type="button"
                onClick={() => void signOut()}
                className="inline-flex min-h-[40px] items-center justify-center rounded-md bg-brand px-4 text-[13px] font-bold text-white"
              >
                تسجيل الخروج والدخول بحساب المدير
              </button>
            </div>
          ) : (
            <Link href="/admin/gate" className="mt-4 inline-flex min-h-[40px] items-center rounded-md bg-brand px-4 text-[13px] font-bold text-white">
              شاشة التحقق
            </Link>
          )}
        </div>
      </main>
    );
  }

  return (
    <div className="min-h-dvh bg-surface-low lg:flex">
      <aside className="sticky top-0 hidden h-dvh w-64 shrink-0 lg:block">
        <Sidebar />
      </aside>

      {drawer ? (
        <div className="fixed inset-0 z-40 lg:hidden" role="presentation">
          <button type="button" aria-label="إغلاق القائمة" className="absolute inset-0 bg-ink/50" onClick={() => setDrawer(false)} />
          <div className="absolute inset-y-0 right-0 w-72 shadow-float">
            <Sidebar onNavigate={() => setDrawer(false)} />
          </div>
        </div>
      ) : null}

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-30 flex items-center justify-between gap-3 border-b border-surface-high bg-white/95 px-4 py-3 backdrop-blur lg:hidden">
          <button type="button" onClick={() => setDrawer(true)} aria-label="فتح القائمة" className="rounded-md border border-surface-high p-2 text-brand">
            <Icon name="list" className="h-5 w-5" />
          </button>
          <Wordmark />
          <Link href="/parent" className="rounded-md p-2 text-outline" aria-label="العودة إلى التطبيق">
            <Icon name="home" className="h-5 w-5" />
          </Link>
        </header>

        <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-5 sm:px-6 sm:py-7">{children}</main>
      </div>
    </div>
  );
}

export default function AdminLayout({ children }: { children: React.ReactNode }) {
  return (
    <AdminProvider>
      <Shell>{children}</Shell>
    </AdminProvider>
  );
}
