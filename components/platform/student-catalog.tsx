"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { Icon } from "@/components/icon";
import { TopBar } from "@/components/top-bar";
import { EmptyState, LoadingCard, Progress, Screen, Skeleton, cn, toneStyles } from "@/components/ui";
import { supabase } from "@/lib/supabase";
import type { Tone } from "@/lib/data";
import {
  explorerSubjectStyle,
  juniorSessions,
  juniorSubjectStyle,
  studentTheme,
} from "@/lib/junior-theme";

type CatalogLesson = {
  id: string;
  slug: string;
  title: string;
  summary: string | null;
  duration: number;
  stage: string;
  score: number | null;
  max_score: number | null;
};

type RawUnit = {
  id: string;
  title: string;
  term: string | null;
  lessons: CatalogLesson[] | null;
};

type RawSubject = {
  id: string;
  name: string;
  icon: string | null;
  tone: string | null;
  units: RawUnit[] | null;
};

type RawCatalog = {
  level: { id: string; name: string; stage: string } | null;
  subjects: RawSubject[] | null;
};

type UnitMeta = { entry: string | null; summary: string | null };

type CatalogUnit = {
  id: string;
  title: string;
  term: string | null;
  entry: string | null;
  summary: string | null;
  lessons: CatalogLesson[];
};

export type CatalogEntry = {
  entry: string | null;
  summary: string | null;
  lessons: CatalogLesson[];
};

export type CatalogUnitGroup = {
  title: string;
  term: string | null;
  entries: CatalogEntry[];
};

export type CatalogSubject = {
  id: string;
  name: string;
  icon: string | null;
  tone: string | null;
  lessons: CatalogLesson[];
  unitGroups: CatalogUnitGroup[];
};

export type Catalog = {
  level: { id: string; name: string; stage: string } | null;
  subjects: CatalogSubject[];
};

export type NextLesson = {
  subject: CatalogSubject;
  group: CatalogUnitGroup;
  entry: CatalogEntry;
  lesson: CatalogLesson;
};

// One call, server-scoped: rafiq.student_catalog() reads the learner's level
// from the signed-in account, so the client cannot ask for another level.
export function useStudentCatalog() {
  const [catalog, setCatalog] = useState<Catalog | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [nonce, setNonce] = useState(0);

  const reload = useCallback(() => setNonce((n) => n + 1), []);

  useEffect(() => {
    let alive = true;
    setLoading(true);
    setError(null);
    void (async () => {
      const { data, error: err } = await supabase.rpc("student_catalog");
      if (!alive) return;
      if (err) {
        setError(err.message);
        setCatalog(null);
        setLoading(false);
        return;
      }
      const raw = (data as RawCatalog | null) ?? { level: null, subjects: [] };
      const ids = (raw.subjects ?? []).flatMap((s) => (s.units ?? []).map((u) => u.id));
      const meta = await loadUnitMeta(ids);
      if (!alive) return;
      setCatalog(normalizeCatalog(raw, meta));
      setLoading(false);
    })();
    return () => {
      alive = false;
    };
  }, [nonce]);

  return { catalog, loading, error, reload };
}

// The catalog RPC carries the unit, not its مدخل; a second read fills it in.
// A failure here leaves entry null, so the list still renders unit by unit.
async function loadUnitMeta(ids: string[]) {
  const map = new Map<string, UnitMeta>();
  for (let i = 0; i < ids.length; i += 100) {
    const { data } = await supabase
      .from("units")
      .select("id, entry, summary")
      .in("id", ids.slice(i, i + 100));
    for (const row of (data ?? []) as Array<{ id: string; entry: string | null; summary: string | null }>) {
      map.set(row.id, { entry: row.entry ?? null, summary: row.summary ?? null });
    }
  }
  return map;
}

// Hide anything خاوٍ: a subject stays only when at least one of its units
// carries a published lesson, and a unit stays only when it does.
function normalizeCatalog(raw: RawCatalog, meta: Map<string, UnitMeta>): Catalog {
  const subjects = (raw.subjects ?? [])
    .map((sub) => {
      const units = (sub.units ?? [])
        .map((unit) => {
          const extra = meta.get(unit.id);
          return {
            id: unit.id,
            title: unit.title,
            term: unit.term,
            entry: extra?.entry ?? null,
            summary: extra?.summary ?? null,
            lessons: unit.lessons ?? [],
          };
        })
        .filter((unit) => unit.lessons.length > 0);
      return {
        id: sub.id,
        name: sub.name,
        icon: sub.icon,
        tone: sub.tone,
        lessons: units.flatMap((unit) => unit.lessons),
        unitGroups: groupUnits(units),
      };
    })
    .filter((sub) => sub.unitGroups.length > 0);
  return { level: raw.level ?? null, subjects };
}

// Five مداخل of التربية الإسلامية share the title «الوحدة 1»; group by title
// and keep one row per مدخل so the unit is never printed five times.
function groupUnits(units: CatalogUnit[]): CatalogUnitGroup[] {
  const groups: CatalogUnitGroup[] = [];
  for (const unit of units) {
    let group = groups.find((g) => g.title === unit.title);
    if (!group) {
      group = { title: unit.title, term: unit.term, entries: [] };
      groups.push(group);
    }
    if (!group.term && unit.term) group.term = unit.term;
    let entry = group.entries.find((e) => e.entry === unit.entry);
    if (!entry) {
      entry = { entry: unit.entry, summary: unit.summary, lessons: [] };
      group.entries.push(entry);
    }
    entry.lessons.push(...unit.lessons);
  }
  return groups;
}

export function lessonProgress(lesson: CatalogLesson) {
  if (lesson.stage === "completed") return 100;
  if (lesson.score == null || !lesson.max_score) return 0;
  return Math.min(100, Math.round((lesson.score / lesson.max_score) * 100));
}

// First not-yet-completed lesson in catalog order; if every lesson is done,
// the first lesson of the catalog (مراجعة).
export function nextLesson(catalog: Catalog | null): NextLesson | null {
  if (!catalog) return null;
  let first: NextLesson | null = null;
  for (const subject of catalog.subjects) {
    for (const group of subject.unitGroups) {
      for (const entry of group.entries) {
        for (const lesson of entry.lessons) {
          const candidate = { subject, group, entry, lesson };
          if (!first) first = candidate;
          if (lessonProgress(lesson) < 100) return candidate;
        }
      }
    }
  }
  return first;
}

function dbTone(tone?: string | null): Tone {
  if (tone === "mint") return "success";
  if (tone === "coral") return "coral";
  if (tone === "amber") return "amber";
  return "brand";
}

export function lessonLink(lesson: CatalogLesson) {
  return `/student/lessons/view?id=${lesson.id}`;
}

export function StudentCatalogScreen() {
  const requested = useSearchParams().get("subject");
  const { catalog, loading, error, reload } = useStudentCatalog();
  const [active, setActive] = useState<string | null>(requested);

  useEffect(() => {
    setActive(requested);
  }, [requested]);

  const subjects = catalog?.subjects ?? [];
  const lessonCount = useMemo(
    () => subjects.reduce((total, subject) => total + subject.lessons.length, 0),
    [subjects],
  );
  const sub = loading
    ? "جارٍ التحميل…"
    : catalog?.level
      ? `${catalog.level.name} · ${count(subjects.length, "مادة", "مواد")} · ${count(lessonCount, "درس", "دروس")}`
      : "لم يُحدَّد مستواك بعد";
  const visible = active ? subjects.filter((subject) => subject.id === active) : subjects;
  const theme = studentTheme(catalog?.level);
  const junior = theme === "junior";
  const explorer = theme === "explorer";

  return (
    <Screen className={junior ? "bg-[#FFF7EE]" : explorer ? "theme-explorer" : undefined}>
      {junior ? (
        <JuniorHeader level={catalog?.level ?? null} />
      ) : explorer ? (
        <ExplorerHeader level={catalog?.level ?? null} subjects={subjects} />
      ) : (
        <TopBar title="دروسي" sub={sub} />
      )}
      <main
        className={cn(
          "flex-1 sm:px-6",
          junior || explorer ? "relative z-10 -mt-12 px-4 pb-28" : "px-5 pb-8 pt-4",
        )}
      >
        {loading ? (
          <CatalogSkeleton />
        ) : error ? (
          <div className="rounded-xl border border-danger/30 bg-danger/5 p-4">
            <p className="text-[13px] font-bold text-danger">تعذّر تحميل مقررات مستواك</p>
            <p className="mt-1 break-words text-[11.5px] leading-5 text-danger/80">{error}</p>
            <button type="button" onClick={reload} className="btn-secondary btn-sm mt-3">
              <Icon name="refresh" size={15} />
              إعادة المحاولة
            </button>
          </div>
        ) : !catalog?.level ? (
          <EmptyState
            icon="user"
            title="لم يُربط مستواك بعد"
            body="اطلب من ولي أمرك اختيار مستواك الدراسي من حسابه، ثم عُد إلى هنا لتجد دروسك."
          />
        ) : subjects.length === 0 ? (
          <EmptyState
            icon="book-open"
            title="لا دروس منشورة لمستواك بعد"
            body="نُجهّز دروس مستواك الأول. يمكنك مراجعة إنجازاتك في هذه الأثناء."
            action={
              <Link href="/student/achievements" className="btn-soft btn-sm">
                إنجازاتي
              </Link>
            }
          />
        ) : (
          <>
            {junior ? (
              <JuniorPills subjects={subjects} active={active} onPick={setActive} />
            ) : explorer ? (
              <ExplorerPills subjects={subjects} active={active} onPick={setActive} />
            ) : (
              <div
                role="group"
                aria-label="فلترة المواد"
                className="-mx-5 flex gap-2 overflow-x-auto px-5 pb-1 sm:-mx-6 sm:px-6"
              >
                <Pill active={!active} onClick={() => setActive(null)}>
                  كل المواد
                </Pill>
                {subjects.map((subject) => (
                  <Pill
                    key={subject.id}
                    active={active === subject.id}
                    onClick={() => setActive(active === subject.id ? null : subject.id)}
                  >
                    {subject.name}
                  </Pill>
                ))}
              </div>
            )}
            <div className={cn("mt-3", junior ? "space-y-4" : "space-y-3")}>
              {visible.map((subject) =>
                junior ? (
                  <JuniorSubjectCard key={subject.id} subject={subject} />
                ) : explorer ? (
                  <ExplorerSubjectCard key={subject.id} subject={subject} />
                ) : (
                  <SubjectBlock key={subject.id} subject={subject} />
                ),
              )}
            </div>
          </>
        )}
      </main>
    </Screen>
  );
}

function count(n: number, one: string, many: string) {
  return `${n} ${n === 1 ? one : many}`;
}

function Pill({
  active,
  onClick,
  children,
}: {
  active: boolean;
  onClick: () => void;
  children: React.ReactNode;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={active}
      className={cn(
        "inline-flex min-h-[44px] shrink-0 items-center rounded-full border px-4 text-[12.5px] font-bold transition focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand",
        active
          ? "border-brand bg-brand text-white"
          : "border-surface-high bg-white text-muted hover:border-brand/40 hover:text-brand",
      )}
    >
      {children}
    </button>
  );
}

function SubjectBlock({ subject }: { subject: CatalogSubject }) {
  const tone = dbTone(subject.tone);
  return (
    <article className="card p-3.5 sm:p-4">
      <header className="flex items-center gap-2.5">
        <span className={cn("icon-bubble h-10 w-10", toneStyles[tone].soft, toneStyles[tone].text)}>
          <Icon name={subject.icon || "book-open"} size={20} />
        </span>
        <div className="min-w-0 flex-1">
          <h2 className="truncate font-display text-[15px] font-semibold leading-tight">{subject.name}</h2>
          <p className="mt-0.5 text-[10.5px] font-bold text-outline">
            {count(subject.lessons.length, "درس", "دروس")}
          </p>
        </div>
      </header>
      <div className="mt-3 space-y-3.5">
        {subject.unitGroups.map((group) => (
          <section key={group.title} aria-label={group.title}>
            <div className="flex items-center justify-between gap-2">
              <span className="chip bg-surface-mid text-muted">{group.title}</span>
              {group.term ? <span className="text-[10.5px] font-bold text-outline">{group.term}</span> : null}
            </div>
            <div className="mt-2 space-y-2">
              {group.entries.map((entry, index) => (
                <div
                  key={entry.entry ?? index}
                  className={entry.entry ? "rounded-lg bg-surface-low px-2.5 py-2" : ""}
                >
                  {entry.entry ? (
                    <p className="flex flex-wrap items-center gap-x-1.5 text-[11px] font-bold leading-5 text-brand">
                      <Icon name="layers" size={12} />
                      مدخل {entry.entry}
                      {entry.summary ? (
                        <span className="font-medium text-outline">· {entry.summary}</span>
                      ) : null}
                    </p>
                  ) : null}
                  <ul className={entry.entry ? "mt-1 space-y-1" : "space-y-1"}>
                    {entry.lessons.map((lesson) => (
                      <LessonRow key={lesson.id} lesson={lesson} />
                    ))}
                  </ul>
                </div>
              ))}
            </div>
          </section>
        ))}
      </div>
    </article>
  );
}

export function LessonRow({ lesson }: { lesson: CatalogLesson }) {
  const pct = lessonProgress(lesson);
  return (
    <li>
      <Link
        href={lessonLink(lesson)}
        className="flex min-h-[44px] items-center gap-2.5 rounded-md px-1.5 py-1.5 transition hover:bg-white focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand"
      >
        <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-white text-brand">
          <Icon name="play" size={13} />
        </span>
        <span className="min-w-0 flex-1">
          <span className="block truncate text-[13px] font-bold leading-5">{lesson.title}</span>
          <span className="mt-0.5 flex items-center gap-2.5 text-[10.5px] text-outline">
            <span className="inline-flex items-center gap-1">
              <Icon name="clock" size={11} />
              {lesson.duration} دقيقة
            </span>
            {pct > 0 ? (
              <span className="inline-flex items-center gap-1 text-success">
                <Icon name="check-circle" size={11} />
                {pct}%
              </span>
            ) : null}
          </span>
        </span>
        <Icon name="chevron-left" size={16} className="shrink-0 text-line" />
      </Link>
      {pct > 0 ? <Progress value={pct} tone="success" height="h-1" className="mt-1" /> : null}
    </li>
  );
}

function CatalogSkeleton() {
  return (
    <div className="space-y-3" aria-hidden>
      <div className="flex gap-2">
        <Skeleton className="h-11 w-24 rounded-full" />
        <Skeleton className="h-11 w-32 rounded-full" />
      </div>
      <LoadingCard lines={3} />
      <LoadingCard lines={2} />
    </div>
  );
}

// ---------- Junior theme (البراعم): preschool + first three primary years ----------

export function JuniorHeader({ level }: { level: { name: string } | null }) {
  return (
    <header className="relative overflow-hidden rounded-b-[34px] bg-gradient-to-b from-[#F37B52] via-[#F2895F] to-[#F6A47D] px-5 pb-16 pt-6 text-white">
      <span aria-hidden className="pointer-events-none absolute -left-10 top-4 h-24 w-24 rounded-full bg-white/10" />
      <span aria-hidden className="pointer-events-none absolute -right-6 bottom-3 h-28 w-28 rounded-full bg-white/10" />
      <span aria-hidden className="absolute left-8 top-16 text-[10px] text-white/70">✦</span>
      <span aria-hidden className="absolute right-10 top-10 text-[11px] text-white/60">✦</span>
      <div className="relative flex items-center gap-3">
        <span className="relative flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-[#FFF0DF] text-[#C2703F] ring-2 ring-white/70">
          <Icon name="user" size={24} />
          <span className="absolute -bottom-1 -right-1 flex h-5 w-5 items-center justify-center rounded-full bg-[#F7B733] text-white">
            <Icon name="star" size={11} />
          </span>
        </span>
        <h1 className="flex-1 text-center font-display text-[22px] font-bold leading-7">دروسي</h1>
        <span aria-hidden className="h-12 w-12 shrink-0" />
      </div>
      <div className="relative mt-2 flex justify-center">
        <span className="inline-flex items-center gap-1.5 rounded-full bg-white px-3.5 py-1.5 text-[12px] font-bold text-[#B4532F] shadow-sm">
          <Icon name="book-open" size={14} className="text-[#1F7A4A]" />
          {level?.name ?? "مستواك"}
        </span>
      </div>
    </header>
  );
}

export function JuniorPills({
  subjects,
  active,
  onPick,
}: {
  subjects: CatalogSubject[];
  active: string | null;
  onPick: (id: string | null) => void;
}) {
  return (
    <div
      role="group"
      aria-label="فلترة المواد"
      className="-mx-4 flex gap-2 overflow-x-auto px-4 pb-1 pt-1"
    >
      {subjects.map((subject) => {
        const on = active === subject.id;
        const style = juniorSubjectStyle(subject.name, subject.icon);
        return (
          <button
            key={subject.id}
            type="button"
            aria-pressed={on}
            onClick={() => onPick(on ? null : subject.id)}
            className={cn(
              "flex min-h-[80px] w-[86px] shrink-0 flex-col items-center justify-center gap-1.5 rounded-[20px] border px-1.5 py-2 text-center transition focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#2F9E63]",
              on
                ? "border-[#2F9E63] bg-[#23814F] text-white shadow-md"
                : "border-[#F3E2CF] bg-white text-[#4A3728] shadow-sm",
            )}
          >
            <span
              className="flex h-9 w-9 items-center justify-center rounded-full"
              style={on ? { background: "rgba(255,255,255,0.18)", color: "#fff" } : { background: style.soft, color: style.accent }}
            >
              <Icon name={style.icon} size={17} />
            </span>
            <span className="text-[10.5px] font-bold leading-4">{subject.name}</span>
          </button>
        );
      })}
    </div>
  );
}

export function JuniorSubjectCard({ subject }: { subject: CatalogSubject }) {
  const style = juniorSubjectStyle(subject.name, subject.icon);
  let blocked = false;

  return (
    <section
      aria-label={subject.name}
      className="rounded-[26px] border border-[#F3E2CF] bg-[#FFFBF4] p-3 shadow-[0_16px_40px_-34px_rgba(160,86,46,0.6)]"
    >
      <header className="flex items-center gap-2 px-1">
        <span
          className="flex h-9 w-9 items-center justify-center rounded-xl"
          style={{ background: style.soft, color: style.accent }}
        >
          <Icon name={style.icon} size={18} />
        </span>
        <h2 className="font-display text-[15px] font-bold text-[#3A2A1F]">{subject.name}</h2>
        <span className="ms-auto text-[10.5px] font-bold text-[#7A6350]">
          {count(subject.lessons.length, "درس", "دروس")}
        </span>
      </header>

      <div className="mt-2.5 space-y-3">
        {subject.unitGroups.map((group, groupIndex) => (
          <section
            key={`${group.title}-${groupIndex}`}
            className="rounded-[22px] bg-gradient-to-b from-[#FFF2E0] to-[#FFF9F0] p-3"
          >
            <div className="flex items-center justify-center gap-2 text-[#B4532F]">
              <Icon name="book-open" size={16} />
              <h3 className="font-display text-[16px] font-bold">{group.title}</h3>
            </div>
            <div className="mt-2 space-y-2.5">
              {group.entries.map((entry, entryIndex) => (
                <div key={`${entry.entry ?? "main"}-${entryIndex}`} className="space-y-2.5">
                  {entry.entry ? (
                    <p className="mx-auto w-fit max-w-full rounded-full bg-[#E4F4EA] px-3 py-1 text-center text-[11px] font-bold text-[#23744A]">
                      مدخل {entry.entry}
                      {entry.summary ? `: ${entry.summary}` : ""}
                    </p>
                  ) : null}
                  {entry.lessons.map((lesson, lessonIndex) => {
                    const pct = lessonProgress(lesson);
                    const locked = blocked && pct === 0;
                    if (pct < 100) blocked = true;
                    return (
                      <JuniorLessonCard
                        key={lesson.id}
                        lesson={lesson}
                        number={lessonIndex + 1}
                        locked={locked}
                      />
                    );
                  })}
                </div>
              ))}
            </div>
          </section>
        ))}
      </div>
    </section>
  );
}

function JuniorLessonCard({
  lesson,
  number,
  locked,
}: {
  lesson: CatalogLesson;
  number: number;
  locked: boolean;
}) {
  const pct = lessonProgress(lesson);
  const sessions = juniorSessions(pct, lesson.stage === "completed");

  if (locked) {
    return (
      <div className="rounded-[22px] border border-[#E8E0D6] bg-[#F4F0EA] p-3.5 text-center">
        <p className="text-[11px] font-bold text-[#6B5E52]">الدرس {number}</p>
        <h4 className="mt-0.5 font-display text-[17px] font-bold text-[#6B5E52]">{lesson.title}</h4>
        <p className="mt-2 inline-flex items-center gap-1.5 rounded-full bg-white/70 px-3 py-1 text-[11px] font-bold text-[#6B5E52]">
          <Icon name="lock" size={13} />
          أكمل الدرس السابق لفتح هذا الدرس
        </p>
      </div>
    );
  }

  return (
    <div className="rounded-[22px] border border-[#E7F0DF] bg-gradient-to-b from-white to-[#F6FBF0] p-3.5 shadow-sm">
      <div className="flex items-center gap-2">
        <div className="min-w-0 flex-1">
          <p className="text-[11px] font-bold text-[#8A6A4F]">الدرس {number}</p>
          <h4 className="mt-0.5 font-display text-[18px] font-bold text-[#26372C]">{lesson.title}</h4>
        </div>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src="/generated/junior-mushaf.jpg"
          alt=""
          width={64}
          height={64}
          className="h-16 w-16 shrink-0 rounded-xl object-cover"
        />
      </div>
      <div className="mt-2.5 space-y-1.5">
        <JuniorSessionBar label="الحصة 1: استماع وفهم" value={sessions.listen} />
        <JuniorSessionBar label="الحصة 2: حفظ واستظهار" value={sessions.memorize} />
      </div>
      <Link
        href={lessonLink(lesson)}
        className="mt-3 flex min-h-[48px] items-center justify-center gap-1.5 rounded-full bg-[#23814F] text-[13.5px] font-bold text-white shadow-sm transition hover:bg-[#288a56] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#2F9E63]"
      >
        تابع التعلم
        <Icon name="chevron-left" size={16} />
      </Link>
    </div>
  );
}

function JuniorSessionBar({ label, value }: { label: string; value: number }) {
  return (
    <div className="flex items-center gap-2">
      <span className="w-[112px] shrink-0 text-[10.5px] font-bold text-[#5C4A3B]">{label}</span>
      <span className="h-2 flex-1 overflow-hidden rounded-full bg-[#EFE9DF]">
        <span className="block h-full rounded-full bg-[#23814F]" style={{ width: `${value}%` }} />
      </span>
      <span className="w-8 shrink-0 text-end text-[10.5px] font-bold text-[#1F7A4A]">{value}%</span>
    </div>
  );
}

// ---------- Explorer theme (نمط المستكشف): fourth, fifth and sixth primary years ----------

export function ExplorerHeader({
  level,
  subjects,
}: {
  level: { name: string } | null;
  subjects: CatalogSubject[];
}) {
  const total = subjects.reduce((sum, subject) => sum + subject.lessons.length, 0);
  const done = subjects.reduce(
    (sum, subject) => sum + subject.lessons.filter((lesson) => lessonProgress(lesson) === 100).length,
    0,
  );
  const pct = total ? Math.round((done / total) * 100) : 0;

  return (
    <header className="ex-gradient relative overflow-hidden rounded-b-[32px] px-5 pb-16 pt-5 text-white sm:px-8">
      <svg
        aria-hidden
        viewBox="0 0 340 180"
        preserveAspectRatio="none"
        className="pointer-events-none absolute inset-0 h-full w-full opacity-20"
      >
        <g fill="none" stroke="white" strokeWidth="1.4">
          <path d="M-10 128C46 104 78 148 128 122S206 70 266 98 316 122 350 104" />
          <path d="M-10 148C52 126 84 166 132 142S210 92 270 118 318 142 350 126" />
          <path d="M-10 168C58 148 92 184 138 162S214 114 274 138 320 162 350 148" />
        </g>
      </svg>
      <div className="relative flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="text-[10.5px] font-bold tracking-[0.16em] text-white/70">مغامرة المعرفة</p>
          <h1 className="mt-1 font-display text-[26px] font-bold leading-tight">دروسي</h1>
        </div>
        <span className="inline-flex max-w-[58%] items-center gap-1.5 rounded-full bg-white/15 px-3 py-1.5 text-[11px] font-bold ring-1 ring-white/25">
          <Icon name="compass" size={14} className="shrink-0" />
          <span className="truncate">{level?.name ?? "مستواك"}</span>
        </span>
      </div>
      <div className="relative mt-5 rounded-2xl bg-white/12 p-3 ring-1 ring-white/20">
        <div className="flex items-center justify-between text-[11.5px] font-bold">
          <span className="inline-flex items-center gap-1.5">
            <Icon name="map" size={13} />
            خط سير الرحلة
          </span>
          <span className="tabular-nums">
            {done} / {total}
          </span>
        </div>
        <div
          className="mt-2 h-2 overflow-hidden rounded-full bg-white/20"
          role="progressbar"
          aria-label="دروس مكتملة"
          aria-valuenow={pct}
          aria-valuemin={0}
          aria-valuemax={100}
        >
          <span className="block h-full rounded-full bg-[#F7C948]" style={{ width: `${pct}%` }} />
        </div>
      </div>
    </header>
  );
}

export function ExplorerPills({
  subjects,
  active,
  onPick,
}: {
  subjects: CatalogSubject[];
  active: string | null;
  onPick: (id: string | null) => void;
}) {
  return (
    <div
      role="group"
      aria-label="فلترة المواد"
      className="no-scrollbar -mx-4 flex gap-2 overflow-x-auto px-4 pb-1 pt-1"
    >
      {subjects.map((subject) => {
        const on = active === subject.id;
        const style = explorerSubjectStyle(subject.name, subject.icon);
        const done = subject.lessons.filter((lesson) => lessonProgress(lesson) === 100).length;
        return (
          <button
            key={subject.id}
            type="button"
            aria-pressed={on}
            onClick={() => onPick(on ? null : subject.id)}
            className={cn(
              "flex min-h-[44px] shrink-0 items-center gap-2 rounded-full border px-3 py-2 text-[12.5px] font-bold transition focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[color:var(--ex-brand)]",
              on
                ? "ex-gradient border-transparent text-white shadow-[var(--ex-shadow)]"
                : "border-[color:var(--ex-line)] bg-white text-[color:var(--ex-ink)] hover:border-[color:var(--ex-brand-2)]",
            )}
          >
            <span
              className="flex h-6 w-6 items-center justify-center rounded-full"
              style={
                on
                  ? { background: "rgba(255,255,255,0.2)", color: "#fff" }
                  : { background: style.soft, color: style.accent }
              }
            >
              <Icon name={style.icon} size={13} />
            </span>
            <span className="whitespace-nowrap">{subject.name}</span>
            <span
              className={cn(
                "rounded-full px-1.5 py-0.5 text-[10px] tabular-nums",
                on ? "bg-white/20 text-white" : "bg-[color:var(--ex-surface)] text-[color:var(--ex-muted)]",
              )}
            >
              {done}/{subject.lessons.length}
            </span>
          </button>
        );
      })}
    </div>
  );
}

export function ExplorerSubjectCard({ subject }: { subject: CatalogSubject }) {
  const style = explorerSubjectStyle(subject.name, subject.icon);
  const total = subject.lessons.length;
  const done = subject.lessons.filter((lesson) => lessonProgress(lesson) === 100).length;
  const pct = total ? Math.round((done / total) * 100) : 0;
  const complete = total > 0 && done === total;

  return (
    <article className="ex-card overflow-hidden">
      <header className="flex items-center gap-3 px-4 pt-4">
        <span
          className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl"
          style={{ background: style.soft, color: style.accent }}
        >
          <Icon name={style.icon} size={21} />
        </span>
        <div className="min-w-0 flex-1">
          <h2 className="truncate font-display text-[16px] font-bold leading-tight text-[color:var(--ex-ink)]">
            {subject.name}
          </h2>
          <p className="mt-0.5 text-[11px] font-bold tabular-nums text-[color:var(--ex-muted)]">
            {done} من {total} درسًا مكتملًا
          </p>
        </div>
        <span
          className="rounded-full px-2 py-1 text-[10.5px] font-bold tabular-nums"
          style={{
            background: complete ? "var(--ex-green-soft)" : style.soft,
            color: complete ? "var(--ex-green)" : style.accent,
          }}
        >
          {pct}%
        </span>
      </header>
      <div className="mt-3 px-4">
        <div className="h-1.5 overflow-hidden rounded-full bg-[color:var(--ex-line)]">
          <span
            className="block h-full rounded-full"
            style={{ width: `${pct}%`, background: complete ? "var(--ex-green)" : style.accent }}
          />
        </div>
      </div>
      <div className="mt-3 space-y-4 px-4 pb-4">
        {subject.unitGroups.map((group) => {
          const groupLessons = group.entries.flatMap((entry) => entry.lessons);
          const groupDone = groupLessons.filter((lesson) => lessonProgress(lesson) === 100).length;
          return (
            <section
              key={group.title}
              aria-label={group.title}
              className="rounded-2xl bg-[color:var(--ex-surface)] p-3"
            >
              <div className="flex items-center justify-between gap-2">
                <h3 className="inline-flex min-w-0 items-center gap-1.5 text-[12.5px] font-bold text-[color:var(--ex-brand)]">
                  <Icon name="map" size={14} className="shrink-0" />
                  <span className="truncate">{group.title}</span>
                </h3>
                <span className="shrink-0 text-[10.5px] font-bold tabular-nums text-[color:var(--ex-muted)]">
                  {group.term ?? `${groupDone}/${groupLessons.length}`}
                </span>
              </div>
              {group.entries.map((entry, index) => (
                <div key={entry.entry ?? index} className="mt-2.5">
                  {entry.entry ? (
                    <p className="inline-flex flex-wrap items-center gap-1.5 rounded-full bg-white px-2.5 py-1 text-[10.5px] font-bold text-[color:var(--ex-muted)] ring-1 ring-[color:var(--ex-line)]">
                      <Icon name="layers" size={11} />
                      مدخل {entry.entry}
                      {entry.summary ? <span className="text-[color:var(--ex-outline)]">· {entry.summary}</span> : null}
                    </p>
                  ) : null}
                  <ol className="mt-2.5 space-y-2.5">
                    {entry.lessons.map((lesson) => (
                      <ExplorerLessonNode
                        key={lesson.id}
                        lesson={lesson}
                        number={subject.lessons.indexOf(lesson) + 1}
                        pct={lessonProgress(lesson)}
                        state={
                          lessonProgress(lesson) === 100
                            ? "done"
                            : subject.lessons
                                .slice(0, subject.lessons.indexOf(lesson))
                                .every((previous) => lessonProgress(previous) === 100)
                              ? "current"
                              : "locked"
                        }
                      />
                    ))}
                  </ol>
                </div>
              ))}
            </section>
          );
        })}
      </div>
    </article>
  );
}

function ExplorerLessonNode({
  lesson,
  number,
  pct,
  state,
}: {
  lesson: CatalogLesson;
  number: number;
  pct: number;
  state: "done" | "current" | "locked";
}) {
  const node =
    state === "done"
      ? "border-2 border-[color:var(--ex-green)] bg-white text-[color:var(--ex-green)]"
      : state === "current"
        ? "ex-gradient text-white ring-4 ring-[color:var(--ex-brand-soft)]"
        : "border border-[color:var(--ex-line)] bg-white text-[color:var(--ex-outline)]";

  return (
    <li className="relative flex items-start gap-2.5">
      <span
        aria-hidden
        className="absolute right-[15px] top-11 h-[calc(100%-22px)] w-[2px] rounded-full bg-[color:var(--ex-line)]"
      />
      <span
        className={cn(
          "relative z-10 mt-1 flex h-8 w-8 shrink-0 items-center justify-center rounded-full",
          node,
        )}
      >
        <Icon name={state === "done" ? "check" : state === "current" ? "play" : "lock"} size={14} />
      </span>
      <Link
        href={lessonLink(lesson)}
        aria-label={`${lesson.title} — ${state === "done" ? "مكتمل" : state === "current" ? "المهمة الحالية" : "مغلق"}`}
        className={cn(
          "min-w-0 flex-1 rounded-2xl border p-2.5 transition focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[color:var(--ex-brand)]",
          state === "current"
            ? "border-[color:var(--ex-brand-2)] bg-white shadow-[var(--ex-shadow)]"
            : "border-[color:var(--ex-line)] bg-white hover:border-[color:var(--ex-brand-2)]",
          state === "locked" && "bg-[color:var(--ex-surface)]",
        )}
      >
        <div className="flex items-center gap-2">
          <div className="min-w-0 flex-1">
            <p className="text-[10px] font-bold tabular-nums text-[color:var(--ex-outline)]">الدرس {number}</p>
            <h4
              className={cn(
                "mt-0.5 truncate font-display text-[14px] font-bold",
                state === "locked" ? "text-[color:var(--ex-muted)]" : "text-[color:var(--ex-ink)]",
              )}
            >
              {lesson.title}
            </h4>
          </div>
          {state === "done" ? (
            <span className="shrink-0 rounded-full bg-[color:var(--ex-green-soft)] px-2 py-0.5 text-[10px] font-bold text-[color:var(--ex-green)]">
              مكتمل
            </span>
          ) : state === "current" ? (
            <span className="shrink-0 rounded-full bg-[color:var(--ex-gold-soft)] px-2 py-0.5 text-[10px] font-bold text-[color:var(--ex-gold-ink)]">
              المهمة الحالية
            </span>
          ) : null}
        </div>
        {state === "locked" ? (
          <p className="mt-1 inline-flex items-center gap-1 text-[10.5px] font-bold text-[color:var(--ex-outline)]">
            <Icon name="lock" size={11} />
            يُفتح بعد إكمال الدرس السابق
          </p>
        ) : (
          <>
            <div className="mt-2 flex items-center gap-2">
              <span className="h-1.5 flex-1 overflow-hidden rounded-full bg-[color:var(--ex-line)]">
                <span
                  className="block h-full rounded-full"
                  style={{
                    width: `${pct}%`,
                    background: state === "done" ? "var(--ex-green)" : "var(--ex-brand-2)",
                  }}
                />
              </span>
              <span className="shrink-0 text-[10px] font-bold tabular-nums text-[color:var(--ex-muted)]">
                {pct}%
              </span>
            </div>
            <div className="mt-2 flex items-center justify-between">
              <span className="inline-flex items-center gap-1 text-[10.5px] text-[color:var(--ex-outline)]">
                <Icon name="clock" size={11} />
                {lesson.duration} دقيقة
              </span>
              <span
                className={cn(
                  "inline-flex items-center gap-1 text-[11.5px] font-bold",
                  state === "current" ? "text-[color:var(--ex-brand-2)]" : "text-[color:var(--ex-brand)]",
                )}
              >
                {state === "done" ? "راجع الدرس" : "تابع التعلم"}
                <Icon name="chevron-left" size={14} />
              </span>
            </div>
          </>
        )}
      </Link>
    </li>
  );
}
