"use client";

import { Suspense, useEffect, useMemo, useRef, useState } from "react";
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
  modelsForProvider,
  normalizeModelId,
  providerInfo,
  readAvailableModels,
  saveAiChoice,
  saveAvailableModels,
  useAvailableModels,
  type AiProvider,
} from "@/components/admin/agent-chat";
import { AiProviderManager } from "@/components/admin/ai-provider-manager";
import { supabase } from "@/lib/supabase";
import { validateCurriculumBundle, type AuditResult } from "@/lib/curriculum/validator";
import type { CurriculumBundle } from "@/lib/curriculum/validator";
import type { LessonBlock, LessonRecord, Question } from "@/lib/content/types";
import { LessonExperience } from "@/components/experience/lesson-experience";
import { Btn, Notice, Spinner, inputClass } from "@/components/admin/ui";

type CycleRow = { id: string; name: string; sort: number };
type LevelRow = { id: string; name: string; cycle_id: string; sort: number };
type SubjectRow = { id: string; name: string; level_id: string; sort: number };
type UnitRow = { id: string; title: string; entry: string | null; subject_id: string; sort: number };

const PRESETS = [
  { id: "hifz", icon: "🎙️", label: "حفظ وتسميع", hint: "قرآن، أناشيد، قراءة" },
  { id: "mantiq", icon: "📐", label: "منطق وبناء المفاهيم", hint: "رياضيات، علوم" },
  { id: "qissa", icon: "📖", label: "قصة واستكشاف", hint: "اجتماعيات، حكاية" },
];

const PIPELINE_STEPS = [
  "استخراج المصدر",
  "التحليل الديداكتيكي",
  "صياغة الأهداف",
  "الهندسة البيداغوجية",
  "التدقيق والمطابقة",
];

const MAX_UPLOAD_BYTES = 4 * 1024 * 1024;
const LARGE_UPLOAD_BYTES = 3 * 1024 * 1024;
const TEXT_EXTENSIONS = /\.(txt|md|markdown|csv|json)$/i;
const IMAGE_EXTENSIONS = /\.(png|jpe?g|webp|gif|heic|heif)$/i;

type SourceFile = { name: string; mime: string; base64: string; bytes: number };
type SourceKind = "pdf" | "image" | "text";

function extensionOf(name: string) {
  const match = /\.([A-Za-z0-9]+)$/.exec(name.trim());
  return match ? `.${match[1].toLowerCase()}` : "";
}

function isTextFile(file: File) {
  return file.type.startsWith("text/") || TEXT_EXTENSIONS.test(file.name);
}

// Android file pickers often hand back an empty MIME type, so the extension
// decides whenever the type says nothing.
function sourceKind(file: File): SourceKind | null {
  const type = file.type.toLowerCase();
  if (type === "application/pdf") return "pdf";
  if (type.startsWith("image/")) return "image";
  if (isTextFile(file)) return "text";
  if (/\.pdf$/i.test(file.name)) return "pdf";
  if (IMAGE_EXTENSIONS.test(file.name)) return "image";
  return null;
}

// The server keys off the MIME type, so send one even when the picker left it blank.
function sourceMime(file: File, kind: SourceKind) {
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

const BENCH_SOURCE = `سورة الفاتحة
بسم الله الرحمن الرحيم
الحمد لله رب العالمين
الرحمن الرحيم
مالك يوم الدين
إياك نعبد وإياك نستعين
اهدنا الصراط المستقيم
صراط الذين أنعمت عليهم غير المغضوب عليهم ولا الضالين
عدد آياتها سبع آيات.`;

function bySort<T extends { sort: number }>(a: T, b: T) {
  return (a.sort ?? 0) - (b.sort ?? 0);
}

// Signed-out preview fixtures (also the mock generation bundle) — labelled mock.
const FIXTURE_CYCLES: CycleRow[] = [{ id: "c1", name: "التعليم الابتدائي", sort: 1 }];
const FIXTURE_LEVELS: LevelRow[] = [{ id: "l1", name: "المستوى الأول", cycle_id: "c1", sort: 1 }];
const FIXTURE_SUBJECTS: SubjectRow[] = [{ id: "s1", name: "التربية الإسلامية", level_id: "l1", sort: 1 }];
const FIXTURE_UNITS: UnitRow[] = [{ id: "u1", title: "سورة الفاتحة", entry: "مدخل الفاتحة", subject_id: "s1", sort: 1 }];

const MOCK_BUNDLE: CurriculumBundle = {
  lessonId: "mock",
  sourceText: BENCH_SOURCE,
  analysis: {
    reference: { files: [{ name: "كتاب المنيهج.pdf", quote: "سورة الفاتحة", origin: "source" }] },
    elements: [
      { id: "E1", text: "الهدف الأول: أن يتلو المتعلم السورة تلاوة صحيحة.", quote: "إياك نعبد وإياك نستعين", origin: "source" },
      { id: "E2", text: "الهدف الثاني: أن يُلاحظ المتعلم عدد آيات السورة.", quote: "عدد آياتها سبع آيات", origin: "source" },
    ],
    week: "غير محدد",
    academic_year: "غير محدد",
  },
  design: {
    duration_ref: { total_minutes: 45, origin: "proposal" },
    week: "غير محدد",
    academic_year: "غير محدد",
    objectives: ["يحفظ المتعلم سورة الفاتحة حفظاً صحيحاً", "يُردد المتعلم التلاوة وراء الأستاذ آيتين آيتين", "يُلاحظ المتعلم أن السورة سبع آيات"],
    sessions: [
      {
        title: "الحصة الأولى: الحفظ والترديد",
        duration_minutes: 45,
        origin: "proposal",
        stages: [
          { name: "التمهيد", minutes: 5, script: "مقترح بيداغوجي: استماع لتلاوة السورة" },
          { name: "الحفظ الموجَّه", minutes: 25, script: "مقترح بيداغوجي: آيتان آيتان بالترديد" },
          { name: "التثبيت", minutes: 15, script: "مقترح بيداغوجي: ترديد جماعي ثم فردي" },
        ],
      },
      {
        title: "الحصة الثانية: التلاوة والتقويم",
        duration_minutes: 45,
        origin: "proposal",
        stages: [
          { name: "استرجاع", minutes: 10, script: "مقترح بيداغوجي: تسميع فردي" },
          { name: "تلاوة وأصوات", minutes: 20, script: "مقترح بيداغوجي: تصحيح المخارج" },
          { name: "تقويم", minutes: 15, script: "مقترح بيداغوجي: أسئلة قصيرة" },
        ],
      },
    ],
  },
  content: {
    explanation: [
      { title: "كيف نحفظ السورة", script_ar: "مقترح بيداغوجي: نحفظ السورة بالاستماع أولاً ثم بالترديد مع الأستاذ آيتين آيتين.", origin: "proposal" },
      { title: "المعنى العام للسورة", script_ar: "مقترح بيداغوجي: السورة سبع آيات، نتعبَّد الله بها ونسأله الهداية إلى الصراط المستقيم.", origin: "proposal" },
    ],
    activities: [{ title: "ترديد جماعي", script_ar: "مقترح بيداغوجي: يُردد المتعلمون السورة جماعياً ثم فردياً.", origin: "proposal" }],
    questions: [{ prompt: "مقترح بيداغوجي: كم عدد آيات سورة الفاتحة؟", options: ["خمس آيات", "ست آيات", "سبع آيات", "ثماني آيات"], answer: 2, origin: "proposal" }],
  },
};

type GenState =
  | { phase: "idle" }
  | { phase: "loading" }
  | { phase: "error"; message: string; keyProblem?: boolean }
  | { phase: "done"; mode: string; model?: string; bundle: CurriculumBundle; audit: AuditResult };

// The admin's own key lives in this browser only, one per provider; it
// overrides that provider's project secret so an exhausted key is replaced
// here instead of by a redeploy.
const LEGACY_KEY_STORAGE = "rafiq_admin_openai_key";
const PROVIDER_STORAGE = "rafiq_admin_ai_provider";
const modelStorageKey = (provider: string) => `rafiq_admin_model_${provider}`;

function isKeyProblem(message: string): boolean {
  return /429|401|403|quota|exhausted|invalid.*key|api key|المفتاح المدخل غير صالح|انتهت صلاحية/.test(message);
}

export function AiStudio({ preview = false }: { preview?: boolean }) {
  const [cycles, setCycles] = useState<CycleRow[]>([]);
  const [levels, setLevels] = useState<LevelRow[]>([]);
  const [subjects, setSubjects] = useState<SubjectRow[]>([]);
  const [units, setUnits] = useState<UnitRow[]>([]);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  const [cycleId, setCycleId] = useState("");
  const [levelId, setLevelId] = useState("");
  const [subjectId, setSubjectId] = useState("");
  const [unitId, setUnitId] = useState("");
  const [entry, setEntry] = useState("");
  const [preset, setPreset] = useState("hifz");
  const [sourceText, setSourceText] = useState("");
  const [sourceFile, setSourceFile] = useState<SourceFile | null>(null);
  const [fileError, setFileError] = useState<string | null>(null);
  const [fileWarning, setFileWarning] = useState<string | null>(null);
  const [dragOver, setDragOver] = useState(false);
  const [mockMode, setMockMode] = useState(true);
  const [gen, setGen] = useState<GenState>({ phase: "idle" });
  const [saveState, setSaveState] = useState<{ kind: "idle" | "busy" | "ok" | "error"; message?: string; lessonId?: string }>({ kind: "idle" });
  const [previewTab, setPreviewTab] = useState<"source" | "structure" | "preview">("source");
  const [workspace, setWorkspace] = useState<"agent" | "generate">("agent");

  const [settingsOpen, setSettingsOpen] = useState(false);
  const [provider, setProvider] = useState<AiProvider>("openai");
  const [apiKeys, setApiKeys] = useState<Record<string, string>>({});
  const [showKey, setShowKey] = useState(false);
  const [model, setModel] = useState("gpt-4o-mini");
  const [saved, setSaved] = useState<{ provider: AiProvider; model: string; apiKeys: Record<string, string> }>({
    provider: "openai",
    model: "gpt-4o-mini",
    apiKeys: {},
  });
  const [saveNotice, setSaveNotice] = useState<{ kind: "ok" | "error"; text: string } | null>(null);
  const [keyCheck, setKeyCheck] = useState<
    { kind: "idle" } | { kind: "busy"; provider: AiProvider } | { kind: "ok"; provider: AiProvider; models: string[] } | { kind: "error"; provider: AiProvider; message: string }
  >({ kind: "idle" });
  const [available, updateAvailable] = useAvailableModels();
  const keyInputRef = useRef<HTMLInputElement | null>(null);

  const currentProvider = providerInfo(provider);
  const apiKey = apiKeys[provider] ?? "";
  const setApiKey = (value: string) => {
    setApiKeys((prev) => ({ ...prev, [provider]: value }));
    setSaveNotice(null);
  };
  const providerModels = modelOptionsFor(provider, available[provider]);
  const trimmedKeys = useMemo(() => {
    const out: Record<string, string> = {};
    for (const p of allProviderOptions()) {
      const value = (apiKeys[p.id] ?? "").trim();
      if (value) out[p.id] = value;
    }
    return out;
  }, [apiKeys]);
  const dirty =
    provider !== saved.provider ||
    model !== saved.model ||
    allProviderOptions().some((p) => (trimmedKeys[p.id] ?? "") !== (saved.apiKeys[p.id] ?? ""));

  function chooseProvider(next: AiProvider) {
    if (next !== provider) setKeyCheck({ kind: "idle" });
    setProvider(next);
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
    setSaveNotice(null);
  }
  function chooseModel(next: string) {
    setModel(normalizeModelId(next));
    setSaveNotice(null);
  }

  // Restore the saved provider, model and per-provider keys after mount
  // (localStorage is not available during SSR of the static export).
  useEffect(() => {
    const load = () => {
      try {
        const loaded: Record<string, string> = {};
        for (const p of allProviderOptions()) {
          const stored = window.localStorage.getItem(keyStorageKey(p.id));
          if (stored) loaded[p.id] = stored;
        }
        // Migrate the single OpenAI key saved by older builds.
        const legacy = window.localStorage.getItem(LEGACY_KEY_STORAGE);
        if (legacy && !loaded.openai) {
          loaded.openai = legacy;
          window.localStorage.setItem(keyStorageKey("openai"), legacy);
          window.localStorage.removeItem(LEGACY_KEY_STORAGE);
        }
        setApiKeys(loaded);
        const savedProvider = window.localStorage.getItem(PROVIDER_STORAGE);
        const nextProvider: AiProvider = isAiProvider(savedProvider) ? savedProvider : "openai";
        setProvider(nextProvider);
        const savedModel = normalizeModelId(window.localStorage.getItem(modelStorageKey(nextProvider)) ?? "");
        const options = modelOptionsFor(nextProvider, readAvailableModels(nextProvider));
        const nextModel =
          savedModel && options.some((m) => m.id === savedModel)
            ? savedModel
            : (options[0]?.id ?? defaultModelFor(nextProvider));
        setModel(nextModel);
        setSaved({ provider: nextProvider, model: nextModel, apiKeys: loaded });
      } catch {
        /* private mode / storage disabled — the field still works for this session */
      }
    };
    load();
    window.addEventListener(AI_CONFIG_EVENT, load);
    window.addEventListener("storage", load);
    return () => {
      window.removeEventListener(AI_CONFIG_EVENT, load);
      window.removeEventListener("storage", load);
    };
  }, []);

  function saveSettings() {
    const normalized = normalizeModelId(model);
    if (!normalized) {
      setSaveNotice({ kind: "error", text: "أدخل معرّف نموذج صالحاً أولاً." });
      return;
    }
    try {
      for (const p of allProviderOptions()) {
        const value = (apiKeys[p.id] ?? "").trim();
        if (value) window.localStorage.setItem(keyStorageKey(p.id), value);
        else window.localStorage.removeItem(keyStorageKey(p.id));
      }
      setModel(normalized);
      saveAiChoice(provider, normalized, apiKeys[provider]?.trim() || undefined);
      setSaved({ provider, model: normalized, apiKeys: trimmedKeys });
      setSaveNotice({ kind: "ok", text: "تم حفظ التعديلات في هذا المتصفح." });
    } catch {
      setSaveNotice({ kind: "error", text: "تعذّر الحفظ: المتصفح يمنع التخزين المحلي." });
    }
  }

  async function checkProviderKey() {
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
    setKeyCheck({ kind: "busy", provider: target });
    try {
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
        setKeyCheck({ kind: "error", provider: target, message });
        return;
      }
      if (!data?.ok) {
        setKeyCheck({ kind: "error", provider: target, message: String(data?.message ?? "المفتاح غير صالح.") });
        return;
      }
      const models: string[] = Array.isArray(data.models)
        ? data.models.map((m: unknown) => normalizeModelId(String(m))).filter(Boolean)
        : [];
      if (models.length) updateAvailable(target, models);
      // A working key is saved right away, with a model that key can actually use.
      const options = modelOptionsFor(target, models.length ? models : available[target]);
      const current = normalizeModelId(model);
      const nextModel = options.some((m) => m.id === current) ? current : (options[0]?.id ?? defaultModelFor(target));
      try {
        if (keyForCheck) window.localStorage.setItem(keyStorageKey(target), keyForCheck);
        if (target === provider && nextModel) {
          saveAiChoice(target, nextModel, keyForCheck || undefined);
          setModel(nextModel);
          const nextKeys = { ...trimmedKeys };
          if (keyForCheck) nextKeys[target] = keyForCheck;
          else delete nextKeys[target];
          setSaved({ provider: target, model: nextModel, apiKeys: nextKeys });
          setSaveNotice({
            kind: "ok",
            text: models.length
              ? `المفتاح يعمل وحُفظ تلقائياً، واخترنا ${nextModel} من النماذج المتاحة.`
              : "المفتاح يعمل وحُفظ تلقائياً، لكن المزوّد لم يُرجع نماذج دردشة.",
          });
        }
      } catch {
        /* storage disabled — the key still works for this session */
      }
      setKeyCheck({ kind: "ok", provider: target, models });
    } catch (err) {
      setKeyCheck({
        kind: "error",
        provider: target,
        message: err instanceof Error ? err.message : "تعذّر الاتصال بالدالة.",
      });
    }
  }

  function focusKeyField() {
    setSettingsOpen(true);
    setShowKey(true);
    window.setTimeout(() => keyInputRef.current?.focus(), 60);
  }

  async function acceptFile(file: File) {
    setFileError(null);
    setFileWarning(null);
    const sizeMb = (file.size / 1024 / 1024).toFixed(1);
    if (file.size > MAX_UPLOAD_BYTES) {
      setFileError(`«${file.name}» حجمه ${sizeMb} ميغابايت، والحد ${Math.round(MAX_UPLOAD_BYTES / 1024 / 1024)} ميغابايت. صغّر الملف أو اضغطه ثم أعد المحاولة.`);
      return;
    }
    const kind = sourceKind(file);
    if (!kind) {
      const ext = extensionOf(file.name);
      setFileError(
        `«${file.name}»${ext ? ` بامتداد ${ext}` : " بدون امتداد معروف"} غير مدعوم. المدعوم: PDF، صورة (PNG/JPG/WebP)، أو نص (txt/md/csv). ملفات Word (doc/docx) غير مدعومة — صدّرها PDF أولاً.`,
      );
      return;
    }
    try {
      const buf = await file.arrayBuffer();
      let binary = "";
      const bytes = new Uint8Array(buf);
      const chunk = 0x8000;
      for (let i = 0; i < bytes.length; i += chunk) {
        binary += String.fromCharCode(...bytes.subarray(i, i + chunk));
      }
      setSourceFile({ name: file.name, mime: file.type || sourceMime(file, kind), base64: btoa(binary), bytes: file.size });
      if (file.size > LARGE_UPLOAD_BYTES) {
        setFileWarning(`الملف كبير (${sizeMb} ميغابايت) وقد يرفض الخادم الرفع. الأفضل تصغيره أو ضغطه قبل التوليد.`);
      }
    } catch {
      setFileError(`تعذّرت قراءة «${file.name}» — قد يكون الملف تالفاً أو محمياً بكلمة سر.`);
    }
  }

  useEffect(() => {
    if (preview) {
      setCycles(FIXTURE_CYCLES);
      setLevels(FIXTURE_LEVELS);
      setSubjects(FIXTURE_SUBJECTS);
      setUnits(FIXTURE_UNITS);
      setUnitId(FIXTURE_UNITS[0].id);
      setSourceText(BENCH_SOURCE);
      setLoading(false);
      return;
    }
    let cancelled = false;
    (async () => {
      const [cycleRes, levelRes, subjectRes, unitRes] = await Promise.all([
        supabase.from("cycles").select("id,name,sort"),
        supabase.from("levels").select("id,name,cycle_id,sort"),
        supabase.from("subjects").select("id,name,level_id,sort"),
        supabase.from("units").select("id,title,entry,subject_id,sort"),
      ]);
      if (cancelled) return;
      const failure = cycleRes.error ?? levelRes.error ?? subjectRes.error ?? unitRes.error;
      if (failure) {
        setLoadError(failure.message);
        setLoading(false);
        return;
      }
      setCycles(((cycleRes.data ?? []) as CycleRow[]).sort(bySort));
      setLevels(((levelRes.data ?? []) as LevelRow[]).sort(bySort));
      setSubjects(((subjectRes.data ?? []) as SubjectRow[]).sort(bySort));
      setUnits(((unitRes.data ?? []) as UnitRow[]).sort(bySort));
      setLoading(false);
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  const levelOptions = useMemo(() => levels.filter((l) => l.cycle_id === cycleId), [levels, cycleId]);
  const subjectOptions = useMemo(() => subjects.filter((s) => s.level_id === levelId), [subjects, levelId]);
  const unitOptions = useMemo(() => units.filter((u) => u.subject_id === subjectId), [units, subjectId]);
  const selectedUnit = units.find((u) => u.id === unitId);
  const cycleName = cycles.find((c) => c.id === cycleId)?.name ?? "";
  const levelName = levels.find((l) => l.id === levelId)?.name ?? "";
  const subjectName = subjects.find((s) => s.id === subjectId)?.name ?? "";

  async function refreshTree() {
    if (preview) return;
    const [cycleRes, levelRes, subjectRes, unitRes] = await Promise.all([
      supabase.from("cycles").select("id,name,sort"),
      supabase.from("levels").select("id,name,cycle_id,sort"),
      supabase.from("subjects").select("id,name,level_id,sort"),
      supabase.from("units").select("id,title,entry,subject_id,sort"),
    ]);
    if (cycleRes.error || levelRes.error || subjectRes.error || unitRes.error) return;
    setCycles(((cycleRes.data ?? []) as CycleRow[]).sort(bySort));
    setLevels(((levelRes.data ?? []) as LevelRow[]).sort(bySort));
    setSubjects(((subjectRes.data ?? []) as SubjectRow[]).sort(bySort));
    setUnits(((unitRes.data ?? []) as UnitRow[]).sort(bySort));
  }

  async function generate() {
    if (!sourceText.trim() && !sourceFile) return;
    setGen({ phase: "loading" });
    setSaveState({ kind: "idle" });
    if (preview) {
      const bundle = MOCK_BUNDLE;
      const audit = validateCurriculumBundle({ ...bundle, lessonId: "preview", sourceText });
      setGen({ phase: "done", mode: "mock", bundle, audit });
      setPreviewTab("structure");
      return;
    }
    try {
      const { data, error } = await supabase.functions.invoke("curriculum-generate", {
        body: {
          lessonId: `ai-${unitId || "x"}-${Date.now()}`,
          stage: cycles.find((c) => c.id === cycleId)?.name ?? "",
          level: levelName,
          subject: subjectName,
          unit: selectedUnit?.title ?? "",
          entry,
          preset,
          sourceText,
          provider,
          model,
          ...(apiKey.trim() ? { apiKey: apiKey.trim() } : {}),
          ...(sourceFile
            ? { fileName: sourceFile.name, fileMime: sourceFile.mime, fileBase64: sourceFile.base64 }
            : {}),
          mock: mockMode,
        },
      });
      // A non-2xx reply comes back as a generic error; the Arabic reason and the
      // error code are in the response body, so read that before giving up.
      let payload = data as Record<string, unknown> | null;
      if (error) {
        const context = (error as unknown as { context?: Response }).context;
        if (context && typeof context.json === "function") {
          payload = await context.clone().json().catch(() => null);
        }
        if (!payload) throw new Error(error.message);
      }
      const errorCode = typeof payload?.error === "string" ? payload.error : "";
      if (errorCode.endsWith("_key_missing")) {
        throw new Error(`مفتاح ${currentProvider.label} غير مهيأ — استعمل وضع التجربة (Mock) أو أضف مفتاحاً من إعدادات الذكاء الاصطناعي.`);
      }
      if (errorCode.endsWith("_quota_exhausted")) {
        const message = `${payload?.message ?? ""}${payload?.detail ? ` — ${payload.detail}` : ""}`;
        setGen({ phase: "error", message, keyProblem: true });
        return;
      }
      if (typeof payload?.message === "string" && payload.bundle === undefined) {
        const message = `${payload.message}${payload.detail ? ` — ${payload.detail}` : ""}`;
        setGen({ phase: "error", message, keyProblem: isKeyProblem(message) });
        return;
      }
      const bundle = payload?.bundle as CurriculumBundle | undefined;
      const audit = payload?.audit as AuditResult | undefined;
      if (!bundle || !audit) throw new Error((payload?.message as string) ?? "استجابة غير متوقعة من محرك التوليد.");
      setGen({ phase: "done", mode: (payload?.mode as string) ?? provider, model: payload?.model as string | undefined, bundle, audit });
      setPreviewTab("structure");
    } catch (err) {
      const message = err instanceof Error ? err.message : String(err);
      setGen({ phase: "error", message, keyProblem: isKeyProblem(message) });
    }
  }

  // Convert the generated bundle into the platform's lesson + questions shape.
  const generatedLesson: (LessonRecord & { unit_id: string }) | null = useMemo(() => {
    if (gen.phase !== "done") return null;
    const blocks: LessonBlock[] = [];
    blocks.push({ type: "heading", text: "شرح الدرس" });
    for (const e of gen.bundle.content.explanation ?? []) {
      blocks.push({ type: "definition", term: e.title ?? "مفهوم", text: e.script_ar ?? "" });
    }
    blocks.push({ type: "heading", text: "أنشطة" });
    for (const a of gen.bundle.content.activities ?? []) {
      blocks.push({ type: "text", text: `${a.title ?? ""} — ${a.script_ar ?? ""}` });
    }
    return {
      id: "preview",
      unit_id: unitId,
      slug: null,
      title: selectedUnit ? `${selectedUnit.title} — درس مُولَّد` : "درس مُولَّد",
      summary: entry ? `المدخل: ${entry}` : null,
      duration: Number(gen.bundle.design.duration_ref && typeof gen.bundle.design.duration_ref === "object" ? gen.bundle.design.duration_ref.total_minutes : 45),
      status: "ai_draft",
      content: blocks,
      objectives: gen.bundle.design.objectives ?? [],
      skills: [],
      sort: 0,
      published_version: 0,
      published_at: null,
      updated_at: new Date().toISOString(),
    };
  }, [gen, unitId, selectedUnit, entry]);

  const generatedQuestions: Question[] = useMemo(() => {
    if (gen.phase !== "done") return [];
    return (gen.bundle.content.questions ?? []).map((q, i) => ({
      id: `preview-q${i}`,
      lesson_id: "preview",
      type: "mcq" as const,
      prompt: q.prompt ?? "",
      options: q.options ?? [],
      answer: q.answer ?? 0,
      explanation: null,
      hint: null,
      points: 1,
      difficulty: "easy" as const,
      sort: i,
    }));
  }, [gen]);

  async function saveDraft(publish: boolean) {
    if (gen.phase !== "done" || !unitId) return;
    if (preview) {
      setSaveState({ kind: "ok", message: publish ? "وضع المعاينة: النشر لا يكتب في قاعدة البيانات." : "وضع المعاينة: الحفظ لا يكتب في قاعدة البيانات." });
      return;
    }
    setSaveState({ kind: "busy" });
    const lesson = generatedLesson;
    if (!lesson) return;
    const { data: inserted, error: insertError } = await supabase
      .from("lessons")
      .insert({
        unit_id: unitId,
        title: lesson.title,
        summary: lesson.summary,
        duration: lesson.duration,
        status: publish ? "published" : "draft",
        content: lesson.content,
        objectives: lesson.objectives,
        sort: units.filter((u) => u.subject_id === subjectId).length + 1,
        published_at: publish ? new Date().toISOString() : null,
      })
      .select("id")
      .single();
    if (insertError || !inserted) {
      setSaveState({ kind: "error", message: insertError?.message ?? "فشل الإدراج." });
      return;
    }
    const versionError = await supabase.from("lesson_versions").insert({
      lesson_id: inserted.id,
      version: 1,
      content: lesson.content,
      objectives: lesson.objectives,
      created_by: null,
    });
    if (versionError.error) {
      setSaveState({ kind: "error", message: `سُجِّل الدرس لكن فشل حفظ النسخة: ${versionError.error.message}` });
      return;
    }
    if (generatedQuestions.length) {
      const qError = await supabase.from("questions").insert(
        generatedQuestions.map((q, i) => ({
          lesson_id: inserted.id,
          type: q.type,
          prompt: q.prompt,
          options: q.options,
          answer: q.answer,
          points: q.points,
          difficulty: q.difficulty,
          sort: i,
        })),
      );
      if (qError.error) {
        setSaveState({ kind: "error", message: `سُجِّل الدرس لكن فشل حفظ الأسئلة: ${qError.error.message}` });
        return;
      }
    }
    setSaveState({
      kind: "ok",
      message: publish ? `نُشر الدرس مباشرة في المنصة (lessons.id=${inserted.id}).` : `حُفظ كمسودة DRAFT (lessons.id=${inserted.id}).`,
      lessonId: inserted.id,
    });
  }

  return (
    <div className="min-h-dvh bg-[#0B0F14] text-exec-text" dir="rtl">
      <header className="border-b border-white/10 px-4 pb-4 pt-5 lg:px-6">
        <nav aria-label="مسار التنقل" className="flex flex-wrap items-center gap-1 text-[11px] text-exec-muted">
          <span>لوحة الإدارة</span>
          <span aria-hidden>/</span>
          <span>إدارة المناهج</span>
          <span aria-hidden>/</span>
          <span className="font-bold text-exec-gold">استوديو المناهج الذكي</span>
        </nav>
        <h1 className="mt-1 font-display text-[24px] font-bold leading-tight text-exec-text">استوديو المقررات الذكي</h1>
        <p className="mt-1 text-[13px] text-exec-muted">توليد درس مغربي المنيهج من النص المصدر، بتدقيقٍ على القواعد الخمس</p>
        <a
          href="/admin/ai"
          className="mt-3 inline-flex min-h-[40px] items-center gap-2 rounded-full border border-exec-gold/40 bg-exec-gold/10 px-4 text-[12px] font-bold text-exec-gold transition-colors hover:bg-exec-gold/20 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-exec-gold"
        >
          مركز الذكاء الاصطناعي: المفتاح والنماذج والمحادثة
        </a>

        <section className="mt-3 rounded-xl border border-white/10 bg-white/[0.04]">
          <button
            type="button"
            onClick={() => setSettingsOpen((v) => !v)}
            aria-expanded={settingsOpen}
            aria-controls="ai-settings-panel"
            className="flex w-full flex-wrap items-center gap-2 px-3 py-2.5 text-start"
          >
            <span className="text-[13px] font-bold text-exec-text">⚙️ إعدادات الذكاء الاصطناعي (AI Settings)</span>
            <span className={`h-2 w-2 rounded-full ${apiKey.trim() ? "bg-emerald-400" : "bg-amber-400"}`} aria-hidden />
            <span className="text-[11px] text-exec-muted">
              {apiKey.trim() ? `مفتاح ${currentProvider.label} المخصص جاهز` : `المفتاح الافتراضي (${currentProvider.env})`}
            </span>
            <span className="rounded-full border border-white/10 bg-white/5 px-2 py-0.5 text-[10px] font-bold text-exec-gold">{currentProvider.label} · {model}</span>
            <span className="ms-auto text-[11px] text-exec-dim" aria-hidden>{settingsOpen ? "▲" : "▼"}</span>
          </button>
          {settingsOpen && (
            <div id="ai-settings-panel" className="space-y-3 border-t border-white/10 p-3">
              <div>
                <p className="mb-1.5 text-xs text-exec-muted">المزوّد</p>
                <div className="grid grid-cols-2 gap-1.5 sm:grid-cols-3">
                  {enabledProviderOptions().map((p) => (
                    <button
                      key={p.id}
                      type="button"
                      onClick={() => chooseProvider(p.id)}
                      aria-pressed={provider === p.id}
                      className={`rounded-lg border px-2.5 py-2 text-start transition-colors ${provider === p.id ? "border-exec-gold/60 bg-exec-gold/15" : "border-white/10 bg-white/5 hover:bg-white/10"}`}
                    >
                      <span className="text-sm" aria-hidden>{p.icon}</span>
                      <span className={`ms-1.5 text-[12px] font-bold ${provider === p.id ? "text-exec-gold" : "text-exec-text"}`}>{p.label}</span>
                    </button>
                  ))}
                </div>
              </div>
              <AiProviderManager />
              <div>
                <p className="mb-1.5 text-xs text-exec-muted">
                  النموذج — {currentProvider.label}
                  {available[provider]?.length
                    ? ` · ${available[provider].length} نموذجاً متاحاً لمفتاحك (كلها قابلة للاختيار)`
                    : " · افحص المفتاح لتظهر كل النماذج المتاحة له"}
                </p>
                <div className="grid max-h-64 gap-1.5 overflow-y-auto sm:grid-cols-2">
                  {providerModels.map((m) => (
                    <button
                      key={m.id}
                      type="button"
                      onClick={() => chooseModel(m.id)}
                      aria-pressed={model === m.id}
                      className={`rounded-lg border p-2.5 text-start transition-colors ${model === m.id ? "border-exec-gold/60 bg-exec-gold/15" : "border-white/10 bg-white/5 hover:bg-white/10"}`}
                    >
                      <span className={`text-[12px] font-bold ${model === m.id ? "text-exec-gold" : "text-exec-text"}`}>{m.label}</span>
                      <span className="mt-0.5 block text-[11px] leading-snug text-exec-muted">{m.hint}</span>
                    </button>
                  ))}
                </div>
              </div>
              <div>
                <label htmlFor="ai-api-key" className="mb-1 block text-xs text-exec-muted">
                  مفتاح {currentProvider.label} (API Key)
                </label>
                <div className="flex items-stretch gap-1.5">
                  <input
                    id="ai-api-key"
                    ref={keyInputRef}
                    type={showKey ? "text" : "password"}
                    dir="ltr"
                    autoComplete="off"
                    spellCheck={false}
                    value={apiKey}
                    onChange={(e) => setApiKey(e.target.value)}
                    placeholder={currentProvider.placeholder}
                    className={`${inputClass} flex-1 font-mono`}
                  />
                  <button
                    type="button"
                    onClick={() => setShowKey((v) => !v)}
                    aria-pressed={showKey}
                    className="rounded-lg border border-white/10 bg-white/5 px-2.5 text-[11px] text-exec-text hover:bg-white/10"
                  >
                    {showKey ? "إخفاء" : "إظهار"}
                  </button>
                </div>
                <p className="mt-1 flex items-center gap-1.5 text-[11px] text-exec-muted">
                  <span className={`h-1.5 w-1.5 rounded-full ${apiKey.trim() ? "bg-emerald-400" : "bg-amber-400"}`} aria-hidden />
                  {apiKey.trim()
                    ? `يُحفظ في هذا المتصفح فقط لمزوّد ${currentProvider.label} (localStorage) ويُرسل إلى الدالة كنص عادي عبر HTTPS.`
                    : `لا يوجد مفتاح مخصص لمزوّد ${currentProvider.label} — ستُستعمل قيمة ${currentProvider.env} من أسرار المشروع.`}
                </p>
                <div className="mt-1.5 flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      setApiKey("");
                      setKeyCheck({ kind: "idle" });
                      setShowKey(false);
                    }}
                    disabled={!apiKey}
                    className="rounded-lg border border-rose-500/40 bg-rose-500/10 px-2.5 py-1 text-[11px] font-bold text-rose-200 disabled:opacity-40"
                  >
                    حذف / تفريغ المفتاح
                  </button>
                  <button
                    type="button"
                    onClick={() => void checkProviderKey()}
                    disabled={keyCheck.kind === "busy"}
                    className="rounded-lg border border-emerald-400/50 bg-emerald-400/10 px-2.5 py-1 text-[11px] font-bold text-emerald-200 hover:bg-emerald-400/20 disabled:opacity-50"
                  >
                    {keyCheck.kind === "busy" ? "جارٍ التحقق…" : "التحقق من المفتاح"}
                  </button>
                  <button
                    type="button"
                    onClick={saveSettings}
                    disabled={!dirty}
                    className={`rounded-lg border px-2.5 py-1 text-[11px] font-bold transition-colors ${
                      dirty
                        ? "border-exec-gold/60 bg-exec-gold/20 text-exec-gold hover:bg-exec-gold/30"
                        : "border-white/20 bg-white/10 text-exec-text"
                    }`}
                  >
                    {dirty ? "حفظ التعديلات" : "التعديلات محفوظة"}
                  </button>
                </div>
                {keyCheck.kind === "busy" && keyCheck.provider === provider && (
                  <p role="status" className="mt-2 text-[11px] text-exec-muted">جارٍ إرسال طلب إلى {currentProvider.label} للتحقق من صلاحية المفتاح…</p>
                )}
                {keyCheck.kind === "error" && keyCheck.provider === provider && (
                  <div role="alert" className="mt-2 rounded-lg border border-rose-500/40 bg-rose-500/10 p-2 text-[11px] leading-relaxed text-rose-200">
                    <p className="font-bold">المفتاح لا يعمل مع {currentProvider.label}</p>
                    <p className="mt-0.5">{keyCheck.message}</p>
                    <p className="mt-0.5 text-rose-200/80">جرّب مفتاحاً جديداً أو مزوّداً آخر، ثم اضغط «حفظ التعديلات».</p>
                  </div>
                )}
                {keyCheck.kind === "ok" && keyCheck.provider === provider && (
                  <div role="status" className="mt-2 rounded-lg border border-emerald-400/40 bg-emerald-400/10 p-2 text-[11px] leading-relaxed text-emerald-100">
                    <p className="font-bold">المفتاح يعمل ✓ — النماذج المتاحة في {currentProvider.label} ({keyCheck.models.length})</p>
                    {keyCheck.models.length === 0 ? (
                      <p className="mt-1 text-emerald-200/80">لم يُرجِع المزوّد أي نماذج محادثة لهذا المفتاح.</p>
                    ) : (
                      <ul className="mt-1.5 flex max-h-40 flex-wrap gap-1 overflow-y-auto">
                        {keyCheck.models.map((id) => {
                          const builtIn = modelsForProvider(currentProvider.id).some((m) => m.id === id);
                          return (
                            <li key={id}>
                              <button
                                type="button"
                                onClick={() => chooseModel(id)}
                                aria-pressed={model === id}
                                className={`rounded-md border px-1.5 py-0.5 font-mono text-[10px] ${
                                  model === id
                                    ? "border-exec-gold/60 bg-exec-gold/20 text-exec-gold"
                                    : builtIn
                                      ? "border-emerald-400/40 bg-emerald-400/10 text-emerald-100 hover:bg-emerald-400/20"
                                      : "border-white/15 bg-white/5 text-exec-text hover:bg-white/10"
                                }`}
                                title={builtIn ? "نموذج أساسي في التطبيق — اضغط لاختياره" : "متاح في حسابك — اضغط لاختياره"}
                              >
                                {id}
                              </button>
                            </li>
                          );
                        })}
                      </ul>
                    )}
                    {keyCheck.models.length > 0 && (
                      <p className="mt-1 text-[10px] text-emerald-200/70">
                        كل النماذج قابلة للاختيار — اضغط على النموذج ثم «حفظ التعديلات». النماذج الخضراء أساسية في التطبيق، والبقية من قائمة مزوّدك، وتظهر أيضاً في شات الوكيل.
                      </p>
                    )}
                  </div>
                )}
                {saveNotice && (
                  <p role="status" className={`mt-2 text-[11px] ${saveNotice.kind === "ok" ? "text-emerald-300" : "text-rose-300"}`}>
                    {saveNotice.text}
                  </p>
                )}
                {dirty && !saveNotice && (
                  <p className="mt-2 text-[11px] text-amber-300">لديك تعديلات غير محفوظة — اضغط «حفظ التعديلات» لتُحفظ في هذا المتصفح.</p>
                )}
              </div>
            </div>
          )}
        </section>
        {gen.phase === "error" && gen.keyProblem && (
          <div role="alert" className="mt-2 flex flex-wrap items-center gap-2 rounded-xl border border-rose-500/40 bg-rose-500/10 px-3 py-2 text-[12px] text-rose-200">
            <span aria-hidden>🔴</span>
            <span className="flex-1">{gen.message}</span>
            <button
              type="button"
              onClick={focusKeyField}
              className="rounded-lg border border-rose-400/60 bg-rose-500/15 px-2.5 py-1 text-[11px] font-bold text-rose-100"
            >
              تغيير المفتاح
            </button>
          </div>
        )}
      </header>
      <div className="border-b border-white/10 px-4 py-3 lg:px-6">
        <div role="tablist" aria-label="مساحة العمل" className="inline-flex rounded-xl border border-white/10 bg-white/[0.04] p-1">
          <button
            type="button"
            role="tab"
            aria-selected={workspace === "agent"}
            onClick={() => setWorkspace("agent")}
            className={`rounded-lg px-3.5 py-2 text-[12px] font-bold transition-colors ${workspace === "agent" ? "bg-exec-gold text-[#0B0F14]" : "text-exec-muted hover:text-exec-text"}`}
          >
            محادثة الوكيل
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={workspace === "generate"}
            onClick={() => setWorkspace("generate")}
            className={`rounded-lg px-3.5 py-2 text-[12px] font-bold transition-colors ${workspace === "generate" ? "bg-exec-gold text-[#0B0F14]" : "text-exec-muted hover:text-exec-text"}`}
          >
            توليد درس من مصدر
          </button>
        </div>
      </div>
      {workspace === "agent" && (
        <div className="mx-auto grid max-w-6xl gap-4 p-4 lg:grid-cols-[300px_minmax(0,1fr)] lg:p-6">
          <Card title="سياق العمل" className="h-fit">
            <div className="space-y-3">
              <p className="text-[11px] leading-5 text-exec-muted">
                حدّد المستوى والمادة والوحدة لتزويد الوكيل بالسياق، ثم اطلب منه الإنشاء أو التنظيم. الملفات المرفقة داخل المحادثة تُقرأ كمصدر.
              </p>
              <label className="block text-xs text-exec-dim">
                السلك
                <select className={inputClass} value={cycleId} onChange={(e) => { setCycleId(e.target.value); setLevelId(""); setSubjectId(""); setUnitId(""); }}>
                  <option value="">— اختر السلك —</option>
                  {cycles.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
                </select>
              </label>
              <label className="block text-xs text-exec-dim">
                المستوى
                <select className={inputClass} value={levelId} disabled={!cycleId} onChange={(e) => { setLevelId(e.target.value); setSubjectId(""); setUnitId(""); }}>
                  <option value="">— اختر المستوى —</option>
                  {levelOptions.map((l) => <option key={l.id} value={l.id}>{l.name}</option>)}
                </select>
              </label>
              <label className="block text-xs text-exec-dim">
                المادة
                <select className={inputClass} value={subjectId} disabled={!levelId} onChange={(e) => { setSubjectId(e.target.value); setUnitId(""); }}>
                  <option value="">— اختر المادة —</option>
                  {subjectOptions.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
                </select>
              </label>
              <label className="block text-xs text-exec-dim">
                الوحدة
                <select className={inputClass} value={unitId} disabled={!subjectId} onChange={(e) => setUnitId(e.target.value)}>
                  <option value="">— اختر الوحدة —</option>
                  {unitOptions.map((u) => <option key={u.id} value={u.id}>{u.title}{u.entry ? ` · ${u.entry}` : ""}</option>)}
                </select>
              </label>
              <label className="block text-xs text-exec-dim">
                المدخل البيداغوجي
                <input
                  className={inputClass}
                  value={entry}
                  onChange={(e) => setEntry(e.target.value)}
                  placeholder="مثال: الحفظ، الفهم…"
                />
              </label>
            </div>
          </Card>
          <Suspense fallback={<div className="rounded-2xl border border-white/10 bg-white/[0.03] p-6 text-[12px] text-exec-muted">جارٍ تحميل الوكيل…</div>}>
            <AgentChat
              preview={preview}
              context={{
                cycle: cycleName,
                level: levelName,
                subject: subjectName,
                unit: selectedUnit?.title,
                entry: entry || selectedUnit?.entry || undefined,
              }}
              apiKey={apiKey}
              provider={provider}
              model={model}
              mock={mockMode}
              onActions={() => void refreshTree()}
            />
          </Suspense>
        </div>
      )}
      <div className={workspace === "generate" ? "grid gap-4 p-4 lg:grid-cols-[320px_minmax(0,1fr)_360px] lg:p-6" : "hidden"}>
        {/* Panel 1: inputs */}
        <Card title="المُدخلات" className="h-fit">
          {loading ? (
            <Spinner />
          ) : loadError ? (
            <Notice tone="error">تعذّر قراءة شجرة المنيهج: {loadError}</Notice>
          ) : (
            <div className="space-y-3">
              <label className="block text-xs text-exec-dim">
                السلك
                <select className={inputClass} value={cycleId} onChange={(e) => { setCycleId(e.target.value); setLevelId(""); setSubjectId(""); setUnitId(""); }}>
                  <option value="">— اختر السلك —</option>
                  {cycles.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
                </select>
              </label>
              <label className="block text-xs text-exec-dim">
                المستوى
                <select className={inputClass} value={levelId} disabled={!cycleId} onChange={(e) => { setLevelId(e.target.value); setSubjectId(""); setUnitId(""); }}>
                  <option value="">— اختر المستوى —</option>
                  {levelOptions.map((l) => <option key={l.id} value={l.id}>{l.name}</option>)}
                </select>
              </label>
              <label className="block text-xs text-exec-dim">
                المادة
                <select className={inputClass} value={subjectId} disabled={!levelId} onChange={(e) => { setSubjectId(e.target.value); setUnitId(""); }}>
                  <option value="">— اختر المادة —</option>
                  {subjectOptions.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
                </select>
              </label>
              <label className="block text-xs text-exec-dim">
                الوحدة
                <select className={inputClass} value={unitId} disabled={!subjectId} onChange={(e) => setUnitId(e.target.value)}>
                  <option value="">— اختر الوحدة —</option>
                  {unitOptions.map((u) => <option key={u.id} value={u.id}>{u.title}{u.entry ? ` · ${u.entry}` : ""}</option>)}
                </select>
              </label>
              <label className="block text-xs text-exec-dim">
                المدخل
                <input className={inputClass} value={entry} onChange={(e) => setEntry(e.target.value)} placeholder="مثال: مدخل الفاتحة" />
              </label>
              <div>
                <p className="mb-1 text-xs text-exec-dim">النمط البيداغوجي</p>
                <div className="grid gap-1.5 sm:grid-cols-3">
                  {PRESETS.map((p) => (
                    <button
                      key={p.id}
                      type="button"
                      onClick={() => setPreset(p.id)}
                      aria-pressed={preset === p.id}
                      className={`rounded-lg border p-2.5 text-start transition-colors ${preset === p.id ? "border-exec-gold/60 bg-exec-gold/15" : "border-white/10 bg-white/5 hover:bg-white/10"}`}
                    >
                      <span className="text-lg" aria-hidden>{p.icon}</span>
                      <span className={`mt-0.5 block text-[12px] font-bold ${preset === p.id ? "text-exec-gold" : "text-exec-text"}`}>{p.label}</span>
                      <span className="mt-0.5 block text-[10px] leading-snug text-exec-dim">{p.hint}</span>
                    </button>
                  ))}
                </div>
              </div>
              <div>
                <p className="mb-1 text-xs text-exec-dim">الملف المصدر (PDF، صورة أو نص)</p>
                <label
                  onDragOver={(e) => {
                    e.preventDefault();
                    setDragOver(true);
                  }}
                  onDragLeave={() => setDragOver(false)}
                  onDrop={(e) => {
                    e.preventDefault();
                    setDragOver(false);
                    const f = e.dataTransfer.files?.[0];
                    if (f) void acceptFile(f);
                  }}
                  className={`flex min-h-[72px] cursor-pointer flex-col items-center justify-center gap-1 rounded-xl border-2 border-dashed px-3 py-3 text-center transition-colors ${dragOver ? "border-exec-gold/70 bg-exec-gold/10" : "border-white/15 bg-white/5 hover:bg-white/10"}`}
                >
                  <input
                    type="file"
                    accept=".pdf,.png,.jpg,.jpeg,.webp,.gif,.heic,.heif,.txt,.md,.markdown,.csv,.json,application/pdf,image/*,text/*"
                    className="sr-only"
                    onChange={(e) => {
                      const f = e.target.files?.[0];
                      if (f) void acceptFile(f);
                      e.target.value = "";
                    }}
                  />
                  {sourceFile ? (
                    <>
                      <span className="text-[12px] font-bold text-exec-gold">📎 {sourceFile.name}</span>
                      <span className="text-[10px] text-exec-dim">{Math.max(1, Math.round(sourceFile.bytes / 1024))} كيلوبايت — اضغط للاستبدال</span>
                    </>
                  ) : (
                    <>
                      <span className="text-[12px] font-bold text-exec-text">اسحب الملف هنا أو اضغط للاختيار</span>
                      <span className="text-[10px] text-exec-dim">PDF أو صورة أو نص — يُستخرج النص تلقائياً (حتى 4 ميغابايت)</span>
                    </>
                  )}
                </label>
                {sourceFile && (
                  <button type="button" onClick={() => { setSourceFile(null); setFileWarning(null); setFileError(null); }} className="mt-1 text-[11px] text-rose-400 underline">
                    إزالة الملف
                  </button>
                )}
                {fileWarning && (
                  <p className="mt-1 text-[11px] text-amber-400" role="status">{fileWarning}</p>
                )}
                {fileError && <p className="mt-1 text-[11px] text-rose-400" role="alert">{fileError}</p>}
              </div>
              <label className="block text-xs text-exec-dim">
                النص المصدر
                <textarea
                  className={`${inputClass} min-h-[160px] leading-relaxed`}
                  value={sourceText}
                  onChange={(e) => setSourceText(e.target.value)}
                  placeholder="الصق نص الدرس المصدر هنا…"
                />
              </label>
              <div className="flex flex-wrap gap-2">
                <Btn variant="ghost" onClick={() => setSourceText(BENCH_SOURCE)}>استعمل عيّنة الفاتحة</Btn>
                <label className="flex cursor-pointer items-center gap-2 text-xs text-exec-dim">
                  <input type="checkbox" checked={mockMode} onChange={(e) => setMockMode(e.target.checked)} />
                  وضع التجربة (بدون مزوّد)
                </label>
              </div>
              <Btn variant="primary" onClick={generate} disabled={(!sourceText.trim() && !sourceFile) || gen.phase === "loading"}>
                {gen.phase === "loading" ? "جارٍ التوليد…" : "توليد الدرس"}
              </Btn>
              {gen.phase === "error" && <Notice tone="error">{gen.message}</Notice>}
            </div>
          )}
        </Card>

        {/* Panel 2: canvas */}
        <Card title="المصدر مقابل البناء البيداغوجي" className="min-h-[420px]">
          <ol className="mb-3 flex flex-col gap-1.5 sm:flex-row sm:flex-wrap sm:items-center" aria-label="خطوات التوليد">
            {PIPELINE_STEPS.map((step, i) => {
              const completed = gen.phase === "done";
              const active = gen.phase === "loading" && i === 0;
              return (
                <li key={step} className="flex items-center gap-1.5">
                  <span className={`flex h-5 w-5 items-center justify-center rounded-full border text-[10px] font-bold ${completed ? "border-emerald-500/60 bg-emerald-500/15 text-emerald-400" : active ? "border-exec-gold bg-exec-gold/20 text-exec-gold" : "border-white/15 bg-white/5 text-exec-dim"}`}>
                    {completed ? "✓" : i + 1}
                  </span>
                  <span className={`text-[11px] ${completed || active ? "font-bold text-exec-text" : "text-exec-dim"}`}>{step}</span>
                  {i < PIPELINE_STEPS.length - 1 && <span aria-hidden className="text-exec-dim">←</span>}
                </li>
              );
            })}
          </ol>
          {gen.phase !== "done" ? (
            <div className="flex h-full flex-col items-center justify-center gap-4 text-sm text-exec-dim">
              {gen.phase === "loading" ? <Spinner label="جارٍ توليد الدرس…" /> : "ولّد درساً لعرضه هنا."}
            </div>
          ) : (
            <div className="space-y-3">
              <div className="flex flex-wrap gap-1.5">
                {([
                  ["source", "النص المصدر"],
                  ["structure", "البناء البيداغوجي"],
                  ["preview", "معاينة المتعلم"],
                ] as const).map(([id, label]) => (
                  <button
                    key={id}
                    type="button"
                    onClick={() => setPreviewTab(id)}
                    aria-pressed={previewTab === id}
                    className={`min-h-[36px] rounded-lg border px-3 text-xs font-bold ${previewTab === id ? "border-exec-gold/60 bg-exec-gold/15 text-exec-gold" : "border-white/10 bg-white/5 text-exec-text hover:bg-white/10"}`}
                  >
                    {label}
                  </button>
                ))}
                <span className="ms-auto self-center text-[10px] text-exec-dim">
                  {gen.mode === "mock" ? "وضع التجربة (Mock)" : `توليد ${providerInfo(gen.mode).label}`}
                </span>
              </div>

              {previewTab === "source" && (
                <pre className="max-h-[560px] overflow-auto whitespace-pre-wrap rounded-xl border border-white/10 bg-black/40 p-4 text-[13px] leading-relaxed text-exec-text">{sourceText}</pre>
              )}

              {previewTab === "structure" && (
                <div className="max-h-[560px] space-y-3 overflow-auto pe-1">
                  <div className="rounded-xl border border-white/10 bg-white/5 p-3">
                    <p className="text-xs font-bold text-exec-gold">الأهداف</p>
                    <ul className="mt-1 list-inside list-disc space-y-1 text-[13px]">
                      {(gen.bundle.design.objectives ?? []).map((o: string, i: number) => <li key={i}>{o}</li>)}
                    </ul>
                    <p className="mt-2 text-[11px] text-exec-dim">الأسبوع: {gen.bundle.design.week ?? "غير محدد"} · السنة الدراسية: {gen.bundle.design.academic_year ?? "غير محدد"}</p>
                  </div>
                  {(gen.bundle.design.sessions ?? []).map((s, i) => (
                    <div key={i} className="rounded-xl border border-white/10 bg-white/5 p-3">
                      <div className="flex items-center justify-between gap-2">
                        <p className="text-[13px] font-bold">{s.title}</p>
                        <span className="shrink-0 rounded-md border border-exec-gold/30 bg-exec-gold/10 px-2 py-0.5 text-[10px] text-exec-gold">{s.duration_minutes} دقيقة — مقترح بيداغوجي</span>
                      </div>
                      <ul className="mt-2 space-y-1 text-[12px] text-exec-text">
                        {(s.stages ?? []).map((st, j) => (
                          <li key={j} className="flex items-start gap-2">
                            <span className="mt-0.5 shrink-0 rounded bg-white/10 px-1.5 text-[10px]">{st.minutes}د</span>
                            <span><b>{st.name}:</b> {st.script}</span>
                          </li>
                        ))}
                      </ul>
                    </div>
                  ))}
                  <div className="rounded-xl border border-white/10 bg-white/5 p-3">
                    <p className="text-xs font-bold text-exec-gold">الأسئلة</p>
                    <ul className="mt-1 space-y-1 text-[13px]">
                      {(gen.bundle.content.questions ?? []).map((q, i) => <li key={i}>{q.prompt}</li>)}
                    </ul>
                  </div>
                </div>
              )}

              {previewTab === "preview" && generatedLesson && (
                <div className="mx-auto w-full max-w-[360px] overflow-hidden rounded-[28px] border border-white/15 bg-black shadow-2xl">
                  <div className="h-[640px] overflow-y-auto bg-white">
                    <LessonExperience lessonId="preview" lesson={generatedLesson} questions={generatedQuestions} back="" offline title={generatedLesson.title} />
                  </div>
                </div>
              )}
            </div>
          )}
        </Card>

        {/* Panel 3: audit + actions */}
        <Card title="التدقيق والنشر" className="h-fit">
          {gen.phase !== "done" ? (
            <p className="text-sm text-exec-dim">يعرض التدقيق نتيجته بعد التوليد.</p>
          ) : (
            <div className="space-y-3">
              <div className="flex items-center gap-4 rounded-xl border border-white/10 bg-white/5 p-4">
                <Gauge value={gen.audit.score} />
                <div>
                  <p className="text-sm font-extrabold">{gen.audit.verdict === "pass" ? "اجتاز التدقيق" : "لم يجتز التدقيق"}</p>
                  <p className="text-[11px] text-exec-dim">{gen.audit.score}/100 حسب القواعد الخمس</p>
                </div>
              </div>
              <div className="grid gap-1.5 sm:grid-cols-3">
                {([
                  ["R1", "الأمانة النصية", "كل اقتباس موجود حرفياً في المصدر"],
                  ["R2", "الحقول الناقصة", "ما غاب في المصدر يُضبط على «غير محدد»"],
                  ["R3", "مقوّسات التوقيت", "كل مدة وسمت «مقترح تربوي»"],
                ] as const).map(([id, label, hint]) => {
                  const check = gen.audit.checks.find((c) => c.id === id);
                  const pass = check?.pass ?? false;
                  return (
                    <div
                      key={id}
                      role="status"
                      aria-label={`${label}: ${pass ? "مجتاز" : "غير مجتاز"}`}
                      className={`rounded-lg border p-2.5 ${pass ? "border-emerald-500/40 bg-emerald-500/10" : "border-rose-500/40 bg-rose-500/10"}`}
                    >
                      <p className={`flex items-center gap-1.5 text-[12px] font-bold ${pass ? "text-emerald-400" : "text-rose-400"}`}>
                        <span aria-hidden>{pass ? "✓" : "✗"}</span>
                        {label}
                      </p>
                      <p className="mt-1 text-[10px] leading-snug text-exec-dim">{hint}</p>
                      {check && <p className="mt-1 text-[10px] leading-snug text-exec-muted">{check.detail}</p>}
                    </div>
                  );
                })}
              </div>
              <ul className="space-y-2">
                {gen.audit.checks.filter((c) => c.id !== "R5").map((c) => (
                  <li key={c.id} className="rounded-lg border border-white/10 bg-white/5 p-2.5 text-[12px]">
                    <p className="flex items-center gap-2 font-bold">
                      <span className={c.pass ? "text-emerald-400" : "text-rose-400"}>{c.pass ? "✓" : "✗"}</span>
                      {c.rule}
                    </p>
                    <p className="mt-1 text-exec-dim">{c.detail}</p>
                  </li>
                ))}
              </ul>
              {!unitId && <Notice tone="info">اختر الوحدة أولاً من لوحة المُدخلات كي تُحفظ المسودة داخل شجرة المنيهج.</Notice>}
              {saveState.kind === "ok" && (
                <Notice tone="success">
                  <span className="block">{saveState.message}</span>
                  {saveState.lessonId && (
                    <a href={`/admin/lessons/edit?id=${encodeURIComponent(saveState.lessonId)}`} className="mt-1 inline-flex min-h-[36px] items-center gap-1.5 text-[12px] font-bold text-exec-gold underline">
                      ✏️ تعديل في محرر الدروس
                    </a>
                  )}
                </Notice>
              )}
              {saveState.kind === "error" && <Notice tone="error">{saveState.message}</Notice>}
              <div className="flex flex-col gap-2">
                <Btn variant="ghost" onClick={() => saveDraft(false)} disabled={!unitId || saveState.kind === "busy"}>حفظ كمسودة DRAFT</Btn>
                <Btn variant="primary" onClick={() => saveDraft(true)} disabled={!unitId || saveState.kind === "busy"}>نشر مباشر في المنصة</Btn>
              </div>
              {saveState.kind === "busy" && <Spinner label="جارٍ الحفظ في Supabase…" />}
            </div>
          )}
        </Card>
      </div>
    </div>
  );
}

function Card({ title, children, className = "" }: { title: string; children: React.ReactNode; className?: string }) {
  return (
    <section className={`exec-card rounded-xl border border-white/10 ${className}`}>
      <header className="border-b border-white/10 px-4 py-3">
        <h2 className="text-[15px] font-bold text-exec-text">{title}</h2>
      </header>
      <div className="p-4">{children}</div>
    </section>
  );
}

function Gauge({ value }: { value: number }) {
  const angle = Math.round((Math.min(100, Math.max(0, value)) / 100) * 360);
  return (
    <div
      className="relative grid h-16 w-16 shrink-0 place-items-center rounded-full"
      style={{ background: `conic-gradient(#10B981 ${angle}deg, rgba(255,255,255,0.1) ${angle}deg)` }}
      role="img"
      aria-label={`النقطة ${value} من 100`}
    >
      <span className="grid h-12 w-12 place-items-center rounded-full bg-[#0B0F14] text-[13px] font-extrabold tabular-nums">{value}</span>
    </div>
  );
}
