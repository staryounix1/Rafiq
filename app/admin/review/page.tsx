"use client";

import { useCallback, useEffect, useState } from "react";
import { supabase } from "@/lib/supabase";
import { Btn, EmptyState, Notice, PageHead, Panel, Spinner, StatusPill } from "@/components/admin/ui";
import type { LessonStatus } from "@/lib/content/types";

type Lesson = {
  id: string;
  title: string;
  slug: string;
  status: LessonStatus;
  published_version: number | null;
  unit: { title: string; subject: { name: string; level: { name: string } | null } | null } | null;
};

const tabs = [
  { key: "in_review", label: "بانتظار المراجعة", statuses: ["in_review"] },
  { key: "approved", label: "معتمدة", statuses: ["approved"] },
  { key: "draft", label: "مسودات", statuses: ["draft", "ai_draft"] },
  { key: "published", label: "منشورة", statuses: ["published"] },
];

export default function ReviewPage() {
  const [tab, setTab] = useState("in_review");
  const [rows, setRows] = useState<Lesson[]>([]);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [flash, setFlash] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    const statuses = tabs.find((t) => t.key === tab)?.statuses ?? [];
    const { data, error: err } = await supabase
      .from("lessons")
      .select("id,title,slug,status,published_version,unit:units(title,subject:subjects(name,level:levels(name)))")
      .in("status", statuses)
      .order("updated_at", { ascending: false })
      .limit(100);
    if (err) setError(err.message);
    else {
      setError(null);
      setRows((data ?? []) as unknown as Lesson[]);
    }
    setLoading(false);
  }, [tab]);

  useEffect(() => {
    void load();
  }, [load]);

  const act = async (lesson: Lesson, rpc: string, done: string) => {
    setBusy(lesson.id);
    setError(null);
    const { error: err } = await supabase.rpc(rpc, { p_lesson_id: lesson.id });
    setBusy(null);
    if (err) setError(err.message);
    else {
      setFlash(done);
      await load();
    }
  };

  return (
    <div className="space-y-4">
      <PageHead
        title="مراجعة المحتوى واعتماده"
        sub="لا يُنشر درس قبل اعتماده: استخراج ← تطوير ← مراجعة ← اعتماد ← نشر."
      />

      <div className="flex flex-wrap gap-2">
        {tabs.map((t) => (
          <button
            key={t.key}
            type="button"
            onClick={() => {
              setTab(t.key);
              setFlash(null);
            }}
            className={`min-h-[40px] rounded-md px-3 text-[13px] font-bold ${
              tab === t.key ? "bg-brand text-white" : "border border-surface-high text-ink"
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {flash ? <Notice tone="success">{flash}</Notice> : null}
      {error ? <Notice tone="error">{error}</Notice> : null}

      <Panel>
        {loading ? (
          <Spinner />
        ) : rows.length === 0 ? (
          <EmptyState icon="inbox" title="لا يوجد محتوى في هذه المرحلة" desc="غيّر التبويب أو ابدأ من صفحة الدروس." />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-right text-[13px]">
              <thead className="text-[11px] text-outline">
                <tr>
                  <th className="p-2 font-bold">الدرس</th>
                  <th className="p-2 font-bold">المستوى / المادة</th>
                  <th className="p-2 font-bold">الحالة</th>
                  <th className="p-2 font-bold">الإصدار</th>
                  <th className="p-2 font-bold">إجراء</th>
                </tr>
              </thead>
              <tbody>
                {rows.map((r) => (
                  <tr key={r.id} className="border-t border-surface-high">
                    <td className="p-2 font-bold text-ink">{r.title}</td>
                    <td className="p-2 text-outline">
                      {r.unit?.subject?.level?.name ?? "—"} / {r.unit?.subject?.name ?? "—"}
                    </td>
                    <td className="p-2"><StatusPill status={r.status} /></td>
                    <td className="p-2 tabular-nums">{r.published_version ?? 0}</td>
                    <td className="p-2">
                      <div className="flex flex-wrap gap-2">
                        {["draft", "ai_draft"].includes(r.status) ? (
                          <Btn onClick={() => void act(r, "submit_lesson_for_review", "أُرسل الدرس للمراجعة")} disabled={busy === r.id}>
                            إرسال للمراجعة
                          </Btn>
                        ) : null}
                        {r.status === "in_review" ? (
                          <>
                            <Btn onClick={() => void act(r, "approve_lesson", "اعتُمد الدرس")} disabled={busy === r.id}>
                              اعتماد
                            </Btn>
                            <Btn variant="ghost" onClick={() => void act(r, "reject_lesson", "أُعيد الدرس إلى المسودة")} disabled={busy === r.id}>
                              إرجاع
                            </Btn>
                          </>
                        ) : null}
                        {r.status === "approved" ? (
                          <Btn onClick={() => void act(r, "publish_lesson", "نُشر الدرس")} disabled={busy === r.id}>
                            نشر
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
