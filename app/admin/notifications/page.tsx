"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { Btn, Field, Notice, PageHead, Panel, Spinner, inputClass } from "@/components/admin/ui";
import { Icon } from "@/components/icon";
import { supabase, supabaseConfigured } from "@/lib/supabase";

type Notification = {
  id: string;
  title: string;
  body: string;
  audience: "all" | "parents" | "students" | "teachers";
  status: "draft" | "scheduled" | "sent" | "failed";
  sent_at: string | null;
  recipients: number;
  delivered: number;
  failed: number;
  created_at: string;
};

type Delivery = { id: number; recipient_type: string; recipient_name: string; status: string };

type Template = { id: string; key: string; name: string; title: string; body: string; audience: string; channel: string; active: boolean };

const audienceLabels: Record<string, string> = {
  all: "الجميع",
  parents: "الآباء والأمهات",
  students: "التلاميذ",
  teachers: "الأساتذة",
};

const statusMeta: Record<string, { label: string; cls: string }> = {
  draft: { label: "مسودة", cls: "bg-surface-low text-outline" },
  scheduled: { label: "مجدول", cls: "bg-amber-soft text-amber-deep" },
  sent: { label: "أُرسل", cls: "bg-success-soft text-success-ink" },
  failed: { label: "فشل", cls: "bg-danger-soft text-danger-ink" },
};

export default function NotificationsPage() {
  const [items, setItems] = useState<Notification[]>([]);
  const [templates, setTemplates] = useState<Template[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [open, setOpen] = useState<string | null>(null);
  const [deliveries, setDeliveries] = useState<Record<string, Delivery[]>>({});
  const [form, setForm] = useState({ title: "", body: "", audience: "all", template: "" });

  const load = useCallback(async () => {
    setLoading(true);
    const [n, t] = await Promise.all([
      supabase.from("notifications").select("*").order("created_at", { ascending: false }),
      supabase.from("notification_templates").select("*").eq("active", true).order("name"),
    ]);
    if (n.error) setError(n.error.message);
    setItems((n.data ?? []) as Notification[]);
    setTemplates((t.data ?? []) as Template[]);
    setLoading(false);
  }, []);

  useEffect(() => {
    if (!supabaseConfigured) {
      setLoading(false);
      return;
    }
    void load();
  }, [load]);

  const counts = useMemo(() => {
    return {
      sent: items.filter((i) => i.status === "sent").length,
      drafts: items.filter((i) => i.status === "draft").length,
      reach: items.reduce((n, i) => n + (i.delivered ?? 0), 0),
    };
  }, [items]);

  function applyTemplate(id: string) {
    const template = templates.find((t) => t.id === id);
    setForm((prev) => ({
      ...prev,
      template: id,
      title: template?.title ?? prev.title,
      body: template?.body ?? prev.body,
      audience: template?.audience ?? prev.audience,
    }));
    setNotice(null);
  }

  async function createNotification(sendNow: boolean) {
    if (!form.title.trim() || !form.body.trim()) {
      setError("العنوان والنص مطلوبان.");
      return;
    }
    setBusy(sendNow ? "send-new" : "draft");
    setError(null);
    const { data, error: insertError } = await supabase
      .from("notifications")
      .insert({
        title: form.title.trim(),
        body: form.body.trim(),
        audience: form.audience,
        template_id: form.template || null,
        status: "draft",
      })
      .select("id")
      .single();
    if (insertError) {
      setBusy(null);
      setError(insertError.message);
      return;
    }
    if (sendNow) {
      const { error: rpcError, data: total } = await supabase.rpc("dispatch_notification", { p_id: data.id });
      setBusy(null);
      if (rpcError) {
        setError(`حُفظت كمسودة لكن فشل الإرسال: ${rpcError.message}`);
      } else {
        setNotice(`أُرسل الإشعار إلى ${total} مستلمًا فعليًا.`);
      }
    } else {
      setBusy(null);
      setNotice("حُفظ الإشعار كمسودة، ويمكن إرساله لاحقًا.");
    }
    setForm({ title: "", body: "", audience: "all", template: "" });
    await load();
  }

  async function dispatch(item: Notification) {
    setBusy(item.id);
    setError(null);
    const { data, error: rpcError } = await supabase.rpc("dispatch_notification", { p_id: item.id });
    setBusy(null);
    if (rpcError) {
      setError(rpcError.message);
      return;
    }
    setNotice(`أُرسل «${item.title}» إلى ${data} مستلمًا، وسيظهر في منصاتهم.`);
    await load();
  }

  async function remove(id: string) {
    setBusy(id);
    const { error: deleteError } = await supabase.from("notifications").delete().eq("id", id);
    setBusy(null);
    if (deleteError) {
      setError(deleteError.message);
      return;
    }
    setItems((list) => list.filter((i) => i.id !== id));
    setNotice("حُذف الإشعار وسجل مستلميه.");
  }

  async function toggleDeliveries(item: Notification) {
    if (open === item.id) {
      setOpen(null);
      return;
    }
    setOpen(item.id);
    if (deliveries[item.id]) return;
    const { data, error: loadError } = await supabase
      .from("notification_deliveries")
      .select("id,recipient_type,recipient_name,status")
      .eq("notification_id", item.id)
      .order("id")
      .limit(100);
    if (!loadError) setDeliveries((prev) => ({ ...prev, [item.id]: (data ?? []) as Delivery[] }));
  }

  return (
    <div className="space-y-4">
      <PageHead
        title="الإشعارات والرسائل"
        sub="إرسال إعلانات عامة أو لفئة محددة، ومتابعة وصولها إلى حسابات المنصات."
        action={
          <a href="/admin/notifications/templates" className="inline-flex min-h-[38px] items-center rounded-md border border-surface-high px-3 text-[13px] font-bold text-muted">
            إدارة القوالب
          </a>
        }
      />

      {notice ? <Notice tone="success">{notice}</Notice> : null}
      {error ? <Notice tone="error">{error}</Notice> : null}

      <div className="grid grid-cols-3 gap-3">
        {[
          ["أُرسل", counts.sent],
          ["مسودات", counts.drafts],
          ["رسائل وُصلت", counts.reach],
        ].map(([label, value]) => (
          <div key={String(label)} className="rounded-lg border border-surface-high bg-white p-3">
            <p className="text-[11px] font-bold text-outline">{label}</p>
            <p className="font-display text-[22px] font-bold text-brand">{value}</p>
          </div>
        ))}
      </div>

      <div className="grid gap-4 lg:grid-cols-[1fr_1.2fr]">
        <Panel title="إنشاء إعلان أو إشعار" desc="اختر قالبًا أو اكتب الرسالة، ثم أرسل الآن أو احفظها مسودة.">
          <div className="grid gap-3 p-4">
            <Field label="قالب جاهز" hint="يملأ العنوان والنص والفئة تلقائيًا">
              <select value={form.template} onChange={(e) => applyTemplate(e.target.value)} className={inputClass}>
                <option value="">— بدون قالب —</option>
                {templates.map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.name}
                  </option>
                ))}
              </select>
            </Field>
            <Field label="العنوان">
              <input value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} className={inputClass} />
            </Field>
            <Field label="النص">
              <textarea rows={4} value={form.body} onChange={(e) => setForm({ ...form, body: e.target.value })} className={inputClass} />
            </Field>
            <Field label="الفئة المستهدفة" hint="يُحدَّد المستلمون من الحسابات النشطة فقط">
              <select value={form.audience} onChange={(e) => setForm({ ...form, audience: e.target.value })} className={inputClass}>
                {Object.entries(audienceLabels).map(([value, label]) => (
                  <option key={value} value={value}>
                    {label}
                  </option>
                ))}
              </select>
            </Field>
            <div className="flex flex-wrap gap-2">
              <Btn onClick={() => void createNotification(true)} disabled={Boolean(busy)} icon="send">
                {busy === "send-new" ? "جارٍ الإرسال…" : "إرسال الآن"}
              </Btn>
              <Btn variant="ghost" onClick={() => void createNotification(false)} disabled={Boolean(busy)} icon="save">
                حفظ كمسودة
              </Btn>
            </div>
          </div>
        </Panel>

        <Panel title="الإشعارات" desc={`${items.length} إشعارًا`}>
          {loading ? (
            <Spinner />
          ) : items.length === 0 ? (
            <p className="p-4 text-[13px] text-outline">لا إشعارات بعد.</p>
          ) : (
            <ul className="divide-y divide-surface-high">
              {items.map((item) => {
                const meta = statusMeta[item.status] ?? statusMeta.draft;
                return (
                  <li key={item.id} className="px-4 py-3">
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <div className="min-w-0 flex-1">
                        <p className="text-[13px] font-bold text-ink">{item.title}</p>
                        <p className="mt-0.5 line-clamp-2 text-[12px] leading-6 text-outline">{item.body}</p>
                        <div className="mt-1 flex flex-wrap items-center gap-2 text-[11px] text-outline">
                          <span className={`rounded-full px-2 py-0.5 font-bold ${meta.cls}`}>{meta.label}</span>
                          <span>{audienceLabels[item.audience] ?? item.audience}</span>
                          {item.status === "sent" ? (
                            <span>
                              {item.delivered}/{item.recipients} مُستلِم
                            </span>
                          ) : null}
                          <span>{String(item.created_at).slice(0, 10)}</span>
                        </div>
                      </div>
                      <div className="flex shrink-0 flex-wrap gap-1">
                        {item.status !== "sent" ? (
                          <button
                            type="button"
                            onClick={() => void dispatch(item)}
                            disabled={busy === item.id}
                            className="inline-flex items-center gap-1 rounded-md bg-brand px-2.5 py-1.5 text-[11px] font-bold text-white disabled:opacity-50"
                          >
                            <Icon name="send" className="h-3.5 w-3.5" />
                            إرسال
                          </button>
                        ) : null}
                        <button
                          type="button"
                          onClick={() => void toggleDeliveries(item)}
                          className="rounded-md border border-surface-high px-2.5 py-1.5 text-[11px] font-bold text-muted"
                        >
                          المستلمون
                        </button>
                        <button
                          type="button"
                          onClick={() => void remove(item.id)}
                          className="rounded-md border border-danger-soft px-2.5 py-1.5 text-[11px] font-bold text-danger-ink"
                        >
                          حذف
                        </button>
                      </div>
                    </div>
                    {open === item.id ? (
                      <div className="mt-2 rounded-md bg-surface-low p-2">
                        {deliveries[item.id]?.length ? (
                          <ul className="grid gap-1 sm:grid-cols-2">
                            {deliveries[item.id].map((d) => (
                              <li key={d.id} className="flex items-center justify-between gap-2 text-[11px] text-muted">
                                <span>{d.recipient_name}</span>
                                <span className="text-outline">
                                  {d.recipient_type === "parent" ? "ولي أمر" : d.recipient_type === "teacher" ? "أستاذ" : "تلميذ"} ·{" "}
                                  {d.status === "delivered" ? "وُصل" : d.status === "failed" ? "فشل" : "في الانتظار"}
                                </span>
                              </li>
                            ))}
                          </ul>
                        ) : (
                          <p className="text-[11px] text-outline">لا مستلمين بعد — أرسل الإشعار أولًا.</p>
                        )}
                      </div>
                    ) : null}
                  </li>
                );
              })}
            </ul>
          )}
        </Panel>
      </div>
    </div>
  );
}
