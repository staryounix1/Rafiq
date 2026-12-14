"use client";

import { useEffect, useState } from "react";
import { useChildInsights, useParentChildren } from "@/components/platform/parent-data";
import { ParentProgressScreen } from "@/components/platform/parent-progress-screen";

export default function ParentProgressPage() {
  const { rows, state: listState, error: listError, reload: reloadList } = useParentChildren();
  const [activeId, setActiveId] = useState<string | null>(null);

  useEffect(() => {
    if (!rows.length) return;
    setActiveId((current) =>
      current && rows.some((row) => row.id === current) ? current : rows[0].id,
    );
  }, [rows]);

  const { subjects, activity, state, error, reload } = useChildInsights(activeId);

  return (
    <ParentProgressScreen
      rows={rows}
      listState={listState}
      listError={listError}
      onRetryList={() => void reloadList()}
      activeId={activeId}
      onPick={setActiveId}
      subjects={subjects}
      activity={activity}
      state={state}
      error={error}
      reload={() => void reload()}
    />
  );
}
