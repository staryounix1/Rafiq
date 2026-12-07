"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { Btn, Field, Notice, PageHead, Panel, Spinner, inputClass } from "@/components/admin/ui";
import { ResourcePage } from "@/components/admin/resource-page";
import { supabase, supabaseConfigured } from "@/lib/supabase";

type Setting = { key: string; label: string; value: unknown; updated_by: string | null; updated_at: string };

const pointKeys = ["points.per_lesson", "points.pass_percent", "points.streak_bonus"];

export default function PointsPage() {
  const [settings, setSettings] = useState<Setting[]>([]);
  const [drafts, setDrafts] = useState<Record<string, string>>({});
  const [loading, setLoading] = useState(true);
  const [notice, setNotice] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState<string | null>(null);

  const load = useCallback(async () => {
    if (!supabaseConfigured) {
      setLoading(false);
      return;
    }
    const { data, error: loadError } = await supabase.from("app_settings").select("*").in("key", pointKeys);
    if (loadError) setError(loadError.message);
    setSettings((data ?? []) as Setting[]);
    setLoading(false);
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  async function save(key: string) {
    const value = drafts[key];
    if (value === undefined || value === "") return;
    setBusy(key);
    const { error: rpcError } = await supabase.rpc("save_app_setting", {
      p_key: key,
      p_value: Number(value),
    });
    setBusy(null);
    if (rpcError) {
      setError(rpcError.message);
      return;
    }
    setNotice("حُفظت قيم النقاط، وتُستخدم كقيم موصى بها للدروس الجديدة.");
    setDrafts((prev) => {
      const next = { ...prev };
      delete next[key];
      return next;
    });
    await load();
  }

  return (
    <div className="space-y-4">
      <PageHead
        title="النقاط والباقات والمكافآت"
        sub="قيم النقاط الافتراضية، كتالوج المكافآت، والباقات التجارية إن اعتُمدت."
        action={
          <Link href="/admin/experience" className="inline-flex min-h-[38px] items-center rounded-md border border-surface-high px-3 text-[13px] font-bold text-muted">
            إعدادات الدرس
          </Link>
        }
      />

      {notice ? <Notice tone="success">{notice}</Notice> : null}
      {error ? <Notice tone="error">{error}</Notice> : null}

      <Panel title="القيم الافتراضية للنقاط">
        {loading ? (
          <Spinner />
        ) : (
          <div className="grid gap-3 p-4 sm:grid-cols-3">
            {settings.map((setting) => (
              <div key={setting.key} className="rounded-lg border border-surface-high p-3">
                <Field label={setting.label} hint={setting.key}>
                  <input
                    type="number"
                    value={drafts[setting.key] ?? String(setting.value ?? "")}
                    onChange={(e) => setDrafts((prev) => ({ ...prev, [setting.key]: e.target.value }))}
                    className={inputClass}
                  />
                </Field>
                <div className="mt-2 flex items-center justify-between">
                  <span className="text-[10px] text-outline">{String(setting.updated_at ?? "").slice(0, 10)}</span>
                  <Btn variant="ghost" onClick={() => void save(setting.key)} disabled={busy === setting.key}>
                    حفظ
                  </Btn>
                </div>
              </div>
            ))}
          </div>
        )}
      </Panel>

      <ResourcePage
        table="rewards_catalog"
        title="كتالوج المكافآت"
        sub="أوسمة ومكافآت تُمنح للتلاميذ حسب النقاط."
        singular="مكافأة"
        addLabel="مكافأة جديدة"
        order={{ column: "points", ascending: true }}
        searchKeys={["label", "description"]}
        columns={[
          { key: "label", label: "المكافأة", render: (r) => <span className="font-bold text-ink">{r.label}</span> },
          { key: "kind", label: "النوع", render: (r) => ({ badge: "وسام", avatar: "صورة", streak: "سلسلة", coupon: "قسيمة" } as Record<string, string>)[r.kind] ?? r.kind },
          { key: "points", label: "النقاط" },
          {
            key: "active",
            label: "الحالة",
            render: (r) => (
              <span className={`rounded-full px-2 py-0.5 text-[11px] font-bold ${r.active ? "bg-success-soft text-success-ink" : "bg-surface-low text-outline"}`}>
                {r.active ? "مفعّلة" : "موقوفة"}
              </span>
            ),
          },
        ]}
        fields={[
          { name: "label", label: "اسم المكافأة", type: "text", required: true },
          { name: "description", label: "الوصف", type: "text", span: 2 },
          { name: "points", label: "تكلفة النقاط", type: "number", defaultValue: 0 },
          {
            name: "kind",
            label: "النوع",
            type: "select",
            defaultValue: "badge",
            options: [
              { value: "badge", label: "وسام" },
              { value: "avatar", label: "صورة" },
              { value: "streak", label: "سلسلة" },
              { value: "coupon", label: "قسيمة" },
            ],
          },
          { name: "active", label: "مفعّلة", type: "switch", defaultValue: true },
        ]}
      />

      <ResourcePage
        table="plans"
        title="الباقات والاشتراكات"
        sub="تظهر الباقات المفعّلة في التطبيق عند اعتماد الاشتراكات."
        singular="باقة"
        addLabel="باقة جديدة"
        order={{ column: "price", ascending: true }}
        columns={[
          { key: "name", label: "الباقة", render: (r) => <span className="font-bold text-ink">{r.name}</span> },
          { key: "price", label: "الثمن", render: (r) => `${Number(r.price)} ${r.currency}` },
          { key: "billing", label: "الدورة", render: (r) => ({ monthly: "شهري", yearly: "سنوي", once: "مرة واحدة" } as Record<string, string>)[r.billing] ?? r.billing },
          {
            key: "features",
            label: "المزايا",
            render: (r) => <span className="text-[11px] text-outline">{Array.isArray(r.features) ? r.features.join(" · ") : "—"}</span>,
          },
          {
            key: "active",
            label: "الحالة",
            render: (r) => (
              <span className={`rounded-full px-2 py-0.5 text-[11px] font-bold ${r.active ? "bg-success-soft text-success-ink" : "bg-surface-low text-outline"}`}>
                {r.active ? "معروضة" : "مخفية"}
              </span>
            ),
          },
        ]}
        fields={[
          { name: "name", label: "اسم الباقة", type: "text", required: true },
          { name: "key", label: "المفتاح", type: "text", required: true, hint: "حروف لاتينية" },
          { name: "price", label: "الثمن", type: "number", defaultValue: 0 },
          {
            name: "currency",
            label: "العملة",
            type: "select",
            defaultValue: "MAD",
            options: [
              { value: "MAD", label: "درهم" },
              { value: "USD", label: "دولار" },
              { value: "EUR", label: "يورو" },
            ],
          },
          {
            name: "billing",
            label: "الدورة",
            type: "select",
            defaultValue: "monthly",
            options: [
              { value: "monthly", label: "شهري" },
              { value: "yearly", label: "سنوي" },
              { value: "once", label: "مرة واحدة" },
            ],
          },
          { name: "active", label: "معروضة", type: "switch", defaultValue: true },
        ]}
      />
    </div>
  );
}
