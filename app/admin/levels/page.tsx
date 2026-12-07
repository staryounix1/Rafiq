"use client";

import { useState } from "react";
import { ResourcePage, ActiveBadge } from "@/components/admin/resource-page";
import { labelOf, useOptions } from "@/lib/admin/use-options";

export default function LevelsPage() {
  const years = useOptions("academic_years");
  const [yearFilter, setYearFilter] = useState("");

  return (
    <ResourcePage
      table="levels"
      title="المستويات الدراسية"
      sub="الصفوف داخل كل سنة، بترتيبها التعليمي وحالتها."
      singular="مستوى"
      addLabel="مستوى جديد"
      searchKeys={["name", "stage"]}
      filter={{
        column: "year_id",
        label: "السنة",
        value: yearFilter,
        onChange: setYearFilter,
        options: years.rows.map((y) => ({ value: y.id, label: y.name ?? "" })),
      }}
      columns={[
        { key: "name", label: "المستوى", render: (r) => <span className="font-bold text-ink">{r.name}</span> },
        { key: "stage", label: "الطور" },
        { key: "year", label: "السنة", render: (r) => labelOf(years.rows, r.year_id) },
        { key: "active", label: "الحالة", render: (r) => <ActiveBadge active={r.active} /> },
        { key: "sort", label: "الترتيب", className: "tabular-nums" },
      ]}
      fields={[
        {
          name: "year_id",
          label: "السنة الدراسية",
          type: "select",
          required: true,
          options: years.rows.map((y) => ({ value: y.id, label: y.name ?? "" })),
        },
        { name: "name", label: "اسم المستوى", type: "text", required: true, placeholder: "الثالث ابتدائي" },
        {
          name: "stage",
          label: "الطور",
          type: "select",
          required: true,
          defaultValue: "ابتدائي",
          options: [
            { value: "ابتدائي", label: "ابتدائي" },
            { value: "إعدادي", label: "إعدادي" },
            { value: "ثانوي", label: "ثانوي" },
          ],
        },
        { name: "sort", label: "الترتيب", type: "number" },
        { name: "active", label: "مفعّل في التطبيق", type: "switch", span: 2 },
      ]}
      emptyDesc="أنشئ مستوى داخل السنة الدراسية، ثم أضف له المواد."
    />
  );
}
