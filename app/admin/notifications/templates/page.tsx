"use client";

import { ResourcePage } from "@/components/admin/resource-page";
import { Notice } from "@/components/admin/ui";

export default function NotificationTemplatesPage() {
  return (
    <div className="space-y-3">
      <Notice tone="info">
        القوالب تُستعمل عند إنشاء إشعار، وتدعم متغيرات بين قوسين مثل {"{{child}}"} و{"{{score}}"} التي تُستبدل عند الإرسال.
      </Notice>
      <ResourcePage
        table="notification_templates"
        title="قوالب الرسائل"
        sub="قوالب التطبيق والإشعارات والرسائل النصية حسب الفئة."
        singular="قالب"
        addLabel="قالب جديد"
        order={{ column: "name", ascending: true }}
        searchKeys={["name", "key", "title", "body"]}
        columns={[
          {
            key: "name",
            label: "القالب",
            render: (r) => (
              <div>
                <p className="font-bold text-ink">{r.name}</p>
                <p className="text-[11px] text-outline" dir="ltr">{r.key}</p>
              </div>
            ),
          },
          { key: "title", label: "العنوان", render: (r) => <span className="line-clamp-1 block max-w-[220px]">{r.title}</span> },
          {
            key: "channel",
            label: "القناة",
            render: (r) => (r.channel === "sms" ? "رسالة نصية" : r.channel === "push" ? "إشعار" : "داخل التطبيق"),
          },
          {
            key: "audience",
            label: "الفئة",
            render: (r) =>
              r.audience === "parents" ? "الآباء" : r.audience === "students" ? "التلاميذ" : r.audience === "teachers" ? "الأساتذة" : "الجميع",
          },
          {
            key: "active",
            label: "الحالة",
            render: (r) => (
              <span className={`rounded-full px-2 py-0.5 text-[11px] font-bold ${r.active ? "bg-success-soft text-success-ink" : "bg-surface-low text-outline"}`}>
                {r.active ? "مفعّل" : "موقوف"}
              </span>
            ),
          },
        ]}
        fields={[
          { name: "name", label: "اسم القالب", type: "text", required: true },
          { name: "key", label: "المفتاح", type: "text", required: true, hint: "حروف لاتينية صغيرة وشرطات سفلية" },
          { name: "title", label: "العنوان", type: "text", required: true, span: 2 },
          { name: "body", label: "النص", type: "textarea", required: true, span: 2 },
          {
            name: "channel",
            label: "القناة",
            type: "select",
            defaultValue: "in_app",
            options: [
              { value: "in_app", label: "داخل التطبيق" },
              { value: "push", label: "إشعار فوري" },
              { value: "sms", label: "رسالة نصية" },
            ],
          },
          {
            name: "audience",
            label: "الفئة",
            type: "select",
            defaultValue: "all",
            options: [
              { value: "all", label: "الجميع" },
              { value: "parents", label: "الآباء" },
              { value: "students", label: "التلاميذ" },
              { value: "teachers", label: "الأساتذة" },
            ],
          },
          { name: "active", label: "مفعّل", type: "switch", defaultValue: true },
        ]}
      />
    </div>
  );
}
