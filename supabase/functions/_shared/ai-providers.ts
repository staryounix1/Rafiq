// Shared provider layer for the curriculum agent and generator.
//
// One neutral chat/tool interface over six AI providers. Providers with an
// OpenAI-compatible API (OpenAI, Groq, OpenRouter, DeepSeek) share one adapter;
// Gemini and Anthropic have native adapters. The neutral message/tool shapes
// are converted on the way in and the reply is converted back, so callers never
// branch on the provider. Error classification (bad key / quota / other) is
// shared too, so every provider maps to the same Arabic guidance.

export type BuiltInProviderId = "openai" | "gemini" | "anthropic" | "groq" | "openrouter" | "deepseek";
export type ProviderId = BuiltInProviderId | `manual_${string}`;
export type ProviderFormat = "openai" | "gemini" | "anthropic";

export type ProviderInfo = {
  id: ProviderId;
  label: string;
  apiBase: string;
  envKey: string;
  keyPlaceholder: string;
  models: string[];
  defaultModel: string;
  supportsTools: boolean;
  supportsFiles: boolean;
  maxTokens: number;
  format?: ProviderFormat;
};

export const PROVIDER_IDS: BuiltInProviderId[] = ["openai", "gemini", "anthropic", "groq", "openrouter", "deepseek"];

export const PROVIDERS: Record<BuiltInProviderId, ProviderInfo> = {
  openai: {
    id: "openai",
    label: "OpenAI",
    apiBase: "https://api.openai.com/v1",
    envKey: "OPENAI_API_KEY",
    keyPlaceholder: "sk-...",
    models: ["gpt-4o-mini", "gpt-4o"],
    defaultModel: "gpt-4o-mini",
    supportsTools: true,
    supportsFiles: true,
    maxTokens: 8192,
  },
  gemini: {
    id: "gemini",
    label: "Gemini",
    apiBase: "https://generativelanguage.googleapis.com/v1beta",
    envKey: "GEMINI_API_KEY",
    keyPlaceholder: "AIza...",
    models: ["gemini-2.0-flash", "gemini-2.5-pro"],
    defaultModel: "gemini-2.0-flash",
    supportsTools: true,
    supportsFiles: true,
    maxTokens: 8192,
  },
  anthropic: {
    id: "anthropic",
    label: "Anthropic Claude",
    apiBase: "https://api.anthropic.com/v1",
    envKey: "ANTHROPIC_API_KEY",
    keyPlaceholder: "sk-ant-...",
    models: ["claude-haiku-4-5", "claude-sonnet-4-5"],
    defaultModel: "claude-haiku-4-5",
    supportsTools: true,
    supportsFiles: false,
    maxTokens: 8192,
  },
  groq: {
    id: "groq",
    label: "Groq",
    apiBase: "https://api.groq.com/openai/v1",
    envKey: "GROQ_API_KEY",
    keyPlaceholder: "gsk_...",
    models: ["llama-3.3-70b-versatile", "llama-3.1-8b-instant"],
    defaultModel: "llama-3.3-70b-versatile",
    supportsTools: true,
    supportsFiles: false,
    maxTokens: 8192,
  },
  openrouter: {
    id: "openrouter",
    label: "OpenRouter",
    apiBase: "https://openrouter.ai/api/v1",
    envKey: "OPENROUTER_API_KEY",
    keyPlaceholder: "sk-or-...",
    models: ["openai/gpt-4o-mini", "google/gemini-2.0-flash-001"],
    defaultModel: "openai/gpt-4o-mini",
    supportsTools: true,
    supportsFiles: false,
    maxTokens: 8192,
  },
  deepseek: {
    id: "deepseek",
    label: "DeepSeek",
    apiBase: "https://api.deepseek.com/v1",
    envKey: "DEEPSEEK_API_KEY",
    keyPlaceholder: "sk-...",
    models: ["deepseek-chat", "deepseek-reasoner"],
    defaultModel: "deepseek-chat",
    supportsTools: true,
    supportsFiles: false,
    maxTokens: 8192,
  },
};

export type CustomProviderConfig = {
  id?: unknown;
  name?: unknown;
  baseUrl?: unknown;
  format?: unknown;
  enabled?: unknown;
};

export type ResolveProviderResult =
  | { ok: true; info: ProviderInfo }
  | { ok: false; error: string; message: string };

export function normalizeModelId(model: string): string {
  return String(model ?? "")
    .trim()
    .replace(/^\/+/, "")
    .replace(/^models\/+/i, "")
    .replace(/:generateContent$/i, "");
}

export function normalizeBaseUrl(url: string): string {
  return String(url ?? "").trim().replace(/\/+$/, "");
}

export function providerFormat(info: ProviderInfo): ProviderFormat {
  if (info.format) return info.format;
  if (info.id === "gemini") return "gemini";
  if (info.id === "anthropic") return "anthropic";
  return "openai";
}

export function geminiBaseUrl(apiBase: string): string {
  const base = normalizeBaseUrl(apiBase);
  return base.replace(/\/models$/i, "");
}

export function geminiModelsUrl(apiBase: string): string {
  return `${geminiBaseUrl(apiBase)}/models?pageSize=200`;
}

export function geminiGenerateUrl(apiBase: string, model: string, apiKey: string): string {
  const normalized = normalizeModelId(model);
  if (!normalized) throw new ProviderError("other", "gemini", 400, "لم يُحدَّد نموذج Gemini صالح.");
  return `${geminiBaseUrl(apiBase)}/models/${normalized}:generateContent?key=${encodeURIComponent(apiKey)}`;
}

export function resolveProvider(value: unknown): BuiltInProviderId | null {
  if (value === undefined || value === null || value === "") return "openai";
  const id = String(value).trim().toLowerCase() as BuiltInProviderId;
  return PROVIDER_IDS.includes(id) ? id : null;
}

export function resolveProviderInfo(providerValue: unknown, customValue?: unknown): ResolveProviderResult {
  if (customValue !== undefined && customValue !== null) {
    if (typeof customValue !== "object" || Array.isArray(customValue)) {
      return { ok: false, error: "invalid_provider", message: "إعداد المزوّد اليدوي غير صالح." };
    }
    const raw = customValue as CustomProviderConfig;
    const id = String(raw.id ?? "").trim();
    if (!/^manual_[A-Za-z0-9._-]{1,48}$/.test(id)) {
      return { ok: false, error: "invalid_provider", message: "معرّف المزوّد اليدوي يجب أن يبدأ بـ manual_." };
    }
    if (raw.enabled === false) {
      return { ok: false, error: "provider_disabled", message: "هذا المزوّد معطّل — فعّله من إعدادات الذكاء الاصطناعي." };
    }
    const name = String(raw.name ?? "").trim().slice(0, 80) || id;
    const format = String(raw.format ?? "").trim().toLowerCase();
    if (format !== "openai" && format !== "gemini") {
      return { ok: false, error: "invalid_provider", message: "صيغة المزوّد يجب أن تكون openai أو gemini." };
    }
    let parsed: URL;
    try {
      parsed = new URL(normalizeBaseUrl(String(raw.baseUrl ?? "")));
    } catch {
      return { ok: false, error: "invalid_base_url", message: "رابط Base URL غير صالح." };
    }
    const local = parsed.hostname === "localhost" || parsed.hostname === "127.0.0.1";
    if (parsed.protocol !== "https:" && !(parsed.protocol === "http:" && local)) {
      return { ok: false, error: "invalid_base_url", message: "Base URL يجب أن يبدأ بـ https://." };
    }
    if (parsed.username || parsed.password || parsed.search || parsed.hash) {
      return { ok: false, error: "invalid_base_url", message: "Base URL لا يجب أن يحتوي بيانات دخول أو معاملات استعلام." };
    }
    const info: ProviderInfo = {
      id: id as ProviderId,
      label: name,
      apiBase: normalizeBaseUrl(parsed.toString()),
      envKey: "",
      keyPlaceholder: "API key",
      models: [],
      defaultModel: format === "gemini" ? "gemini-2.5-flash" : "gpt-4o-mini",
      supportsTools: true,
      supportsFiles: format === "openai",
      maxTokens: 8192,
      format,
    };
    return { ok: true, info };
  }
  const provider = resolveProvider(providerValue);
  if (provider) return { ok: true, info: PROVIDERS[provider] };
  return { ok: false, error: "unknown_provider", message: "مزوّد الذكاء الاصطناعي غير معروف." };
}

const MODEL_ID_PATTERN = /^[A-Za-z0-9._:/@+-]{1,120}$/;

export function resolveModel(provider: ProviderId, value: unknown, providerInfo?: ProviderInfo): string {
  const info = providerInfo ?? PROVIDERS[provider as BuiltInProviderId];
  if (typeof value === "string") {
    let id = value.trim();
    if (providerFormat(info) === "gemini") id = normalizeModelId(id);
    if (MODEL_ID_PATTERN.test(id)) return id;
  }
  return info.defaultModel;
}

export type ToolDef = {
  name: string;
  description: string;
  parameters: Record<string, unknown>;
};

export type ToolCall = { id: string; name: string; arguments: string };

export type AiMessage =
  | { role: "system"; content: string }
  | { role: "user"; content: string }
  | { role: "assistant"; content: string | null; toolCalls?: ToolCall[] }
  | { role: "tool"; toolCallId: string; name?: string; content: string };

export type ProviderErrorKind = "key" | "quota" | "other" | "tools_unsupported" | "files_unsupported";

export class ProviderError extends Error {
  kind: ProviderErrorKind;
  provider: ProviderId;
  status: number;
  detail: string;

  constructor(kind: ProviderErrorKind, provider: ProviderId, status: number, detail: string) {
    super(detail || providerErrorMessage(kind, provider, status));
    this.name = "ProviderError";
    this.kind = kind;
    this.provider = provider;
    this.status = status;
    this.detail = detail;
  }
}

export function assertToolsSupported(provider: ProviderInfo): void {
  if (!provider.supportsTools) {
    throw new ProviderError("tools_unsupported", provider.id, 400, providerErrorMessage("tools_unsupported", provider.id, 400));
  }
}

export function providerErrorMessage(kind: ProviderErrorKind, provider: ProviderId, status = 0, customLabel?: string): string {
  const label = customLabel ?? PROVIDERS[provider as BuiltInProviderId]?.label ?? String(provider);
  if (kind === "key") {
    return `المفتاح المدخل غير صالح أو منتهي الصلاحية — مزوّد ${label}. افتح «إعدادات الذكاء الاصطناعي» في الاستوديو وألصق مفتاحاً جديداً أو اختر مزوّداً آخر.`;
  }
  if (kind === "quota") {
    return `انتهت صلاحية أو رصيد هذا المفتاح (429 Quota Exhausted) — مزوّد ${label}. ألصق مفتاحاً آخر أو اختر مزوّداً آخر من «إعدادات الذكاء الاصطناعي» في الاستوديو.`;
  }
  if (kind === "files_unsupported") {
    return `مزوّد ${label} لا يدعم قراءة ملفات PDF أو الصور مباشرة — الصق النص يدوياً أو بدّل المزوّد إلى OpenAI أو Gemini.`;
  }
  if (kind === "tools_unsupported") {
    return `مزوّد ${label} لا يدعم استدعاء الأدوات — اختر مزوّداً آخر من «إعدادات الذكاء الاصطناعي» أو استعمل وضع التجربة.`;
  }
  return provider === "openai" ? "فشل نداء OpenAI." : `فشل نداء ${label} (HTTP ${status}).`;
}

export function missingKeyMessage(provider: ProviderId, customLabel?: string): string {
  const label = customLabel ?? PROVIDERS[provider as BuiltInProviderId]?.label ?? String(provider);
  if (provider === "openai") {
    return "مفتاح OpenAI غير مهيأ — أضف مفتاحاً من «إعدادات الذكاء الاصطناعي» في الاستوديو، أو شغّل وضع التجربة (Mock).";
  }
  return `مفتاح ${label} غير مهيأ — أضف مفتاحاً لمزوّد ${label} من «إعدادات الذكاء الاصطناعي» في الاستوديو، أو اختر مزوّداً آخر، أو شغّل وضع التجربة (Mock).`;
}

type FetchImpl = typeof fetch;

const DEFAULT_TIMEOUT_MS = 60_000;
const MAX_ATTEMPTS = 2;
const RETRY_DELAY_MS = 150;

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function detailFromText(text: string): string {
  if (!text) return "";
  try {
    const parsed = JSON.parse(text);
    const err = parsed?.error;
    if (typeof err === "string") return err.slice(0, 300);
    if (err?.message) return String(err.message).slice(0, 300);
    if (parsed?.message) return String(parsed.message).slice(0, 300);
    if (parsed?.promptFeedback?.blockReason) return `blocked: ${parsed.promptFeedback.blockReason}`;
  } catch {
    /* raw text below */
  }
  return text.slice(0, 300);
}

function classifyStatus(status: number, signal: string): ProviderErrorKind {
  const s = signal.toLowerCase();
  if (
    status === 401 ||
    status === 403 ||
    /invalid[_\s-]?api[_\s-]?key|incorrect api key|api key not valid|invalid x-api-key|authentication|unauthorized|permission_denied/.test(s)
  ) {
    return "key";
  }
  if (
    status === 429 ||
    /insufficient_quota|quota|billing|credit|resource_exhausted|rate.?limit|too many requests/.test(s)
  ) {
    return "quota";
  }
  return "other";
}

function isRetryable(status: number): boolean {
  return status === 429 || status >= 500;
}

function redactLogUrl(url: string): string {
  try {
    const parsed = new URL(url);
    if (parsed.searchParams.has("key")) parsed.searchParams.set("key", "[redacted]");
    return parsed.toString();
  } catch {
    return url.replace(/([?&]key=)[^&]*/gi, "$1[redacted]");
  }
}

function sanitizeLogBody(text: string): string {
  return text.replace(/sk-[A-Za-z0-9_-]{8,}/g, "[redacted]").slice(0, 1500);
}

async function requestJson(
  provider: ProviderId,
  url: string,
  init: RequestInit,
  timeoutMs: number,
  fetchImpl: FetchImpl,
  logContext?: { model?: string },
): Promise<unknown> {
  let lastError: ProviderError | null = null;
  const method = (init.method ?? "GET").toUpperCase();
  const safeUrl = redactLogUrl(url);
  for (let attempt = 0; attempt < MAX_ATTEMPTS; attempt++) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);
    console.info(
      JSON.stringify({
        event: "ai_request",
        provider,
        model: logContext?.model ?? null,
        method,
        url: safeUrl,
        attempt: attempt + 1,
      }),
    );
    let res: Response;
    try {
      res = await fetchImpl(url, { ...init, signal: controller.signal });
    } catch (err) {
      clearTimeout(timer);
      const aborted = err instanceof Error && err.name === "AbortError";
      const message = aborted ? "انتهت مهلة الطلب." : String(err);
      console.error(
        JSON.stringify({
          event: "ai_response_error",
          provider,
          model: logContext?.model ?? null,
          method,
          url: safeUrl,
          status: 0,
          error: message,
        }),
      );
      lastError = new ProviderError("other", provider, 0, message);
      if (attempt < MAX_ATTEMPTS - 1) {
        await sleep(RETRY_DELAY_MS);
        continue;
      }
      throw lastError;
    }
    clearTimeout(timer);
    const text = await res.text();
    console.info(
      JSON.stringify({
        event: "ai_response",
        provider,
        model: logContext?.model ?? null,
        method,
        url: safeUrl,
        status: res.status,
        ok: res.ok,
        body: sanitizeLogBody(text),
      }),
    );
    if (!res.ok) {
      const detail = detailFromText(text);
      const kind = classifyStatus(res.status, detail);
      lastError = new ProviderError(kind, provider, res.status, detail);
      if (attempt < MAX_ATTEMPTS - 1 && isRetryable(res.status)) {
        await sleep(RETRY_DELAY_MS);
        continue;
      }
      throw lastError;
    }
    try {
      return text ? JSON.parse(text) : {};
    } catch {
      throw new ProviderError("other", provider, res.status, "رد غير صالح من المزوّد.");
    }
  }
  throw lastError ?? new ProviderError("other", provider, 0, "تعذّر الاتصال بالمزوّد.");
}

// ---------------------------------------------------------------------------
// Key check: validates a provider key against its models endpoint and returns
// the chat-capable model ids that key can use.
// ---------------------------------------------------------------------------
const NON_CHAT_MODEL = /embed|moderation|whisper|tts|dall-e|imagen|veo|audio|realtime|transcribe|sora|search-preview|computer-use/i;
const MAX_DISCOVERED_MODELS = 60;

export type KeyCheckOptions = { provider: ProviderId; apiKey: string; fetchImpl?: FetchImpl; providerInfo?: ProviderInfo };

export async function checkKey(opts: KeyCheckOptions): Promise<string[]> {
  const info = opts.providerInfo ?? PROVIDERS[opts.provider as BuiltInProviderId];
  if (!info) throw new ProviderError("other", opts.provider, 400, "مزوّد الذكاء الاصطناعي غير معروف.");
  const fetchImpl = opts.fetchImpl ?? fetch;
  const format = providerFormat(info);
  const headers: Record<string, string> = {};
  let url = `${normalizeBaseUrl(info.apiBase)}/models`;
  if (format === "gemini") {
    headers["x-goog-api-key"] = opts.apiKey;
    url = geminiModelsUrl(info.apiBase);
  } else if (format === "anthropic") {
    headers["x-api-key"] = opts.apiKey;
    headers["anthropic-version"] = "2023-06-01";
  } else {
    headers.Authorization = `Bearer ${opts.apiKey}`;
  }
  // OpenRouter's /models listing is public, so /key is what proves the key works.
  if (info.id === "openrouter") {
    await requestJson(info.id, `${info.apiBase}/key`, { method: "GET", headers }, 15_000, fetchImpl);
  }
  const data = (await requestJson(info.id, url, { method: "GET", headers }, 15_000, fetchImpl)) as {
    data?: { id?: unknown }[];
    models?: { name?: unknown; supportedGenerationMethods?: unknown }[];
  };
  let ids: string[] = [];
  if (format === "gemini") {
    ids = (Array.isArray(data?.models) ? data.models : [])
      .filter((m) => !Array.isArray(m?.supportedGenerationMethods) || m.supportedGenerationMethods.includes("generateContent"))
      .map((m) => normalizeModelId(String(m?.name ?? "")))
      .filter(Boolean);
  } else {
    ids = (Array.isArray(data?.data) ? data.data : []).map((m) => String(m?.id ?? "")).filter(Boolean);
  }
  ids = [...new Set(ids)].filter((id) => !NON_CHAT_MODEL.test(id)).sort();
  const supported = info.models;
  const ordered = [...supported.filter((s) => ids.includes(s)), ...ids.filter((id) => !supported.includes(id))];
  return ordered.slice(0, MAX_DISCOVERED_MODELS);
}

// ---------------------------------------------------------------------------
// OpenAI-compatible adapters (OpenAI, Groq, OpenRouter, DeepSeek)
// ---------------------------------------------------------------------------
function toOpenAiMessages(messages: AiMessage[]): Record<string, unknown>[] {
  return messages.map((m) => {
    if (m.role === "assistant") {
      return {
        role: "assistant",
        content: m.content ?? null,
        ...(m.toolCalls?.length
          ? {
              tool_calls: m.toolCalls.map((tc) => ({
                id: tc.id,
                type: "function",
                function: { name: tc.name, arguments: tc.arguments },
              })),
            }
          : {}),
      };
    }
    if (m.role === "tool") {
      return { role: "tool", tool_call_id: m.toolCallId, content: m.content };
    }
    return { role: m.role, content: m.content };
  });
}

async function chatOpenAiCompatible(
  info: ProviderInfo,
  req: ChatRequest,
  fetchImpl: FetchImpl,
): Promise<ChatResult> {
  const messages = toOpenAiMessages(req.messages);
  const body: Record<string, unknown> = {
    model: req.model,
    messages,
    max_tokens: req.maxTokens ?? info.maxTokens,
  };
  if (req.tools?.length) {
    body.tools = req.tools.map((t) => ({
      type: "function",
      function: { name: t.name, description: t.description, parameters: t.parameters },
    }));
    body.tool_choice = "auto";
  }
  if (req.json) {
    if (info.id === "openai" && req.responseSchema) {
      body.response_format = { type: "json_schema", name: req.responseSchema.name, schema: req.responseSchema.schema };
    } else {
      body.response_format = { type: "json_object" };
    }
  }
  const payload = (await requestJson(
    info.id,
    `${info.apiBase}/chat/completions`,
    {
      method: "POST",
      headers: {
        Authorization: `Bearer ${req.apiKey}`,
        "Content-Type": "application/json",
        ...(info.id === "openrouter" ? { "X-Title": "Rafiq Curriculum Studio" } : {}),
      },
      body: JSON.stringify(body),
    },
    req.timeoutMs ?? DEFAULT_TIMEOUT_MS,
    fetchImpl,
    { model: req.model },
  )) as {
    choices?: { message?: { content?: string | null; tool_calls?: { id?: string; function?: { name?: string; arguments?: string } }[] } }[];
  };
  const message = payload?.choices?.[0]?.message;
  if (!message) throw new ProviderError("other", info.id, 502, "لم يعد المزوّد أي رد.");
  const toolCalls: ToolCall[] = Array.isArray(message.tool_calls)
    ? message.tool_calls.map((tc, i) => ({
        id: tc?.id || `call_${i}`,
        name: String(tc?.function?.name ?? ""),
        arguments: String(tc?.function?.arguments ?? "{}"),
      }))
    : [];
  return { content: typeof message.content === "string" ? message.content : "", toolCalls };
}

// ---------------------------------------------------------------------------
// Gemini native adapter
// ---------------------------------------------------------------------------
function sanitizeGeminiSchema(value: unknown): unknown {
  if (Array.isArray(value)) return value.map(sanitizeGeminiSchema);
  if (value && typeof value === "object") {
    const out: Record<string, unknown> = {};
    for (const [key, val] of Object.entries(value as Record<string, unknown>)) {
      if (key === "additionalProperties" || key === "$schema" || key === "default") continue;
      out[key] = sanitizeGeminiSchema(val);
    }
    return out;
  }
  return value;
}

function parseToolArgs(raw: string): Record<string, unknown> {
  try {
    const parsed = JSON.parse(raw || "{}");
    return parsed && typeof parsed === "object" ? parsed : {};
  } catch {
    return {};
  }
}

function toGeminiContents(messages: AiMessage[]): { system: string; contents: Record<string, unknown>[] } {
  const systemParts: string[] = [];
  const contents: Record<string, unknown>[] = [];
  for (const m of messages) {
    if (m.role === "system") {
      systemParts.push(m.content);
      continue;
    }
    if (m.role === "assistant") {
      const parts: Record<string, unknown>[] = [];
      if (m.content) parts.push({ text: m.content });
      for (const tc of m.toolCalls ?? []) {
        parts.push({ functionCall: { name: tc.name, args: parseToolArgs(tc.arguments) } });
      }
      contents.push({ role: "model", parts: parts.length ? parts : [{ text: "" }] });
      continue;
    }
    if (m.role === "tool") {
      let responseObj: unknown;
      try {
        responseObj = JSON.parse(m.content);
      } catch {
        responseObj = { content: m.content };
      }
      const part = {
        functionResponse: {
          name: m.name ?? "tool",
          response: responseObj && typeof responseObj === "object" ? responseObj : { content: m.content },
        },
      };
      const last = contents[contents.length - 1];
      if (last && last.role === "user" && Array.isArray(last.parts)) {
        (last.parts as Record<string, unknown>[]).push(part);
      } else {
        contents.push({ role: "user", parts: [part] });
      }
      continue;
    }
    const last = contents[contents.length - 1];
    if (
      last &&
      last.role === "user" &&
      Array.isArray(last.parts) &&
      !(last.parts as Record<string, unknown>[]).some((p) => "functionResponse" in p)
    ) {
      (last.parts as Record<string, unknown>[]).push({ text: m.content });
    } else {
      contents.push({ role: "user", parts: [{ text: m.content }] });
    }
  }
  return { system: systemParts.join("\n\n"), contents };
}

async function geminiGenerate(
  info: ProviderInfo,
  apiKey: string,
  model: string,
  body: Record<string, unknown>,
  timeoutMs: number,
  fetchImpl: FetchImpl,
): Promise<Record<string, unknown>> {
  const normalizedModel = normalizeModelId(model);
  const url = geminiGenerateUrl(info.apiBase, normalizedModel, apiKey);
  return (await requestJson(
    info.id,
    url,
    {
      method: "POST",
      headers: { "x-goog-api-key": apiKey, "Content-Type": "application/json" },
      body: JSON.stringify(body),
    },
    timeoutMs,
    fetchImpl,
    { model: normalizedModel },
  )) as Record<string, unknown>;
}

async function chatGemini(info: ProviderInfo, req: ChatRequest, fetchImpl: FetchImpl): Promise<ChatResult> {
  const { system, contents } = toGeminiContents(req.messages);
  const body: Record<string, unknown> = {
    contents,
    generationConfig: {
      maxOutputTokens: req.maxTokens ?? info.maxTokens,
      ...(req.json ? { responseMimeType: "application/json" } : {}),
    },
  };
  if (system) body.systemInstruction = { parts: [{ text: system }] };
  if (req.tools?.length) {
    body.tools = [
      {
        functionDeclarations: req.tools.map((t) => ({
          name: t.name,
          description: t.description,
          parameters: sanitizeGeminiSchema(t.parameters),
        })),
      },
    ];
  }
  const payload = (await geminiGenerate(
    info,
    req.apiKey,
    req.model,
    body,
    req.timeoutMs ?? DEFAULT_TIMEOUT_MS,
    fetchImpl,
  )) as {
    candidates?: {
      content?: {
        parts?: { text?: string; functionCall?: { name?: string; args?: Record<string, unknown> } }[];
      };
    }[];
  };
  const parts = payload?.candidates?.[0]?.content?.parts;
  if (!Array.isArray(parts)) throw new ProviderError("other", info.id, 502, "لم يعد Gemini أي رد.");
  let content = "";
  const toolCalls: ToolCall[] = [];
  parts.forEach((part, i) => {
    if (typeof part?.text === "string") content += part.text;
    if (part?.functionCall?.name) {
      toolCalls.push({
        id: `call_${i}_${part.functionCall.name}`,
        name: part.functionCall.name,
        arguments: JSON.stringify(part.functionCall.args ?? {}),
      });
    }
  });
  return { content, toolCalls };
}

// ---------------------------------------------------------------------------
// Anthropic native adapter
// ---------------------------------------------------------------------------
function toAnthropicMessages(messages: AiMessage[]): { system: string; messages: Record<string, unknown>[] } {
  const systemParts: string[] = [];
  const out: Record<string, unknown>[] = [];
  const push = (role: "user" | "assistant", blocks: Record<string, unknown>[]) => {
    const last = out[out.length - 1];
    if (last && last.role === role && Array.isArray(last.content)) {
      (last.content as Record<string, unknown>[]).push(...blocks);
      return;
    }
    out.push({ role, content: blocks });
  };
  for (const m of messages) {
    if (m.role === "system") {
      systemParts.push(m.content);
      continue;
    }
    if (m.role === "tool") {
      push("user", [{ type: "tool_result", tool_use_id: m.toolCallId, content: m.content }]);
      continue;
    }
    if (m.role === "assistant") {
      const blocks: Record<string, unknown>[] = [];
      if (m.content) blocks.push({ type: "text", text: m.content });
      for (const tc of m.toolCalls ?? []) {
        blocks.push({ type: "tool_use", id: tc.id, name: tc.name, input: parseToolArgs(tc.arguments) });
      }
      push("assistant", blocks.length ? blocks : [{ type: "text", text: "" }]);
      continue;
    }
    push("user", [{ type: "text", text: m.content }]);
  }
  return { system: systemParts.join("\n\n"), messages: out };
}

async function chatAnthropic(info: ProviderInfo, req: ChatRequest, fetchImpl: FetchImpl): Promise<ChatResult> {
  const { system, messages } = toAnthropicMessages(req.messages);
  const systemText = req.json
    ? `${system}${system ? "\n\n" : ""}أعد الناتج بصيغة JSON صالحة فقط دون أي نص آخر أو أسوار شيفرة.`
    : system;
  const body: Record<string, unknown> = {
    model: req.model,
    max_tokens: req.maxTokens ?? info.maxTokens,
    messages,
    ...(systemText ? { system: systemText } : {}),
    ...(req.tools?.length
      ? {
          tools: req.tools.map((t) => ({
            name: t.name,
            description: t.description,
            input_schema: t.parameters,
          })),
        }
      : {}),
  };
  const payload = (await requestJson(
    info.id,
    `${info.apiBase}/messages`,
    {
      method: "POST",
      headers: {
        "x-api-key": req.apiKey,
        "anthropic-version": "2023-06-01",
        "Content-Type": "application/json",
      },
      body: JSON.stringify(body),
    },
    req.timeoutMs ?? DEFAULT_TIMEOUT_MS,
    fetchImpl,
    { model: req.model },
  )) as { content?: { type?: string; text?: string; id?: string; name?: string; input?: Record<string, unknown> }[] };
  const blocks = payload?.content;
  if (!Array.isArray(blocks)) throw new ProviderError("other", info.id, 502, "لم يعد Anthropic أي رد.");
  let content = "";
  const toolCalls: ToolCall[] = [];
  for (const block of blocks) {
    if (block?.type === "text" && typeof block.text === "string") content += block.text;
    if (block?.type === "tool_use" && block.name) {
      toolCalls.push({
        id: block.id || `toolu_${toolCalls.length}`,
        name: block.name,
        arguments: JSON.stringify(block.input ?? {}),
      });
    }
  }
  return { content, toolCalls };
}

// ---------------------------------------------------------------------------
// Public chat interface
// ---------------------------------------------------------------------------
export type ResponseSchema = { name: string; schema: Record<string, unknown> };

export type ChatRequest = {
  provider: ProviderId;
  providerInfo?: ProviderInfo;
  apiKey: string;
  model: string;
  messages: AiMessage[];
  tools?: ToolDef[];
  json?: boolean;
  responseSchema?: ResponseSchema;
  maxTokens?: number;
  timeoutMs?: number;
  fetchImpl?: FetchImpl;
};

export type ChatResult = { content: string; toolCalls: ToolCall[] };

export async function chat(req: ChatRequest): Promise<ChatResult> {
  const info = req.providerInfo ?? PROVIDERS[req.provider as BuiltInProviderId];
  if (!info) throw new ProviderError("other", req.provider, 400, "مزوّد الذكاء الاصطناعي غير معروف.");
  if (req.tools?.length) assertToolsSupported(info);
  const fetchImpl = req.fetchImpl ?? fetch;
  const format = providerFormat(info);
  if (format === "gemini") return chatGemini(info, req, fetchImpl);
  if (format === "anthropic") return chatAnthropic(info, req, fetchImpl);
  return chatOpenAiCompatible(info, req, fetchImpl);
}

// ---------------------------------------------------------------------------
// Source extraction (PDF / image / text)
// ---------------------------------------------------------------------------
export type SourceFile = { base64: string; mime: string; name: string };

function sourceBytes(file: SourceFile): Uint8Array | null {
  try {
    return Uint8Array.from(atob(file.base64 || ""), (c) => c.charCodeAt(0));
  } catch {
    return null;
  }
}

function isPlainText(bytes: Uint8Array): boolean {
  if (!bytes.length) return false;
  const sample = bytes.subarray(0, 4096);
  for (const b of sample) {
    if (b === 0 || (b < 9) || (b > 13 && b < 32)) return false;
  }
  try {
    new TextDecoder("utf-8", { fatal: true }).decode(sample);
    return true;
  } catch {
    return false;
  }
}

function sniffMime(bytes: Uint8Array): string {
  const starts = (...sig: number[]) => sig.every((v, i) => bytes[i] === v);
  if (starts(0x25, 0x50, 0x44, 0x46, 0x2d)) return "application/pdf";
  if (starts(0x89, 0x50, 0x4e, 0x47)) return "image/png";
  if (starts(0xff, 0xd8, 0xff)) return "image/jpeg";
  if (starts(0x47, 0x49, 0x46, 0x38)) return "image/gif";
  if (starts(0x52, 0x49, 0x46, 0x46) && bytes[8] === 0x57 && bytes[9] === 0x45) return "image/webp";
  return "application/octet-stream";
}

function sourceKind(file: SourceFile, bytes: Uint8Array | null): "pdf" | "image" | "text" {
  const sniffed = bytes ? sniffMime(bytes) : "application/octet-stream";
  if (sniffed === "application/pdf") return "pdf";
  if (sniffed.startsWith("image/")) return "image";
  if (bytes && isPlainText(bytes) && (!file.mime || file.mime.startsWith("text/") || file.mime === "application/json")) {
    return "text";
  }
  return "image";
}

export async function extractTextFromFile(opts: {
  provider: ProviderId;
  providerInfo?: ProviderInfo;
  apiKey: string;
  model: string;
  file: SourceFile;
  prompt: string;
  maxChars?: number;
  timeoutMs?: number;
  fetchImpl?: FetchImpl;
}): Promise<string> {
  const info = opts.providerInfo ?? PROVIDERS[opts.provider as BuiltInProviderId];
  if (!info) throw new ProviderError("other", opts.provider, 400, "مزوّد الذكاء الاصطناعي غير معروف.");
  const maxChars = opts.maxChars ?? 20000;
  const bytes = sourceBytes(opts.file);
  const kind = sourceKind(opts.file, bytes);
  if (kind === "text") {
    try {
      return new TextDecoder().decode(bytes ?? new Uint8Array()).slice(0, maxChars);
    } catch {
      return "";
    }
  }
  const fileMime = opts.file.mime && opts.file.mime !== "application/octet-stream"
    ? opts.file.mime
    : sniffMime(bytes ?? new Uint8Array());
  const fetchImpl = opts.fetchImpl ?? fetch;
  const timeoutMs = opts.timeoutMs ?? DEFAULT_TIMEOUT_MS;
  if (!info.supportsFiles) {
    throw new ProviderError(
      "files_unsupported",
      opts.provider,
      422,
      providerErrorMessage("files_unsupported", opts.provider, 422, info.label),
    );
  }
  if (providerFormat(info) === "gemini") {
    const mime = fileMime;
    const payload = (await geminiGenerate(
      info,
      opts.apiKey,
      opts.model,
      {
        contents: [
          {
            role: "user",
            parts: [
              { text: opts.prompt },
              { inline_data: { mime_type: mime, data: opts.file.base64 } },
            ],
          },
        ],
        generationConfig: { maxOutputTokens: 8192 },
      },
      timeoutMs,
      fetchImpl,
    )) as { candidates?: { content?: { parts?: { text?: string }[] } }[] };
    const parts = payload?.candidates?.[0]?.content?.parts ?? [];
    const text = parts.map((p) => (typeof p?.text === "string" ? p.text : "")).join("").trim();
    return text.slice(0, maxChars);
  }
  if (info.id === "openai") {
    if (kind === "pdf") {
      const payload = (await requestJson(
        "openai",
        "https://api.openai.com/v1/responses",
        {
          method: "POST",
          headers: { Authorization: `Bearer ${opts.apiKey}`, "Content-Type": "application/json" },
          body: JSON.stringify({
            model: opts.model,
            input: [
              {
                role: "user",
                content: [
                  { type: "input_text", text: opts.prompt },
                  { type: "input_file", filename: opts.file.name, file_data: `data:${fileMime};base64,${opts.file.base64}` },
                ],
              },
            ],
          }),
        },
        timeoutMs,
        fetchImpl,
      )) as { output_text?: string };
      return typeof payload?.output_text === "string" ? payload.output_text.trim().slice(0, maxChars) : "";
    }
    const payload = (await requestJson(
      "openai",
      "https://api.openai.com/v1/chat/completions",
      {
        method: "POST",
        headers: { Authorization: `Bearer ${opts.apiKey}`, "Content-Type": "application/json" },
        body: JSON.stringify({
          model: opts.model,
          messages: [
            {
              role: "user",
              content: [
                { type: "text", text: opts.prompt },
                { type: "image_url", image_url: { url: `data:${fileMime};base64,${opts.file.base64}` } },
              ],
            },
          ],
        }),
      },
      timeoutMs,
      fetchImpl,
    )) as { choices?: { message?: { content?: string } }[] };
    const content = payload?.choices?.[0]?.message?.content;
    return typeof content === "string" ? content.trim().slice(0, maxChars) : "";
  }
  throw new ProviderError(
    "files_unsupported",
    opts.provider,
    422,
    providerErrorMessage("files_unsupported", opts.provider, 422),
  );
}

export function parseJsonContent(content: string): unknown {
  let text = content.trim();
  const fence = /^```(?:json)?\s*([\s\S]*?)\s*```$/i.exec(text);
  if (fence) text = fence[1].trim();
  if (!text.startsWith("{") && !text.startsWith("[")) {
    const start = text.indexOf("{");
    const end = text.lastIndexOf("}");
    if (start >= 0 && end > start) text = text.slice(start, end + 1);
  }
  return JSON.parse(text);
}
