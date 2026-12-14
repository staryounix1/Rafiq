"use client";

import { BottomNav } from "@/components/bottom-nav";
import { ParentProgressScreen } from "@/components/platform/parent-progress-screen";
import type { ChildActivity, ChildOverview, ChildSubject } from "@/components/platform/parent-data";

const rows: ChildOverview[] = [
  {
    id: "preview-anwar",
    full_name: "أنوار العمراني",
    status: "active",
    points: 45,
    level_name: "السنة الأولى ابتدائي (التحضيري)",
    login_alias: null,
    has_login: false,
    lessons_total: 20,
    lessons_started: 15,
    lessons_completed: 13,
    avg_score: 92,
    week_minutes: 15,
    last_activity_at: new Date().toISOString(),
  },
  {
    id: "preview-anas",
    full_name: "أناس العمراني",
    status: "active",
    points: 12,
    level_name: "السنة الخامسة ابتدائي",
    login_alias: null,
    has_login: false,
    lessons_total: 19,
    lessons_started: 10,
    lessons_completed: 8,
    avg_score: 84,
    week_minutes: 0,
    last_activity_at: new Date(Date.now() - 26 * 60 * 60 * 1000).toISOString(),
  },
];

const subjects: ChildSubject[] = [
  {
    subject_id: "preview-islamic",
    subject_name: "التربية الإسلامية",
    icon: "book",
    tone: "brand",
    lessons_total: 20,
    lessons_completed: 13,
    avg_score: 94,
  },
  {
    subject_id: "preview-math",
    subject_name: "الرياضيات",
    icon: "calculator",
    tone: "amber",
    lessons_total: 2,
    lessons_completed: 1,
    avg_score: 88,
  },
  {
    subject_id: "preview-arabic",
    subject_name: "اللغة العربية",
    icon: "book-open",
    tone: "success",
    lessons_total: 4,
    lessons_completed: 3,
    avg_score: 91,
  },
];

function daysAgo(days: number): string {
  return new Date(Date.now() - days * 86_400_000).toISOString();
}

const activity: ChildActivity[] = [
  {
    lesson_id: "preview-fatiha",
    lesson_title: "سورة الفاتحة",
    subject_name: "التربية الإسلامية",
    icon: "book",
    tone: "brand",
    duration: 9,
    score: 15,
    max_score: 15,
    passed: true,
    attempts: 2,
    stage: "completed",
    updated_at: new Date().toISOString(),
  },
  {
    lesson_id: "preview-numbers",
    lesson_title: "الأعداد من 1 إلى 10",
    subject_name: "الرياضيات",
    icon: "calculator",
    tone: "amber",
    duration: 7,
    score: 10,
    max_score: 12,
    passed: true,
    attempts: 1,
    stage: "completed",
    updated_at: daysAgo(1),
  },
  {
    lesson_id: "preview-letters",
    lesson_title: "حروف المد",
    subject_name: "اللغة العربية",
    icon: "book-open",
    tone: "success",
    duration: 6,
    score: 11,
    max_score: 12,
    passed: true,
    attempts: 1,
    stage: "completed",
    updated_at: daysAgo(2),
  },
  {
    lesson_id: "preview-wudu",
    lesson_title: "آداب الوضوء",
    subject_name: "التربية الإسلامية",
    icon: "book",
    tone: "brand",
    duration: 8,
    score: 9,
    max_score: 12,
    passed: true,
    attempts: 1,
    stage: "completed",
    updated_at: daysAgo(3),
  },
  ...[4, 5, 6].map((day) => ({
    lesson_id: `preview-day-${day}`,
    lesson_title: "مراجعة قصار السور",
    subject_name: "التربية الإسلامية",
    icon: "book",
    tone: "brand" as const,
    duration: 5,
    score: 8,
    max_score: 10,
    passed: true,
    attempts: 1,
    stage: "completed",
    updated_at: daysAgo(day),
  })),
];

export default function ProgressCheckPage() {
  return (
    <div className="app-shell parent-warm flex h-dvh flex-col overflow-hidden">
      <div className="min-h-0 flex-1 overflow-y-auto">
        <ParentProgressScreen
          rows={rows}
          listState="ready"
          listError={null}
          onRetryList={() => {}}
          activeId={rows[0].id}
          onPick={() => {}}
          subjects={subjects}
          activity={activity}
          state="ready"
          error={null}
          reload={() => {}}
        />
        <p className="mt-3 text-center text-[10px] font-bold text-warm-muted">معاينة تصميم · بيانات ثابتة</p>
      </div>
      <BottomNav role="parent" variant="warm" activeHref="/parent/progress" />
    </div>
  );
}
