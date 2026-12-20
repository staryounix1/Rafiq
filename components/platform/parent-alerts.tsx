"use client";

import { useCallback, useEffect, useState } from "react";
import { Icon } from "@/components/icon";
import { toneStyles } from "@/components/ui";
import { mapParentError, relativeTime } from "@/components/platform/parent-data";
import { supabase, supabaseConfigured } from "@/lib/supabase";
import type { Tone } from "@/lib/data";

type AlertType = "attendance_alert" | "grade_alert" | "teacher_announcement";

type ParentAlert = {
  id: string;
  student_id: string | null;
  student_name: string | null;
  type: AlertType | string;
  title: string;
  body: string;
  is_read: boolean;
  created_at: string | null;
};

const alertMeta: Record<string, { tone: Tone; icon: string }> = {
  attendance_alert: { tone: "amber", icon: "calendar-days" },
  grade_alert: { tone: "brand", icon: "award" },
  teacher_announcement: { tone: "success", icon: "bell" },
};

export function ParentAlerts() {
  const [items, setItems] = useState<ParentAlert[]>([]);
  const [state, setState] = useState<"loading" | "ready" | "error">("loading");
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState<string[]>([]);
  const [markError, setMarkError] = useState<string | null>(null);

  const load = useCallback(async () => {
    if (!supabaseConfigured) return;
    setState("loading");
    setError(null);
    const { data, error: rpcError } = await supabase.rpc("my_parent_notifications", { p_limit: 30 });
    if (rpcError) {
      setError(mapParentError(rpcError.message));
      setState("error");
      return;
    }
    setItems(Array.isArray(data) ? (data as ParentAlert[]) : []);
    setState("ready");
  }, []);

  useEffect(() => {
    if (!supabaseConfigured) return;
    void load();
  }, [load]);

  const markRead = async (id: string) => {
    setMarkError(null);
    setPending((ids) => [...ids, id]);
    setItems((rows) => rows.map((row) => (row.id === id ? { ...row, is_read: true } : row)));
    const { error: rpcError } = await supabase.rpc("mark_parent_notification_read", { p_id: id });
    setPending((ids) => ids.filter((x) => x !== id));
    if (rpcError) {
      setItems((rows) => rows.map((row) => (row.id === id ? { ...row, is_read: false } : row)));
      setMarkError("تعذّر تحديث الإشعار، أعد المحاولة.");
    }
  };

  if (!supabaseConfigured) return null;

  if (state === "loading") {
    return (
      <section className="mb-4" aria-busy="true" aria-label="جارٍ تحميل تنبيهات الأبناء">
        <div className="mb-2 flex items-center justify-between">
          <div className="h-4 w-28 rounded bg-surface-high motion-safe:animate-pulse" />
          <div className="h-3 w-16 rounded bg-surface-high motion-safe:animate-pulse" />
        </div>
        <div className="space-y-2.5">
          {[0, 1].map((i) => (
            <div key={i} className="rounded-xl border border-surface-high bg-white p-3.5">
              <div className="flex items-start gap-3">
                <div className="h-9 w-9 shrink-0 rounded-xl bg-surface-high motion-safe:animate-pulse" />
                <div className="min-w-0 flex-1 space-y-2">
                  <div className="h-3.5 w-2/3 rounded bg-surface-high motion-safe:animate-pulse" />
                  <div className="h-3 w-full rounded bg-surface-high motion-safe:animate-pulse" />
                  <div className="h-2.5 w-24 rounded bg-surface-high motion-safe:animate-pulse" />
                </div>
              </div>
            </div>
          ))}
        </div>
      </section>
    );
  }

  if (state === "error") {
    return (
      <section className="mb-4 rounded-xl border border-surface-high bg-white p-3.5 text-center">
        <p className="text-[12px] text-muted">{error}</p>
        <button
          type="button"
          onClick={() => void load()}
          className="btn-secondary btn-sm mt-2 min-h-[44px] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand/40"
        >
          <Icon name="refresh" size={14} />
          أعد المحاولة
        </button>
      </section>
    );
  }

  if (!items.length) return null;

  const unread = items.filter((item) => !item.is_read).length;

  return (
    <section className="mb-4" aria-labelledby="parent-alerts-title">
      <div className="mb-2 flex items-center justify-between gap-2">
        <h2 id="parent-alerts-title" className="flex items-center gap-1.5 text-[13px] font-bold text-ink">
          <Icon name="bell" size={15} className="text-brand" />
          تنبيهات الأبناء
        </h2>
        {unread > 0 ? (
          <span className="rounded-full bg-coral-soft px-2 py-0.5 text-[10px] font-bold text-coral-deep tabular-nums">
            {unread} غير مقروء
          </span>
        ) : (
          <span className="text-[10px] text-outline">كلها مقروءة</span>
        )}
      </div>
      {markError ? (
        <p className="mb-2 text-[11px] text-danger" role="status" aria-live="polite">
          {markError}
        </p>
      ) : null}
      <div className="space-y-2.5">
        {items.map((item) => {
          const meta = alertMeta[item.type] ?? alertMeta.teacher_announcement;
          const isPending = pending.includes(item.id);
          return (
            <button
              key={item.id}
              type="button"
              disabled={item.is_read || isPending}
              onClick={() => void markRead(item.id)}
              aria-label={item.is_read ? item.title : `تحديد كمقروء: ${item.title}`}
              className={`flex min-h-[44px] w-full items-start gap-3 rounded-xl border bg-white p-3.5 text-right transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand/40 disabled:cursor-default ${
                item.is_read ? "border-surface-high" : "border-brand-tint shadow-card"
              }`}
            >
              <span className={`icon-bubble h-9 w-9 shrink-0 ${toneStyles[meta.tone].soft} ${toneStyles[meta.tone].text}`}>
                <Icon name={meta.icon} size={16} />
              </span>
              <span className="min-w-0 flex-1">
                <span className="flex items-start gap-2">
                  <span className={`flex-1 text-[12.5px] leading-5 ${item.is_read ? "font-medium text-muted" : "font-bold text-ink"}`}>
                    {item.title}
                  </span>
                  {!item.is_read ? (
                    <span className="mt-1.5 h-2 w-2 shrink-0 rounded-full bg-coral" aria-hidden="true" />
                  ) : null}
                </span>
                <span className="mt-1 block text-[11px] leading-5 text-muted">{item.body}</span>
                <span className="mt-1.5 flex items-center gap-2 text-[10px] text-outline">
                  {item.student_name ? <span className="font-bold">{item.student_name}</span> : null}
                  <span>{relativeTime(item.created_at)}</span>
                </span>
              </span>
            </button>
          );
        })}
      </div>
    </section>
  );
}
