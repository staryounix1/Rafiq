"use client";

import Image from "next/image";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { Icon } from "@/components/icon";
import { PrintButton } from "@/components/print-button";
import { cn } from "@/components/ui";
import {
  DataError,
  relativeTime,
  type ChildActivity,
  type ChildOverview,
  type ChildSubject,
  type DataState,
} from "./parent-data";

type Period = "week" | "last" | "month";

const periods: { key: Period; label: string }[] = [
  { key: "week", label: "هذا الأسبوع" },
  { key: "last", label: "الأسبوع الماضي" },
  { key: "month", label: "آخر 30 يوماً" },
];

function inPeriod(iso: string, period: Period): boolean {
  const age = Date.now() - new Date(iso).getTime();
  if (period === "week") return age <= 7 * 86_400_000;
  if (period === "last") return age > 7 * 86_400_000 && age <= 14 * 86_400_000;
  return age <= 30 * 86_400_000;
}

function pct(score: number, max: number): number {
  if (max <= 0) return 0;
  return Math.max(0, Math.min(100, Math.round((score / max) * 100)));
}

function StatTile({
  value,
  label,
  icon,
  highlight,
}: {
  value: string;
  label: string;
  icon: "headphones" | "star" | "check" | "book-open";
  highlight?: boolean;
}) {
  return (
    <div
      className={cn(
        "flex flex-col items-center gap-1 rounded-2xl px-1 py-3 text-center",
        highlight ? "bg-warm-amber-soft" : "bg-[#F3F7F1]",
      )}
    >
      <span
        className={cn(
          "grid h-9 w-9 place-items-center rounded-full",
          highlight
            ? "bg-[linear-gradient(140deg,#F6DFAC,#E6B85A)] text-[#6B4A12]"
            : "bg-warm-mint-soft text-warm-forest",
        )}
      >
        <Icon name={icon} size={16} />
      </span>
      <span className="font-display text-[17px] font-bold leading-6 text-warm-ink">{value}</span>
      <span className="text-[9px] font-medium leading-[14px] text-warm-muted">{label}</span>
    </div>
  );
}

export function ParentReportScreen({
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
  const childSwitchRef = useRef<HTMLDetailsElement>(null);
  const periodSwitchRef = useRef<HTMLDetailsElement>(null);
  const child = rows.find((row) => row.id === activeId) ?? rows[0] ?? null;

  const [period, setPeriod] = useState<Period>("month");
  const [shareState, setShareState] = useState<"idle" | "copied" | "shared" | "manual">("idle");
  const [shareUrl, setShareUrl] = useState("");

  useEffect(() => {
    const param = new URLSearchParams(window.location.search).get("child");
    if (param && param !== activeId) onPick(param);
    // Only the first render reads the address bar; later taps pick in place.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const scoped = activity.filter((a) => inPeriod(a.updated_at, period));
  const avg = scoped.length
    ? Math.round((scoped.reduce((sum, a) => sum + pct(a.score, a.max_score), 0) / scoped.length) * 10) / 10
    : 0;
  const minutes = scoped.reduce((sum, a) => sum + a.duration, 0);
  const completed = scoped.filter((a) => a.passed).length;
  const best = subjects.reduce<ChildSubject | null>(
    (top, s) => (top === null || s.avg_score > top.avg_score ? s : top),
    null,
  );

  async function share() {
    const url = typeof window === "undefined" ? "" : window.location.href;
    setShareUrl(url);
    const name = child?.full_name ?? "الطفل";
    const text = `تقرير ${name} — ${periods.find((p) => p.key === period)?.label}: متوسط الدرجات ${avg}%`;
    if (typeof navigator !== "undefined" && navigator.share) {
      try {
        await navigator.share({ title: "تقرير رفيق", text, url });
        setShareState("shared");
        return;
      } catch {
        return;
      }
    }
    try {
      await navigator.clipboard.writeText(`${text}\n${url}`);
      setShareState("copied");
      window.setTimeout(() => setShareState("idle"), 2500);
    } catch {
      setShareState("manual");
    }
  }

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
            <h1 className="truncate font-display text-[20px] font-bold leading-8 text-warm-ink">التقرير</h1>
          </div>

          <details
            ref={childSwitchRef}
            suppressHydrationWarning
            className="relative shrink-0 [&[open]_.switcher-caret]:rotate-180"
          >
            <summary
              aria-label={child ? `عرض تقرير ${child.full_name}` : "اختيار طفل"}
              className="flex h-9 max-w-[170px] cursor-pointer list-none items-center gap-1.5 rounded-full border border-black/[0.07] bg-warm-card px-2.5 shadow-[0_4px_12px_-10px_rgba(15,23,42,0.55)] [&::-webkit-details-marker]:hidden"
            >
              <span className="grid h-6 w-6 shrink-0 place-items-center rounded-full bg-warm-mint-soft text-warm-forest">
                <Icon name="users" size={13} />
              </span>
              <span className="truncate text-[12px] font-bold text-warm-ink">
                {child ? child.full_name : "اختيار طفل"}
              </span>
              {rows.length > 1 ? (
                <Icon
                  name="chevron-down"
                  size={14}
                  className="switcher-caret shrink-0 text-warm-muted transition-transform"
                />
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
                      childSwitchRef.current?.removeAttribute("open");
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
          <p className="shrink-0 text-[10.5px] font-semibold leading-5 text-[#414B59]">ملخّص النتائج والإنجازات</p>
          <span className="h-px flex-1 bg-[linear-gradient(to_right,rgba(217,165,68,0.55),transparent)]" />
        </div>
      </header>

      <main className="px-4 pt-1">
        {listState === "loading" ? (
          <div className="mt-2 space-y-3" aria-busy="true" aria-live="polite">
            <div className="h-[150px] animate-pulse rounded-[26px] bg-black/[0.07]" />
            <div className="h-11 animate-pulse rounded-full bg-black/[0.05]" />
            <div className="h-[130px] animate-pulse rounded-[26px] bg-black/[0.05]" />
            <div className="h-[110px] animate-pulse rounded-[26px] bg-black/[0.05]" />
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
            <p className="mt-2 text-[13px] font-bold text-warm-ink">لا يوجد أبناء مرتبطون</p>
            <p className="mt-1 text-[11px] leading-5 text-warm-muted">أضف طفلك أولاً لتوليد تقرير حقيقي.</p>
          </div>
        ) : null}

        {child && listState === "ready" ? (
          <>
            {/* Hero banner */}
            <section className="relative mt-1 h-[120px] overflow-hidden rounded-[26px] bg-warm-deep shadow-[0_20px_40px_-24px_rgba(11,63,48,0.65)]">
              <Image
                src="/generated/report-hero.jpg"
                alt=""
                fill
                sizes="(max-width: 768px) 100vw, 480px"
                className="object-cover"
                priority
              />
              <div
                aria-hidden
                className="absolute inset-0"
                style={{
                  background:
                    "linear-gradient(to left, rgba(11,63,48,0.94) 0%, rgba(11,63,48,0.84) 34%, rgba(11,63,48,0.3) 62%, rgba(11,63,48,0.04) 100%)",
                }}
              />
              <div className="absolute inset-y-0 right-0 flex flex-col justify-center px-4">
                <p className="font-display text-[19px] font-bold leading-7 text-[#FFFDF9]">تقرير أسباتي</p>
                <p className="mt-0.5 text-[10.5px] leading-4 text-white/95">ملخّص النتائج والإنجازات</p>
              </div>
            </section>

            {/* Period pill */}
            <div className="mt-2.5 flex justify-center" role="group" aria-label="فترة التقرير">
              <details
                ref={periodSwitchRef}
                suppressHydrationWarning
                className="relative [&[open]_.period-caret]:rotate-180"
              >
                <summary className="flex h-9 cursor-pointer list-none items-center gap-2 rounded-full bg-warm-mint-soft px-3.5 text-[11.5px] font-bold text-warm-forest [&::-webkit-details-marker]:hidden">
                  <Icon name="calendar" size={13} />
                  <span>الفترة: {periods.find((p) => p.key === period)?.label}</span>
                  <Icon name="chevron-down" size={12} className="period-caret transition-transform" />
                </summary>
                <div className="absolute left-1/2 top-[calc(100%+6px)] z-40 w-44 -translate-x-1/2 overflow-hidden rounded-2xl border border-black/[0.08] bg-warm-card p-1 shadow-[0_18px_40px_-20px_rgba(15,23,42,0.55)]">
                  {periods.map((p) => (
                    <button
                      key={p.key}
                      type="button"
                      onClick={() => {
                        setPeriod(p.key);
                        periodSwitchRef.current?.removeAttribute("open");
                      }}
                      className={cn(
                        "flex w-full items-center justify-between rounded-xl px-3 py-2 text-start text-[12px] font-bold transition-colors",
                        p.key === period ? "bg-warm-mint-soft text-warm-forest" : "text-warm-ink hover:bg-black/[0.03]",
                      )}
                    >
                      {p.label}
                      {p.key === period ? <Icon name="check" size={13} className="shrink-0 text-warm-forest" /> : null}
                    </button>
                  ))}
                </div>
              </details>
            </div>

            {/* Overview card */}
            <section className="warm-card mt-2.5 px-3.5 py-3.5" aria-label="نظرة عامة">
              <div className="flex items-center gap-1.5">
                <Icon name="chart" size={15} className="text-warm-forest" />
                <h2 className="text-[12.5px] font-bold leading-5 text-warm-ink">نظرة عامة</h2>
              </div>
              <div className="mt-2.5 grid grid-cols-4 gap-1.5">
                <StatTile value={String(minutes)} label="دقيقة التعلّم" icon="headphones" />
                <StatTile value={child.points.toLocaleString("en-US")} label="مجموع النقاط" icon="star" highlight />
                <StatTile value={`${avg}%`} label="متوسط التعلّم" icon="check" />
                <StatTile value={String(completed)} label="إتمام الدروس" icon="book-open" />
              </div>
            </section>

            {/* Performance card */}
            <section className="warm-card mt-2.5 px-3.5 py-3.5" aria-label="تفاصيل الأداء">
              <div className="flex items-center gap-1.5">
                <Icon name="chart" size={15} className="text-warm-forest" />
                <h2 className="text-[12.5px] font-bold leading-5 text-warm-ink">تفاصيل الأداء</h2>
              </div>
              {state === "loading" ? (
                <div className="mt-3 h-[92px] animate-pulse rounded-2xl bg-black/[0.05]" aria-busy="true" />
              ) : null}
              {state === "error" ? (
                <div className="mt-2">
                  <DataError message={error ?? ""} onRetry={reload} />
                </div>
              ) : null}
              {state === "ready" && subjects.length ? (
                <div className="mt-3 flex items-center gap-3">
                  <div className="shrink-0 text-center">
                    <div
                      role="img"
                      aria-label={`متوسط التعلّم ${avg} بالمئة`}
                      className="grid h-[74px] w-[74px] place-items-center rounded-full"
                      style={{ background: `conic-gradient(#0E4F3C 0% ${avg}%, #E6EDE8 ${avg}% 100%)` }}
                    >
                      <span className="grid h-[58px] w-[58px] place-items-center rounded-full bg-warm-card font-display text-[15px] font-bold text-warm-forest">
                        {avg}%
                      </span>
                    </div>
                    <p className="mt-1 text-[9.5px] font-medium leading-4 text-warm-muted">متوسط التعلّم</p>
                  </div>
                  <div className="min-w-0 flex-1 space-y-2">
                    {subjects.slice(0, 3).map((s) => {
                      const subjectPct =
                        s.lessons_total > 0 ? Math.round((s.lessons_completed / s.lessons_total) * 100) : 0;
                      return (
                        <div key={s.subject_id} className="flex items-center gap-2">
                          <span className="w-16 shrink-0 truncate text-[10.5px] font-bold text-warm-ink">
                            {s.subject_name}
                          </span>
                          <span className="warm-track h-2 flex-1">
                            <span style={{ width: `${subjectPct}%` }} />
                          </span>
                          <span className="w-9 shrink-0 text-left text-[10px] font-bold text-warm-muted">
                            {subjectPct}%
                          </span>
                        </div>
                      );
                    })}
                    {best ? (
                      <p className="pt-0.5 text-[9.5px] font-medium leading-4 text-warm-muted">
                        أفضل مادة: {best.subject_name} ({best.avg_score}%)
                      </p>
                    ) : null}
                  </div>
                </div>
              ) : null}
              {state === "ready" && !subjects.length ? (
                <p className="mt-2 py-3 text-center text-[10.5px] leading-5 text-warm-muted">
                  ستظهر تفاصيل الأداء بعد نشر دروس في مستوى الطفل.
                </p>
              ) : null}
            </section>

            {/* Achievements card */}
            <section className="warm-card mt-2.5 px-3.5 py-3.5" aria-label="أبرز الإنجازات">
              <div className="flex items-center gap-1.5">
                <Icon name="trophy" size={15} className="text-warm-forest" />
                <h2 className="flex-1 text-[12.5px] font-bold leading-5 text-warm-ink">أبرز الإنجازات</h2>
                <span className="grid h-7 w-7 place-items-center rounded-full bg-warm-gold-soft text-warm-gold">
                  <Icon name="trophy" size={13} />
                </span>
              </div>
              {state === "loading" ? (
                <div className="mt-2 h-[58px] animate-pulse rounded-2xl bg-black/[0.05]" aria-busy="true" />
              ) : null}
              {state === "ready" && scoped.length ? (
                <div className="mt-2.5 flex items-center gap-2 rounded-2xl bg-warm-mint-soft px-3 py-2.5">
                  <span className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-[linear-gradient(140deg,#F6DFAC,#E6B85A)] text-[#6B4A12]">
                    <Icon name="star" size={16} />
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="text-[12px] font-bold leading-5 text-warm-forest">أداء ممتاز!</p>
                    <p className="mt-0.5 text-[10px] leading-4 text-warm-muted">
                      {completed > 0
                        ? `أتمّ ${child.full_name.split(" ")[0]} ${completed} درساً بنجاح بمتوسط ${avg}%.`
                        : "بدأ التعلم في هذه الفترة — واصل المتابعة."}
                    </p>
                  </div>
                  <Icon name="sparkles" size={18} className="shrink-0 text-warm-gold" />
                </div>
              ) : null}
              {state === "ready" && !scoped.length ? (
                <p className="mt-2 py-2 text-center text-[10.5px] leading-5 text-warm-muted">
                  يبدأ سجل الإنجازات بعد أول نشاط في الفترة.
                </p>
              ) : null}
            </section>

            {/* Latest activity */}
            {state === "ready" && scoped.length ? (
              <section className="warm-card mt-2.5 px-3.5 py-3.5" aria-label="آخر الأنشطة">
                <div className="flex items-center gap-1.5">
                  <Icon name="play" size={15} className="text-warm-forest" />
                  <h2 className="text-[12.5px] font-bold leading-5 text-warm-ink">آخر الأنشطة في الفترة</h2>
                </div>
                <ul className="mt-1 divide-y divide-black/[0.05]" role="list">
                  {scoped.slice(0, 5).map((a) => (
                    <li key={`${a.lesson_id}-${a.updated_at}`} className="flex items-center gap-2 py-2">
                      <span className="grid h-7 w-7 shrink-0 place-items-center rounded-lg bg-warm-mint-soft text-warm-forest">
                        <Icon name={a.icon ?? "book-open"} size={13} />
                      </span>
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-[11.5px] font-bold leading-5 text-warm-ink">{a.lesson_title}</p>
                        <p className="truncate text-[10px] leading-4 text-warm-muted">
                          {a.subject_name ?? "بدون مادة"} • {relativeTime(a.updated_at)}
                        </p>
                      </div>
                      <span
                        className={cn(
                          "shrink-0 text-[10.5px] font-bold",
                          a.passed ? "text-warm-forest" : "text-[#B4530B]",
                        )}
                      >
                        {a.passed ? "مكتمل" : `${pct(a.score, a.max_score)}%`}
                      </span>
                    </li>
                  ))}
                </ul>
              </section>
            ) : null}

            {/* Actions */}
            <div className="mt-3 space-y-2">
              <PrintButton label="تحميل التقرير PDF" />
              <button type="button" onClick={() => void share()} className="warm-cta w-full">
                <Icon name="send" size={16} />
                {shareState === "copied" ? "تم نسخ رابط التقرير" : "مشاركة مع الوالد الآخر"}
              </button>
              {shareState === "manual" ? (
                <div className="warm-card p-3">
                  <label htmlFor="share-link" className="text-[11px] font-bold text-warm-muted">
                    انسخ رابط التقرير وشاركه
                  </label>
                  <input
                    id="share-link"
                    readOnly
                    value={shareUrl}
                    onFocus={(e) => e.currentTarget.select()}
                    className="mt-1.5 w-full rounded-md border border-black/[0.08] bg-warm-card px-2.5 py-2 text-[11px] text-warm-muted"
                    dir="ltr"
                  />
                </div>
              ) : null}
              <p aria-live="polite" className="sr-only">
                {shareState === "copied"
                  ? "تم نسخ رابط التقرير إلى الحافظة"
                  : shareState === "shared"
                    ? "تمت المشاركة"
                    : ""}
              </p>
            </div>
          </>
        ) : null}
      </main>
    </div>
  );
}
