"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { Icon } from "@/components/icon";
import { EmptyState, Notice, PageHead, Panel, Spinner } from "@/components/admin/ui";
import { supabase } from "@/lib/supabase";

const entityNames: Record<string, string> = {
  academic_years: "سنة دراسية",
  levels: "مستوى",
  subjects: "مادة",
  units: "وحدة",
  lessons: "درس",
  questions: "سؤال",
  profiles: "ملف إداري",
};
const actionNames: Record<string, string> = { insert: "إضافة", update: "تعديل", delete: "حذف" };

export default function AuditPage() {
  const [rows, setRows] = useState<any[]>([]);
  const [attempts, setAttempts] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [action, setAction] = useState("");
  const [entity, setEntity] = useState("");

  const load = useCallback(async () => {
    setLoading(true);
    const [audit, logins] = await Promise.all([
      supabase.from("admin_audit_log").select("id,actor_email,action,entity,entity_id,created_at,details").order("created_at", { ascending: false }).limit(80),
      supabase.from("admin_login_attempts").select("id,email,success,reason,created_at").order("created_at", { ascending: false }).limit(15),
    ]);
    if (audit.error) setError(audit.error.message);
    else setRows(audit.data ?? []);
    setAttempts(logins.data ?? []);
    setLoading(false);
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const filtered = useMemo(
    () => rows.filter((r) => (!action || r.action === action) && (!entity || r.entity === entity)),
    [rows, action, entity],
  );

  return (
    <div className="space-y-4">
      <PageHead title="سجل العمليات" sub="تدقيق كامل: من عدّل ماذا ومتى، ومحاولات الدخول إلى اللوحة." />

      {error ? <Notice tone="error">{error}</Notice> : null}

      <Panel
        title="آخر محاولات الدخول الإداري"
        desc="تُسجَّل من الخادم قبل وبعد التحقق، بما فيها المحاولات المرفوضة."
      >
        {loading ? (
          <Spinner />
        ) : attempts.length === 0 ? (
          <EmptyState icon="shield" title="لا محاولات مسجّلة" desc="ستظهر هنا كل محاولة دخول إلى شاشة التحقق." />
        ) : (
          <ul className="divide-y divide-surface-high/70">
            {attempts.map((a) => (
              <li key={a.id} className="flex items-center justify-between gap-2 px-4 py-2.5">
                <div className="min-w-0">
                  <p dir="ltr" className="truncate text-left text-[12px] font-mono text-ink">{a.email}</p>
                  <p className="text-[11px] text-outline" dir="ltr">{new Date(a.created_at).toLocaleString("en-GB")}</p>
                </div>
                <span className={`shrink-0 rounded-full px-2 py-0.5 text-[11px] font-bold ${a.success ? "bg-success-soft text-success-ink" : "bg-danger-soft text-danger-ink"}`}>
                  {a.success ? "ناجحة" : "مرفوضة"}
                </span>
              </li>
            ))}
          </ul>
        )}
      </Panel>

      <Panel
        title="سجل تعديلات المحتوى"
        desc="يُكتب تلقائيًا من قاعدة البيانات عند كل إضافة أو تعديل أو حذف."
        action={
          <div className="flex gap-1.5">
            <select value={action} onChange={(e) => setAction(e.target.value)} aria-label="نوع العملية" className="rounded-md border border-surface-high px-2 py-1.5 text-[12px] text-muted">
              <option value="">كل العمليات</option>
              <option value="insert">إضافة</option>
              <option value="update">تعديل</option>
              <option value="delete">حذف</option>
            </select>
            <select value={entity} onChange={(e) => setEntity(e.target.value)} aria-label="الجدول" className="rounded-md border border-surface-high px-2 py-1.5 text-[12px] text-muted">
              <option value="">كل الأنواع</option>
              {Object.entries(entityNames).map(([k, v]) => (
                <option key={k} value={k}>
                  {v}
                </option>
              ))}
            </select>
            <button type="button" onClick={() => void load()} aria-label="تحديث" className="rounded-md p-1.5 text-outline hover:bg-surface-low hover:text-brand">
              <Icon name="refresh" className="h-4 w-4" />
            </button>
          </div>
        }
      >
        {loading ? (
          <Spinner />
        ) : filtered.length === 0 ? (
          <EmptyState icon="inbox" title="لا عمليات مطابقة" desc="جرّب تغيير عوامل التصفية." />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[640px] text-right">
              <thead>
                <tr className="border-b border-surface-high bg-surface-low/60">
                  {["العملية", "العنصر", "المنفّذ", "الوقت"].map((h) => (
                    <th key={h} className="px-3 py-2 text-[11px] font-bold uppercase tracking-wide text-outline">
                      {h}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {filtered.map((r) => (
                  <tr key={r.id} className="border-b border-surface-high/70 last:border-0">
                    <td className="px-3 py-2.5 text-[12px]">
                      <span className={`rounded-full px-2 py-0.5 text-[11px] font-bold ${r.action === "delete" ? "bg-danger-soft text-danger-ink" : r.action === "insert" ? "bg-success-soft text-success-ink" : "bg-brand-soft text-brand"}`}>
                        {actionNames[r.action] ?? r.action}
                      </span>
                    </td>
                    <td className="px-3 py-2.5 text-[12px] text-ink">
                      {entityNames[r.entity] ?? r.entity}
                      {r.details?.title ? <span className="text-outline"> — {r.details.title}</span> : null}
                      {r.details?.name ? <span className="text-outline"> — {r.details.name}</span> : null}
                    </td>
                    <td className="px-3 py-2.5 text-[11px] text-muted" dir="ltr">{r.actor_email ?? "—"}</td>
                    <td className="px-3 py-2.5 text-[11px] tabular-nums text-outline" dir="ltr">{new Date(r.created_at).toLocaleString("en-GB")}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Panel>
    </div>
  );
}
