"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { Icon } from "@/components/icon";
import { DataError } from "@/components/platform/parent-data";
import { ParentAnnouncements } from "@/components/platform/parent-announcements";
import { ParentChildSwitcher } from "@/components/platform/parent-child-switcher";
import { ParentHero } from "@/components/platform/parent-hero";
import { ParentMetrics } from "@/components/platform/parent-metrics";
import { ParentNudgeCard } from "@/components/platform/parent-nudge-card";
import { ParentReportCard } from "@/components/platform/parent-report-card";
import { ParentSubjectCard } from "@/components/platform/parent-subject-card";
import {
  useChildInsights,
  useChildNextLesson,
  useParentChildren,
} from "@/components/platform/parent-data";
import { supabaseConfigured } from "@/lib/supabase";

export default function ParentHome() {
  const { rows, state, error, reload } = useParentChildren();
  const [selectedId, setSelectedId] = useState<string | null>(null);

  const active = useMemo(
    () => rows.find((row) => row.id === selectedId) ?? rows[0] ?? null,
    [rows, selectedId],
  );

  // Before a choice is made the screen follows the first child; whether a child
  // card was clicked or the list simply arrived, `active` is the same child.
  const activeId = active?.id ?? null;
  const { subjects, activity, state: insightsState } = useChildInsights(activeId);
  const { lesson: nextLesson, state: nextState } = useChildNextLesson(activeId);

  const alerts = useMemo(
    () => activity.filter((row) => !row.passed && row.attempts > 0).length,
    [activity],
  );

  return (
    <div className="min-h-dvh pb-4">
      <ParentHero alerts={alerts} />

      <main className="flex-1 px-4 pb-6 pt-1 sm:px-5">
        {state === "loading" ? (
          <div className="space-y-3" aria-busy="true" aria-live="polite">
            <div className="h-[15px] w-28 animate-pulse rounded-full bg-black/10" />
            <div className="h-[128px] animate-pulse rounded-2xl bg-black/[0.06]" />
            <div className="h-[132px] animate-pulse rounded-2xl bg-black/[0.06]" />
            <div className="h-[76px] animate-pulse rounded-2xl bg-black/[0.06]" />
          </div>
        ) : null}

        {state === "error" ? (
          <div className="warm-card mt-3 px-3 py-2">
            <DataError message={error ?? ""} onRetry={reload} />
          </div>
        ) : null}

        {state === "empty" ? (
          <div className="warm-card mt-3 px-4 py-6 text-center">
            <span className="mx-auto grid h-12 w-12 place-items-center rounded-full bg-warm-mint-soft text-warm-forest">
              <Icon name="user-plus" size={22} />
            </span>
            <h2 className="mt-3 font-display text-[15px] font-bold text-warm-ink">
              لا يوجد أبناء مرتبطون بعد
            </h2>
            <p className="mx-auto mt-1 max-w-[260px] text-[12px] leading-6 text-warm-muted">
              أضف طفلك الأول أو اربط حساباً موجوداً لتبدأ متابعة تقدّمه في الدروس.
            </p>
            <Link href="/parent/children" className="warm-cta mt-4">
              إضافة طفل
            </Link>
          </div>
        ) : null}

        {state === "ready" ? (
          <div className="space-y-3.5">
            <ParentChildSwitcher rows={rows} selectedId={activeId} onSelect={setSelectedId} />

            <div className="grid grid-cols-2 gap-2">
              <Link
                href="/parent/children"
                className="warm-card flex min-h-[44px] items-center justify-center gap-1.5 px-3 text-[12px] font-bold text-warm-forest transition hover:border-warm-forest/25 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-warm-forest"
              >
                <Icon name="plus" size={15} />
                إضافة طفل
              </Link>
              <Link
                href="/parent/children"
                className="warm-card flex min-h-[44px] items-center justify-center gap-1.5 px-3 text-[12px] font-bold text-warm-forest transition hover:border-warm-forest/25 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-warm-forest"
              >
                <Icon name="qr" size={15} />
                دعوة ربط
              </Link>
            </div>

            {nextState === "ready" && nextLesson && active ? (
              <ParentNudgeCard childName={active.full_name} lesson={nextLesson} />
            ) : null}

            {active ? <ParentMetrics child={active} /> : null}

            {active ? <ParentReportCard childId={active.id} childName={active.full_name} /> : null}

            <ParentSubjectCard
              subjects={subjects.slice(0, 3)}
              activity={activity}
              nextLesson={nextLesson}
              state={insightsState}
            />

            <ParentAnnouncements />
          </div>
        ) : null}
      </main>

      {!supabaseConfigured ? (
        <p className="px-5 pb-6 text-center text-[11px] text-warm-muted">
          قاعدة البيانات غير مهيأة في هذا الإصدار.
        </p>
      ) : null}
    </div>
  );
}
