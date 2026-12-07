"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { Btn, Notice, PageHead, Panel, Spinner } from "@/components/admin/ui";
import { Icon } from "@/components/icon";
import { supabase, supabaseConfigured } from "@/lib/supabase";

type Teacher = { id: string; full_name: string; status: string; email: string };
type Klass = { id: string; teacher_id: string; name: string; students_count: number; status: string; schedule: any[] };
type Attendance = { class_id: string; session_date: string; present: number; absent: number; late: number };
type Assessment = { average: number; assessed_on: string };
type Report = { id: string; teacher_id: string; status: string; period: string; summary: string; created_at: string; sent_at: string | null };

const statCard = "rounded-lg border border-surface-high bg-white p-4";

export default function TeacherPlatformPage() {
  const [teachers, setTeachers] = useState<Teacher[]>([]);
  const [classes, setClasses] = useState<Klass[]>([]);
  const [attendance, setAttendance] = useState<Attendance[]>([]);
  const [assessments, setAssessments] = useState<Assessment[]>([]);
  const [reports, setReports] = useState<Report[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!supabaseConfigured) {
      setLoading(false);
      return;
    }
    (async () => {
      const [t, c, a, s, r] = await Promise.all([
        supabase.from("teacher_accounts").select("id,full_name,status,email").order("full_name"),
        supabase.from("teacher_classes").select("id,teacher_id,name,students_count,status,schedule").order("name"),
        supabase.from("class_attendance").select("class_id,session_date,present,absent,late").order("session_date", { ascending: false }).limit(60),
        supabase.from("teacher_assessments").select("average,assessed_on").order("assessed_on", { ascending: false }).limit(60),
        supabase.from("teacher_reports").select("id,teacher_id,status,period,summary,created_at,sent_at").order("created_at", { ascending: false }).limit(40),
      ]);
      const firstError = t.error || c.error || a.error || s.error || r.error;
      if (firstError) setError(firstError.message);
      setTeachers((t.data ?? []) as Teacher[]);
      setClasses((c.data ?? []) as Klass[]);
      setAttendance((a.data ?? []) as Attendance[]);
      setAssessments((s.data ?? []) as Assessment[]);
      setReports((r.data ?? []) as Report[]);
      setLoading(false);
    })();
  }, []);

  const stats = useMemo(() => {
    const active = teachers.filter((t) => t.status === "active").length;
    const students = classes.reduce((n, c) => n + (c.students_count ?? 0), 0);
    const absences = attendance.reduce((n, a) => n + (a.absent ?? 0), 0);
    const average = assessments.length
      ? (assessments.reduce((n, a) => n + Number(a.average ?? 0), 0) / assessments.length).toFixed(1)
      : "—";
    const sent = reports.filter((r) => r.status === "sent").length;
    return { active, students, absences, average, sent };
  }, [teachers, classes, attendance, assessments, reports]);

  const issues = useMemo(() => {
    const list: { tone: "warn" | "danger" | "info"; text: string; href: string }[] = [];
    teachers
      .filter((t) => t.status !== "active")
      .forEach((t) =>
        list.push({
          tone: t.status === "suspended" ? "danger" : "warn",
          text: `حساب الأستاذ ${t.full_name} ${t.status === "suspended" ? "معطّل" : "بانتظار الموافقة"} — منصته موقوفة.`,
          href: "/admin/users/teachers",
        }),
      );
    const lastSession = new Map<string, string>();
    attendance.forEach((a) => {
      const prev = lastSession.get(a.class_id);
      if (!prev || a.session_date > prev) lastSession.set(a.class_id, a.session_date);
    });
    const stale = classes.filter((c) => {
      const last = lastSession.get(c.id);
      if (!last || c.status !== "active") return false;
      const days = (Date.now() - new Date(last).getTime()) / 86400000;
      return days > 7;
    });
    if (stale.length) {
      list.push({
        tone: "warn",
        text: `${stale.length} قسمًا بلا تسجيل حضور منذ أكثر من أسبوع.`,
        href: "/admin/teacher-platform/attendance",
      });
    }
    const drafts = reports.filter((r) => r.status === "draft");
    if (drafts.length) {
      list.push({
        tone: "info",
        text: `${drafts.length} تقريرًا ما زال مسودة ولم يُرسل إلى الآباء.`,
        href: "/admin/teacher-platform/reports",
      });
    }
    if (!list.length) list.push({ tone: "info", text: "لا مشاكل مرصودة في منصة الأستاذ حاليًا.", href: "/admin/teacher-platform" });
    return list;
  }, [teachers, classes, attendance, reports]);

  return (
    <div className="space-y-4">
      <PageHead
        title="منصة الأستاذ · لوحة المتابعة"
        sub="متابعة الأقسام والحضور والتقييمات والتقارير، مع إبقاء استقلالية الأستاذ في عمله اليومي."
        action={
          <Link href="/admin/users/teachers" className="inline-flex min-h-[38px] items-center gap-1 rounded-md border border-surface-high px-3 text-[13px] font-bold text-muted">
            إدارة الحسابات
          </Link>
        }
      />

      {error ? <Notice tone="error">تعذّر التحميل: {error}</Notice> : null}

      {loading ? (
        <Spinner />
      ) : (
        <>
          <div className="grid grid-cols-2 gap-3 lg:grid-cols-5">
            <div className={statCard}>
              <p className="text-[11px] font-bold text-outline">أساتذة نشطون</p>
              <p className="font-display text-[24px] font-bold text-brand">{stats.active}</p>
              <p className="text-[11px] text-outline">من {teachers.length} حسابًا</p>
            </div>
            <div className={statCard}>
              <p className="text-[11px] font-bold text-outline">الأقسام</p>
              <p className="font-display text-[24px] font-bold text-ink">{classes.length}</p>
              <p className="text-[11px] text-outline">{stats.students} تلميذًا</p>
            </div>
            <div className={statCard}>
              <p className="text-[11px] font-bold text-outline">غياب مسجّل</p>
              <p className="font-display text-[24px] font-bold text-coral">{stats.absences}</p>
              <p className="text-[11px] text-outline">آخر الحصص</p>
            </div>
            <div className={statCard}>
              <p className="text-[11px] font-bold text-outline">معدل التقييمات</p>
              <p className="font-display text-[24px] font-bold text-ink">{stats.average}<span className="text-[12px] text-outline">/20</span></p>
            </div>
            <div className={statCard}>
              <p className="text-[11px] font-bold text-outline">تقارير مرسلة</p>
              <p className="font-display text-[24px] font-bold text-success-ink">{stats.sent}</p>
              <p className="text-[11px] text-outline">{reports.length} تقريرًا إجمالًا</p>
            </div>
          </div>

          <div className="grid gap-4 lg:grid-cols-[1.4fr_1fr]">
            <Panel title="مشاكل منصة الأستاذ" desc="تنبيهات مبنية على بيانات الحسابات والتقارير نفسها.">
              <ul className="divide-y divide-surface-high">
                {issues.map((issue, i) => (
                  <li key={i} className="flex items-start gap-2 px-4 py-3">
                    <span
                      className={`mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-full ${
                        issue.tone === "danger"
                          ? "bg-danger-soft text-danger-ink"
                          : issue.tone === "warn"
                            ? "bg-amber-soft text-amber-deep"
                            : "bg-brand-soft text-brand"
                      }`}
                    >
                      <Icon name="warning" className="h-3.5 w-3.5" />
                    </span>
                    <p className="flex-1 text-[13px] leading-6 text-muted">{issue.text}</p>
                    <Link href={issue.href} className="text-[12px] font-bold text-brand">
                      معالجة
                    </Link>
                  </li>
                ))}
              </ul>
            </Panel>

            <Panel title="مؤشرات سريعة">
              <ul className="space-y-2 p-4 text-[13px] text-muted">
                <li className="flex items-center justify-between rounded-md bg-surface-low px-3 py-2">
                  <span>حضور مسجّل</span>
                  <span className="font-bold text-ink">{attendance.length} حصة</span>
                </li>
                <li className="flex items-center justify-between rounded-md bg-surface-low px-3 py-2">
                  <span>تقييمات مضافة</span>
                  <span className="font-bold text-ink">{assessments.length}</span>
                </li>
                <li className="flex items-center justify-between rounded-md bg-surface-low px-3 py-2">
                  <span>تقارير مسودة</span>
                  <span className="font-bold text-ink">{reports.filter((r) => r.status === "draft").length}</span>
                </li>
                <li className="flex items-center justify-between rounded-md bg-surface-low px-3 py-2">
                  <span>تقارير فاشلة</span>
                  <span className="font-bold text-ink">{reports.filter((r) => r.status === "failed").length}</span>
                </li>
              </ul>
              <div className="flex flex-wrap gap-2 px-4 pb-4">
                <Link href="/admin/teacher-platform/classes" className="rounded-md border border-surface-high px-3 py-2 text-[12px] font-bold text-muted">
                  الأقسام
                </Link>
                <Link href="/admin/teacher-platform/reports" className="rounded-md border border-surface-high px-3 py-2 text-[12px] font-bold text-muted">
                  التقارير
                </Link>
                <Btn variant="ghost" onClick={() => window.location.reload()}>
                  تحديث
                </Btn>
              </div>
            </Panel>
          </div>

          <Panel title="الأقسام المنشأة">
            {classes.length === 0 ? (
              <p className="p-4 text-[13px] text-outline">لا أقسام بعد.</p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full min-w-[620px] text-right">
                  <thead>
                    <tr className="border-b border-surface-high bg-surface-low/60">
                      {["القسم", "الأستاذ", "التلاميذ", "استعمال الزمن", "الحالة"].map((h) => (
                        <th key={h} className="px-3 py-2 text-[11px] font-bold text-outline">{h}</th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {classes.map((klass) => {
                      const teacher = teachers.find((t) => t.id === klass.teacher_id);
                      const days = Array.isArray(klass.schedule) ? klass.schedule.map((s: any) => s.day).filter(Boolean) : [];
                      return (
                        <tr key={klass.id} className="border-b border-surface-high/70 last:border-0">
                          <td className="px-3 py-2.5 text-[13px] font-bold text-ink">{klass.name}</td>
                          <td className="px-3 py-2.5 text-[13px] text-muted">{teacher?.full_name ?? "—"}</td>
                          <td className="px-3 py-2.5 text-[13px] text-muted">{klass.students_count}</td>
                          <td className="px-3 py-2.5 text-[12px] text-outline">{days.length ? days.join(" · ") : "—"}</td>
                          <td className="px-3 py-2.5">
                            <span className={`rounded-full px-2 py-0.5 text-[11px] font-bold ${klass.status === "active" ? "bg-success-soft text-success-ink" : "bg-surface-low text-outline"}`}>
                              {klass.status === "active" ? "نشط" : "مؤرشف"}
                            </span>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </Panel>
        </>
      )}
    </div>
  );
}
