"use client";

import { useEffect, useMemo, useState } from "react";
import { ExplorerLessonPlayer } from "@/components/experience/explorer-lesson-player";
import { LessonExperience } from "@/components/experience/lesson-experience";
import { Spinner } from "@/components/admin/ui";
import { useStudentCatalog } from "@/components/platform/student-catalog";
import { quizzes } from "@/lib/data";
import { useContent } from "@/lib/content/provider";
import { studentTheme } from "@/lib/junior-theme";

export default function StudentExperiencePage() {
  const [id, setId] = useState<string | null>(null);
  const { lessonById, lessonBySlug } = useContent();
  const { catalog } = useStudentCatalog();
  const theme = studentTheme(catalog?.level);

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    setId(params.get("id") ?? "");
  }, []);

  const lesson = id ? lessonById(id) ?? lessonBySlug(id) : undefined;

  const breadcrumb = useMemo(() => {
    if (!id || !catalog) return [];
    for (const subject of catalog.subjects) {
      for (const group of subject.unitGroups) {
        for (const entry of group.entries) {
          if (entry.lessons.some((item) => item.id === id || item.slug === id)) {
            return [subject.name, group.title, entry.entry ? `مدخل ${entry.entry}` : null].filter(
              (part): part is string => Boolean(part),
            );
          }
        }
      }
    }
    return [];
  }, [catalog, id]);

  if (id === null) {
    return (
      <div className="flex items-center justify-center gap-2 py-16 text-[13px] text-outline">
        <Spinner /> جارٍ التحميل…
      </div>
    );
  }

  // Grades 4–6 read the lesson as document stations; other levels keep the
  // full staged experience untouched.
  if (theme === "explorer") {
    return (
      <ExplorerLessonPlayer
        lesson={lesson ?? null}
        breadcrumb={breadcrumb}
        back="/student/lessons"
        quizHref={quizzes[id] ? `/student/quiz/${id}` : undefined}
      />
    );
  }

  return <LessonExperience lessonId={id} lesson={lesson ?? null} back="/student/lessons" />;
}
