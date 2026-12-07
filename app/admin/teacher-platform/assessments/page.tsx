"use client";

import { useState } from "react";
import { ResourcePage } from "@/components/admin/resource-page";
import { Notice } from "@/components/admin/ui";
import { useOptions } from "@/lib/admin/use-options";

const kindLabels: Record<string, string> = {
  quiz: "فرض قصير",
  exam: "اختبار",
  homework: "واجب منزلي",
  project: "مشروع",
};

export default function AssessmentsPage() {
  const classes = useOptions("teacher_classes", "id,name", "name");
  const teachers = useOptions("teacher_accounts", "id,full_name", "full_name");
  const [classFilter, setClassFilter] = useState("");

  return (
    <div className="space-y-3">
      <Notice tone="info">متابعة التقييمات التي ينشئها الأساتذة: المعدل وعدد المصحّح، دون تعديل عمل الأستاذ داخل حصته.</Notice>
      <ResourcePage
        table="teacher_assessments"
        title="التقييمات"
        sub="الفروض والاختبارات والواجبات مع معدلاتها."
        singular="تقييم"
        addLabel="تقييم جديد"
        order={{ column: "assessed_on", ascending: false }}
        searchKeys={["title"]}
        filter={{
          column: "class_id",
          label: "القسم",
          value: classFilter,
          onChange: setClassFilter,
          options: classes.rows.map((c) => ({ value: c.id, label: String(c.name) })),
        }}
        columns={[
          { key: "title", label: "التقييم", render: (r) => <span className="font-bold text-ink">{r.title}</span> },
          { key: "kind", label: "النوع", render: (r) => kindLabels[r.kind] ?? r.kind },
          { key: "class_id", label: "القسم", render: (r) => classes.rows.find((c) => c.id === r.class_id)?.name ?? "—" },
          {
            key: "average",
            label: "المعدل",
            render: (r) => (
              <span className={`font-bold ${Number(r.average) >= 10 ? "text-success-ink" : "text-danger-ink"}`}>
                {Number(r.average).toFixed(1)}/20
              </span>
            ),
          },
          { key: "graded_count", label: "مصحّح" },
          { key: "assessed_on", label: "التاريخ", render: (r) => String(r.assessed_on ?? "") },
        ]}
        fields={[
          { name: "title", label: "عنوان التقييم", type: "text", required: true, span: 2 },
          {
            name: "kind",
            label: "النوع",
            type: "select",
            defaultValue: "quiz",
            options: Object.entries(kindLabels).map(([value, label]) => ({ value, label })),
          },
          {
            name: "class_id",
            label: "القسم",
            type: "select",
            options: classes.rows.map((c) => ({ value: c.id, label: String(c.name) })),
          },
          {
            name: "teacher_id",
            label: "الأستاذ",
            type: "select",
            options: teachers.rows.map((t) => ({ value: t.id, label: String(t.full_name) })),
          },
          { name: "assessed_on", label: "تاريخ التقييم", type: "date" },
          { name: "average", label: "المعدل من 20", type: "number", defaultValue: 0 },
          { name: "graded_count", label: "عدد المصحّح", type: "number", defaultValue: 0 },
        ]}
      />
    </div>
  );
}
