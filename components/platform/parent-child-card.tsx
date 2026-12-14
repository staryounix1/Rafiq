"use client";

import Image from "next/image";
import Link from "next/link";
import { Icon } from "@/components/icon";
import { cn } from "@/components/ui";
import { relativeTime, type ChildOverview } from "./parent-data";

const CHILD_PHOTOS = ["/generated/parent-girl.jpg", "/generated/avatar-boy.jpg"];

function isOnline(iso: string | null): boolean {
  if (!iso) return false;
  const then = new Date(iso).getTime();
  if (Number.isNaN(then)) return false;
  return Date.now() - then < 3 * 60 * 60 * 1000;
}

function lastSeen(iso: string | null): string {
  const label = relativeTime(iso);
  return label === "قبل 1 يوم" ? "أمس" : label;
}

export function ParentChildCard({
  child,
  index,
  active,
  onSelect,
  onManage,
}: {
  child: ChildOverview;
  index: number;
  active: boolean;
  onSelect: () => void;
  onManage: () => void;
}) {
  const total = Math.max(0, child.lessons_total);
  const completed = Math.max(0, child.lessons_completed);
  const percent = total > 0 ? Math.min(100, Math.round((completed / total) * 100)) : 0;
  const online = isOnline(child.last_activity_at);
  const photo = CHILD_PHOTOS[index % CHILD_PHOTOS.length];

  return (
    <article
      className={cn(
        "relative rounded-2xl border p-3.5 transition-colors",
        active
          ? "border-warm-emerald/45 bg-warm-mint-soft shadow-[0_10px_26px_-22px_rgba(14,79,60,0.65)]"
          : "border-black/[0.06] bg-warm-card shadow-[0_6px_18px_-16px_rgba(15,23,42,0.45)]",
      )}
    >
      <div className="flex items-start gap-2">
        <button
          type="button"
          onClick={onSelect}
          aria-pressed={active}
          aria-label={`اختيار ${child.full_name}`}
          className="flex min-w-0 flex-1 items-start gap-3 rounded-xl text-start"
        >
          <div className="min-w-0 flex-1">
            <h3 className="truncate font-display text-[17px] font-bold leading-7 text-warm-ink">
              {child.full_name}
            </h3>
            <p className="truncate text-[13px] leading-6 text-warm-muted">
              {child.level_name ?? "بلا مستوى دراسي"}
            </p>
          </div>
          <div className="flex shrink-0 flex-col items-center">
            <span
              className={cn(
                "relative grid h-16 w-16 place-items-center overflow-hidden rounded-full bg-warm-bg ring-[3px]",
                active ? "ring-warm-card" : "ring-white/70",
              )}
            >
              <Image
                src={photo}
                alt={child.full_name}
                width={128}
                height={128}
                className="h-full w-full object-cover"
              />
            </span>
            {online ? (
              <span className="mt-1.5 inline-flex items-center gap-1 rounded-full bg-warm-card px-2 py-0.5 text-[10px] font-bold text-warm-forest shadow-[0_1px_4px_rgba(15,23,42,0.10)]">
                <span className="h-1.5 w-1.5 rounded-full bg-warm-emerald" />
                نشط الآن
              </span>
            ) : (
              <span className="mt-1.5 whitespace-nowrap rounded-full bg-black/[0.05] px-2 py-0.5 text-[10px] font-medium text-warm-muted">
                آخر دخول: {lastSeen(child.last_activity_at)}
              </span>
            )}
          </div>
        </button>
        <button
          type="button"
          onClick={onManage}
          aria-label={`إدارة حساب ${child.full_name}`}
          className="grid h-8 w-8 shrink-0 place-items-center rounded-full border border-black/[0.08] bg-warm-card/80 text-warm-forest"
        >
          <Icon name="pencil" size={14} />
        </button>
      </div>

      <div className="mt-3">
        <p className="text-[12.5px] leading-6 text-warm-ink">تقدّم المستوى الدراسي</p>
        <div
          className="mt-1 h-2 w-full overflow-hidden rounded-full bg-black/[0.08]"
          role="progressbar"
          aria-valuenow={percent}
          aria-valuemin={0}
          aria-valuemax={100}
          aria-label={`تقدّم ${child.full_name}`}
        >
          <div
            className={cn("h-full rounded-full", active ? "bg-warm-emerald" : "bg-warm-emerald/45")}
            style={{ width: `${percent}%` }}
          />
        </div>
        <div className="mt-1 flex items-center justify-between gap-2 text-[11.5px] leading-5">
          <span className="truncate text-warm-muted">
            {total > 0 ? `مكتمل ${completed} من ${total} درسًا` : "لا توجد دروس منشورة لمستواه بعد"}
          </span>
          {total > 0 ? <span className="shrink-0 font-bold text-warm-forest">{percent}%</span> : null}
        </div>
      </div>

      <div className="mt-2.5 grid grid-cols-3 gap-1.5">
        <Metric icon="check-circle" label="التقييم" value={`${Math.round(child.avg_score)}%`} />
        <Metric icon="star" label="النقاط" value={String(child.points)} />
        <Metric icon="clock" label="الأسبوع" value={`${child.week_minutes} د`} />
      </div>

      <Link
        href={`/parent/children/detail?id=${encodeURIComponent(child.id)}`}
        className={cn(
          "mt-3 flex min-h-11 w-full items-center justify-center gap-2 rounded-xl text-[13.5px] font-bold transition-colors",
          active
            ? "bg-warm-forest text-white"
            : "border border-black/[0.10] bg-warm-card text-warm-ink",
        )}
      >
        متابعة التقدم التفصيلي
        <Icon name="arrow-left" size={16} />
      </Link>
    </article>
  );
}

function Metric({
  icon,
  label,
  value,
}: {
  icon: "check-circle" | "star" | "clock";
  label: string;
  value: string;
}) {
  return (
    <span className="flex min-w-0 items-center justify-center gap-1 rounded-full border border-black/[0.07] bg-warm-card px-1.5 py-1.5 text-[10.5px] leading-4">
      <Icon name={icon} size={12} className="shrink-0 text-warm-muted" />
      <span className="truncate text-warm-muted">
        {label}: <span className="font-bold text-warm-ink">{value}</span>
      </span>
    </span>
  );
}
