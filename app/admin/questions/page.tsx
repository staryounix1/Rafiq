"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { supabase } from "@/lib/supabase";
import { Btn, EmptyState, Notice, PageHead, Panel, Spinner, inputClass } from "@/components/admin/ui";

type Question = {
  id: string;
  prompt: string;
  type: string;
  difficulty: string | null;
  status: string;
  skill_id: string | null;
  lesson: { title: string; unit: { title: string; subject: { name: string } | null } | null } | null;
  skill: { name: string } | null;
};

const statusLabel: Record<string, string> = { draft: "مسودة", approved: "معتمد", retired: "مسحوب" };
const difficultyLabel: Record<string, string> = {
  easy: "سهل",
  medium: "متوسط",
  hard: "صعب",
};

export default function QuestionsPage() {
  const [rows, setRows] = useState<Question[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [status, setStatus] = useState("");
  const [difficulty, setDifficulty] = useState("");
  const [query, setQuery] = useState("");

  const load = useCallback(async () => {
    setLoading(true);
    const { data, error: err } = await supabase
      .from("questions")
      .select("id,prompt,type,difficulty,status,skill_id,lesson:lessons(title,unit:units(title,subject:subjects(name))),skill:skills(name)")
      .order("created_at", { ascending: false })
      .limit(300);
    if (err) setError(err.message);
    else {
      setError(null);
      setRows((data ?? []) as unknown as Question[]);
    }
    setLoading(false);
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const filtered = useMemo(
    () =>
      rows.filter(
        (r) =>
          (!status || r.status === status) &&
          (!difficulty || r.difficulty === difficulty) &&
          (!query || r.prompt.includes(query) || (r.lesson?.title ?? "").includes(query)),
      ),
    [rows, status, difficulty, query],
  );

  const setQuestionStatus = async (row: Question, next: string) => {
    const { error: err } = await supabase
      .from("questions")
      .update({ status: next, reviewed_at: new Date().toISOString() })
      .eq("id", row.id);
    if (err) setError(err.message);
    else await load();
  };

  const counts = useMemo(() => {
    const by = (s: string) => rows.filter((r) => r.status === s).length;
    return { approved: by("approved"), draft: by("draft"), retired: by("retired") };
  }, [rows]);

  return (
    <div className="space-y-4">
      <PageHead
        title="بنك الأسئلة"
        sub="كل سؤال مرتبط بدرس (ومنه المستوى والمادة والوحدة) وبمهارة ودرجة صعوبة، ولا يدخل الاختبارات قبل اعتماده."
      />

      <div className="grid gap-3 sm:grid-cols-3">
        {[
          { label: "معتمدة", value: counts.approved },
          { label: "مسودات", value: counts.draft },
          { label: "مسحوبة", value: counts.retired },
        ].map((c) => (
          <div key={c.label} className="rounded-lg border border-surface-high bg-white p-3">
            <div className="text-[11px] text-outline">{c.label}</div>
            <div className="text-xl font-black tabular-nums text-ink">{c.value}</div>
          </div>
        ))}
      </div>

      <Panel>
        <div className="mb-3 grid gap-2 sm:grid-cols-3">
          <input className={inputClass} placeholder="ابحث في نص السؤال أو الدرس" value={query} onChange={(e) => setQuery(e.target.value)} />
          <select className={inputClass} value={status} onChange={(e) => setStatus(e.target.value)}>
            <option value="">كل الحالات</option>
            <option value="approved">معتمد</option>
            <option value="draft">مسودة</option>
            <option value="retired">مسحوب</option>
          </select>
          <select className={inputClass} value={difficulty} onChange={(e) => setDifficulty(e.target.value)}>
            <option value="">كل المستويات</option>
            <option value="easy">سهل</option>
            <option value="medium">متوسط</option>
            <option value="hard">صعب</option>
          </select>
        </div>

        {error ? <Notice tone="error">{error}</Notice> : null}

        {loading ? (
          <Spinner />
        ) : filtered.length === 0 ? (
          <EmptyState title="لا أسئلة" desc="أضف الأسئلة من محرر الدرس ثم اعتمدها هنا." />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[720px] text-right text-[13px]">
              <thead className="text-[11px] text-outline">
                <tr>
                  <th className="p-2 font-bold">السؤال</th>
                  <th className="p-2 font-bold">الدرس</th>
                  <th className="p-2 font-bold">المهارة</th>
                  <th className="p-2 font-bold">الصعوبة</th>
                  <th className="p-2 font-bold">الحالة</th>
                  <th className="p-2 font-bold">إجراء</th>
                </tr>
              </thead>
              <tbody>
                {filtered.map((r) => (
                  <tr key={r.id} className="border-t border-surface-high">
                    <td className="p-2 font-bold text-ink">{r.prompt}</td>
                    <td className="p-2 text-outline">
                      {r.lesson?.unit?.subject?.name ?? "—"} / {r.lesson?.title ?? "—"}
                    </td>
                    <td className="p-2">{r.skill?.name ?? "—"}</td>
                    <td className="p-2">{difficultyLabel[r.difficulty ?? ""] ?? r.difficulty ?? "—"}</td>
                    <td className="p-2">{statusLabel[r.status] ?? r.status}</td>
                    <td className="p-2">
                      <div className="flex flex-wrap gap-2">
                        {r.status !== "approved" ? (
                          <Btn variant="secondary" onClick={() => void setQuestionStatus(r, "approved")}>
                            اعتماد
                          </Btn>
                        ) : null}
                        {r.status !== "retired" ? (
                          <Btn variant="ghost" onClick={() => void setQuestionStatus(r, "retired")}>
                            سحب
                          </Btn>
                        ) : null}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Panel>
    </div>
  );
}
