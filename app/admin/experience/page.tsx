"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { Icon } from "@/components/icon";
import {
  Btn,
  Field,
  Notice,
  PageHead,
  Panel,
  Spinner,
  Toggle,
  inputClass,
} from "@/components/admin/ui";
import { supabase, supabaseConfigured } from "@/lib/supabase";
import type { QuestionType } from "@/lib/content/types";
import {
  defaultExperience,
  loadExperience,
  normalizeExperience,
  stageLabels,
  type ExperienceSettings,
  type StageConfig,
} from "@/lib/experience/settings";

type LessonOption = { id: string; title: string; status: string; unit?: string };

const typeOptions: { key: QuestionType; label: string }[] = [
  { key: "mcq", label: "اختيار من متعدد" },
  { key: "short", label: "جواب قصير" },
  { key: "long", label: "جواب مطوّل" },
  { key: "problem", label: "مسألة" },
];

const feedbackOptions = [
  { key: "immediate", label: "فورًا بعد كل إجابة" },
  { key: "after_stage", label: "بعد انتهاء مرحلة الأسئلة" },
  { key: "after_lesson", label: "بعد نهاية الدرس" },
] as const;

export default function ExperienceAdminPage() {
  const [lessons, setLessons] = useState<LessonOption[]>([]);
  const [scope, setScope] = useState<string>("default");
  const [form, setForm] = useState<ExperienceSettings>(() => normalizeExperience(null));
  const [active, setActive] = useState(true);
  const [rowId, setRowId] = useState<string | null>(null);
  const [notes, setNotes] = useState("");
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  useEffect(() => {
    if (!supabaseConfigured) {
      setLoading(false);
      return;
    }
    (async () => {
      const { data, error: loadError } = await supabase
        .from("lessons")
        .select("id,title,status,sort")
        .order("sort");
      if (loadError) setError(loadError.message);
      setLessons((data ?? []) as LessonOption[]);
    })();
  }, []);

  const loadScope = useCallback(async (value: string) => {
    setLoading(true);
    setError(null);
    setNotice(null);
    try {
      let query = supabase
        .from("lesson_experience")
        .select("*")
        .limit(1);
      query = value === "default" ? query.is("lesson_id", null) : query.eq("lesson_id", value);
      const { data, error: rowError } = await query.maybeSingle();
      if (rowError) throw rowError;
      if (data) {
        setForm(normalizeExperience(data));
        setRowId(data.id);
        setActive(Boolean(data.active));
        setNotes(data.notes ?? "");
      } else {
        const fallback = await loadExperience(value === "default" ? null : value);
        setForm(fallback);
        setRowId(null);
        setActive(true);
        setNotes("");
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "تعذّر تحميل الإعدادات");
    } finally {
      setLoading(false);
    }
  }, [setNotice]);

  useEffect(() => {
    void loadScope(scope);
  }, [scope, loadScope]);

  const totalQuestions = useMemo(() => Math.max(1, form.question_count), [form.question_count]);

  function patch(partial: Partial<ExperienceSettings>) {
    setForm((prev) => ({ ...prev, ...partial }));
    setNotice(null);
  }

  function moveStage(index: number, direction: -1 | 1) {
    const next = [...form.stages];
    const target = index + direction;
    if (target < 0 || target >= next.length) return;
    [next[index], next[target]] = [next[target], next[index]];
    patch({ stages: next });
  }

  function toggleStage(key: string) {
    patch({ stages: form.stages.map((s) => (s.key === key ? { ...s, enabled: !s.enabled } : s)) });
  }

  function toggleList<T extends string>(list: T[], value: T): T[] {
    return list.includes(value) ? list.filter((v) => v !== value) : [...list, value];
  }

  async function save() {
    if (!supabaseConfigured) {
      setError("بيانات الاتصال بـSupabase غير مضبوطة.");
      return;
    }
    setBusy(true);
    setError(null);
    const payload = {
      lesson_id: scope === "default" ? null : scope,
      stages: form.stages.map((s: StageConfig) => ({ key: s.key, label: stageLabels[s.key], enabled: s.enabled })),
      question_count: form.question_count,
      question_types: form.question_types,
      difficulties: form.difficulties,
      max_attempts: form.max_attempts,
      feedback_timing: form.feedback_timing,
      show_hints: form.show_hints,
      points_correct: form.points_correct,
      points_attempt_penalty: form.points_attempt_penalty,
      pass_percent: form.pass_percent,
      gate: form.gate,
      encouragement: form.encouragement.filter((m) => m.trim()),
      active,
      notes: notes || null,
    };
    try {
      if (rowId) {
        const { error: updateError } = await supabase.from("lesson_experience").update(payload).eq("id", rowId);
        if (updateError) throw updateError;
      } else {
        const { data, error: insertError } = await supabase
          .from("lesson_experience")
          .insert(payload)
          .select("id")
          .single();
        if (insertError) throw insertError;
        setRowId(data.id);
      }
      setNotice("تم حفظ إعدادات التجربة، وستُطبَّق على الدروس فور فتحها.");
    } catch (err) {
      setError(err instanceof Error ? err.message : "فشل الحفظ");
    } finally {
      setBusy(false);
    }
  }

  async function removeOverride() {
    if (!rowId || scope === "default") return;
    setBusy(true);
    const { error: deleteError } = await supabase.from("lesson_experience").delete().eq("id", rowId);
    setBusy(false);
    if (deleteError) {
      setError(deleteError.message);
      return;
    }
    setRowId(null);
    await loadScope("default");
    setScope("default");
    setNotice("حُذف إعداد هذا الدرس، وعاد إلى الإعداد الافتراضي.");
  }

  function resetDefaults() {
    setForm(normalizeExperience(null));
    setActive(true);
    setNotes("");
    setNotice(null);
  }

  const scopeLabel = scope === "default" ? "كل الدروس" : lessons.find((l) => l.id === scope)?.title ?? "درس";

  return (
    <div className="space-y-5">
      <PageHead
        title="إعدادات التجربة التفاعلية"
        sub={scope === "default" ? "الإعداد الافتراضي المطبّق على كل درس" : `إعداد خاص بـ«${scopeLabel}» يتجاوز الافتراضي`}
        action={
          <div className="flex gap-2">
            {rowId && scope !== "default" ? (
              <Btn variant="ghost" onClick={removeOverride} disabled={busy}>
                حذف التخصيص
              </Btn>
            ) : null}
            <Btn onClick={save} icon="check" disabled={busy}>
              {busy ? "جارٍ الحفظ…" : "حفظ الإعدادات"}
            </Btn>
          </div>
        }
      />

      {notice ? <Notice tone="success">{notice}</Notice> : null}
      {error ? <Notice tone="error">{error}</Notice> : null}

      <Panel title="نطاق الإعداد" desc="الافتراضي يحكم كل الدروس، ويمكن تخصيص درس بعينه.">
        <div className="flex flex-wrap items-center gap-2 p-4">
          <select value={scope} onChange={(e) => setScope(e.target.value)} className={`${inputClass} max-w-[420px]`}>
            <option value="default">الإعداد الافتراضي لكل الدروس</option>
            {lessons.map((lesson) => (
              <option key={lesson.id} value={lesson.id}>
                {lesson.title} {lesson.status === "published" ? "" : "(غير منشور)"}
              </option>
            ))}
          </select>
          <span className="text-[12px] text-outline">
            {scope === "default" ? "يُطبَّق على أي درس بلا تخصيص" : "يتجاوز الافتراضي لهذا الدرس فقط"}
          </span>
        </div>
      </Panel>

      {loading ? (
        <div className="flex items-center gap-2 py-10 text-[13px] text-outline">
          <Spinner /> جارٍ تحميل الإعدادات
        </div>
      ) : (
        <>
          <Panel title="ترتيب مراحل الدرس" desc="المراحل المفعّلة تُنفَّذ بهذا الترتيب.">
            <ul className="divide-y divide-surface-high">
              {form.stages.map((stage, index) => (
                <li key={stage.key} className="flex flex-wrap items-center gap-3 px-4 py-2.5">
                  <span className="flex h-6 w-6 items-center justify-center rounded-full bg-surface-low text-[11px] font-bold text-muted">
                    {index + 1}
                  </span>
                  <span className={`flex-1 text-[13px] font-bold ${stage.enabled ? "text-ink" : "text-outline line-through"}`}>
                    {stageLabels[stage.key]}
                  </span>
                  <Toggle
                    label={stage.enabled ? "مفعّلة" : "معطّلة"}
                    checked={stage.enabled}
                    onChange={() => toggleStage(stage.key)}
                  />
                  <div className="flex gap-1">
                    <button
                      type="button"
                      aria-label="أعلى"
                      onClick={() => moveStage(index, -1)}
                      disabled={index === 0}
                      className="rounded-md border border-surface-high p-1.5 text-muted disabled:opacity-40"
                    >
                      <Icon name="arrow-up" className="h-3.5 w-3.5" />
                    </button>
                    <button
                      type="button"
                      aria-label="أسفل"
                      onClick={() => moveStage(index, 1)}
                      disabled={index === form.stages.length - 1}
                      className="rounded-md border border-surface-high p-1.5 text-muted disabled:opacity-40"
                    >
                      <Icon name="arrow-down" className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </li>
              ))}
            </ul>
          </Panel>

          <div className="grid gap-4 lg:grid-cols-2">
            <Panel title="الأسئلة والتمارين">
              <div className="grid gap-3 p-4 sm:grid-cols-2">
                <Field label="عدد الأسئلة في كل مرحلة" hint="بين 1 و30">
                  <input
                    type="number"
                    min={1}
                    max={30}
                    value={form.question_count}
                    onChange={(e) => patch({ question_count: Number(e.target.value) || 1 })}
                    className={inputClass}
                  />
                </Field>
                <Field label="أقصى عدد محاولات للسؤال">
                  <input
                    type="number"
                    min={1}
                    max={10}
                    value={form.max_attempts}
                    onChange={(e) => patch({ max_attempts: Number(e.target.value) || 1 })}
                    className={inputClass}
                  />
                </Field>
                <Field label="أنواع الأسئلة" className="sm:col-span-2">
                  <div className="grid grid-cols-2 gap-2">
                    {typeOptions.map((option) => (
                      <label key={option.key} className="flex items-center gap-2 text-[13px] text-muted">
                        <input
                          type="checkbox"
                          checked={form.question_types.includes(option.key)}
                          onChange={() => patch({ question_types: toggleList(form.question_types, option.key) })}
                          className="h-4 w-4 accent-[#0f5c4f]"
                        />
                        {option.label}
                      </label>
                    ))}
                  </div>
                </Field>
                <Field label="مستويات الصعوبة" className="sm:col-span-2">
                  <div className="flex flex-wrap gap-3">
                    {[
                      { key: "easy" as const, label: "سهل" },
                      { key: "medium" as const, label: "متوسط" },
                      { key: "hard" as const, label: "صعب" },
                    ].map((option) => (
                      <label key={option.key} className="flex items-center gap-2 text-[13px] text-muted">
                        <input
                          type="checkbox"
                          checked={form.difficulties.includes(option.key)}
                          onChange={() => patch({ difficulties: toggleList(form.difficulties, option.key) })}
                          className="h-4 w-4 accent-[#0f5c4f]"
                        />
                        {option.label}
                      </label>
                    ))}
                  </div>
                </Field>
                <Field label="توقيت عرض التصحيح" className="sm:col-span-2">
                  <select
                    value={form.feedback_timing}
                    onChange={(e) => patch({ feedback_timing: e.target.value as ExperienceSettings["feedback_timing"] })}
                    className={inputClass}
                  >
                    {feedbackOptions.map((option) => (
                      <option key={option.key} value={option.key}>
                        {option.label}
                      </option>
                    ))}
                  </select>
                </Field>
              </div>
            </Panel>

            <Panel title="النقاط وشروط النجاح">
              <div className="grid gap-3 p-4 sm:grid-cols-2">
                <Field label="نقاط الإجابة الصحيحة">
                  <input
                    type="number"
                    min={0}
                    value={form.points_correct}
                    onChange={(e) => patch({ points_correct: Number(e.target.value) || 0 })}
                    className={inputClass}
                  />
                </Field>
                <Field label="خصم كل محاولة إضافية">
                  <input
                    type="number"
                    min={0}
                    value={form.points_attempt_penalty}
                    onChange={(e) => patch({ points_attempt_penalty: Number(e.target.value) || 0 })}
                    className={inputClass}
                  />
                </Field>
                <Field label="نسبة النجاح %" hint={`الحد الأقصى للنقاط: ${totalQuestions * form.points_correct * 2} تقريبًا`}>
                  <input
                    type="number"
                    min={0}
                    max={100}
                    value={form.pass_percent}
                    onChange={(e) => patch({ pass_percent: Number(e.target.value) || 0 })}
                    className={inputClass}
                  />
                </Field>
                <div className="space-y-2 self-end">
                  <Toggle
                    label="إظهار التلميحات"
                    checked={form.show_hints}
                    onChange={(v) => patch({ show_hints: v })}
                  />
                </div>
                <div className="space-y-2 sm:col-span-2">
                  <Toggle
                    label="لا ينتقل التلميذ قبل الإجابة الصحيحة"
                    checked={form.gate.require_correct_to_advance}
                    onChange={(v) => patch({ gate: { ...form.gate, require_correct_to_advance: v } })}
                  />
                  <Toggle
                    label="يجب محاولة الإجابة قبل الانتقال للسؤال التالي"
                    checked={form.gate.require_attempt_before_next}
                    onChange={(v) => patch({ gate: { ...form.gate, require_attempt_before_next: v } })}
                  />
                </div>
              </div>
            </Panel>
          </div>

          <Panel title="الرسائل التشجيعية" desc="سطر لكل رسالة. تُعرض في شاشة النتيجة.">
            <div className="p-4">
              <textarea
                rows={4}
                value={form.encouragement.join("\n")}
                onChange={(e) => patch({ encouragement: e.target.value.split("\n").map((s) => s.trim()).filter(Boolean) })}
                className={inputClass}
              />
              <div className="mt-3 grid gap-3 sm:grid-cols-2">
                <Field label="ملاحظات إدارية" hint="تظهر لك فقط رفقة الإعداد">
                  <input value={notes} onChange={(e) => setNotes(e.target.value)} className={inputClass} />
                </Field>
                <div className="self-end space-y-2">
                  <Toggle label="الإعداد مفعّل" checked={active} onChange={setActive} />
                </div>
              </div>
            </div>
          </Panel>

          <div className="flex flex-wrap items-center gap-2">
            <Btn onClick={save} icon="check" disabled={busy}>
              {busy ? "جارٍ الحفظ…" : "حفظ الإعدادات"}
            </Btn>
            <Btn variant="ghost" onClick={resetDefaults} disabled={busy}>
              استعادة القيم الموصى بها
            </Btn>
            <span className="text-[12px] text-outline">
              يُحفظ كل تغيير في قاعدة البيانات مباشرة، ويسري على منصة التلميذ عند فتح الدرس.
            </span>
          </div>
        </>
      )}
    </div>
  );
}
