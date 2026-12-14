"use client";

import { Suspense } from "react";
import { LessonStudio } from "@/components/admin/lesson-studio";

export default function NewLessonPage() {
  return (
    <Suspense
      fallback={
        <div className="mx-auto w-full max-w-[1500px] px-3 py-6 sm:px-5" role="status" aria-label="جارٍ تحميل المحرر">
          <div className="h-8 w-64 animate-pulse rounded-lg bg-white/5" />
          <div className="mt-3 grid gap-3 lg:grid-cols-[300px_minmax(0,1fr)_330px]">
            <div className="h-[420px] animate-pulse rounded-2xl bg-white/[0.03]" />
            <div className="h-[520px] animate-pulse rounded-2xl bg-white/[0.03]" />
            <div className="h-[560px] animate-pulse rounded-2xl bg-white/[0.03]" />
          </div>
        </div>
      }
    >
      <LessonStudio />
    </Suspense>
  );
}
