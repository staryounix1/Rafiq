"use client";

import { ResourcePage, ActiveBadge } from "@/components/admin/resource-page";

export default function CyclesPage() {
  return (
    <ResourcePage
      table="cycles"
      title="الأسلاك التعليمية"
      sub="السلك يجمع المستويات المتتابعة: الابتدائي، الإعدادي، والثانوي التأهيلي."
      singular="سلك"
      addLabel="سلك جديد"
      searchKeys={["name", "code"]}
      columns={[
        { key: "name", label: "السلك", render: (r) => <span className="font-bold text-ink">{r.name}</span> },
        { key: "stage", label: "الطور" },
        { key: "code", label: "الرمز", className: "font-mono text-[11px] text-outline" },
        { key: "active", label: "الحالة", render: (r) => <ActiveBadge active={r.active} /> },
        { key: "sort", label: "الترتيب", className: "tabular-nums" },
      ]}
      fields={[
        { name: "name", label: "اسم السلك", type: "text", required: true, placeholder: "السلك الابتدائي" },
        { name: "code", label: "الرمز", type: "text", required: true, placeholder: "primary" },
        {
          name: "stage",
          label: "الطور",
          type: "select",
          required: true,
          defaultValue: "ابتدائي",
          options: [
            { value: "ابتدائي", label: "ابتدائي" },
            { value: "إعدادي", label: "إعدادي" },
            { value: "ثانوي تأهيلي", label: "ثانوي تأهيلي" },
          ],
        },
        { name: "sort", label: "الترتيب", type: "number" },
        { name: "active", label: "مفعّل في التطبيق", type: "switch", span: 2 },
      ]}
      emptyDesc="الأسلاك الثلاثة تُنشأ مع الترحيل؛ أضف سلكًا جديدًا إن تغيّرت الهيكلة."
    />
  );
}
