"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { Icon } from "@/components/icon";
import { TopBar } from "@/components/top-bar";
import { Avatar, Screen, SectionHead } from "@/components/ui";
import { useAuth } from "@/lib/auth/session";
import { useParentChildren } from "@/components/platform/parent-data";
import type { Tone } from "@/lib/data";

function Toggle({ on, onChange, label }: { on: boolean; onChange: (v: boolean) => void; label: string }) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={on}
      aria-label={label}
      onClick={() => onChange(!on)}
      className={`relative h-6 w-11 shrink-0 rounded-full transition ${on ? "bg-brand" : "bg-surface-high"}`}
    >
      <span
        className={`absolute top-0.5 h-5 w-5 rounded-full bg-white shadow-sm transition-all ${on ? "right-0.5" : "right-[22px]"}`}
      />
    </button>
  );
}

export default function SettingsPage() {
  const router = useRouter();
  const { account, signOut } = useAuth();
  const { rows: kids, state: kidsState, error: kidsError, reload: reloadKids } = useParentChildren();
  const [prefs, setPrefs] = useState({ lessons: true, notes: true, reports: true, badges: false, sound: true });
  const [signingOut, setSigningOut] = useState(false);

  const displayName = account?.name ?? "ولي الأمر";
  const initial = displayName.slice(0, 1);
  const email = account?.email ?? "";
  const roleLabel = account?.role === "parent" ? "ولي أمر" : account?.role === "teacher" ? "أستاذ" : "تلميذ";

  async function handleSignOut() {
    setSigningOut(true);
    await signOut();
    setSigningOut(false);
    router.replace("/parent/login");
  }

  const rows = [
    { key: "lessons" as const, title: "إنجاز الدروس", desc: "عند إكمال درس أو اختبار" },
    { key: "notes" as const, title: "ملاحظات الأساتذة", desc: "رسائل وتنبيهات من المدرسة" },
    { key: "reports" as const, title: "التقارير الأسبوعية", desc: "تقرير كل يوم أحد صباحاً" },
    { key: "badges" as const, title: "الشارات والنقاط", desc: "قد تكون كثيرة خلال الأسبوع" },
    { key: "sound" as const, title: "أصوات التنبيه", desc: "نغمة قصيرة عند الوصول" },
  ];

  return (
    <Screen>
      <TopBar title="حسابي" sub="إدارة الحساب والتفضيلات" back="/parent" />
      <main className="flex-1 px-5 pb-8 pt-4">
        <div className="card">
          <div className="flex items-center gap-3">
            <Avatar initial={initial} tone="brand" size="h-14 w-14 text-[22px]" />
            <div className="flex-1">
              <p className="font-display text-[16px] font-semibold">{displayName}</p>
              <p className="meta mt-0.5">{roleLabel} · منصة رفيق</p>
            </div>
            <button type="button" aria-label="تعديل" className="flex h-9 w-9 items-center justify-center rounded-full bg-surface-low text-muted">
              <Icon name="pen" size={16} />
            </button>
          </div>
          <div className="mt-3 flex items-center justify-between rounded-md bg-surface-low px-3 py-2">
            <span className="text-[11px] text-muted" dir="ltr">{email}</span>
            <span className="chip bg-success-soft text-success">
              <Icon name="shield" size={11} />
              {account ? "جلسة نشطة" : "…"}
            </span>
          </div>
        </div>

        <SectionHead title="الأبناء" action="إدارة" href="/parent/children" />
        <div className="card space-y-2.5">
          {kidsState === "loading" ? (
            <p className="px-1 py-2 text-[12px] text-muted" aria-busy="true">جارٍ تحميل الأبناء…</p>
          ) : null}
          {kidsState === "error" ? (
            <button type="button" onClick={reloadKids} className="btn-soft btn-sm w-full text-danger">
              {kidsError}
            </button>
          ) : null}
          {kidsState === "empty" ? (
            <p className="px-1 py-2 text-[12px] text-muted">لا يوجد أبناء مرتبطون بعد.</p>
          ) : null}
          {kidsState === "ready"
            ? kids.map((c, i) => (
                <Link key={c.id} href={`/parent/children/detail?id=${c.id}`} className="flex items-center gap-3 rounded-lg p-1">
                  <Avatar initial={c.full_name.slice(0, 1)} tone={(i % 2 === 0 ? "coral" : "brand") as Tone} size="h-9 w-9 text-[13px]" />
                  <div className="flex-1">
                    <p className="text-[12.5px] font-bold">{c.full_name}</p>
                    <p className="text-[10px] text-outline">
                      {c.level_name ?? "بدون مستوى"} · {c.lessons_completed} من {c.lessons_total} درساً
                    </p>
                  </div>
                  <Icon name="chevron-left" size={16} className="text-outline" />
                </Link>
              ))
            : null}
          <Link href="/parent/children" className="flex w-full items-center gap-2 rounded-lg border border-dashed border-line px-3 py-2.5 text-[12px] font-bold text-brand">
            <Icon name="user-plus" size={15} />
            إضافة طفل أو إدارة حساباته
          </Link>
        </div>

        <SectionHead title="الإشعارات" />
        <div className="card divide-y divide-surface-high p-0">
          {rows.map((r) => (
            <div key={r.key} className="flex items-center gap-3 px-4 py-3">
              <div className="flex-1">
                <p className="text-[12.5px] font-bold">{r.title}</p>
                <p className="mt-0.5 text-[10.5px] text-outline">{r.desc}</p>
              </div>
              <Toggle
                label={r.title}
                on={prefs[r.key]}
                onChange={(v) => setPrefs((p) => ({ ...p, [r.key]: v }))}
              />
            </div>
          ))}
        </div>

        <SectionHead title="الحساب والأمان" />
        <div className="card divide-y divide-surface-high p-0">
          {[
            { icon: "lock", title: "كلمة المرور", desc: "آخر تغيير قبل 3 أشهر" },
            { icon: "shield", title: "الخصوصية والأمان", desc: "من يرى بيانات أبنائك" },
            { icon: "smartphone", title: "الأجهزة المرتبطة", desc: "2 أجهزة نشطة" },
            { icon: "headphones", title: "المساعدة والدعم", desc: "متاح من 8:00 إلى 20:00" },
          ].map((r) => (
            <button key={r.title} type="button" className="flex w-full items-center gap-3 px-4 py-3 text-right">
              <span className="icon-bubble h-8 w-8 bg-surface-mid text-muted">
                <Icon name={r.icon} size={15} />
              </span>
              <div className="flex-1">
                <p className="text-[12.5px] font-bold">{r.title}</p>
                <p className="mt-0.5 text-[10.5px] text-outline">{r.desc}</p>
              </div>
              <Icon name="chevron-left" size={15} className="text-outline" />
            </button>
          ))}
        </div>

        <div className="mt-4 rounded-xl border border-surface-high bg-white p-3.5">
          <p className="text-[11px] font-bold text-outline">تبديل المنصة</p>
          <div className="mt-2 grid grid-cols-2 gap-2">
            <Link href="/teacher" className="btn-secondary btn-sm">
              <Icon name="school" size={14} />
              منصة الأستاذ
            </Link>
            <Link href="/student" className="btn-secondary btn-sm">
              <Icon name="cap" size={14} />
              منصة التلميذ
            </Link>
          </div>
        </div>

        <button
          type="button"
          onClick={() => void handleSignOut()}
          disabled={signingOut}
          className="btn-ghost mt-4 w-full text-danger disabled:opacity-60"
        >
          <Icon name="logout" size={16} />
          {signingOut ? "جارٍ تسجيل الخروج…" : "تسجيل الخروج"}
        </button>
        <p className="mt-3 text-center text-[10px] text-outline">رفيق 1.0 · حساب الأسرة</p>
      </main>
    </Screen>
  );
}
