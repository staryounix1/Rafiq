"use client";

import { useState } from "react";
import { ResourcePage } from "@/components/admin/resource-page";
import { Notice } from "@/components/admin/ui";

function Status({ value }: { value: string }) {
  const map: Record<string, { label: string; cls: string }> = {
    open: { label: "مفتوح", cls: "bg-amber-soft text-amber-deep" },
    pending: { label: "بانتظار الرد", cls: "bg-brand-soft text-brand" },
    closed: { label: "مغلق", cls: "bg-success-soft text-success-ink" },
  };
  const info = map[value] ?? map.open;
  return <span className={`inline-flex rounded-full px-2 py-0.5 text-[11px] font-bold ${info.cls}`}>{info.label}</span>;
}

function Priority({ value }: { value: string }) {
  const map: Record<string, string> = {
    high: "text-danger-ink",
    normal: "text-brand",
    low: "text-outline",
  };
  const label: Record<string, string> = { high: "عالية", normal: "عادية", low: "منخفضة" };
  return <span className={`text-[12px] font-bold ${map[value] ?? ""}`}>{label[value] ?? value}</span>;
}

export default function SupportTicketsPage() {
  const [status, setStatus] = useState("");

  return (
    <div className="space-y-3">
      <Notice tone="info">طلبات الدعم تصل من الآباء والأساتذة. الرد يُحفظ في التذكرة ويظهر في سجل العمليات.</Notice>
      <ResourcePage
        table="support_tickets"
        title="طلبات الدعم"
        sub="متابعة الشكايات والمشاكل التقنية والرد عليها."
        singular="تذكرة"
        addLabel="تذكرة جديدة"
        order={{ column: "created_at", ascending: false }}
        searchKeys={["requester_name", "subject", "body"]}
        filter={{
          column: "status",
          label: "الحالة",
          value: status,
          onChange: setStatus,
          options: [
            { value: "open", label: "مفتوح" },
            { value: "pending", label: "بانتظار الرد" },
            { value: "closed", label: "مغلق" },
          ],
        }}
        columns={[
          {
            key: "subject",
            label: "الموضوع",
            render: (r) => (
              <div className="max-w-[260px]">
                <p className="font-bold text-ink">{r.subject}</p>
                <p className="line-clamp-1 text-[11px] text-outline">{r.body || "—"}</p>
              </div>
            ),
          },
          {
            key: "requester_name",
            label: "صاحب الطلب",
            render: (r) => (
              <span>
                {r.requester_name}
                <span className="block text-[11px] text-outline">
                  {r.requester_role === "teacher" ? "أستاذ" : r.requester_role === "student" ? "تلميذ" : "ولي أمر"}
                </span>
              </span>
            ),
          },
          { key: "priority", label: "الأولوية", render: (r) => <Priority value={r.priority} /> },
          { key: "status", label: "الحالة", render: (r) => <Status value={r.status} /> },
          { key: "created_at", label: "التاريخ", render: (r) => String(r.created_at ?? "").slice(0, 10) },
        ]}
        fields={[
          { name: "subject", label: "الموضوع", type: "text", required: true, span: 2 },
          { name: "requester_name", label: "اسم صاحب الطلب", type: "text", required: true },
          {
            name: "requester_role",
            label: "صفة صاحب الطلب",
            type: "select",
            defaultValue: "parent",
            options: [
              { value: "parent", label: "ولي أمر" },
              { value: "teacher", label: "أستاذ" },
              { value: "student", label: "تلميذ" },
            ],
          },
          { name: "body", label: "نص الطلب", type: "textarea", span: 2 },
          {
            name: "priority",
            label: "الأولوية",
            type: "select",
            defaultValue: "normal",
            options: [
              { value: "low", label: "منخفضة" },
              { value: "normal", label: "عادية" },
              { value: "high", label: "عالية" },
            ],
          },
          {
            name: "status",
            label: "الحالة",
            type: "select",
            defaultValue: "open",
            options: [
              { value: "open", label: "مفتوح" },
              { value: "pending", label: "بانتظار الرد" },
              { value: "closed", label: "مغلق" },
            ],
          },
          { name: "reply", label: "الرد الإداري", type: "textarea", span: 2 },
        ]}
      />
    </div>
  );
}
