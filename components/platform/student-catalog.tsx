"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { Icon } from "@/components/icon";
import { TopBar } from "@/components/top-bar";
import { ExplorerNav } from "@/components/explorer-nav";
import {
  ChestArt,
  ExplorerSubjectArt,
  KasbahScene,
  QuillBookArt,
  StarsRow,
  explorerSubjectTint,
} from "@/components/platform/explorer-art";
import { EmptyState, LoadingCard, Progress, Screen, Skeleton, cn, toneStyles } from "@/components/ui";
import { supabase } from "@/lib/supabase";
import type { Tone } from "@/lib/data";
import {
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

// One catalog per app session: the home screen, «دروسي», the profile and the
// lesson view read the same answer, so moving between them never re-runs the
// RPC and never paints one level's layout while the request is out.
let cachedCatalog: Catalog | null = null;
let inflight: Promise<Catalog> | null = null;

// One call, server-scoped: rafiq.student_catalog() reads the learner's level
// from the signed-in account, so the client cannot ask for another level.
function fetchCatalog(): Promise<Catalog> {
  if (!inflight) {
    inflight = (async () => {
      const { data, error: err } = await supabase.rpc("student_catalog");
      if (err) throw new Error(err.message);
      const raw = (data as RawCatalog | null) ?? { level: null, subjects: [] };
      const ids = (raw.subjects ?? []).flatMap((s) => (s.units ?? []).map((u) => u.id));
      const meta = await loadUnitMeta(ids);
      cachedCatalog = normalizeCatalog(raw, meta);
      return cachedCatalog;
    })();
    inflight = inflight.finally(() => {
      inflight = null;
    });
  }
  return inflight;
}

export function useStudentCatalog() {
  const [catalog, setCatalog] = useState<Catalog | null>(cachedCatalog);
  const [loading, setLoading] = useState(!cachedCatalog);
  const [error, setError] = useState<string | null>(null);
  const [nonce, setNonce] = useState(0);

  const reload = useCallback(() => {
    cachedCatalog = null;
    setNonce((n) => n + 1);
  }, []);

  useEffect(() => {
    if (cachedCatalog) {
      setCatalog(cachedCatalog);
      setLoading(false);
      setError(null);
      return;
    }
    let alive = true;
    setLoading(true);
    setError(null);
    fetchCatalog().then(
      (next) => {
        if (!alive) return;
        setCatalog(next);
        setLoading(false);
      },
      (err: unknown) => {
        if (!alive) return;
        setError(err instanceof Error ? err.message : String(err));
        setCatalog(null);
        setLoading(false);
      },
    );
    return () => {
      alive = false;
    };
  }, [nonce]);

  return { catalog, loading, error, reload };
}

// Until the catalog answers, the level (and so the theme) is unknown. Screens
// must show a neutral skeleton then, never the standard layout: otherwise the
// old design paints first and is replaced a moment later.
export function useStudentTheme() {
  const { catalog, loading, error, reload } = useStudentCatalog();
  return {
    catalog,
    loading,
    error,
    reload,
    settled: catalog !== null || error !== null,
    theme: studentTheme(catalog?.level),
  };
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
  // While the level is still unknown, paint a neutral header: the standard
  // TopBar is what used to flash for a moment before the theme settled.
  const unknown = loading && !catalog;
  const stacked = !unknown && (junior || explorer);

  return (
    <Screen className={junior ? "bg-[#FFF7EE]" : explorer ? "theme-explorer" : undefined}>
      {unknown ? (
        <div className="bg-surface-high/60 px-5 pb-20 pt-6" aria-hidden>
          <Skeleton className="h-8 w-28 rounded-full" />
          <Skeleton className="mt-6 h-5 w-40" />
        </div>
      ) : junior ? (
        <JuniorHeader level={catalog?.level ?? null} />
      ) : explorer ? (
        <ExplorerHeader level={catalog?.level ?? null} subjects={subjects} />
      ) : (
        <TopBar title="دروسي" sub={sub} />
      )}
      <main
        className={cn(
          "flex-1 sm:px-6",
          stacked
            ? "relative z-10 -mt-12 px-4 pb-28"
            : unknown
              ? "px-4 pb-8 pt-4"
              : "px-5 pb-8 pt-4",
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
      {explorer ? <ExplorerNav /> : null}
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
    <header className="relative overflow-hidden px-4 pb-14 pt-5 text-white sm:px-6">
      <KasbahScene className="pointer-events-none absolute inset-0 h-full w-full opacity-60" />
      <div
        aria-hidden
        className="pointer-events-none absolute inset-0"
        style={{
          backgroundImage:
            "linear-gradient(180deg, rgba(5,32,42,0.5) 0%, rgba(5,36,45,0.55) 55%, rgba(6,39,48,0.98) 100%)",
        }}
      />
      <div className="relative flex items-center justify-between gap-3">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src="/generated/junior-boy.jpg"
          alt=""
          width={52}
          height={52}
          className="h-[52px] w-[52px] shrink-0 rounded-full object-cover ring-2 ring-[color:var(--ex-gold-bright)]"
        />
        <h1 className="flex min-w-0 items-center justify-center gap-2 font-display text-[22px] font-extrabold leading-tight">
          مغامرة الدروس
          <QuillBookArt className="h-8 w-8 shrink-0" />
        </h1>
        <Link
          href="/student/profile"
          aria-label="ملفي وإعداداتي"
          className="ex-chip flex h-10 w-10 shrink-0 items-center justify-center rounded-full text-white"
        >
          <Icon name="settings" size={18} />
        </Link>
      </div>
      <div className="relative mt-2.5 flex justify-center">
        <span className="ex-gold inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-[11px] font-extrabold">
          <Icon name="cap" size={13} />
          {level?.name ?? "مستواك"}
        </span>
      </div>
      <div className="relative mt-3 rounded-2xl border border-white/10 bg-[rgba(6,39,48,0.62)] p-3 backdrop-blur">
        <div className="flex items-center justify-between text-[11.5px] font-bold">
          <span className="inline-flex items-center gap-1.5">
            <Icon name="map" size={13} className="text-[color:var(--ex-gold-bright)]" />
            خط سير الرحلة
          </span>
          <span className="tabular-nums text-[color:var(--ex-gold-bright)]" dir="ltr">
            {done} / {total}
          </span>
        </div>
        <div
          className="mt-2 h-2 overflow-hidden rounded-full bg-white/15"
          role="progressbar"
          aria-label="دروس مكتملة"
          aria-valuenow={pct}
          aria-valuemin={0}
          aria-valuemax={100}
        >
          <span className="ex-gold block h-full rounded-full" style={{ width: `${pct}%` }} />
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
        const done = subject.lessons.filter((lesson) => lessonProgress(lesson) === 100).length;
        const tint = explorerSubjectTint(subject.name);
        return (
          <button
            key={subject.id}
            type="button"
            aria-pressed={on}
            onClick={() => onPick(on ? null : subject.id)}
            className={cn(
              "flex min-h-[46px] shrink-0 items-center gap-2 rounded-full border px-2 py-1.5 pl-3 text-[12px] font-bold transition focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[color:var(--ex-gold-bright)]",
              on
                ? "ex-gold border-transparent"
                : "border-[color:var(--ex-line)] bg-white/[0.06] text-white hover:border-[color:var(--ex-line-strong)] hover:bg-white/10",
            )}
          >
            <span
              className="relative flex h-8 w-8 shrink-0 items-center justify-center overflow-hidden rounded-full"
              style={{ backgroundColor: on ? "rgba(58,37,0,0.12)" : tint }}
            >
              <ExplorerSubjectArt name={subject.name} className="h-full w-full" />
            </span>
            <span className="whitespace-nowrap">{subject.name}</span>
            <span
              className={cn(
                "rounded-full px-1.5 py-0.5 text-[10px] tabular-nums",
                on ? "bg-[rgba(58,37,0,0.16)] text-[color:var(--ex-gold-ink)]" : "bg-white/10 text-[color:var(--ex-muted)]",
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
  const total = subject.lessons.length;
  const done = subject.lessons.filter((lesson) => lessonProgress(lesson) === 100).length;
  const pct = total ? Math.round((done / total) * 100) : 0;
  const complete = total > 0 && done === total;
  const tint = explorerSubjectTint(subject.name);

  return (
    <article className="space-y-3">
      <header className="flex items-center gap-3 rounded-[22px] border border-[color:var(--ex-line)] bg-white/[0.05] p-2.5">
        <span
          className="relative flex h-11 w-11 shrink-0 items-center justify-center overflow-hidden rounded-2xl"
          style={{ backgroundColor: tint }}
        >
          <ExplorerSubjectArt name={subject.name} className="h-full w-full" />
        </span>
        <div className="min-w-0 flex-1">
          <h2 className="truncate font-display text-[15.5px] font-extrabold leading-tight text-white">
            {subject.name}
          </h2>
          <p className="mt-0.5 text-[10.5px] font-bold tabular-nums text-[color:var(--ex-muted)]">
            {done} من {total} درسًا مكتملًا
          </p>
        </div>
        <span
          className={cn(
            "rounded-full px-2 py-1 text-[10.5px] font-extrabold tabular-nums",
            complete
              ? "bg-[color:var(--ex-green-soft)] text-[color:var(--ex-green)] ring-1 ring-[color:var(--ex-green)]"
              : "ex-gold",
          )}
        >
          {pct}%
        </span>
      </header>

      {subject.unitGroups.map((group, groupIndex) => {
        const groupLessons = group.entries.flatMap((entry) => entry.lessons);
        const groupDone = groupLessons.filter((lesson) => lessonProgress(lesson) === 100).length;
        const groupPct = groupLessons.length
          ? Math.round((groupDone / groupLessons.length) * 100)
          : 0;
        const groupDoneAll = groupLessons.length > 0 && groupDone === groupLessons.length;
        const lastLesson = groupLessons[groupLessons.length - 1];

        return (
          <section key={group.title} aria-label={group.title} className="space-y-3">
            <div className="relative overflow-hidden rounded-[22px] border border-[color:var(--ex-line)] bg-[linear-gradient(110deg,rgba(12,64,76,0.92),rgba(6,39,48,0.92))]">
              <ExplorerSubjectArt
                name={subject.name}
                className="pointer-events-none absolute left-0 top-0 h-full w-[42%] opacity-70 saturate-[0.9]"
              />
              <div
                aria-hidden
                className="pointer-events-none absolute inset-0"
                style={{
                  backgroundImage:
                    "linear-gradient(90deg, rgba(6,39,48,0) 0%, rgba(6,39,48,0.55) 26%, rgba(6,39,48,0.95) 52%, rgba(6,39,48,0.98) 100%)",
                }}
              />
              <div className="relative flex items-center gap-3 p-3">
                <div className="min-w-0 flex-1">
                  <p className="text-[9.5px] font-extrabold uppercase tracking-[0.12em] text-[color:var(--ex-gold-bright)]">
                    {/^الوحدة/.test(group.title) ? "مسار الوحدة" : `الوحدة ${groupIndex + 1}`}
                  </p>
                  <h3 className="mt-0.5 line-clamp-2 font-display text-[14.5px] font-extrabold leading-snug text-white">
                    {group.title}
                  </h3>
                  <div className="mt-2 flex items-center gap-2">
                    <span className="h-1.5 flex-1 overflow-hidden rounded-full bg-white/15">
                      <span className="ex-gold block h-full rounded-full" style={{ width: `${groupPct}%` }} />
                    </span>
                    <span className="shrink-0 text-[10.5px] font-extrabold tabular-nums text-white">
                      {groupPct}%
                    </span>
                  </div>
                  {group.term && !groupLessons.length ? (
                    <p className="mt-1 text-[10px] text-[color:var(--ex-muted)]">{group.term}</p>
                  ) : null}
                </div>
                <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-white/10 text-white ring-1 ring-white/15">
                  <Icon name="chevron-left" size={15} />
                </span>
              </div>
            </div>

            {group.entries.map((entry, index) => (
              <div key={entry.entry ?? index}>
                {entry.entry ? (
                  <p className="mb-2 inline-flex flex-wrap items-center gap-1.5 rounded-full border border-white/10 bg-white/[0.06] px-2.5 py-1 text-[10px] font-bold text-[color:var(--ex-muted)]">
                    <Icon name="layers" size={11} className="text-[color:var(--ex-gold-bright)]" />
                    مدخل {entry.entry}
                    {entry.summary ? <span className="text-[color:var(--ex-outline)]">· {entry.summary}</span> : null}
                  </p>
                ) : null}
                <ol className="relative mt-1 space-y-3">
                  {entry.lessons.length > 1 ? (
                    <span
                      aria-hidden
                      className="absolute bottom-10 right-[27px] top-8 w-0 border-r-2 border-dashed border-[color:var(--ex-line-strong)]"
                    />
                  ) : null}
                  {entry.lessons.map((lesson) => {
                    const indexInSubject = subject.lessons.findIndex((item) => item.id === lesson.id);
                    const position = indexInSubject < 0 ? 1 : indexInSubject;
                    const pct = lessonProgress(lesson);
                    const state =
                      pct === 100
                        ? "done"
                        : pct > 0 ||
                            subject.lessons
                              .slice(0, position)
                              .every((previous) => lessonProgress(previous) === 100)
                          ? "current"
                          : "locked";
                    return (
                      <ExplorerLessonNode
                        key={lesson.id}
                        lesson={lesson}
                        subjectName={subject.name}
                        number={position + 1}
                        pct={pct}
                        state={state}
                      />
                    );
                  })}
                </ol>
              </div>
            ))}

            {groupLessons.length > 1 && lastLesson ? (
              <Link
                href={lessonLink(lastLesson)}
                className="group flex items-center gap-3 rounded-[22px] border border-[rgba(168,85,247,0.45)] bg-[linear-gradient(110deg,rgba(72,32,110,0.75),rgba(38,18,58,0.85))] p-3 transition hover:border-[rgba(168,85,247,0.8)]"
              >
                <ChestArt className="h-12 w-12 shrink-0" />
                <div className="min-w-0 flex-1">
                  <p className="text-[9.5px] font-extrabold uppercase tracking-[0.12em] text-[#d8b4fe]">
                    الدرس {groupLessons.length}
                  </p>
                  <p className="line-clamp-1 font-display text-[13.5px] font-extrabold text-white">
                    تحدّي نهاية الوحدة
                  </p>
                  <p className="text-[10px] font-bold text-[#d8b4fe]/85">
                    {groupDoneAll ? "أكملت الوحدة — راجع المعركة الكبرى" : "يفتح بعد إكمال دروس الوحدة"}
                  </p>
                </div>
                <span className="rounded-full bg-[#a855f7]/25 px-2.5 py-1 text-[10px] font-extrabold text-[#f3e8ff] ring-1 ring-[#a855f7]/50">
                  معركة كبرى
                </span>
              </Link>
            ) : null}
          </section>
        );
      })}
    </article>
  );
}

function ExplorerLessonNode({
  lesson,
  subjectName,
  number,
  pct,
  state,
}: {
  lesson: CatalogLesson;
  subjectName: string;
  number: number;
  pct: number;
  state: "done" | "current" | "locked";
}) {
  const node =
    state === "done"
      ? "ex-gold"
      : state === "current"
        ? "bg-[rgba(6,39,48,0.92)] ex-node-active"
        : "bg-white/[0.07] text-white/70 ring-1 ring-white/15";

  return (
    <li className="relative flex items-start gap-3">
      <span
        aria-hidden
        className={cn(
          "relative z-10 mt-1 flex h-14 w-14 shrink-0 items-center justify-center rounded-full",
          node,
        )}
      >
        {state === "done" ? (
          <span className="flex flex-col items-center">
            <Icon name="check" size={20} className="text-[color:var(--ex-gold-ink)]" />
            <StarsRow className="mt-0.5 h-2.5 w-9" />
          </span>
        ) : state === "current" ? (
          <span className="relative flex h-[50px] w-[50px] items-center justify-center overflow-hidden rounded-full ring-2 ring-[color:var(--ex-gold-bright)]">
            <ExplorerSubjectArt name={subjectName} className="h-full w-full" />
          </span>
        ) : (
          <Icon name="lock" size={19} />
        )}
      </span>

      <Link
        href={lessonLink(lesson)}
        aria-label={`${lesson.title} — ${state === "done" ? "مكتمل" : state === "current" ? "المهمة الحالية" : "مغلق"}`}
        className={cn(
          "ex-card min-w-0 flex-1 p-3 transition focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[color:var(--ex-gold-bright)]",
          state === "current" && "border-[rgba(255,215,94,0.5)]",
          state === "locked" && "opacity-80",
          state !== "locked" && "hover:border-[color:var(--ex-line-strong)]",
        )}
      >
        <div className="flex items-center justify-between gap-2">
          <span className="rounded-full bg-white/10 px-2 py-0.5 text-[9.5px] font-extrabold tabular-nums text-white/85">
            الدرس {number}
          </span>
          {state === "done" ? (
            <span className="rounded-full bg-[color:var(--ex-green-soft)] px-2 py-0.5 text-[9.5px] font-extrabold text-[color:var(--ex-green)] ring-1 ring-[color:var(--ex-green)]/50">
              مكتمل {pct}%
            </span>
          ) : state === "current" ? (
            <span className="ex-gold rounded-full px-2 py-0.5 text-[9.5px] font-extrabold">المهمة الحالية</span>
          ) : (
            <span className="rounded-full bg-white/10 px-2 py-0.5 text-[9.5px] font-extrabold text-white/70">مغلق</span>
          )}
        </div>

        <h4
          className={cn(
            "mt-1.5 line-clamp-2 font-display text-[13.5px] font-extrabold leading-snug",
            state === "locked" ? "text-[color:var(--ex-muted)]" : "text-white",
          )}
        >
          {lesson.title}
        </h4>

        {state === "locked" ? (
          <p className="mt-1.5 inline-flex items-center gap-1 text-[10px] font-bold text-[color:var(--ex-outline)]">
            <Icon name="lock" size={10} />
            يُفتح بعد إكمال الدرس السابق
          </p>
        ) : (
          <>
            <div className="mt-2 flex items-center gap-2">
              <span className="h-1.5 flex-1 overflow-hidden rounded-full bg-white/12">
                <span
                  className={cn("block h-full rounded-full", state === "done" ? "bg-[color:var(--ex-green)]" : "ex-gold")}
                  style={{ width: `${pct}%` }}
                />
              </span>
              <span className="shrink-0 text-[10px] font-bold tabular-nums text-[color:var(--ex-muted)]">
                {pct}%
              </span>
            </div>
            <div className="mt-2 flex items-center justify-between gap-2">
              <span className="inline-flex items-center gap-1 text-[10px] font-bold text-[color:var(--ex-outline)]">
                <Icon name="clock" size={11} />
                {lesson.duration} دقيقة
              </span>
              {state === "current" ? (
                <span className="ex-gold inline-flex min-h-[36px] items-center gap-1 rounded-full px-3 text-[11px] font-extrabold">
                  المهمة
                  <span aria-hidden>⚔️</span>
                </span>
              ) : (
                <span className="inline-flex items-center gap-1 text-[11px] font-bold text-[color:var(--ex-brand-2)]">
                  راجع الدرس
                  <Icon name="chevron-left" size={13} />
                </span>
              )}
            </div>
          </>
        )}
      </Link>
    </li>
  );
}
