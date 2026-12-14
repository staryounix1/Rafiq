"use client";

import { useState } from "react";
import { ParentReportScreen } from "@/components/platform/parent-report-screen";

// Signed-out preview of the parent report screen with fixture data,
// for visual checks only (same pattern as /progress-check).
const rows = [
  {
    id: "demo-1",
    full_name: "يونس",
    status: "active",
    points: 1240,
    level_name: "الصف الرابع",
    login_alias: null,
    has_login: true,
    lessons_total: 18,
    lessons_started: 12,
    lessons_completed: 10,
    avg_score: 92,
    week_minutes: 46,
    last_activity_at: new Date().toISOString(),
  },
  {
    id: "demo-2",
    full_name: "مريم",
    status: "active",
    points: 640,
    level_name: "الصف الثاني",
    login_alias: null,
    has_login: true,
    lessons_total: 14,
    lessons_started: 6,
    lessons_completed: 4,
    avg_score: 81,
    week_minutes: 22,
    last_activity_at: new Date(Date.now() - 3 * 86_400_000).toISOString(),
  },
];

const subjects = [
  { subject_id: "s1", subject_name: "القرآن", icon: "book-open", tone: "green", lessons_total: 10, lessons_completed: 9, avg_score: 95 },
  { subject_id: "s2", subject_name: "الفاتحة", icon: "book-open", tone: "teal", lessons_total: 6, lessons_completed: 3, avg_score: 88 },
  { subject_id: "s3", subject_name: "التربية الإسلامية", icon: "sparkles", tone: "gold", lessons_total: 8, lessons_completed: 6, avg_score: 84 },
];

const now = Date.now();

const activity = [
  { lesson_id: "l1", lesson_title: "أحكام النون الساكنة", subject_name: "القرآن", icon: "book-open", tone: "green", duration: 12, score: 19, max_score: 20, passed: true, attempts: 1, stage: "quiz", updated_at: new Date(now - 2 * 3_600_000).toISOString() },
  { lesson_id: "l2", lesson_title: "أدب الاستئذان", subject_name: "التربية الإسلامية", icon: "sparkles", tone: "gold", duration: 9, score: 8, max_score: 10, passed: true, attempts: 2, stage: "quiz", updated_at: new Date(now - 26 * 3_600_000).toISOString() },
  { lesson_id: "l3", lesson_title: "مراجعة الفاتحة", subject_name: "الفاتحة", icon: "book-open", tone: "teal", duration: 15, score: 17, max_score: 20, passed: true, attempts: 1, stage: "quiz", updated_at: new Date(now - 3 * 86_400_000).toISOString() },
  { lesson_id: "l4", lesson_title: "التشديد", subject_name: "القرآن", icon: "headphones", tone: "green", duration: 7, score: 5, max_score: 10, passed: false, attempts: 3, stage: "quiz", updated_at: new Date(now - 5 * 86_400_000).toISOString() },
  { lesson_id: "l5", lesson_title: "حفظ الآيات 1-5", subject_name: "القرآن", icon: "book-open", tone: "green", duration: 20, score: 20, max_score: 20, passed: true, attempts: 1, stage: "quiz", updated_at: new Date(now - 9 * 86_400_000).toISOString() },
  { lesson_id: "l6", lesson_title: "مدود القرآن", subject_name: "الفاتحة", icon: "headphones", tone: "teal", duration: 11, score: 9, max_score: 10, passed: true, attempts: 1, stage: "quiz", updated_at: new Date(now - 20 * 86_400_000).toISOString() },
];

export default function ReportsCheckPage() {
  const [activeId, setActiveId] = useState<string | null>(rows[0].id);

  return (
    <ParentReportScreen
      rows={rows}
      listState="ready"
      listError={null}
      onRetryList={() => {}}
      activeId={activeId}
      onPick={setActiveId}
      subjects={subjects}
      activity={activity}
      state="ready"
      error={null}
      reload={() => {}}
    />
  );
}
