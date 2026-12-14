"use client";

import { ChildrenScreen } from "@/components/platform/parent-children-screen";
import { ChildActionsProvider } from "@/components/platform/parent-child-actions";
import type { ChildOverview } from "@/components/platform/parent-data";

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

export default function ChildrenCheckPage() {
  return (
    <div className="app-shell parent-warm flex h-dvh flex-col overflow-hidden">
      <div className="min-h-0 flex-1 overflow-y-auto">
        <ChildActionsProvider>
          <ChildrenScreen
            rows={rows}
            state="ready"
            error={null}
            reload={() => {}}
            activeId={rows[0].id}
            onSelect={() => {}}
          />
        </ChildActionsProvider>
      </div>
      <p className="pointer-events-none fixed bottom-2 left-2 rounded-full bg-[#0B3F30] px-2 py-0.5 text-[10px] font-bold text-white">
        معاينة تصميم
      </p>
    </div>
  );
}
