// Supabase Edge Function: curriculum-generate
//
// Generates a Moroccan-curriculum lesson bundle (analysis / design / content)
// from a source text using OpenAI structured output, then runs the same
// audited validation rules as lib/curriculum/validator.ts.
//
// Deploy:
//   supabase secrets set OPENAI_API_KEY="sk-..."   (or set it in the dashboard)
//   supabase functions deploy curriculum-generate
//
// Request body:
//   { lessonId, subject, unit, entry, level, stage, preset, sourceText, mock? }
//   or, instead of sourceText, an upload:
//   { ..., fileName, fileMime, fileBase64 }  (PDF, image or plain text)
// A PDF/image upload is converted to text with OpenAI before generation.
//
// If OPENAI_API_KEY is not configured, the function returns
// error_code: "openai_key_missing" with the Arabic message the studio shows,
// and honors body.mock=true for a dry-run that exercises the DB/UI flow.

import { validateCurriculumBundle, type AuditResult, UNDEFINED_PLACEHOLDER, PROPOSAL_LABEL } from "../_shared/curriculum-validator.ts";
import {
  PROVIDERS,
  ProviderError,
  chat,
  extractTextFromFile,
  missingKeyMessage,
  parseJsonContent,
  providerErrorMessage,
  resolveModel,
  resolveProvider,
  type ProviderId,
} from "../_shared/ai-providers.ts";

const CORS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type, x-custom-api-key",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

// Provider, model and key guidance come from _shared/ai-providers.ts; OpenAI
// stays the default when the request sends no provider.

interface GenerateRequest {
  lessonId?: string;
  subject?: string;
  unit?: string;
  entry?: string;
  level?: string;
  stage?: string;
  preset?: string;
  sourceText?: string;
  fileBase64?: string;
  fileName?: string;
  fileMime?: string;
  mock?: boolean;
  apiKey?: string;
  model?: string;
  provider?: string;
}

// Text of the audited benchmark lesson, used by the mock dry-run when the
// studio sends an uploaded file without extracted text.
const MOCK_SOURCE_TEXT = `سورة الفاتحة
بسم الله الرحمن الرحيم
الحمد لله رب العالمين
الرحمن الرحيم
مالك يوم الدين
إياك نعبد وإياك نستعين
اهدنا الصراط المستقيم
صراط الذين أنعمت عليهم غير المغضوب عليهم ولا الضالين
عدد آياتها سبع آيات.`;

const EXTRACT_PROMPT = `استخرج النص الكامل من الملف المرفق حرفياً كما هو مكتوب، دون شرح أو تلخيص أو تعليق. إن كان عربياً فاكتبه بخطّه الأصلي واحفظ ترتيب الأسطر والعناوين. أعد النص المستخرج فقط.`;

function providerErrorResponse(err: ProviderError, provider: ProviderId) {
  if (err.kind === "key") {
    return json(401, {
      error: `${provider}_error`,
      message: providerErrorMessage("key", provider, err.status),
      detail: err.detail,
    });
  }
  if (err.kind === "quota") {
    return json(429, {
      error: `${provider}_quota_exhausted`,
      message: providerErrorMessage("quota", provider, err.status),
      detail: err.detail,
    });
  }
  if (err.kind === "files_unsupported") {
    return json(422, {
      error: "source_extract_unsupported",
      message: providerErrorMessage("files_unsupported", provider, err.status),
    });
  }
  return json(502, {
    error: `${provider}_error`,
    message: providerErrorMessage("other", provider, err.status),
    detail: err.detail,
  });
}

const SYSTEM_PROMPT = `أنت مُهندسُ مقرراتٍ مغربي. من النص المصدر المُعطى فقط:
1) اقتبس كل اقتباسٍ حرفياً من النص المصدر (origin: "source") ولا تنسب للمصدر شيئاً ليس فيه.
2) أي حقل غائب في المصدر (الأسبوع، السنة الدراسية، تفاصيل الحصة) ضعه على "${UNDEFINED_PLACEHOLDER}" حرفياً، ولا تُقدّر.
3) كل مدةٍ أو سؤالٍ أو نشاطٍ من إنشائك وسمه origin: "proposal" وأضف الملاحظة "${PROPOSAL_LABEL}".
4) لا تُدخل في content أي تعليقٍ لاهوتيٍّ أو تصنيفٍ مذهبيٍّ؛ ذلك موضع analysis/audit فقط.
أعد JSON بهذا المخطط فقط، دون أي نصٍّ آخر.`;

const RESPONSE_SCHEMA = {
  type: "json_schema",
  name: "curriculum_bundle",
  schema: {
    type: "object",
    additionalProperties: false,
    required: ["analysis", "design", "content"],
    properties: {
      analysis: {
        type: "object",
        additionalProperties: false,
        required: ["reference", "elements", "week", "academic_year"],
        properties: {
          reference: {
            type: "object",
            additionalProperties: false,
            required: ["files"],
            properties: {
              files: {
                type: "array",
                items: {
                  type: "object",
                  additionalProperties: false,
                  required: ["name", "quote", "origin"],
                  properties: {
                    name: { type: "string" },
                    quote: { type: "string" },
                    origin: { enum: ["source", "inference", "proposal", "unverified"] },
                  },
                },
              },
            },
          },
          elements: {
            type: "array",
            items: {
              type: "object",
              additionalProperties: false,
              required: ["id", "text", "quote", "origin"],
              properties: {
                id: { type: "string" },
                text: { type: "string" },
                quote: { type: "string" },
                origin: { enum: ["source", "inference", "proposal", "unverified"] },
              },
            },
          },
          week: { type: "string" },
          academic_year: { type: "string" },
        },
      },
      design: {
        type: "object",
        additionalProperties: false,
        required: ["duration_ref", "week", "academic_year", "sessions", "objectives"],
        properties: {
          duration_ref: {
            type: "object",
            additionalProperties: false,
            required: ["total_minutes", "origin"],
            properties: { total_minutes: { type: "number" }, origin: { enum: ["source", "inference", "proposal", "unverified"] } },
          },
          week: { type: "string" },
          academic_year: { type: "string" },
          objectives: { type: "array", items: { type: "string" } },
          sessions: {
            type: "array",
            items: {
              type: "object",
              additionalProperties: false,
              required: ["title", "duration_minutes", "origin", "stages"],
              properties: {
                title: { type: "string" },
                duration_minutes: { type: "number" },
                origin: { enum: ["source", "inference", "proposal", "unverified"] },
                stages: {
                  type: "array",
                  items: {
                    type: "object",
                    additionalProperties: false,
                    required: ["name", "minutes", "script"],
                    properties: { name: { type: "string" }, minutes: { type: "number" }, script: { type: "string" } },
                  },
                },
              },
            },
          },
        },
      },
      content: {
        type: "object",
        additionalProperties: false,
        required: ["explanation", "activities", "questions"],
        properties: {
          explanation: {
            type: "array",
            items: {
              type: "object",
              additionalProperties: false,
              required: ["title", "script_ar", "origin"],
              properties: {
                title: { type: "string" },
                script_ar: { type: "string" },
                origin: { enum: ["source", "inference", "proposal", "unverified"] },
              },
            },
          },
          activities: {
            type: "array",
            items: {
              type: "object",
              additionalProperties: false,
              required: ["title", "script_ar", "origin"],
              properties: {
                title: { type: "string" },
                script_ar: { type: "string" },
                origin: { enum: ["source", "inference", "proposal", "unverified"] },
              },
            },
          },
          questions: {
            type: "array",
            items: {
              type: "object",
              additionalProperties: false,
              required: ["prompt", "options", "answer", "origin"],
              properties: {
                prompt: { type: "string" },
                options: { type: "array", items: { type: "string" } },
                answer: { type: "number" },
                origin: { enum: ["source", "inference", "proposal", "unverified"] },
              },
            },
          },
        },
      },
    },
  },
} as const;

function json(status: number, body: unknown): Response {
  return new Response(JSON.stringify(body), { status, headers: { ...CORS, "Content-Type": "application/json" } });
}

// Dry-run bundle from the audited benchmark lesson, used when mock=true.
function mockBundle(req: GenerateRequest) {
  return {
    analysis: {
      reference: { files: [{ name: `${req.subject ?? "التربية الإسلامية"}.pdf`, quote: "سورة الفاتحة", origin: "source" }] },
      elements: [
        { id: "E1", text: "الهدف الأول: أن يتلو المتعلم السورة تلاوة صحيحة.", quote: "إياك نعبد وإياك نستعين", origin: "source" },
        { id: "E2", text: "الهدف الثاني: أن يُلاحظ المتعلم عدد آيات السورة.", quote: "عدد آياتها سبع آيات", origin: "source" },
      ],
      week: UNDEFINED_PLACEHOLDER,
      academic_year: UNDEFINED_PLACEHOLDER,
    },
    design: {
      duration_ref: { total_minutes: 45, origin: "proposal" },
      week: UNDEFINED_PLACEHOLDER,
      academic_year: UNDEFINED_PLACEHOLDER,
      objectives: [
        "يحفظ المتعلم سورة الفاتحة حفظاً صحيحاً",
        "يُردد المتعلم التلاوة وراء الأستاذ آيتين آيتين",
        "يُلاحظ المتعلم أن السورة سبع آيات",
      ],
      sessions: [
        {
          title: "الحصة الأولى: الحفظ والترديد",
          duration_minutes: 45,
          origin: "proposal",
          stages: [
            { name: "التمهيد", minutes: 5, script: `${PROPOSAL_LABEL}: استماع لتلاوة السورة` },
            { name: "الحفظ الموجَّه", minutes: 25, script: `${PROPOSAL_LABEL}: آيتان آيتان بالترديد` },
            { name: "التثبيت", minutes: 15, script: `${PROPOSAL_LABEL}: ترديد جماعي ثم فردي` },
          ],
        },
        {
          title: "الحصة الثانية: التلاوة والتقويم",
          duration_minutes: 45,
          origin: "proposal",
          stages: [
            { name: "استرجاع", minutes: 10, script: `${PROPOSAL_LABEL}: تسميع فردي` },
            { name: "تلاوة وأصوات", minutes: 20, script: `${PROPOSAL_LABEL}: تصحيح المخارج` },
            { name: "تقويم", minutes: 15, script: `${PROPOSAL_LABEL}: أسئلة قصيرة` },
          ],
        },
      ],
    },
    content: {
      explanation: [
        {
          title: "كيف نحفظ السورة",
          script_ar: `${PROPOSAL_LABEL}: نحفظ السورة بالاستماع أولاً ثم بالترديد مع الأستاذ آيتين آيتين، ولا ننتقل قبل أن يثبت ما قبله.`,
          origin: "proposal",
        },
        {
          title: "المعنى العام للسورة",
          script_ar: `${PROPOSAL_LABEL}: السورة سبع آيات، نتعبَّد الله بها ونسأله الهداية إلى الصراط المستقيم.`,
          origin: "proposal",
        },
      ],
      activities: [
        {
          title: "ترديد جماعي",
          script_ar: `${PROPOSAL_LABEL}: يُردد المتعلمون السورة جماعياً ثم فردياً.`,
          origin: "proposal",
        },
      ],
      questions: [
        {
          prompt: `${PROPOSAL_LABEL}: كم عدد آيات سورة الفاتحة؟`,
          options: ["خمس آيات", "ست آيات", "سبع آيات", "ثماني آيات"],
          answer: 2,
          origin: "proposal",
        },
      ],
    },
  };
}

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: CORS });
  if (req.method !== "POST") return json(405, { error: "method_not_allowed" });

  let body: GenerateRequest;
  try {
    body = await req.json();
  } catch {
    return json(400, { error: "invalid_json" });
  }
  const uploadedFile = body.fileBase64
    ? { base64: body.fileBase64, mime: body.fileMime ?? "application/octet-stream", name: body.fileName ?? "source" }
    : null;
  let sourceText = body.sourceText?.trim() ?? "";
  if (!sourceText && !uploadedFile) return json(400, { error: "source_text_required", message: "النص المصدر مطلوب." });

  const provider = resolveProvider(body.provider);
  if (!provider) {
    return json(400, { error: "unknown_provider", message: "مزوّد الذكاء الاصطناعي غير معروف — اختر مزوّداً من إعدادات الذكاء الاصطناعي." });
  }
  const providerInfo = PROVIDERS[provider];

  // Mock mode must win over any key: the studio's dry run is what an admin uses
  // to try the flow when the saved key is out of quota.
  if (body.mock) {
    const bundle = mockBundle(body);
    const audit = validateCurriculumBundle({ lessonId: body.lessonId ?? "mock", sourceText: sourceText || MOCK_SOURCE_TEXT, ...bundle });
    return json(200, { mode: "mock", model: resolveModel(provider, body.model), bundle, audit });
  }

  // BYOK: a key pasted in the studio wins over the project secret for the
  // selected provider, so an exhausted key is replaced from the UI without
  // redeploying the function.
  const apiKey =
    body.apiKey?.trim() || req.headers.get("x-custom-api-key")?.trim() || Deno.env.get(providerInfo.envKey) || "";
  if (!apiKey) {
    return json(503, {
      error: `${provider}_key_missing`,
      message: missingKeyMessage(provider),
    });
  }

  const model = resolveModel(provider, body.model);

  if (uploadedFile) {
    try {
      const extracted = await extractTextFromFile({
        provider,
        apiKey,
        model,
        file: uploadedFile,
        prompt: EXTRACT_PROMPT,
      });
      if (extracted) sourceText = sourceText ? `${sourceText}\n${extracted}` : extracted;
    } catch (err) {
      if (err instanceof ProviderError) return providerErrorResponse(err, provider);
      return json(502, {
        error: "source_extract_failed",
        message: `تعذّر استخراج النص من الملف المرفق: ${err instanceof Error ? err.message : String(err)}`,
      });
    }
    if (!sourceText) {
      return json(422, {
        error: "source_extract_empty",
        message: "لم يُعثر على نص في الملف المرفق — أرفق ملفاً أوضح أو الصق النص يدوياً.",
      });
    }
  }

  try {
    const reply = await chat({
      provider,
      apiKey,
      model,
      json: true,
      responseSchema: { name: RESPONSE_SCHEMA.name, schema: RESPONSE_SCHEMA.schema },
      messages: [
        { role: "system", content: SYSTEM_PROMPT },
        {
          role: "user",
          content: JSON.stringify({
            lessonId: body.lessonId,
            stage: body.stage,
            level: body.level,
            subject: body.subject,
            unit: body.unit,
            entry: body.entry,
            preset: body.preset,
            sourceText,
          }),
        },
      ],
    });
    const bundle = parseJsonContent(reply.content);
    const audit: AuditResult = validateCurriculumBundle({ lessonId: body.lessonId ?? "generated", sourceText, ...(bundle as Record<string, unknown>) });
    return json(200, { mode: provider, model, bundle, audit });
  } catch (err) {
    if (err instanceof ProviderError) return providerErrorResponse(err, provider);
    return json(500, { error: "generation_failed", message: "فشل توليد الدرس.", detail: String(err) });
  }
});
