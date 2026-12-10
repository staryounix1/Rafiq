"use client";

import Link from "next/link";
import { useState } from "react";
import { Icon } from "@/components/icon";
import { TopBar } from "@/components/top-bar";
import { DataError, relativeTime, useChildInsights, useParentChildren } from "@/components/platform/parent-data";
import { Badge, EmptyState, LoadingCard, Progress, Screen, SectionHead, toneStyles } from "@/components/ui";
import { PublishedLessons } from "@/components/published-lessons";
import type { Tone } from "@/lib/data";

export default function ParentLessonsPage() {
  const { rows, state: listState, error: listError, reload: reloadList } = useParentChildren();
  const [picked, setPicked] = useState<string | null>(null);
  const active = rows.find((r) => r.id === picked) ?? rows[0];
  const { subjects, activity, state, error, reload } = useChildInsights(active?.id);

  const done = activity.filter((a) => a.passed).length;
  const todayCount = activity.length;
  const dayPct = todayCount > 0 ? Math.round((done * 100) / todayCount) : 0;
  const remaining = activity.filter((a) => !a.passed).reduce((sum, a) => sum + a.duration, 0);

  return (
    <Screen>
      <TopBar
        title="دروس اليوم"
        sub={active ? `${active.full_name.split(" ")[0]} · ${active.level_name ?? "بدون مستوى"}` : undefined}
        back="/parent"
        action={todayCount ? <span className="chip bg-coral-soft text-coral-deep">{done} / {todayCount}</span> : undefined}
      />
      <main className="flex-1 px-5 pb-8 pt-4">
        {listState === "loading" ? <LoadingCard lines={4} /> : null}
        {listState === "error" ? <DataError message={listError ?? ""} onRetry={reloadList} /> : null}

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

        {listState === "empty" ? (
          <EmptyState icon="users" title="لا يوجد أبناء مرتبطون" body="أضف طفلك أولاً من صفحة الأبناء." />
        ) : null}

        {active && listState === "ready" ? (
          <>
            <div className="card">
              <div className="flex items-center justify-between">
                <div>
                  <p className="meta">نشاط هذا الأسبوع</p>
                  <p className="mt-1 font-display text-[24px] font-semibold leading-none">
                    {done} درساً مكملاً من {active.lessons_total}
                  </p>
                </div>
                <span className="icon-bubble h-12 w-12 bg-success-soft text-success">
                  <Icon name="check-circle" size={22} />
                </span>
              </div>
              <Progress
                value={active.lessons_total > 0 ? Math.round((active.lessons_completed * 100) / active.lessons_total) : 0}
                tone="success"
                className="mt-3.5"
              />
              <p className="mt-2 text-[11px] text-muted">
                {remaining > 0 ? `تبقّى ${remaining} دقيقة تقريباً في الأنشطة الجارية.` : "لا أنشطة جارية حالياً."}
              </p>
            </div>

            <SectionHead title="آخر الأنشطة" />
            {state === "loading" ? <LoadingCard lines={4} /> : null}
            {state === "error" ? <DataError message={error ?? ""} onRetry={reload} /> : null}
            {state === "empty" ? (
              <EmptyState icon="play" title="لا يوجد نشاط بعد" body="ستظهر دروس الطفل هنا بعد أول محاولة." />
            ) : null}
            {state === "ready" && activity.length ? (
              <div className="relative space-y-3 ps-5">
                <span className="absolute inset-y-2 right-[7px] w-px bg-surface-high" aria-hidden />
                {activity.slice(0, 6).map((a, i) => {
                  const tone = (["brand", "coral", "amber", "success"].includes(a.tone ?? "") ? a.tone : "brand") as Tone;
                  const percent = a.max_score > 0 ? Math.min(100, Math.round((a.score * 100) / a.max_score)) : 0;
                  return (
                    <div key={`${a.lesson_id}-${a.updated_at}`} className="relative">
                      <span
                        className={`absolute -right-[16px] top-5 h-3 w-3 rounded-full border-2 border-surface ${
                          a.passed ? "bg-success" : i === 0 ? "bg-coral" : "bg-surface-high"
                        }`}
                        aria-hidden
                      />
                      <Link href="/parent/lessons/experience" className="pressable card block p-3.5">
                        <div className="flex items-center gap-3">
                          <span className={`icon-bubble h-10 w-10 ${toneStyles[tone].soft} ${toneStyles[tone].text}`}>
                            <Icon name={a.icon ?? "book-open"} size={18} />
                          </span>
                          <div className="min-w-0 flex-1">
                            <p className="text-[13px] font-bold leading-5">{a.lesson_title}</p>
                            <p className="mt-0.5 text-[10.5px] text-outline">
                              {a.subject_name ?? "بدون مادة"} · {a.duration} دقيقة · {relativeTime(a.updated_at)}
                            </p>
                          </div>
                          <Badge tone={a.passed ? "success" : a.attempts > 0 ? "coral" : "brand"}>
                            {a.passed ? "مكتمل" : a.attempts > 0 ? `${percent}%` : "لم يبدأ"}
                          </Badge>
                        </div>
                        {!a.passed && a.attempts > 0 ? (
                          <Progress value={percent} tone="coral" height="h-1.5" className="mt-3" />
                        ) : null}
                      </Link>
                    </div>
                  );
                })}
              </div>
            ) : null}

            <PublishedLessons audience="parent" />

            <div className="mt-4 rounded-xl bg-brand-soft px-4 py-3.5">
              <p className="flex items-center gap-1.5 text-[12px] font-bold text-brand">
                <Icon name="lightbulb" size={15} />
                نصيحة رفيق
              </p>
              <p className="mt-1 text-[11.5px] leading-6 text-muted">
                اسأل طفلك أن يشرح لك آخر درس أكمله بصوته. الشرح بصوت عالٍ يثبّت الفهم أكثر من إعادة القراءة.
              </p>
            </div>
          </>
        ) : null}
      </main>
    </Screen>
  );
}
