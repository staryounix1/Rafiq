// Moroccan curriculum validator: the five audited rules from the approved spec.
// Works on the same bundle shape as lessons/rafiq-fatiha-n1-s1/.

export const UNDEFINED_PLACEHOLDER = "غير محدد";
export const PROPOSAL_LABEL = "مقترح بيداغوجي";

export type Origin = "source" | "inference" | "proposal" | "unverified";

export type SourceReference = {
  name?: string;
  quote?: string;
  origin?: Origin;
  verified_locator?: string;
};

export type AnalysisShape = {
  reference?: { files?: SourceReference[] };
  elements?: { id?: string; quote?: string; origin?: Origin; text?: string }[];
  week?: string;
  academic_year?: string;
  sessions?: unknown;
  [k: string]: unknown;
};

export type DesignShape = {
  duration_ref?: { total_minutes?: number | string; origin?: Origin } | string;
  week?: string;
  academic_year?: string;
  objectives?: string[];
  sessions?: { title?: string; duration_minutes?: number | string; origin?: Origin; stages?: { name?: string; minutes?: number; script?: string }[]; [k: string]: unknown }[];
  [k: string]: unknown;
};

export type ContentShape = {
  explanation?: { title?: string; script_ar?: string; origin?: Origin; [k: string]: unknown }[];
  activities?: { title?: string; script_ar?: string; origin?: Origin; [k: string]: unknown }[];
  questions?: { prompt?: string; options?: string[]; answer?: number; origin?: Origin; [k: string]: unknown }[];
  [k: string]: unknown;
};

export type CurriculumBundle = {
  lessonId: string;
  sourceText: string;
  analysis: AnalysisShape;
  design: DesignShape;
  content: ContentShape;
};

export type AuditCheck = {
  id: string;
  rule: string;
  pass: boolean;
  detail: string;
};

export type AuditResult = {
  lessonId: string;
  score: number;
  verdict: "pass" | "fail";
  checks: AuditCheck[];
};

// Theological commentary / sectarian terms that must never reach learner-facing content.
const ISOLATION_TERMS = [
  "طائفة",
  "مذهب",
  "فرقة",
  "شيعي",
  "سني",
  "خوارج",
  "مرجئة",
  "معتزلة",
  "أشاعرة",
  "سلفية",
  "عقيدة الفرق",
  "تصنيف مذهبي",
];

// Canonical Arabic normalizer — kept byte-identical to
// supabase/functions/_shared/curriculum-validator.ts (do not edit one only).
export function normalizeArabicText(text: string): string {
  return text
    // Remove diacritics / tashkeel
    .replace(/[\u064B-\u065F\u0670]/g, "")
    // Remove tatweel
    .replace(/\u0640/g, "")
    // Normalize alef variants
    .replace(/[إأآٱ]/g, "ا")
    // Normalize yaa
    .replace(/ى/g, "ي")
    // Normalize taa marbuta
    .replace(/ة/g, "ه")
    // Collapse multiple whitespaces & trim
    .replace(/\s+/g, " ")
    .trim();
}

function normalizeAr(text: string): string {
  return normalizeArabicText(text).replace(/[«»"'.,،؛:()]/g, " ");
}

export function validateCurriculumBundle(bundle: CurriculumBundle): AuditResult {
  const checks: AuditCheck[] = [];
  const source = normalizeAr(bundle.sourceText);

  // Rule 1: verbatim fidelity — every source-origin quote exists verbatim in the source text.
  const quotes: { quote: string; where: string }[] = [];
  for (const f of bundle.analysis.reference?.files ?? []) {
    if (f.quote && (f.origin ?? "source") === "source") quotes.push({ quote: f.quote, where: `analysis.reference.files[${f.name ?? ""}]` });
  }
  for (const e of bundle.analysis.elements ?? []) {
    if (e.quote && (e.origin ?? "source") === "source") quotes.push({ quote: e.quote, where: `analysis.elements[${e.id ?? ""}]` });
  }
  const missing = quotes.filter((q) => !source.includes(normalizeAr(q.quote)));
  checks.push({
    id: "R1",
    rule: "الأمانة الحرفية: كل اقتباس مصدر موجود حرفياً في النص المصدر",
    pass: missing.length === 0 && quotes.length > 0,
    detail:
      quotes.length === 0
        ? "لا توجد اقتباسات منقولة للفحص."
        : missing.length === 0
          ? `${quotes.length} اقتباساً مطابق حرفياً.`
          : `اقتباسات غير موجودة في النص المصدر: ${missing.map((m) => m.where).join("، ")}`,
  });

  // Rule 2: missing week / academic year / session details must be "غير محدد", never invented.
  const fieldPaths: { path: string; value: unknown }[] = [
    { path: "analysis.week", value: bundle.analysis.week },
    { path: "analysis.academic_year", value: bundle.analysis.academic_year },
    { path: "design.week", value: bundle.design.week },
    { path: "design.academic_year", value: bundle.design.academic_year },
  ];
  const badFields = fieldPaths.filter(({ value }) => value !== undefined && value !== null && value !== UNDEFINED_PLACEHOLDER);
  checks.push({
    id: "R2",
    rule: "قاعدة الحقول الغائبة: ما لم يُذكر في المصدر يُضبط على «غير محدد»",
    pass: badFields.length === 0,
    detail:
      badFields.length === 0
        ? "كل حقول الأسبوع والسنة الدراسية إما غائبة أو مضبوطة على «غير محدد»."
        : `حقول قُدِّرت خلافاً للقاعدة (يجب أن تكون «غير محدد»): ${badFields.map((f) => f.path).join("، ")}`,
  });

  // Rule 3: generated durations and questions must be labeled as pedagogical proposals.
  const items: { label: string; origin?: Origin }[] = [];
  const sessions = bundle.design.sessions ?? [];
  sessions.forEach((s, i) => items.push({ label: `design.sessions[${i}]`, origin: s.origin }));
  for (const q of bundle.content.questions ?? []) items.push({ label: `content.questions «${(q.prompt ?? "").slice(0, 24)}»`, origin: q.origin });
  const duration = typeof bundle.design.duration_ref === "object" ? bundle.design.duration_ref : undefined;
  if (duration) items.push({ label: "design.duration_ref", origin: duration.origin });
  const unlabeled = items.filter((i) => i.origin !== "proposal" && i.origin !== "source");
  checks.push({
    id: "R3",
    rule: `وسم المقترحات: كل مدة أو سؤال مُولَّد مُعلَّم «${PROPOSAL_LABEL}» أو منقول`,
    pass: unlabeled.length === 0 && items.length > 0,
    detail:
      items.length === 0
        ? "لا توجد مدد أو أسئلة للفحص."
        : unlabeled.length === 0
          ? `${items.length} عنصراً موسوم بنسله الصحيح.`
          : `عناصر بلا وسم نسلة صريح: ${unlabeled.map((u) => u.label).join("، ")}`,
  });

  // Rule 4: content isolation — no sectarian/theological meta-commentary in learner-facing content.
  const learnerText = [
    ...(bundle.content.explanation ?? []).map((e) => e.script_ar ?? ""),
    ...(bundle.content.activities ?? []).map((a) => `${a.title ?? ""} ${a.script_ar ?? ""}`),
    ...(bundle.content.questions ?? []).map((q) => q.prompt ?? ""),
  ].join(" ");
  const leaked = ISOLATION_TERMS.filter((t) => learnerText.includes(t) && !bundle.sourceText.includes(t));
  checks.push({
    id: "R4",
    rule: "عزل المحتوى: لا تعليق لاهوتي أو تصنيف مذهبي في المحتوى الموجه للمتعلم",
    pass: leaked.length === 0,
    detail:
      leaked.length === 0
        ? "المحتوى الموجه للمتعلم خالٍ من أي تعليق لاهوتي أو مذهبي غير وارد في المصدر."
        : `مصطلحات وردت في المحتوى دون أن تكون في المصدر: ${leaked.join("، ")}`,
  });

  // Rule 5: score out of 100 from checks passing.
  const passed = checks.filter((c) => c.pass).length;
  const score = Math.round((passed / checks.length) * 100);
  checks.push({
    id: "R5",
    rule: "حاسبة النقطة: الدرجة من 100 حسب الفحوصات المجتازة",
    pass: score >= 75,
    detail: `${passed} من ${checks.length - 1} فحوصات مجتازة → ${score}/100.`,
  });

  const totalPassed = checks.filter((c) => c.pass).length;
  return {
    lessonId: bundle.lessonId,
    score: score,
    verdict: totalPassed === checks.length ? "pass" : "fail",
    checks,
  };
}
