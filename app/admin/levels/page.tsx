"use client";

import { useState } from "react";
import { ResourcePage, ActiveBadge } from "@/components/admin/resource-page";
import { labelOf, useOptions } from "@/lib/admin/use-options";

export default function LevelsPage() {
  const years = useOptions("academic_years");
  const cycles = useOptions("cycles", "id,stage,name", "sort");
  const [yearFilter, setYearFilter] = useState("");

  // The stage is what 0014 derives the cycle from, so it must be a cycle's own
  // stage: a level saved as "ثانوي" leaves cycle_id null and drops out of the
  // parent's ordered list. Read them from rafiq.cycles, with the seeded stages
  // as the fallback until that query returns.
  const cycleStages = cycles.rows
    .map((c) => String(c.stage ?? ""))
    .filter((stage, index, all) => stage.length > 0 && all.indexOf(stage) === index);
  const stageOptions = (cycleStages.length > 0 ? cycleStages : ["ابتدائي", "إعدادي", "ثانوي تأهيلي"]).map(
    (stage) => ({ value: stage, label: stage }),
  );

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
        { name: "name", label: "اسم المستوى", type: "text", required: true, placeholder: "السنة الثالثة ابتدائي" },
        {
          name: "stage",
          label: "الطور",
          type: "select",
          required: true,
          defaultValue: "ابتدائي",
          options: stageOptions,
        },
        { name: "sort", label: "الترتيب", type: "number" },
        { name: "active", label: "مفعّل في التطبيق", type: "switch", span: 2 },
      ]}
      emptyDesc="أنشئ مستوى داخل السنة الدراسية، ثم أضف له المواد."
    />
  );
}
