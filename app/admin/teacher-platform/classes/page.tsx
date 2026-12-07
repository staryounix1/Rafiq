"use client";

import { useState } from "react";
import { ResourcePage } from "@/components/admin/resource-page";
import { Notice } from "@/components/admin/ui";
import { labelOf, useOptions } from "@/lib/admin/use-options";

export default function TeacherClassesPage() {
  const teachers = useOptions("teacher_accounts", "id,full_name", "full_name");
  const levels = useOptions("levels");
  const [teacherFilter, setTeacherFilter] = useState("");

  return (
    <div className="space-y-3">
      <Notice tone="info">تعديل قسم من هنا لا يغيّر استقلالية الأستاذ في تسيير حصصه اليومية؛ التغيير يظهر في منصته.</Notice>
      <ResourcePage
        table="teacher_classes"
        title="أقسام الأساتذة"
        sub="الأقسام المنشأة لكل أستاذ، عدد التلاميذ، واستعمال الزمن."
        singular="قسم"
        addLabel="قسم جديد"
        order={{ column: "created_at", ascending: false }}
        searchKeys={["name", "room"]}
        filter={{
          column: "teacher_id",
          label: "الأستاذ",
          value: teacherFilter,
          onChange: setTeacherFilter,
          options: teachers.rows.map((t) => ({ value: t.id, label: String(t.full_name) })),
        }}
        columns={[
          { key: "name", label: "القسم", render: (r) => <span className="font-bold text-ink">{r.name}</span> },
          { key: "teacher_id", label: "الأستاذ", render: (r) => teachers.rows.find((t) => t.id === r.teacher_id)?.full_name ?? "—" },
          { key: "level_id", label: "المستوى", render: (r) => labelOf(levels.rows, r.level_id) },
          { key: "students_count", label: "التلاميذ" },
          { key: "room", label: "القاعة", render: (r) => r.room || "—" },
          {
            key: "schedule",
            label: "استعمال الزمن",
            render: (r) =>
              Array.isArray(r.schedule) && r.schedule.length
                ? r.schedule.map((s: any) => `${s.day} ${s.slot}`).join(" · ")
                : "—",
          },
          {
            key: "status",
            label: "الحالة",
            render: (r) => (
              <span className={`rounded-full px-2 py-0.5 text-[11px] font-bold ${r.status === "active" ? "bg-success-soft text-success-ink" : "bg-surface-low text-outline"}`}>
                {r.status === "active" ? "نشط" : "مؤرشف"}
              </span>
            ),
          },
        ]}
        fields={[
          { name: "name", label: "اسم القسم", type: "text", required: true },
          {
            name: "teacher_id",
            label: "الأستاذ المسؤول",
            type: "select",
            required: true,
            options: teachers.rows.map((t) => ({ value: t.id, label: String(t.full_name) })),
          },
          {
            name: "level_id",
            label: "المستوى",
            type: "select",
            options: levels.rows.map((l) => ({ value: l.id, label: String(l.name) })),
          },
          { name: "students_count", label: "عدد التلاميذ", type: "number", defaultValue: 0 },
          { name: "room", label: "القاعة", type: "text" },
          {
            name: "status",
            label: "حالة القسم",
            type: "select",
            defaultValue: "active",
            options: [
              { value: "active", label: "نشط" },
              { value: "archived", label: "مؤرشف" },
            ],
          },
        ]}
      />
    </div>
  );
}
