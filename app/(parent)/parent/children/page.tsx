"use client";

import { useMemo, useState } from "react";
import { useParentChildren } from "@/components/platform/parent-data";
import { ChildActionsProvider } from "@/components/platform/parent-child-actions";
import { ChildrenScreen } from "@/components/platform/parent-children-screen";

export default function ParentChildrenPage() {
  const { rows, state, error, reload } = useParentChildren();
  const [selectedId, setSelectedId] = useState<string | null>(null);

  const activeId = useMemo(
    () => rows.find((row) => row.id === selectedId)?.id ?? rows[0]?.id ?? null,
    [rows, selectedId],
  );

  return (
    <ChildActionsProvider onChange={reload}>
      <ChildrenScreen
        rows={rows}
        state={state}
        error={error}
        reload={reload}
        activeId={activeId}
        onSelect={setSelectedId}
      />
    </ChildActionsProvider>
  );
}
