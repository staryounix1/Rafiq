"use client";

import { useState } from "react";
import { ResourcePage } from "@/components/admin/resource-page";
import { Notice } from "@/components/admin/ui";
import { useOptions } from "@/lib/admin/use-options";

export default function AttendancePage() {
  const classes = useOptions("teacher_classes", "id,name", "name");
  const [classFilter, setClassFilter] = useState("");

  return (
    <div className="space-y-3">
      <Notice tone="info">سجلات الحضور التي يرسلها الأستاذ من منصته. التعديل الإداري يُسجَّل في سجل العمليات.</Notice>
      <ResourcePage
        table="class_attendance"
        title="الحضور والغياب"
        sub="متابعة الحضور لكل قسم وحصة، مع نسبة الغياب."
        singular="سجل حضور"
        addLabel="تسجيل حضور"
        order={{ column: "session_date", ascending: false }}
        filter={{
          column: "class_id",
          label: "القسم",
          value: classFilter,
          onChange: setClassFilter,
          options: classes.rows.map((c) => ({ value: c.id, label: String(c.name) })),
        }}
        columns={[
          { key: "class_id", label: "القسم", render: (r) => classes.rows.find((c) => c.id === r.class_id)?.name ?? "—" },
          { key: "session_date", label: "التاريخ", render: (r) => String(r.session_date ?? "") },
          { key: "present", label: "حاضر", render: (r) => <span className="font-bold text-success-ink">{r.present}</span> },
          { key: "absent", label: "غائب", render: (r) => <span className="font-bold text-danger-ink">{r.absent}</span> },
          { key: "late", label: "متأخر", render: (r) => <span className="font-bold text-amber-deep">{r.late}</span> },
          {
            key: "rate",
            label: "نسبة الحضور",
            render: (r) => {
              const total = (r.present ?? 0) + (r.absent ?? 0) + (r.late ?? 0);
              return total ? `${Math.round(((r.present + r.late) / total) * 100)}%` : "—";
            },
          },
        ]}
        fields={[
          {
            name: "class_id",
            label: "القسم",
            type: "select",
            required: true,
            options: classes.rows.map((c) => ({ value: c.id, label: String(c.name) })),
          },
          { name: "session_date", label: "تاريخ الحصة", type: "date", required: true },
          { name: "present", label: "عدد الحاضرين", type: "number", defaultValue: 0 },
          { name: "absent", label: "عدد الغائبين", type: "number", defaultValue: 0 },
          { name: "late", label: "عدد المتأخرين", type: "number", defaultValue: 0 },
          { name: "note", label: "ملاحظة", type: "textarea", span: 2 },
        ]}
      />
    </div>
  );
}
