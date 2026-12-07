"use client";

import { ResourcePage } from "@/components/admin/resource-page";
import { Notice } from "@/components/admin/ui";
import { useOptions } from "@/lib/admin/use-options";

function Status({ value }: { value: string }) {
  const map: Record<string, { label: string; cls: string }> = {
    active: { label: "نشط", cls: "bg-success-soft text-success-ink" },
    suspended: { label: "معطّل", cls: "bg-danger-soft text-danger-ink" },
    pending: { label: "بانتظار الموافقة", cls: "bg-amber-soft text-amber-deep" },
  };
  const info = map[value] ?? map.pending;
  return <span className={`inline-flex rounded-full px-2 py-0.5 text-[11px] font-bold ${info.cls}`}>{info.label}</span>;
}

export default function TeacherAccountsPage() {
  const roles = useOptions("roles", "id,key,label", "label");

  return (
    <div className="space-y-3">
      <Notice tone="info">
        التعطيل يوقف دخول الأستاذ إلى منصته دون حذف أقسامه أو تقاريره. الصلاحيات تُدار من «الأدوار والصلاحيات».
      </Notice>
      <ResourcePage
        table="teacher_accounts"
        title="الأساتذة"
        sub="مراجعة معلومات الأساتذة، تفعيل الحسابات أو تعطيلها، وإسناد الدور التربوي."
        singular="أستاذ"
        addLabel="أستاذ جديد"
        order={{ column: "created_at", ascending: false }}
        searchKeys={["full_name", "email", "school", "main_subject"]}
        columns={[
          {
            key: "full_name",
            label: "الأستاذ",
            render: (r) => (
              <div>
                <p className="font-bold text-ink">{r.full_name}</p>
                <p className="text-[12px] text-outline" dir="ltr">{r.email}</p>
              </div>
            ),
          },
          { key: "school", label: "المؤسسة", render: (r) => r.school || "—" },
          { key: "main_subject", label: "المادة", render: (r) => r.main_subject || "—" },
          {
            key: "role_key",
            label: "الدور",
            render: (r) => roles.rows.find((x) => x.key === r.role_key)?.label ?? r.role_key ?? "—",
          },
          {
            key: "permissions",
            label: "الصلاحيات",
            render: (r) => (
              <span className="text-[11px] text-outline">{Array.isArray(r.permissions) ? r.permissions.length : 0} صلاحية</span>
            ),
          },
          { key: "status", label: "الحالة", render: (r) => <Status value={r.status} /> },
        ]}
        fields={[
          { name: "full_name", label: "الاسم الكامل", type: "text", required: true },
          { name: "email", label: "البريد الإلكتروني", type: "text", required: true },
          { name: "phone", label: "الهاتف", type: "text" },
          { name: "school", label: "المؤسسة التعليمية", type: "text" },
          { name: "main_subject", label: "المادة الأساسية", type: "text" },
          {
            name: "role_key",
            label: "الدور التربوي",
            type: "select",
            options: roles.rows.map((r) => ({ value: String(r.key), label: String(r.label) })),
          },
          {
            name: "status",
            label: "حالة الحساب",
            type: "select",
            defaultValue: "active",
            options: [
              { value: "active", label: "نشط" },
              { value: "suspended", label: "معطّل" },
              { value: "pending", label: "بانتظار الموافقة" },
            ],
          },
          { name: "notes", label: "ملاحظات إدارية", type: "textarea", span: 2 },
        ]}
      />
    </div>
  );
}
