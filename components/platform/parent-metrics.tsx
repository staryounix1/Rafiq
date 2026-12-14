"use client";

import { Icon } from "@/components/icon";
import type { ChildOverview } from "./parent-data";

function number(value: number | null | undefined) {
  const n = Number(value ?? 0);
  return Number.isFinite(n) ? Math.round(n).toLocaleString("en-US") : "0";
}

export function ParentMetrics({ child }: { child: ChildOverview }) {
  const items = [
    { icon: "star", label: "نقاط", value: number(child.points), tone: "bg-[#FDF3DC] text-[#A97C22]" },
    {
      icon: "clock",
      label: "وقت الأسبوع",
      value: `${number(child.week_minutes)} دقيقة`,
      tone: "bg-[#EAF1F8] text-[#2F6B9A]",
    },
    {
      icon: "target",
      label: "متوسط الدرجات",
      value: `${number(child.avg_score)}%`,
      tone: "bg-warm-mint-soft text-warm-forest",
    },
  ];

  return (
    <section aria-label="مؤشرات الطفل" className="grid grid-cols-3 gap-2">
      {items.map((item) => (
        <div key={item.label} className="warm-card flex flex-col gap-1 px-2.5 py-3 text-center">
          <span className="flex items-center justify-center gap-1">
            <span className={`grid h-6 w-6 place-items-center rounded-full ${item.tone}`}>
              <Icon name={item.icon} size={13} />
            </span>
            <span className="truncate text-[11.5px] font-bold text-warm-muted">{item.label}</span>
          </span>
          <span className="mt-0.5 font-display text-[17px] font-bold leading-tight text-warm-ink">
            {item.value}
          </span>
        </div>
      ))}
    </section>
  );
}
