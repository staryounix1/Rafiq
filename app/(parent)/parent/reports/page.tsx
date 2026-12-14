"use client";

import { useEffect, useState } from "react";
import { Donut } from "@/components/charts";
import { Icon } from "@/components/icon";
import { PrintButton } from "@/components/print-button";
import { TopBar } from "@/components/top-bar";
import { DataError, relativeTime, useChildInsights, useParentChildren } from "@/components/platform/parent-data";
import { EmptyState, LoadingCard, Screen, SectionHead, toneStyles } from "@/components/ui";
import type { Tone } from "@/lib/data";

type Period = "week" | "last" | "month";

const periods: { key: Period; label: string }[] = [
  { key: "week", label: "هذا الأسبوع" },
  { key: "last", label: "الأسبوع الماضي" },
  { key: "month", label: "هذا الشهر" },
];

function inPeriod(iso: string, period: Period): boolean {
  const age = Date.now() - new Date(iso).getTime();
  if (period === "week") return age <= 7 * 86_400_000;
  if (period === "last") return age > 7 * 86_400_000 && age <= 14 * 86_400_000;
  return age <= 30 * 86_400_000;
}

export default function ReportsPage() {
  const [period, setPeriod] = useState<Period>("week");
  const [shareState, setShareState] = useState<"idle" | "copied" | "shared" | "manual">("idle");
  const [shareUrl, setShareUrl] = useState("");

  const { rows, state: listState, error: listError, reload: reloadList } = useParentChildren();
  const [picked, setPicked] = useState<string | null>(null);
  const active = rows.find((r) => r.id === picked) ?? rows[0];
  const { subjects, activity, state, error, reload } = useChildInsights(active?.id);

  // The parent home links here with ?child=<id>; read it after mount so the
  // static export needs no Suspense boundary for useSearchParams.
  useEffect(() => {
    const child = new URLSearchParams(window.location.search).get("child");
    if (child && child !== picked) setPicked(child);
    // Only the first render reads the address bar; later taps pick in place.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const scoped = activity.filter((a) => inPeriod(a.updated_at, period));
  const avg =
    scoped.length
      ? Math.round(
          (scoped.reduce((sum, a) => sum + (a.max_score > 0 ? (a.score * 100) / a.max_score : 0), 0) / scoped.length) * 10,
        ) / 10
      : 0;
  const minutes = scoped.reduce((sum, a) => sum + a.duration, 0);
  const completed = scoped.filter((a) => a.passed).length;

  async function share() {
    const url = typeof window === "undefined" ? "" : window.location.href;
    setShareUrl(url);
    const name = active?.full_name ?? "الطفل";
    const text = `تقرير ${name} — ${periods.find((p) => p.key === period)?.label}: متوسط الدرجات ${avg}%`;
    if (typeof navigator !== "undefined" && navigator.share) {
      try {
        await navigator.share({ title: "تقرير رفيق الأسبوعي", text, url });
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
    <Screen>
      <TopBar
        title="تقرير الأسبوع"
        sub={active ? `${active.full_name} · ${periods.find((p) => p.key === period)?.label}` : undefined}
        back="/parent"
      />
      <main className="flex-1 px-5 pb-8 pt-4">
        {rows.length > 1 ? (
          <div className="no-scrollbar mb-3 flex gap-2 overflow-x-auto pb-1">
            {rows.map((c) => (
              <button
                key={c.id}
                type="button"
                onClick={() => setPicked(c.id)}
                className={`pressable shrink-0 rounded-full px-3.5 py-2 text-[12px] font-bold ${
                  c.id === active?.id ? "bg-brand text-white" : "border border-surface-high bg-white text-muted"
                }`}
              >
                {c.full_name.split(" ")[0]}
              </button>
            ))}
          </div>
        ) : null}

        <div className="text-[11px] font-bold text-outline" id="report-period">
          الفترة
        </div>
        <div className="segmented mt-1.5" role="group" aria-labelledby="report-period">
          {periods.map((p) => (
            <button
              key={p.key}
              type="button"
              aria-pressed={period === p.key}
              data-active={period === p.key}
              onClick={() => setPeriod(p.key)}
            >
              {p.label}
            </button>
          ))}
        </div>

        {listState === "loading" ? <LoadingCard lines={6} /> : null}
        {listState === "error" ? (
          <div className="mt-4">
            <DataError message={listError ?? ""} onRetry={reloadList} />
          </div>
        ) : null}
        {listState === "empty" ? (
          <div className="mt-4">
            <EmptyState icon="users" title="لا يوجد أبناء مرتبطون" body="أضف طفلك أولاً لتوليد تقرير حقيقي." />
          </div>
        ) : null}

        {active && listState === "ready" ? (
          <>
            <div className="mt-4 overflow-hidden rounded-xl bg-brand p-4 text-white">
              <div className="flex items-start justify-between">
                <div>
                  <p className="text-[11px] text-white/80">متوسط الدرجات</p>
                  <p className="mt-1 font-display text-[34px] font-semibold leading-none">
                    {avg}
                    <span className="text-[14px] font-medium text-white/72"> %</span>
                  </p>
                  <p className="mt-2 inline-flex items-center gap-1 rounded-full bg-white/10 px-2 py-1 text-[10px] font-bold text-amber">
                    <Icon name="clipboard" size={11} />
                    {scoped.length} نشاطاً في الفترة
                  </p>
                </div>
                <div className="rounded-lg bg-white/10 px-3 py-2 text-center">
                  <p className="text-[10px] text-white/80">دروس مكتملة</p>
                  <p className="mt-1 font-display text-[20px] font-semibold">{completed}</p>
                </div>
              </div>
              <div className="mt-4 grid grid-cols-3 gap-2 border-t border-white/10 pt-3 text-center">
                <div>
                  <p className="font-display text-[15px] font-semibold">{minutes}</p>
                  <p className="text-[9.5px] text-white/78">دقيقة تعلّم</p>
                </div>
                <div>
                  <p className="font-display text-[15px] font-semibold">{active.points.toLocaleString("en-US")}</p>
                  <p className="text-[9.5px] text-white/78">مجموع النقاط</p>
                </div>
                <div>
                  <p className="font-display text-[15px] font-semibold">{active.lessons_completed}</p>
                  <p className="text-[9.5px] text-white/78">درساً مكتملاً</p>
                </div>
              </div>
            </div>

            <SectionHead title="النتائج حسب المادة" />
            {state === "loading" ? <LoadingCard lines={4} /> : null}
            {state === "error" ? <DataError message={error ?? ""} onRetry={reload} /> : null}
            {state === "empty" ? (
              <EmptyState icon="book-open" title="لا يوجد محتوى منشور بعد" body="ستظهر المواد هنا بعد نشر دروس في مستوى الطفل." />
            ) : null}
            {state === "ready" && subjects.length ? (
              <div className="card divide-y divide-surface-high p-0">
                {subjects.map((s) => {
                  const tone = (["brand", "coral", "amber", "success"].includes(s.tone) ? s.tone : "brand") as Tone;
                  const pct = s.lessons_total > 0 ? Math.round((s.lessons_completed / s.lessons_total) * 100) : 0;
                  return (
                    <div key={s.subject_id} className="flex items-center gap-3 px-4 py-3">
                      <span className={`icon-bubble h-8 w-8 ${toneStyles[tone].soft} ${toneStyles[tone].text}`}>
                        <Icon name={s.icon} size={15} />
                      </span>
                      <span className="flex-1 text-[12.5px] font-bold">{s.subject_name}</span>
                      <span className="text-[10px] font-bold text-outline">{s.avg_score}%</span>
                      <span className="w-14 text-left font-display text-[14px] font-semibold">
                        {s.lessons_completed}
                        <span className="text-[9px] font-medium text-outline">/{s.lessons_total}</span>
                      </span>
                    </div>
                  );
                })}
              </div>
            ) : null}

            <SectionHead title="آخر الأنشطة في الفترة" />
            {state === "ready" && scoped.length ? (
              <div className="card divide-y divide-surface-high p-0">
                {scoped.slice(0, 6).map((a) => (
                  <div key={a.lesson_id} className="flex items-center gap-3 px-4 py-3">
                    <span className="icon-bubble h-8 w-8 bg-brand-soft text-brand">
                      <Icon name="play" size={15} />
                    </span>
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-[12.5px] font-bold">{a.lesson_title}</p>
                      <p className="text-[10px] text-outline">{relativeTime(a.updated_at)}</p>
                    </div>
                    <span className={`text-[11px] font-bold ${a.passed ? "text-success" : "text-coral-deep"}`}>
                      {a.passed ? "مكتمل" : `${a.max_score > 0 ? Math.round((a.score * 100) / a.max_score) : 0}%`}
                    </span>
                  </div>
                ))}
              </div>
            ) : (
              <EmptyState icon="play" title="لا يوجد نشاط في هذه الفترة" body="جرّب فترة أوسع من أزرار الفترة أعلاه." />
            )}

            <div className="mt-4 flex items-center justify-between rounded-lg bg-surface-low px-3.5 py-3">
              <div className="flex items-center gap-2">
                <Donut
                  value={active.lessons_total > 0 ? Math.round((active.lessons_completed * 100) / active.lessons_total) : 0}
                  size={44}
                  stroke={6}
                  label={`${active.lessons_total > 0 ? Math.round((active.lessons_completed * 100) / active.lessons_total) : 0}`}
                />
                <div>
                  <p className="text-[11px] font-bold">التقرير مكتمل</p>
                  <p className="text-[10px] text-outline">يشمل {subjects.length} مادة و{scoped.length} نشاطاً</p>
                </div>
              </div>
              <span className="text-[9.5px] text-outline">تم التوليد آلياً</span>
            </div>

            <div className="mt-4 space-y-2">
              <PrintButton label="تحميل التقرير PDF" />
              <button type="button" onClick={share} className="btn-ghost w-full">
                <Icon name="send" size={16} />
                {shareState === "copied" ? "تم نسخ رابط التقرير" : "مشاركة مع الوالد الآخر"}
              </button>
              {shareState === "manual" ? (
                <div className="rounded-lg border border-surface-high bg-surface-low p-3">
                  <label htmlFor="share-link" className="text-[11px] font-bold text-muted">
                    انسخ رابط التقرير وشاركه
                  </label>
                  <input
                    id="share-link"
                    readOnly
                    value={shareUrl}
                    onFocus={(e) => e.currentTarget.select()}
                    className="mt-1.5 w-full rounded-md border border-surface-high bg-white px-2.5 py-2 text-[11px] text-muted"
                    dir="ltr"
                  />
                </div>
              ) : null}
              <p aria-live="polite" className="sr-only">
                {shareState === "copied" ? "تم نسخ رابط التقرير إلى الحافظة" : shareState === "shared" ? "تمت المشاركة" : ""}
              </p>
            </div>
          </>
        ) : null}
      </main>
    </Screen>
  );
}
