"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { Icon } from "@/components/icon";
import { Btn, Field, Notice, PageHead, Panel, Spinner, Toggle, inputClass } from "@/components/admin/ui";
import { supabase, supabaseConfigured } from "@/lib/supabase";

type Setting = {
  key: string;
  category: string;
  label: string;
  description: string | null;
  value: unknown;
  is_public: boolean;
  is_secret: boolean;
  updated_at: string;
  updated_by: string | null;
};

const categoryMeta: Record<string, { title: string; desc: string }> = {
  general: { title: "الإعدادات العامة", desc: "هوية التطبيق واللغة الافتراضية." },
  texts: { title: "النصوص والرسائل", desc: "النصوص الظاهرة للمستخدمين." },
  accounts: { title: "إعدادات الحسابات", desc: "التسجيل، الدعوات، وحدود الأبناء." },
  points: { title: "النقاط والمكافآت", desc: "قيم النقاط الافتراضية وسلسلة التعلّم." },
  privacy: { title: "الخصوصية والأمان", desc: "الاحتفاظ بالبيانات والحد الأدنى للسن." },
  policies: { title: "سياسات الاستخدام", desc: "روابط الشروط والخصوصية." },
  services: { title: "الخدمات والاتصالات", desc: "الدعم وحالة الخدمات ومزود الرسائل." },
  notifications: { title: "الإشعارات والتنبيهات", desc: "القناة الافتراضية وساعات الهدوء." },
  backup: { title: "النسخ الاحتياطي", desc: "الجدول وعدد النسخ المحفوظة." },
};

function valueToText(value: unknown): string {
  if (value === null || value === undefined) return "";
  if (typeof value === "string") return value;
  return JSON.stringify(value);
}

export default function SettingsPage() {
  const [settings, setSettings] = useState<Setting[]>([]);
  const [drafts, setDrafts] = useState<Record<string, string>>({});
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [busy, setBusy] = useState<string | null>(null);

  const load = useCallback(async () => {
    if (!supabaseConfigured) {
      setLoading(false);
      return;
    }
    const { data, error: loadError } = await supabase.from("app_settings").select("*").order("category").order("key");
    if (loadError) setError(loadError.message);
    setSettings((data ?? []) as Setting[]);
    setLoading(false);
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const grouped = useMemo(() => {
    const map = new Map<string, Setting[]>();
    settings.forEach((s) => {
      const list = map.get(s.category) ?? [];
      list.push(s);
      map.set(s.category, list);
    });
    return [...map.entries()];
  }, [settings]);

  function draftFor(setting: Setting) {
    return drafts[setting.key] ?? valueToText(setting.value);
  }

  function parseValue(setting: Setting, raw: string): unknown {
    const current = setting.value;
    if (typeof current === "boolean") return raw === "true";
    if (typeof current === "number") return Number(raw) || 0;
    return raw;
  }

  async function save(setting: Setting) {
    const raw = draftFor(setting).trim();
    setBusy(setting.key);
    setError(null);
    const { error: rpcError } = await supabase.rpc("save_app_setting", {
      p_key: setting.key,
      p_value: parseValue(setting, raw),
    });
    setBusy(null);
    if (rpcError) {
      setError(`تعذّر حفظ «${setting.label}»: ${rpcError.message}`);
      return;
    }
    setNotice(`حُفظ «${setting.label}» وسيظهر التغيير في التطبيق مباشرة.`);
    setDrafts((prev) => {
      const next = { ...prev };
      delete next[setting.key];
      return next;
    });
    await load();
  }

  return (
    <div className="space-y-4">
      <PageHead
        title="إعدادات التطبيق العامة"
        sub="كل قيمة هنا تُحفظ في قاعدة البيانات وتُقرأ من التطبيق عند التشغيل."
        action={
          <Link href="/admin/settings/backups" className="inline-flex min-h-[38px] items-center gap-1 rounded-md border border-surface-high px-3 text-[13px] font-bold text-muted">
            <Icon name="save" className="h-4 w-4" /> النسخ الاحتياطي
          </Link>
        }
      />

      {notice ? <Notice tone="success">{notice}</Notice> : null}
      {error ? <Notice tone="error">{error}</Notice> : null}

      <div className="flex flex-wrap gap-2">
        <Link href="/admin/settings/languages" className="rounded-md border border-surface-high bg-white px-3 py-2 text-[12px] font-bold text-muted">
          اللغات والترجمات
        </Link>
        <Link href="/admin/settings/points" className="rounded-md border border-surface-high bg-white px-3 py-2 text-[12px] font-bold text-muted">
          النقاط والباقات والمكافآت
        </Link>
        <Link href="/admin/releases" className="rounded-md border border-surface-high bg-white px-3 py-2 text-[12px] font-bold text-muted">
          المزايا والإصدارات
        </Link>
        <Link href="/admin/security" className="rounded-md border border-surface-high bg-white px-3 py-2 text-[12px] font-bold text-muted">
          الأمان والسجلات
        </Link>
      </div>

      {loading ? (
        <Spinner />
      ) : (
        <div className="grid gap-4 lg:grid-cols-2">
          {grouped.map(([category, list]) => {
            const meta = categoryMeta[category] ?? { title: category, desc: "" };
            return (
              <Panel key={category} title={meta.title} desc={meta.desc}>
                <div className="space-y-3 p-4">
                  {list.map((setting) => (
                    <div key={setting.key} className="rounded-lg border border-surface-high p-3">
                      <div className="mb-1 flex items-center justify-between gap-2">
                        <p className="text-[13px] font-bold text-ink">{setting.label}</p>
                        <span className="text-[10px] text-outline" dir="ltr">{setting.key}</span>
                      </div>
                      {setting.description ? <p className="mb-2 text-[11px] text-outline">{setting.description}</p> : null}
                      <div className="flex flex-wrap items-center gap-2">
                        {typeof setting.value === "boolean" ? (
                          <Toggle
                            label={draftFor(setting) === "true" ? "مفعّل" : "معطّل"}
                            checked={draftFor(setting) === "true"}
                            onChange={(v) => setDrafts((prev) => ({ ...prev, [setting.key]: String(v) }))}
                          />
                        ) : typeof setting.value === "number" ? (
                          <input
                            type="number"
                            value={draftFor(setting)}
                            onChange={(e) => setDrafts((prev) => ({ ...prev, [setting.key]: e.target.value }))}
                            className={`${inputClass} max-w-[160px]`}
                          />
                        ) : (
                          <input
                            value={draftFor(setting)}
                            onChange={(e) => setDrafts((prev) => ({ ...prev, [setting.key]: e.target.value }))}
                            className={`${inputClass} flex-1`}
                            dir={setting.key.includes("email") || setting.key.includes("url") || setting.key.includes("phone") ? "ltr" : undefined}
                          />
                        )}
                        <Btn onClick={() => void save(setting)} disabled={busy === setting.key} icon="check">
                          {busy === setting.key ? "…" : "حفظ"}
                        </Btn>
                      </div>
                      <p className="mt-1 text-[10px] text-outline">
                        آخر تعديل: {String(setting.updated_at ?? "").slice(0, 10)} {setting.updated_by ? `· ${setting.updated_by}` : ""}
                      </p>
                    </div>
                  ))}
                </div>
              </Panel>
            );
          })}
        </div>
      )}

      <Panel title="مبدأ أقل صلاحية">
        <p className="px-4 py-3 text-[12.5px] leading-7 text-muted">
          الإعدادات الحساسة (الخصوصية، السياسات، النسخ الاحتياطي) تبقى ظاهرة لمالك التطبيق فقط عبر سياسات RLS؛ أي حساب إداري إضافي مستقبلًا
          يُمنح صلاحية محددة بدل صلاحية المالك الكاملة.
        </p>
      </Panel>
    </div>
  );
}
