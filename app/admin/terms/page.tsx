"use client";

import { useState } from "react";
import { ResourcePage, ActiveBadge } from "@/components/admin/resource-page";
import { labelOf, useOptions } from "@/lib/admin/use-options";

export default function TermsPage() {
  const years = useOptions("academic_years");
  const [yearFilter, setYearFilter] = useState("");

  return (
    <ResourcePage
      table="terms"
      title="الدورات الدراسية"
      sub="الدورة الأولى والثانية داخل كل سنة؛ تُربط بها الوحدات لتحديد وقت التدريس."
      singular="دورة"
      addLabel="دورة جديدة"
      searchKeys={["name", "code"]}
      filter={{
        column: "year_id",
        label: "السنة",
        value: yearFilter,
        onChange: setYearFilter,
        options: years.rows.map((y) => ({ value: y.id, label: y.name ?? "" })),
      }}
      columns={[
        { key: "name", label: "الدورة", render: (r) => <span className="font-bold text-ink">{r.name}</span> },
        { key: "code", label: "الرمز" },
        { key: "year", label: "السنة", render: (r) => labelOf(years.rows, r.year_id) },
        { key: "starts_on", label: "من" },
        { key: "ends_on", label: "إلى" },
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
        { name: "name", label: "اسم الدورة", type: "text", required: true, placeholder: "الدورة الأولى" },
        { name: "code", label: "الرمز", type: "text", placeholder: "S1" },
        { name: "starts_on", label: "تاريخ البداية", type: "date" },
        { name: "ends_on", label: "تاريخ النهاية", type: "date" },
        { name: "sort", label: "الترتيب", type: "number" },
        { name: "active", label: "مفعّلة", type: "switch", span: 2 },
      ]}
      emptyDesc="اختر السنة أولًا، ثم أضف الدورتين اللتين تُدرَّس فيهما الوحدات."
    />
  );
}
