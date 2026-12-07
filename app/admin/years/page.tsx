"use client";

import { ResourcePage, ActiveBadge } from "@/components/admin/resource-page";

export default function YearsPage() {
  return (
    <ResourcePage
      table="academic_years"
      title="السنوات الدراسية"
      sub="دورة العام الدراسي التي تتبعها المستويات والمواد والدروس."
      singular="سنة دراسية"
      addLabel="سنة جديدة"
      searchKeys={["name"]}
      order={{ column: "sort" }}
      columns={[
        { key: "name", label: "السنة", render: (r) => <span className="font-bold text-ink">{r.name}</span> },
        {
          key: "period",
          label: "المدة",
          render: (r) => (
            <span dir="ltr" className="font-mono text-[12px] text-outline">
              {r.starts_on ?? "—"} → {r.ends_on ?? "—"}
            </span>
          ),
        },
        { key: "active", label: "الحالة", render: (r) => <ActiveBadge active={r.active} /> },
        { key: "sort", label: "الترتيب", className: "tabular-nums" },
      ]}
      fields={[
        { name: "name", label: "اسم السنة", type: "text", required: true, placeholder: "2025 / 2026" },
        { name: "sort", label: "الترتيب", type: "number" },
        { name: "starts_on", label: "تبدأ في", type: "date" },
        { name: "ends_on", label: "تنتهي في", type: "date" },
        { name: "active", label: "مفعّلة في التطبيق", type: "switch", span: 2 },
      ]}
      emptyDesc="أضف السنة الدراسية الحالية أولًا، ثم أنشئ المستويات داخلها."
    />
  );
}
