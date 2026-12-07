"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { Icon } from "@/components/icon";
import { PageHead, Panel, Spinner, StatusPill } from "@/components/admin/ui";
import { useAdmin } from "@/lib/admin/auth";
import { supabase } from "@/lib/supabase";

type Stats = {
  years: number;
  levels: number;
  subjects: number;
  units: number;
  lessons: number;
  published: number;
  drafts: number;
  hidden: number;
  questions: number;
  logins: number;
};

type AuditRow = {
  id: number;
  actor_email: string | null;
  action: string;
  entity: string;
  created_at: string;
  details: any;
};

const entityNames: Record<string, string> = {
  academic_years: "سنة دراسية",
  levels: "مستوى",
  subjects: "مادة",
  units: "وحدة",
  lessons: "درس",
  questions: "سؤال",
  profiles: "ملف إداري",
};

const actionNames: Record<string, string> = { insert: "إضافة", update: "تعديل", delete: "حذف" };

export default function AdminHome() {
  const { profile } = useAdmin();
  const [stats, setStats] = useState<Stats | null>(null);
  const [recent, setRecent] = useState<AuditRow[]>([]);
  const [recentLessons, setRecentLessons] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    (async () => {
      const count = (table: string, filters?: (q: any) => any) => {
        let q = supabase.from(table).select("id", { count: "exact", head: true });
        if (filters) q = filters(q);
        return q;
      };

      const [years, levels, subjects, units, lessons, published, drafts, hidden, questions, logins] = await Promise.all([
        count("academic_years"),
        count("levels"),
        count("subjects"),
        count("units"),
        count("lessons"),
        count("lessons", (q) => q.eq("status", "published")),
        count("lessons", (q) => q.eq("status", "draft")),
        count("lessons", (q) => q.eq("status", "hidden")),
        count("questions"),
        count("admin_login_attempts"),
      ]);

      const firstError = [years, levels, subjects, units, lessons, questions].find((r) => r.error)?.error;
      if (firstError) {
        setError(firstError.message);
        setLoading(false);
        return;
      }

      setStats({
        years: years.count ?? 0,
        levels: levels.count ?? 0,
        subjects: subjects.count ?? 0,
        units: units.count ?? 0,
        lessons: lessons.count ?? 0,
        published: published.count ?? 0,
        drafts: drafts.count ?? 0,
        hidden: hidden.count ?? 0,
        questions: questions.count ?? 0,
        logins: logins.count ?? 0,
      });

      const [audit, latest] = await Promise.all([
        supabase.from("admin_audit_log").select("id,actor_email,action,entity,created_at,details").order("created_at", { ascending: false }).limit(8),
        supabase.from("lessons").select("id,title,status,updated_at,published_version").order("updated_at", { ascending: false }).limit(5),
      ]);
      setRecent((audit.data ?? []) as AuditRow[]);
      setRecentLessons(latest.data ?? []);
      setLoading(false);
    })();
  }, []);

  const hour = new Date().getHours();
  const greeting = hour < 12 ? "صباح الخير" : hour < 18 ? "مساء الخير" : "مساء النور";

  return (
    <div className="space-y-4">
      <PageHead title="نظرة عامة" sub={`${greeting} ${profile?.display_name ?? ""} — هذه حالة المحتوى التعليمي الآن.`} />

      {error ? (
        <div className="rounded-md border border-danger-soft bg-danger-soft/40 px-3 py-2 text-[13px] text-danger-ink">تعذّر تحميل البيانات: {error}</div>
      ) : null}

      {loading || !stats ? (
        <Spinner label="جارٍ تجميع الأرقام…" />
      ) : (
        <>
          <section className="grid grid-cols-2 gap-2.5 lg:grid-cols-4">
            <Stat label="الدروس" value={stats.lessons} hint={`${stats.published} منشور`} icon="book-open" tone="brand" href="/admin/lessons" />
            <Stat label="الوحدات" value={stats.units} hint={`${stats.subjects} مادة`} icon="layers" href="/admin/units" />
            <Stat label="الأسئلة" value={stats.questions} hint="في كل الدروس" icon="list" href="/admin/lessons" />
            <Stat label="مسودات" value={stats.drafts} hint={`${stats.hidden} مخفي`} icon="pencil" tone="amber" href="/admin/lessons" />
          </section>

          <div className="grid gap-4 lg:grid-cols-[1.4fr_1fr]">
            <Panel
              title="آخر عمليات إدارة المحتوى"
              desc="كل تعديل يُسجَّل تلقائيًا في قاعدة البيانات."
              action={
                <Link href="/admin/audit" className="text-[12px] font-bold text-brand hover:underline">
                  السجل الكامل
                </Link>
              }
            >
              {recent.length === 0 ? (
                <p className="px-4 py-8 text-center text-[13px] text-outline">لا عمليات بعد. أول تعديل ستجده هنا.</p>
              ) : (
                <ul className="divide-y divide-surface-high/70">
                  {recent.map((row) => (
                    <li key={row.id} className="flex items-start gap-3 px-4 py-2.5">
                      <span className="mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-md bg-surface-low text-outline">
                        <Icon name={row.action === "delete" ? "trash" : row.action === "insert" ? "plus" : "pencil"} className="h-3.5 w-3.5" />
                      </span>
                      <div className="min-w-0 flex-1">
                        <p className="text-[13px] text-ink">
                          <span className="font-bold">{actionNames[row.action] ?? row.action}</span> {entityNames[row.entity] ?? row.entity}
                          {row.details?.title ? <span className="text-muted"> — {row.details.title}</span> : row.details?.name ? <span className="text-muted"> — {row.details.name}</span> : null}
                        </p>
                        <p className="text-[11px] text-outline">
                          {row.actor_email ?? "مستخدم"} · <span dir="ltr">{new Date(row.created_at).toLocaleString("en-GB")}</span>
                        </p>
                      </div>
                    </li>
                  ))}
                </ul>
              )}
            </Panel>

            <div className="space-y-4">
              <Panel title="تنبيهات إدارية" desc="ما يحتاج انتباهك قبل النشر.">
                <ul className="space-y-2 p-3">
                  <Alert
                    tone={stats.drafts ? "amber" : "muted"}
                    icon="pencil"
                    title={`${stats.drafts} درسًا في المسودة`}
                    desc={stats.drafts ? "لم تظهر بعد للمتعلمين." : "لا مسودات معلّقة."}
                    href="/admin/lessons"
                  />
                  <Alert
                    tone={stats.questions === 0 ? "coral" : "muted"}
                    icon="list"
                    title={`${stats.questions} سؤالًا في البنك`}
                    desc={stats.questions === 0 ? "الدروس بلا تمارين." : "التمارين مرتبطة بدروسها."}
                    href="/admin/lessons"
                  />
                  <Alert tone="muted" icon="shield" title={`${stats.logins} محاولة دخول إداري`} desc="مسجّلة بالوقت والنتيجة." href="/admin/audit" />
                </ul>
              </Panel>

              <Panel title="اختصارات" desc="الخطوات المتكررة.">
                <div className="grid grid-cols-2 gap-2 p-3">
                  <Quick href="/admin/lessons" icon="plus" label="درس جديد" />
                  <Quick href="/admin/units" icon="layers" label="وحدة جديدة" />
                  <Quick href="/admin/subjects" icon="book" label="مادة جديدة" />
                  <Quick href="/admin/years" icon="calendar" label="سنة جديدة" />
                </div>
              </Panel>
            </div>
          </div>

          <Panel title="أحدث الدروس تعديلًا" desc="حالة كل درس وإصداره المنشور.">
            {recentLessons.length === 0 ? (
              <p className="px-4 py-8 text-center text-[13px] text-outline">لا دروس بعد.</p>
            ) : (
              <ul className="divide-y divide-surface-high/70">
                {recentLessons.map((l) => (
                  <li key={l.id} className="flex items-center justify-between gap-2 px-4 py-2.5">
                    <Link href={`/admin/lessons/edit?id=${l.id}`} className="min-w-0 flex-1">
                      <p className="truncate text-[13px] font-bold text-ink">{l.title}</p>
                      <p className="text-[11px] text-outline">
                        v{l.published_version} · <span dir="ltr">{new Date(l.updated_at).toLocaleDateString("en-GB")}</span>
                      </p>
                    </Link>
                    <StatusPill status={l.status} />
                  </li>
                ))}
              </ul>
            )}
          </Panel>
        </>
      )}
    </div>
  );
}

function Stat({
  label,
  value,
  hint,
  icon,
  href,
  tone = "brand",
}: {
  label: string;
  value: number;
  hint: string;
  icon: string;
  href: string;
  tone?: "brand" | "amber";
}) {
  return (
    <Link href={href} className="group rounded-xl border border-surface-high bg-white p-3.5 transition hover:border-brand-tint hover:shadow-sm">
      <div className="flex items-center justify-between">
        <span className="text-[11px] font-bold text-outline">{label}</span>
        <span className={`flex h-7 w-7 items-center justify-center rounded-md ${tone === "amber" ? "bg-amber-soft text-amber-deep" : "bg-brand-soft text-brand"}`}>
          <Icon name={icon} className="h-4 w-4" />
        </span>
      </div>
      <p className="mt-1.5 font-display text-[26px] font-bold leading-none tabular-nums text-ink">{value}</p>
      <p className="mt-1 text-[11px] text-outline">{hint}</p>
    </Link>
  );
}

function Alert({ tone, icon, title, desc, href }: { tone: "amber" | "coral" | "muted"; icon: string; title: string; desc: string; href: string }) {
  const cls = tone === "amber" ? "bg-amber-soft/60 text-amber-deep" : tone === "coral" ? "bg-danger-soft/40 text-danger-ink" : "bg-surface-low text-outline";
  return (
    <li>
      <Link href={href} className="flex items-start gap-2.5 rounded-md p-2 transition hover:bg-surface-low">
        <span className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-md ${cls}`}>
          <Icon name={icon} className="h-3.5 w-3.5" />
        </span>
        <span className="min-w-0">
          <span className="block text-[12px] font-bold text-ink">{title}</span>
          <span className="block text-[11px] text-outline">{desc}</span>
        </span>
      </Link>
    </li>
  );
}

function Quick({ href, icon, label }: { href: string; icon: string; label: string }) {
  return (
    <Link href={href} className="flex items-center gap-2 rounded-md border border-surface-high px-3 py-2.5 text-[12px] font-bold text-muted transition hover:border-brand hover:bg-brand-soft hover:text-brand">
      <Icon name={icon} className="h-4 w-4" />
      {label}
    </Link>
  );
}
