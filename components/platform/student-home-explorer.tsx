"use client";

import Link from "next/link";
import { useMemo } from "react";
import { Icon } from "@/components/icon";
import { AccountFirstName } from "@/components/platform/account-name";
import {
  lessonProgress,
  nextLesson,
  type Catalog,
  type CatalogSubject,
} from "@/components/platform/student-catalog";
import { cn, EmptyState, Screen, SectionHead, Skeleton } from "@/components/ui";
import { explorerSubjectStyle, explorerXp } from "@/lib/junior-theme";

// The «المستكشف» home for grades 4–6: the learner's saved points become XP with
// a derived level, and every tile counts real lessons from student_catalog().
export function ExplorerHome({
  catalog,
  loading,
  streak,
  points,
}: {
  catalog: Catalog | null;
  loading: boolean;
  streak: number;
  points: number;
}) {
  const progress = explorerXp(points);
  const lessons = useMemo(
    () => (catalog?.subjects ?? []).reduce((total, subject) => total + subject.lessons.length, 0),
    [catalog],
  );
  const doneLessons = useMemo(
    () =>
      (catalog?.subjects ?? []).reduce(
        (total, subject) =>
          total + subject.lessons.filter((lesson) => lessonProgress(lesson) === 100).length,
        0,
      ),
    [catalog],
  );
  const pct = lessons ? Math.round((doneLessons / lessons) * 100) : 0;
  const next = useMemo(() => nextLesson(catalog), [catalog]);
  const subjects = catalog?.subjects ?? [];

  return (
    <Screen className="theme-explorer">
      <section className="ex-gradient relative overflow-hidden rounded-b-[32px] px-5 pb-20 pt-5 text-white sm:px-7 sm:pt-6 lg:pb-24">
        <svg
          aria-hidden
          viewBox="0 0 360 200"
          preserveAspectRatio="none"
          className="pointer-events-none absolute inset-0 h-full w-full opacity-[0.18]"
        >
          <g fill="none" stroke="white" strokeWidth="1.4">
            <path d="M-10 132C52 108 84 152 134 128S214 78 274 104 322 128 360 108" />
            <path d="M-10 154C58 132 92 172 140 150S218 100 278 124 324 150 360 134" />
            <path d="M-10 176C64 156 100 194 146 172S222 124 282 146 326 172 360 158" />
          </g>
        </svg>
        <div className="relative flex items-start justify-between gap-3">
          <span className="flex h-11 w-11 items-center justify-center rounded-2xl bg-white/15 ring-1 ring-white/25">
            <Icon name="compass" size={22} />
          </span>
          <div className="flex items-center gap-2">
            <span className="flex h-9 items-center gap-1.5 rounded-full bg-white/15 px-3 text-[11.5px] font-bold tabular-nums ring-1 ring-white/20">
              <Icon name="flame" size={14} className="text-[#F7C948]" />
              {streak} أيام
            </span>
            <span className="flex h-9 items-center gap-1.5 rounded-full bg-white/15 px-3 text-[11.5px] font-bold tabular-nums ring-1 ring-white/20">
              <Icon name="zap" size={14} className="text-[#F7C948]" />
              {progress.xp}
            </span>
          </div>
        </div>
        <p className="relative mt-6 text-[12.5px] font-medium text-white/85">
          مرحبًا <AccountFirstName fallback="أيها المستكشف" />
        </p>
        <h1 className="relative mt-1 font-display text-[25px] font-bold leading-snug sm:text-[28px]">
          جاهز لمهمة اليوم؟
        </h1>
        <div className="relative mt-4 flex flex-wrap items-center gap-2 text-[11px] font-bold">
          <span className="inline-flex items-center gap-1.5 rounded-full bg-white/15 px-3 py-1.5 ring-1 ring-white/20">
            <Icon name="award" size={13} className="text-[#F7C948]" />
            {progress.rank} · المستوى {progress.level}
          </span>
          <span className="inline-flex items-center gap-1.5 rounded-full bg-white/15 px-3 py-1.5 tabular-nums ring-1 ring-white/20">
            {doneLessons} من {lessons} درسًا
          </span>
        </div>
      </section>

      <main className="relative z-10 -mt-14 flex-1 space-y-5 px-4 pb-28 sm:px-6 lg:px-7">
        <section className="ex-card p-3.5" aria-label="تقدم المستوى">
          <div className="flex items-center justify-between text-[11.5px] font-bold">
            <span className="text-[color:var(--ex-brand)]">مسار المستوى</span>
            <span className="tabular-nums text-[color:var(--ex-muted)]">
              {progress.into} / 750 XP
            </span>
          </div>
          <div
            className="mt-2 h-2.5 overflow-hidden rounded-full bg-[color:var(--ex-line)]"
            role="progressbar"
            aria-label="نقاط المستوى التالي"
            aria-valuenow={progress.pct}
            aria-valuemin={0}
            aria-valuemax={100}
          >
            <span className="ex-gradient block h-full rounded-full" style={{ width: `${progress.pct}%` }} />
          </div>
          <p className="mt-1.5 text-[10.5px] text-[color:var(--ex-muted)]">
            {progress.toNext} نقطة تفصلك عن المستوى {progress.level + 1}
          </p>
        </section>

        {loading ? (
          <div className="ex-card space-y-3 p-4" aria-busy>
            <Skeleton className="h-4 w-24" />
            <Skeleton className="h-20 w-full" />
            <Skeleton className="h-4 w-32" />
            <div className="grid grid-cols-2 gap-3">
              <Skeleton className="h-24 w-full" />
              <Skeleton className="h-24 w-full" />
            </div>
          </div>
        ) : !catalog?.level ? (
          <div className="ex-card p-4">
            <EmptyState
              icon="user"
              title="لم يُربط مستواك بعد"
              body="اطلب من ولي أمرك اختيار مستواك الدراسي من حسابه، ثم عُد إلى هنا لتجد خريطة دروسك."
            />
          </div>
        ) : subjects.length === 0 ? (
          <div className="ex-card p-4">
            <EmptyState
              icon="map"
              title="خريطتك قيد الإعداد"
              body="لم تُنشر دروس مستواك بعد. سنضع أول محطة هنا بمجرد نشرها."
              action={
                <Link href="/student/achievements" className="ex-gradient inline-flex min-h-[44px] items-center gap-1.5 rounded-full px-4 text-[12.5px] font-bold text-white">
                  إنجازاتي
                  <Icon name="chevron-left" size={15} />
                </Link>
              }
            />
          </div>
        ) : (
          <>
            {next ? (
              <section aria-labelledby="explorer-next">
                <div className="mb-2 flex items-center justify-between">
                  <h2 id="explorer-next" className="font-display text-[15px] font-bold text-[color:var(--ex-ink)]">
                    مهمة اليوم
                  </h2>
                  <span className="inline-flex items-center gap-1 text-[11px] font-bold text-[color:var(--ex-brand-2)]">
                    <Icon name="map" size={12} />
                    {next.group.title}
                  </span>
                </div>
                <Link
                  href={`/student/lessons/view?id=${next.lesson.id}`}
                  className="ex-card block overflow-hidden transition hover:border-[color:var(--ex-brand-2)] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[color:var(--ex-brand)]"
                >
                  <div className="flex gap-3 p-3.5">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src="/generated/explorer-document.jpg"
                      alt="خريطة مرسومة للمغرب مع قصبة وواحة"
                      width={92}
                      height={92}
                      className="h-[92px] w-[92px] shrink-0 rounded-2xl object-cover"
                    />
                    <div className="min-w-0 flex-1">
                      <span className="inline-flex items-center gap-1 rounded-full bg-[color:var(--ex-gold-soft)] px-2 py-0.5 text-[10px] font-bold text-[color:var(--ex-gold-ink)]">
                        <Icon name="target" size={11} />
                        المحطة القادمة
                      </span>
                      <h3 className="mt-1.5 line-clamp-2 font-display text-[16px] font-bold leading-snug text-[color:var(--ex-ink)]">
                        {next.lesson.title}
                      </h3>
                      <p className="mt-1 truncate text-[10.5px] font-bold text-[color:var(--ex-muted)]">
                        {next.subject.name}
                        {next.entry.entry ? ` · مدخل ${next.entry.entry}` : ""}
                      </p>
                    </div>
                  </div>
                  <div className="flex items-center gap-3 px-3.5 pb-3.5">
                    <span className="h-2 flex-1 overflow-hidden rounded-full bg-[color:var(--ex-line)]">
                      <span
                        className="ex-gradient block h-full rounded-full"
                        style={{ width: `${Math.max(4, lessonProgress(next.lesson))}%` }}
                      />
                    </span>
                    <span className="text-[11px] font-bold tabular-nums text-[color:var(--ex-muted)]">
                      {lessonProgress(next.lesson)}%
                    </span>
                    <span className="ex-gradient inline-flex min-h-[36px] items-center gap-1 rounded-full px-3 text-[11.5px] font-bold text-white">
                      متابعة
                      <Icon name="chevron-left" size={14} />
                    </span>
                  </div>
                </Link>
              </section>
            ) : null}

            <section aria-labelledby="explorer-subjects">
              <div className="flex items-end justify-between">
                <h2 id="explorer-subjects" className="font-display text-[15px] font-bold text-[color:var(--ex-ink)]">
                  موادّي
                </h2>
                <Link href="/student/lessons" className="text-[11.5px] font-bold text-[color:var(--ex-brand-2)]">
                  كل الدروس
                </Link>
              </div>
              <div className="mt-2 grid grid-cols-2 gap-3 sm:grid-cols-3">
                {subjects.map((subject) => (
                  <ExplorerSubjectTile key={subject.id} subject={subject} />
                ))}
              </div>
            </section>

            <section aria-labelledby="explorer-badges">
              <SectionHead title="شارات المستكشف" />
              <div className="mt-2 grid grid-cols-2 gap-3 sm:grid-cols-4">
                {[
                  {
                    id: "first",
                    icon: "flag",
                    label: "البداية",
                    hint: "أكمل درسًا واحدًا",
                    unlocked: doneLessons >= 1,
                  },
                  {
                    id: "streak",
                    icon: "flame",
                    label: "المثابر",
                    hint: "3 أيام متتالية",
                    unlocked: streak >= 3,
                  },
                  {
                    id: "half",
                    icon: "target",
                    label: "نصف الطريق",
                    hint: "50% من دروس المستوى",
                    unlocked: pct >= 50,
                  },
                  {
                    id: "master",
                    icon: "trophy",
                    label: "فاتح الخريطة",
                    hint: "كل دروس المستوى",
                    unlocked: lessons > 0 && pct === 100,
                  },
                ].map((badge) => (
                  <div
                    key={badge.id}
                    className={cn(
                      "ex-card flex flex-col items-center gap-1.5 p-3 text-center",
                      !badge.unlocked && "opacity-70",
                    )}
                  >
                    <span
                      className={cn(
                        "flex h-11 w-11 items-center justify-center rounded-full",
                        badge.unlocked
                          ? "bg-[color:var(--ex-gold-soft)] text-[color:var(--ex-gold-ink)]"
                          : "bg-[color:var(--ex-surface)] text-[color:var(--ex-outline)]",
                      )}
                    >
                      <Icon name={badge.unlocked ? badge.icon : "lock"} size={20} />
                    </span>
                    <span className="text-[11.5px] font-bold text-[color:var(--ex-ink)]">{badge.label}</span>
                    <span className="text-[10px] leading-4 text-[color:var(--ex-muted)]">
                      {badge.unlocked ? "مفتوحة" : badge.hint}
                    </span>
                  </div>
                ))}
              </div>
            </section>
          </>
        )}
      </main>
    </Screen>
  );
}

function ExplorerSubjectTile({ subject }: { subject: CatalogSubject }) {
  const style = explorerSubjectStyle(subject.name, subject.icon);
  const total = subject.lessons.length;
  const done = subject.lessons.filter((lesson) => lessonProgress(lesson) === 100).length;
  const pct = total ? Math.round((done / total) * 100) : 0;

  return (
    <Link
      href={`/student/lessons?subject=${subject.id}`}
      className="ex-card flex flex-col gap-2 p-3 transition hover:border-[color:var(--ex-brand-2)] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[color:var(--ex-brand)]"
    >
      <span
        className="flex h-10 w-10 items-center justify-center rounded-xl"
        style={{ background: style.soft, color: style.accent }}
      >
        <Icon name={style.icon} size={19} />
      </span>
      <span className="line-clamp-1 text-[12.5px] font-bold text-[color:var(--ex-ink)]">{subject.name}</span>
      <span className="text-[10.5px] font-bold tabular-nums text-[color:var(--ex-muted)]">
        {done} / {total} دروس
      </span>
      <span className="h-1.5 overflow-hidden rounded-full bg-[color:var(--ex-line)]">
        <span
          className="block h-full rounded-full"
          style={{ width: `${pct}%`, background: pct === 100 ? "var(--ex-green)" : style.accent }}
        />
      </span>
    </Link>
  );
}
