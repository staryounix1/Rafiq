"use client";

import { useState } from "react";
import { ResourcePage, ActiveBadge } from "@/components/admin/resource-page";
import { labelOf, useOptions } from "@/lib/admin/use-options";
import Link from "next/link";

export default function UnitsPage() {
  const subjects = useOptions("subjects");
  const [subjectFilter, setSubjectFilter] = useState("");

  return (
    <ResourcePage
      table="units"
      title="الوحدات والمحاور"
      sub="تنظيم الدروس داخل كل مادة، بالترتيب التعليمي."
      singular="وحدة"
      addLabel="وحدة جديدة"
      searchKeys={["title", "summary"]}
      filter={{
        column: "subject_id",
        label: "المادة",
        value: subjectFilter,
        onChange: setSubjectFilter,
        options: subjects.rows.map((s) => ({ value: s.id, label: s.name ?? "" })),
      }}
      columns={[
        { key: "title", label: "الوحدة", render: (r) => <span className="font-bold text-ink">{r.title}</span> },
        { key: "summary", label: "المحور", render: (r) => <span className="line-clamp-1 block max-w-[280px]">{r.summary || "—"}</span> },
        { key: "subject", label: "المادة", render: (r) => labelOf(subjects.rows, r.subject_id) },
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
        { name: "title", label: "عنوان الوحدة", type: "text", required: true, placeholder: "الوحدة 3 · الكسور" },
        { name: "summary", label: "محور الوحدة", type: "text", span: 2 },
        { name: "sort", label: "الترتيب", type: "number" },
        { name: "active", label: "مفعّلة في التطبيق", type: "switch" },
      ]}
      emptyDesc="أضف وحدة إلى مادة، ثم ابدأ بإنشاء دروسها."
    />
  );
}
