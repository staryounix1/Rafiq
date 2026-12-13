"use client";

import Link from "next/link";
import { useMemo } from "react";
import { Icon } from "@/components/icon";
import { SignOutButton } from "@/components/platform/sign-out-button";
import { lessonProgress, type Catalog } from "@/components/platform/student-catalog";
import { Avatar, cn, Screen } from "@/components/ui";
import { explorerRank, explorerSubjectStyle, explorerXp } from "@/lib/junior-theme";

// Explorer profile for grades 4–6: XP and rank derived from the saved points,
// subject mastery from the catalog, and a trophy cabinet whose three trophies
// unlock only on real lesson counts.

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
    { id: "first", label: "أول خطوة", hint: "أكمل درسًا واحدًا", unlocked: done >= 1, tone: "teal" as const },
    { id: "half", label: "نصف الرحلة", hint: "50% من دروس مستواك", unlocked: pct >= 50, tone: "gold" as const },
    {
      id: "map",
      label: "فاتح الخريطة",
      hint: "كل دروس المستوى",
      unlocked: lessons > 0 && pct === 100,
      tone: "deep" as const,
    },
  ];

  return (
    <Screen className="theme-explorer">
      <header className="ex-gradient relative overflow-hidden rounded-b-[32px] px-4 pb-16 pt-4 text-white sm:px-6">
        <svg
          aria-hidden
          viewBox="0 0 340 140"
          preserveAspectRatio="none"
          className="pointer-events-none absolute inset-0 h-full w-full opacity-[0.16]"
        >
          <g fill="none" stroke="white" strokeWidth="1.3">
            <path d="M-10 96C48 74 82 112 130 92S212 48 268 70 320 96 350 78" />
            <path d="M-10 118C54 96 90 132 136 112S214 70 270 90 322 118 350 100" />
          </g>
        </svg>
        <div className="relative flex items-center justify-between">
          <Link
            href="/student"
            aria-label="رجوع"
            className="flex h-10 w-10 items-center justify-center rounded-full bg-white/15 ring-1 ring-white/25 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
          >
            <Icon name="chevron-right" size={18} />
          </Link>
          <h1 className="font-display text-[17px] font-bold">حسابي</h1>
          <span className="flex h-10 items-center rounded-full bg-white/15 px-3 text-[11px] font-bold tabular-nums ring-1 ring-white/25">
            Lv {progress.level}
          </span>
        </div>
      </header>

      <main className="relative z-10 -mt-12 flex-1 px-4 pb-28 sm:px-6">
        <section className="ex-card p-4" aria-label="بطاقة المستكشف">
          <div className="flex items-center gap-3">
            <Avatar initial={initial} tone="brand" size="h-16 w-16 text-[24px]" />
            <div className="min-w-0 flex-1">
              <h2 className="truncate font-display text-[17px] font-bold text-[color:var(--ex-ink)]">{name}</h2>
              <p className="mt-0.5 truncate text-[10.5px] font-bold text-[color:var(--ex-muted)]">
                {grade} · {school}
              </p>
              <span className="mt-1.5 inline-flex items-center gap-1 rounded-full bg-[color:var(--ex-gold-soft)] px-2 py-0.5 text-[10px] font-bold text-[color:var(--ex-gold-ink)]">
                <Icon name="award" size={11} />
                {progress.rank}
              </span>
            </div>
          </div>
          <div className="mt-3">
            <div className="flex items-center justify-between text-[10.5px] font-bold text-[color:var(--ex-muted)]">
              <span className="tabular-nums">{progress.xp} XP</span>
              <span className="tabular-nums">{progress.into} / 750</span>
            </div>
            <div
              className="mt-1.5 h-2.5 overflow-hidden rounded-full bg-[color:var(--ex-line)]"
              role="progressbar"
              aria-label="التقدم إلى المستوى التالي"
              aria-valuenow={progress.pct}
              aria-valuemin={0}
              aria-valuemax={100}
            >
              <span className="ex-gradient block h-full rounded-full" style={{ width: `${progress.pct}%` }} />
            </div>
          </div>
          <div className="mt-4 grid grid-cols-2 gap-2 sm:grid-cols-4">
            {[
              { label: "أيام متتالية", value: `${streak}`, icon: "flame" },
              { label: "دروس مكتملة", value: `${done}/${lessons}`, icon: "book-open" },
              { label: "إتمام المستوى", value: `${pct}%`, icon: "map" },
              { label: "الحضور", value: `${attendance}%`, icon: "calendar" },
            ].map((stat) => (
              <div key={stat.label} className="rounded-2xl bg-[color:var(--ex-surface)] p-2.5 text-center">
                <Icon name={stat.icon} size={15} className="mx-auto text-[color:var(--ex-brand-2)]" />
                <p className="mt-1 font-display text-[14px] font-bold tabular-nums text-[color:var(--ex-ink)]">
                  {stat.value}
                </p>
                <p className="text-[9.5px] font-bold text-[color:var(--ex-muted)]">{stat.label}</p>
              </div>
            ))}
          </div>
        </section>

        <section className="mt-5" aria-labelledby="trophies">
          <div className="mb-2 flex items-end justify-between">
            <h2 id="trophies" className="font-display text-[15px] font-bold text-[color:var(--ex-ink)]">
              خزانة الكؤوس
            </h2>
            <span className="text-[10.5px] font-bold tabular-nums text-[color:var(--ex-muted)]">
              {trophies.filter((item) => item.unlocked).length} / {trophies.length}
            </span>
          </div>
          <div className="grid grid-cols-3 gap-2.5">
            {trophies.map((trophy, index) => (
              <div
                key={trophy.id}
                className={cn(
                  "ex-card flex flex-col items-center gap-1 px-2 py-3 text-center",
                  !trophy.unlocked && "opacity-75",
                )}
              >
                <div
                  className={cn("relative", trophy.unlocked && "motion-safe:animate-[ex-float_6s_ease-in-out_infinite]")}
                  style={{ animationDelay: `${index * 400}ms` }}
                >
                  <TrophyCup id={trophy.id} tone={trophy.unlocked ? trophy.tone : "locked"} />
                </div>
                <p className="mt-1 text-[11px] font-bold text-[color:var(--ex-ink)]">{trophy.label}</p>
                <p className="text-[9.5px] leading-4 text-[color:var(--ex-muted)]">
                  {trophy.unlocked ? "مفتوحة" : trophy.hint}
                </p>
              </div>
            ))}
          </div>
        </section>

        <section className="mt-5" aria-labelledby="mastery">
          <h2 id="mastery" className="mb-2 font-display text-[15px] font-bold text-[color:var(--ex-ink)]">
            إتقان المواد
          </h2>
          {mastery.length === 0 ? (
            <div className="ex-card p-4 text-center">
              <p className="text-[12px] font-bold text-[color:var(--ex-ink)]">لا توجد مواد بعد</p>
              <p className="mt-1 text-[11px] text-[color:var(--ex-muted)]">
                ستظهر مواد مستواك هنا فور نشرها.
              </p>
            </div>
          ) : (
            <div className="ex-card divide-y divide-[color:var(--ex-line)] p-0">
              {mastery.map((row) => {
                const style = explorerSubjectStyle(row.subject.name, row.subject.icon);
                return (
                  <div key={row.subject.id} className="flex items-center gap-3 px-3.5 py-2.5">
                    <span
                      className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl"
                      style={{ background: style.soft, color: style.accent }}
                    >
                      <Icon name={style.icon} size={16} />
                    </span>
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-[12px] font-bold text-[color:var(--ex-ink)]">
                        {row.subject.name}
                      </p>
                      <div className="mt-1 h-1.5 overflow-hidden rounded-full bg-[color:var(--ex-line)]">
                        <span
                          className="block h-full rounded-full"
                          style={{ width: `${row.pct}%`, background: style.accent }}
                        />
                      </div>
                    </div>
                    <span className="shrink-0 text-[11px] font-bold tabular-nums text-[color:var(--ex-muted)]">
                      {row.pct}%
                    </span>
                  </div>
                );
              })}
            </div>
          )}
        </section>

        <section className="mt-5" aria-labelledby="family">
          <h2 id="family" className="mb-2 font-display text-[15px] font-bold text-[color:var(--ex-ink)]">
            أسرتي
          </h2>
          <div className="ex-card flex items-center gap-3 p-3.5">
            <Avatar initial="س" tone="brand" size="h-10 w-10 text-[15px]" />
            <div className="min-w-0 flex-1">
              <p className="truncate text-[12.5px] font-bold text-[color:var(--ex-ink)]">{parentName}</p>
              <p className="text-[10.5px] text-[color:var(--ex-muted)]">والدتي · تتابع تقدّمي</p>
            </div>
            <Link
              href="/parent"
              className="flex min-h-[36px] items-center rounded-full border border-[color:var(--ex-line)] px-3 text-[11px] font-bold text-[color:var(--ex-brand)]"
            >
              حساب الأسرة
            </Link>
          </div>
        </section>

        <section className="mt-5" aria-labelledby="settings">
          <h2 id="settings" className="mb-2 font-display text-[15px] font-bold text-[color:var(--ex-ink)]">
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
                <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-[color:var(--ex-surface)] text-[color:var(--ex-muted)]">
                  <Icon name={row.icon} size={15} />
                </span>
                <div className="flex-1">
                  <p className="text-[12px] font-bold text-[color:var(--ex-ink)]">{row.title}</p>
                  <p className="text-[10.5px] text-[color:var(--ex-muted)]">{row.desc}</p>
                </div>
                <Icon name="chevron-left" size={15} className="text-[color:var(--ex-outline)]" />
              </div>
            ))}
          </div>
        </section>

        <div className="mt-4 grid grid-cols-2 gap-2">
          <Link
            href="/parent"
            className="flex min-h-[42px] items-center justify-center gap-1.5 rounded-full border border-[color:var(--ex-line)] bg-white text-[11.5px] font-bold text-[color:var(--ex-ink)]"
          >
            <Icon name="users" size={14} />
            منصة الوالدين
          </Link>
          <Link
            href="/teacher"
            className="flex min-h-[42px] items-center justify-center gap-1.5 rounded-full border border-[color:var(--ex-line)] bg-white text-[11.5px] font-bold text-[color:var(--ex-ink)]"
          >
            <Icon name="school" size={14} />
            منصة الأستاذ
          </Link>
        </div>

        <SignOutButton
          redirectTo="/student/login"
          className="mt-3 flex min-h-[42px] w-full items-center justify-center rounded-full text-[12px] font-bold text-[color:var(--ex-danger)]"
        />
        <p className="mt-3 text-center text-[10px] text-[color:var(--ex-outline)]">رفيق · نسخة التلميذ</p>
      </main>
    </Screen>
  );
}

function TrophyCup({ id, tone }: { id: string; tone: "gold" | "teal" | "deep" | "locked" }) {
  const stops =
    tone === "gold"
      ? ["#FDE68A", "#F59E0B", "#B45309"]
      : tone === "teal"
        ? ["#A7EDE6", "#0E7C93", "#0F4C5C"]
        : tone === "deep"
          ? ["#E2F6FA", "#0F4C5C", "#062A33"]
          : ["#E9F1F2", "#B7CBD0", "#8AA3A8"];
  const gradId = `trophy-${id}-${tone}`;

  return (
    <svg
      viewBox="0 0 120 132"
      width="86"
      height="95"
      role="img"
      aria-label={tone === "locked" ? "كأس مغلقة" : "كأس مفتوحة"}
    >
      <defs>
        <linearGradient id={gradId} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor={stops[0]} />
          <stop offset="55%" stopColor={stops[1]} />
          <stop offset="100%" stopColor={stops[2]} />
        </linearGradient>
        <radialGradient id={`${gradId}-shadow`} cx="50%" cy="50%" r="50%">
          <stop offset="0%" stopColor="rgba(6,42,51,0.28)" />
          <stop offset="100%" stopColor="rgba(6,42,51,0)" />
        </radialGradient>
      </defs>
      <ellipse cx="60" cy="121" rx="34" ry="7" fill={`url(#${gradId}-shadow)`} />
      <path d="M30 30c-13 0-13 22 0 22" fill="none" stroke={`url(#${gradId})`} strokeWidth="7" strokeLinecap="round" />
      <path d="M90 30c13 0 13 22 0 22" fill="none" stroke={`url(#${gradId})`} strokeWidth="7" strokeLinecap="round" />
      <path d="M34 24h52v20c0 16-11 26-26 26S34 60 34 44z" fill={`url(#${gradId})`} />
      <path d="M44 30c0 18 6 30 16 34-14 1-26-8-26-24z" fill="#fff" opacity="0.28" />
      <rect x="52" y="68" width="16" height="14" rx="3" fill={stops[2]} />
      <rect x="38" y="82" width="44" height="10" rx="4" fill={`url(#${gradId})`} />
      <rect x="34" y="92" width="52" height="10" rx="5" fill={stops[2]} opacity="0.9" />
      <path
        d="M60 34l3.6 7.6 8.2 1.1-6 5.9 1.5 8.2L60 52.9l-7.3 3.9 1.5-8.2-6-5.9 8.2-1.1z"
        fill="#fff"
        opacity="0.85"
      />
      {tone === "locked" ? (
        <g>
          <rect x="46" y="58" width="28" height="22" rx="5" fill="#fff" opacity="0.9" />
          <rect x="53" y="44" width="14" height="16" rx="7" fill="none" stroke="#8AA3A8" strokeWidth="4" />
          <circle cx="60" cy="69" r="3" fill="#8AA3A8" />
        </g>
      ) : null}
    </svg>
  );
}
