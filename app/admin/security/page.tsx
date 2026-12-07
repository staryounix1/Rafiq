"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { Btn, Notice, PageHead, Panel, Spinner } from "@/components/admin/ui";
import { Icon } from "@/components/icon";
import { supabase, supabaseConfigured } from "@/lib/supabase";

type AuditRow = { id: number; actor_email: string | null; action: string; entity: string | null; entity_id: string | null; created_at: string; details: any };
type Attempt = { id: number; email: string; success: boolean; reason: string | null; created_at: string };
type AppError = { id: number; source: string; message: string; severity: string; platform: string; app_version: string | null; resolved: boolean; created_at: string };

const actionLabels: Record<string, string> = {
  insert: "إضافة",
  update: "تعديل",
  delete: "حذف",
  login: "دخول",
};

export default function SecurityPage() {
  const [audit, setAudit] = useState<AuditRow[]>([]);
  const [attempts, setAttempts] = useState<Attempt[]>([]);
  const [errors, setErrors] = useState<AppError[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [busy, setBusy] = useState<number | null>(null);

  const load = useCallback(async () => {
    if (!supabaseConfigured) {
      setLoading(false);
      return;
    }
    const [a, t, e] = await Promise.all([
      supabase.from("admin_audit_log").select("*").order("created_at", { ascending: false }).limit(60),
      supabase.from("admin_login_attempts").select("*").order("created_at", { ascending: false }).limit(30),
      supabase.from("app_errors").select("*").order("created_at", { ascending: false }).limit(40),
    ]);
    if (a.error) setError(a.error.message);
    setAudit((a.data ?? []) as AuditRow[]);
    setAttempts((t.data ?? []) as Attempt[]);
    setErrors((e.data ?? []) as AppError[]);
    setLoading(false);
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  async function resolve(issue: AppError) {
    setBusy(issue.id);
    const { error: updateError } = await supabase.from("app_errors").update({ resolved: true }).eq("id", issue.id);
    setBusy(null);
    if (updateError) {
      setError(updateError.message);
      return;
    }
    setErrors((list) => list.map((e) => (e.id === issue.id ? { ...e, resolved: true } : e)));
    setNotice("أُغلق الخطأ وسُجّل الإجراء الإداري.");
  }

  const failed = attempts.filter((a) => !a.success).length;
  const openErrors = errors.filter((e) => !e.resolved).length;

  return (
    <div className="space-y-4">
      <PageHead
        title="الأمان والصلاحيات والمراقبة"
        sub="كل عملية إدارية ومحاولة دخول تُسجَّل هنا، مع قائمة الأخطاء التقنية."
        action={
          <Link href="/admin/settings/backups" className="inline-flex min-h-[38px] items-center rounded-md border border-surface-high px-3 text-[13px] font-bold text-muted">
            النسخ الاحتياطي
          </Link>
        }
      />

      {notice ? <Notice tone="success">{notice}</Notice> : null}
      {error ? <Notice tone="error">{error}</Notice> : null}

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {[
          ["محاولات دخول فاشلة", failed],
          ["عمليات إدارية مسجّلة", audit.length],
          ["أخطاء مفتوحة", openErrors],
          ["سجلات دخول", attempts.length],
        ].map(([label, value]) => (
          <div key={String(label)} className="rounded-lg border border-surface-high bg-white p-3">
            <p className="text-[11px] font-bold text-outline">{label}</p>
            <p className="font-display text-[22px] font-bold text-ink">{value}</p>
          </div>
        ))}
      </div>

      <Panel title="ضوابط الأمان المطبّقة">
        <ul className="grid gap-2 p-4 text-[12.5px] leading-7 text-muted sm:grid-cols-2">
          {[
            "Super Admin فقط يملك صلاحية القراءة والكتابة على جداول الإدارة عبر RLS.",
            "محاولات الدخول الفاشلة تُسجَّل مع البريد والسبب والتاريخ.",
            "كل إضافة/تعديل/حذف إداري يُسجَّل تلقائيًا بمحفز قاعدة البيانات.",
            "الاسترجاع والنسخ تتطلب كتابة «تأكيد» قبل التنفيذ.",
            "البيانات الحساسة غير متاحة للقراءة العامة (بدون is_secret).",
            "الاتصال مشفّر عبر HTTPS بين التطبيق وSupabase.",
          ].map((line) => (
            <li key={line} className="flex items-start gap-2">
              <Icon name="check-circle" className="mt-1 h-4 w-4 shrink-0 text-success-ink" />
              {line}
            </li>
          ))}
        </ul>
      </Panel>

      {loading ? (
        <Spinner />
      ) : (
        <>
          <div className="grid gap-4 lg:grid-cols-2">
            <Panel title="آخر العمليات الإدارية">
              <div className="max-h-[420px] overflow-auto">
                <ul className="divide-y divide-surface-high">
                  {audit.map((row) => (
                    <li key={row.id} className="px-4 py-2.5">
                      <div className="flex items-center gap-2 text-[12px]">
                        <span className="rounded-full bg-surface-low px-2 py-0.5 text-[10px] font-bold text-muted">
                          {actionLabels[row.action] ?? row.action}
                        </span>
                        <span className="font-bold text-ink" dir="ltr">{row.entity ?? "—"}</span>
                        <span className="mr-auto text-[10px] text-outline">{String(row.created_at).slice(0, 16).replace("T", " ")}</span>
                      </div>
                      <p className="mt-1 text-[11px] text-outline" dir="ltr">{row.actor_email ?? "system"}</p>
                    </li>
                  ))}
                  {audit.length === 0 ? <li className="px-4 py-3 text-[12px] text-outline">لا عمليات بعد.</li> : null}
                </ul>
              </div>
            </Panel>

            <Panel title="محاولات الدخول">
              <ul className="divide-y divide-surface-high">
                {attempts.map((row) => (
                  <li key={row.id} className="flex items-center gap-2 px-4 py-2.5 text-[12px]">
                    <span className={`h-2 w-2 rounded-full ${row.success ? "bg-success" : "bg-danger"}`} />
                    <span className="font-bold text-ink" dir="ltr">{row.email}</span>
                    <span className="text-[11px] text-outline">{row.success ? "ناجحة" : row.reason ?? "فاشلة"}</span>
                    <span className="mr-auto text-[10px] text-outline">{String(row.created_at).slice(0, 16).replace("T", " ")}</span>
                  </li>
                ))}
                {attempts.length === 0 ? <li className="px-4 py-3 text-[12px] text-outline">لا محاولات مسجّلة.</li> : null}
              </ul>
            </Panel>
          </div>

          <Panel title="الأخطاء التقنية" desc="تصل من التطبيق عبر report_app_error، وأي إغلاق يُسجَّل إداريًا.">
            <ul className="divide-y divide-surface-high">
              {errors.map((issue) => (
                <li key={issue.id} className="flex flex-wrap items-start gap-2 px-4 py-3">
                  <span
                    className={`mt-1 rounded-full px-2 py-0.5 text-[10px] font-bold ${
                      issue.resolved ? "bg-surface-low text-outline" : issue.severity === "fatal" ? "bg-danger-soft text-danger-ink" : "bg-amber-soft text-amber-deep"
                    }`}
                  >
                    {issue.resolved ? "مغلق" : issue.severity === "fatal" ? "حرج" : "خطأ"}
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="text-[12.5px] font-bold text-ink" dir="ltr">{issue.message}</p>
                    <p className="text-[10px] text-outline" dir="ltr">
                      {issue.source} · {issue.platform} {issue.app_version ? `· ${issue.app_version}` : ""} · {String(issue.created_at).slice(0, 16).replace("T", " ")}
                    </p>
                  </div>
                  {!issue.resolved ? (
                    <Btn variant="ghost" onClick={() => void resolve(issue)} disabled={busy === issue.id}>
                      إغلاق
                    </Btn>
                  ) : null}
                </li>
              ))}
              {errors.length === 0 ? <li className="px-4 py-3 text-[12px] text-outline">لا أخطاء مسجّلة.</li> : null}
            </ul>
          </Panel>
        </>
      )}
    </div>
  );
}
