"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { Icon } from "@/components/icon";
import { Wordmark } from "@/components/logo";
import { AccountFirstName } from "@/components/platform/account-name";
import { DbAnnouncements } from "@/components/platform/db-announcements";
import {
  DataError,
  relativeTime,
  useChildInsights,
  useParentChildren,
  type ChildOverview,
} from "@/components/platform/parent-data";
import { Avatar, Badge, EmptyState, LoadingCard, Progress, Screen, SectionHead, Stat, toneStyles } from "@/components/ui";
import { supabaseConfigured } from "@/lib/supabase";
import type { Tone } from "@/lib/data";

const childTone = (index: number): Tone => (index % 2 === 0 ? "coral" : "brand");

function pct(done: number, total: number): number {
  return total > 0 ? Math.min(100, Math.round((done / total) * 100)) : 0;
}

function ChildrenList({ rows, toneFor }: { rows: ChildOverview[]; toneFor: (i: number) => Tone }) {
  return (
    <div className="space-y-1">
      {rows.map((c, i) => (
        <Link
          key={c.id}
          href={`/parent/children/detail?id=${c.id}`}
          className="pressable -mx-1 flex items-center gap-3 rounded-lg p-2"
        >
          <Avatar
            initial={c.full_name.trim().slice(0, 1) || "؟"}
            tone={toneFor(i)}
            online={Boolean(c.last_activity_at && Date.now() - new Date(c.last_activity_at).getTime() < 86_400_000)}
            size="h-11 w-11 text-[16px]"
          />
          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-2">
              <p className="truncate font-display text-[14px] font-semibold">{c.full_name}</p>
              <span className="text-[10px] text-outline">{c.level_name ?? "بدون مستوى"}</span>
            </div>
            <div className="mt-1.5 flex items-center gap-2">
              <Progress value={pct(c.lessons_completed, c.lessons_total)} tone={toneFor(i)} height="h-1.5" className="max-w-[120px] flex-1" />
              <span className="text-[10px] font-bold text-muted">
                {c.lessons_completed}/{c.lessons_total} دروس
              </span>
            </div>
          </div>
          <Icon name="chevron-left" size={16} className="text-outline" />
        </Link>
      ))}
    </div>
  );
}

export default function ParentHome() {
  const { rows, state, error, reload } = useParentChildren();
  const first = rows[0];
  const { subjects } = useChildInsights(first?.id);
  const [today, setToday] = useState<string | null>(null);

  useEffect(() => {
    setToday(new Date().toLocaleDateString("ar", { weekday: "long", day: "numeric", month: "long" }));
  }, []);

  const firstNameComponent = <AccountFirstName fallback="بك" />;

  return (
    <Screen>
      <section className="relative overflow-hidden rounded-b-[30px] bg-brand px-5 pb-20 pt-5 text-white sm:px-7 sm:pt-6 lg:pb-24">
        <div className="pointer-events-none absolute -left-14 -top-16 h-52 w-52 rounded-full bg-white/[0.06]" />
        <div className="pointer-events-none absolute -bottom-24 left-1/3 h-56 w-56 rounded-full bg-white/[0.04]" />
        <div className="relative flex items-center justify-between">
          <Wordmark tone="light" />
          <div className="flex items-center gap-2">
            <Link
              href="/parent/notifications"
              aria-label="الإشعارات"
              className="relative flex h-11 w-11 items-center justify-center rounded-full border border-white/20 text-white/90 transition hover:bg-white/10"
            >
              <Icon name="bell" size={19} />
              <span className="absolute right-2.5 top-2.5 h-2 w-2 rounded-full border border-brand bg-amber" />
            </Link>
            <Link
              href="/parent/settings"
              aria-label="الإعدادات"
              className="flex h-11 w-11 items-center justify-center rounded-full border border-white/20 text-white/90 transition hover:bg-white/10"
            >
              <Icon name="settings" size={18} />
            </Link>
          </div>
        </div>

        <p className="relative mt-7 text-[12px] font-medium text-white/80">{today ?? ""}</p>
        <h1 className="relative mt-1 font-display text-[25px] font-semibold leading-snug sm:text-[28px]">
          صباح الخير، {firstNameComponent} <span className="text-amber">·</span>
        </h1>
        <p className="relative mt-2 max-w-[280px] text-[12.5px] leading-6 text-white/80 sm:max-w-[420px] sm:text-[13.5px]">
          تابع تقدّم أبنائك وإنجازاتهم اليوم.
        </p>
      </section>

      <main className="relative z-10 -mt-14 flex-1 px-5 pb-8 sm:px-6 lg:px-7">
        <div className="card animate-rise">
          <div className="mb-3 flex items-center justify-between">
            <h2 className="font-display text-[15px] font-semibold">حسابات الأبناء</h2>
            <Link href="/parent/children" className="link-more">
              الكل
              <Icon name="chevron-left" size={13} />
            </Link>
          </div>
          {state === "loading" ? <LoadingCard lines={2} /> : null}
          {state === "error" ? <DataError message={error ?? ""} onRetry={reload} /> : null}
          {state === "empty" ? (
            <EmptyState
              icon="user-plus"
              title="لا يوجد أبناء مرتبطون بعد"
              body="أضف طفلك الأول لتبدأ متابعة تقدّمه في الدروس."
              action={
                <Link href="/parent/children" className="btn-soft btn-sm bg-brand-soft text-brand">
                  إضافة طفل
                </Link>
              }
            />
          ) : null}
          {state === "ready" ? <ChildrenList rows={rows} toneFor={childTone} /> : null}
        </div>

        <div className="mt-3 grid grid-cols-2 gap-2.5">
          <Link href="/parent/children" className="pressable flex items-center gap-2.5 rounded-lg border border-surface-high bg-white px-3 py-3">
            <span className="icon-bubble h-9 w-9 bg-brand-soft text-brand">
              <Icon name="user-plus" size={17} />
            </span>
            <span className="text-[12.5px] font-bold">إضافة طفل</span>
          </Link>
          <Link href="/parent/children" className="pressable flex items-center gap-2.5 rounded-lg border border-surface-high bg-white px-3 py-3">
            <span className="icon-bubble h-9 w-9 bg-amber-soft text-amber-deep">
              <Icon name="qr" size={17} />
            </span>
            <span className="text-[12.5px] font-bold">دعوة ربط</span>
          </Link>
        </div>

        <SectionHead title="آخر التقدّم" action="كل الدروس" href="/parent/lessons" />
        <div className="card">
          {first ? (
            <div className="flex items-start gap-3">
              <span className="icon-bubble h-11 w-11 bg-coral-soft text-coral-deep">
                <Icon name="play" size={19} />
              </span>
              <div className="min-w-0 flex-1">
                <p className="font-display text-[14.5px] font-semibold">{first.full_name}</p>
                <p className="meta mt-0.5">
                  {first.level_name ?? "بدون مستوى"} · {relativeTime(first.last_activity_at)}
                </p>
              </div>
              <Badge tone={first.lessons_completed >= first.lessons_total && first.lessons_total > 0 ? "success" : "coral"}>
                {first.lessons_completed >= first.lessons_total && first.lessons_total > 0 ? "مكتمل" : "قيد الإنجاز"}
              </Badge>
            </div>
          ) : null}
          {first ? (
            <>
              <div className="mt-3.5 flex items-center gap-3">
                <Progress value={pct(first.lessons_completed, first.lessons_total)} tone="coral" />
                <span className="shrink-0 text-[11px] font-bold text-coral-deep">{pct(first.lessons_completed, first.lessons_total)}%</span>
              </div>
              <div className="mt-3 flex items-center justify-between text-[11px] text-muted">
                <span>
                  {first.lessons_completed} من {first.lessons_total} درساً مكتملاً
                </span>
                <Link href={`/parent/children/detail?id=${first.id}`} className="link-more">
                  متابعة التقدّم
                  <Icon name="arrow-left" size={13} />
                </Link>
              </div>
            </>
          ) : null}
          {state === "loading" ? <LoadingCard lines={2} /> : null}
          {state === "empty" || state === "error" ? (
            <EmptyState
              icon="book-open"
              title="لا يوجد تقدّم بعد"
              body="سيظهر هنا تقدّم أبنائك في الدروس بعد أول نشاط."
            />
          ) : null}
        </div>

        {first ? (
          <div className="mt-3 grid grid-cols-3 gap-2">
            <Stat value={first.points.toLocaleString("en-US")} label={`نقاط ${first.full_name.split(" ")[0]}`} tone="brand" icon="star" />
            <Stat value={`${first.week_minutes} د`} label="دقائق هذا الأسبوع" tone="amber" icon="clock" />
            <Stat value={`${first.avg_score}%`} label="متوسط الدرجات" tone="success" icon="check-circle" />
          </div>
        ) : null}

        <SectionHead title="إعلانات الإدارة" action="كل الإشعارات" href="/parent/notifications" />
        <DbAnnouncements />

        {subjects.length ? (
          <>
            <SectionHead title="تقدّم المواد" action="التفاصيل" href="/parent/progress" />
            <div className="card space-y-3">
              {subjects.slice(0, 3).map((s) => {
                const tone = (["brand", "coral", "amber", "success"].includes(s.tone) ? s.tone : "brand") as Tone;
                const value = s.lessons_total > 0 ? Math.round((s.lessons_completed / s.lessons_total) * 100) : 0;
                return (
                  <Link key={s.subject_id} href="/parent/subjects" className="block">
                    <div className="mb-1.5 flex items-center justify-between text-[12.5px]">
                      <span className="flex items-center gap-2 font-bold">
                        <Icon name={s.icon} size={15} className={toneStyles[tone].text} />
                        {s.subject_name}
                      </span>
                      <span className="text-[11px] font-bold text-muted">{value}%</span>
                    </div>
                    <Progress value={value} tone={tone} height="h-1.5" />
                  </Link>
                );
              })}
            </div>
          </>
        ) : null}

        <Link href="/parent/reports" className="btn-secondary mt-4 w-full">
          <Icon name="file" size={17} />
          تقرير الأسبوع جاهز للاطلاع
        </Link>
      </main>
      {!supabaseConfigured ? (
        <p className="px-5 pb-6 text-center text-[11px] text-outline">قاعدة البيانات غير مهيأة في هذا الإصدار.</p>
      ) : null}
    </Screen>
  );
}
