"use client";

import Link from "next/link";
import { Icon } from "@/components/icon";
import type { ChildActivity, ChildNextLesson, ChildSubject } from "./parent-data";

function percent(subject: ChildSubject) {
  if (!subject.lessons_total) return 0;
  return Math.round((Number(subject.lessons_completed) / Number(subject.lessons_total)) * 100);
}

export function ParentSubjectCard({
  subjects,
  activity,
  nextLesson,
  state,
}: {
  subjects: ChildSubject[];
  activity: ChildActivity[];
  nextLesson: ChildNextLesson | null;
  state: "loading" | "ready" | "empty" | "error";
}) {
  const latestBySubject = new Map<string, string>();
  for (const row of activity) {
    if (row.subject_name && !latestBySubject.has(row.subject_name)) {
      latestBySubject.set(row.subject_name, row.lesson_title);
    }
  }

  return (
    <section aria-labelledby="parent-subjects-heading">
      <div className="mb-2.5 flex items-center justify-between">
        <h2 id="parent-subjects-heading" className="font-display text-[15px] font-bold text-warm-ink">
          تقدّم المواد
        </h2>
        <Link href="/parent/progress" className="warm-link">
          <Icon name="arrow-left" size={13} />
          التفاصيل
        </Link>
      </div>

      {state === "loading" ? (
        <div className="warm-card space-y-2.5 p-3.5">
          <div className="h-3 w-2/3 animate-pulse rounded-full bg-black/10" />
          <div className="h-2 w-full animate-pulse rounded-full bg-black/10" />
        </div>
      ) : null}

      {state === "error" ? (
        <div className="warm-card px-3.5 py-4 text-[12px] leading-6 text-warm-muted">
          تعذّر تحميل تقدّم المواد الآن.
        </div>
      ) : null}

      {state !== "loading" && state !== "error" && !subjects.length ? (
        <div className="warm-card px-3.5 py-4 text-[12px] leading-6 text-warm-muted">
          لم يبدأ هذا الطفل أي مادة بعد. افتح له درساً ليظهر تقدّمه هنا.
        </div>
      ) : null}

      <ul className="space-y-2">
        {subjects.map((subject) => {
          const pct = Math.max(0, Math.min(100, percent(subject)));
          const lessonTitle =
            latestBySubject.get(subject.subject_name) ??
            (nextLesson?.subject_name === subject.subject_name ? nextLesson.lesson_title : null);
          return (
            <li key={subject.subject_id} className="warm-card px-3.5 py-3">
              <div className="flex items-center gap-2.5">
                <span className="grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-warm-mint-soft text-warm-forest">
                  <Icon name={subject.icon || "book-open"} size={17} />
                </span>
                <div className="min-w-0 flex-1">
                  <p className="truncate text-[12.5px] font-bold leading-5 text-warm-ink">
                    {subject.subject_name}
                    {lessonTitle ? <span className="text-warm-muted"> • {lessonTitle}</span> : null}
                  </p>
                  <p className="mt-0.5 text-[11.5px] leading-4 text-warm-muted">
                    {subject.lessons_completed} من {subject.lessons_total} دروس
                  </p>
                </div>
                <span className="shrink-0 text-[12px] font-bold text-warm-forest">{pct}% مكتمل</span>
              </div>
              <div className="warm-track mt-2">
                <span style={{ width: `${pct}%` }} />
              </div>
              <p className="mt-1.5 text-[11.5px] text-warm-muted">
                {pct >= 100 ? "(مكتمل)" : "(قيد الإنجاز)"}
              </p>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
