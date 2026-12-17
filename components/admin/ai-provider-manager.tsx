"use client";

import { useEffect, useState } from "react";
import {
  AI_CONFIG_EVENT,
  deleteManualProvider,
  keyStorageKey,
  normalizeModelId,
  readAvailableModels,
  readManualProviders,
  saveManualProvider,
  setManualProviderEnabled,
  type AiProviderFormat,
  type ManualAiProvider,
} from "@/components/admin/agent-chat";
import { Icon } from "@/components/icon";

type FormState = {
  name: string;
  baseUrl: string;
  format: AiProviderFormat;
  apiKey: string;
  models: string;
};

const EMPTY_FORM: FormState = {
  name: "",
  baseUrl: "",
  format: "openai",
  apiKey: "",
  models: "",
};

export function AiProviderManager() {
  const [providers, setProviders] = useState<ManualAiProvider[]>([]);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [form, setForm] = useState<FormState>(EMPTY_FORM);
  const [message, setMessage] = useState<{ kind: "ok" | "error"; text: string } | null>(null);

  useEffect(() => {
    const reload = () => setProviders(readManualProviders());
    reload();
    window.addEventListener(AI_CONFIG_EVENT, reload);
    window.addEventListener("storage", reload);
    return () => {
      window.removeEventListener(AI_CONFIG_EVENT, reload);
      window.removeEventListener("storage", reload);
    };
  }, []);

  function reset() {
    setEditingId(null);
    setForm(EMPTY_FORM);
  }

  function startEdit(provider: ManualAiProvider) {
    setEditingId(provider.id);
    setForm({
      name: provider.name,
      baseUrl: provider.baseUrl,
      format: provider.format,
      apiKey: "",
      models: provider.models.join("\n"),
    });
    setMessage(null);
  }

  function save() {
    const models = form.models
      .split(/[\n,]+/)
      .map((m) => normalizeModelId(m))
      .filter(Boolean);
    const result = saveManualProvider(
      {
        name: form.name,
        baseUrl: form.baseUrl,
        format: form.format,
        models,
      },
      editingId ?? undefined,
    );
    if (!result.ok) {
      setMessage({ kind: "error", text: result.error });
      return;
    }
    try {
      const key = form.apiKey.trim();
      if (key) {
        window.localStorage.setItem(keyStorageKey(result.provider.id), key);
        window.dispatchEvent(new Event(AI_CONFIG_EVENT));
      }
    } catch {
      /* storage disabled */
    }
    setMessage({ kind: "ok", text: editingId ? `حُفظت تعديلات ${result.provider.name}.` : `أُضيف المزوّد ${result.provider.name}.` });
    reset();
  }

  return (
    <div className="mt-6 rounded-2xl border border-[#1F2529]/10 bg-white/70 p-4 sm:p-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h3 className="text-sm font-bold text-[#10201A]">إدارة المزوّدين والنماذج يدويًا</h3>
          <p className="mt-1 text-xs leading-6 text-[#1F2529]/70">
            أضف أي مزوّد متوافق مع OpenAI أو Gemini REST برابط Base URL ومفتاح ونماذج خاصة. يمكنك التعديل أو التعطيل أو الحذف في أي وقت.
          </p>
        </div>
        {providers.length ? (
          <span className="rounded-full bg-[#2F6F5E]/10 px-3 py-1 text-xs font-bold text-[#2F6F5E]">
            {providers.length} مزوّد يدوي
          </span>
        ) : null}
      </div>

      {providers.length ? (
        <ul className="mt-4 grid gap-3" role="list">
          {providers.map((p) => {
            let hasKey = false;
            try {
              hasKey = Boolean(window.localStorage.getItem(keyStorageKey(p.id))?.trim());
            } catch {
              /* ignore */
            }
            const fetched = typeof window !== "undefined" ? readAvailableModels(p.id) : [];
            return (
              <li key={p.id} className="rounded-2xl border border-[#1F2529]/12 bg-[#F7F5F1] p-4">
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div className="min-w-0">
                    <p className="break-words text-sm font-bold text-[#10201A]">{p.name}</p>
                    <p className="mt-0.5 break-all font-mono text-[11px] text-[#1F2529]/60" dir="ltr">{p.id}</p>
                    <p className="mt-1 break-all text-xs text-[#1F2529]/70" dir="ltr">{p.baseUrl}</p>
                    <p className="mt-1 text-[11px] text-[#1F2529]/65">
                      الصيغة: {p.format === "gemini" ? "Gemini REST" : "OpenAI-compatible"} · {p.models.length} نموذج يدوي
                      {fetched.length ? ` · ${fetched.length} نموذج مكتشف` : ""} · {hasKey ? "المفتاح محفوظ" : "لا يوجد مفتاح"}
                    </p>
                  </div>
                  <span
                    className={`shrink-0 rounded-full px-2.5 py-1 text-[11px] font-bold ${
                      p.enabled ? "bg-[#2F6F5E]/12 text-[#2F6F5E]" : "bg-[#1F2529]/10 text-[#1F2529]/65"
                    }`}
                  >
                    {p.enabled ? "مفعّل" : "معطّل"}
                  </span>
                </div>
                <div className="mt-3 flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={() => startEdit(p)}
                    className="min-h-[40px] rounded-full border border-[#1F2529]/20 px-4 text-xs font-bold text-[#10201A] hover:border-[#2F6F5E]"
                  >
                    تعديل
                  </button>
                  <button
                    type="button"
                    onClick={() => setManualProviderEnabled(p.id, !p.enabled)}
                    className="min-h-[40px] rounded-full border border-[#1F2529]/20 px-4 text-xs font-bold text-[#10201A] hover:border-[#2F6F5E]"
                  >
                    {p.enabled ? "تعطيل" : "تفعيل"}
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      if (window.confirm(`حذف المزوّد «${p.name}» ومفتاحه ونماذجه المحفوظة؟`)) {
                        deleteManualProvider(p.id);
                        if (editingId === p.id) reset();
                        setMessage({ kind: "ok", text: `حُذف المزوّد ${p.name}.` });
                      }
                    }}
                    className="min-h-[40px] rounded-full border border-red-300 px-4 text-xs font-bold text-red-700 hover:bg-red-50"
                  >
                    حذف
                  </button>
                </div>
              </li>
            );
          })}
        </ul>
      ) : null}

      <form
        className="mt-5 grid gap-3 border-t border-[#1F2529]/10 pt-4"
        onSubmit={(e) => {
          e.preventDefault();
          save();
        }}
      >
        <p className="text-sm font-bold text-[#10201A]">
          {editingId ? `تعديل المزوّد ${editingId}` : "إضافة مزوّد يدوي"}
        </p>
        <div className="grid gap-3 sm:grid-cols-2">
          <label className="block">
            <span className="mb-1 block text-xs font-bold text-[#10201A]">اسم المزوّد</span>
            <input
              value={form.name}
              onChange={(e) => setForm((prev) => ({ ...prev, name: e.target.value }))}
              placeholder="مثال: Gemini Proxy"
              className="min-h-[44px] w-full rounded-xl border border-[#1F2529]/20 bg-[#F7F5F1] px-3 text-sm text-[#10201A] focus:border-[#2F6F5E] focus:outline-none"
            />
          </label>
          <label className="block">
            <span className="mb-1 block text-xs font-bold text-[#10201A]">صيغة API</span>
            <select
              value={form.format}
              onChange={(e) => setForm((prev) => ({ ...prev, format: e.target.value === "gemini" ? "gemini" : "openai" }))}
              className="min-h-[44px] w-full rounded-xl border border-[#1F2529]/20 bg-[#F7F5F1] px-3 text-sm text-[#10201A] focus:border-[#2F6F5E] focus:outline-none"
            >
              <option value="openai">OpenAI-compatible</option>
              <option value="gemini">Gemini REST</option>
            </select>
          </label>
        </div>
        <label className="block">
          <span className="mb-1 block text-xs font-bold text-[#10201A]">Base URL</span>
          <input
            dir="ltr"
            value={form.baseUrl}
            onChange={(e) => setForm((prev) => ({ ...prev, baseUrl: e.target.value }))}
            placeholder="https://generativelanguage.googleapis.com/v1beta"
            className="min-h-[44px] w-full rounded-xl border border-[#1F2529]/20 bg-[#F7F5F1] px-3 font-mono text-xs text-[#10201A] focus:border-[#2F6F5E] focus:outline-none"
          />
        </label>
        <label className="block">
          <span className="mb-1 block text-xs font-bold text-[#10201A]">API key {editingId ? "(اتركه فارغًا للإبقاء على الحالي)" : ""}</span>
          <input
            dir="ltr"
            type="password"
            autoComplete="off"
            value={form.apiKey}
            onChange={(e) => setForm((prev) => ({ ...prev, apiKey: e.target.value }))}
            placeholder="API key"
            className="min-h-[44px] w-full rounded-xl border border-[#1F2529]/20 bg-[#F7F5F1] px-3 font-mono text-xs text-[#10201A] focus:border-[#2F6F5E] focus:outline-none"
          />
        </label>
        <label className="block">
          <span className="mb-1 block text-xs font-bold text-[#10201A]">أسماء النماذج (سطر لكل نموذج أو بفواصل)</span>
          <textarea
            dir="ltr"
            rows={3}
            value={form.models}
            onChange={(e) => setForm((prev) => ({ ...prev, models: e.target.value }))}
            placeholder={"gemini-2.5-flash\ngemini-2.5-pro"}
            className="w-full rounded-xl border border-[#1F2529]/20 bg-[#F7F5F1] px-3 py-2 font-mono text-xs text-[#10201A] focus:border-[#2F6F5E] focus:outline-none"
          />
        </label>
        {message ? (
          <p
            role="status"
            className={`rounded-xl border px-3 py-2 text-xs font-semibold ${
              message.kind === "ok"
                ? "border-[#2F6F5E]/25 bg-[#2F6F5E]/10 text-[#10201A]"
                : "border-red-300 bg-red-50 text-red-800"
            }`}
          >
            {message.text}
          </p>
        ) : null}
        <div className="flex flex-wrap gap-2">
          <button
            type="submit"
            className="inline-flex min-h-[44px] items-center gap-2 rounded-full bg-[#10201A] px-5 text-sm font-bold text-white hover:bg-[#1F2529]"
          >
            <Icon name="check" className="h-4 w-4" />
            {editingId ? "حفظ التعديلات" : "إضافة المزوّد"}
          </button>
          {editingId ? (
            <button
              type="button"
              onClick={reset}
              className="min-h-[44px] rounded-full border border-[#1F2529]/20 px-5 text-sm font-bold text-[#10201A] hover:border-[#2F6F5E]"
            >
              إلغاء
            </button>
          ) : null}
        </div>
      </form>
    </div>
  );
}
