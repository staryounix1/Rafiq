"use client";

import Link from "next/link";
import { Suspense, useMemo } from "react";
import { useSearchParams } from "next/navigation";
import { Sparkline, WeekBars } from "@/components/charts";
import { Icon } from "@/components/icon";
import { TopBar } from "@/components/top-bar";
import { DataError, relativeTime, useChildInsights, useParentChildren } from "@/components/platform/parent-data";
import { Avatar, Badge, EmptyState, LoadingCard, Progress, Screen, SectionHead, Stat } from "@/components/ui";
import type { Tone } from "@/lib/data";

function scoreTone(avg: number): Tone {
  return avg >= 75 ? "success" : avg >= 50 ? "brand" : "coral";
}

function weekBuckets(updatedAt: string[], durationOf: (iso: string) => number): number[] {
  const days: number[] = [0, 0, 0, 0, 0, 0, 0];
  const now = Date.now();
  for (const iso of updatedAt) {
    const age = now - new Date(iso).getTime();
    const dayIndex = 6 - Math.floor(age / 86_400_000);
    if (dayIndex >= 0 && dayIndex < 7) days[dayIndex] += durationOf(iso);
  }
  return days;
}

function ChildProfile() {
  const searchParams = useSearchParams();
  const id = searchParams.get("id") ?? "";
  const { rows, state: listState, error: listError, reload: reloadList } = useParentChildren();
  const child = rows.find((item) => item.id === id);
  const { subjects, activity, state: insightState, error: insightError, reload: reloadInsights } = useChildInsights(id);

  const minutes = useMemo(() => {
    const byIso = new Map(activity.map((a) => [a.updated_at, a.duration]));
    return weekBuckets(
      activity.map((a) => a.updated_at),
      (iso) => byIso.get(iso) ?? 0,
    );
  }, [activity]);
  const totalMinutes = minutes.reduce((a, b) => a + b, 0);

  if (listState === "loading") {
    return (
      <Screen>
        <TopBar title="ملف الطفل" back="/parent/children" />
        <main className="flex-1 px-5 pb-8 pt-4">
          <LoadingCard lines={6} />
        </main>
      </Screen>
    );
  }

  if (listState === "error") {
    return (
      <Screen>
        <TopBar title="ملف الطفل" back="/parent/children" />
        <main className="flex-1 px-5 pb-8 pt-4">
          <DataError message={listError ?? ""} onRetry={reloadList} />
        </main>
      </Screen>
    );
  }

  if (!child) {
    return (
      <Screen>
        <TopBar title="ملف الطفل" back="/parent/children" />
        <main className="flex-1 px-5 pb-8 pt-4">
          <div className="rounded-xl border border-dashed border-surface-high p-6 text-center">
            <p className="font-display text-[15px] font-semibold text-ink">لم نجد هذا الطفل في حسابك</p>
            <p className="mt-2 text-[12px] leading-6 text-muted">
              اختر الطفل من قائمة الأبناء، أو أضفه أولاً ثم أنشئ له رمز دخول.
            </p>
            <Link href="/parent/children" className="btn-primary btn-sm mt-4 inline-flex">
              العودة إلى الأبناء
            </Link>
          </div>
        </main>
      </Screen>
    );
  }

  const rowTone = rows.findIndex((r) => r.id === child.id) % 2 === 0 ? "coral" : "brand";

  return (
    <Screen>
      <TopBar
        title={child.full_name}
        sub={child.level_name ?? "بدون مستوى"}
        back="/parent/children"
        action={
          <Link
            href="/parent/assistant"
            aria-label="رسالة"
            className="flex h-10 w-10 items-center justify-center rounded-full bg-brand-soft text-brand"
          >
            <Icon name="message" size={18} />
          </Link>
        }
      />

      <main className="flex-1 px-5 pb-8 pt-4">
        <div className="card">
          <div className="flex items-center gap-3.5">
            <Avatar
              initial={child.full_name.trim().slice(0, 1) || "؟"}
              tone={rowTone}
              size="h-16 w-16 text-[24px]"
              online={Boolean(child.last_activity_at && Date.now() - new Date(child.last_activity_at).getTime() < 86_400_000)}
            />
            <div className="min-w-0 flex-1">
              <h2 className="font-display text-[19px] font-semibold">{child.full_name}</h2>
              <p className="meta mt-1">{child.login_alias ? `اسم الدخول: ${child.login_alias}` : "بلا حساب دخول بعد"}</p>
              <div className="mt-2 flex flex-wrap gap-1.5">
                <Badge tone={child.has_login ? "success" : "amber"}>
                  <Icon name="smartphone" size={11} />
                  {child.has_login ? "الحساب مرتبط" : "بانتظار الربط"}
                </Badge>
                <Badge tone={child.status === "active" ? "success" : "amber"}>
                  <Icon name="check-circle" size={11} />
                  {child.status === "active" ? "الحساب نشط" : child.status === "pending" ? "بانتظار التفعيل" : "الحساب موقوف"}
                </Badge>
              </div>
            </div>
          </div>
          <div className="mt-4 grid grid-cols-3 gap-2">
            <Stat value={child.points.toLocaleString("en-US")} label="النقاط" tone="brand" />
            <Stat value={`${child.avg_score}%`} label="متوسط الدرجات" tone="success" />
            <Stat value={`${child.lessons_completed}/${child.lessons_total}`} label="دروس مكتملة" tone="coral" />
          </div>
        </div>

        <SectionHead title="وقت التعلّم" action={`${totalMinutes} دقيقة هذا الأسبوع`} />
        <div className="card">
          <div className="mb-4 flex items-end justify-between">
            <div>
              <p className="font-display text-[26px] font-semibold leading-none">{totalMinutes}</p>
              <p className="mt-1 text-[11px] text-outline">دقيقة · آخر نشاط {relativeTime(child.last_activity_at)}</p>
            </div>
            <div className="text-left">
              <Sparkline data={minutes} tone={rowTone === "coral" ? "#E05A47" : "#004352"} />
            </div>
          </div>
          <WeekBars data={minutes} tone={rowTone} />
        </div>

        <SectionHead title="المواد الدراسية" action="الكل" href="/parent/subjects" />
        {insightState === "loading" ? <LoadingCard lines={3} /> : null}
        {insightState === "error" ? <DataError message={insightError ?? ""} onRetry={reloadInsights} /> : null}
        {insightState === "empty" ? (
          <EmptyState icon="book-open" title="لا يوجد محتوى في المستوى بعد" body="ستظهر المواد هنا بعد نشر دروس في مستوى الطفل." />
        ) : null}
        {insightState === "ready" ? (
          <div className="card space-y-3.5">
            {subjects.map((s) => {
              const progress = s.lessons_total > 0 ? Math.round((s.lessons_completed / s.lessons_total) * 100) : 0;
              const t = scoreTone(s.avg_score);
              return (
                <Link key={s.subject_id} href="/parent/subjects" className="block">
                  <div className="mb-1.5 flex items-center justify-between">
                    <span className="text-[12.5px] font-bold">{s.subject_name}</span>
                    <span className="flex items-center gap-2 text-[11px]">
                      <span className={t === "success" ? "font-bold text-success" : t === "brand" ? "font-bold text-muted" : "font-bold text-coral-deep"}>
                        {s.lessons_completed}/{s.lessons_total}
                      </span>
                      <span className="text-outline">{progress}%</span>
                    </span>
                  </div>
                  <Progress value={progress} tone={t} height="h-1.5" />
                </Link>
              );
            })}
          </div>
        ) : null}

        <SectionHead title="آخر الدروس" action="كل الدروس" href="/parent/lessons" />
        {insightState === "ready" && activity.length ? (
          <div className="space-y-2.5">
            {activity.slice(0, 3).map((a) => {
              const percent = a.max_score > 0 ? Math.min(100, Math.round((a.score * 100) / a.max_score)) : 0;
              return (
                <Link key={a.lesson_id} href="/parent/lessons" className="pressable card block">
                  <div className="flex items-center gap-3">
                    <span className="icon-bubble h-11 w-11 bg-coral-soft text-coral-deep">
                      <Icon name="play" size={19} />
                    </span>
                    <div className="min-w-0 flex-1">
                      <p className="font-display text-[14px] font-semibold">{a.lesson_title}</p>
                      <p className="meta mt-0.5">
                        {a.subject_name ?? "بدون مادة"} · آخر نشاط {relativeTime(a.updated_at)}
                      </p>
                    </div>
                    <Badge tone={a.passed ? "success" : "coral"}>{a.passed ? "مكتمل" : `${percent}%`}</Badge>
                  </div>
                  <Progress value={percent} tone={a.passed ? "success" : "coral"} height="h-1.5" className="mt-3" />
                </Link>
              );
            })}
          </div>
        ) : null}
        {insightState === "ready" && !activity.length ? (
          <EmptyState icon="play" title="لا يوجد نشاط بعد" body="ستظهر دروس الطفل هنا بعد أول محاولة." />
        ) : null}

        <div className="mt-5 grid grid-cols-2 gap-2.5">
          <Link href="/parent/reports" className="btn-primary">
            <Icon name="file" size={16} />
            التقرير الكامل
          </Link>
          <Link href="/parent/assistant" className="btn-secondary">
            <Icon name="message" size={16} />
            مراسلة الأستاذ
          </Link>
        </div>
      </main>
    </Screen>
  );
}

export default function ChildProfilePage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen bg-canvas px-5 py-10" aria-busy="true">
          <div className="mx-auto max-w-[430px] space-y-3">
            <div className="h-10 w-40 animate-pulse rounded-xl bg-surface-high/70" />
            <div className="h-32 animate-pulse rounded-2xl bg-surface-high/70" />
          </div>
        </div>
      }
    >
      <ChildProfile />
    </Suspense>
  );
}
