"use client";

import Link from "next/link";
import { useMemo } from "react";
import { Icon } from "@/components/icon";
import { ExplorerNav } from "@/components/explorer-nav";
import {
  BoltTrophyArt,
  ExplorerSubjectArt,
  FlagArt,
  GateTrophyArt,
  GemCubeArt,
  MinaretScene,
  ShieldLockArt,
  StarsRow,
  explorerSubjectTint,
} from "@/components/platform/explorer-art";
import { SignOutButton } from "@/components/platform/sign-out-button";
import { lessonProgress, type Catalog } from "@/components/platform/student-catalog";
import { Avatar, cn, Screen } from "@/components/ui";
import { explorerRank, explorerXp } from "@/lib/junior-theme";

// Explorer profile for grades 4–6: XP and rank derived from the saved points,
// subject mastery from the catalog, a weekly strip built from the real streak,
// and a trophy cabinet whose four trophies unlock only on real counts.

const WEEKDAYS = ["الأحد", "الاثنين", "الثلاثاء", "الأربعاء", "الخميس", "الجمعة", "السبت"];

function lastSeven(streak: number) {
  const today = new Date().getDay();
  const active = Math.min(Math.max(streak, 0), 7);
  return Array.from({ length: 7 }, (_, i) => {
    const day = (today - 6 + i + 7) % 7;
    return { label: WEEKDAYS[day], active: i >= 7 - active };
  });
}

export function ExplorerProfile({
  catalog,
  name,
  initial,
  grade,
  school,
  parentName,
  streak,
  points,
  attendance,
}: {
  catalog: Catalog | null;
  name: string;
  initial: string;
  grade: string;
  school: string;
  parentName: string;
  streak: number;
  points: number;
  attendance: number;
}) {
  const progress = explorerXp(points);
  const subjects = catalog?.subjects ?? [];
  const lessons = subjects.reduce((sum, subject) => sum + subject.lessons.length, 0);
  const done = subjects.reduce(
    (sum, subject) => sum + subject.lessons.filter((lesson) => lessonProgress(lesson) === 100).length,
    0,
  );
  const pct = lessons ? Math.round((done / lessons) * 100) : 0;
  const week = useMemo(() => lastSeven(streak), [streak]);

  const mastery = useMemo(
    () =>
      subjects
        .map((subject) => {
          const total = subject.lessons.length;
          const complete = subject.lessons.filter((lesson) => lessonProgress(lesson) === 100).length;
          return {
            subject,
            total,
            pct: total ? Math.round((complete / total) * 100) : 0,
          };
        })
        .sort((a, b) => b.pct - a.pct),
    [subjects],
  );

  const trophies = [
    {
      id: "historian",
      label: "مؤرخ المغرب",
      hint: "أكمل درسًا واحدًا",
      unlocked: done >= 1,
      art: GateTrophyArt,
    },
    {
      id: "math",
      label: "سيد الحساب",
      hint: "50% من دروس مستواك",
      unlocked: pct >= 50,
      art: GemCubeArt,
    },
    {
      id: "speed",
      label: "صقر السرعة",
      hint: "3 أيام متتالية",
      unlocked: streak >= 3,
      art: BoltTrophyArt,
    },
    {
      id: "future",
      label: "فارس الغد",
      hint: "كل دروس المستوى",
      unlocked: lessons > 0 && pct === 100,
      art: ShieldLockArt,
    },
  ];

  const league = done >= 1 ? explorerRank(Math.max(points, 750)) : "الدوري الفضي";

  return (
    <Screen className="theme-explorer">
      <header className="relative overflow-hidden px-4 pb-14 pt-4 text-white sm:px-6">
        <MinaretScene className="pointer-events-none absolute inset-0 h-full w-full" />
        <div
          aria-hidden
          className="pointer-events-none absolute inset-0"
          style={{
            backgroundImage:
              "linear-gradient(180deg, rgba(5,32,42,0.55) 0%, rgba(5,36,45,0.55) 55%, rgba(6,39,48,0.98) 100%)",
          }}
        />
        <div className="relative flex items-center justify-between">
          <Link
            href="/student"
            aria-label="رجوع"
            className="ex-chip flex h-10 w-10 items-center justify-center rounded-full text-white focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[color:var(--ex-gold-bright)]"
          >
            <Icon name="chevron-right" size={18} />
          </Link>
          <h1 className="font-display text-[17px] font-extrabold">ملفي</h1>
          <FlagArt className="h-7 w-10 rounded-md shadow-[0_6px_14px_-8px_rgba(0,0,0,0.9)]" />
        </div>

        <div className="relative mt-4 flex flex-col items-center text-center">
          <span className="relative inline-flex">
            <span className="flex h-[78px] w-[78px] items-center justify-center rounded-full bg-gradient-to-b from-[#ffe38a] via-[#ffd75e] to-[#c58312] p-[3px] shadow-[0_14px_34px_-14px_rgba(255,215,94,0.75)]">
              <Avatar initial={initial} tone="brand" size="h-full w-full text-[26px] ring-4 ring-[#062730]" />
            </span>
            <span className="ex-gold absolute -bottom-1 -left-1 flex h-7 min-w-7 items-center justify-center rounded-full px-1 text-[12px] font-extrabold tabular-nums ring-2 ring-[#062730]">
              {progress.level}
            </span>
          </span>
          <h2 className="mt-2.5 flex items-center gap-1.5 font-display text-[22px] font-extrabold leading-tight text-white">
            <Icon name="sparkles" size={15} className="text-[color:var(--ex-gold-bright)]" />
            {name}
          </h2>
          <p className="mt-0.5 text-[10.5px] font-bold text-white/70">
            {grade} · {school}
          </p>
          <span className="ex-gold mt-2 inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-[11px] font-extrabold">
            <Icon name="award" size={12} />
            {progress.rank}
          </span>
        </div>

        <div className="relative mx-auto mt-3 flex max-w-[420px] flex-wrap items-center justify-center gap-2 text-[11px] font-bold">
          <span className="ex-chip inline-flex h-9 items-center gap-1.5 rounded-full px-3 tabular-nums text-white">
            <Icon name="star" size={12} className="text-[color:var(--ex-gold-bright)]" />
            {progress.xp} XP
          </span>
          <span className="ex-chip inline-flex h-9 items-center gap-1.5 rounded-full px-3 tabular-nums text-white">
            <Icon name="flame" size={12} className="text-[#ff9f43]" />
            {streak} يومًا
          </span>
          <span className="ex-chip inline-flex h-9 items-center gap-1.5 rounded-full px-3 text-white">
            <Icon name="trophy" size={12} className="text-[color:var(--ex-gold-bright)]" />
            {league}
          </span>
        </div>
      </header>

      <main className="relative z-10 -mt-6 flex-1 space-y-5 px-4 pb-32 sm:px-6">
        <section className="ex-card p-4" aria-labelledby="weekly">
          <div className="flex items-center justify-between">
            <h2 id="weekly" className="inline-flex items-center gap-1.5 font-display text-[14px] font-extrabold text-white">
              <Icon name="bar-chart" size={14} className="text-[color:var(--ex-gold-bright)]" />
              نشاطي هذا الأسبوع
            </h2>
            <span className="text-[10px] font-bold tabular-nums text-[color:var(--ex-muted)]">
              {Math.min(streak, 7)} / 7 أيام
            </span>
          </div>
          <div className="mt-3 flex items-end justify-between gap-1.5" aria-label={`أيام النشاط في آخر سبعة أيام: ${Math.min(streak, 7)}`}>
            {week.map((day) => (
              <div key={day.label} className="flex min-w-0 flex-1 flex-col items-center gap-1.5">
                <span
                  aria-hidden
                  className={cn(
                    "w-full max-w-[26px] rounded-t-lg",
                    day.active ? "ex-gold h-14" : "h-6 bg-white/10 ring-1 ring-white/10",
                  )}
                />
                <span className="truncate text-[9px] font-bold text-[color:var(--ex-muted)]">{day.label}</span>
              </div>
            ))}
          </div>
          <p className="mt-2.5 text-[9.5px] leading-4 text-[color:var(--ex-outline)]">
            الأعمدة الذهبية هي أيام سلسلتك المتتالية الحالية؛ لا نعرض دقائق لم تُسجَّل بعد.
          </p>
          <div
            className="mt-3 h-2 overflow-hidden rounded-full bg-white/10"
            role="progressbar"
            aria-label="التقدم إلى المستوى التالي"
            aria-valuenow={progress.pct}
            aria-valuemin={0}
            aria-valuemax={100}
          >
            <span className="ex-gold block h-full rounded-full" style={{ width: `${progress.pct}%` }} />
          </div>
          <p className="mt-1 text-[9.5px] font-bold tabular-nums text-[color:var(--ex-muted)]">
            {progress.into} / 750 XP إلى المستوى {progress.level + 1}
          </p>
        </section>

        <section aria-labelledby="trophies">
          <div className="mb-2 flex items-end justify-between">
            <h2 id="trophies" className="font-display text-[16px] font-extrabold text-white">
              خزانة أوسمتي
            </h2>
            <span className="text-[10.5px] font-bold tabular-nums text-[color:var(--ex-muted)]">
              {trophies.filter((item) => item.unlocked).length} / {trophies.length}
            </span>
          </div>
          <div className="grid grid-cols-2 gap-3">
            {trophies.map((trophy) => {
              const Art = trophy.art;
              return (
                <div
                  key={trophy.id}
                  className={cn(
                    "ex-card relative overflow-hidden p-3 text-center",
                    !trophy.unlocked && "opacity-80",
                  )}
                >
                  <div
                    aria-hidden
                    className="pointer-events-none absolute inset-0"
                    style={{
                      backgroundImage: trophy.unlocked
                        ? "radial-gradient(circle at 50% 30%, rgba(255,215,94,0.18), transparent 70%)"
                        : "radial-gradient(circle at 50% 30%, rgba(255,255,255,0.06), transparent 70%)",
                    }}
                  />
                  <div className="relative flex justify-center">
                    <Art className="h-[74px] w-[74px]" />
                  </div>
                  <p className="relative mt-1 text-[11.5px] font-extrabold text-white">{trophy.label}</p>
                  <span
                    className={cn(
                      "relative mt-1.5 inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[9.5px] font-extrabold",
                      trophy.unlocked
                        ? "ex-gold"
                        : "bg-white/[0.08] text-[color:var(--ex-muted)] ring-1 ring-white/10",
                    )}
                  >
                    {trophy.unlocked ? (
                      <>
                        مفتوح <Icon name="check" size={10} />
                      </>
                    ) : (
                      <>
                        مغلق <Icon name="lock" size={10} />
                      </>
                    )}
                  </span>
                  {!trophy.unlocked ? (
                    <p className="relative mt-1 text-[9px] leading-3.5 text-[color:var(--ex-outline)]">{trophy.hint}</p>
                  ) : null}
                </div>
              );
            })}
          </div>
        </section>

        <section aria-labelledby="mastery">
          <h2 id="mastery" className="mb-2 flex items-center justify-between font-display text-[16px] font-extrabold text-white">
            إتقان المواد
            <StarsRow className="h-3 w-12" />
          </h2>
          {mastery.length === 0 ? (
            <div className="ex-card rounded-[22px] p-4 text-center">
              <p className="text-[12px] font-bold text-white">لا توجد مواد بعد</p>
              <p className="mt-1 text-[11px] text-[color:var(--ex-muted)]">
                ستظهر مواد مستواك هنا فور نشرها.
              </p>
            </div>
          ) : (
            <div className="ex-card divide-y divide-[color:var(--ex-line)] p-0">
              {mastery.map((row) => (
                <div key={row.subject.id} className="flex items-center gap-3 px-3.5 py-2.5">
                  <span
                    className="relative flex h-9 w-9 shrink-0 items-center justify-center overflow-hidden rounded-xl"
                    style={{ backgroundColor: explorerSubjectTint(row.subject.name) }}
                  >
                    <ExplorerSubjectArt name={row.subject.name} className="h-full w-full" />
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-[12px] font-bold text-white">{row.subject.name}</p>
                    <div className="mt-1 flex h-1.5 overflow-hidden rounded-full bg-white/12">
                      <span className="ex-gold block h-full rounded-full" style={{ width: `${row.pct}%` }} />
                    </div>
                  </div>
                  <span className="shrink-0 text-[11px] font-bold tabular-nums text-[color:var(--ex-muted)]">
                    {row.pct}%
                  </span>
                </div>
              ))}
            </div>
          )}
        </section>

        <section aria-label="إحصاءاتي">
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            {[
              { label: "أيام متتالية", value: `${streak}`, icon: "flame" },
              { label: "دروس مكتملة", value: `${done}/${lessons}`, icon: "book-open" },
              { label: "إتمام المستوى", value: `${pct}%`, icon: "map" },
              { label: "الحضور", value: `${attendance}%`, icon: "calendar" },
            ].map((stat) => (
              <div key={stat.label} className="ex-card p-2.5 text-center">
                <Icon name={stat.icon} size={15} className="mx-auto text-[color:var(--ex-gold-bright)]" />
                <p className="mt-1 font-display text-[14px] font-extrabold tabular-nums text-white" dir="ltr">
                  {stat.value}
                </p>
                <p className="text-[9.5px] font-bold text-[color:var(--ex-muted)]">{stat.label}</p>
              </div>
            ))}
          </div>
        </section>

        <section aria-labelledby="family">
          <h2 id="family" className="mb-2 font-display text-[16px] font-extrabold text-white">
            أسرتي
          </h2>
          <div className="ex-card flex items-center gap-3 p-3.5">
            <Avatar initial="س" tone="brand" size="h-10 w-10 text-[15px]" />
            <div className="min-w-0 flex-1">
              <p className="truncate text-[12.5px] font-bold text-white">{parentName}</p>
              <p className="text-[10.5px] text-[color:var(--ex-muted)]">والدتي · تتابع تقدّمي</p>
            </div>
            <Link
              href="/parent"
              className="ex-chip flex min-h-[36px] items-center rounded-full px-3 text-[11px] font-bold text-white"
            >
              حساب الأسرة
            </Link>
          </div>
        </section>

        <section aria-labelledby="settings">
          <h2 id="settings" className="mb-2 font-display text-[16px] font-extrabold text-white">
            الإعدادات
          </h2>
          <div className="ex-card divide-y divide-[color:var(--ex-line)] p-0">
            {[
              { icon: "headphones", title: "قراءة الدروس بصوت", desc: "استمع بدل القراءة" },
              { icon: "moon", title: "الوضع الليلي", desc: "مريح للعين مساءً" },
              { icon: "shield", title: "الخصوصية", desc: "من يرى تقدّمي" },
              { icon: "headphones", title: "مساعدة", desc: "تحدّث مع رفيق" },
            ].map((row) => (
              <div key={row.title} className="flex items-center gap-3 px-3.5 py-2.5">
                <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-white/[0.06] text-[color:var(--ex-muted)] ring-1 ring-white/10">
                  <Icon name={row.icon} size={15} />
                </span>
                <div className="flex-1">
                  <p className="text-[12px] font-bold text-white">{row.title}</p>
                  <p className="text-[10.5px] text-[color:var(--ex-muted)]">{row.desc}</p>
                </div>
                <Icon name="chevron-left" size={15} className="text-[color:var(--ex-outline)]" />
              </div>
            ))}
          </div>
        </section>

        <div className="grid grid-cols-2 gap-2">
          <Link
            href="/parent"
            className="ex-chip flex min-h-[44px] items-center justify-center gap-1.5 rounded-full text-[11.5px] font-bold text-white"
          >
            <Icon name="users" size={14} />
            منصة الوالدين
          </Link>
          <Link
            href="/teacher"
            className="ex-chip flex min-h-[44px] items-center justify-center gap-1.5 rounded-full text-[11.5px] font-bold text-white"
          >
            <Icon name="school" size={14} />
            منصة الأستاذ
          </Link>
        </div>

        <SignOutButton
          redirectTo="/student/login"
          className="mt-1 flex min-h-[44px] w-full items-center justify-center rounded-full border border-[rgba(255,85,102,0.35)] bg-[color:var(--ex-danger-soft)] text-[12px] font-bold text-[color:var(--ex-danger)]"
        />
        <p className="mt-1 text-center text-[10px] text-[color:var(--ex-outline)]">رفيق · نسخة التلميذ</p>
      </main>

      <ExplorerNav />
    </Screen>
  );
}
