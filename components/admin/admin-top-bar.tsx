"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { Icon } from "@/components/icon";
import { useAdmin } from "@/lib/admin/auth";
import { supabase, supabaseConfigured } from "@/lib/supabase";

type Health = "checking" | "stable" | "down";

function HealthPill({ health, checkedAt }: { health: Health; checkedAt: string | null }) {
  const style =
    health === "stable"
      ? "border-exec-accent/30 bg-exec-accent/10 text-emerald-300"
      : health === "down"
        ? "border-red-500/35 bg-red-500/10 text-red-300"
        : "border-white/10 bg-white/5 text-exec-muted";
  const dot =
    health === "stable"
      ? "bg-emerald-400 shadow-[0_0_10px_2px_rgba(16,185,129,0.55)]"
      : health === "down"
        ? "bg-red-400"
        : "bg-exec-muted";
  const long = health === "stable" ? "الخوادم مستقرة وآمنة" : health === "down" ? "تعذّر الاتصال بالخوادم" : "جارٍ فحص الخوادم";
  const short = health === "stable" ? "مستقرة" : health === "down" ? "انقطاع" : "فحص";
  return (
    <span
      className={`inline-flex shrink-0 items-center gap-2 rounded-full border px-2.5 py-1.5 text-[11px] font-bold ${style}`}
      title={checkedAt ? `${long} · آخر فحص ${checkedAt}` : long}
      role="status"
    >
      <span className={`h-2 w-2 rounded-full ${dot}`} aria-hidden />
      <span className="hidden sm:inline">{long}</span>
      <span className="sm:hidden">{short}</span>
    </span>
  );
}

function BellButton({ pending }: { pending: number }) {
  return (
    <Link
      href="/admin/notifications"
      aria-label={pending > 0 ? `الإشعارات: ${pending} رسالة بانتظار الإرسال` : "الإشعارات"}
      className="relative flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-white/10 bg-white/5 text-exec-muted transition hover:border-white/25 hover:text-white"
    >
      <Icon name="bell" className="h-[18px] w-[18px]" />
      {pending > 0 ? (
        <span className="absolute -right-1 -top-1 flex h-[18px] min-w-[18px] items-center justify-center rounded-full bg-red-500 px-1 text-[9.5px] font-bold text-white ring-2 ring-exec-bg">
          {pending > 9 ? "9+" : pending}
        </span>
      ) : null}
    </Link>
  );
}

function AdminCard({ name, email }: { name: string; email: string }) {
  const initial = (name || email || "A").trim().slice(0, 1).toUpperCase();
  return (
    <Link
      href="/admin/settings"
      className="flex max-w-[190px] shrink-0 items-center gap-2 rounded-full border border-white/10 bg-white/[0.04] py-1 pl-1 pr-2.5 transition hover:border-exec-gold/50 sm:gap-2.5 sm:pr-3"
      aria-label={`حساب المدير ${name} (${email}) — إعدادات الحساب`}
    >
      <span className="min-w-0 text-right">
        <span className="block truncate text-[12px] font-bold leading-tight text-exec-text sm:text-[12.5px]">{name}</span>
        <span className="hidden truncate text-[10.5px] leading-tight text-exec-muted sm:block" dir="ltr">
          {email}
        </span>
      </span>
      <span className="rounded-md border border-exec-gold/35 bg-exec-gold/15 px-1.5 py-0.5 text-[9.5px] font-extrabold tracking-[0.12em] text-exec-gold">
        ADMIN
      </span>
      <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-emerald-400 via-emerald-500 to-cyan-500 text-[12.5px] font-extrabold text-[#04231a] ring-2 ring-white/10">
        {initial}
      </span>
    </Link>
  );
}

export function AdminTopBar({ onSearch }: { onSearch: () => void }) {
  const { profile, sessionEmail } = useAdmin();
  const [health, setHealth] = useState<Health>("checking");
  const [pending, setPending] = useState(0);
  const [checkedAt, setCheckedAt] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    const guard = setTimeout(() => {
      if (!cancelled) setHealth("down");
    }, 8000);

    (async () => {
      if (!supabaseConfigured) {
        clearTimeout(guard);
        setHealth("down");
        return;
      }
      const { error } = await supabase.from("academic_years").select("id", { count: "exact", head: true });
      if (cancelled) return;
      clearTimeout(guard);
      setHealth(error ? "down" : "stable");
      setCheckedAt(new Date().toLocaleTimeString("ar-MA", { hour: "2-digit", minute: "2-digit" }));
      if (!error) {
        const { count } = await supabase
          .from("notifications")
          .select("id", { count: "exact", head: true })
          .in("status", ["draft", "scheduled"]);
        if (!cancelled) setPending(count ?? 0);
      }
    })();

    return () => {
      cancelled = true;
      clearTimeout(guard);
    };
  }, []);

  const name = profile?.display_name ?? "مدير رفيق";
  const email = profile?.email ?? sessionEmail ?? "admin@rafiq.ma";

  return (
    <header className="sticky top-0 z-30 border-b border-white/10 bg-exec-bg/85 backdrop-blur-md">
      <div className="mx-auto flex w-full max-w-6xl items-center gap-2 px-3 py-2.5 sm:px-6 lg:hidden">
        <HealthPill health={health} checkedAt={checkedAt} />
        <BellButton pending={pending} />
        <button
          type="button"
          onClick={onSearch}
          aria-label="بحث شامل في المنصة"
          className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-white/10 bg-white/5 text-exec-muted transition hover:text-white"
        >
          <Icon name="search" className="h-[18px] w-[18px]" />
        </button>
        <div className="flex-1" />
        <AdminCard name={name} email={email} />
      </div>

      <div className="mx-auto hidden w-full max-w-6xl items-center gap-3 px-6 py-3 lg:flex">
        <button
          type="button"
          onClick={onSearch}
          className="flex h-10 w-full max-w-md items-center gap-2.5 rounded-xl border border-white/10 bg-white/[0.04] px-3 text-right text-[12.5px] text-exec-dim transition hover:border-exec-accent/40 hover:text-exec-muted"
        >
          <Icon name="search" className="h-4 w-4" />
          <span className="flex-1">بحث شامل في المنصة…</span>
          <kbd className="rounded border border-white/15 bg-white/5 px-1.5 py-0.5 text-[10px] font-bold tracking-wide text-exec-muted">
            Ctrl K
          </kbd>
        </button>
        <div className="flex-1" />
        <HealthPill health={health} checkedAt={checkedAt} />
        <BellButton pending={pending} />
        <span className="h-6 w-px bg-white/10" aria-hidden />
        <AdminCard name={name} email={email} />
      </div>
    </header>
  );
}
