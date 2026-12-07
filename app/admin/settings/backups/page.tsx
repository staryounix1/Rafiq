"use client";

import { useCallback, useEffect, useState } from "react";
import { Btn, Field, Notice, PageHead, Panel, Spinner, inputClass } from "@/components/admin/ui";
import { supabase, supabaseConfigured } from "@/lib/supabase";

type Backup = { id: string; label: string; kind: string; item_count: number; created_by: string | null; created_at: string };
type HistoryRow = { id: number; key: string; value: unknown; changed_by: string | null; changed_at: string };

const kindLabels: Record<string, string> = {
  settings: "الإعدادات",
  flags: "المزايا",
  plans: "الباقات",
  content: "المحتوى",
};

export default function BackupsPage() {
  const [backups, setBackups] = useState<Backup[]>([]);
  const [history, setHistory] = useState<HistoryRow[]>([]);
  const [kind, setKind] = useState("settings");
  const [label, setLabel] = useState("");
  const [confirmText, setConfirmText] = useState("");
  const [pendingId, setPendingId] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const load = useCallback(async () => {
    if (!supabaseConfigured) {
      setLoading(false);
      return;
    }
    const [b, h] = await Promise.all([
      supabase.from("backups").select("*").order("created_at", { ascending: false }).limit(50),
      supabase.from("app_settings_history").select("*").order("changed_at", { ascending: false }).limit(30),
    ]);
    if (b.error) setError(b.error.message);
    setBackups((b.data ?? []) as Backup[]);
    setHistory((h.data ?? []) as HistoryRow[]);
    setLoading(false);
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  async function createBackup() {
    setBusy("create");
    setError(null);
    const { error: rpcError, data } = await supabase.rpc("create_backup", {
      p_kind: kind,
      p_label: label || `نسخة ${kindLabels[kind]}`,
    });
    setBusy(null);
    if (rpcError) {
      setError(rpcError.message);
      return;
    }
    setNotice(`أُنشئت نسخة احتياطية (${data}).`);
    setLabel("");
    await load();
  }

  async function restore(id: string) {
    if (confirmText.trim() !== "تأكيد") {
      setError("اكتب كلمة «تأكيد» قبل الاسترجاع.");
      return;
    }
    setBusy(id);
    setError(null);
    const { error: rpcError, data } = await supabase.rpc("restore_backup", { p_id: id });
    setBusy(null);
    if (rpcError) {
      setError(rpcError.message);
      return;
    }
    setNotice(`تم استرجاع ${data} عنصرًا من النسخة. سُجّلت العملية في سجل التدقيق.`);
    setPendingId(null);
    setConfirmText("");
    await load();
  }

  async function restoreHistory(row: HistoryRow) {
    if (confirmText.trim() !== "تأكيد") {
      setError("اكتب كلمة «تأكيد» قبل الاسترجاع.");
      return;
    }
    setBusy(`h-${row.id}`);
    const { error: rpcError } = await supabase.rpc("restore_app_setting", { p_history_id: row.id });
    setBusy(null);
    if (rpcError) {
      setError(rpcError.message);
      return;
    }
    setNotice(`أُعيد «${row.key}» إلى القيمة السابقة.`);
    setConfirmText("");
    await load();
  }

  return (
    <div className="space-y-4">
      <PageHead
        title="النسخ الاحتياطي واسترجاع البيانات"
        sub="نسخ الإعدادات والمزايا والباقات والمحتوى، واسترجاع أي نسخة بتأكيد صريح."
      />

      {notice ? <Notice tone="success">{notice}</Notice> : null}
      {error ? <Notice tone="error">{error}</Notice> : null}

      <Panel title="إنشاء نسخة">
        <div className="grid gap-3 p-4 sm:grid-cols-[220px_1fr_auto] sm:items-end">
          <Field label="النوع">
            <select value={kind} onChange={(e) => setKind(e.target.value)} className={inputClass}>
              {Object.entries(kindLabels).map(([value, text]) => (
                <option key={value} value={value}>
                  {text}
                </option>
              ))}
            </select>
          </Field>
          <Field label="التسمية">
            <input value={label} onChange={(e) => setLabel(e.target.value)} placeholder="نسخة قبل التحديث" className={inputClass} />
          </Field>
          <Btn icon="save" onClick={() => void createBackup()} disabled={busy === "create"}>
            {busy === "create" ? "جارٍ الإنشاء…" : "إنشاء نسخة"}
          </Btn>
        </div>
      </Panel>

      <Panel title="التأكيد مطلوب للعمليات الحساسة">
        <div className="p-4">
          <Field label="اكتب «تأكيد» لتفعيل أزرار الاسترجاع">
            <input value={confirmText} onChange={(e) => setConfirmText(e.target.value)} className={`${inputClass} max-w-[220px]`} />
          </Field>
        </div>
      </Panel>

      <Panel title="النسخ المحفوظة" desc="الاسترجاع يعيد القيم المحفوظة ويسجّل العملية إداريًا.">
        {loading ? (
          <Spinner />
        ) : backups.length === 0 ? (
          <p className="p-4 text-[13px] text-outline">لا نسخ بعد.</p>
        ) : (
          <ul className="divide-y divide-surface-high">
            {backups.map((backup) => (
              <li key={backup.id} className="px-4 py-3">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="rounded-full bg-brand-soft px-2 py-0.5 text-[11px] font-bold text-brand">
                    {kindLabels[backup.kind] ?? backup.kind}
                  </span>
                  <p className="flex-1 text-[13px] font-bold text-ink">{backup.label}</p>
                  <span className="text-[11px] text-outline">{backup.item_count} عنصرًا</span>
                  <span className="text-[11px] text-outline">{String(backup.created_at).slice(0, 16).replace("T", " ")}</span>
                  {pendingId === backup.id ? (
                    <div className="flex gap-1">
                      <Btn onClick={() => void restore(backup.id)} disabled={busy === backup.id} icon="check">
                        {busy === backup.id ? "…" : "تأكيد الاسترجاع"}
                      </Btn>
                      <Btn variant="ghost" onClick={() => setPendingId(null)}>
                        إلغاء
                      </Btn>
                    </div>
                  ) : (
                    <Btn variant="ghost" onClick={() => setPendingId(backup.id)}>
                      استرجاع
                    </Btn>
                  )}
                </div>
                {backup.created_by ? <p className="mt-1 text-[10px] text-outline">أنشأها {backup.created_by}</p> : null}
              </li>
            ))}
          </ul>
        )}
      </Panel>

      <Panel title="سجل تغييرات الإعدادات" desc="يمكن إرجاع أي قيمة إعداد سابقة.">
        {history.length === 0 ? (
          <p className="p-4 text-[13px] text-outline">لا تغييرات مسجّلة بعد.</p>
        ) : (
          <ul className="divide-y divide-surface-high">
            {history.map((row) => (
              <li key={row.id} className="flex flex-wrap items-center gap-2 px-4 py-2.5">
                <span className="w-[190px] text-[11px] text-outline" dir="ltr">{row.key}</span>
                <span className="flex-1 truncate text-[12px] text-muted" dir="ltr">{JSON.stringify(row.value)}</span>
                <span className="text-[10px] text-outline">{String(row.changed_at).slice(0, 16).replace("T", " ")}</span>
                <Btn variant="ghost" onClick={() => void restoreHistory(row)} disabled={busy === `h-${row.id}`}>
                  إرجاع
                </Btn>
              </li>
            ))}
          </ul>
        )}
      </Panel>
    </div>
  );
}
