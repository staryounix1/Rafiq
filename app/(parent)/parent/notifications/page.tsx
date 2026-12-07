"use client";

import Link from "next/link";
import { useState } from "react";
import { Icon } from "@/components/icon";
import { TopBar } from "@/components/top-bar";
import { Screen, toneStyles } from "@/components/ui";
import { notifications as seed } from "@/lib/data";
import { DbAnnouncements } from "@/components/platform/db-announcements";

const filters = [
  { key: "all", label: "الكل" },
  { key: "notes", label: "ملاحظات" },
  { key: "badges", label: "شارات" },
] as const;

type Filter = (typeof filters)[number]["key"];

export default function NotificationsPage() {
  const [items, setItems] = useState(seed);
  const [filter, setFilter] = useState<Filter>("all");
  const visible = items.filter((n) =>
    filter === "notes" ? n.tone === "amber" : filter === "badges" ? n.tone === "success" : true,
  );

  return (
    <Screen>
      <TopBar
        title="الإشعارات"
        sub={`${items.filter((i) => i.unread).length} غير مقروء`}
        back="/parent"
        action={
          <button
            type="button"
            onClick={() => setItems((xs) => xs.map((x) => ({ ...x, unread: false })))}
            className="link-more"
          >
            <Icon name="check-circle" size={14} />
            الكل مقروء
          </button>
        }
      />
      <main className="flex-1 px-5 pb-8 pt-4">
        <DbAnnouncements role="parents" />
        <div className="segmented mb-4" role="group" aria-label="تصفية الإشعارات">
          {filters.map((f) => (
            <button
              key={f.key}
              type="button"
              aria-pressed={filter === f.key}
              data-active={filter === f.key}
              onClick={() => setFilter(f.key)}
            >
              {f.label}
            </button>
          ))}
        </div>

        {visible.length === 0 ? (
          <div className="card text-center">
            <Icon name="bell" size={22} className="mx-auto text-outline" />
            <p className="mt-2 text-[12px] font-bold">لا توجد إشعارات في هذا القسم</p>
            <p className="mt-1 text-[11px] text-muted">ستظهر هنا الملاحظات والشارات الجديدة.</p>
          </div>
        ) : null}

        <div className="space-y-2.5">
          {visible.map((n) => (
            <button
              key={n.id}
              type="button"
              onClick={() => setItems((xs) => xs.map((x) => (x.id === n.id ? { ...x, unread: false } : x)))}
              className={`w-full rounded-xl border bg-white p-3.5 text-right transition ${
                n.unread ? "border-brand-tint shadow-card" : "border-surface-high"
              }`}
            >
              <div className="flex items-start gap-3">
                <span className={`icon-bubble h-9 w-9 ${toneStyles[n.tone].soft} ${toneStyles[n.tone].text}`}>
                  <Icon name={n.tone === "success" ? "trophy" : n.tone === "amber" ? "message" : "book-open"} size={16} />
                </span>
                <div className="min-w-0 flex-1">
                  <div className="flex items-start gap-2">
                    <p className={`flex-1 text-[12.5px] leading-5 ${n.unread ? "font-bold" : "font-medium text-muted"}`}>
                      {n.title}
                    </p>
                    {n.unread ? <span className="mt-1.5 h-2 w-2 shrink-0 rounded-full bg-coral" aria-label="غير مقروء" /> : null}
                  </div>
                  <p className="mt-1 text-[11px] leading-5 text-muted">{n.body}</p>
                  <p className="mt-1.5 text-[10px] text-outline">{n.time}</p>
                </div>
              </div>
            </button>
          ))}
        </div>

        <div className="mt-5 rounded-xl bg-brand-soft p-4 text-center">
          <Icon name="bell" size={20} className="mx-auto text-brand" />
          <p className="mt-2 text-[12px] font-bold text-brand">تريد إشعارات أقل؟</p>
          <p className="mt-1 text-[11px] leading-5 text-muted">يمكنك اختيار ما يصلك من إعدادات الحساب.</p>
          <Link href="/parent/settings" className="btn-secondary btn-sm mt-3">
            ضبط الإشعارات
          </Link>
        </div>
      </main>
    </Screen>
  );
}
