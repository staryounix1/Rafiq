"use client";

import { useState } from "react";
import { LessonsBoard } from "@/components/admin/lessons-board";
import type { LessonRecord } from "@/lib/content/types";

// Signed-out preview of the admin lessons list with fixture data,
// for visual checks only (same pattern as /reports-check).
const now = Date.now();

function lesson(partial: Partial<LessonRecord> & { id: string; title: string }): LessonRecord {
  return {
    unit_id: "u1",
    summary: null,
    duration: 20,
    status: "draft",
    sort: 0,
    published_version: 0,
    updated_at: new Date(now).toISOString(),
    ...partial,
  } as LessonRecord;
}

const lessons: LessonRecord[] = [
  lesson({ id: "l1", title: "المجد", status: "draft", published_version: 0, updated_at: new Date(now - 2 * 86400000).toISOString() }),
  lesson({
    id: "l2",
    title: "سورة الفاتحة",
    summary: "حفظ سورة الفاتحة وفهم معناها العام، وتوظيفها في الصلاة.",
    status: "published",
    published_version: 3,
    updated_at: new Date(now - 4 * 86400000).toISOString(),
  }),
  lesson({ id: "l3", title: "الخير للبعد", status: "approved", published_version: 0, updated_at: new Date(now - 6 * 86400000).toISOString() }),
  lesson({
    id: "l4",
    title: "درس اختبار الجودة",
    summary: "درس موسموس كاختبار",
    status: "published",
    published_version: 1,
    updated_at: new Date(now - 8 * 86400000).toISOString(),
  }),
  lesson({
    id: "l5",
    title: "الهندسة: المساحات",
    summary: "حساب مساحة المستطيل والمثلث بأمثلة محلولة.",
    status: "hidden",
    published_version: 2,
    updated_at: new Date(now - 11 * 86400000).toISOString(),
  }),
  lesson({
    id: "l6",
    title: "قراءة: حكاية الجبل الأخضر",
    summary: "نص قرائي مع شرح المفردات الجديدة.",
    status: "published",
    published_version: 4,
    updated_at: new Date(now - 14 * 86400000).toISOString(),
  }),
];

const unitGroups = [
  {
    key: "lv1",
    label: "المستوى 1 — التربية الإسلامية",
    units: [
      { id: "u1", label: "المستوى 1 · الوحدة 1 (التزكية)", path: "" },
      { id: "u2", label: "المستوى 1 · الوحدة 2 (القرآن)", path: "" },
    ],
  },
  {
    key: "lv3",
    label: "المستوى 3 — الرياضيات",
    units: [{ id: "u3", label: "المستوى 3 · الوحدة 1 (الأعداد والعمليات)", path: "" }],
  },
];

const unitNames: Record<string, string> = {
  u1: "المستوى 1 · التربية الإسلامية · الوحدة 1 (التزكية)",
  u2: "المستوى 1 · التربية الإسلامية · الوحدة 2 (القرآن)",
  u3: "المستوى 3 · الرياضيات · الوحدة 1 (الأعداد والعمليات)",
};

export default function LessonsCheckPage() {
  const [query, setQuery] = useState("");
  const [status, setStatus] = useState("");
  const [unitFilter, setUnitFilter] = useState("");
  const [creating, setCreating] = useState(false);
  const [title, setTitle] = useState("");
  const [level, setLevel] = useState("lv1");
  const [subject, setSubject] = useState("s1");
  const [unit, setUnit] = useState("u1");
  const [deleting, setDeleting] = useState<LessonRecord | null>(null);

  const filtered = lessons.filter((l) => {
    if (status && l.status !== status) return false;
    if (unitFilter && l.unit_id !== unitFilter) return false;
    if (query.trim()) {
      const q = query.trim().toLowerCase();
      return l.title.toLowerCase().includes(q) || (l.summary ?? "").toLowerCase().includes(q);
    }
    return true;
  });

  const counts = {
    all: lessons.length,
    published: lessons.filter((l) => l.status === "published").length,
    draft: lessons.filter((l) => l.status === "draft").length,
    hidden: lessons.filter((l) => l.status === "hidden").length,
  };

  return (
    <div className="admin-exec min-h-dvh bg-exec-bg">
      <LessonsBoard
        lessons={lessons}
        filtered={filtered}
        unitPath={(id) => unitNames[id] ?? "—"}
        unitGroups={unitGroups}
        counts={counts}
        query={query}
        onQuery={setQuery}
        status={status}
        onStatus={setStatus}
        unitFilter={unitFilter}
        onUnitFilter={setUnitFilter}
        loading={false}
        error={null}
        flash={null}
        busy={false}
        onRefresh={() => {}}
        onCreate={() => setCreating(true)}
        onDuplicate={() => {}}
        onPublish={() => {}}
        onUnpublish={() => {}}
        onAskDelete={setDeleting}
        creating={{
          open: creating,
          title,
          level,
          subject,
          unit,
          levels: [
            { id: "lv1", label: "1 — التربية الإسلامية" },
            { id: "lv3", label: "3 — الرياضيات" },
          ],
          subjects: [
            { id: "s1", name: "التربية الإسلامية" },
            { id: "s2", name: "الرياضيات" },
          ],
          units: [
            { id: "u1", title: "الوحدة 1 (التزكية)" },
            { id: "u2", title: "الوحدة 2 (القرآن)" },
          ],
          onTitle: setTitle,
          onLevel: setLevel,
          onSubject: setSubject,
          onUnit: setUnit,
          onClose: () => setCreating(false),
          onSubmit: () => setCreating(false),
        }}
        deleting={{ lesson: deleting, onClose: () => setDeleting(null), onConfirm: () => setDeleting(null) }}
      />
    </div>
  );
}
