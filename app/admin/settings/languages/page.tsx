"use client";

import { useCallback, useEffect, useState } from "react";
import { Btn, Field, Notice, PageHead, Panel, Spinner, Toggle, inputClass } from "@/components/admin/ui";
import { supabase, supabaseConfigured } from "@/lib/supabase";

type Locale = {
  code: string;
  name: string;
  native_name: string;
  direction: "rtl" | "ltr";
  enabled: boolean;
  is_default: boolean;
  completion: number;
};

type Translation = { id: string; locale: string; key: string; value: string };

const starterKeys = [
  "app.name",
  "app.tagline",
  "home.greeting",
  "lesson.start",
  "lesson.next",
  "lesson.correct",
  "lesson.wrong",
  "quiz.result",
  "report.weekly",
  "account.suspended",
];

export default function LanguagesPage() {
  const [locales, setLocales] = useState<Locale[]>([]);
  const [translations, setTranslations] = useState<Translation[]>([]);
  const [locale, setLocale] = useState("ar");
  const [drafts, setDrafts] = useState<Record<string, string>>({});
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [newKey, setNewKey] = useState("");

  const load = useCallback(async (target: string) => {
    if (!supabaseConfigured) {
      setLoading(false);
      return;
    }
    const [l, t] = await Promise.all([
      supabase.from("locales").select("*").order("code"),
      supabase.from("translations").select("id,locale,key,value").eq("locale", target),
    ]);
    if (l.error) setError(l.error.message);
    setLocales((l.data ?? []) as Locale[]);
    setTranslations((t.data ?? []) as Translation[]);
    setLoading(false);
  }, []);

  useEffect(() => {
    void load(locale);
  }, [locale, load]);

  async function toggleLocale(item: Locale, enabled: boolean) {
    setBusy(item.code);
    const { error: updateError } = await supabase.from("locales").update({ enabled }).eq("code", item.code);
    setBusy(null);
    if (updateError) {
      setError(updateError.message);
      return;
    }
    setNotice(`حُدِّثت لغة ${item.native_name}.`);
    await load(locale);
  }

  async function makeDefault(item: Locale) {
    setBusy(item.code);
    setError(null);
    const { error: clearError } = await supabase.from("locales").update({ is_default: false }).eq("is_default", true);
    if (clearError) {
      setBusy(null);
      setError(clearError.message);
      return;
    }
    const { error: setError2 } = await supabase
      .from("locales")
      .update({ is_default: true, enabled: true })
      .eq("code", item.code);
    if (setError2) {
      setBusy(null);
      setError(setError2.message);
      return;
    }
    await supabase.rpc("save_app_setting", { p_key: "app.default_locale", p_value: item.code }).then(({ error: rpcError }) => {
      if (rpcError) setError(rpcError.message);
    });
    setBusy(null);
    setNotice(`${item.native_name} أصبحت اللغة الافتراضية، واتجاه الواجهة ${item.direction === "rtl" ? "من اليمين" : "من اليسار"}.`);
    await load(locale);
  }

  async function saveTranslation(key: string) {
    const value = (drafts[key] ?? "").trim();
    if (!value) return;
    setBusy(key);
    const { error: upsertError } = await supabase
      .from("translations")
      .upsert({ locale, key, value }, { onConflict: "locale,key" });
    setBusy(null);
    if (upsertError) {
      setError(upsertError.message);
      return;
    }
    setNotice(`حُفظت ترجمة «${key}».`);
    await load(locale);
    const row = translations.find((t) => t.key === key);
    if (row) setDrafts((prev) => ({ ...prev, [key]: value }));
  }

  const keys = [...new Set([...starterKeys, ...translations.map((t) => t.key)])];

  return (
    <div className="space-y-4">
      <PageHead
        title="اللغات والترجمات"
        sub="تفعيل لغة يضيفها للاختيار في التطبيق، واللغة الافتراضية تحدد اتجاه الواجهة."
      />

      {notice ? <Notice tone="success">{notice}</Notice> : null}
      {error ? <Notice tone="error">{error}</Notice> : null}

      {loading ? (
        <Spinner />
      ) : (
        <>
          <Panel title="اللغات">
            <ul className="divide-y divide-surface-high">
              {locales.map((item) => (
                <li key={item.code} className="flex flex-wrap items-center gap-3 px-4 py-3">
                  <span className="flex h-9 w-9 items-center justify-center rounded-full bg-brand-soft text-[12px] font-bold text-brand">
                    {item.code.toUpperCase()}
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="text-[13px] font-bold text-ink">{item.native_name}</p>
                    <p className="text-[11px] text-outline">
                      {item.name} · {item.direction === "rtl" ? "من اليمين إلى اليسار" : "من اليسار إلى اليمين"} · إنجاز {item.completion}%
                    </p>
                  </div>
                  {item.is_default ? (
                    <span className="rounded-full bg-brand text-white px-2 py-0.5 text-[11px] font-bold">افتراضية</span>
                  ) : (
                    <button
                      type="button"
                      onClick={() => void makeDefault(item)}
                      disabled={busy === item.code}
                      className="rounded-md border border-surface-high px-2.5 py-1.5 text-[11px] font-bold text-muted"
                    >
                      اجعلها افتراضية
                    </button>
                  )}
                  <Toggle label={item.enabled ? "مفعّلة" : "موقوفة"} checked={item.enabled} onChange={(v) => void toggleLocale(item, v)} />
                </li>
              ))}
            </ul>
          </Panel>

          <Panel title="الترجمات" desc="اختر اللغة ثم عدّل النصوص. المفتاح نفسه يُستعمل في كل اللغات.">
            <div className="space-y-3 p-4">
              <div className="flex flex-wrap items-end gap-2">
                <Field label="اللغة" className="w-[220px]">
                  <select value={locale} onChange={(e) => { setLocale(e.target.value); setDrafts({}); }} className={inputClass}>
                    {locales.map((item) => (
                      <option key={item.code} value={item.code}>
                        {item.native_name}
                      </option>
                    ))}
                  </select>
                </Field>
                <Field label="مفتاح جديد" className="flex-1">
                  <input
                    value={newKey}
                    onChange={(e) => setNewKey(e.target.value)}
                    placeholder="screen.title"
                    dir="ltr"
                    className={inputClass}
                  />
                </Field>
                <Btn
                  icon="plus"
                  onClick={() => {
                    if (!newKey.trim()) return;
                    setDrafts((prev) => ({ ...prev, [newKey.trim()]: prev[newKey.trim()] ?? "" }));
                    setNewKey("");
                  }}
                >
                  إضافة
                </Btn>
              </div>

              <div className="space-y-2">
                {keys
                  .filter((key) => key in drafts || translations.some((t) => t.key === key) || starterKeys.includes(key))
                  .map((key) => {
                    const row = translations.find((t) => t.key === key);
                    return (
                      <div key={key} className="flex flex-wrap items-center gap-2 rounded-md border border-surface-high p-2">
                        <span className="w-[190px] shrink-0 text-[11px] text-outline" dir="ltr">{key}</span>
                        <input
                          value={drafts[key] ?? row?.value ?? ""}
                          onChange={(e) => setDrafts((prev) => ({ ...prev, [key]: e.target.value }))}
                          placeholder="النص المترجم"
                          className={`${inputClass} flex-1`}
                          dir={locale === "ar" ? "rtl" : "ltr"}
                        />
                        <Btn variant="ghost" onClick={() => void saveTranslation(key)} disabled={busy === key}>
                          {busy === key ? "…" : "حفظ"}
                        </Btn>
                      </div>
                    );
                  })}
              </div>
              <p className="text-[11px] text-outline">
                النصوص المترجمة تُقرأ من التطبيق حسب اللغة المختارة؛ اللغة العربية تبقى المصدر الأساسي للنصوص الحالية.
              </p>
            </div>
          </Panel>
        </>
      )}
    </div>
  );
}
