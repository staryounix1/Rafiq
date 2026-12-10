"use client";

import { useState } from "react";
import { ResourcePage } from "@/components/admin/resource-page";
import { labelOf, useOptions } from "@/lib/admin/use-options";

const statusOptions = [
  { value: "planned", label: "مبرمج" },
  { value: "taught", label: "دُرِّس" },
  { value: "skipped", label: "تخطّي" },
];

export default function SchedulePage() {
  const classes = useOptions("teacher_classes");
  const lessons = useOptions("lessons");
  const subjects = useOptions("subjects");
  const [classFilter, setClassFilter] = useState("");

  return (
    <ResourcePage
      table="class_sessions"
      title="الجدول الدراسي اليومي"
      sub="حصة مؤرَّخة لكل قسم: Rafiq يعرف منها درس اليوم ودرس الغد لكل تلميذ."
      singular="حصة"
      addLabel="حصة جديدة"
      order={{ column: "session_date", ascending: false }}
      searchKeys={["note"]}
      filter={{
        column: "class_id",
        label: "القسم",
        value: classFilter,
        onChange: setClassFilter,
        options: classes.rows.map((c) => ({ value: c.id, label: c.name ?? "" })),
      }}
      columns={[
        { key: "session_date", label: "التاريخ", className: "tabular-nums" },
        { key: "class", label: "القسم", render: (r) => labelOf(classes.rows, r.class_id) },
        { key: "lesson", label: "الدرس", render: (r) => labelOf(lessons.rows, r.lesson_id) },
        { key: "subject", label: "المادة", render: (r) => labelOf(subjects.rows, r.subject_id) },
        {
          key: "status",
          label: "الحالة",
          render: (r) => statusOptions.find((s) => s.value === r.status)?.label ?? r.status,
        },
      ]}
      fields={[
        {
          name: "class_id",
          label: "القسم",
          type: "select",
          required: true,
          options: classes.rows.map((c) => ({ value: c.id, label: c.name ?? "" })),
        },
        { name: "session_date", label: "التاريخ", type: "date", required: true },
        {
          name: "lesson_id",
          label: "الدرس",
          type: "select",
          options: lessons.rows.map((l) => ({ value: l.id, label: l.title ?? "" })),
          hint: "المادة تُشتق من الدرس تلقائيًا.",
        },
        {
          name: "subject_id",
          label: "المادة (اختياري)",
          type: "select",
          options: subjects.rows.map((s) => ({ value: s.id, label: s.name ?? "" })),
        },
        { name: "status", label: "الحالة", type: "select", defaultValue: "planned", options: statusOptions },
        { name: "note", label: "ملاحظة", type: "textarea", span: 2 },
      ]}
      emptyDesc="أنشئ الأقسام أولًا من لوحة الأساتذة، ثم برمج حصصها."
    />
  );
}
