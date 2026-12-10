"use client";

import Link from "next/link";
import { useState } from "react";
import { Icon } from "@/components/icon";
import { TopBar } from "@/components/top-bar";
import { DataError, useChildInsights, useParentChildren } from "@/components/platform/parent-data";
import { Avatar, EmptyState, LoadingCard, Progress, Screen, toneStyles } from "@/components/ui";
import type { Tone } from "@/lib/data";

export default function ParentSubjectsPage() {
  const { rows, state: listState, error: listError, reload: reloadList } = useParentChildren();
  const [picked, setPicked] = useState<string | null>(null);
  const active = rows.find((r) => r.id === picked) ?? rows[0];
  const { subjects, state, error, reload } = useChildInsights(active?.id);

  return (
    <Screen>
      <TopBar
        title="المواد الدراسية"
        sub={active ? `${active.level_name ?? "بدون مستوى"} · ${active.full_name.split(" ")[0]}` : undefined}
        back="/parent"
      />
      <main className="flex-1 px-5 pb-8 pt-4">
        {listState === "loading" ? <LoadingCard lines={3} /> : null}
        {listState === "error" ? <DataError message={listError ?? ""} onRetry={reloadList} /> : null}

        {rows.length > 1 ? (
          <div className="flex items-center gap-2">
            {rows.map((c) => (
              <button
                key={c.id}
                type="button"
                onClick={() => setPicked(c.id)}
                className={`pressable flex items-center gap-2 rounded-full px-3 py-2 text-[12px] font-bold ${
                  c.id === active?.id ? "bg-brand text-white" : "border border-surface-high bg-white text-muted"
                }`}
              >
                <span className="h-2 w-2 rounded-full bg-current opacity-60" />
                {c.full_name.split(" ")[0]}
              </button>
            ))}
          </div>
        ) : null}

        {listState === "empty" ? (
          <div className="mt-4">
            <EmptyState icon="users" title="لا يوجد أبناء مرتبطون" body="أضف طفلك أولاً من صفحة الأبناء." />
          </div>
        ) : null}

        {active && listState === "ready" ? (
          <>
            {state === "loading" ? <LoadingCard lines={4} /> : null}
            {state === "error" ? (
              <div className="mt-4">
                <DataError message={error ?? ""} onRetry={reload} />
              </div>
            ) : null}
            {state === "empty" ? (
              <div className="mt-4">
                <EmptyState
                  icon="book-open"
                  title="لا يوجد محتوى منشور في هذا المستوى"
                  body="ستظهر المواد هنا بعد نشر دروس في مستوى الطفل."
                />
              </div>
            ) : null}
            {state === "ready" ? (
              <div className="mt-4 grid grid-cols-2 gap-3">
                {subjects.map((s) => {
                  const tone = (["brand", "coral", "amber", "success"].includes(s.tone) ? s.tone : "brand") as Tone;
                  const pct = s.lessons_total > 0 ? Math.round((s.lessons_completed / s.lessons_total) * 100) : 0;
                  return (
                    <div key={s.subject_id} className="card p-3.5">
                      <div className={`icon-bubble h-10 w-10 ${toneStyles[tone].soft} ${toneStyles[tone].text}`}>
                        <Icon name={s.icon} size={19} />
                      </div>
                      <p className="mt-2.5 font-display text-[14px] font-semibold leading-tight">{s.subject_name}</p>
                      <div className="mt-3 flex items-center gap-1.5">
                        <Progress value={pct} tone={tone} height="h-1.5" />
                        <span className="shrink-0 text-[10px] font-bold text-muted">{pct}%</span>
                      </div>
                      <p className="mt-2 text-[10px] text-outline">
                        {s.lessons_completed} من {s.lessons_total} درساً
                      </p>
                    </div>
                  );
                })}
              </div>
            ) : null}
          </>
        ) : null}

        <div className="mt-4 rounded-xl border border-surface-high bg-white p-4">
          <div className="flex items-center gap-3">
            <Avatar initial="ر" tone="brand" size="h-10 w-10 text-[14px]" />
            <div className="flex-1">
              <p className="text-[12.5px] font-bold">استعلام المعلّم</p>
              <p className="text-[11px] text-muted">تواصل مع معلّم طفلك عبر المساعد</p>
            </div>
            <Link href="/parent/assistant" className="btn-soft btn-sm">
              رسالة
            </Link>
          </div>
        </div>
      </main>
    </Screen>
  );
}
