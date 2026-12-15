"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { Icon } from "@/components/icon";
import { Wordmark } from "@/components/logo";
import { AdminMobileNav } from "@/components/admin/admin-mobile-nav";
import { AdminTopBar } from "@/components/admin/admin-top-bar";
import { AdminCommandPalette } from "@/components/admin/command-palette";
import { isActive, navGroups } from "@/components/admin/nav";
import { AdminProvider, useAdmin } from "@/lib/admin/auth";

function Sidebar({ onNavigate }: { onNavigate?: () => void }) {
  const pathname = usePathname();
  const { profile, signOut } = useAdmin();

  return (
    <div className="relative flex h-full flex-col overflow-hidden border-white/10 bg-[#0B0F14] text-exec-text lg:border-l">
      <div
        className="pointer-events-none absolute inset-x-0 top-0 h-44"
        style={{ backgroundImage: "radial-gradient(360px 200px at 100% 0%, rgba(16,185,129,0.16), transparent 72%)" }}
        aria-hidden
      />
      <div className="relative flex items-center justify-between px-5 pb-5 pt-6">
        <Wordmark tone="light" />
        <span className="rounded-md border border-exec-gold/35 bg-exec-gold/15 px-2 py-0.5 text-[10px] font-extrabold tracking-[0.14em] text-exec-gold">
          ADMIN
        </span>
      </div>

      <nav className="relative flex-1 space-y-4 overflow-y-auto px-2 pb-4" aria-label="أقسام لوحة التحكم">
        {navGroups.map((group, gi) => (
          <div key={group.title ?? `group-${gi}`} className="space-y-0.5">
            {group.title ? (
              <p className="px-3 pb-1 pt-2 text-[10px] font-bold uppercase tracking-wider text-exec-dim">{group.title}</p>
            ) : null}
            {group.items.map((item) => {
              const active = isActive(pathname, item.href);
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  onClick={onNavigate}
                  aria-current={active ? "page" : undefined}
                  className={`group relative flex items-center gap-3 rounded-lg px-3 py-2 text-[13px] font-semibold transition ${
                    active ? "bg-exec-accent/[0.12] text-white" : "text-exec-muted hover:bg-white/5 hover:text-exec-text"
                  }`}
                >
                  {active ? (
                    <span
                      className="absolute inset-y-1.5 right-0 w-[3px] rounded-full bg-emerald-400 shadow-[0_0_10px_1px_rgba(16,185,129,0.7)]"
                      aria-hidden
                    />
                  ) : null}
                  <Icon
                    name={item.icon}
                    className={`h-[18px] w-[18px] transition ${active ? "text-emerald-300" : "text-exec-dim group-hover:text-exec-muted"}`}
                  />
                  {item.label}
                </Link>
              );
            })}
          </div>
        ))}
      </nav>

      <div className="relative border-t border-white/10 p-3">
        <div className="mb-2 flex items-center gap-2 rounded-lg border border-white/10 bg-white/[0.03] p-2">
          <span className="flex h-8 w-8 items-center justify-center rounded-full bg-gradient-to-br from-emerald-400 via-emerald-500 to-cyan-500 text-[12px] font-extrabold text-[#04231a]">
            {(profile?.display_name ?? profile?.email ?? "A").slice(0, 1).toUpperCase()}
          </span>
          <div className="min-w-0">
            <p className="truncate text-[12px] font-bold text-exec-text">{profile?.display_name ?? "مالك التطبيق"}</p>
            <p className="truncate text-[11px] text-exec-muted" dir="ltr">
              {profile?.email}
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={() => void signOut()}
          className="flex w-full items-center gap-2 rounded-md px-3 py-2 text-[12px] font-semibold text-exec-muted transition hover:bg-red-500/10 hover:text-red-300"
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
  const [palette, setPalette] = useState(false);
  const pathname = usePathname();
  const isGate = pathname.replace(/\/+$/, "") === "/admin/gate";
  const isDashboard = pathname.replace(/\/+$/, "") === "/admin";
  // The lesson studio is written for the same dark shell as the dashboard:
  // its three columns need the full width and the exec top bar.
  const isStudio = pathname.startsWith("/admin/lessons/new");
  // The lessons list shares the studio's dark identity so the two screens match.
  const isLessonList = ["/admin/lessons", "/admin/units"].includes(pathname.replace(/\/+$/, ""));
  // The AI curriculum studio uses the same three-column exec shell.
  const isAiStudio = pathname.startsWith("/admin/curriculum/ai-studio");
  const isExec = isDashboard || isStudio || isLessonList || isAiStudio;

  useEffect(() => {
    setDrawer(false);
  }, [pathname]);

  useEffect(() => {
    if (!profile) return;
    const onKey = (event: KeyboardEvent) => {
      if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === "k") {
        event.preventDefault();
        setPalette((open) => !open);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [profile]);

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
    <div className={`min-h-dvh lg:flex ${isExec ? "admin-exec" : "bg-surface-low"}`}>
      <aside className="sticky top-0 hidden h-dvh w-64 shrink-0 lg:block">
        <Sidebar />
      </aside>

      {drawer ? (
        <div className="fixed inset-0 z-40 lg:hidden" role="presentation">
          <button type="button" aria-label="إغلاق القائمة" className="absolute inset-0 bg-ink/60 backdrop-blur-sm" onClick={() => setDrawer(false)} />
          <div className="absolute inset-y-0 right-0 w-72 shadow-float">
            <Sidebar onNavigate={() => setDrawer(false)} />
          </div>
        </div>
      ) : null}

      <div className="flex min-w-0 flex-1 flex-col">
        {isExec ? (
          <AdminTopBar onSearch={() => setPalette(true)} />
        ) : (
          <header className="sticky top-0 z-30 flex items-center justify-between gap-3 border-b border-surface-high bg-white/95 px-4 py-3 backdrop-blur lg:hidden">
            <button type="button" onClick={() => setDrawer(true)} aria-label="فتح القائمة" className="rounded-md border border-surface-high p-2 text-brand">
              <Icon name="list" className="h-5 w-5" />
            </button>
            <Wordmark />
            <Link href="/parent" className="rounded-md p-2 text-outline" aria-label="العودة إلى التطبيق">
              <Icon name="home" className="h-5 w-5" />
            </Link>
          </header>
        )}

        <main className={isExec ? "w-full flex-1 pb-24 lg:pb-10" : "mx-auto w-full max-w-6xl flex-1 px-4 py-5 sm:px-6 sm:py-7"}>
          {children}
        </main>
      </div>

      {isExec ? <AdminMobileNav onMore={() => setDrawer(true)} /> : null}
      <AdminCommandPalette open={palette} onClose={() => setPalette(false)} />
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
