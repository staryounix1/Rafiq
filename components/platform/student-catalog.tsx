"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { Icon } from "@/components/icon";
import { TopBar } from "@/components/top-bar";
import { EmptyState, LoadingCard, Progress, Screen, Skeleton, cn, toneStyles } from "@/components/ui";
import { supabase } from "@/lib/supabase";
import type { Tone } from "@/lib/data";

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

  return (
    <Screen>
      <TopBar title="دروسي" sub={sub} />
      <main className="flex-1 px-5 pb-8 pt-4 sm:px-6">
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
            <div className="mt-3 space-y-3">
              {visible.map((subject) => (
                <SubjectBlock key={subject.id} subject={subject} />
              ))}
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
