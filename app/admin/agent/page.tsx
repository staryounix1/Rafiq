import { Suspense } from "react";
import type { Metadata } from "next";
import { AgentChat } from "@/components/admin/agent-chat";

export const metadata: Metadata = { title: "الوكيل الذكي — رفيق" };

export default function Page() {
  return (
    <div className="min-h-dvh bg-[#0B0F14] px-4 py-5 text-exec-text lg:px-6" dir="rtl">
      <div className="mx-auto max-w-5xl">
        <header className="mb-4 flex flex-wrap items-end justify-between gap-3 border-b border-white/10 pb-4">
          <div>
            <p className="text-[11px] font-bold tracking-wide text-exec-gold">لوحة التحكم · الذكاء الاصطناعي</p>
            <h1 className="mt-1 font-display text-[24px] font-bold leading-tight text-exec-text">الوكيل الذكي للمقررات</h1>
            <p className="mt-1 max-w-2xl text-[13px] leading-6 text-exec-muted">
              تحدّث مع وكيل المناهج بالعربية لإنشاء الوحدات والدروس الكاملة وتنظيمها ونشرها — مع سجل لكل إجراء نفّذه على المنصة.
            </p>
          </div>
          <a
            href="/admin/ai"
            className="inline-flex min-h-[40px] items-center gap-2 rounded-full border border-exec-gold/40 bg-exec-gold/10 px-4 text-[12px] font-bold text-exec-gold transition-colors hover:bg-exec-gold/20 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-exec-gold"
          >
            إعداد المفتاح والنموذج في مركز الذكاء الاصطناعي
          </a>
        </header>
        <Suspense fallback={<div className="rounded-2xl border border-white/10 bg-white/[0.03] p-6 text-[12px] text-exec-muted">جارٍ تحميل الوكيل…</div>}>
          <AgentChat />
        </Suspense>
      </div>
    </div>
  );
}
