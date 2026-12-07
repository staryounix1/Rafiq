"use client";

import { useCallback, useEffect, useState } from "react";
import { Donut, WeekBars } from "@/components/charts";
import { Btn, Field, Notice, PageHead, Panel, Spinner, inputClass } from "@/components/admin/ui";
import { supabase, supabaseConfigured } from "@/lib/supabase";

type Stats = {
  users: { parents: number; students: number; teachers: number; suspended: number };
  content: { years: number; levels: number; subjects: number; lessons: number; published: number; drafts: number };
  learning: { attempts: number; passed: number; avg_score: number; active_students: number };
  top_lessons: { title: string; attempts: number; pass_rate: number }[];
  top_subjects: { name: string; attempts: number }[];
  daily: { day: string; lessons: number; events: number }[];
  usage: { events: number; lesson_starts: number; lesson_completes: number };
  errors: { open: number; since: number };
  notifications: { sent: number; delivered: number };
};

const iso = (d: Date) => d.toISOString().slice(0, 10);

export default function AnalyticsPage() {
  const [stats, setStats] = useState<Stats | null>(null);
  const [levels, setLevels] = useState<{ id: string; name: string }[]>([]);
  const [subjects, setSubjects] = useState<{ id: string; name: string }[]>([]);
  const [filters, setFilters] = useState({ from: iso(new Date(Date.now() - 29 * 86400000)), to: iso(new Date()), level: "", subject: "" });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    if (!supabaseConfigured) {
      setLoading(false);
      return;
    }
    setLoading(true);
    setError(null);
    const { data, error: rpcError } = await supabase.rpc("admin_dashboard", {
      p_from: filters.from,
      p_to: filters.to,
      p_level: filters.level || null,
      p_subject: filters.subject || null,
    });
    if (rpcError) setError(rpcError.message);
    setStats((data as Stats) ?? null);
    setLoading(false);
  }, [filters]);

  useEffect(() => {
    void load();
  }, [load]);

  useEffect(() => {
    if (!supabaseConfigured) return;
    Promise.all([
      supabase.from("levels").select("id,name").order("sort"),
      supabase.from("subjects").select("id,name").order("sort"),
    ]).then(([l, s]) => {
      setLevels((l.data ?? []) as { id: string; name: string }[]);
      setSubjects((s.data ?? []) as { id: string; name: string }[]);
    });
  }, []);

  const passRate = stats && stats.learning.attempts ? Math.round((stats.learning.passed / stats.learning.attempts) * 100) : 0;
  const daily = stats?.daily ?? [];
  const chartData = daily.slice(-7).map((d) => d.lessons);
  const chartLabels = daily.slice(-7).map((d) => d.day.slice(5));

  return (
    <div className="space-y-4">
      <PageHead title="الإحصائيات والمراقبة" sub="أرقام محدّثة من قاعدة البيانات، قابلة للتصفية حسب التاريخ والمستوى والمادة." />

      {error ? <Notice tone="error">{error}</Notice> : null}

      <Panel title="عوامل التصفية">
        <div className="grid gap-3 p-4 sm:grid-cols-2 lg:grid-cols-5 lg:items-end">
          <Field label="من تاريخ">
            <input type="date" value={filters.from} onChange={(e) => setFilters({ ...filters, from: e.target.value })} className={inputClass} />
          </Field>
          <Field label="إلى تاريخ">
            <input type="date" value={filters.to} onChange={(e) => setFilters({ ...filters, to: e.target.value })} className={inputClass} />
          </Field>
          <Field label="المستوى">
            <select value={filters.level} onChange={(e) => setFilters({ ...filters, level: e.target.value })} className={inputClass}>
              <option value="">كل المستويات</option>
              {levels.map((l) => (
                <option key={l.id} value={l.id}>
                  {l.name}
                </option>
              ))}
            </select>
          </Field>
          <Field label="المادة">
            <select value={filters.subject} onChange={(e) => setFilters({ ...filters, subject: e.target.value })} className={inputClass}>
              <option value="">كل المواد</option>
              {subjects.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name}
                </option>
              ))}
            </select>
          </Field>
          <Btn onClick={() => void load()} icon="refresh">
            تحديث
          </Btn>
        </div>
      </Panel>

      {loading ? (
        <Spinner />
      ) : !stats ? (
        <Notice tone="info">لا بيانات متاحة بعد.</Notice>
      ) : (
        <>
          <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
            {[
              ["الآباء", stats.users.parents, "user"],
              ["الأطفال", stats.users.students, "graduation"],
              ["الأساتذة", stats.users.teachers, "school"],
              ["حسابات معطّلة", stats.users.suspended, "lock"],
              ["دروس منشورة", stats.content.published, "book-open"],
              ["مسودات", stats.content.drafts, "book"],
              ["محاولات التعلّم", stats.learning.attempts, "target"],
              ["تلاميذ نشطون", stats.learning.active_students, "users"],
            ].map(([label, value]) => (
              <div key={String(label)} className="rounded-lg border border-surface-high bg-white p-3">
                <p className="text-[11px] font-bold text-outline">{label}</p>
                <p className="font-display text-[22px] font-bold text-ink">{value}</p>
              </div>
            ))}
          </div>

          <div className="grid gap-4 lg:grid-cols-[1.5fr_1fr_1fr]">
            <Panel title="النشاط اليومي" desc="عدد الدروس المنجزة في آخر سبعة أيام من المدى">
              <div className="p-4">
                <WeekBars data={chartData.length ? chartData : [0]} labels={chartLabels.length ? chartLabels : ["—"]} activeIndex={chartData.length - 1} />
                <p className="mt-2 text-[11px] text-outline">
                  أحداث الاستخدام: {stats.usage.events} · بدء دروس: {stats.usage.lesson_starts} · إتمام: {stats.usage.lesson_completes}
                </p>
              </div>
            </Panel>
            <Panel title="نسبة النجاح">
              <div className="flex flex-col items-center gap-2 p-4">
                <Donut value={passRate} sub="من المحاولات" />
                <p className="text-[11px] text-outline">متوسط النتيجة: {stats.learning.avg_score}%</p>
              </div>
            </Panel>
            <Panel title="إكمال الدروس">
              <div className="flex flex-col items-center gap-2 p-4">
                <Donut
                  value={stats.usage.lesson_starts ? Math.min(100, Math.round((stats.usage.lesson_completes / stats.usage.lesson_starts) * 100)) : 0}
                  tone="#E05A47"
                  sub="إتمام/بدء"
                />
                <p className="text-[11px] text-outline">أخطاء مفتوحة: {stats.errors.open}</p>
              </div>
            </Panel>
          </div>

          <div className="grid gap-4 lg:grid-cols-2">
            <Panel title="أكثر الدروس استخدامًا">
              {stats.top_lessons.length === 0 ? (
                <p className="p-4 text-[13px] text-outline">لا محاولات في هذا المدى.</p>
              ) : (
                <ul className="divide-y divide-surface-high">
                  {stats.top_lessons.map((lesson) => (
                    <li key={lesson.title} className="flex items-center gap-3 px-4 py-2.5">
                      <span className="min-w-0 flex-1 truncate text-[13px] font-bold text-ink">{lesson.title}</span>
                      <span className="text-[11px] text-outline">{lesson.attempts} محاولة</span>
                      <span className={`text-[11px] font-bold ${Number(lesson.pass_rate) >= 60 ? "text-success-ink" : "text-danger-ink"}`}>
                        {lesson.pass_rate}%
                      </span>
                    </li>
                  ))}
                </ul>
              )}
            </Panel>
            <Panel title="المواد الأكثر نشاطًا">
              {stats.top_subjects.length === 0 ? (
                <p className="p-4 text-[13px] text-outline">لا بيانات.</p>
              ) : (
                <ul className="divide-y divide-surface-high">
                  {stats.top_subjects.map((subject) => {
                    const max = Math.max(...stats.top_subjects.map((s) => Number(s.attempts)), 1);
                    return (
                      <li key={subject.name} className="px-4 py-2.5">
                        <div className="mb-1 flex justify-between text-[12px]">
                          <span className="font-bold text-ink">{subject.name}</span>
                          <span className="text-outline">{subject.attempts}</span>
                        </div>
                        <div className="h-1.5 overflow-hidden rounded-full bg-surface-high">
                          <div className="h-full rounded-full bg-brand" style={{ width: `${(Number(subject.attempts) / max) * 100}%` }} />
                        </div>
                      </li>
                    );
                  })}
                </ul>
              )}
            </Panel>
          </div>

          <Panel title="ملخص المنصة">
            <div className="grid gap-2 p-4 text-[12.5px] text-muted sm:grid-cols-2 lg:grid-cols-4">
              <p>السنوات: <strong>{stats.content.years}</strong></p>
              <p>المستويات: <strong>{stats.content.levels}</strong></p>
              <p>المواد: <strong>{stats.content.subjects}</strong></p>
              <p>الدروس: <strong>{stats.content.lessons}</strong></p>
              <p>إشعارات مرسلة: <strong>{stats.notifications.sent}</strong></p>
              <p>رسائل وُصلت: <strong>{stats.notifications.delivered}</strong></p>
              <p>أخطاء في المدى: <strong>{stats.errors.since}</strong></p>
              <p>محاولات ناجحة: <strong>{stats.learning.passed}</strong></p>
            </div>
          </Panel>
        </>
      )}
    </div>
  );
}
