"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { supabase } from "@/lib/supabase";
import { Badge, Progress, toneStyles } from "@/components/ui";
import type { Tone } from "@/lib/data";
import { Icon } from "@/components/icon";

type CatalogLesson = {
  id: string;
  slug: string;
  title: string;
  summary: string | null;
  duration: number | null;
  objectives: unknown;
  version: number | null;
  score: number | null;
  max_score: number | null;
  stage: string | null;
};

type CatalogUnit = { id: string; title: string; term: string | null; lessons: CatalogLesson[] };
type CatalogSubject = { id: string; name: string; icon: string | null; tone: string | null; units: CatalogUnit[] };

export type Catalog = {
  level: { id: string; name: string; stage: string } | null;
  subjects: CatalogSubject[];
};

// One call, server-scoped: rafiq.student_catalog() reads the learner's level
// from the signed-in account, so the client cannot ask for another level.
export function useStudentCatalog() {
  const [catalog, setCatalog] = useState<Catalog | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let alive = true;
    void (async () => {
      const { data, error: err } = await supabase.rpc("student_catalog");
      if (!alive) return;
      if (err) setError(err.message);
      else setCatalog((data as Catalog) ?? { level: null, subjects: [] });
      setLoading(false);
    })();
    return () => {
      alive = false;
    };
  }, []);

  return { catalog, loading, error };
}

function dbTone(tone?: string | null): Tone {
  if (tone === "mint") return "success";
  if (tone === "coral") return "coral";
  if (tone === "amber") return "amber";
  return "brand";
}

function lessonProgress(lesson: CatalogLesson) {
  if (lesson.score == null || !lesson.max_score) return 0;
  return Math.round((lesson.score / lesson.max_score) * 100);
}

export function StudentCatalog() {
  const { catalog, loading, error } = useStudentCatalog();

  if (loading) {
    return (
      <div className="rounded-lg border border-surface-high bg-white p-4 text-[13px] text-outline">
        جارٍ تحميل مقررات مستواك…
      </div>
    );
  }

  if (error) {
    return (
      <div className="rounded-lg border border-danger/30 bg-danger/5 p-4 text-[13px] text-danger">
        تعذّر تحميل المقررات: {error}
      </div>
    );
  }

  if (!catalog?.level) {
    return (
      <div className="rounded-lg border border-surface-high bg-white p-4 text-[13px] text-outline">
        لم يُحدَّد مستواك بعد. اطلب من ولي أمرك ضبط المستوى في حسابك لتظهر مقرراتك.
      </div>
    );
  }

  const totalLessons = catalog.subjects.reduce(
    (n, s) => n + s.units.reduce((m, u) => m + u.lessons.length, 0),
    0,
  );

  return (
    <section className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 className="text-lg font-black text-ink">مقررات مستواك</h2>
          <p className="text-[12px] text-outline">
            {catalog.level.name} · {totalLessons} درسًا منشورًا في {catalog.subjects.length} مادة
          </p>
        </div>
        <Badge tone="brand">{catalog.level.stage}</Badge>
      </div>

      {catalog.subjects.length === 0 ? (
        <div className="rounded-lg border border-surface-high bg-white p-4 text-[13px] text-outline">
          لم تُنشر بعد دروس لمستواك. عد قريبًا.
        </div>
      ) : (
        <div className="grid gap-3 sm:grid-cols-2">
          {catalog.subjects.map((subject) => {
            const tone = toneStyles[dbTone(subject.tone)];
            return (
              <article key={subject.id} className="rounded-lg border border-surface-high bg-white p-4">
                <header className="mb-2 flex items-center gap-2">
                  <span className={`grid h-8 w-8 place-items-center rounded-md ${tone.soft} ${tone.text}`}>
                    <Icon name={subject.icon ?? "book"} className="h-4 w-4" />
                  </span>
                  <h3 className="text-sm font-bold text-ink">{subject.name}</h3>
                </header>
                <ul className="space-y-2">
                  {subject.units.map((unit) => (
                    <li key={unit.id}>
                      <div className="flex items-center justify-between text-[12px] text-outline">
                        <span>{unit.title}</span>
                        {unit.term ? <span>{unit.term}</span> : null}
                      </div>
                      <ul className="mt-1 space-y-1">
                        {unit.lessons.map((lesson) => {
                          const pct = lessonProgress(lesson);
                          return (
                            <li key={lesson.id}>
                              <Link
                                href={`/student/lessons/${lesson.slug}`}
                                className="flex min-h-[44px] items-center justify-between gap-2 rounded-md px-2 hover:bg-brand-soft"
                              >
                                <span className="text-[13px] font-bold text-ink">{lesson.title}</span>
                                <span className="flex items-center gap-2 text-[11px] text-outline">
                                  {lesson.stage === "completed" ? <Badge tone="success">مكتمل</Badge> : null}
                                  <span className="tabular-nums">{pct}%</span>
                                </span>
                              </Link>
                              {pct > 0 ? <Progress value={pct} className="mt-1" /> : null}
                            </li>
                          );
                        })}
                      </ul>
                    </li>
                  ))}
                </ul>
              </article>
            );
          })}
        </div>
      )}
    </section>
  );
}
