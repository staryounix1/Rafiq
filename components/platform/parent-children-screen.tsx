"use client";

import Link from "next/link";
import { Icon } from "@/components/icon";
import {
  DataError,
  type ChildOverview,
  type DataState,
} from "@/components/platform/parent-data";
import { useChildActions } from "@/components/platform/parent-child-actions";
import { ParentChildCard } from "@/components/platform/parent-child-card";
import { supabaseConfigured } from "@/lib/supabase";

export function ChildrenScreen({
  rows,
  state,
  error,
  reload,
  activeId,
  onSelect,
}: {
  rows: ChildOverview[];
  state: DataState;
  error: string | null;
  reload: () => void;
  activeId: string | null;
  onSelect: (id: string) => void;
}) {
  const { openAdd, openInvite, openManage } = useChildActions();

  return (
    <div className="min-h-dvh pb-5">
      <header className="sticky top-0 z-20 border-b border-black/[0.06] bg-warm-bg/95 backdrop-blur">
        <div className="flex h-14 items-center justify-between gap-2 px-4 sm:px-5">
          <div className="flex items-center gap-1">
            <Link
              href="/parent"
              aria-label="رجوع إلى الرئيسية"
              className="grid h-9 w-9 place-items-center rounded-full text-warm-ink"
            >
              <Icon name="arrow-right" size={20} />
            </Link>
            <h1 className="font-display text-[20px] font-bold leading-8 text-warm-ink">الأبناء</h1>
          </div>
          <button
            type="button"
            onClick={openAdd}
            className="flex h-9 items-center gap-1.5 rounded-full border border-black/[0.14] bg-warm-card/70 px-3.5 text-[12.5px] font-bold text-warm-ink"
          >
            <Icon name="plus" size={14} />
            إضافة
          </button>
        </div>
      </header>

      <main className="px-4 pb-6 pt-3 sm:px-5">
        <p className="text-[13px] leading-6 text-warm-muted">
          إدارة حسابات الأبناء ومتابعة تقدمهم الدراسي اليومي
        </p>

        <div className="mt-3 grid grid-cols-2 gap-2.5">
          <button
            type="button"
            onClick={() => void openInvite()}
            className="flex min-h-[52px] items-center justify-center gap-2 rounded-2xl border border-[#E8D8B4] bg-warm-amber-soft px-2 text-[13px] font-bold text-[#8A6A2F]"
          >
            <Icon name="qr" size={17} />
            دعوة ربط حساب
          </button>
          <button
            type="button"
            onClick={openAdd}
            className="flex min-h-[52px] items-center justify-center gap-2 rounded-2xl border border-[#D3E7DB] bg-warm-mint-soft px-2 text-[13px] font-bold text-warm-forest"
          >
            إضافة طفل جديد
            <Icon name="user-plus" size={17} />
          </button>
        </div>

        {!supabaseConfigured ? (
          <p className="mt-3 rounded-xl border border-warm-line bg-warm-card px-3 py-2 text-[12px] leading-6 text-warm-muted">
            لم يُضبط اتصال قاعدة البيانات بعد، لذلك لا يمكن عرض الأبناء.
          </p>
        ) : null}

        {state === "loading" ? (
          <div className="mt-4 space-y-3" aria-busy="true" aria-live="polite">
            <div className="h-[196px] animate-pulse rounded-2xl bg-black/[0.06]" />
            <div className="h-[196px] animate-pulse rounded-2xl bg-black/[0.06]" />
          </div>
        ) : null}

        {state === "error" ? (
          <div className="mt-4 rounded-2xl border border-warm-line bg-warm-card px-3 py-2">
            <DataError message={error ?? ""} onRetry={reload} />
          </div>
        ) : null}

        {state === "empty" ? (
          <div className="mt-4 rounded-2xl border border-dashed border-black/[0.12] bg-warm-card px-4 py-8 text-center">
            <span className="mx-auto grid h-12 w-12 place-items-center rounded-full bg-warm-mint-soft text-warm-forest">
              <Icon name="users" size={22} />
            </span>
            <p className="mt-3 font-display text-[15px] font-bold text-warm-ink">لا يوجد أبناء مرتبطون بعد</p>
            <p className="mt-1 text-[12px] leading-6 text-warm-muted">
              أضف طفلك الأول لتبدأ متابعة تقدمه الدراسي اليومي.
            </p>
            <button
              type="button"
              onClick={openAdd}
              className="mt-3 inline-flex h-10 items-center gap-1.5 rounded-xl bg-warm-forest px-4 text-[12.5px] font-bold text-white"
            >
              <Icon name="plus" size={14} />
              إضافة طفل جديد
            </button>
          </div>
        ) : null}

        {state === "ready" && rows.length ? (
          <div className="mt-4 space-y-3">
            {rows.map((child, index) => (
              <ParentChildCard
                key={child.id}
                child={child}
                index={index}
                active={child.id === activeId}
                onSelect={() => onSelect(child.id)}
                onManage={() => void openManage(child.id, child)}
              />
            ))}
          </div>
        ) : null}

        <SharedReportCard />
      </main>
    </div>
  );
}

function SharedReportCard() {
  return (
    <section className="mt-4 rounded-2xl bg-warm-forest px-4 pb-3.5 pt-4 text-white">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <h2 className="font-display text-[15px] font-bold leading-6">تقرير الأبناء المشترك جاهز</h2>
          <p className="mt-1.5 inline-block max-w-full rounded-md bg-warm-deep px-2 py-1 text-[10.5px] leading-4 text-white/85">
            ملخص أسبوعي شامل لجميع أطفالك
          </p>
          <span className="mt-2 block h-0.5 w-16 rounded-full bg-warm-gold/80" aria-hidden="true" />
        </div>
        <ReportArt className="h-16 w-16 shrink-0 text-white" />
      </div>
      <div className="mt-1 flex justify-end">
        <Link
          href="/parent/reports"
          className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-warm-mint-soft px-3 text-[12px] font-bold text-warm-forest"
        >
          عرض التقرير
          <Icon name="arrow-left" size={14} />
        </Link>
      </div>
    </section>
  );
}

function ReportArt({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 96 96" className={className} fill="none" aria-hidden="true">
      <path d="M15 17l2.2 5.2L22 24.5l-4.8 2.3L15 32l-2.2-5.2L8 24.5l4.8-2.3L15 17Z" fill="#D9A544" />
      <path d="M22 40l1.5 3.4 3.5 1.6-3.5 1.6L22 50l-1.5-3.4L17 45l3.5-1.6L22 40Z" fill="#EFD9A6" />
      <g transform="rotate(38 62 40)">
        <path d="M62 8l7 12H55l7-12Z" fill="#D9A544" />
        <rect x="55" y="20" width="14" height="26" rx="7" fill="#F4FBF7" />
        <circle cx="62" cy="30" r="3.4" fill="#0E4F3C" />
        <path d="M55 38l-6 10h6V38Z" fill="#8FC3AB" />
        <path d="M69 38l6 10h-6V38Z" fill="#8FC3AB" />
        <path d="M58 46h8l-4 9-4-9Z" fill="#EFD9A6" />
      </g>
      <path d="M20 62c8-3 15-2 22 2v22c-7-4-14-5-22-2V62Z" fill="#FFFDF9" />
      <path d="M70 62c-8-3-15-2-22 2v22c7-4 14-5 22-2V62Z" fill="#EAF4EE" />
      <path
        d="M42 64v22M20 62c8-3 15-2 22 2M70 62c-8-3-15-2-22 2M20 84c8-3 15-2 22 2M70 84c-8-3-15-2-22 2"
        stroke="#D9A544"
        strokeWidth="1.6"
        strokeLinecap="round"
      />
    </svg>
  );
}
