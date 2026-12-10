"use client";

import { useCallback, useEffect, useState } from "react";
import { supabase } from "@/lib/supabase";
import { Notice, PageHead, Panel, Spinner } from "@/components/admin/ui";

type Counts = Record<string, number>;

async function countOf(table: string, apply?: (q: any) => any): Promise<number> {
  let q: any = supabase.from(table).select("id", { count: "exact", head: true });
  if (apply) q = apply(q);
  const { count, error } = await q;
  if (error) throw new Error(`${table}: ${error.message}`);
  return count ?? 0;
}

export default function ContentStatsPage() {
  const [lessonCounts, setLessonCounts] = useState<Counts>({});
  const [questionCounts, setQuestionCounts] = useState<Counts>({});
  const [totals, setTotals] = useState<Counts>({});
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const statuses = ["draft", "ai_draft", "in_review", "approved", "published", "hidden", "archived"];
      const lessons: Counts = {};
      for (const s of statuses) {
        lessons[s] = await countOf("lessons", (q) => (q as any).eq("status", s));
      }
      const questions: Counts = {
        draft: await countOf("questions", (q) => (q as any).eq("status", "draft")),
        approved: await countOf("questions", (q) => (q as any).eq("status", "approved")),
        retired: await countOf("questions", (q) => (q as any).eq("status", "retired")),
      };
      const t: Counts = {
        cycles: await countOf("cycles"),
        levels: await countOf("levels"),
        subjects: await countOf("subjects"),
        units: await countOf("units"),
        skills: await countOf("skills"),
        imports: await countOf("book_imports"),
        sessions: await countOf("class_sessions"),
      };
      setLessonCounts(lessons);
      setQuestionCounts(questions);
      setTotals(t);
      setError(null);
    } catch (e) {
      setError(e instanceof Error ? e.message : "فشل تحميل الإحصاءات");
    }
    setLoading(false);
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const lessonLabels: Record<string, string> = {
    draft: "مسودات",
    ai_draft: "تطوير آلي",
    in_review: "بانتظار المراجعة",
    approved: "معتمدة",
    published: "منشورة",
    hidden: "مخفية",
    archived: "مؤرشفة",
  };

  return (
    <div className="space-y-4">
      <PageHead title="إحصاءات المحتوى والتعلم" sub="صورة مباشرة عن حجم المنهاج وحالة كل درس وسؤال قبل النشر." />

      {error ? <Notice tone="error">{error}</Notice> : null}

      {loading ? (
        <Spinner />
      ) : (
        <>
          <div className="grid gap-3 sm:grid-cols-4">
            {[
              { label: "الأسلاك", value: totals.cycles },
              { label: "المستويات", value: totals.levels },
              { label: "المواد", value: totals.subjects },
              { label: "الوحدات", value: totals.units },
            ].map((c) => (
              <div key={c.label} className="rounded-lg border border-surface-high bg-white p-3">
                <div className="text-[11px] text-outline">{c.label}</div>
                <div className="text-xl font-black tabular-nums text-ink">{c.value ?? 0}</div>
              </div>
            ))}
          </div>

          <Panel title="الدروس حسب مرحلة دورة العمل">
            <div className="grid gap-2 sm:grid-cols-4">
              {Object.entries(lessonCounts).map(([key, value]) => (
                <div key={key} className="rounded-md border border-surface-high p-3">
                  <div className="text-[11px] text-outline">{lessonLabels[key] ?? key}</div>
                  <div className="text-lg font-black tabular-nums text-ink">{value}</div>
                </div>
              ))}
            </div>
          </Panel>

          <div className="grid gap-3 sm:grid-cols-2">
            <Panel title="بنك الأسئلة">
              <ul className="space-y-2 px-4 py-3 text-[13px]">
                <li className="flex justify-between"><span>معتمدة</span><span className="font-bold tabular-nums">{questionCounts.approved ?? 0}</span></li>
                <li className="flex justify-between"><span>مسودات</span><span className="font-bold tabular-nums">{questionCounts.draft ?? 0}</span></li>
                <li className="flex justify-between"><span>مسحوبة</span><span className="font-bold tabular-nums">{questionCounts.retired ?? 0}</span></li>
              </ul>
            </Panel>
            <Panel title="الاستيراد والجدول">
              <ul className="space-y-2 px-4 py-3 text-[13px]">
                <li className="flex justify-between"><span>كتب مسجّلة</span><span className="font-bold tabular-nums">{totals.imports ?? 0}</span></li>
                <li className="flex justify-between"><span>حصص مبرمجة</span><span className="font-bold tabular-nums">{totals.sessions ?? 0}</span></li>
                <li className="flex justify-between"><span>مهارات</span><span className="font-bold tabular-nums">{totals.skills ?? 0}</span></li>
              </ul>
            </Panel>
          </div>
        </>
      )}
    </div>
  );
}
