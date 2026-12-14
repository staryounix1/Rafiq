"use client";

import Image from "next/image";
import Link from "next/link";
import { useRef } from "react";
import { Icon } from "@/components/icon";
import { cn } from "@/components/ui";
import {
  DataError,
  relativeTime,
  type ChildActivity,
  type ChildOverview,
  type ChildSubject,
  type DataState,
} from "./parent-data";

function percentOf(done: number, total: number): number {
  if (total <= 0) return 0;
  return Math.max(0, Math.min(100, Math.round((done / total) * 100)));
}

function dayKey(date: Date): string {
  return `${date.getFullYear()}-${date.getMonth()}-${date.getDate()}`;
}

function streakDays(dates: string[]): number {
  const days = new Set<string>();
  for (const iso of dates) {
    const parsed = new Date(iso);
    if (!Number.isNaN(parsed.getTime())) days.add(dayKey(parsed));
  }
  if (!days.size) return 0;
  const cursor = new Date();
  if (!days.has(dayKey(cursor))) {
    cursor.setDate(cursor.getDate() - 1);
    if (!days.has(dayKey(cursor))) return 0;
  }
  let count = 0;
  while (days.has(dayKey(cursor))) {
    count += 1;
    cursor.setDate(cursor.getDate() - 1);
  }
  return count;
}

type SubjectStatus = { label: string; tone: "mint" | "amber"; icon: "check" | "clock" };

function subjectStatus(percent: number): SubjectStatus {
  if (percent >= 100) return { label: "مكتمل", tone: "mint", icon: "check" };
  if (percent >= 60) return { label: "قيد الإنجاز", tone: "mint", icon: "check" };
  if (percent > 0) return { label: "قيد الإنجاز", tone: "amber", icon: "clock" };
  return { label: "لم يبدأ", tone: "amber", icon: "clock" };
}

function StatChip({
  label,
  value,
  icon,
  iconClass,
}: {
  label: string;
  value: string;
  icon: "star" | "clock";
  iconClass: string;
}) {
  return (
    <div className="flex items-center gap-1 rounded-2xl bg-[#F7F4E7] px-1.5 py-1.5">
      <span className="flex min-w-0 items-baseline gap-1 whitespace-nowrap">
        <span className="text-[8.5px] font-medium leading-4 text-warm-muted">{label}</span>
        <span className="text-[12px] font-bold leading-5 text-warm-forest">{value}</span>
      </span>
      <span className={cn("grid h-5 w-5 shrink-0 place-items-center rounded-full", iconClass)}>
        <Icon name={icon} size={11} />
      </span>
    </div>
  );
}

function MedalArt() {
  return (
    <svg viewBox="0 0 64 64" aria-hidden className="h-14 w-14">
      <defs>
        <linearGradient id="progress-medal-gold" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#F8E4B0" />
          <stop offset="0.55" stopColor="#E4B454" />
          <stop offset="1" stopColor="#C08A2C" />
        </linearGradient>
        <linearGradient id="progress-medal-ribbon" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#17A574" />
          <stop offset="1" stopColor="#0B3B2E" />
        </linearGradient>
      </defs>
      <path d="M26 6h7l2.5 15h-12z" fill="url(#progress-medal-ribbon)" />
      <path d="M38 6h-7l-2.5 15h12z" fill="#0E4F3C" />
      <circle cx="32" cy="41" r="18" fill="url(#progress-medal-gold)" stroke="#B98A2E" strokeWidth="1.4" />
      <circle cx="32" cy="41" r="13.5" fill="none" stroke="#FFFDF9" strokeOpacity="0.6" strokeWidth="1.2" />
      <path
        d="M32 31l3.3 6.7 7.3 1.1-5.3 5.2 1.3 7.3-6.6-3.5-6.6 3.5 1.3-7.3-5.3-5.2 7.3-1.1z"
        fill="#FFFDF9"
        opacity="0.95"
      />
    </svg>
  );
}

export function ParentProgressScreen({
  rows,
  listState,
  listError,
  onRetryList,
  activeId,
  onPick,
  subjects,
  activity,
  state,
  error,
  reload,
}: {
  rows: ChildOverview[];
  listState: DataState;
  listError: string | null;
  onRetryList: () => void;
  activeId: string | null;
  onPick: (id: string) => void;
  subjects: ChildSubject[];
  activity: ChildActivity[];
  state: DataState;
  error: string | null;
  reload: () => void;
}) {
  const switcherRef = useRef<HTMLDetailsElement>(null);
  const child = rows.find((row) => row.id === activeId) ?? rows[0] ?? null;

  const percent = child ? percentOf(child.lessons_completed, child.lessons_total) : 0;
  const streak = streakDays(activity.map((item) => item.updated_at));
  const latest = activity[0] ?? null;
  const extra = activity.slice(1, 5);
  const insightsEmpty = state === "empty" || (!subjects.length && !activity.length);

  return (
    <div className="min-h-dvh pb-4">
      <header className="sticky top-0 z-30 bg-warm-bg/95 backdrop-blur">
        <div className="flex items-center justify-between gap-2 px-4 pb-1 pt-3">
          <div className="flex min-w-0 items-center gap-1">
            <Link
              href="/parent"
              aria-label="رجوع إلى الرئيسية"
              className="grid h-9 w-9 shrink-0 place-items-center rounded-full text-warm-ink"
            >
              <Icon name="arrow-left" size={21} />
            </Link>
            <h1 className="truncate font-display text-[20px] font-bold leading-8 text-warm-ink">التقدّم</h1>
          </div>

          <details
            ref={switcherRef}
            suppressHydrationWarning
            className="relative shrink-0 [&[open]_.switcher-caret]:rotate-180"
          >
            <summary
              aria-label={child ? `عرض تقدّم ${child.full_name}` : "اختيار طفل"}
              className="flex h-9 max-w-[170px] cursor-pointer list-none items-center gap-1.5 rounded-full border border-black/[0.07] bg-warm-card px-2.5 shadow-[0_4px_12px_-10px_rgba(15,23,42,0.55)] [&::-webkit-details-marker]:hidden"
            >
              <span className="grid h-6 w-6 shrink-0 place-items-center rounded-full bg-warm-mint-soft text-warm-forest">
                <Icon name="users" size={13} />
              </span>
              <span className="truncate text-[12px] font-bold text-warm-ink">
                {child ? child.full_name : "اختيار طفل"}
              </span>
              {rows.length > 1 ? (
                <Icon name="chevron-down" size={14} className="switcher-caret shrink-0 text-warm-muted transition-transform" />
              ) : null}
            </summary>

            {rows.length > 1 ? (
              <div
                role="menu"
                className="absolute left-0 top-[calc(100%+6px)] z-40 w-56 overflow-hidden rounded-2xl border border-black/[0.08] bg-warm-card p-1 shadow-[0_18px_40px_-20px_rgba(15,23,42,0.55)]"
              >
                {rows.map((row) => (
                  <button
                    key={row.id}
                    type="button"
                    role="menuitem"
                    onClick={() => {
                      onPick(row.id);
                      switcherRef.current?.removeAttribute("open");
                    }}
                    className={cn(
                      "flex w-full items-center gap-2 rounded-xl px-2 py-2 text-start transition-colors",
                      row.id === child?.id ? "bg-warm-mint-soft" : "hover:bg-black/[0.03]",
                    )}
                  >
                    <span className="grid h-7 w-7 shrink-0 place-items-center rounded-full bg-warm-card text-warm-forest ring-1 ring-black/[0.06]">
                      <Icon name="users" size={13} />
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-[12.5px] font-bold leading-5 text-warm-ink">
                        {row.full_name}
                      </span>
                      <span className="block truncate text-[10.5px] leading-4 text-warm-muted">
                        {row.level_name ?? "بلا مستوى دراسي"}
                      </span>
                    </span>
                    {row.id === child?.id ? (
                      <Icon name="check" size={14} className="shrink-0 text-warm-forest" />
                    ) : null}
                  </button>
                ))}
              </div>
            ) : null}
          </details>
        </div>

        <div className="flex items-center gap-2 px-4 pb-2">
          <span className="h-px flex-1 bg-[linear-gradient(to_left,rgba(217,165,68,0.55),transparent)]" />
          <p className="shrink-0 text-[10px] font-medium leading-5 text-warm-muted">
            متابعة التقدّم الدراسي والمهارات والنتائج
          </p>
          <span className="h-px flex-1 bg-[linear-gradient(to_right,rgba(217,165,68,0.55),transparent)]" />
        </div>
      </header>

      <main className="px-4 pt-1">
        {listState === "loading" ? (
          <div className="mt-2 space-y-3" aria-busy="true" aria-live="polite">
            <div className="h-[214px] animate-pulse rounded-[26px] bg-black/[0.07]" />
            <div className="h-[132px] animate-pulse rounded-2xl bg-black/[0.05]" />
            <div className="h-[120px] animate-pulse rounded-2xl bg-black/[0.05]" />
          </div>
        ) : null}

        {listState === "error" ? (
          <div className="warm-card mt-2 px-3 py-2">
            <DataError message={listError ?? ""} onRetry={onRetryList} />
          </div>
        ) : null}

        {listState === "empty" ? (
          <div className="warm-card mt-2 px-4 py-8 text-center">
            <span className="mx-auto grid h-12 w-12 place-items-center rounded-full bg-warm-mint-soft text-warm-forest">
              <Icon name="users" size={22} />
            </span>
            <p className="mt-3 font-display text-[15px] font-bold text-warm-ink">لا يوجد أبناء مرتبطون بعد</p>
            <p className="mt-1 text-[12px] leading-6 text-warm-muted">
              أضف طفلك الأول لتظهر بيانات التقدّم هنا.
            </p>
            <Link href="/parent/children" className="warm-cta mt-3 text-[12.5px]">
              <Icon name="plus" size={14} />
              إضافة طفل
            </Link>
          </div>
        ) : null}

        {child && listState === "ready" ? (
          <>
            <section
              aria-labelledby="progress-overview"
              className="relative mt-2 overflow-hidden rounded-[26px] bg-[linear-gradient(155deg,#18755A_0%,#125A4A_48%,#0B3B2E_100%)] px-3.5 pb-3 pt-3.5 text-white shadow-[0_22px_44px_-28px_rgba(11,63,48,0.85)]"
            >
              <div
                aria-hidden
                className="pointer-events-none absolute -right-10 -top-12 h-40 w-40 rounded-full bg-white/[0.07]"
              />
              <div className="relative flex items-start gap-1.5">
                <div className="min-w-0 flex-1 pt-1">
                  <div className="flex items-center gap-1.5">
                    <h2 id="progress-overview" className="font-display text-[14px] font-bold leading-6">
                      التقدّم العام في التعلم
                    </h2>
                    <Icon name="chart" size={16} className="shrink-0 text-[#F0C878]" />
                  </div>
                  <div
                    className="mt-2.5 h-2.5 w-full overflow-hidden rounded-full bg-white/25"
                    role="progressbar"
                    aria-valuenow={percent}
                    aria-valuemin={0}
                    aria-valuemax={100}
                    aria-label={`تقدّم ${child.full_name} العام`}
                  >
                    <span
                      className="block h-full rounded-full bg-[linear-gradient(to_left,#5BE0B0,#10B981)]"
                      style={{ width: `${percent}%` }}
                    />
                  </div>
                  <p className="mt-2 text-[11.5px] font-bold leading-5 text-white">
                    {percent}% مكتمل
                    <span className="ms-1.5 font-medium text-white/80">
                      {" "}({child.lessons_completed}/{child.lessons_total}) درسًا
                    </span>
                  </p>
                </div>

                <div className="relative -mt-2 w-[41%] max-w-[152px] shrink-0">
                  <Image
                    src="/generated/progress-hero.jpg"
                    alt=""
                    width={320}
                    height={320}
                    priority
                    className="h-auto w-full"
                    style={{
                      maskImage: "radial-gradient(ellipse at center, #000 56%, transparent 76%)",
                      WebkitMaskImage: "radial-gradient(ellipse at center, #000 56%, transparent 76%)",
                    }}
                  />
                </div>
              </div>

              <div className="relative mt-2 grid grid-cols-3 gap-1.5">
                <StatChip
                  label="المتوسط"
                  value={`${Math.round(child.avg_score)}%`}
                  icon="star"
                  iconClass="bg-[#0E7C5A] text-white"
                />
                <StatChip
                  label="النقاط"
                  value={child.points.toLocaleString("en-US")}
                  icon="star"
                  iconClass="bg-[#F3E3BE] text-[#B8871F]"
                />
                <StatChip
                  label="هذا الأسبوع"
                  value={`${child.week_minutes} د`}
                  icon="clock"
                  iconClass="bg-white text-warm-forest"
                />
              </div>
            </section>

            <section aria-labelledby="progress-subjects" className="warm-card mt-3 px-3.5 pb-2 pt-3">
              <span
                aria-hidden
                className="block h-px w-full bg-[linear-gradient(to_left,rgba(217,165,68,0.55),rgba(217,165,68,0))]"
              />
              <div className="mt-2.5 flex items-center justify-between gap-2">
                <h2 id="progress-subjects" className="min-w-0 truncate font-display text-[15px] font-bold text-warm-ink">
                  تقدّم المواد
                </h2>
                <div className="flex shrink-0 items-center gap-2">
                  <Link href="/parent/subjects" className="warm-link text-[11px]">
                    كل المواد
                    <Icon name="chevron-left" size={13} />
                  </Link>
                  <span className="grid h-8 w-8 place-items-center rounded-xl bg-warm-mint-soft text-warm-forest">
                    <Icon name="book-open" size={16} />
                  </span>
                </div>
              </div>

              {state === "loading" ? (
                <div className="mt-2 space-y-2 pb-1" aria-busy="true">
                  <div className="h-12 animate-pulse rounded-xl bg-black/[0.05]" />
                  <div className="h-12 animate-pulse rounded-xl bg-black/[0.05]" />
                </div>
              ) : null}

              {state === "error" ? (
                <div className="mt-2 pb-1">
                  <DataError message={error ?? ""} onRetry={reload} />
                </div>
              ) : null}

              {state !== "loading" && state !== "error" && subjects.length ? (
                <ul className="mt-1 divide-y divide-black/[0.05] pb-1" role="list">
                  {subjects.map((subject) => {
                    const value = percentOf(subject.lessons_completed, subject.lessons_total);
                    const status = subjectStatus(value);
                    return (
                      <li key={subject.subject_id} className="flex items-center gap-2 py-2.5">
                        <span className="grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-warm-mint-soft text-warm-forest">
                          <Icon name={subject.icon} size={17} />
                        </span>
                        <div className="min-w-0 flex-1">
                          <p className="truncate text-[12.5px] font-bold leading-5 text-warm-ink">
                            {subject.subject_name}
                          </p>
                          <p className="truncate text-[10.5px] leading-4 text-warm-muted">
                            {subject.lessons_completed} من {subject.lessons_total} درسًا
                          </p>
                        </div>
                        <div
                          className="h-1.5 w-14 shrink-0 overflow-hidden rounded-full bg-black/[0.08]"
                          role="progressbar"
                          aria-valuenow={value}
                          aria-valuemin={0}
                          aria-valuemax={100}
                          aria-label={subject.subject_name}
                        >
                          <span
                            className="block h-full rounded-full bg-warm-forest"
                            style={{ width: `${value}%` }}
                          />
                        </div>
                        <span
                          className={cn(
                            "flex shrink-0 items-center gap-1 whitespace-nowrap rounded-full border px-2 py-1 text-[10px] font-bold leading-none",
                            status.tone === "mint"
                              ? "border-[#CFE7DA] bg-warm-mint-soft text-warm-forest"
                              : "border-[#EBD3A3] bg-[#FBF0DA] text-[#7A5210]",
                          )}
                        >
                          {value}% {status.label}
                          <Icon name={status.icon} size={11} strokeWidth={2.6} />
                        </span>
                      </li>
                    );
                  })}
                </ul>
              ) : null}

              {state !== "loading" && state !== "error" && !subjects.length ? (
                <p className="py-4 text-center text-[12px] leading-6 text-warm-muted">
                  لا توجد مواد منشورة لمستوى هذا الطفل بعد.
                </p>
              ) : null}
            </section>

            <section aria-labelledby="progress-log" className="warm-card mt-3 px-3.5 pb-3 pt-3">
              <div className="flex items-center justify-between gap-2">
                <h2 id="progress-log" className="min-w-0 truncate font-display text-[15px] font-bold text-warm-ink">
                  سجل الإنجازات والأنشطة الأخيرة
                </h2>
                <span className="shrink-0 text-[#C89A3E]">
                  <Icon name="trophy" size={18} />
                </span>
              </div>

              <div className="mt-2.5 grid grid-cols-[minmax(0,1fr)_94px] gap-2">
                <div className="min-w-0 rounded-2xl bg-[#FAF7EE] px-2.5 py-2.5">
                  {latest ? (
                    <div className="flex items-start gap-1.5">
                      <div className="min-w-0 flex-1">
                        <p className="line-clamp-2 text-[11px] font-bold leading-5 text-warm-forest">
                          <span className="font-medium text-warm-muted">تم إكمال درس: </span>
                          {latest.lesson_title}
                        </p>
                        <p className="mt-1 text-[10px] leading-4 text-warm-muted">
                          {relativeTime(latest.updated_at)}
                          {latest.score > 0 ? ` • ${latest.score} نقطة` : latest.passed ? " • مكتمل" : " • قيد الإنجاز"}
                        </p>
                      </div>
                      {latest.score > 0 ? (
                        <span className="shrink-0 rounded-lg bg-[linear-gradient(140deg,#F6DFAC,#E6B85A)] px-1.5 py-1 text-[10px] font-bold leading-none text-[#6B4A12] shadow-[0_2px_6px_-3px_rgba(107,74,18,0.6)]">
                          +{latest.score} نقطة
                        </span>
                      ) : null}
                    </div>
                  ) : (
                    <div className="py-1">
                      <p className="text-[12px] font-bold leading-5 text-warm-forest">لا يوجد نشاط مسجَّل بعد</p>
                      <p className="mt-1 text-[10px] leading-4 text-warm-muted">
                        ستظهر إنجازات الطفل هنا بعد أول درس.
                      </p>
                    </div>
                  )}
                </div>

                <div className="flex flex-col items-center justify-center rounded-2xl bg-[#FBF6E9] px-1 py-2 text-center">
                  <MedalArt />
                  <p className="mt-1 text-[9.5px] font-medium leading-3 text-warm-muted">أسبوع متواصل</p>
                  <p className="mt-0.5 text-[15px] font-bold leading-6 text-warm-forest">
                    {streak > 0 ? `${streak} أيام` : "0 يوم"}
                  </p>
                </div>
              </div>

              {extra.length ? (
                <details
                  suppressHydrationWarning
                  className="mt-2 border-t border-black/[0.05] pt-1.5 [&[open]_.log-caret]:rotate-180"
                >
                  <summary className="flex w-full cursor-pointer list-none items-center gap-1 text-[10.5px] font-bold text-warm-forest [&::-webkit-details-marker]:hidden">
                    <Icon name="chevron-down" size={12} className="log-caret transition-transform" />
                    كل الأنشطة الأخيرة ({activity.length})
                  </summary>
                  <ul className="mt-1 divide-y divide-black/[0.05]" role="list">
                    {extra.map((item) => (
                      <li key={`${item.lesson_id}-${item.updated_at}`} className="flex items-center gap-2 py-2">
                        <span className="grid h-7 w-7 shrink-0 place-items-center rounded-lg bg-warm-mint-soft text-warm-forest">
                          <Icon name={item.icon ?? "book-open"} size={13} />
                        </span>
                        <div className="min-w-0 flex-1">
                          <p className="truncate text-[11.5px] font-bold leading-5 text-warm-ink">
                            {item.lesson_title}
                          </p>
                          <p className="truncate text-[10px] leading-4 text-warm-muted">
                            {item.subject_name ?? "بدون مادة"} • {relativeTime(item.updated_at)}
                          </p>
                        </div>
                        {item.score > 0 ? (
                          <span className="shrink-0 text-[10.5px] font-bold text-[#7A5210]">+{item.score}</span>
                        ) : null}
                      </li>
                    ))}
                  </ul>
                </details>
              ) : null}

              {insightsEmpty && !latest ? (
                <p className="pb-1 text-center text-[10.5px] leading-5 text-warm-muted">
                  سيبدأ السجل بعد إنجاز الطفل أول درس.
                </p>
              ) : null}
            </section>
          </>
        ) : null}
      </main>
    </div>
  );
}
