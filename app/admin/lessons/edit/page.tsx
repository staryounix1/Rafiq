"use client";

import { Suspense, useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { Icon } from "@/components/icon";
import { LessonRenderer } from "@/components/lesson-renderer";
import { Btn, Confirm, EmptyState, Field, Modal, Notice, Spinner, StatusPill, inputClass } from "@/components/admin/ui";
import { supabase } from "@/lib/supabase";
import { blockLabels, emptyBlock } from "@/lib/content/types";
import type { LessonBlock, LessonRecord, Question, QuestionType, UnitRecord } from "@/lib/content/types";

type Tab = "content" | "objectives" | "questions" | "preview" | "versions";

const tabs: { key: Tab; label: string; icon: string }[] = [
  { key: "content", label: "المحتوى", icon: "book-open" },
  { key: "objectives", label: "الأهداف والمهارات", icon: "target" },
  { key: "questions", label: "التمارين", icon: "list" },
  { key: "preview", label: "معاينة المتعلم", icon: "eye" },
  { key: "versions", label: "الإصدارات", icon: "history" },
];

const blockTypes: LessonBlock["type"][] = ["heading", "text", "definition", "rule", "example", "formula", "image", "table", "list"];

export default function LessonEditorPage() {
  return (
    <Suspense fallback={<div className="py-20"><Spinner /></div>}>
      <Editor />
    </Suspense>
  );
}

function Editor() {
  const params = useSearchParams();
  const id = params.get("id") ?? "";

  const [lesson, setLesson] = useState<LessonRecord | null>(null);
  const [units, setUnits] = useState<UnitRecord[]>([]);
  const [questions, setQuestions] = useState<Question[]>([]);
  const [versions, setVersions] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [tab, setTab] = useState<Tab>("content");
  const [dirty, setDirty] = useState(false);
  const [saving, setSaving] = useState(false);
  const [savedAt, setSavedAt] = useState<Date | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [addOpen, setAddOpen] = useState(false);
  const [publishing, setPublishing] = useState(false);
  const [publishOpen, setPublishOpen] = useState(false);
  const [publishNote, setPublishNote] = useState("");
  const [questionModal, setQuestionModal] = useState<{ open: boolean; editing: Question | null }>({ open: false, editing: null });
  const [restoring, setRestoring] = useState<number | null>(null);

  const dirtyRef = useRef(false);
  dirtyRef.current = dirty;
  const lessonRef = useRef<LessonRecord | null>(null);
  lessonRef.current = lesson;

  const load = useCallback(async () => {
    if (!id) {
      setLoading(false);
      setError("لم يُحدَّد الدرس. ارجع إلى قائمة الدروس واختر درسًا.");
      return;
    }
    setLoading(true);
    const [l, u, q, v] = await Promise.all([
      supabase.from("lessons").select("*").eq("id", id).maybeSingle(),
      supabase.from("units").select("*").order("sort"),
      supabase.from("questions").select("*").eq("lesson_id", id).order("sort"),
      supabase.from("lesson_versions").select("id,version,title,note,created_at").eq("lesson_id", id).order("version", { ascending: false }),
    ]);
    if (l.error || !l.data) {
      setError(l.error?.message ?? "الدرس غير موجود.");
      setLoading(false);
      return;
    }
    setLesson(l.data as LessonRecord);
    setUnits((u.data ?? []) as UnitRecord[]);
    setQuestions((q.data ?? []) as Question[]);
    setVersions(v.data ?? []);
    setLoading(false);
    setDirty(false);
  }, [id]);

  useEffect(() => {
    void load();
  }, [load]);

  useEffect(() => {
    if (!dirty) return;
    const onBeforeUnload = (e: BeforeUnloadEvent) => {
      e.preventDefault();
      e.returnValue = "";
    };
    window.addEventListener("beforeunload", onBeforeUnload);
    return () => window.removeEventListener("beforeunload", onBeforeUnload);
  }, [dirty]);

  const save = useCallback(
    async (silent = false) => {
      const current = lessonRef.current;
      if (!current) return true;
      setSaving(true);
      setError(null);
      const { error: updateError } = await supabase
        .from("lessons")
        .update({
          title: current.title.trim() || "بلا عنوان",
          summary: current.summary,
          duration: current.duration,
          unit_id: current.unit_id,
          content: current.content,
          objectives: current.objectives,
          skills: current.skills,
        })
        .eq("id", current.id);
      setSaving(false);
      if (updateError) {
        setError("تعذّر الحفظ: " + updateError.message);
        return false;
      }
      setDirty(false);
      setSavedAt(new Date());
      if (!silent) setNotice("تم حفظ المسودة.");
      return true;
    },
    [],
  );

  // Autosave draft every 20 seconds while there are unsaved edits.
  useEffect(() => {
    const timer = setInterval(() => {
      if (dirtyRef.current) void save(true);
    }, 20000);
    return () => clearInterval(timer);
  }, [save]);

  useEffect(() => {
    if (!notice) return;
    const t = setTimeout(() => setNotice(null), 2600);
    return () => clearTimeout(t);
  }, [notice]);

  function patch(p: Partial<LessonRecord>) {
    setLesson((prev) => (prev ? { ...prev, ...p } : prev));
    setDirty(true);
  }

  function patchBlock(index: number, next: LessonBlock) {
    setLesson((prev) => {
      if (!prev) return prev;
      const content = [...prev.content];
      content[index] = next;
      return { ...prev, content };
    });
    setDirty(true);
  }

  function moveBlock(index: number, direction: -1 | 1) {
    setLesson((prev) => {
      if (!prev) return prev;
      const to = index + direction;
      if (to < 0 || to >= prev.content.length) return prev;
      const content = [...prev.content];
      [content[index], content[to]] = [content[to], content[index]];
      return { ...prev, content };
    });
    setDirty(true);
  }

  function removeBlock(index: number) {
    setLesson((prev) => (prev ? { ...prev, content: prev.content.filter((_, i) => i !== index) } : prev));
    setDirty(true);
  }

  function addBlock(type: LessonBlock["type"]) {
    setLesson((prev) => (prev ? { ...prev, content: [...prev.content, emptyBlock(type)] } : prev));
    setDirty(true);
    setAddOpen(false);
  }

  async function publish() {
    if (!lesson) return;
    setPublishing(true);
    setError(null);
    const ok = await save(true);
    if (!ok) {
      setPublishing(false);
      return;
    }
    if (!lesson.content.length) {
      setError("أضف محتوى للدرس قبل النشر.");
      setPublishing(false);
      return;
    }
    const { error: rpcError } = await supabase.rpc("publish_lesson", { p_lesson_id: lesson.id, p_note: publishNote.trim() || null });
    setPublishing(false);
    if (rpcError) {
      setError("تعذّر النشر: " + rpcError.message);
      return;
    }
    setPublishOpen(false);
    setPublishNote("");
    setNotice("تم النشر. النسخة الجديدة ظاهرة الآن للمتعلمين.");
    await load();
  }

  async function hide() {
    if (!lesson) return;
    const { error: updateError } = await supabase.from("lessons").update({ status: "hidden" }).eq("id", lesson.id);
    if (updateError) {
      setError(updateError.message);
      return;
    }
    setNotice("تم إخفاء الدرس عن المتعلمين.");
    await load();
  }

  async function restore(version: number) {
    if (!lesson) return;
    setPublishing(true);
    const { error: rpcError } = await supabase.rpc("restore_lesson_version", { p_lesson_id: lesson.id, p_version: version });
    setPublishing(false);
    setRestoring(null);
    if (rpcError) {
      setError(rpcError.message);
      return;
    }
    setNotice(`تم استرجاع الإصدار ${version} ونشره كإصدار جديد.`);
    await load();
  }

  async function saveQuestion(q: Partial<Question> & { id?: string }) {
    if (!lesson) return;
    const payload = {
      lesson_id: lesson.id,
      type: q.type ?? "mcq",
      prompt: (q.prompt ?? "").trim(),
      options: q.options ?? [],
      answer: q.answer ?? null,
      explanation: q.explanation ?? null,
      hint: q.hint ?? null,
      points: Number(q.points ?? 1),
      difficulty: q.difficulty ?? "medium",
      sort: q.sort ?? questions.length + 1,
    };
    if (!payload.prompt) return;
    const { error: qError } = q.id
      ? await supabase.from("questions").update(payload).eq("id", q.id)
      : await supabase.from("questions").insert(payload);
    if (qError) {
      setError(qError.message);
      return;
    }
    setQuestionModal({ open: false, editing: null });
    setNotice("تم حفظ السؤال.");
    const { data } = await supabase.from("questions").select("*").eq("lesson_id", lesson.id).order("sort");
    setQuestions((data ?? []) as Question[]);
  }

  async function deleteQuestion(qid: string) {
    const { error: qError } = await supabase.from("questions").delete().eq("id", qid);
    if (qError) {
      setError(qError.message);
      return;
    }
    setQuestions((prev) => prev.filter((q) => q.id !== qid));
  }

  const unit = useMemo(() => units.find((u) => u.id === lesson?.unit_id), [units, lesson?.unit_id]);

  if (loading) return <div className="py-20"><Spinner label="جارٍ فتح الدرس…" /></div>;

  if (!lesson) {
    return (
      <div className="space-y-4">
        <Notice tone="error">{error ?? "الدرس غير موجود."}</Notice>
        <Link href="/admin/lessons" className="text-[13px] font-bold text-brand underline">
          العودة إلى الدروس
        </Link>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between gap-2">
        <Link href="/admin/lessons" className="inline-flex items-center gap-1 text-[12px] font-bold text-outline hover:text-brand">
          <Icon name="arrow-right" className="h-4 w-4" />
          الدروس
        </Link>
        <span className="text-[11px] text-outline">
          {saving ? "جارٍ الحفظ…" : savedAt ? `حُفظ ${savedAt.toLocaleTimeString("ar-MA", { hour: "2-digit", minute: "2-digit" })}` : dirty ? "تعديلات غير محفوظة" : "محفوظ"}
        </span>
      </div>

      <header className="rounded-xl border border-surface-high bg-white p-4">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="min-w-0 flex-1">
            <input
              value={lesson.title}
              onChange={(e) => patch({ title: e.target.value })}
              aria-label="عنوان الدرس"
              className="w-full border-0 bg-transparent p-0 font-display text-[23px] font-bold leading-tight text-ink focus:outline-none"
            />
            <p className="mt-1 flex flex-wrap items-center gap-2 text-[11px] text-outline">
              <StatusPill status={lesson.status} />
              <span>الإصدار المنشور: v{lesson.published_version}</span>
              {unit ? <span>· {unit.title}</span> : null}
              {dirty ? <span className="font-bold text-amber-deep">· تعديلات غير منشورة</span> : null}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <Btn variant="ghost" icon="save" onClick={() => void save()} disabled={saving}>
              حفظ
            </Btn>
            <Link
              href={`/student/lessons/view?id=${lesson.id}`}
              target="_blank"
              className="inline-flex min-h-[40px] items-center gap-1.5 rounded-md border border-surface-high px-3.5 text-[13px] font-bold text-muted hover:border-brand-tint hover:text-brand"
            >
              <Icon name="eye" className="h-4 w-4" />
              معاينة
            </Link>
            {lesson.status === "published" ? (
              <Btn variant="secondary" icon="eye-off" onClick={() => void hide()}>
                إخفاء
              </Btn>
            ) : null}
            <Btn variant="coral" icon="arrow-up-right" onClick={() => setPublishOpen(true)}>
              نشر
            </Btn>
          </div>
        </div>

        <div className="mt-4 grid gap-3 sm:grid-cols-3">
          <Field label="الوحدة" className="sm:col-span-1">
            <select value={lesson.unit_id} onChange={(e) => patch({ unit_id: e.target.value })} className={inputClass}>
              {units.map((u) => (
                <option key={u.id} value={u.id}>
                  {u.title}
                </option>
              ))}
            </select>
          </Field>
          <Field label="المدة (دقيقة)">
            <input
              type="number"
              min={1}
              value={lesson.duration}
              onChange={(e) => patch({ duration: Number(e.target.value) })}
              className={inputClass}
              dir="ltr"
            />
          </Field>
          <Field label="ملخص الدرس">
            <input value={lesson.summary ?? ""} onChange={(e) => patch({ summary: e.target.value })} className={inputClass} />
          </Field>
        </div>
      </header>

      {notice ? <Notice tone="success">{notice}</Notice> : null}
      {error ? <Notice tone="error">{error}</Notice> : null}

      <nav className="flex gap-1 overflow-x-auto rounded-lg border border-surface-high bg-white p-1" aria-label="أقسام المحرر">
        {tabs.map((t) => (
          <button
            key={t.key}
            type="button"
            onClick={() => setTab(t.key)}
            aria-current={tab === t.key ? "page" : undefined}
            className={`inline-flex shrink-0 items-center gap-1.5 rounded-md px-3 py-2 text-[12px] font-bold transition ${
              tab === t.key ? "bg-brand text-white" : "text-muted hover:bg-surface-low"
            }`}
          >
            <Icon name={t.icon} className="h-4 w-4" />
            {t.label}
            {t.key === "questions" && questions.length ? <span className="tabular-nums opacity-70">({questions.length})</span> : null}
          </button>
        ))}
      </nav>

      {tab === "content" ? (
        <section className="space-y-2">
          {lesson.content.length === 0 ? (
            <div className="rounded-xl border border-dashed border-line bg-white">
              <EmptyState icon="book-open" title="الدرس فارغ" desc="أضف أول مقطع: عنوان، شرح، تعريف، قاعدة، مثال أو صيغة." action={<Btn icon="plus" onClick={() => setAddOpen(true)}>إضافة مقطع</Btn>} />
            </div>
          ) : null}

          {lesson.content.map((block, index) => (
            <article key={index} className="rounded-lg border border-surface-high bg-white">
              <div className="flex items-center justify-between gap-2 border-b border-surface-high/70 px-3 py-1.5">
                <span className="text-[11px] font-bold text-brand">{blockLabels[block.type]}</span>
                <div className="flex items-center gap-0.5">
                  <button type="button" onClick={() => moveBlock(index, -1)} disabled={index === 0} aria-label="تحريك لأعلى" className="rounded p-1 text-outline hover:bg-surface-low disabled:opacity-30">
                    <Icon name="arrow-up" className="h-3.5 w-3.5" />
                  </button>
                  <button type="button" onClick={() => moveBlock(index, 1)} disabled={index === lesson.content.length - 1} aria-label="تحريك لأسفل" className="rounded p-1 text-outline hover:bg-surface-low disabled:opacity-30">
                    <Icon name="arrow-down" className="h-3.5 w-3.5" />
                  </button>
                  <button type="button" onClick={() => removeBlock(index)} aria-label="حذف المقطع" className="rounded p-1 text-outline hover:bg-danger-soft hover:text-danger-ink">
                    <Icon name="trash" className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>

              <div className="space-y-2 p-3">
                {block.type === "definition" ? (
                  <>
                    <input
                      value={block.term}
                      onChange={(e) => patchBlock(index, { ...block, term: e.target.value })}
                      placeholder="المصطلح"
                      className={inputClass}
                    />
                    <textarea rows={2} value={block.text} onChange={(e) => patchBlock(index, { ...block, text: e.target.value })} placeholder="التعريف" className={inputClass} />
                  </>
                ) : block.type === "image" ? (
                  <>
                    <input value={block.url} onChange={(e) => patchBlock(index, { ...block, url: e.target.value })} placeholder="رابط الصورة https://…" dir="ltr" className={inputClass} />
                    <input value={block.caption ?? ""} onChange={(e) => patchBlock(index, { ...block, caption: e.target.value })} placeholder="وصف الصورة (اختياري)" className={inputClass} />
                  </>
                ) : block.type === "list" ? (
                  <textarea
                    rows={3}
                    value={block.items.join("\n")}
                    onChange={(e) => patchBlock(index, { ...block, items: e.target.value.split("\n") })}
                    placeholder="عنصر في كل سطر"
                    className={inputClass}
                  />
                ) : block.type === "table" ? (
                  <>
                    <input
                      value={block.headers.join(" | ")}
                      onChange={(e) => patchBlock(index, { ...block, headers: e.target.value.split("|").map((s) => s.trim()) })}
                      placeholder="العمود 1 | العمود 2"
                      className={inputClass}
                    />
                    <textarea
                      rows={3}
                      value={block.rows.map((r) => r.join(" | ")).join("\n")}
                      onChange={(e) =>
                        patchBlock(index, {
                          ...block,
                          rows: e.target.value.split("\n").map((line) => line.split("|").map((c) => c.trim())),
                        })
                      }
                      placeholder="صف في كل سطر، والخلايا مفصولة بـ |"
                      className={inputClass}
                    />
                  </>
                ) : (
                  <textarea
                    rows={block.type === "heading" ? 1 : 3}
                    value={block.text}
                    onChange={(e) => patchBlock(index, { ...block, text: e.target.value } as LessonBlock)}
                    placeholder={block.type === "heading" ? "عنوان المقطع" : block.type === "formula" ? "مثال: المساحة = القاعدة × الارتفاع ÷ 2" : "اكتب الشرح هنا…"}
                    className={inputClass}
                  />
                )}
              </div>
            </article>
          ))}

          {lesson.content.length ? (
            <Btn variant="secondary" icon="plus" onClick={() => setAddOpen(true)}>
              إضافة مقطع
            </Btn>
          ) : null}
        </section>
      ) : null}

      {tab === "objectives" ? (
        <section className="grid gap-3 md:grid-cols-2">
          <ListEditor
            title="أهداف الدرس"
            desc="ما سيتقنه المتعلم بنهاية الدرس."
            items={lesson.objectives}
            onChange={(items) => patch({ objectives: items })}
            placeholder="مثال: يقارن بين كسرين"
          />
          <ListEditor
            title="المهارات المكتسبة"
            desc="مهارات تظهر في ملف المتعلم."
            items={lesson.skills}
            onChange={(items) => patch({ skills: items })}
            placeholder="مثال: التحليل البصري"
          />
        </section>
      ) : null}

      {tab === "questions" ? (
        <section className="space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="text-[13px] text-muted">أسئلة الدرس: اختيار من متعدد، قصير، مطوّل، أو مسألة.</p>
            <Btn icon="plus" onClick={() => setQuestionModal({ open: true, editing: null })}>
              سؤال جديد
            </Btn>
          </div>

          {questions.length === 0 ? (
            <div className="rounded-xl border border-surface-high bg-white">
              <EmptyState icon="list" title="لا أسئلة بعد" desc="أضف تمرينًا ليظهر مع الدرس في منصة المتعلم." />
            </div>
          ) : (
            questions.map((q) => (
              <article key={q.id} className="rounded-lg border border-surface-high bg-white p-3">
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <p className="text-[13px] font-bold text-ink">{q.prompt}</p>
                    <p className="mt-1 text-[11px] text-outline">
                      {q.type === "mcq" ? "اختيار من متعدد" : q.type === "short" ? "سؤال قصير" : q.type === "long" ? "سؤال مطوّل" : "مسألة"} · {q.points} نقطة ·{" "}
                      {q.difficulty === "easy" ? "سهل" : q.difficulty === "hard" ? "صعب" : "متوسط"}
                    </p>
                    {q.type === "mcq" && Array.isArray(q.options) && q.options.length ? (
                      <ul className="mt-2 flex flex-wrap gap-1.5">
                        {q.options.map((o, oi) => (
                          <li key={oi} className={`rounded border px-2 py-0.5 text-[11px] ${String(q.answer) === String(oi) ? "border-success-soft bg-success-soft text-success-ink" : "border-surface-high text-muted"}`}>
                            {o}
                          </li>
                        ))}
                      </ul>
                    ) : null}
                  </div>
                  <div className="flex shrink-0 gap-1">
                    <button type="button" onClick={() => setQuestionModal({ open: true, editing: q })} aria-label="تعديل السؤال" className="rounded p-1.5 text-outline hover:bg-brand-soft hover:text-brand">
                      <Icon name="pencil" className="h-4 w-4" />
                    </button>
                    <button type="button" onClick={() => void deleteQuestion(q.id)} aria-label="حذف السؤال" className="rounded p-1.5 text-outline hover:bg-danger-soft hover:text-danger-ink">
                      <Icon name="trash" className="h-4 w-4" />
                    </button>
                  </div>
                </div>
              </article>
            ))
          )}
        </section>
      ) : null}

      {tab === "preview" ? (
        <section className="rounded-xl border border-surface-high bg-white p-5">
          <p className="mb-4 rounded-md bg-surface-low px-3 py-2 text-[11px] text-outline">
            هذه معاينة للمحتوى الحالي قبل النشر. تغييراتك لا تظهر للمتعلمين حتى تنشر.
          </p>
          <h3 className="font-display text-[20px] font-bold text-ink">{lesson.title}</h3>
          {lesson.summary ? <p className="mb-4 mt-1 text-[13px] text-outline">{lesson.summary}</p> : null}
          <LessonRenderer blocks={lesson.content} />
        </section>
      ) : null}

      {tab === "versions" ? (
        <section className="space-y-2">
          {versions.length === 0 ? (
            <div className="rounded-xl border border-surface-high bg-white">
              <EmptyState icon="history" title="لا إصدارات منشورة" desc="كل مرة تنشر فيها الدرس يُحفظ إصدار كامل يمكن استرجاعه." />
            </div>
          ) : (
            versions.map((v) => (
              <article key={v.id} className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-surface-high bg-white px-3 py-2.5">
                <div>
                  <p className="text-[13px] font-bold text-ink">
                    الإصدار {v.version} {v.version === lesson.published_version ? <span className="mr-1 rounded-full bg-success-soft px-2 py-0.5 text-[10px] text-success-ink">المنشور الآن</span> : null}
                  </p>
                  <p className="text-[11px] text-outline">
                    {new Date(v.created_at).toLocaleString("ar-MA")} {v.note ? `· ${v.note}` : ""}
                  </p>
                </div>
                <Btn variant="ghost" icon="history" onClick={() => setRestoring(v.version)} disabled={v.version === lesson.published_version}>
                  استرجاع
                </Btn>
              </article>
            ))
          )}
        </section>
      ) : null}

      <Modal open={addOpen} title="إضافة مقطع" onClose={() => setAddOpen(false)}>
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
          {blockTypes.map((type) => (
            <button
              key={type}
              type="button"
              onClick={() => addBlock(type)}
              className="rounded-md border border-surface-high px-3 py-3 text-[13px] font-bold text-muted transition hover:border-brand hover:bg-brand-soft hover:text-brand"
            >
              {blockLabels[type]}
            </button>
          ))}
        </div>
      </Modal>

      <Modal
        open={publishOpen}
        title="نشر الدرس"
        onClose={() => setPublishOpen(false)}
        footer={
          <>
            <Btn variant="ghost" onClick={() => setPublishOpen(false)} disabled={publishing}>
              إلغاء
            </Btn>
            <Btn variant="coral" onClick={() => void publish()} disabled={publishing} icon="arrow-up-right">
              {publishing ? "جارٍ النشر…" : "نشر الآن"}
            </Btn>
          </>
        }
      >
        <div className="space-y-3">
          <p className="text-[13px] leading-7 text-muted">
            سيُحفظ إصدار دائم من المحتوى الحالي، ويظهر فورًا في منصات المتعلمين. يمكنك استرجاع أي إصدار لاحقًا.
          </p>
          <Field label="ملاحظة الإصدار (اختياري)">
            <input value={publishNote} onChange={(e) => setPublishNote(e.target.value)} className={inputClass} placeholder="مثال: إضافة أمثلة محلولة" />
          </Field>
        </div>
      </Modal>

      <Confirm
        open={restoring !== null}
        title={`استرجاع الإصدار ${restoring ?? ""}`}
        body={<p>سيُستبدل محتوى الدرس بمحتوى هذا الإصدار، ويُنشر كإصدار جديد. الإصدارات الأخرى تبقى محفوظة.</p>}
        confirmLabel="استرجاع ونشر"
        busy={publishing}
        onCancel={() => setRestoring(null)}
        onConfirm={() => restoring !== null && void restore(restoring)}
      />

      {questionModal.open ? (
        <QuestionForm
          initial={questionModal.editing}
          onClose={() => setQuestionModal({ open: false, editing: null })}
          onSave={(q) => void saveQuestion(q)}
        />
      ) : null}
    </div>
  );
}

function ListEditor({
  title,
  desc,
  items,
  onChange,
  placeholder,
}: {
  title: string;
  desc: string;
  items: string[];
  onChange: (items: string[]) => void;
  placeholder: string;
}) {
  return (
    <div className="rounded-xl border border-surface-high bg-white p-4">
      <h3 className="text-[14px] font-bold text-ink">{title}</h3>
      <p className="text-[11px] text-outline">{desc}</p>
      <div className="mt-3 space-y-2">
        {items.map((item, i) => (
          <div key={i} className="flex items-center gap-1.5">
            <span className="font-mono text-[11px] text-outline">{i + 1}</span>
            <input
              value={item}
              onChange={(e) => onChange(items.map((v, vi) => (vi === i ? e.target.value : v)))}
              className={inputClass}
              placeholder={placeholder}
            />
            <button type="button" onClick={() => onChange(items.filter((_, vi) => vi !== i))} aria-label="حذف" className="rounded p-1.5 text-outline hover:bg-danger-soft hover:text-danger-ink">
              <Icon name="trash" className="h-4 w-4" />
            </button>
          </div>
        ))}
      </div>
      <Btn variant="ghost" icon="plus" className="mt-3" onClick={() => onChange([...items, ""])}>
        إضافة عنصر
      </Btn>
    </div>
  );
}

function QuestionForm({
  initial,
  onClose,
  onSave,
}: {
  initial: Question | null;
  onClose: () => void;
  onSave: (q: Partial<Question> & { id?: string }) => void;
}) {
  const [type, setType] = useState<QuestionType>(initial?.type ?? "mcq");
  const [prompt, setPrompt] = useState(initial?.prompt ?? "");
  const [options, setOptions] = useState<string[]>(initial && Array.isArray(initial.options) ? initial.options : ["", ""]);
  const [answer, setAnswer] = useState(initial?.answer != null ? String(initial.answer) : "");
  const [modelAnswer, setModelAnswer] = useState(initial?.answer != null && typeof initial.answer === "string" ? initial.answer : "");
  const [explanation, setExplanation] = useState(initial?.explanation ?? "");
  const [hint, setHint] = useState(initial?.hint ?? "");
  const [points, setPoints] = useState(initial?.points ?? 1);
  const [difficulty, setDifficulty] = useState(initial?.difficulty ?? "medium");
  const [invalid, setInvalid] = useState<string | null>(null);

  function submit() {
    if (!prompt.trim()) {
      setInvalid("نص السؤال مطلوب.");
      return;
    }
    if (type === "mcq") {
      const clean = options.map((o) => o.trim()).filter(Boolean);
      if (clean.length < 2) {
        setInvalid("أضف خيارين على الأقل.");
        return;
      }
      if (answer === "" || Number(answer) >= clean.length) {
        setInvalid("حدّد الإجابة الصحيحة.");
        return;
      }
      onSave({
        id: initial?.id,
        type,
        prompt,
        options: clean,
        answer: Number(answer),
        explanation,
        hint,
        points,
        difficulty,
        sort: initial?.sort,
      });
      return;
    }
    onSave({
      id: initial?.id,
      type,
      prompt,
      options: [],
      answer: modelAnswer,
      explanation,
      hint,
      points,
      difficulty,
      sort: initial?.sort,
    });
  }

  return (
    <Modal
      open
      wide
      title={initial ? "تعديل سؤال" : "سؤال جديد"}
      onClose={onClose}
      footer={
        <>
          <Btn variant="ghost" onClick={onClose}>
            إلغاء
          </Btn>
          <Btn icon="save" onClick={submit}>
            حفظ السؤال
          </Btn>
        </>
      }
    >
      <div className="grid gap-3 sm:grid-cols-2">
        <Field label="نوع السؤال">
          <select value={type} onChange={(e) => setType(e.target.value as QuestionType)} className={inputClass}>
            <option value="mcq">اختيار من متعدد</option>
            <option value="short">سؤال قصير</option>
            <option value="long">سؤال مطوّل</option>
            <option value="problem">مسألة</option>
          </select>
        </Field>
        <Field label="الصعوبة">
          <select value={difficulty} onChange={(e) => setDifficulty(e.target.value as Question["difficulty"])} className={inputClass}>
            <option value="easy">سهل</option>
            <option value="medium">متوسط</option>
            <option value="hard">صعب</option>
          </select>
        </Field>

        <Field label="نص السؤال" className="sm:col-span-2">
          <textarea rows={2} value={prompt} onChange={(e) => setPrompt(e.target.value)} className={inputClass} />
        </Field>

        {type === "mcq" ? (
          <div className="sm:col-span-2">
            <span className="mb-1.5 block text-[12px] font-bold text-muted">الخيارات (اختر الصحيح)</span>
            <div className="space-y-2">
              {options.map((opt, i) => (
                <div key={i} className="flex items-center gap-2">
                  <input type="radio" name="answer" checked={answer === String(i)} onChange={() => setAnswer(String(i))} aria-label={`الإجابة الصحيحة ${i + 1}`} />
                  <input
                    value={opt}
                    onChange={(e) => setOptions(options.map((o, oi) => (oi === i ? e.target.value : o)))}
                    className={inputClass}
                    placeholder={`الخيار ${i + 1}`}
                  />
                  <button type="button" onClick={() => setOptions(options.filter((_, oi) => oi !== i))} aria-label="حذف الخيار" className="rounded p-1.5 text-outline hover:bg-danger-soft hover:text-danger-ink">
                    <Icon name="trash" className="h-4 w-4" />
                  </button>
                </div>
              ))}
            </div>
            <Btn variant="ghost" icon="plus" className="mt-2" onClick={() => setOptions([...options, ""])}>
              خيار إضافي
            </Btn>
          </div>
        ) : (
          <Field label="الحل النموذجي" className="sm:col-span-2">
            <textarea rows={2} value={modelAnswer} onChange={(e) => setModelAnswer(e.target.value)} className={inputClass} />
          </Field>
        )}

        <Field label="تلميح">
          <input value={hint} onChange={(e) => setHint(e.target.value)} className={inputClass} />
        </Field>
        <Field label="النقاط">
          <input type="number" min={1} value={points} onChange={(e) => setPoints(Number(e.target.value))} className={inputClass} dir="ltr" />
        </Field>
        <Field label="شرح الإجابة" className="sm:col-span-2">
          <textarea rows={2} value={explanation} onChange={(e) => setExplanation(e.target.value)} className={inputClass} />
        </Field>
      </div>

      {invalid ? <div className="mt-3"><Notice tone="error">{invalid}</Notice></div> : null}
    </Modal>
  );
}
