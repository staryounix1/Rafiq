"use client";

import Link from "next/link";
import { useMemo } from "react";
import { Icon } from "@/components/icon";
import { ExplorerNav } from "@/components/explorer-nav";
import { AccountFirstName } from "@/components/platform/account-name";
import {
  CompassArt,
  ExplorerSubjectArt,
  KasbahScene,
  StarsRow,
  TrophyCupArt,
  explorerSubjectTint,
} from "@/components/platform/explorer-art";
import {
  lessonProgress,
  nextLesson,
  type Catalog,
  type CatalogSubject,
} from "@/components/platform/student-catalog";
import { Avatar, EmptyState, Screen, Skeleton, cn } from "@/components/ui";
import { explorerXp } from "@/lib/junior-theme";

// The «المستكشف» home for grades 4–6: dark glass over a kasbah skyline, the
// day's mission in gold, and one art tile per subject. XP, level and every
// count come from saved points and student_catalog() — nothing is invented.

export function ExplorerHome({
  catalog,
  loading,
  streak,
  points,
  name,
  initial,
}: {
  catalog: Catalog | null;
  loading: boolean;
  streak: number;
  points: number;
  name?: string;
  initial?: string;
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
  const nextPct = next ? Math.max(4, lessonProgress(next.lesson)) : 0;

  return (
    <Screen className="theme-explorer">
      <header className="relative overflow-hidden px-4 pb-8 pt-5 sm:px-6 lg:px-7">
        <KasbahScene className="pointer-events-none absolute inset-0 h-full w-full" />
        <div
          aria-hidden
          className="pointer-events-none absolute inset-0"
          style={{
            backgroundImage:
              "linear-gradient(180deg, rgba(4,28,36,0.55) 0%, rgba(5,35,44,0.35) 45%, rgba(6,39,48,0.96) 100%)",
          }}
        />

        <div className="relative flex items-start justify-between gap-3">
          <div className="flex min-w-0 items-center gap-3">
            <span className="relative inline-flex shrink-0">
              <span className="flex h-[74px] w-[74px] items-center justify-center overflow-hidden rounded-full bg-gradient-to-b from-[#ffe38a] via-[#ffd75e] to-[#c58312] p-[3px] shadow-[0_10px_30px_-12px_rgba(255,215,94,0.7)]">
                {initial ? (
                  <Avatar initial={initial} tone="brand" size="h-full w-full text-[26px] ring-4 ring-[#062730]" />
                ) : (
                  /* eslint-disable-next-line @next/next/no-img-element */
                  <img
                    src="/generated/junior-boy.jpg"
                    alt=""
                    width={74}
                    height={74}
                    className="h-full w-full rounded-full object-cover ring-4 ring-[#062730]"
                  />
                )}
              </span>
              <span className="ex-gold absolute -bottom-1 left-0 flex h-7 min-w-7 items-center justify-center rounded-full px-1 text-[12px] font-extrabold tabular-nums ring-2 ring-[#062730]">
                {progress.level}
              </span>
            </span>
            <div className="min-w-0">
              <p className="flex items-center gap-1.5 text-[11px] font-bold text-white/70">
                <Icon name="sparkles" size={13} className="text-[color:var(--ex-gold-bright)]" />
                مرحبًا
              </p>
              <h1 className="truncate font-display text-[24px] font-extrabold leading-tight text-white sm:text-[27px]">
                {name || <AccountFirstName fallback="أيها المستكشف" />}
              </h1>
              <p className="mt-0.5 font-display text-[13px] font-bold text-white/85">
                <span className="text-[color:var(--ex-gold-bright)]">⚡</span> جاهز لمهمة اليوم؟
              </p>
            </div>
          </div>
          <div className="flex flex-col items-center gap-2">
            <button
              type="button"
              aria-label="التنبيهات"
              className="ex-chip relative flex h-10 w-10 items-center justify-center rounded-full text-white"
            >
              <Icon name="bell" size={18} />
              <span className="absolute right-2 top-2 h-1.5 w-1.5 rounded-full bg-[color:var(--ex-gold-bright)]" />
            </button>
            <span className="rounded-full bg-[rgba(6,39,48,0.6)] px-2 py-1 text-[9.5px] font-bold text-white/80 ring-1 ring-white/15">
              كل درس يقرّبك من مستقبلك
            </span>
          </div>
        </div>

        <div className="relative mt-4 flex flex-wrap items-center gap-2 text-[11px] font-bold">
          <span className="ex-chip inline-flex h-9 items-center gap-1.5 rounded-full px-3 tabular-nums text-white">
            <Icon name="star" size={13} className="text-[color:var(--ex-gold-bright)]" />
            {progress.xp} XP
          </span>
          <span className="ex-chip inline-flex h-9 items-center gap-1.5 rounded-full px-3 tabular-nums text-white">
            <Icon name="flame" size={13} className="text-[#ff9f43]" />
            {streak} يومًا
          </span>
          <span className="ex-chip inline-flex h-9 items-center gap-1.5 rounded-full px-3 text-white">
            <Icon name="trophy" size={13} className="text-[color:var(--ex-gold-bright)]" />
            {progress.rank}
          </span>
        </div>
      </header>

      <main className="relative z-10 -mt-4 flex-1 space-y-6 px-4 pb-32 sm:px-6 lg:px-7">
        {loading ? (
          <div className="ex-card space-y-3 p-4" aria-busy>
            <Skeleton className="h-4 w-24" />
            <Skeleton className="h-24 w-full" />
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
              <Skeleton className="h-28 w-full" />
              <Skeleton className="h-28 w-full" />
              <Skeleton className="h-28 w-full" />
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
                <Link
                  href="/student/achievements"
                  className="ex-gold inline-flex min-h-[44px] items-center gap-1.5 rounded-full px-4 text-[12.5px] font-extrabold"
                >
                  إنجازاتي
                  <Icon name="chevron-left" size={15} />
                </Link>
              }
            />
          </div>
        ) : (
          <>
            {next ? (
              <section aria-labelledby="explorer-next" className="relative">
                <Link
                  href={`/student/lessons/view?id=${next.lesson.id}`}
                  className="ex-card group relative block overflow-hidden rounded-[26px] p-4 transition hover:border-[color:var(--ex-line-strong)] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[color:var(--ex-gold-bright)]"
                >
                  <CompassArt className="pointer-events-none absolute -left-6 -top-4 h-40 w-40 rotate-6 opacity-70" />
                  <div
                    aria-hidden
                    className="pointer-events-none absolute inset-0"
                    style={{
                      backgroundImage:
                        "linear-gradient(90deg, rgba(6,39,48,0.2) 0%, rgba(6,39,48,0.85) 55%, rgba(6,39,48,0.96) 100%)",
                    }}
                  />
                  <div className="relative">
                    <div className="flex items-center justify-between">
                      <span className="ex-gold inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[10.5px] font-extrabold">
                        <Icon name="target" size={11} />
                        درس اليوم
                      </span>
                      <span className="inline-flex items-center gap-1 text-[10.5px] font-bold text-white/70">
                        <Icon name="map" size={12} />
                        {next.group.title}
                      </span>
                    </div>
                    <h2 id="explorer-next" className="mt-2.5 line-clamp-2 max-w-[72%] font-display text-[17px] font-extrabold leading-snug text-white">
                      {next.lesson.title}
                    </h2>
                    <p className="mt-1 truncate text-[11px] font-bold text-[color:var(--ex-muted)]">
                      {next.subject.name}
                      {next.entry.entry ? ` — مدخل ${next.entry.entry}` : ""}
                    </p>
                    <div className="mt-3 flex items-center gap-2">
                      <span className="h-2 flex-1 overflow-hidden rounded-full bg-white/15">
                        <span
                          className="ex-gold block h-full rounded-full"
                          style={{ width: `${nextPct}%` }}
                        />
                      </span>
                      <span className="text-[11px] font-extrabold tabular-nums text-[color:var(--ex-gold-bright)]">
                        {lessonProgress(next.lesson)}%
                      </span>
                    </div>
                    <div className="mt-3 flex items-center justify-between gap-2">
                      <span className="ex-gold inline-flex min-h-[40px] items-center gap-1.5 rounded-full px-4 text-[12px] font-extrabold">
                        تابع التحدي
                        <span aria-hidden>🚀</span>
                      </span>
                      <span className="flex h-9 w-9 items-center justify-center rounded-full bg-white/10 text-white ring-1 ring-white/20 transition group-hover:bg-white/15">
                        <Icon name="chevron-left" size={16} />
                      </span>
                    </div>
                  </div>
                </Link>
              </section>
            ) : null}

            <section aria-labelledby="explorer-subjects">
              <div className="mb-2 flex items-end justify-between">
                <h2 id="explorer-subjects" className="font-display text-[16px] font-extrabold text-white">
                  موادي
                </h2>
                <Link href="/student/lessons" className="text-[11.5px] font-bold text-[color:var(--ex-brand-2)]">
                  عرض الكل
                </Link>
              </div>
              <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
                {subjects.map((subject) => (
                  <ExplorerSubjectTile key={subject.id} subject={subject} />
                ))}
              </div>
            </section>

            <section aria-labelledby="explorer-badges">
              <div className="mb-2 flex items-end justify-between">
                <h2 id="explorer-badges" className="font-display text-[16px] font-extrabold text-white">
                  شارات المستكشف
                </h2>
                <span className="text-[11px] font-bold tabular-nums text-[color:var(--ex-muted)]">
                  {doneLessons} من {lessons} درسًا
                </span>
              </div>
              <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                {[
                  { id: "first", icon: "flag", label: "البداية", hint: "أكمل درسًا واحدًا", unlocked: doneLessons >= 1 },
                  { id: "streak", icon: "flame", label: "المثابر", hint: "3 أيام متتالية", unlocked: streak >= 3 },
                  { id: "half", icon: "target", label: "نصف الطريق", hint: "50% من دروس المستوى", unlocked: pct >= 50 },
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
                      "ex-card flex items-center gap-2.5 p-3 text-right",
                      !badge.unlocked && "opacity-65",
                    )}
                  >
                    <span
                      className={cn(
                        "flex h-10 w-10 shrink-0 items-center justify-center rounded-full",
                        badge.unlocked
                          ? "ex-gold"
                          : "bg-white/[0.06] text-white/50 ring-1 ring-white/10",
                      )}
                    >
                      <Icon name={badge.unlocked ? badge.icon : "lock"} size={18} />
                    </span>
                    <span className="min-w-0">
                      <span className="block truncate text-[11.5px] font-extrabold text-white">{badge.label}</span>
                      <span className="block text-[9.5px] leading-4 text-[color:var(--ex-muted)]">
                        {badge.unlocked ? "مفتوحة ✓" : badge.hint}
                      </span>
                    </span>
                  </div>
                ))}
              </div>
            </section>

            <section className="relative overflow-hidden rounded-[26px] border border-white/10 bg-[linear-gradient(100deg,rgba(11,58,68,0.95),rgba(9,45,54,0.95))] p-3.5">
              <KasbahScene className="pointer-events-none absolute inset-0 h-full w-full opacity-30" />
              <div className="relative flex items-center gap-3">
                <TrophyCupArt className="h-14 w-14 shrink-0 drop-shadow-[0_6px_16px_rgba(255,215,94,0.4)]" />
                <div className="min-w-0 flex-1">
                  <p className="text-[11.5px] font-extrabold leading-5 text-white">
                    التعلّم اليوم... لبناء مغرب أفضل غدًا
                  </p>
                  <div className="mt-1">
                    <StarsRow className="h-3.5 w-12" />
                  </div>
                </div>
                <Link
                  href="/student/achievements"
                  aria-label="دوري التحدي"
                  className="flex h-9 w-9 items-center justify-center rounded-full bg-white/10 text-white ring-1 ring-white/15"
                >
                  <Icon name="chevron-left" size={16} />
                </Link>
              </div>
            </section>
          </>
        )}
      </main>

      <ExplorerNav />
    </Screen>
  );
}

function ExplorerSubjectTile({ subject }: { subject: CatalogSubject }) {
  const total = subject.lessons.length;
  const done = subject.lessons.filter((lesson) => lessonProgress(lesson) === 100).length;
  const pct = total ? Math.round((done / total) * 100) : 0;
  const tint = explorerSubjectTint(subject.name);

  return (
    <Link
      href={`/student/lessons?subject=${subject.id}`}
      className="ex-card group relative flex flex-col overflow-hidden rounded-[22px] transition hover:border-[color:var(--ex-line-strong)] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[color:var(--ex-gold-bright)]"
    >
      <span className="relative block h-[92px] overflow-hidden">
        <span
          aria-hidden
          className="absolute inset-0"
          style={{ backgroundImage: `radial-gradient(circle at 50% 30%, ${tint}, transparent 72%)` }}
        />
        <ExplorerSubjectArt
          name={subject.name}
          className="absolute inset-0 h-full w-full opacity-95 saturate-[0.9] transition duration-500 group-hover:scale-[1.06]"
        />
        <span
          aria-hidden
          className="absolute inset-x-0 bottom-0 h-2/3"
          style={{ backgroundImage: "linear-gradient(180deg, rgba(6,39,48,0) 0%, rgba(6,39,48,0.55) 55%, rgba(6,39,48,0.95) 100%)" }}
        />
        <span className="absolute inset-0 rounded-[22px] ring-1 ring-inset ring-white/10" aria-hidden />
      </span>
      <span className="relative flex items-center justify-between gap-1 px-2.5 pt-2">
        <span className="line-clamp-1 text-[11.5px] font-extrabold text-white">{subject.name}</span>
        <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-white/10 text-white/80">
          <Icon name="chevron-left" size={12} />
        </span>
      </span>
      <span className="relative block px-2.5 pb-2.5 pt-1.5">
        <span className="flex items-center gap-1.5">
          <span className="h-1.5 flex-1 overflow-hidden rounded-full bg-white/12">
            <span className="ex-gold block h-full rounded-full" style={{ width: `${pct}%` }} />
          </span>
          <span className="text-[9.5px] font-bold tabular-nums text-[color:var(--ex-muted)]" dir="ltr">
            {done}/{total}
          </span>
        </span>
      </span>
    </Link>
  );
}
