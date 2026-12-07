"use client";

import { useState } from "react";
import { ResourcePage } from "@/components/admin/resource-page";
import { Notice } from "@/components/admin/ui";
import { useOptions } from "@/lib/admin/use-options";

function ReportStatus({ value }: { value: string }) {
  const map: Record<string, { label: string; cls: string }> = {
    draft: { label: "مسودة", cls: "bg-surface-low text-outline" },
    sent: { label: "أُرسل للآباء", cls: "bg-success-soft text-success-ink" },
    failed: { label: "فشل الإرسال", cls: "bg-danger-soft text-danger-ink" },
  };
  const info = map[value] ?? map.draft;
  return <span className={`inline-flex rounded-full px-2 py-0.5 text-[11px] font-bold ${info.cls}`}>{info.label}</span>;
}

export default function TeacherReportsPage() {
  const teachers = useOptions("teacher_accounts", "id,full_name", "full_name");
  const classes = useOptions("teacher_classes", "id,name", "name");
  const [teacherFilter, setTeacherFilter] = useState("");

  return (
    <div className="space-y-3">
      <Notice tone="info">مراجعة التقارير اليومية والأسبوعية وحالة إرسالها إلى الآباء، دون حجب الأستاذ عن إرسال تقاريره.</Notice>
      <ResourcePage
        table="teacher_reports"
        title="تقارير الأساتذة"
        sub="المحتوى، الدورية، وحالة الوصول إلى أولياء الأمور."
        singular="تقرير"
        addLabel="تقرير جديد"
        order={{ column: "created_at", ascending: false }}
        searchKeys={["summary"]}
        filter={{
          column: "teacher_id",
          label: "الأستاذ",
          value: teacherFilter,
          onChange: setTeacherFilter,
          options: teachers.rows.map((t) => ({ value: t.id, label: String(t.full_name) })),
        }}
        columns={[
          { key: "summary", label: "الملخص", render: (r) => <span className="line-clamp-2 block max-w-[320px] text-[13px]">{r.summary}</span> },
          { key: "teacher_id", label: "الأستاذ", render: (r) => teachers.rows.find((t) => t.id === r.teacher_id)?.full_name ?? "—" },
          { key: "class_id", label: "القسم", render: (r) => classes.rows.find((c) => c.id === r.class_id)?.name ?? "—" },
          { key: "period", label: "الدورية", render: (r) => (r.period === "weekly" ? "أسبوعي" : "يومي") },
          { key: "status", label: "الحالة", render: (r) => <ReportStatus value={r.status} /> },
          {
            key: "reach",
            label: "الوصول",
            render: (r) =>
              r.status === "sent" ? `${r.opened_count}/${r.parents_count}` : "—",
          },
          { key: "created_at", label: "التاريخ", render: (r) => String(r.created_at ?? "").slice(0, 10) },
        ]}
        fields={[
          {
            name: "teacher_id",
            label: "الأستاذ",
            type: "select",
            required: true,
            options: teachers.rows.map((t) => ({ value: t.id, label: String(t.full_name) })),
          },
          {
            name: "class_id",
            label: "القسم",
            type: "select",
            options: classes.rows.map((c) => ({ value: c.id, label: String(c.name) })),
          },
          {
            name: "period",
            label: "الدورية",
            type: "select",
            defaultValue: "daily",
            options: [
              { value: "daily", label: "يومي" },
              { value: "weekly", label: "أسبوعي" },
            ],
          },
          {
            name: "status",
            label: "حالة الإرسال",
            type: "select",
            defaultValue: "draft",
            options: [
              { value: "draft", label: "مسودة" },
              { value: "sent", label: "أُرسل" },
              { value: "failed", label: "فشل" },
            ],
          },
          { name: "parents_count", label: "عدد الآباء", type: "number", defaultValue: 0 },
          { name: "opened_count", label: "عدد الفتحات", type: "number", defaultValue: 0 },
          { name: "summary", label: "ملخص التقرير", type: "textarea", required: true, span: 2 },
        ]}
      />
    </div>
  );
}
