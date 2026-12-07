"use client";

import { useState } from "react";
import { ResourcePage } from "@/components/admin/resource-page";
import { Notice } from "@/components/admin/ui";

function Status({ value }: { value: string }) {
  const map: Record<string, { label: string; cls: string }> = {
    open: { label: "جديد", cls: "bg-amber-soft text-amber-deep" },
    reviewing: { label: "قيد المراجعة", cls: "bg-brand-soft text-brand" },
    resolved: { label: "تمت المعالجة", cls: "bg-success-soft text-success-ink" },
    dismissed: { label: "مرفوض", cls: "bg-surface-low text-outline" },
  };
  const info = map[value] ?? map.open;
  return <span className={`inline-flex rounded-full px-2 py-0.5 text-[11px] font-bold ${info.cls}`}>{info.label}</span>;
}

export default function AccountReportsPage() {
  const [status, setStatus] = useState("");

  return (
    <div className="space-y-3">
      <Notice tone="info">بلاغات الآباء والتلاميذ عن الحسابات. تُسجَّل كل معالجة في سجل العمليات تلقائيًا.</Notice>
      <ResourcePage
        table="account_reports"
        title="الحسابات المبلَّغ عنها"
        sub="مراجعة الشكايات وحلّها مع إبقاء أثر إداري."
        singular="بلاغ"
        addLabel="بلاغ جديد"
        order={{ column: "created_at", ascending: false }}
        searchKeys={["reporter_name", "target_name", "reason", "details"]}
        filter={{
          column: "status",
          label: "الحالة",
          value: status,
          onChange: setStatus,
          options: [
            { value: "open", label: "جديد" },
            { value: "reviewing", label: "قيد المراجعة" },
            { value: "resolved", label: "تمت المعالجة" },
            { value: "dismissed", label: "مرفوض" },
          ],
        }}
        columns={[
          {
            key: "target_name",
            label: "المبلَّغ عنه",
            render: (r) => (
              <div>
                <p className="font-bold text-ink">{r.target_name}</p>
                <p className="text-[11px] text-outline">
                  {r.target_type === "teacher" ? "أستاذ" : r.target_type === "parent" ? "ولي أمر" : "تلميذ"}
                </p>
              </div>
            ),
          },
          { key: "reason", label: "السبب", render: (r) => <span className="line-clamp-1 block max-w-[240px]">{r.reason}</span> },
          {
            key: "reporter_name",
            label: "المُبلِّغ",
            render: (r) => (
              <span>
                {r.reporter_name || "—"}
                <span className="block text-[11px] text-outline">{r.reporter_role === "parent" ? "ولي أمر" : r.reporter_role === "student" ? "تلميذ" : "أستاذ"}</span>
              </span>
            ),
          },
          { key: "status", label: "الحالة", render: (r) => <Status value={r.status} /> },
          { key: "created_at", label: "التاريخ", render: (r) => String(r.created_at ?? "").slice(0, 10) },
        ]}
        fields={[
          { name: "target_name", label: "الحساب المبلَّغ عنه", type: "text", required: true },
          {
            name: "target_type",
            label: "نوع الحساب",
            type: "select",
            defaultValue: "teacher",
            options: [
              { value: "teacher", label: "أستاذ" },
              { value: "parent", label: "ولي أمر" },
              { value: "student", label: "تلميذ" },
            ],
          },
          { name: "reporter_name", label: "اسم المُبلِّغ", type: "text" },
          {
            name: "reporter_role",
            label: "صفة المُبلِّغ",
            type: "select",
            defaultValue: "parent",
            options: [
              { value: "parent", label: "ولي أمر" },
              { value: "student", label: "تلميذ" },
              { value: "teacher", label: "أستاذ" },
            ],
          },
          { name: "reason", label: "سبب البلاغ", type: "text", required: true, span: 2 },
          { name: "details", label: "تفاصيل", type: "textarea", span: 2 },
          {
            name: "status",
            label: "الحالة",
            type: "select",
            defaultValue: "open",
            options: [
              { value: "open", label: "جديد" },
              { value: "reviewing", label: "قيد المراجعة" },
              { value: "resolved", label: "تمت المعالجة" },
              { value: "dismissed", label: "مرفوض" },
            ],
          },
          { name: "resolution", label: "قرار المعالجة", type: "textarea", span: 2 },
        ]}
      />
    </div>
  );
}
