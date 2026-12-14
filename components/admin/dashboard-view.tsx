"use client";

import Link from "next/link";
import { Icon } from "@/components/icon";

/* ------------------------------------------------------------------ types */

export type RecentLesson = {
  id: string;
  title: string;
  status: string;
  updatedAt: string;
  subject: string | null;
  level: string | null;
  icon: string;
  tone: string;
};

export type AuditEntry = {
  id: number;
  actor: string;
  action: string;
  entity: string;
  subject: string | null;
  icon: string;
  time: string;
};

export type Snapshot = {
  lessons: number;
  published: number;
  drafts: number;
  hidden: number;
  units: number;
  unitsActive: number;
  subjects: number;
  questions: number;
  linkedQuestions: number;
  logins: number;
  failedLogins: number;
  recentLessons: RecentLesson[];
  audit: AuditEntry[];
  lessonSeries: number[];
  loginSeries: number[];
  unitBars: number[];
  questionBars: number[];
};

export type Clock = { greeting: string; date: string };

/* ------------------------------------------------------------- formatting */

const dateFmt = new Intl.DateTimeFormat("ar-MA-u-nu-latn", { day: "2-digit", month: "2-digit", year: "numeric" });
const timeFmt = new Intl.DateTimeFormat("ar-MA-u-nu-latn", { hour: "2-digit", minute: "2-digit", second: "2-digit" });

export function shortDate(iso: string) {
  const date = new Date(iso);
  return Number.isNaN(date.getTime()) ? "—" : dateFmt.format(date);
}

export function relativeTime(iso: string) {
  const time = new Date(iso).getTime();
  if (Number.isNaN(time)) return "";
  const minutes = Math.round((Date.now() - time) / 60_000);
  if (minutes < 1) return "الآن";
  if (minutes < 60) return `منذ ${minutes} دقيقة`;
  const hours = Math.round(minutes / 60);
  if (hours < 24) return `منذ ${hours} ساعة`;
  const days = Math.round(hours / 24);
  if (days === 1) return "منذ يوم";
  if (days < 30) return `منذ ${days} أيام`;
  const months = Math.round(days / 30);
  return months <= 1 ? "منذ شهر" : `منذ ${months} أشهر`;
}

export function dailyBuckets(dates: string[], days = 14) {
  const now = Date.now();
  const buckets = Array.from({ length: days }, () => 0);
  for (const iso of dates) {
    const time = new Date(iso).getTime();
    if (Number.isNaN(time)) continue;
    const index = days - 1 - Math.floor((now - time) / 86_400_000);
    if (index >= 0 && index < days) buckets[index] += 1;
  }
  return buckets;
}

export function topBars(values: number[], limit = 7) {
  return [...values].sort((a, b) => b - a).slice(0, limit);
}

const statusNames: Record<string, string> = {
  published: "منشور",
  draft: "مسودة",
  hidden: "مخفي",
  in_review: "قيد المراجعة",
  approved: "معتمد",
  scheduled: "مجدول",
  archived: "مؤرشف",
  ai_draft: "مسودة آلية",
};

const statusStyles: Record<string, string> = {
  published: "border-emerald-400/30 bg-emerald-500/15 text-emerald-300",
  draft: "border-white/15 bg-white/[0.07] text-exec-muted",
  hidden: "border-amber-400/25 bg-amber-500/10 text-amber-300",
  in_review: "border-sky-400/25 bg-sky-500/10 text-sky-300",
  ai_draft: "border-violet-400/25 bg-violet-500/10 text-violet-300",
};

const toneTiles: Record<string, string> = {
  brand: "from-emerald-500/90 to-teal-800/95",
  success: "from-emerald-400/90 to-green-800/95",
  info: "from-sky-400/90 to-cyan-800/95",
  coral: "from-rose-400/90 to-orange-700/95",
  amber: "from-amber-300/90 to-orange-700/95",
};

/* ------------------------------------------------------------ components */

function MicroBars({ series, tone = "emerald" }: { series: number[]; tone?: "emerald" | "cyan" | "gold" }) {
  const peak = Math.max(1, ...series);
  const filled = series.some((value) => value > 0);
  const bars = filled ? series : series.map(() => 0.18);
  const color =
    tone === "cyan"
      ? "from-cyan-400/90 to-cyan-500/20"
      : tone === "gold"
        ? "from-exec-gold/90 to-exec-gold/20"
        : "from-emerald-400/90 to-emerald-500/20";
  return (
    <div className="flex h-6 w-full items-end gap-[3px]" aria-hidden>
      {bars.map((value, index) => {
        const height = Math.max(2, Math.round((value / peak) * 24));
        return <span key={index} className={`flex-1 rounded-[2px] bg-gradient-to-t ${color}`} style={{ height }} />;
      })}
    </div>
  );
}

function KpiCard({
  href,
  title,
  icon,
  value,
  unit,
  children,
  series,
  bars,
  tone = "emerald",
}: {
  href: string;
  title: string;
  icon: string;
  value: number;
  unit: string;
  children: React.ReactNode;
  series?: number[];
  bars?: number[];
  tone?: "emerald" | "cyan" | "gold";
}) {
  const tile =
    tone === "cyan"
      ? "border-cyan-400/25 bg-cyan-400/10 text-cyan-300"
      : tone === "gold"
        ? "border-exec-gold/30 bg-exec-gold/10 text-exec-gold"
        : "border-emerald-400/25 bg-emerald-400/10 text-emerald-300";
  const number = value.toLocaleString("ar-MA-u-nu-latn");
  const strip = series ?? bars ?? [];
  return (
    <Link
      href={href}
      className="exec-card exec-card-link flex min-h-[146px] flex-col gap-2.5 p-3.5 text-exec-text sm:p-4"
      aria-label={`${title}: ${number} ${unit}`}
    >
      <div className="flex items-start justify-between gap-2">
        <p className="pt-1 text-[11.5px] font-bold leading-4 text-exec-muted">{title}</p>
        <span className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border ${tile} sm:h-9 sm:w-9`}>
          <Icon name={icon} className="h-4 w-4 sm:h-[18px] sm:w-[18px]" />
        </span>
      </div>
      <p className="flex items-baseline gap-1.5">
        <span className="font-display text-[28px] font-extrabold leading-none tabular-nums text-white sm:text-[30px]">{number}</span>
        <span className="text-[11px] font-semibold text-exec-muted">{unit}</span>
      </p>
      <div className="min-h-[16px] text-[10.5px] font-semibold leading-4 text-exec-muted">{children}</div>
      <div className="mt-auto pt-1">
        <MicroBars series={strip.length ? strip : [0, 0]} tone={tone} />
      </div>
    </Link>
  );
}

function StatusChip({ status }: { status: string }) {
  return (
    <span
      className={`inline-flex shrink-0 items-center rounded-full border px-2 py-0.5 text-[10px] font-bold ${
        statusStyles[status] ?? "border-white/15 bg-white/5 text-exec-muted"
      }`}
    >
      {statusNames[status] ?? status}
    </span>
  );
}

export function DashboardSkeleton() {
  return (
    <div className="mx-auto w-full max-w-6xl px-4 pb-6 sm:px-6" aria-busy="true" aria-live="polite">
      <span className="sr-only">جارٍ تحميل أرقام لوحة التحكم…</span>
      <div className="mt-5 h-9 w-2/3 max-w-xs animate-pulse rounded-lg bg-white/[0.06]" />
      <div className="mt-2 h-4 w-1/2 max-w-sm animate-pulse rounded bg-white/[0.04]" />
      <div className="mt-5 grid grid-cols-2 gap-2 sm:grid-cols-4">
        {Array.from({ length: 4 }).map((_, index) => (
          <div key={index} className="h-11 animate-pulse rounded-xl bg-white/[0.05]" />
        ))}
      </div>
      <div className="mt-3 grid grid-cols-2 gap-3 lg:grid-cols-4">
        {Array.from({ length: 4 }).map((_, index) => (
          <div key={index} className="exec-card h-[132px] animate-pulse" />
        ))}
      </div>
      <div className="mt-3 grid gap-3 lg:grid-cols-[1.4fr_1fr]">
        <div className="exec-card h-[320px] animate-pulse" />
        <div className="exec-card h-[320px] animate-pulse" />
      </div>
    </div>
  );
}

export function DashboardError({ message, onRetry }: { message: string; onRetry: () => void }) {
  return (
    <div className="mx-auto mt-8 w-full max-w-lg px-4">
      <div className="exec-card p-5 text-center">
        <span className="mx-auto flex h-11 w-11 items-center justify-center rounded-full border border-red-400/30 bg-red-500/10 text-red-300">
          <Icon name="warning" className="h-5 w-5" />
        </span>
        <h2 className="mt-3 font-display text-[16px] font-bold text-white">تعذّر تحميل بيانات اللوحة</h2>
        <p className="mt-1 break-words text-[12.5px] leading-6 text-exec-muted">{message}</p>
        <button
          type="button"
          onClick={onRetry}
          className="exec-primary mt-4 inline-flex min-h-[42px] items-center gap-2 rounded-xl px-4 text-[12.5px] font-extrabold"
        >
          <Icon name="refresh" className="h-4 w-4" />
          إعادة المحاولة
        </button>
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ view */

export function DashboardView({
  snapshot,
  name,
  clock,
  staleError,
  updatedAt,
  refreshing,
  onRefresh,
  onRetry,
}: {
  snapshot: Snapshot;
  name: string;
  clock: Clock | null;
  staleError?: string | null;
  updatedAt?: string | null;
  refreshing?: boolean;
  onRefresh?: () => void;
  onRetry?: () => void;
}) {
  const lastUpdate = updatedAt ? timeFmt.format(new Date(updatedAt)) : null;
  return (
    <div className="mx-auto w-full max-w-6xl px-4 pb-6 sm:px-6">
      <section className="relative flex items-center justify-between gap-4 overflow-hidden pt-5 sm:pt-7">
        <div className="pointer-events-none absolute -right-10 -top-24 h-64 w-64 rounded-full bg-emerald-500/15 blur-3xl exec-glow" aria-hidden />
        <div className="relative min-w-0">
          <h1 className="font-display text-[23px] font-extrabold leading-tight text-white sm:text-[30px]">
            {clock ? `${clock.greeting} ` : ""}
            {name} <span aria-hidden>👋</span>
          </h1>
          <p className="mt-1.5 max-w-md text-[12.5px] leading-6 text-exec-muted sm:text-[13.5px]">
            {`هذه حالة المحتوى التعليمي الآن — ${snapshot.published} درسًا منشورًا و${snapshot.drafts} مسودة، و${snapshot.unitsActive} وحدة متاحة للمتعلمين.`}
          </p>
          <div className="mt-2 flex flex-wrap items-center gap-1.5 text-[11px] text-exec-muted">
            {clock ? <span>{clock.date}</span> : null}
            <span
              className="inline-flex items-center gap-1.5 rounded-full border border-emerald-400/30 bg-emerald-500/10 px-2 py-0.5 font-bold text-emerald-300"
              role="status"
            >
              <span className="relative flex h-1.5 w-1.5" aria-hidden>
                <span className="absolute inline-flex h-full w-full rounded-full bg-emerald-400/70 motion-safe:animate-ping" />
                <span className="relative inline-flex h-1.5 w-1.5 rounded-full bg-emerald-400" />
              </span>
              مباشر
            </span>
            <span aria-live="polite">
              {refreshing ? "جارٍ التحديث…" : lastUpdate ? `آخر تحديث ${lastUpdate}` : "أول تحميل…"}
            </span>
            {onRefresh ? (
              <button
                type="button"
                onClick={onRefresh}
                disabled={refreshing}
                className="inline-flex items-center gap-1 rounded-md border border-white/10 bg-white/5 px-1.5 py-0.5 font-bold text-exec-muted transition hover:border-emerald-400/40 hover:text-white disabled:opacity-60"
              >
                <Icon name="refresh" className="h-3 w-3" />
                تحديث
              </button>
            ) : null}
          </div>
        </div>
        <div className="relative shrink-0" aria-hidden>
          <div className="absolute inset-0 rounded-full bg-emerald-500/25 blur-2xl exec-glow" />
          <div className="relative flex flex-col items-center">
            <div className="rounded-2xl border border-emerald-400/30 bg-[#0B1F19] p-2.5 shadow-[0_0_38px_-8px_rgba(16,185,129,0.6)] sm:p-3">
              <Icon name="book-open" className="h-8 w-8 text-emerald-300 sm:h-10 sm:w-10" strokeWidth={1.4} />
            </div>
            <p className="mt-2 font-display text-[16px] font-extrabold leading-none text-white sm:text-[22px]">رفيق</p>
            <p className="mt-1 text-[8px] font-bold tracking-[0.28em] text-exec-dim sm:text-[9px]">— RAFIQ —</p>
          </div>
        </div>
      </section>

      {staleError ? (
        <div className="mt-4 rounded-xl border border-red-400/25 bg-red-500/10 px-3 py-2 text-[12px] text-red-200" role="alert">
          تعذّر تحديث البيانات: {staleError} —{" "}
          <button type="button" onClick={onRetry} className="font-bold underline">
            إعادة المحاولة
          </button>
        </div>
      ) : null}

      <section className="mt-4 grid grid-cols-2 gap-2 sm:grid-cols-4" aria-label="إجراءات سريعة">
        <Link
          href="/admin/lessons"
          className="exec-primary flex min-h-[48px] items-center justify-between gap-2 rounded-xl px-3 text-[12.5px] font-extrabold transition focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-300"
        >
          <span className="flex items-center gap-1.5">
            <span aria-hidden className="text-[14px] leading-none">+</span>
            درس جديد
          </span>
          <Icon name="book-open" className="h-4 w-4" />
        </Link>
        {[
          { href: "/admin/units", label: "وحدة جديدة", icon: "layers" },
          { href: "/admin/subjects", label: "مادة جديدة", icon: "book" },
          { href: "/admin/years", label: "سنة دراسية جديدة", icon: "calendar" },
        ].map((action) => (
          <Link
            key={action.href}
            href={action.href}
            className="exec-pill flex min-h-[48px] items-center justify-between gap-2 rounded-xl px-3 text-[12px] font-bold text-exec-text transition focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-300"
          >
            <span className="flex items-center gap-1.5">
              <span aria-hidden className="text-[13px] leading-none text-exec-muted">+</span>
              {action.label}
            </span>
            <Icon name={action.icon} className="h-4 w-4 text-exec-muted" />
          </Link>
        ))}
      </section>

      <section className="mt-3 grid grid-cols-2 gap-3 lg:grid-cols-4" aria-label="مؤشرات المنصة">
        <KpiCard href="/admin/lessons" title="الدروس الكلية" icon="book-open" value={snapshot.lessons} unit="درس" series={snapshot.lessonSeries}>
          <span className="flex items-center gap-2 whitespace-nowrap">
            <span className="flex items-center gap-1">
              <span className="h-1.5 w-1.5 rounded-full bg-emerald-400" aria-hidden />
              {snapshot.published} منشور
            </span>
            <span className="flex items-center gap-1">
              <span className="h-1.5 w-1.5 rounded-full bg-exec-muted" aria-hidden />
              {snapshot.drafts} مسودة
            </span>
          </span>
        </KpiCard>
        <KpiCard href="/admin/units" title="الوحدات الدراسية" icon="layers" value={snapshot.units} unit="وحدة" bars={snapshot.unitBars} tone="cyan">
          <span className="whitespace-nowrap">
            {snapshot.subjects} مادة · {snapshot.unitsActive} متاحة
          </span>
        </KpiCard>
        <KpiCard href="/admin/questions" title="بنك الأسئلة" icon="medal" value={snapshot.questions} unit="سؤال" bars={snapshot.questionBars} tone="gold">
          <span className="whitespace-nowrap">{snapshot.linkedQuestions} مرتبطة بالدروس</span>
        </KpiCard>
        <KpiCard href="/admin/security" title="الأمان والسجلات" icon="shield" value={snapshot.logins} unit="محاولة دخول" series={snapshot.loginSeries}>
          <span className="whitespace-nowrap">
            {snapshot.failedLogins ? `${snapshot.failedLogins} محاولة فاشلة` : "لا محاولات فاشلة"}
          </span>
        </KpiCard>
      </section>

      <div className="mt-3 grid gap-3 lg:grid-cols-[1.4fr_1fr] lg:items-start">
        <section className="exec-card overflow-hidden" aria-labelledby="recent-lessons">
          <header className="flex items-center justify-between gap-2 border-b border-white/10 px-4 py-3">
            <h2 id="recent-lessons" className="flex items-center gap-2 text-[13px] font-bold text-exec-text">
              <Icon name="file" className="h-[18px] w-[18px] text-exec-muted" />
              أحدث الدروس تعديلًا
            </h2>
            <Link href="/admin/lessons" className="text-[11.5px] font-bold text-emerald-300 transition hover:text-emerald-200">
              كل الدروس
            </Link>
          </header>

          {snapshot.recentLessons.length === 0 ? (
            <div className="px-4 py-10 text-center">
              <Icon name="book-open" className="mx-auto h-7 w-7 text-exec-dim" />
              <p className="mt-2 text-[12.5px] text-exec-muted">لا دروس بعد.</p>
              <Link href="/admin/lessons" className="mt-3 inline-flex items-center gap-1.5 text-[12px] font-bold text-emerald-300">
                أنشئ أول درس
                <Icon name="arrow-left" className="h-3.5 w-3.5" />
              </Link>
            </div>
          ) : (
            <ul className="divide-y divide-white/[0.06]">
              {snapshot.recentLessons.map((lesson) => (
                <li key={lesson.id}>
                  <Link
                    href={`/admin/lessons/edit?id=${lesson.id}`}
                    className="flex items-center gap-3 px-4 py-3 transition hover:bg-white/[0.03] focus-visible:bg-white/5 focus-visible:outline-none"
                  >
                    <span
                      className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-lg bg-gradient-to-br ${
                        toneTiles[lesson.tone] ?? toneTiles.brand
                      } ring-1 ring-white/10`}
                      aria-hidden
                    >
                      <Icon name={lesson.icon} className="h-5 w-5 text-white/90" />
                    </span>
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-[13px] font-bold text-white">{lesson.title}</p>
                      <p className="truncate text-[11px] text-exec-muted">
                        {lesson.subject ?? "بلا مادة"}
                        {lesson.level ? ` · ${lesson.level}` : ""}
                      </p>
                      <p className="mt-1 flex items-center gap-1 text-[10.5px] tabular-nums text-exec-dim">
                        <Icon name="calendar" className="h-3 w-3" />
                        {shortDate(lesson.updatedAt)}
                      </p>
                    </div>
                    <StatusChip status={lesson.status} />
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </section>

        <div className="space-y-3">
          <section className="exec-card overflow-hidden" aria-labelledby="audit-feed">
            <header className="flex items-center justify-between gap-2 border-b border-white/10 px-4 py-3">
              <h2 id="audit-feed" className="flex items-center gap-2 text-[13px] font-bold text-exec-text">
                <Icon name="history" className="h-[18px] w-[18px] text-emerald-300" />
                آخر عمليات إدارة المحتوى
              </h2>
              <Link href="/admin/audit" className="text-[11.5px] font-bold text-emerald-300 transition hover:text-emerald-200">
                السجل الكامل
              </Link>
            </header>

            {snapshot.audit.length === 0 ? (
              <div className="px-4 py-8 text-center">
                <p className="text-[12.5px] text-exec-muted">لا عمليات مسجّلة بعد. أول تعديل سيظهر هنا.</p>
              </div>
            ) : (
              <ol className="relative px-4 py-3">
                <span className="absolute bottom-4 right-[22px] top-5 w-px bg-gradient-to-b from-emerald-400/40 via-white/10 to-transparent" aria-hidden />
                {snapshot.audit.map((item) => (
                  <li key={item.id} className="relative flex items-start gap-3 py-2">
                    <span className="absolute right-0 top-[13px] h-2.5 w-2.5 rounded-full bg-emerald-400 ring-4 ring-emerald-400/10" aria-hidden />
                    <div className="min-w-0 flex-1 pr-4">
                      <p className="truncate text-[12.5px] font-bold text-white" dir="ltr">
                        {item.actor}
                      </p>
                      <p className="text-[11.5px] leading-5 text-exec-muted">
                        {item.action} {item.entity}
                        {item.subject ? <span className="text-exec-dim"> — {item.subject}</span> : null}
                      </p>
                      <p className="text-[10.5px] text-exec-dim">{item.time}</p>
                    </div>
                    <span className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-emerald-400/25 bg-emerald-400/10 text-emerald-300">
                      <Icon name={item.icon} className="h-4 w-4" />
                    </span>
                  </li>
                ))}
              </ol>
            )}
          </section>

          <section className="exec-card p-4" aria-labelledby="admin-alerts">
            <h2 id="admin-alerts" className="flex items-center gap-2 text-[13px] font-bold text-exec-text">
              <Icon name="warning" className="h-[18px] w-[18px] text-exec-gold" />
              ما يحتاج انتباهك
            </h2>
            <ul className="mt-2 space-y-1">
              {[
                {
                  title: `${snapshot.drafts} درسًا في المسودة${snapshot.hidden ? ` · ${snapshot.hidden} مخفي` : ""}`,
                  desc: snapshot.drafts ? "لم تظهر بعد للمتعلمين." : "لا مسودات معلّقة.",
                  icon: "pencil",
                  tone: snapshot.drafts ? "gold" : "muted",
                  href: "/admin/lessons",
                },
                {
                  title:
                    snapshot.questions === snapshot.linkedQuestions
                      ? `${snapshot.questions} سؤالًا مرتبطًا بدروسه`
                      : `${snapshot.questions - snapshot.linkedQuestions} سؤالًا بلا درس`,
                  desc: snapshot.questions === snapshot.linkedQuestions ? "كل التمارين مرتبطة." : "اربطها أو احذفها من البنك.",
                  icon: "medal",
                  tone: snapshot.questions === snapshot.linkedQuestions ? "muted" : "gold",
                  href: "/admin/questions",
                },
                {
                  title: `${snapshot.logins} محاولة دخول إداري`,
                  desc: `${snapshot.failedLogins} فاشلة · كل المحاولات مسجّلة بالوقت.`,
                  icon: "shield",
                  tone: "muted",
                  href: "/admin/security",
                },
              ].map((alert) => (
                <li key={alert.title}>
                  <Link
                    href={alert.href}
                    className="flex items-start gap-2.5 rounded-lg p-2 transition hover:bg-white/[0.04] focus-visible:bg-white/5 focus-visible:outline-none"
                  >
                    <span
                      className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-md ${
                        alert.tone === "gold"
                          ? "border border-exec-gold/30 bg-exec-gold/10 text-exec-gold"
                          : "border border-white/10 bg-white/5 text-exec-muted"
                      }`}
                    >
                      <Icon name={alert.icon} className="h-3.5 w-3.5" />
                    </span>
                    <span className="min-w-0">
                      <span className="block text-[12px] font-bold text-exec-text">{alert.title}</span>
                      <span className="block text-[11px] leading-5 text-exec-muted">{alert.desc}</span>
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          </section>
        </div>
      </div>
    </div>
  );
}
