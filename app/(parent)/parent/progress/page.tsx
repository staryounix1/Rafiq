"use client";

import { useMemo, useState } from "react";
import { WeekBars, Donut } from "@/components/charts";
import { Icon } from "@/components/icon";
import { TopBar } from "@/components/top-bar";
import { DataError, relativeTime, useChildInsights, useParentChildren, type ChildOverview } from "@/components/platform/parent-data";
import { EmptyState, LoadingCard, Progress, Screen, SectionHead, toneStyles } from "@/components/ui";
import type { Tone } from "@/lib/data";

const days = ["س", "ح", "ن", "ث", "ر", "خ", "ج"];

function weekBuckets(updatedAt: string[], durationOf: (iso: string) => number): number[] {
  const buckets: number[] = [0, 0, 0, 0, 0, 0, 0];
  const now = Date.now();
  for (const iso of updatedAt) {
    const age = now - new Date(iso).getTime();
    const dayIndex = 6 - Math.floor(age / 86_400_000);
    if (dayIndex >= 0 && dayIndex < 7) buckets[dayIndex] += durationOf(iso);
  }
  return buckets;
}

function ChildPicker({
  rows,
  activeId,
  onPick,
}: {
  rows: ChildOverview[];
  activeId: string | null;
  onPick: (id: string) => void;
}) {
  if (rows.length < 2) return null;
  return (
    <div className="no-scrollbar mb-3 flex gap-2 overflow-x-auto pb-1">
      {rows.map((c) => (
        <button
          key={c.id}
          type="button"
          onClick={() => onPick(c.id)}
          className={`pressable shrink-0 rounded-full px-3.5 py-2 text-[12px] font-bold ${
            c.id === activeId ? "bg-brand text-white" : "border border-surface-high bg-white text-muted"
          }`}
        >
          {c.full_name.split(" ")[0]}
        </button>
      ))}
    </div>
  );
}

export default function ParentProgressPage() {
  const { rows, state: listState, error: listError, reload: reloadList } = useParentChildren();
  const [picked, setPicked] = useState<string | null>(null);
  const active = rows.find((r) => r.id === picked) ?? rows[0];
  const { subjects, activity, state, error, reload } = useChildInsights(active?.id);

  const minutes = useMemo(() => {
    const byIso = new Map(activity.map((a) => [a.updated_at, a.duration]));
    return weekBuckets(
      activity.map((a) => a.updated_at),
      (iso) => byIso.get(iso) ?? 0,
    );
  }, [activity]);
  const totalMinutes = minutes.reduce((a, b) => a + b, 0);
  const mastered = subjects.reduce((sum, s) => sum + s.lessons_completed, 0);
  const totalLessons = subjects.reduce((sum, s) => sum + s.lessons_total, 0);
  const goalPct = active && active.lessons_total > 0 ? Math.round((active.lessons_completed * 100) / active.lessons_total) : 0;
  const activeDays = minutes.filter((m) => m > 0).length;

  return (
    <Screen>
      <TopBar title={`تقدّم ${active ? active.full_name.split(" ")[0] : "الطفل"}`} sub={active ? `آخر نشاط: ${relativeTime(active.last_activity_at)}` : undefined} back="/parent" />
      <main className="flex-1 px-5 pb-8 pt-4">
        <ChildPicker rows={rows} activeId={active?.id ?? null} onPick={setPicked} />

        {listState === "loading" ? <LoadingCard lines={5} /> : null}
        {listState === "error" ? <DataError message={listError ?? ""} onRetry={reloadList} /> : null}
        {listState === "empty" ? (
          <EmptyState
            icon="users"
            title="لا يوجد أبناء مرتبطون"
            body="أضف طفلك أولاً من صفحة الأبناء لتظهر بيانات التقدّم."
          />
        ) : null}

        {active && listState === "ready" ? (
          <>
            <div className="card">
              <div className="flex items-end justify-between">
                <div>
                  <p className="meta">وقت التعلّم هذا الأسبوع</p>
                  <p className="mt-1 font-display text-[28px] font-semibold leading-none">
                    {totalMinutes} <span className="text-[13px] font-medium text-outline">دقيقة</span>
                  </p>
                  <p className="mt-1.5 flex items-center gap-1 text-[10.5px] font-bold text-muted">
                    <Icon name="clock" size={12} />
                    من {active.week_minutes} دقيقة مسجَّلة
                  </p>
                </div>
                <Donut value={goalPct} size={86} stroke={9} label={`${goalPct}%`} sub="من الدروس" />
              </div>
              <div className="mt-4">
                <WeekBars data={minutes} tone="coral" />
              </div>
              <div className="mt-3 flex items-center justify-between rounded-md bg-surface-low px-3 py-2 text-[10.5px] text-muted">
                <span>الهدف اليومي: نشاط واحد على الأقل</span>
                <span className="font-bold text-success">نشاط في {activeDays} أيام من 7</span>
              </div>
            </div>

            <SectionHead title="الإتقان حسب المادة" action="كل المواد" href="/parent/subjects" />
            {state === "loading" ? <LoadingCard lines={4} /> : null}
            {state === "error" ? <DataError message={error ?? ""} onRetry={reload} /> : null}
            {state === "empty" ? (
              <EmptyState icon="book-open" title="لا يوجد محتوى منشور بعد" body="ستظهر المواد هنا بعد نشر دروس في مستوى الطفل." />
            ) : null}
            {state === "ready" ? (
              <div className="card space-y-4">
                {subjects.map((s) => {
                  const tone = (["brand", "coral", "amber", "success"].includes(s.tone) ? s.tone : "brand") as Tone;
                  const value = s.lessons_total > 0 ? Math.round((s.lessons_completed / s.lessons_total) * 100) : 0;
                  return (
                    <div key={s.subject_id}>
                      <div className="mb-1.5 flex items-center justify-between text-[12px]">
                        <span className="flex items-center gap-2 font-bold">
                          <span className={`flex h-6 w-6 items-center justify-center rounded-md ${toneStyles[tone].soft} ${toneStyles[tone].text}`}>
                            <Icon name={s.icon} size={13} />
                          </span>
                          {s.subject_name}
                        </span>
                        <span className="text-[11px] font-bold text-muted">{s.lessons_completed}/{s.lessons_total} مكتمل</span>
                      </div>
                      <Progress value={value} tone={tone} height="h-1.5" />
                    </div>
                  );
                })}
              </div>
            ) : null}

            <SectionHead title="سلسلة المثابرة" />
            <div className="card">
              <div className="flex items-center gap-3">
                <span className="icon-bubble h-12 w-12 bg-amber-soft text-amber-deep">
                  <Icon name="flame" size={22} />
                </span>
                <div className="flex-1">
                  <p className="font-display text-[18px] font-semibold">{activeDays} أيام نشطة هذا الأسبوع</p>
                  <p className="meta">متوسط الدرجات {active.avg_score}%</p>
                </div>
                <span className="chip bg-amber-soft text-amber-deep">{active.points.toLocaleString("en-US")} نقطة</span>
              </div>
              <div className="mt-4 flex justify-between">
                {days.map((d, i) => (
                  <div key={i} className="flex flex-col items-center gap-1.5">
                    <span className={`flex h-8 w-8 items-center justify-center rounded-full ${minutes[i] > 0 ? "bg-brand text-white" : "border border-dashed border-line text-outline"}`}>
                      <Icon name={minutes[i] > 0 ? "check" : "clock"} size={14} />
                    </span>
                    <span className="text-[10px] font-bold text-outline">{d}</span>
                  </div>
                ))}
              </div>
            </div>

            <SectionHead title="آخر الأنشطة" />
            <div className="space-y-2.5">
              {state === "ready" && activity.length ? (
                activity.slice(0, 4).map((a) => (
                  <div key={a.lesson_id} className="flex items-center gap-3 rounded-lg border border-surface-high bg-white px-3.5 py-3">
                    <span className="icon-bubble h-9 w-9 bg-brand-soft text-brand">
                      <Icon name="play" size={16} />
                    </span>
                    <div className="flex-1 min-w-0">
                      <p className="text-[12.5px] font-bold truncate">{a.lesson_title}</p>
                      <p className="text-[10.5px] text-outline">{relativeTime(a.updated_at)}</p>
                    </div>
                    <span className={`text-[11px] font-bold ${a.passed ? "text-success" : "text-coral-deep"}`}>
                      {a.passed ? "مكتمل" : "قيد الإنجاز"}
                    </span>
                  </div>
                ))
              ) : (
                <EmptyState icon="play" title="لا يوجد نشاط بعد" body="ستظهر الأنشطة هنا بعد أول محاولة." />
              )}
            </div>
          </>
        ) : null}
      </main>
    </Screen>
  );
}
