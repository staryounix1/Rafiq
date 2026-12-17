"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useSearchParams } from "next/navigation";
import Link from "next/link";
import { supabase } from "@/lib/supabase";
import { Icon } from "@/components/icon";

export type AiProvider = "openai" | "gemini" | "anthropic" | "groq" | "openrouter" | "deepseek";

export type AiModelOption = { id: string; label: string; hint: string };
export type AiProviderOption = {
  id: AiProvider;
  label: string;
  icon: string;
  placeholder: string;
  env: string;
  models: AiModelOption[];
};

export const AI_PROVIDERS: AiProviderOption[] = [
  {
    id: "openai",
    label: "OpenAI",
    icon: "🟢",
    placeholder: "sk-...",
    env: "OPENAI_API_KEY",
    models: [
      { id: "gpt-4o-mini", label: "gpt-4o-mini", hint: "سريع واقتصادي — ابتدائي وإعدادي" },
      { id: "gpt-4o", label: "gpt-4o", hint: "أقصى دقة وذكاء — الثانوي والباكالوريا" },
    ],
  },
  {
    id: "gemini",
    label: "Gemini",
    icon: "✦",
    placeholder: "AIza...",
    env: "GEMINI_API_KEY",
    models: [
      { id: "gemini-2.0-flash", label: "gemini-2.0-flash", hint: "سريع — يدعم الملفات والأدوات" },
      { id: "gemini-2.5-pro", label: "gemini-2.5-pro", hint: "أدق للدروس الطويلة" },
    ],
  },
  {
    id: "anthropic",
    label: "Anthropic Claude",
    icon: "◆",
    placeholder: "sk-ant-...",
    env: "ANTHROPIC_API_KEY",
    models: [
      { id: "claude-haiku-4-5", label: "claude-haiku-4-5", hint: "سريع واقتصادي" },
      { id: "claude-sonnet-4-5", label: "claude-sonnet-4-5", hint: "دقة أعلى" },
    ],
  },
  {
    id: "groq",
    label: "Groq",
    icon: "⚡",
    placeholder: "gsk_...",
    env: "GROQ_API_KEY",
    models: [
      { id: "llama-3.3-70b-versatile", label: "llama-3.3-70b-versatile", hint: "سرعة عالية" },
      { id: "llama-3.1-8b-instant", label: "llama-3.1-8b-instant", hint: "الأسرع والأرخص" },
    ],
  },
  {
    id: "openrouter",
    label: "OpenRouter",
    icon: "🔀",
    placeholder: "sk-or-...",
    env: "OPENROUTER_API_KEY",
    models: [
      { id: "openai/gpt-4o-mini", label: "openai/gpt-4o-mini", hint: "نماذج متعددة بمفتاح واحد" },
      { id: "google/gemini-2.0-flash-001", label: "google/gemini-2.0-flash-001", hint: "Gemini عبر OpenRouter" },
    ],
  },
  {
    id: "deepseek",
    label: "DeepSeek",
    icon: "🐋",
    placeholder: "sk-...",
    env: "DEEPSEEK_API_KEY",
    models: [
      { id: "deepseek-chat", label: "deepseek-chat", hint: "اقتصادي" },
      { id: "deepseek-reasoner", label: "deepseek-reasoner", hint: "استدلال أعمق" },
    ],
  },
];

export function providerInfo(id: string): AiProviderOption {
  return AI_PROVIDERS.find((p) => p.id === id) ?? AI_PROVIDERS[0];
}

export function isAiProvider(value: unknown): value is AiProvider {
  return typeof value === "string" && AI_PROVIDERS.some((p) => p.id === value);
}

export function modelsForProvider(id: string): AiModelOption[] {
  return providerInfo(id).models;
}

export function defaultModelFor(id: string): string {
  return modelsForProvider(id)[0]?.id ?? "gpt-4o-mini";
}

const AVAILABLE_MODELS_EVENT = "rafiq-available-models";

export function availableModelsStorageKey(id: string): string {
  return `rafiq_admin_available_models_${id}`;
}

export function readAvailableModels(id: string): string[] {
  try {
    const raw = window.localStorage.getItem(availableModelsStorageKey(id));
    if (!raw) return [];
    const parsed = JSON.parse(raw) as unknown;
    return Array.isArray(parsed) ? parsed.map((v) => String(v)).filter(Boolean) : [];
  } catch {
    return [];
  }
}

export function saveAvailableModels(id: AiProvider, ids: string[]) {
  try {
    if (ids.length) window.localStorage.setItem(availableModelsStorageKey(id), JSON.stringify(ids));
    else window.localStorage.removeItem(availableModelsStorageKey(id));
    window.dispatchEvent(new Event(AVAILABLE_MODELS_EVENT));
  } catch {
    /* storage disabled — the session still works */
  }
}

export function modelOptionsFor(id: string, available?: string[]): AiModelOption[] {
  const builtIn = modelsForProvider(id);
  if (!available || available.length === 0) return builtIn;
  const seen = new Set<string>();
  const options: AiModelOption[] = [];
  for (const modelId of available) {
    if (seen.has(modelId)) continue;
    seen.add(modelId);
    const known = builtIn.find((m) => m.id === modelId);
    options.push(known ?? { id: modelId, label: modelId, hint: "متاح لمفتاحك — من قائمة النماذج التي رجعها المزوّد" });
  }
  return options;
}

export function useAvailableModels(): [Record<string, string[]>, (provider: AiProvider, ids: string[]) => void] {
  const [available, setAvailable] = useState<Record<string, string[]>>({});
  useEffect(() => {
    const load = () => {
      const out: Record<string, string[]> = {};
      for (const p of AI_PROVIDERS) {
        const ids = readAvailableModels(p.id);
        if (ids.length) out[p.id] = ids;
      }
      setAvailable(out);
    };
    load();
    window.addEventListener("storage", load);
    window.addEventListener(AVAILABLE_MODELS_EVENT, load);
    return () => {
      window.removeEventListener("storage", load);
      window.removeEventListener(AVAILABLE_MODELS_EVENT, load);
    };
  }, []);
  const update = useCallback((provider: AiProvider, ids: string[]) => {
    saveAvailableModels(provider, ids);
    setAvailable((prev) => {
      const next = { ...prev };
      if (ids.length) next[provider] = ids;
      else delete next[provider];
      return next;
    });
  }, []);
  return [available, update];
}

export function keyStorageKey(id: string): string {
  return `rafiq_admin_key_${id}`;
}

const LEGACY_KEY_STORAGE = "rafiq_admin_openai_key";
const PROVIDER_STORAGE = "rafiq_admin_ai_provider";
const modelStorageKey = (provider: string) => `rafiq_admin_model_${provider}`;

export function saveAiChoice(provider: AiProvider, model: string, apiKey?: string) {
  try {
    window.localStorage.setItem(PROVIDER_STORAGE, provider);
    window.localStorage.setItem(modelStorageKey(provider), model);
    if (apiKey !== undefined) {
      const value = apiKey.trim();
      if (value) window.localStorage.setItem(keyStorageKey(provider), value);
      else window.localStorage.removeItem(keyStorageKey(provider));
    }
  } catch {
    /* storage disabled — the session still works */
  }
}
const MAX_UPLOAD_BYTES = 4 * 1024 * 1024;
const LARGE_UPLOAD_BYTES = 3 * 1024 * 1024;
const TEXT_EXTENSIONS = /\.(txt|md|markdown|csv|json)$/i;
const IMAGE_EXTENSIONS = /\.(png|jpe?g|webp|gif|heic|heif)$/i;

const SUGGESTIONS = [
  "اعرض شجرة المنهج",
  "أنشئ وحدة جديدة في التربية الإسلامية",
  "أضف درساً كاملاً في وحدة سورة الفاتحة",
  "رتّب دروس وحدة سورة الفاتحة",
  "انشر درس حفظ الفاتحة",
];

export type AgentContext = {
  cycle?: string;
  level?: string;
  subject?: string;
  unit?: string;
  entry?: string;
};

export type AgentAction = {
  tool: string;
  summary: string;
  ok: boolean;
  detail?: string;
};

type ChatMessage = {
  id: string;
  role: "user" | "assistant";
  content: string;
  actions?: AgentAction[];
  model?: string | null;
  error?: boolean;
};

type Attachment = { name: string; mime: string; base64: string; bytes: number };

function extensionOf(name: string) {
  const match = /\.([A-Za-z0-9]+)$/.exec(name.trim());
  return match ? `.${match[1].toLowerCase()}` : "";
}

function sourceKind(file: File): "pdf" | "image" | "text" | null {
  const type = file.type.toLowerCase();
  if (type === "application/pdf") return "pdf";
  if (type.startsWith("image/")) return "image";
  if (type.startsWith("text/") || TEXT_EXTENSIONS.test(file.name)) return "text";
  if (/\.pdf$/i.test(file.name)) return "pdf";
  if (IMAGE_EXTENSIONS.test(file.name)) return "image";
  return null;
}

function sourceMime(file: File, kind: "pdf" | "image" | "text") {
  const ext = extensionOf(file.name).slice(1);
  if (kind === "pdf") return "application/pdf";
  if (kind === "text") return ext === "csv" ? "text/csv" : ext === "json" ? "application/json" : "text/plain";
  if (ext === "png") return "image/png";
  if (ext === "jpg" || ext === "jpeg") return "image/jpeg";
  if (ext === "webp") return "image/webp";
  if (ext === "gif") return "image/gif";
  if (ext === "heic" || ext === "heif") return "image/heic";
  return "image/jpeg";
}

function toBase64(bytes: Uint8Array) {
  const chunk = 0x8000;
  let binary = "";
  for (let i = 0; i < bytes.length; i += chunk) {
    binary += String.fromCharCode(...bytes.subarray(i, i + chunk));
  }
  return btoa(binary);
}

async function readError(err: unknown): Promise<{ message: string; keyProblem: boolean }> {
  const payload = err as { message?: string; context?: Response };
  let message = payload?.message ?? "تعذّر الاتصال بالوكيل.";
  if (payload?.context && typeof payload.context.json === "function") {
    try {
      const body = (await payload.context.clone().json()) as { message?: string; error?: string };
      if (body?.message) message = body.message;
    } catch {
      /* keep generic message */
    }
  }
  return {
    message,
    keyProblem: /429|401|403|quota|exhausted|invalid.*key|api key|المفتاح المدخل غير صالح|انتهت صلاحية|مفتاح .*غير مهيأ/.test(message),
  };
}

let localId = 0;
const nextId = () => `m${Date.now()}_${localId++}`;

export function AgentChat({
  preview = false,
  context: contextProp,
  apiKey: apiKeyProp,
  provider: providerProp,
  model: modelProp,
  mock: mockProp,
  initialPrompt,
  compact = false,
  onActions,
}: {
  preview?: boolean;
  context?: AgentContext;
  apiKey?: string;
  provider?: string;
  model?: string;
  mock?: boolean;
  initialPrompt?: string;
  compact?: boolean;
  onActions?: (actions: AgentAction[]) => void;
}) {
  const searchParams = useSearchParams();
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [input, setInput] = useState("");
  const [sending, setSending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [conversationId, setConversationId] = useState<string | null>(null);
  const [attachment, setAttachment] = useState<Attachment | null>(null);
  const [fileError, setFileError] = useState<string | null>(null);
  const [fileWarning, setFileWarning] = useState<string | null>(null);

  const [provider, setProvider] = useState<AiProvider>(isAiProvider(providerProp) ? providerProp : "openai");
  const [keys, setKeys] = useState<Record<string, string>>({});
  const [available] = useAvailableModels();
  const [model, setModel] = useState<string>(
    modelProp && modelsForProvider(providerProp ?? "openai").some((m) => m.id === modelProp)
      ? modelProp
      : defaultModelFor(providerProp ?? "openai"),
  );
  const [mock, setMock] = useState(mockProp ?? false);
  const [keyHydrated, setKeyHydrated] = useState(false);

  const listRef = useRef<HTMLDivElement>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const didAutoSend = useRef(false);

  const context = useMemo<AgentContext>(() => contextProp ?? {}, [contextProp]);
  const effectiveMock = preview ? true : mock;
  const effectiveProvider: AiProvider = isAiProvider(providerProp) ? providerProp : provider;
  const effectiveKey = apiKeyProp ?? keys[effectiveProvider] ?? "";
  const modelOptions = useMemo(
    () => modelOptionsFor(effectiveProvider, available[effectiveProvider]),
    [effectiveProvider, available],
  );
  const effectiveModel =
    modelProp && modelOptions.some((m) => m.id === modelProp)
      ? modelProp
      : modelOptions.some((m) => m.id === model)
        ? model
        : (modelOptions[0]?.id ?? defaultModelFor(effectiveProvider));

  useEffect(() => {
    if (isAiProvider(providerProp)) setProvider(providerProp);
  }, [providerProp]);

  useEffect(() => {
    if (modelProp && modelOptions.some((m) => m.id === modelProp)) setModel(modelProp);
  }, [modelProp, modelOptions]);

  useEffect(() => {
    if (apiKeyProp !== undefined) {
      setKeyHydrated(true);
      return;
    }
    try {
      const loaded: Record<string, string> = {};
      for (const p of AI_PROVIDERS) {
        const value = window.localStorage.getItem(keyStorageKey(p.id));
        if (value) loaded[p.id] = value;
      }
      // Migrate the single OpenAI key saved by older builds.
      const legacy = window.localStorage.getItem(LEGACY_KEY_STORAGE);
      if (legacy && !loaded.openai) {
        loaded.openai = legacy;
        window.localStorage.setItem(keyStorageKey("openai"), legacy);
        window.localStorage.removeItem(LEGACY_KEY_STORAGE);
      }
      setKeys(loaded);
      const savedProvider = window.localStorage.getItem(PROVIDER_STORAGE);
      if (isAiProvider(savedProvider) && !isAiProvider(providerProp)) {
        setProvider(savedProvider);
        const savedModel = window.localStorage.getItem(modelStorageKey(savedProvider));
        if (savedModel && modelOptionsFor(savedProvider, readAvailableModels(savedProvider)).some((m) => m.id === savedModel)) {
          setModel(savedModel);
        }
      } else {
        const fallbackProvider = providerProp ?? "openai";
        const savedModel = window.localStorage.getItem(modelStorageKey(fallbackProvider));
        if (savedModel && modelOptionsFor(fallbackProvider, readAvailableModels(fallbackProvider)).some((m) => m.id === savedModel)) {
          setModel(savedModel);
        }
      }
    } catch {
      /* storage disabled — the session still works */
    }
    setKeyHydrated(true);
  }, [apiKeyProp, providerProp]);

  useEffect(() => {
    if (!keyHydrated || apiKeyProp !== undefined) return;
    try {
      for (const p of AI_PROVIDERS) {
        const value = (keys[p.id] ?? "").trim();
        if (value) window.localStorage.setItem(keyStorageKey(p.id), value);
        else window.localStorage.removeItem(keyStorageKey(p.id));
      }
      window.localStorage.setItem(PROVIDER_STORAGE, provider);
      window.localStorage.setItem(modelStorageKey(provider), model);
    } catch {
      /* ignore */
    }
  }, [keys, model, provider, keyHydrated, apiKeyProp]);

  // Load the most recent saved conversation for this admin.
  useEffect(() => {
    if (preview) return;
    let cancelled = false;
    (async () => {
      try {
        const conv = await supabase
          .from("agent_conversations")
          .select("id")
          .order("updated_at", { ascending: false })
          .limit(1)
          .maybeSingle();
        if (cancelled || conv.error || !conv.data?.id) return;
        const msgs = await supabase
          .from("agent_messages")
          .select("id,role,content,actions,model,created_at")
          .eq("conversation_id", conv.data.id)
          .order("created_at", { ascending: true })
          .limit(100);
        if (cancelled || msgs.error || !msgs.data?.length) return;
        setConversationId(conv.data.id as string);
        setMessages(
          msgs.data.map((row) => ({
            id: String(row.id),
            role: row.role === "user" ? "user" : "assistant",
            content: String(row.content ?? ""),
            actions: Array.isArray(row.actions) ? (row.actions as AgentAction[]) : [],
            model: typeof row.model === "string" ? row.model : null,
          })),
        );
      } catch {
        /* migration not applied yet or offline — chat still works unbuffered */
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [preview]);

  useEffect(() => {
    const el = listRef.current;
    if (el) el.scrollTop = el.scrollHeight;
  }, [messages, sending]);

  const persistMessage = useCallback(
    async (convId: string | null, message: Omit<ChatMessage, "id">, firstMessage?: string): Promise<string | null> => {
      if (preview) return convId;
      try {
        let id = convId;
        if (!id) {
          const created = await supabase
            .from("agent_conversations")
            .insert({ title: (firstMessage ?? message.content).slice(0, 80) })
            .select("id")
            .single();
          if (!created.error && created.data?.id) {
            id = created.data.id as string;
            setConversationId(id);
          }
        }
        if (id) {
          await supabase.from("agent_messages").insert({
            conversation_id: id,
            role: message.role,
            content: message.content,
            actions: message.actions ?? [],
            model: message.model ?? null,
          });
          await supabase.from("agent_conversations").update({ updated_at: new Date().toISOString() }).eq("id", id);
        }
        return id;
      } catch {
        return convId;
      }
    },
    [preview],
  );

  const send = useCallback(
    async (rawText?: string) => {
      const text = (rawText ?? input).trim();
      if (!text || sending) return;
      setInput("");
      setError(null);
      const userMsg: ChatMessage = { id: nextId(), role: "user", content: text };
      const history = messages.map((m) => ({ role: m.role, content: m.content }));
      setMessages((prev) => [...prev, userMsg]);
      setSending(true);

      // Save the user message without blocking the request.
      void persistMessage(conversationId, { role: "user", content: text }, text);

      if (preview) {
        const reply = `وضع المعاينة (بدون قاعدة بيانات): سينفّذ الوكيل طلب «${text}» عبر أدوات المنهج — إنشاء وحدات ودروس، ترتيبها، نشرها أو إخفاؤها — ثم يعرض النتيجة هنا.`;
        setMessages((prev) => [...prev, { id: nextId(), role: "assistant", content: reply, actions: [], model: "mock" }]);
        setSending(false);
        return;
      }

      try {
        const body: Record<string, unknown> = {
          message: text,
          history: history.slice(-12),
          context,
          provider: effectiveProvider,
          model: effectiveModel,
          ...(effectiveMock ? { mock: true } : {}),
          ...(effectiveKey.trim() ? { apiKey: effectiveKey.trim() } : {}),
          ...(attachment
            ? { fileBase64: attachment.base64, fileMime: attachment.mime, fileName: attachment.name }
            : {}),
        };
        const { data, error: fnError } = await supabase.functions.invoke("curriculum-agent", { body });
        if (fnError) {
          const detail = await readError(fnError);
          setMessages((prev) => [
            ...prev,
            {
              id: nextId(),
              role: "assistant",
              content: detail.keyProblem
                ? `${detail.message}\n\nأضف مفتاحاً جديداً من «إعدادات الذكاء الاصطناعي» في استوديو المقررات، أو فعّل وضع التجربة.`
                : detail.message,
              actions: [],
              error: true,
            },
          ]);
          setError(detail.message);
          return;
        }
        const reply = String(data?.reply ?? "").trim() || "تم التنفيذ.";
        const actions: AgentAction[] = Array.isArray(data?.actions) ? (data.actions as AgentAction[]) : [];
        const modelLabel = typeof data?.model === "string" ? data.model : effectiveModel;
        const assistantMsg: ChatMessage = { id: nextId(), role: "assistant", content: reply, actions, model: modelLabel };
        setMessages((prev) => [...prev, assistantMsg]);
        void persistMessage(conversationId, {
          role: "assistant",
          content: reply,
          actions,
          model: modelLabel,
        });
        if (actions.length) onActions?.(actions);
      } catch (err) {
        const detail = await readError(err);
        setError(detail.message);
        setMessages((prev) => [...prev, { id: nextId(), role: "assistant", content: detail.message, actions: [], error: true }]);
      } finally {
        setSending(false);
        setAttachment(null);
        setFileWarning(null);
        setFileError(null);
        if (fileRef.current) fileRef.current.value = "";
      }
    },
    [attachment, context, conversationId, effectiveKey, effectiveMock, effectiveModel, effectiveProvider, input, messages, onActions, persistMessage, preview, sending],
  );

  // The lessons board and studio can hand over a ready prompt via ?prompt=.
  useEffect(() => {
    if (didAutoSend.current) return;
    const seed = initialPrompt ?? searchParams.get("prompt") ?? "";
    if (!seed.trim()) return;
    didAutoSend.current = true;
    if (preview) {
      setInput(seed.trim());
      return;
    }
    void send(seed.trim());
  }, [initialPrompt, preview, searchParams, send]);

  async function onPickFile(file: File | null) {
    setFileError(null);
    setFileWarning(null);
    setAttachment(null);
    if (!file) return;
    const kind = sourceKind(file);
    if (!kind) {
      setFileError(`«${file.name}» غير مدعوم. المدعوم: PDF، صور (PNG/JPG/WEBP/GIF/HEIC)، أو ملفات نصية (.txt/.md/.csv/.json).`);
      return;
    }
    if (file.size > MAX_UPLOAD_BYTES) {
      const mb = (file.size / 1024 / 1024).toFixed(1);
      setFileError(`«${file.name}» حجمه ${mb} ميغابايت، والحد ${Math.round(MAX_UPLOAD_BYTES / 1024 / 1024)} ميغابايت. صغّر الملف أو اضغطه ثم أعد المحاولة.`);
      return;
    }
    try {
      const bytes = new Uint8Array(await file.arrayBuffer());
      setAttachment({ name: file.name, mime: sourceMime(file, kind), base64: toBase64(bytes), bytes: file.size });
      if (file.size > LARGE_UPLOAD_BYTES) {
        setFileWarning("الملف أكبر من 3 ميغابايت؛ قد يرفض الخادم الطلب. يُفضَّل تصغير الملف.");
      }
    } catch {
      setFileError(`تعذّرت قراءة «${file.name}» — قد يكون الملف تالفاً أو محمياً بكلمة سر.`);
    }
  }

  function newConversation() {
    setMessages([]);
    setConversationId(null);
    setError(null);
    setAttachment(null);
  }

  return (
    <div className="flex min-h-0 flex-col overflow-hidden rounded-2xl border border-white/10 bg-white/[0.03]" dir="rtl">
      <header className="flex flex-wrap items-center justify-between gap-2 border-b border-white/10 bg-white/[0.03] px-4 py-3">
        <div className="flex items-center gap-2.5">
          <span className="flex h-9 w-9 items-center justify-center rounded-xl border border-exec-gold/30 bg-exec-gold/15 text-exec-gold">
            <Icon name="sparkles" className="h-4 w-4" />
          </span>
          <div>
            <h2 className={`font-bold text-exec-text leading-tight ${compact ? "text-[14px]" : "text-[15px]"}`}>وكيل المقررات</h2>
            <p className="text-[11px] text-exec-muted">ينشئ الوحدات والدروس ويرتّبها وينشرها بأمرك</p>
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-1.5">
          {!preview && apiKeyProp === undefined && (
            <select
              aria-label="المزوّد"
              value={provider}
              onChange={(e) => {
                const next = e.target.value as AiProvider;
                setProvider(next);
                const options = modelOptionsFor(next, available[next]);
                const savedModel = window.localStorage.getItem(modelStorageKey(next));
                setModel(
                  savedModel && options.some((m) => m.id === savedModel)
                    ? savedModel
                    : (options[0]?.id ?? defaultModelFor(next)),
                );
              }}
              className="rounded-lg border border-white/10 bg-[#111821] px-2 py-1.5 text-[11px] font-bold text-exec-text focus:outline-none focus:ring-2 focus:ring-exec-gold/40"
            >
              {AI_PROVIDERS.map((p) => (
                <option key={p.id} value={p.id}>{p.label}</option>
              ))}
            </select>
          )}
          <select
            aria-label="النموذج"
            value={effectiveModel}
            onChange={(e) => setModel(e.target.value)}
            title={
              available[effectiveProvider]?.length
                ? `النماذج المتاحة لمفتاحك (${available[effectiveProvider].length}) — فحص المفتاح في إعدادات الذكاء الاصطناعي يحدّث القائمة`
                : "النماذج المدعومة في التطبيق"
            }
            className="rounded-lg border border-white/10 bg-[#111821] px-2 py-1.5 text-[11px] font-bold text-exec-text focus:outline-none focus:ring-2 focus:ring-exec-gold/40"
          >
            {modelOptions.map((m) => (
              <option key={m.id} value={m.id} title={m.hint}>
                {m.label}
              </option>
            ))}
          </select>
          {!preview && apiKeyProp === undefined && (
            <button
              type="button"
              onClick={() => setMock((v) => !v)}
              aria-pressed={mock}
              title="تشغيل تجريبي بدون مزوّد وبدون تعديل البيانات"
              className={`rounded-lg border px-2.5 py-1.5 text-[11px] font-bold transition-colors ${mock ? "border-amber-400/40 bg-amber-400/15 text-amber-300" : "border-white/10 bg-white/5 text-exec-muted hover:text-exec-text"}`}
            >
              {mock ? "وضع التجربة" : "تجربة"}
            </button>
          )}
          {!preview && (
            <button
              type="button"
              onClick={newConversation}
              className="rounded-lg border border-white/10 bg-white/5 px-2.5 py-1.5 text-[11px] font-bold text-exec-muted transition-colors hover:text-exec-text"
            >
              محادثة جديدة
            </button>
          )}
        </div>
      </header>

      {!preview && apiKeyProp === undefined && !effectiveKey.trim() && !effectiveMock && (
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-amber-400/20 bg-amber-400/10 px-4 py-2 text-[11px] text-amber-200">
          <span>لا يوجد مفتاح {providerInfo(effectiveProvider).label} محفوظ في هذا المتصفح — سيعمل المفتاح الافتراضي للخادم إن وُجد.</span>
          <Link href="/admin/curriculum/ai-studio" className="font-bold underline underline-offset-2">
            إعدادات الذكاء الاصطناعي
          </Link>
        </div>
      )}

      <div ref={listRef} className={`min-h-0 flex-1 space-y-4 overflow-y-auto px-4 py-4 ${compact ? "h-[360px]" : "h-[min(56vh,560px)]"}`}>
        {messages.length === 0 ? (
          <div className="flex h-full flex-col items-center justify-center gap-3 text-center">
            <span className="flex h-12 w-12 items-center justify-center rounded-2xl border border-exec-gold/25 bg-exec-gold/10 text-exec-gold">
              <Icon name="message" className="h-5 w-5" />
            </span>
            <div>
              <p className="text-[14px] font-bold text-exec-text">مرحباً بك في وكيل المقررات</p>
              <p className="mt-1 max-w-md text-[12px] leading-6 text-exec-muted">
                اطلب بالعربية ما تريد إنشاءه أو تنظيمه في المنهج، مثلاً: «أنشئ وحدة عن الصلاة ثم أضف فيها درسين ورتّبهما».
              </p>
            </div>
            <div className="flex flex-wrap justify-center gap-2">
              {SUGGESTIONS.slice(0, compact ? 3 : 5).map((s) => (
                <button
                  key={s}
                  type="button"
                  onClick={() => void send(s)}
                  className="rounded-full border border-white/10 bg-white/5 px-3 py-1.5 text-[11px] text-exec-text transition-colors hover:border-exec-gold/40 hover:bg-exec-gold/10"
                >
                  {s}
                </button>
              ))}
            </div>
          </div>
        ) : (
          messages.map((msg) => (
            <div key={msg.id} className={`flex ${msg.role === "user" ? "justify-start" : "justify-end"}`}>
              <div className={`max-w-[88%] ${msg.role === "user" ? "items-start" : "items-end"} flex flex-col gap-1.5`}>
                {msg.role === "assistant" && msg.actions && msg.actions.length > 0 && (
                  <div className="flex w-full flex-col gap-1.5">
                    {msg.actions.map((action, i) => (
                      <div
                        key={`${msg.id}_a${i}`}
                        className={`rounded-lg border px-3 py-2 text-[11px] ${action.ok ? "border-emerald-400/20 bg-emerald-400/10" : "border-rose-400/25 bg-rose-400/10"}`}
                      >
                        <div className="flex items-center gap-1.5 font-bold">
                          <span className={action.ok ? "text-emerald-300" : "text-rose-300"}>{action.ok ? "✓" : "✕"}</span>
                          <span className="text-exec-text">{action.summary}</span>
                        </div>
                        {action.detail && <p className={`mt-0.5 break-words ${action.ok ? "text-emerald-200/80" : "text-rose-200/90"}`}>{action.detail}</p>}
                      </div>
                    ))}
                  </div>
                )}
                <div
                  className={`whitespace-pre-wrap break-words rounded-2xl px-3.5 py-2.5 text-[13px] leading-7 ${
                    msg.role === "user"
                      ? "rounded-tr-sm border border-exec-gold/25 bg-exec-gold/15 text-exec-text"
                      : msg.error
                        ? "rounded-tl-sm border border-rose-400/25 bg-rose-400/10 text-rose-100"
                        : "rounded-tl-sm border border-white/10 bg-[#111821] text-exec-text"
                  }`}
                >
                  {msg.content}
                </div>
                {msg.role === "assistant" && msg.model && (
                  <span className="px-1 text-[10px] text-exec-muted">{msg.model === "mock" ? "معاينة" : msg.model}</span>
                )}
              </div>
            </div>
          ))
        )}
        {sending && (
          <div className="flex justify-end">
            <div className="flex items-center gap-2 rounded-2xl rounded-tl-sm border border-white/10 bg-[#111821] px-3.5 py-2.5 text-[12px] text-exec-muted" role="status">
              <span className="h-1.5 w-1.5 animate-bounce rounded-full bg-exec-gold [animation-delay:-0.2s]" />
              <span className="h-1.5 w-1.5 animate-bounce rounded-full bg-exec-gold [animation-delay:-0.1s]" />
              <span className="h-1.5 w-1.5 animate-bounce rounded-full bg-exec-gold" />
              الوكيل يعمل…
            </div>
          </div>
        )}
      </div>

      {error && (
        <div className="mx-4 mb-2 rounded-lg border border-rose-400/25 bg-rose-400/10 px-3 py-2 text-[12px] leading-6 text-rose-200" role="alert">
          {error}
        </div>
      )}

      {attachment && (
        <div className="mx-4 mb-2 flex items-center justify-between gap-2 rounded-lg border border-white/10 bg-white/5 px-3 py-2 text-[11px] text-exec-text">
          <span className="flex min-w-0 items-center gap-2">
            <Icon name="book" className="h-4 w-4 shrink-0 text-exec-gold" />
            <span className="truncate">{attachment.name}</span>
            <span className="shrink-0 text-exec-muted">{(attachment.bytes / 1024).toFixed(0)} ك.ب</span>
          </span>
          <button type="button" onClick={() => setAttachment(null)} aria-label="إزالة الملف" className="rounded p-1 text-exec-muted hover:text-exec-text">
            <Icon name="x" className="h-4 w-4" />
          </button>
        </div>
      )}
      {fileWarning && <p className="mx-4 mb-2 text-[11px] text-amber-300" role="status">{fileWarning}</p>}
      {fileError && <p className="mx-4 mb-2 text-[11px] text-rose-300" role="alert">{fileError}</p>}

      <form
        onSubmit={(e) => {
          e.preventDefault();
          void send();
        }}
        className="border-t border-white/10 bg-white/[0.02] p-3"
      >
        <div className="flex items-end gap-2">
          <input
            ref={fileRef}
            type="file"
            className="hidden"
            accept=".pdf,.txt,.md,.markdown,.csv,.json,image/*"
            onChange={(e) => void onPickFile(e.target.files?.[0] ?? null)}
          />
          <button
            type="button"
            onClick={() => fileRef.current?.click()}
            aria-label="إرفاق ملف"
            title="إرفاق ملف مصدر (PDF، صورة، نص)"
            className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-white/10 bg-white/5 text-exec-muted transition-colors hover:text-exec-gold"
          >
            <Icon name="book" className="h-4 w-4" />
          </button>
          <textarea
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter" && !e.shiftKey) {
                e.preventDefault();
                void send();
              }
            }}
            rows={1}
            placeholder="اكتب أمرك للوكيل بالعربية… (Enter للإرسال، Shift+Enter لسطر جديد)"
            aria-label="رسالتك للوكيل"
            className="max-h-32 min-h-[40px] flex-1 resize-none rounded-xl border border-white/10 bg-[#0F151D] px-3 py-2.5 text-[13px] leading-6 text-exec-text placeholder:text-exec-muted focus:outline-none focus:ring-2 focus:ring-exec-gold/40"
          />
          <button
            type="submit"
            disabled={sending || !input.trim()}
            className="flex h-10 items-center gap-1.5 rounded-xl bg-exec-gold px-4 text-[12px] font-bold text-[#0B0F14] transition-opacity hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-40"
          >
            <Icon name="send" className="h-4 w-4" />
            إرسال
          </button>
        </div>
        {!preview && apiKeyProp === undefined && (
          <p className="mt-2 px-1 text-[10px] text-exec-muted">
            المفاتيح والنماذج تُدار من{" "}
            <Link href="/admin/curriculum/ai-studio" className="text-exec-gold underline underline-offset-2">
              استوديو المقررات
            </Link>
            . المحادثات تُحفظ في حسابك.
          </p>
        )}
      </form>
    </div>
  );
}
