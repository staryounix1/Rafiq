// Shared validator used by curriculum-generate. Same five audited rules as
// lib/curriculum/validator.ts (frontend copy); duplicated for the Deno runtime.

export const UNDEFINED_PLACEHOLDER = "غير محدد";
export const PROPOSAL_LABEL = "مقترح بيداغوجي";

export type Origin = "source" | "inference" | "proposal" | "unverified";

export type CurriculumBundle = {
  lessonId: string;
  sourceText: string;
  analysis: any;
  design: any;
  content: any;
};

export type AuditCheck = { id: string; rule: string; pass: boolean; detail: string };
export type AuditResult = { lessonId: string; score: number; verdict: "pass" | "fail"; checks: AuditCheck[] };

const ISOLATION_TERMS = [
  "طائفة", "مذهب", "فرقة", "شيعي", "سني", "خوارج", "مرجئة", "معتزلة", "أشاعرة", "سلفية", "عقيدة الفرق", "تصنيف مذهبي",
];

// Canonical Arabic normalizer — kept byte-identical to
// lib/curriculum/validator.ts (do not edit one only).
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
  return normalizeArabicText(String(text ?? "")).replace(/[«»"'.,،؛:()]/g, " ");
}

export function validateCurriculumBundle(bundle: CurriculumBundle): AuditResult {
  const checks: AuditCheck[] = [];
  const source = normalizeAr(bundle.sourceText);

  // R1: verbatim fidelity of source quotes.
  const quotes: { quote: string; where: string }[] = [];
  for (const f of bundle.analysis?.reference?.files ?? []) {
    if (f.quote && (f.origin ?? "source") === "source") quotes.push({ quote: f.quote, where: `files[${f.name ?? ""}]` });
  }
  for (const e of bundle.analysis?.elements ?? []) {
    if (e.quote && (e.origin ?? "source") === "source") quotes.push({ quote: e.quote, where: `elements[${e.id ?? ""}]` });
  }
  const missing = quotes.filter((q) => !source.includes(normalizeAr(q.quote)));
  checks.push({
    id: "R1",
    rule: "الأمانة الحرفية: كل اقتباس مصدر موجود حرفياً في النص المصدر",
    pass: missing.length === 0 && quotes.length > 0,
    detail: quotes.length === 0 ? "لا توجد اقتباسات منقولة للفحص." : missing.length === 0 ? `${quotes.length} اقتباساً مطابق حرفياً.` : `اقتباسات غير موجودة في النص المصدر: ${missing.map((m) => m.where).join("، ")}`,
  });

  // R2: missing week / academic year must be "غير محدد".
  const fieldPaths: [string, unknown][] = [
    ["analysis.week", bundle.analysis?.week],
    ["analysis.academic_year", bundle.analysis?.academic_year],
    ["design.week", bundle.design?.week],
    ["design.academic_year", bundle.design?.academic_year],
  ];
  const badFields = fieldPaths.filter(([, value]) => value !== undefined && value !== null && value !== UNDEFINED_PLACEHOLDER);
  checks.push({
    id: "R2",
    rule: `قاعدة الحقول الغائبة: ما لم يُذكر في المصدر يُضبط على «${UNDEFINED_PLACEHOLDER}»`,
    pass: badFields.length === 0,
    detail: badFields.length === 0 ? "كل الحقول الغائبة مضبوطة على «غير محدد» أو غائبة." : `حقول قُدِّرت خلافاً للقاعدة: ${badFields.map(([p]) => p).join("، ")}`,
  });

  // R3: generated durations and questions labeled as proposals.
  const items: { label: string; origin?: Origin }[] = [];
  (bundle.design?.sessions ?? []).forEach((s: any, i: number) => items.push({ label: `design.sessions[${i}]`, origin: s.origin }));
  for (const q of bundle.content?.questions ?? []) items.push({ label: `questions «${(q.prompt ?? "").slice(0, 24)}»`, origin: q.origin });
  const dur = bundle.design?.duration_ref;
  if (dur && typeof dur === "object") items.push({ label: "design.duration_ref", origin: dur.origin });
  const unlabeled = items.filter((i) => i.origin !== "proposal" && i.origin !== "source");
  checks.push({
    id: "R3",
    rule: `وسم المقترحات: كل مدة أو سؤال مُولَّد مُعلَّم «${PROPOSAL_LABEL}» أو منقول`,
    pass: unlabeled.length === 0 && items.length > 0,
    detail: items.length === 0 ? "لا توجد مدد أو أسئلة للفحص." : unlabeled.length === 0 ? `${items.length} عنصراً موسوم بنسله الصحيح.` : `عناصر بلا وسم: ${unlabeled.map((u) => u.label).join("، ")}`,
  });

  // R4: content isolation.
  const learnerText = [
    ...(bundle.content?.explanation ?? []).map((e: any) => e.script_ar ?? ""),
    ...(bundle.content?.activities ?? []).map((a: any) => `${a.title ?? ""} ${a.script_ar ?? ""}`),
    ...(bundle.content?.questions ?? []).map((q: any) => q.prompt ?? ""),
  ].join(" ");
  const leaked = ISOLATION_TERMS.filter((t) => learnerText.includes(t) && !bundle.sourceText.includes(t));
  checks.push({
    id: "R4",
    rule: "عزل المحتوى: لا تعليق لاهوتي أو تصنيف مذهبي في المحتوى الموجه للمتعلم",
    pass: leaked.length === 0,
    detail: leaked.length === 0 ? "المحتوى الموجه للمتعلم خالٍ من أي تعليق لاهوتي أو مذهبي غير وارد في المصدر." : `مصطلحات وردت دون أن تكون في المصدر: ${leaked.join("، ")}`,
  });

  // R5: score out of 100.
  const passed = checks.filter((c) => c.pass).length;
  const score = Math.round((passed / checks.length) * 100);
  checks.push({
    id: "R5",
    rule: "حاسبة النقطة: الدرجة من 100 حسب الفحوصات المجتازة",
    pass: score >= 75,
    detail: `${passed} من ${checks.length - 1} فحوصات مجتازة → ${score}/100.`,
  });

  return { lessonId: bundle.lessonId, score, verdict: checks.every((c) => c.pass) ? "pass" : "fail", checks };
}
