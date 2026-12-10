"use client";

import { useState } from "react";
import { ResourcePage, ActiveBadge } from "@/components/admin/resource-page";
import { labelOf, useOptions } from "@/lib/admin/use-options";

export default function SkillsPage() {
  const subjects = useOptions("subjects");
  const [subjectFilter, setSubjectFilter] = useState("");

  return (
    <ResourcePage
      table="skills"
      title="المهارات"
      sub="كل مهارة تتبع مادة، وتُربط بها الدروس والأسئلة لقياس إتقان التلميذ بدقة."
      singular="مهارة"
      addLabel="مهارة جديدة"
      searchKeys={["name", "code"]}
      filter={{
        column: "subject_id",
        label: "المادة",
        value: subjectFilter,
        onChange: setSubjectFilter,
        options: subjects.rows.map((s) => ({ value: s.id, label: s.name ?? "" })),
      }}
      columns={[
        { key: "name", label: "المهارة", render: (r) => <span className="font-bold text-ink">{r.name}</span> },
        { key: "subject", label: "المادة", render: (r) => labelOf(subjects.rows, r.subject_id) },
        { key: "code", label: "الرمز", className: "font-mono text-[11px] text-outline" },
        { key: "active", label: "الحالة", render: (r) => <ActiveBadge active={r.active} /> },
        { key: "sort", label: "الترتيب", className: "tabular-nums" },
      ]}
      fields={[
        {
          name: "subject_id",
          label: "المادة",
          type: "select",
          required: true,
          options: subjects.rows.map((s) => ({ value: s.id, label: s.name ?? "" })),
        },
        { name: "name", label: "اسم المهارة", type: "text", required: true, placeholder: "قراءة الأصوات القصيرة" },
        { name: "code", label: "الرمز", type: "text", placeholder: "AR-1-03" },
        { name: "description", label: "الوصف", type: "textarea", span: 2 },
        { name: "sort", label: "الترتيب", type: "number" },
        { name: "active", label: "مفعّلة", type: "switch", span: 2 },
      ]}
      emptyDesc="أضف مهارات المادة أولًا، ثم اربطها بالدروس من محرر الدرس."
    />
  );
}
