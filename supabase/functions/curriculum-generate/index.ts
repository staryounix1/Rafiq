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

const CORS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type, x-custom-api-key",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

// Models the studio offers; anything else falls back to the cheap default so a
// typo cannot turn into a 400 from OpenAI.
const MODELS = ["gpt-4o-mini", "gpt-4o"] as const;
type Model = (typeof MODELS)[number];
const DEFAULT_MODEL: Model = "gpt-4o-mini";

// Both are fixed from the studio's AI settings panel, without a redeploy.
const QUOTA_MESSAGE = "انتهت صلاحية أو رصيد هذا المفتاح (429 Quota Exhausted). يرجى إدخال مفتاح جديد في الإعدادات.";
const INVALID_KEY_MESSAGE = "المفتاح المدخل غير صالح (401 Unauthorized). يرجى التحقق منه أو إدخال مفتاح جديد في الإعدادات.";

// OpenAI answers a key it will not accept with a status code; each code maps to
// the Arabic guidance the studio shows and to the error code it reacts to, so the
// admin knows which fix to apply and the banner can offer the key shortcut.
const KEY_GUIDANCE: Record<number, { code: string; message: string }> = {
  401: { code: "openai_error", message: INVALID_KEY_MESSAGE },
  403: { code: "openai_error", message: INVALID_KEY_MESSAGE },
  429: { code: "openai_quota_exhausted", message: QUOTA_MESSAGE },
};

function keyErrorMessage(status: number, detail: string): string {
  const guidance = KEY_GUIDANCE[status];
  return guidance ? `${guidance.message} — ${detail}` : detail;
}

function keyErrorCode(status: number): string {
  return KEY_GUIDANCE[status]?.code ?? "openai_error";
}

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

// OpenAI's own reason for a failed call, so the studio shows "no credits" or a
// bad-model error instead of a bare HTTP code.
async function openaiReason(res: Response): Promise<string> {
  try {
    const body = await res.text();
    const parsed = JSON.parse(body);
    return String(parsed?.error?.message || parsed?.error?.code || body).slice(0, 240);
  } catch {
    return "تعذّر قراءة ردّ OpenAI.";
  }
}

// Pulls the source text out of an uploaded PDF or image before generation.
async function extractSourceText(
  openaiKey: string,
  model: Model,
  file: { base64: string; mime: string; name: string },
): Promise<string> {
  const isPdf = file.mime === "application/pdf" || /\.pdf$/i.test(file.name);
  if (isPdf) {
    const res = await fetch("https://api.openai.com/v1/responses", {
      method: "POST",
      headers: { Authorization: `Bearer ${openaiKey}`, "Content-Type": "application/json" },
      body: JSON.stringify({
        model,
        input: [
          {
            role: "user",
            content: [
              { type: "input_text", text: EXTRACT_PROMPT },
              { type: "input_file", filename: file.name, file_data: `data:application/pdf;base64,${file.base64}` },
            ],
          },
        ],
      }),
    });
    if (!res.ok) {
      throw new Error(`openai_pdf_extract_failed: ${keyErrorMessage(res.status, await openaiReason(res))}`);
    }
    const payload = await res.json();
    return typeof payload?.output_text === "string" ? payload.output_text.trim() : "";
  }

  const res = await fetch("https://api.openai.com/v1/chat/completions", {
    method: "POST",
    headers: { Authorization: `Bearer ${openaiKey}`, "Content-Type": "application/json" },
    body: JSON.stringify({
      model,
      messages: [
        {
          role: "user",
          content: [
            { type: "text", text: EXTRACT_PROMPT },
            { type: "image_url", image_url: { url: `data:${file.mime || "image/jpeg"};base64,${file.base64}` } },
          ],
        },
      ],
    }),
  });
  if (!res.ok) {
    throw new Error(`openai_image_extract_failed: ${keyErrorMessage(res.status, await openaiReason(res))}`);
  }
  const payload = await res.json();
  const content = payload?.choices?.[0]?.message?.content;
  return typeof content === "string" ? content.trim() : "";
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

  // BYOK: a key pasted in the studio wins over the project secret, so an
  // exhausted key is replaced from the UI without redeploying the function.
  // Mock mode must win over any key: the studio's dry run is what an admin uses
  // to try the flow when the saved key is out of quota.
  if (body.mock) {
    const bundle = mockBundle(body);
    const audit = validateCurriculumBundle({ lessonId: body.lessonId ?? "mock", sourceText: sourceText || MOCK_SOURCE_TEXT, ...bundle });
    return json(200, { mode: "mock", model: DEFAULT_MODEL, bundle, audit });
  }

  const openaiKey =
    body.apiKey?.trim() || req.headers.get("x-custom-api-key")?.trim() || Deno.env.get("OPENAI_API_KEY") || "";
  if (!openaiKey) {
    return json(503, {
      error: "openai_key_missing",
      message: "مفتاح OpenAI غير مهيأ في Supabase Secrets — شغّل: supabase secrets set OPENAI_API_KEY=\"sk-...\" أو أضف مفتاحاً من إعدادات الذكاء الاصطناعي في الاستوديو، أو استعمل وضع التجربة (Mock).",
    });
  }

  const model: Model = MODELS.includes(body.model as Model) ? (body.model as Model) : DEFAULT_MODEL;

  if (uploadedFile) {
    try {
      const extracted = await extractSourceText(openaiKey, model, uploadedFile);
      if (extracted) sourceText = sourceText ? `${sourceText}\n${extracted}` : extracted;
    } catch (err) {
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
    const res = await fetch("https://api.openai.com/v1/chat/completions", {
      method: "POST",
      headers: { Authorization: `Bearer ${openaiKey}`, "Content-Type": "application/json" },
      body: JSON.stringify({
        model,
        response_format: RESPONSE_SCHEMA,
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
      }),
    });
    if (!res.ok) {
      const detail = await openaiReason(res);
      return json(502, {
        error: keyErrorCode(res.status),
        message: keyErrorMessage(res.status, "فشل نداء OpenAI."),
        detail,
      });
    }
    const data = await res.json();
    const bundle = JSON.parse(data.choices[0].message.content);
    const audit: AuditResult = validateCurriculumBundle({ lessonId: body.lessonId ?? "generated", sourceText, ...bundle });
    return json(200, { mode: "openai", model, bundle, audit });
  } catch (err) {
    return json(500, { error: "generation_failed", message: "فشل توليد الدرس.", detail: String(err) });
  }
});
