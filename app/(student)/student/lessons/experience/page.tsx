"use client";

import { useEffect, useState } from "react";
import { LessonExperience } from "@/components/experience/lesson-experience";
import { Spinner } from "@/components/admin/ui";
import { useContent } from "@/lib/content/provider";

export default function StudentExperiencePage() {
  const [id, setId] = useState<string | null>(null);
  const { lessonById, lessonBySlug } = useContent();

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    setId(params.get("id") ?? "");
  }, []);

  if (id === null) {
    return (
      <div className="flex items-center justify-center gap-2 py-16 text-[13px] text-outline">
        <Spinner /> جارٍ التحميل…
      </div>
    );
  }

  const lesson = id ? lessonById(id) ?? lessonBySlug(id) : undefined;

  return <LessonExperience lessonId={id} lesson={lesson ?? null} back="/student/lessons" />;
}
