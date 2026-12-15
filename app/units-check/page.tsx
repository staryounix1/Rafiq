"use client";

import { useMemo, useState } from "react";
import { UnitsBoard, type UnitRow } from "@/components/admin/units-board";

const subjects = [
  { id: "s-rf", name: "الرياضيات" },
  { id: "s-qq", name: "علوم" },
  { id: "s-tb", name: "اللغة الإنجليزية" },
  { id: "s-lq", name: "اللغة العربية" },
];

const rows: UnitRow[] = [
  { id: "u1", title: "رياضيات", summary: "المفاهيم 1 · 6 و3 وحدات", subject_id: "s-rf", sort: 1, active: true },
  { id: "u2", title: "علوم", summary: "المفاهيم 6 · 4 وحدات", subject_id: "s-qq", sort: 2, active: true },
  { id: "u3", title: "اللغة الإنجليزية", summary: "المفاهيم 12 · 6 وحدات", subject_id: "s-tb", sort: 3, active: true },
  { id: "u4", title: "اللغة الإنجليزية", summary: "المفاهيم 1 · 3 وحدات", subject_id: "s-tb", sort: 4, active: true },
  { id: "u5", title: "مهارات رقمية", summary: "المفاهيم 2 · 2 وحدات", subject_id: "s-qq", sort: 5, active: false },
  { id: "u6", title: "وحدة قيد الإعداد", summary: null, subject_id: "s-lq", sort: 6, active: true },
];

const lessonCounts: Record<string, { total: number; published: number }> = {
  u1: { total: 12, published: 7 },
  u2: { total: 8, published: 8 },
  u3: { total: 10, published: 3 },
  u4: { total: 6, published: 0 },
  u5: { total: 4, published: 1 },
};

export default function UnitsCheckPage() {
  const [query, setQuery] = useState("");
  const [subjectFilter, setSubjectFilter] = useState("");

  const filtered = useMemo(
    () =>
      rows.filter((u) => {
        if (subjectFilter && u.subject_id !== subjectFilter) return false;
        const q = query.trim().toLowerCase();
        return !q || [u.title, u.summary].some((v) => String(v ?? "").toLowerCase().includes(q));
      }),
    [query, subjectFilter],
  );

  return (
    <main className="admin-exec min-h-dvh bg-exec-bg">
      <UnitsBoard
        units={rows}
        filtered={filtered}
        subjectName={(id) => subjects.find((s) => s.id === id)?.name ?? "بلا مادة"}
        lessonCounts={lessonCounts}
        subjects={subjects}
        counts={{
          all: rows.length,
          active: rows.filter((u) => u.active).length,
          subjects: new Set(rows.map((u) => u.subject_id).filter(Boolean)).size,
          lessons: Object.values(lessonCounts).reduce((sum, c) => sum + c.total, 0),
        }}
        query={query}
        onQuery={setQuery}
        subjectFilter={subjectFilter}
        onSubjectFilter={setSubjectFilter}
        loading={false}
        error={null}
        flash={null}
        busy={false}
        onRefresh={() => {}}
        onCreate={() => {}}
        onEdit={() => {}}
        onAskDelete={() => {}}
        dialog={{
          open: false,
          editing: false,
          subject: "",
          title: "",
          summary: "",
          sort: "0",
          active: true,
          onSubject: () => {},
          onTitle: () => {},
          onSummary: () => {},
          onSort: () => {},
          onActive: () => {},
          onClose: () => {},
          onSubmit: () => {},
        }}
        deleting={{ unit: null, onClose: () => {}, onConfirm: () => {} }}
      />
    </main>
  );
}
