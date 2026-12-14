"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { Icon } from "@/components/icon";
import { PageHead, Panel, Spinner } from "@/components/admin/ui";
import { supabase, supabaseConfigured } from "@/lib/supabase";
import { OrphanAccounts } from "@/components/admin/orphan-accounts";

const sections = [
  { href: "/admin/users/parents", label: "الآباء والأمهات", icon: "users", desc: "الحسابات، البحث، التفعيل والتعطيل." },
  { href: "/admin/users/students", label: "الأطفال والتلاميذ", icon: "graduation", desc: "ربط الطفل بولي أمره وإدارة الحساب." },
  { href: "/admin/users/teachers", label: "الأساتذة", icon: "school", desc: "المراجعة، التفعيل، والدور التربوي." },
  { href: "/admin/users/roles", label: "الأدوار والصلاحيات", icon: "shield", desc: "ما يستطيع كل دور فعله داخل منصته." },
  { href: "/admin/users/reports", label: "الحسابات المبلَّغ عنها", icon: "warning", desc: "مراجعة الشكايات وحلّها." },
  { href: "/admin/users/support", label: "طلبات الدعم", icon: "message", desc: "الرد على مشاكل الآباء والأساتذة." },
];

type Counts = { parents: number; students: number; teachers: number; suspended: number; reports: number; tickets: number };

export default function UsersOverviewPage() {
  const [counts, setCounts] = useState<Counts | null>(null);

  const loadCounts = useCallback(async () => {
    if (!supabaseConfigured) return;
    const [p, s, t, r, k] = await Promise.all([
      supabase.from("parent_accounts").select("status"),
      supabase.from("student_accounts").select("status,parent_id"),
      supabase.from("teacher_accounts").select("status"),
      supabase.from("account_reports").select("status"),
      supabase.from("support_tickets").select("status"),
    ]);
    const parentRows = p.data ?? [];
    const studentRows = s.data ?? [];
    const teacherRows = t.data ?? [];
    setCounts({
      parents: parentRows.length,
      students: studentRows.length,
      teachers: teacherRows.length,
      suspended: [...parentRows, ...studentRows, ...teacherRows].filter((x: any) => x.status === "suspended").length,
      reports: (r.data ?? []).filter((x: any) => x.status === "open" || x.status === "reviewing").length,
      tickets: (k.data ?? []).filter((x: any) => x.status !== "closed").length,
    });
  }, []);

  useEffect(() => {
    void loadCounts();
  }, [loadCounts]);

  return (
    <div className="space-y-4">
      <PageHead
        title="المستخدمون والحسابات"
        sub="كل تغيير هنا يُحفظ في قاعدة البيانات وينعكس في منصة صاحب الحساب مباشرة."
      />

      {!counts ? (
        <Spinner />
      ) : (
        <div className="grid grid-cols-2 gap-3 lg:grid-cols-3">
          {[
            ["الآباء والأمهات", counts.parents, "user"],
            ["الأطفال", counts.students, "graduation"],
            ["الأساتذة", counts.teachers, "school"],
            ["حسابات معطّلة", counts.suspended, "lock"],
            ["بلاغات مفتوحة", counts.reports, "warning"],
            ["تذاكر دعم مفتوحة", counts.tickets, "message"],
          ].map(([label, value, icon]) => (
            <div key={String(label)} className="rounded-lg border border-surface-high bg-white p-4">
              <span className="flex h-8 w-8 items-center justify-center rounded-full bg-brand-soft text-brand">
                <Icon name={String(icon)} className="h-4 w-4" />
              </span>
              <p className="mt-2 font-display text-[22px] font-bold text-ink">{value}</p>
              <p className="text-[11px] text-outline">{label}</p>
            </div>
          ))}
        </div>
      )}

      <OrphanAccounts onLinked={() => void loadCounts()} />

      <Panel title="أقسام الإدارة">
        <div className="grid gap-3 p-4 sm:grid-cols-2">
          {sections.map((section) => (
            <Link
              key={section.href}
              href={section.href}
              className="flex items-start gap-3 rounded-lg border border-surface-high px-3 py-3 transition hover:border-brand-tint"
            >
              <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-surface-low text-muted">
                <Icon name={section.icon} className="h-4 w-4" />
              </span>
              <span className="min-w-0 flex-1">
                <span className="block text-[13px] font-bold text-ink">{section.label}</span>
                <span className="mt-0.5 block text-[11.5px] leading-6 text-outline">{section.desc}</span>
              </span>
              <Icon name="arrow-left" className="mt-1 h-4 w-4 text-outline" />
            </Link>
          ))}
        </div>
      </Panel>
    </div>
  );
}
