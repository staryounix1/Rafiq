"use client";

import { ResourcePage } from "@/components/admin/resource-page";
import { Notice } from "@/components/admin/ui";

function Status({ value }: { value: string }) {
  const active = value === "active";
  return (
    <span
      className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-bold ${
        active ? "bg-success-soft text-success-ink" : "bg-danger-soft text-danger-ink"
      }`}
    >
      <span className={`h-1.5 w-1.5 rounded-full ${active ? "bg-success" : "bg-danger"}`} />
      {active ? "نشط" : "معطّل"}
    </span>
  );
}

export default function ParentAccountsPage() {
  return (
    <div className="space-y-3">
      <Notice tone="info">
        تعطيل حساب ولي الأمر يمنع الدخول من منصة الوالدين فورًا، ويبقى ملف أبنائه ونتائجهم محفوظًا.
      </Notice>
      <ResourcePage
        table="parent_accounts"
        title="الآباء والأمهات"
        sub="عرض الحسابات، البحث، التفعيل والتعطيل، وتعديل البيانات المسموح بها."
        singular="ولي أمر"
        addLabel="ولي أمر جديد"
        order={{ column: "created_at", ascending: false }}
        searchKeys={["full_name", "email", "phone", "city"]}
        columns={[
          {
            key: "full_name",
            label: "ولي الأمر",
            render: (r) => (
              <div>
                <p className="font-bold text-ink">{r.full_name}</p>
                <p className="text-[12px] text-outline" dir="ltr">{r.email}</p>
              </div>
            ),
          },
          { key: "phone", label: "الهاتف", render: (r) => <span dir="ltr">{r.phone || "—"}</span> },
          { key: "city", label: "المدينة", render: (r) => r.city || "—" },
          { key: "children_limit", label: "حد الأبناء" },
          { key: "status", label: "الحالة", render: (r) => <Status value={r.status} /> },
          {
            key: "last_active_at",
            label: "آخر نشاط",
            render: (r) => (r.last_active_at ? String(r.last_active_at).slice(0, 10) : "—"),
          },
        ]}
        fields={[
          { name: "full_name", label: "الاسم الكامل", type: "text", required: true },
          { name: "email", label: "البريد الإلكتروني", type: "text", required: true },
          { name: "phone", label: "الهاتف", type: "text" },
          { name: "city", label: "المدينة", type: "text" },
          { name: "children_limit", label: "الحد الأقصى للأبناء", type: "number", defaultValue: 4 },
          {
            name: "status",
            label: "حالة الحساب",
            type: "select",
            defaultValue: "active",
            options: [
              { value: "active", label: "نشط" },
              { value: "suspended", label: "معطّل" },
            ],
          },
          { name: "notes", label: "ملاحظات إدارية", type: "textarea", span: 2 },
        ]}
      />
    </div>
  );
}
