"use client";

import { ResourcePage } from "@/components/admin/resource-page";
import { labelOf, useOptions } from "@/lib/admin/use-options";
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

export default function StudentAccountsPage() {
  const parents = useOptions("parent_accounts", "id,full_name", "full_name");
  const levels = useOptions("levels");

  return (
    <div className="space-y-3">
      <Notice tone="info">
        كل طفل مرتبط بحساب ولي أمر واحد. تغيير ولي الأمر أو تعطيل حساب الطفل ينعكس مباشرة في منصته ومنصة الوالدين.
      </Notice>
      <ResourcePage
        table="student_accounts"
        title="الأطفال والتلاميذ"
        sub="حسابات التلاميذ، وليّ الأمر المرتبط، رمز الدعوة، وحالة الحساب."
        singular="تلميذ"
        addLabel="تلميذ جديد"
        order={{ column: "created_at", ascending: false }}
        searchKeys={["full_name", "invite_code"]}
        columns={[
          {
            key: "full_name",
            label: "التلميذ",
            render: (r) => (
              <div>
                <p className="font-bold text-ink">{r.full_name}</p>
                <p className="text-[11px] text-outline">رمز الدعوة: <span dir="ltr">{r.invite_code}</span></p>
              </div>
            ),
          },
          {
            key: "parent_id",
            label: "ولي الأمر",
            render: (r) =>
              r.parent_id ? (
                <span>{parents.rows.find((p) => p.id === r.parent_id)?.full_name ?? "—"}</span>
              ) : (
                <span className="text-danger">غير مرتبط</span>
              ),
          },
          { key: "level_id", label: "المستوى", render: (r) => labelOf(levels.rows, r.level_id) },
          { key: "points", label: "النقاط" },
          { key: "status", label: "الحالة", render: (r) => <Status value={r.status} /> },
          {
            key: "last_active_at",
            label: "آخر نشاط",
            render: (r) => (r.last_active_at ? String(r.last_active_at).slice(0, 10) : "—"),
          },
        ]}
        fields={[
          { name: "full_name", label: "اسم التلميذ", type: "text", required: true },
          {
            name: "parent_id",
            label: "ولي الأمر المرتبط",
            type: "select",
            options: parents.rows.map((p) => ({ value: p.id, label: String(p.full_name) })),
          },
          {
            name: "level_id",
            label: "المستوى الدراسي",
            type: "select",
            options: levels.rows.map((l) => ({ value: l.id, label: String(l.name) })),
          },
          { name: "invite_code", label: "رمز الدعوة", type: "text", required: true, hint: "6 أرقام يستعملها التلميذ للدخول" },
          { name: "points", label: "النقاط", type: "number", defaultValue: 0 },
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
        ]}
      />
    </div>
  );
}
