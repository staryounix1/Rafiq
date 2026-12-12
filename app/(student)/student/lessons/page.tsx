import { Suspense } from "react";
import { StudentCatalogScreen } from "@/components/platform/student-catalog";

// Everything on this screen comes from rafiq.student_catalog() — the learner's
// own level, its published lessons only, grouped unit → مدخل → lesson.
export default function StudentLessonsPage() {
  return (
    <Suspense fallback={<div className="min-h-dvh bg-surface" />}>
      <StudentCatalogScreen />
    </Suspense>
  );
}
