"use client";

import { useState } from "react";
import { ResourcePage, ActiveBadge } from "@/components/admin/resource-page";
import { labelOf, useOptions } from "@/lib/admin/use-options";

export default function SubjectsPage() {
  const levels = useOptions("levels");
  const [levelFilter, setLevelFilter] = useState("");

  return (
    <ResourcePage
      table="subjects"
      title="المواد الدراسية"
      sub="لكل مستوى مواده الخاصة، بأيقونتها ووصفها."
      singular="مادة"
      addLabel="مادة جديدة"
      searchKeys={["name", "description"]}
      filter={{
        column: "level_id",
        label: "المستوى",
        value: levelFilter,
        onChange: setLevelFilter,
        options: levels.rows.map((l) => ({ value: l.id, label: l.name ?? "" })),
      }}
      columns={[
        {
          key: "name",
          label: "المادة",
          render: (r) => (
            <span className="flex items-center gap-2">
              <span className="flex h-7 w-7 items-center justify-center rounded-md bg-brand-soft text-brand">
                <span className="text-[11px]">◆</span>
              </span>
              <span className="font-bold text-ink">{r.name}</span>
            </span>
          ),
        },
        { key: "description", label: "الوصف", render: (r) => <span className="line-clamp-1 block max-w-[280px]">{r.description || "—"}</span> },
        { key: "level", label: "المستوى", render: (r) => labelOf(levels.rows, r.level_id) },
        { key: "active", label: "الحالة", render: (r) => <ActiveBadge active={r.active} /> },
        { key: "sort", label: "الترتيب", className: "tabular-nums" },
      ]}
      fields={[
        {
          name: "level_id",
          label: "المستوى",
          type: "select",
          required: true,
          options: levels.rows.map((l) => ({ value: l.id, label: l.name ?? "" })),
        },
        { name: "name", label: "اسم المادة", type: "text", required: true, placeholder: "الرياضيات" },
        { name: "description", label: "الوصف", type: "textarea", span: 2, placeholder: "الأعداد والعمليات والهندسة" },
        {
          name: "icon",
          label: "الأيقونة",
          type: "select",
          defaultValue: "book",
          options: [
            { value: "book", label: "كتاب" },
            { value: "calculator", label: "آلة حاسبة" },
            { value: "book-text", label: "كتاب نصي" },
            { value: "brain", label: "ذهن" },
            { value: "award", label: "جائزة" },
          ],
        },
        {
          name: "tone",
          label: "اللون",
          type: "select",
          defaultValue: "brand",
          options: [
            { value: "brand", label: "تركوازي" },
            { value: "coral", label: "مرجاني" },
            { value: "amber", label: "كهرماني" },
            { value: "success", label: "أخضر" },
          ],
        },
        { name: "sort", label: "الترتيب", type: "number" },
        { name: "active", label: "مفعّلة في التطبيق", type: "switch", span: 2 },
      ]}
      emptyDesc="أضف مادة إلى مستوى، ثم أنشئ داخلها الوحدات والدروس."
    />
  );
}
