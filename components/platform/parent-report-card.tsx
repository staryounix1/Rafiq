"use client";

import Link from "next/link";
import { Icon } from "@/components/icon";

export function ParentReportCard({ childId, childName }: { childId: string; childName: string }) {
  return (
    <section className="relative overflow-hidden rounded-2xl bg-warm-forest p-4 text-warm-card shadow-[0_18px_38px_-28px_rgba(11,63,48,0.9)]">
      <div
        aria-hidden
        className="pointer-events-none absolute -left-10 -top-12 h-32 w-32 rounded-full bg-white/5"
      />
      <div
        aria-hidden
        className="pointer-events-none absolute -bottom-24 -left-16 h-40 w-40 rounded-full bg-white/5"
      />
      <div className="relative flex items-center gap-3">
        <div className="min-w-0 flex-1">
          <h2 className="font-display text-[15px] font-bold leading-6">
            تقرير الأسبوع جاهز للاطلاع
          </h2>
          <p className="mt-1 text-[11.5px] leading-6 text-white/90">
            اكتشف المهارات البيداغوجية والدروس المبرمجة {childName ? `ل${childName.split(/\s+/)[0]}` : "لطفلك"}.
          </p>
          <Link
            href={`/parent/reports?child=${encodeURIComponent(childId)}`}
            className="mt-3 inline-flex min-h-[38px] items-center gap-1.5 rounded-full bg-warm-card px-4 text-[12px] font-bold text-warm-forest transition hover:bg-white focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-warm-card"
          >
            عرض التقرير
            <Icon name="arrow-left" size={14} />
          </Link>
        </div>
        <span className="grid h-12 w-12 shrink-0 place-items-center rounded-xl bg-white/10">
          <Icon name="file" size={22} />
        </span>
      </div>
    </section>
  );
}
