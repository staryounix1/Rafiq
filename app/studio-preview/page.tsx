"use client";

import { Suspense } from "react";
import { LessonStudio } from "@/components/admin/lesson-studio";

// Temporary: renders the real studio outside the admin gate for a layout check.
export default function StudioPreviewPage() {
  return (
    <div className="admin-exec min-h-dvh">
      <Suspense fallback={<div className="h-dvh" />}>
        <LessonStudio />
      </Suspense>
    </div>
  );
}
