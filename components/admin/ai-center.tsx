"use client";

import { Suspense, useEffect, useMemo, useState } from "react";
import {
  AgentChat,
  AI_CONFIG_EVENT,
  allProviderOptions,
  defaultModelFor,
  enabledProviderOptions,
  getManualProvider,
  isAiProvider,
  keyStorageKey,
  modelOptionsFor,
  normalizeModelId,
  providerInfo,
  saveAiChoice,
  saveAvailableModels,
  useAvailableModels,
  type AiProvider,
} from "@/components/admin/agent-chat";
import { AiProviderManager } from "@/components/admin/ai-provider-manager";
import { supabase } from "@/lib/supabase";
import { Icon } from "@/components/icon";

const SERIF = "var(--font-quran), 'Amiri', 'Noto Naskh Arabic', Georgia, serif";
const PROVIDER_STORAGE = "rafiq_admin_ai_provider";
const modelStorageKey = (provider: string) => `rafiq_admin_model_${provider}`;

type CheckState =
  | { kind: "idle" }
  | { kind: "busy"; provider: AiProvider }
  | { kind: "ok"; provider: AiProvider; models: string[] }
  | { kind: "error"; provider: AiProvider; message: string };

function StepCard({
  id,
  number,
  title,
  subtitle,
  done,
  children,
}: {
  id: string;
  number: string;
  title: string;
  subtitle: string;
  done?: boolean;
  children: React.ReactNode;
}) {
  return (
    <li id={id} className="scroll-mt-24">
      <article className="rounded-[20px] border border-[#1F2529]/10 bg-white p-5 shadow-[0_18px_40px_-36px_rgba(16,32,26,0.55)] sm:p-7">
        <header className="flex items-start gap-4">
          <span
            aria-hidden
            className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-full border text-xl font-bold ${
              done
                ? "border-[#2F6F5E] bg-[#2F6F5E] text-white"
                : "border-[#2F6F5E]/30 bg-[#2F6F5E]/10 text-[#2F6F5E]"
            }`}
            style={{ fontFamily: SERIF }}
          >
            {done ? <Icon name="check" className="h-5 w-5" /> : number}
          </span>
          <div className="min-w-0">
            <h2 className="text-xl font-bold leading-snug text-[#10201A] sm:text-2xl" style={{ fontFamily: SERIF }}>
              {title}
            </h2>
            <p className="mt-1 text-sm leading-7 text-[#1F2529]/75">{subtitle}</p>
          </div>
        </header>
        <div className="mt-5">{children}</div>
      </article>
    </li>
  );
}

export function AiCenter({ preview = false }: { preview?: boolean }) {
  const [hydrated, setHydrated] = useState(false);
  const [provider, setProvider] = useState<AiProvider>("openai");
  const [keys, setKeys] = useState<Record<string, string>>({});
  const [model, setModel] = useState<string>(defaultModelFor("openai"));
  const [saved, setSaved] = useState<{ provider: AiProvider; model: string; hasKey: boolean } | null>(null);
  const [showKey, setShowKey] = useState(false);
  const [check, setCheck] = useState<CheckState>({ kind: "idle" });
  const [notice, setNotice] = useState<{ kind: "ok" | "error"; text: string } | null>(null);
  const [modelQuery, setModelQuery] = useState("");
  const [manualModel, setManualModel] = useState("");
  const [available, updateAvailable] = useAvailableModels();

  const apiKey = keys[provider] ?? "";
  const availableForProvider = available[provider] ?? [];
  const providerModels = useMemo(
    () => modelOptionsFor(provider, availableForProvider),
    [provider, availableForProvider],
  );
  const hasModelList =
    availableForProvider.length > 0 || Boolean(getManualProvider(provider)?.models.length);
  const filteredModels = useMemo(() => {
    const q = modelQuery.trim().toLowerCase();
    return q ? providerModels.filter((m) => `${m.id} ${m.label} ${m.hint}`.toLowerCase().includes(q)) : providerModels;
  }, [providerModels, modelQuery]);

  const keyReady = apiKey.trim().length > 0 || (hydrated && Boolean(saved?.hasKey));

  useEffect(() => {
    const load = () => {
      try {
        const loaded: Record<string, string> = {};
        for (const p of allProviderOptions()) {
          const stored = window.localStorage.getItem(keyStorageKey(p.id));
          if (stored) loaded[p.id] = stored;
        }
        setKeys(loaded);
        const storedProvider = window.localStorage.getItem(PROVIDER_STORAGE);
        const nextProvider: AiProvider = isAiProvider(storedProvider) ? storedProvider : "openai";
        setProvider(nextProvider);
        const storedModel = normalizeModelId(window.localStorage.getItem(modelStorageKey(nextProvider)) ?? "");
        const nextModel = storedModel || defaultModelFor(nextProvider);
        setModel(nextModel);
        setSaved({
          provider: nextProvider,
          model: nextModel,
          hasKey: Boolean(loaded[nextProvider]?.trim()),
        });
      } catch {
        /* storage disabled — settings still work for this visit */
      }
    };
    load();
    setHydrated(true);
    window.addEventListener(AI_CONFIG_EVENT, load);
    window.addEventListener("storage", load);
    return () => {
      window.removeEventListener(AI_CONFIG_EVENT, load);
      window.removeEventListener("storage", load);
    };
  }, []);

  const persistKey = (nextProvider: AiProvider, nextKey: string) => {
    try {
      const value = nextKey.trim();
      if (value) window.localStorage.setItem(keyStorageKey(nextProvider), value);
      else window.localStorage.removeItem(keyStorageKey(nextProvider));
    } catch {
      /* ignore */
    }
  };

  function chooseProvider(next: AiProvider) {
    if (next === provider) return;
    setProvider(next);
    setCheck({ kind: "idle" });
    setNotice(null);
    setModelQuery("");
    let stored: string | null = null;
    try {
      stored = window.localStorage.getItem(modelStorageKey(next));
    } catch {
      /* ignore */
    }
    const normalizedStored = normalizeModelId(stored ?? "");
    const options = modelOptionsFor(next, available[next]);
    setModel(
      normalizedStored && options.some((m) => m.id === normalizedStored)
        ? normalizedStored
        : (options[0]?.id ?? defaultModelFor(next)),
    );
  }

  function selectModel(nextModel: string) {
    const normalized = normalizeModelId(nextModel);
    if (!normalized) {
      setNotice({ kind: "error", text: "أدخل معرّف نموذج صالحاً أولاً." });
      return;
    }
    setModel(normalized);
    updateAvailable(provider, [...new Set([...(available[provider] ?? []), normalized])]);
    saveAiChoice(provider, normalized, apiKey.trim() || undefined);
    setSaved({ provider, model: normalized, hasKey: apiKey.trim().length > 0 || Boolean(saved?.hasKey) });
    setNotice({ kind: "ok", text: `حُفظ النموذج ${normalized} واختيار المزوّد تلقائياً.` });
  }

  function saveNow() {
    const normalized = normalizeModelId(model);
    if (!normalized) {
      setNotice({ kind: "error", text: "أدخل معرّف نموذج صالحاً أولاً." });
      return;
    }
    try {
      setModel(normalized);
      persistKey(provider, apiKey);
      saveAiChoice(provider, normalized, apiKey.trim() || undefined);
      setSaved({ provider, model: normalized, hasKey: apiKey.trim().length > 0 || Boolean(saved?.hasKey) });
      setNotice({ kind: "ok", text: "تم حفظ المفتاح والمزوّد والنموذج في هذا المتصفح." });
    } catch {
      setNotice({ kind: "error", text: "تعذّر الحفظ: المتصفح يمنع التخزين المحلي." });
    }
  }

  async function verifyKey() {
    const target = provider;
    const trimmed = apiKey.trim();
    const targetManual = getManualProvider(target);
    let storedKey = "";
    try {
      storedKey = window.localStorage.getItem(keyStorageKey(target))?.trim() ?? "";
    } catch {
      /* ignore */
    }
    const keyForCheck = trimmed || storedKey;
    setCheck({ kind: "busy", provider: target });
    setNotice(null);
    try {
      if (preview) {
        await new Promise((resolve) => window.setTimeout(resolve, 250));
        if (!keyForCheck || /invalid/i.test(keyForCheck)) {
          setCheck({
            kind: "error",
            provider: target,
            message: "المفتاح المدخل غير صالح (وضع المعاينة: أي مفتاح لا يحتوي كلمة invalid ينجح).",
          });
          return;
        }
        const mockModels = providerInfo(target).models.map((m) => m.id);
        saveAvailableModels(target, mockModels);
        const options = modelOptionsFor(target, mockModels);
        const current = normalizeModelId(model);
        const nextModel = options.some((m) => m.id === current) ? current : (options[0]?.id ?? defaultModelFor(target));
        if (keyForCheck) persistKey(target, keyForCheck);
        saveAiChoice(target, nextModel, keyForCheck || undefined);
        setModel(nextModel);
        setSaved({ provider: target, model: nextModel, hasKey: Boolean(keyForCheck) });
        setNotice({
          kind: "ok",
          text: `المفتاح يعمل وحُفظ تلقائياً، واخترنا ${nextModel} — يمكنك تغييره من الخطوة الثالثة.`,
        });
        setCheck({ kind: "ok", provider: target, models: mockModels });
        return;
      }
      const body: Record<string, unknown> = { action: "check_key", provider: target };
      if (keyForCheck) body.apiKey = keyForCheck;
      if (targetManual) {
        body.customProvider = {
          id: targetManual.id,
          name: targetManual.name,
          baseUrl: targetManual.baseUrl,
          format: targetManual.format,
          enabled: targetManual.enabled,
        };
      }
      const { data, error: fnError } = await supabase.functions.invoke("curriculum-agent", { body });
      if (fnError) {
        const payload = fnError as { message?: string; context?: Response };
        let message = payload?.message ?? "تعذّر الاتصال بالدالة.";
        if (payload?.context && typeof payload.context.clone === "function") {
          try {
            const parsed = (await payload.context.clone().json()) as { message?: string; detail?: string };
            if (parsed?.message) message = parsed.message;
            if (parsed?.detail && !message.includes(parsed.detail)) message = `${message}\nتفاصيل المزوّد: ${parsed.detail}`;
          } catch {
            /* keep generic message */
          }
        }
        setCheck({ kind: "error", provider: target, message });
        return;
      }
      if (!data?.ok) {
        setCheck({ kind: "error", provider: target, message: String(data?.message ?? "المفتاح غير صالح.") });
        return;
      }
      const models: string[] = Array.isArray(data.models)
        ? data.models.map((m: unknown) => normalizeModelId(String(m))).filter(Boolean)
        : [];
      if (models.length) saveAvailableModels(target, models);
      const options = modelOptionsFor(target, models.length ? models : available[target]);
      const current = normalizeModelId(model);
      const nextModel = options.some((m) => m.id === current) ? current : (options[0]?.id ?? defaultModelFor(target));
      if (keyForCheck) persistKey(target, keyForCheck);
      try {
        if (nextModel) saveAiChoice(target, nextModel, keyForCheck || undefined);
      } catch {
        /* ignore */
      }
      if (nextModel) setModel(nextModel);
      setSaved({ provider: target, model: nextModel || model, hasKey: Boolean(keyForCheck) });
      setNotice({
        kind: models.length ? "ok" : "error",
        text: models.length
          ? `المفتاح يعمل وحُفظ تلقائياً، واخترنا ${nextModel} — يمكنك تغييره من الخطوة الثالثة.`
          : "المفتاح يعمل وحُفظ، لكن المزوّد لم يُرجع أي نماذج دردشة لحسابك.",
      });
      setCheck({ kind: "ok", provider: target, models });
    } catch (err) {
      setCheck({
        kind: "error",
        provider: target,
        message: err instanceof Error ? err.message : "تعذّر الاتصال بالدالة.",
      });
    }
  }

  const startFirstStep = () => {
    const el = document.getElementById("step-1");
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    el?.scrollIntoView({ behavior: reduce ? "auto" : "smooth", block: "start" });
    window.setTimeout(() => document.getElementById("ai-key-input")?.focus(), reduce ? 0 : 350);
  };

  const stepOneDone = keyReady;
  const stepTwoDone = check.kind === "ok" || (hydrated && Boolean(saved?.hasKey) && hasModelList);
  const stepThreeDone = hydrated && saved?.provider === provider && saved?.model === model && stepTwoDone;

  return (
    <div className="min-h-full bg-[#F7F5F1] text-[#1F2529]" dir="rtl">
      <div className="mx-auto max-w-5xl px-4 py-8 sm:px-8 lg:py-12">
        <header className="max-w-3xl">
          <p className="flex items-center gap-3 text-xs font-bold tracking-[0.08em] text-[#2F6F5E]">
            <span aria-hidden className="h-px w-8 bg-[#2F6F5E]" />
            الإعداد في أربع خطوات
          </p>
          <h1
            className="mt-4 text-[2rem] font-bold leading-[1.35] text-[#10201A] sm:text-[2.6rem] lg:text-[3.2rem]"
            style={{ fontFamily: SERIF }}
          >
            مفتاحك، ونماذجك، ومحادثتك في مكان واحد
          </h1>
          <p className="mt-4 max-w-2xl text-[15px] leading-8 text-[#1F2529]/80 sm:text-base">
            ألصق المفتاح واضغط تحقّق — نحفظه ونعرض كل النماذج المتاحة في حسابك لتختار منها بنقرة واحدة على شاشة هاتفك.
          </p>
          <div className="mt-6 flex flex-wrap items-center gap-3">
            <button
              type="button"
              onClick={startFirstStep}
              className="inline-flex min-h-[48px] items-center gap-2 rounded-full bg-[#2F6F5E] px-6 text-sm font-bold text-white transition-colors hover:bg-[#25594b] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#2F6F5E]"
            >
              ابدأ الخطوة الأولى
              <Icon name="arrow-down" className="h-4 w-4" />
            </button>
            {hydrated && saved ? (
              <span className="inline-flex min-h-[36px] items-center gap-2 rounded-full border border-[#2F6F5E]/25 bg-white px-4 text-xs font-bold text-[#10201A]">
                <span
                  aria-hidden
                  className={`h-2 w-2 rounded-full ${saved.hasKey ? "bg-[#2F6F5E]" : "bg-[#1F2529]/25"}`}
                />
                {saved.hasKey
                  ? `محفوظ: ${providerInfo(saved.provider).label} · ${saved.model}`
                  : "لم يُحفظ مفتاح بعد"}
              </span>
            ) : null}
          </div>
        </header>

        {notice ? (
          <p
            role="status"
            aria-live="polite"
            className={`mt-6 rounded-2xl border px-4 py-3 text-sm font-semibold ${
              notice.kind === "ok"
                ? "border-[#2F6F5E]/25 bg-[#2F6F5E]/10 text-[#10201A]"
                : "border-red-300 bg-red-50 text-red-800"
            }`}
          >
            {notice.text}
          </p>
        ) : null}

        <ol className="mt-8 grid gap-5 lg:mt-10">
          <StepCard
            id="step-1"
            number="١"
            title="المفتاح والمزوّد"
            subtitle="اختر المزوّد الذي أنشأت المفتاح منه، ثم ألصق المفتاح. يبقى في متصفح هذا الجهاز فقط."
            done={stepOneDone}
          >
            {hydrated ? (
              <>
                <fieldset>
                  <legend className="mb-2 text-sm font-bold text-[#10201A]">المزوّد</legend>
                  <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
                    {enabledProviderOptions().map((p) => {
                      const active = p.id === provider;
                      return (
                        <button
                          key={p.id}
                          type="button"
                          aria-pressed={active}
                          aria-label={p.label}
                          onClick={() => chooseProvider(p.id)}
                          className={`flex min-h-[48px] items-center justify-between gap-2 rounded-2xl border px-4 text-sm font-bold transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#2F6F5E] ${
                            active
                              ? "border-[#2F6F5E] bg-[#2F6F5E] text-white"
                              : "border-[#1F2529]/15 bg-[#F7F5F1] text-[#1F2529] hover:border-[#2F6F5E]/50"
                          }`}
                        >
                          <span>{p.label}</span>
                          <span aria-hidden className="text-base">{p.icon}</span>
                        </button>
                      );
                    })}
                  </div>
                </fieldset>

                <AiProviderManager />

                <label htmlFor="ai-key-input" className="mt-5 block text-sm font-bold text-[#10201A]">
                  مفتاح {providerInfo(provider).label}
                </label>
                <p className="mb-2 mt-1 text-xs leading-6 text-[#1F2529]/70">
                  يبدأ عادةً بـ <span dir="ltr" className="font-mono">{providerInfo(provider).placeholder}</span>. يُحفظ في
                  متصفح هذا الجهاز فقط ولا يُرسل إلا إلى {providerInfo(provider).label}.
                </p>
                <div className="flex items-stretch gap-2">
                  <input
                    id="ai-key-input"
                    type={showKey ? "text" : "password"}
                    dir="ltr"
                    autoComplete="off"
                    spellCheck={false}
                    value={apiKey}
                    onChange={(e) => {
                      setKeys((prev) => ({ ...prev, [provider]: e.target.value }));
                      setNotice(null);
                    }}
                    placeholder={providerInfo(provider).placeholder}
                    className="min-h-[48px] min-w-0 flex-1 rounded-2xl border border-[#1F2529]/20 bg-[#F7F5F1] px-4 font-mono text-sm text-[#10201A] placeholder:text-[#1F2529]/40 focus:border-[#2F6F5E] focus:outline-none focus:ring-2 focus:ring-[#2F6F5E]/25"
                  />
                  <button
                    type="button"
                    onClick={() => setShowKey((v) => !v)}
                    aria-label={showKey ? "إخفاء المفتاح" : "إظهار المفتاح"}
                    aria-pressed={showKey}
                    className="inline-flex min-h-[48px] min-w-[48px] items-center justify-center gap-1.5 rounded-2xl border border-[#1F2529]/15 bg-white px-3 text-sm font-bold text-[#10201A] transition-colors hover:border-[#2F6F5E]/50 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#2F6F5E]"
                  >
                    <Icon name={showKey ? "eye-off" : "eye"} className="h-4 w-4" />
                    <span className="hidden sm:inline">{showKey ? "إخفاء" : "إظهار"}</span>
                  </button>
                  {apiKey ? (
                    <button
                      type="button"
                      onClick={() => {
                        setKeys((prev) => ({ ...prev, [provider]: "" }));
                        persistKey(provider, "");
                        setNotice(null);
                      }}
                      aria-label="مسح المفتاح من الحقل"
                      className="inline-flex min-h-[48px] min-w-[48px] items-center justify-center rounded-2xl border border-[#1F2529]/15 bg-white px-3 text-[#1F2529]/70 transition-colors hover:border-red-300 hover:text-red-700 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#2F6F5E]"
                    >
                      <Icon name="x" className="h-4 w-4" />
                    </button>
                  ) : null}
                </div>
              </>
            ) : (
              <div
                role="status"
                aria-live="polite"
                className="rounded-2xl border border-dashed border-[#1F2529]/20 bg-[#F7F5F1] px-4 py-5 text-sm leading-7 text-[#1F2529]/70"
              >
                <p className="flex items-center gap-2 font-bold text-[#10201A]">
                  <Icon name="refresh" className="h-4 w-4 animate-spin motion-reduce:animate-none" />
                  جارٍ تجهيز إعدادات المفتاح…
                </p>
                <p className="mt-1">نقرأ الإعداد المحفوظ في هذا المتصفح قبل عرض المزوّدين والنماذج.</p>
              </div>
            )}
          </StepCard>

          <StepCard
            id="step-2"
            number="٢"
            title="تحقّق واحفظ"
            subtitle="نرسل المفتاح للمزوّد للتأكد أنه يعمل. عند النجاح يُحفظ المفتاح تلقائياً وتظهر النماذج التي يستطيع استخدامها."
            done={stepTwoDone}
          >
            <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
              <button
                type="button"
                onClick={() => void verifyKey()}
                disabled={check.kind === "busy"}
                className="inline-flex min-h-[48px] items-center justify-center gap-2 rounded-full bg-[#10201A] px-6 text-sm font-bold text-white transition-colors hover:bg-[#1F2529] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#2F6F5E] disabled:cursor-wait disabled:opacity-60"
              >
                <Icon name={check.kind === "busy" ? "refresh" : "shield"} className={`h-4 w-4 ${check.kind === "busy" ? "animate-spin motion-reduce:animate-none" : ""}`} />
                {check.kind === "busy" ? "جارٍ التحقق…" : "تحقّق من المفتاح"}
              </button>
              <p className="text-xs leading-6 text-[#1F2529]/65">
                الفحص يستغرق ثوانٍ. إن فشل المفتاح لن نستبدل المفتاح المحفوظ سابقاً.
              </p>
            </div>

            <div aria-live="polite" className="mt-4">
              {check.kind === "idle" ? (
                <p className="rounded-2xl border border-dashed border-[#1F2529]/20 bg-[#F7F5F1] px-4 py-3 text-sm text-[#1F2529]/70">
                  لم نتحقق من المفتاح بعد — اضغط «تحقّق من المفتاح».
                </p>
              ) : null}
              {check.kind === "busy" ? (
                <p className="rounded-2xl border border-[#2F6F5E]/25 bg-[#2F6F5E]/5 px-4 py-3 text-sm font-semibold text-[#10201A]">
                  جارٍ التحقق من المفتاح لدى {providerInfo(check.provider).label}…
                </p>
              ) : null}
              {check.kind === "error" && check.provider === provider ? (
                <div className="rounded-2xl border border-red-300 bg-red-50 px-4 py-3 text-sm leading-7 text-red-800">
                  <p className="font-bold">لم يعمل المفتاح</p>
                  <p className="break-words">{check.message}</p>
                  <p className="mt-1 text-xs text-red-700/80">تأكّد أنك نسخت المفتاح كاملاً وأن المزوّد المختار هو نفسه صاحب المفتاح، ثم أعد المحاولة.</p>
                </div>
              ) : null}
              {check.kind === "ok" && check.provider === provider ? (
                <div
                  className={`rounded-2xl border px-4 py-3 text-sm leading-7 ${
                    check.models.length
                      ? "border-[#2F6F5E]/30 bg-[#2F6F5E]/10 text-[#10201A]"
                      : "border-amber-300 bg-amber-50 text-amber-900"
                  }`}
                >
                  <p className="flex items-center gap-2 font-bold">
                    <Icon name={check.models.length ? "check-circle" : "warning"} className="h-4 w-4" />
                    {check.models.length
                      ? `المفتاح يعمل — ${check.models.length} نموذجاً متاحاً`
                      : "المفتاح يعمل لكن لا توجد نماذج دردشة"}
                  </p>
                  <p className="text-xs leading-6 opacity-80">
                    {check.models.length
                      ? "حُفظ المفتاح واختيار المزوّد تلقائياً. اختر النموذج في الخطوة التالية."
                      : "اختر مزوّداً آخر أو تأكّد من صلاحيات المفتاح في حساب المزوّد."}
                  </p>
                </div>
              ) : null}
            </div>
          </StepCard>

          <StepCard
            id="step-3"
            number="٣"
            title="اختر النموذج"
            subtitle="كل نموذج رجّعه المزوّد لمفتاحك يظهر هنا كزر — انقر عليه ليُحفظ اختيارك فوراً."
            done={stepThreeDone}
          >
            {!hasModelList ? (
              <div className="rounded-2xl border border-dashed border-[#1F2529]/20 bg-[#F7F5F1] px-4 py-5 text-sm leading-7 text-[#1F2529]/75">
                <p className="font-bold text-[#10201A]">لا توجد قائمة نماذج بعد</p>
                <p className="mt-1">
                  افحص المفتاح في الخطوة الثانية لتظهر كل النماذج المتاحة في حسابك. حتى ذلك الحين نعرض النماذج
                  الافتراضية المدعومة في التطبيق.
                </p>
              </div>
            ) : (
              <p className="mb-3 text-xs font-semibold text-[#2F6F5E]">
                {hasModelList ? `${providerModels.length} نموذجاً متاحاً لمفتاح ${providerInfo(provider).label}` : ""}
              </p>
            )}

            {providerModels.length > 8 ? (
              <label className="mb-3 block">
                <span className="sr-only">ابحث في النماذج المتاحة</span>
                <input
                  type="search"
                  value={modelQuery}
                  onChange={(e) => setModelQuery(e.target.value)}
                  placeholder="ابحث باسم النموذج…"
                  className="min-h-[48px] w-full rounded-2xl border border-[#1F2529]/20 bg-[#F7F5F1] px-4 text-sm text-[#10201A] placeholder:text-[#1F2529]/45 focus:border-[#2F6F5E] focus:outline-none focus:ring-2 focus:ring-[#2F6F5E]/25"
                />
              </label>
            ) : null}

            {filteredModels.length === 0 ? (
              <p className="rounded-2xl border border-dashed border-[#1F2529]/20 px-4 py-4 text-sm text-[#1F2529]/70">
                لا يوجد نموذج يطابق «{modelQuery}». امسح البحث لعرض كل النماذج.
              </p>
            ) : (
              <ul className="grid gap-2 sm:grid-cols-2" role="list">
                {filteredModels.map((m) => {
                  const active = m.id === model;
                  return (
                    <li key={m.id}>
                      <button
                        type="button"
                        aria-pressed={active}
                        aria-label={`اختيار النموذج ${m.id}`}
                        onClick={() => selectModel(m.id)}
                        className={`flex min-h-[56px] w-full items-start justify-between gap-3 rounded-2xl border px-4 py-3 text-right transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#2F6F5E] ${
                          active
                            ? "border-[#2F6F5E] bg-[#2F6F5E]/10"
                            : "border-[#1F2529]/15 bg-[#F7F5F1] hover:border-[#2F6F5E]/50"
                        }`}
                      >
                        <span className="min-w-0">
                          <span className="block break-all text-sm font-bold text-[#10201A]" dir="ltr">
                            {m.label}
                          </span>
                          <span className="mt-0.5 block text-xs leading-5 text-[#1F2529]/70">{m.hint}</span>
                        </span>
                        <span
                          aria-hidden
                          className={`mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-full border ${
                            active
                              ? "border-[#2F6F5E] bg-[#2F6F5E] text-white"
                              : "border-[#1F2529]/25 text-transparent"
                          }`}
                        >
                          <Icon name="check" className="h-3.5 w-3.5" />
                        </span>
                      </button>
                    </li>
                  );
                })}
              </ul>
            )}

            <div className="mt-4 grid gap-2 border-t border-[#1F2529]/10 pt-4">
              <label htmlFor="ai-manual-model" className="text-sm font-bold text-[#10201A]">
                أو أضف معرّف نموذج يدويًا
              </label>
              <p className="text-xs leading-6 text-[#1F2529]/65">
                إن لم يظهر النموذج في القائمة، اكتب معرّفه كما يعطيه المزوّد وسيُحفظ ويظهر في قائمة «اختر النموذج».
              </p>
              <div className="flex flex-col gap-2 sm:flex-row">
                <input
                  id="ai-manual-model"
                  dir="ltr"
                  value={manualModel}
                  onChange={(e) => setManualModel(e.target.value)}
                  placeholder={provider === "gemini" ? "gemini-2.5-flash" : "model-id"}
                  className="min-h-[44px] w-full rounded-full border border-[#1F2529]/20 bg-[#F7F5F1] px-4 font-mono text-sm text-[#10201A] placeholder:text-[#1F2529]/45 focus:border-[#2F6F5E] focus:outline-none"
                />
                <button
                  type="button"
                  onClick={() => {
                    selectModel(manualModel);
                    setManualModel("");
                    setModelQuery("");
                  }}
                  className="min-h-[44px] shrink-0 rounded-full border border-[#2F6F5E] px-5 text-sm font-bold text-[#2F6F5E] hover:bg-[#2F6F5E] hover:text-white"
                >
                  استخدام النموذج
                </button>
              </div>
            </div>

            <div className="mt-4 flex flex-wrap items-center gap-3 border-t border-[#1F2529]/10 pt-4">
              <button
                type="button"
                onClick={saveNow}
                className="inline-flex min-h-[44px] items-center gap-2 rounded-full border border-[#2F6F5E] px-5 text-sm font-bold text-[#2F6F5E] transition-colors hover:bg-[#2F6F5E] hover:text-white focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#2F6F5E]"
              >
                <Icon name="save" className="h-4 w-4" />
                حفظ التعديلات
              </button>
              <p className="text-xs text-[#1F2529]/65">
                النموذج المختار الآن: <span dir="ltr" className="font-mono font-bold text-[#10201A]">{model}</span>
              </p>
            </div>
          </StepCard>

          <StepCard
            id="step-4"
            number="٤"
            title="ابدأ المحادثة"
            subtitle="الوكيل يقرأ منهجك وينشئ الوحدات والدروس ويرتّبها بأمرك بالعربية، باستخدام المفتاح والنموذج المحفوظين."
            done={false}
          >
            {!keyReady ? (
              <div className="rounded-2xl border border-dashed border-[#1F2529]/20 bg-[#F7F5F1] px-4 py-6 text-center">
                <span className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-[#2F6F5E]/10 text-[#2F6F5E]">
                  <Icon name="message" className="h-5 w-5" />
                </span>
                <p className="mt-3 text-sm font-bold text-[#10201A]">المحادثة تنتظر مفتاحاً</p>
                <p className="mx-auto mt-1 max-w-md text-sm leading-7 text-[#1F2529]/70">
                  أضف مفتاحك في الخطوة الأولى ثم اضغط «تحقّق من المفتاح» — بعدها يفتح الوكيل مباشرةً.
                </p>
                <button
                  type="button"
                  onClick={startFirstStep}
                  className="mt-4 inline-flex min-h-[44px] items-center gap-2 rounded-full bg-[#2F6F5E] px-5 text-sm font-bold text-white transition-colors hover:bg-[#25594b] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#2F6F5E]"
                >
                  اذهب إلى الخطوة الأولى
                </button>
              </div>
            ) : (
              <>
                <p className="mb-3 flex flex-wrap items-center gap-2 text-xs text-[#1F2529]/75">
                  <span className="inline-flex items-center gap-1.5 rounded-full bg-[#2F6F5E]/10 px-3 py-1 font-bold text-[#10201A]">
                    <span aria-hidden className="h-2 w-2 rounded-full bg-[#2F6F5E]" />
                    {providerInfo(provider).label}
                  </span>
                  <span className="inline-flex items-center rounded-full bg-[#1F2529]/5 px-3 py-1 font-mono" dir="ltr">
                    {model}
                  </span>
                  {preview ? <span className="text-[#1F2529]/60">وضع المعاينة: ردود تجريبية</span> : null}
                </p>
                <div className="admin-exec rounded-[20px] p-2 sm:p-3">
                  <Suspense fallback={<p className="px-4 py-6 text-sm text-[#e6edf3]">جارٍ تجهيز المحادثة…</p>}>
                    <AgentChat
                      preview={preview}
                      mock={preview}
                      apiKey={apiKey.trim() || undefined}
                      provider={provider}
                      model={model}
                    />
                  </Suspense>
                </div>
              </>
            )}
          </StepCard>
        </ol>
      </div>
    </div>
  );
}
