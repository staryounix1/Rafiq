"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { Icon } from "@/components/icon";
import { TopBar } from "@/components/top-bar";
import { Screen, toneStyles } from "@/components/ui";
import { DbAnnouncements } from "@/components/platform/db-announcements";
import { ParentAlerts } from "@/components/platform/parent-alerts";
import { relativeTime, useChildInsights, useParentChildren } from "@/components/platform/parent-data";
import type { Tone } from "@/lib/data";

const filters = [
  { key: "all", label: "الكل" },
  { key: "notes", label: "ملاحظات" },
  { key: "badges", label: "شارات" },
] as const;

type Filter = (typeof filters)[number]["key"];

type LiveNote = {
  id: string;
  title: string;
  body: string;
  time: string;
  tone: Tone;
  unread: boolean;
};

export default function NotificationsPage() {
  const { rows, state: listState, error: listError, reload: reloadList } = useParentChildren();
  const [picked, setPicked] = useState<string | null>(null);
  const active = rows.find((r) => r.id === picked) ?? rows[0];
  const { activity, state, error, reload } = useChildInsights(active?.id);
  const [readIds, setReadIds] = useState<string[]>([]);
  const [filter, setFilter] = useState<Filter>("all");

  const items = useMemo<LiveNote[]>(() => {
    const notes: LiveNote[] = [];
    for (const a of activity) {
      const name = active?.full_name.split(" ")[0] ?? "";
      if (a.passed) {
        notes.push({
          id: `done-${a.lesson_id}`,
          title: `${name} أكمل درس «${a.lesson_title}»`,
          body: `في مادة ${a.subject_name ?? "بدون مادة"} — أحسنت! واصل المتابعة.`,
          time: relativeTime(a.updated_at),
          tone: "success",
          unread: !readIds.includes(`done-${a.lesson_id}`),
        });
      } else if (a.attempts > 1) {
        notes.push({
          id: `retry-${a.lesson_id}`,
          title: `${name} يحتاج دعماً في «${a.lesson_title}»`,
          body: `حاول ${a.attempts} مرات دون إتمام الدرس. جرّب مراجعته معه.`,
          time: relativeTime(a.updated_at),
          tone: "amber",
          unread: !readIds.includes(`retry-${a.lesson_id}`),
        });
      } else if (a.attempts === 1) {
        notes.push({
          id: `start-${a.lesson_id}`,
          title: `${name} بدأ درس «${a.lesson_title}»`,
          body: `في مادة ${a.subject_name ?? "بدون مادة"} — لم يُكمله بعد.`,
          time: relativeTime(a.updated_at),
          tone: "brand",
          unread: !readIds.includes(`start-${a.lesson_id}`),
        });
      }
    }
    return notes.sort((x, y) => (x.time < y.time ? 1 : -1));
  }, [activity, active, readIds]);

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
            onClick={() => setReadIds(items.map((x) => x.id))}
            className="link-more"
          >
            <Icon name="check-circle" size={14} />
            الكل مقروء
          </button>
        }
      />
      <main className="flex-1 px-5 pb-8 pt-4">
        <DbAnnouncements />
        <ParentAlerts />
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

        {listState === "loading" || state === "loading" ? (
          <div className="card text-center text-[12px] text-muted" aria-busy="true">
            جارٍ تحميل الإشعارات…
          </div>
        ) : null}
        {listState === "error" ? (
          <div className="mb-3">
            <button type="button" onClick={reloadList} className="btn-secondary btn-sm w-full">
              أعد المحاولة — {listError ?? ""}
            </button>
          </div>
        ) : null}
        {state === "error" ? (
          <div className="mb-3">
            <button type="button" onClick={reload} className="btn-secondary btn-sm w-full">
              أعد المحاولة — {error ?? ""}
            </button>
          </div>
        ) : null}
        {listState === "empty" || state === "empty" ? (
          <div className="card text-center">
            <Icon name="bell" size={22} className="mx-auto text-outline" />
            <p className="mt-2 text-[12px] font-bold">لا توجد إشعارات بعد</p>
            <p className="mt-1 text-[11px] text-muted">ستظهر هنا أنشطة أبنائك وملاحظاتهم فور أول نشاط.</p>
          </div>
        ) : null}

        <div className="space-y-2.5">
          {visible.map((n) => (
            <button
              key={n.id}
              type="button"
              onClick={() => setReadIds((ids) => (ids.includes(n.id) ? ids : [...ids, n.id]))}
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
