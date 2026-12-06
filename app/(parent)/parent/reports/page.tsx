"use client";

import { useState } from "react";
import { Donut } from "@/components/charts";
import { Icon } from "@/components/icon";
import { PrintButton } from "@/components/print-button";
import { TopBar } from "@/components/top-bar";
import { Avatar, Screen, SectionHead, toneStyles } from "@/components/ui";
import { subjects } from "@/lib/data";

type Period = "week" | "last" | "month";

const periods: { key: Period; label: string }[] = [
  { key: "week", label: "هذا الأسبوع" },
  { key: "last", label: "الأسبوع الماضي" },
  { key: "month", label: "هذا الشهر" },
];

const reports: Record<
  Period,
  {
    average: string;
    delta: number;
    rank: string;
    attendance: string;
    time: string;
    homework: string;
    marks: { id: string; mark: number; delta: number }[];
  }
> = {
  week: {
    average: "15.6",
    delta: 0.8,
    rank: "6 / 24",
    attendance: "96%",
    time: "3.5 س",
    homework: "4 / 5",
    marks: [
      { id: "math", mark: 17, delta: 2 },
      { id: "arabic", mark: 15, delta: 0 },
      { id: "french", mark: 12, delta: -1 },
      { id: "science", mark: 16, delta: 1 },
      { id: "social", mark: 11, delta: 0 },
      { id: "islamic", mark: 18, delta: 1 },
    ],
  },
  last: {
    average: "14.8",
    delta: -0.2,
    rank: "8 / 24",
    attendance: "92%",
    time: "3.1 س",
    homework: "3 / 5",
    marks: [
      { id: "math", mark: 15, delta: 0 },
      { id: "arabic", mark: 14, delta: -1 },
      { id: "french", mark: 13, delta: 0 },
      { id: "science", mark: 15, delta: 1 },
      { id: "social", mark: 11, delta: -1 },
      { id: "islamic", mark: 17, delta: 0 },
    ],
  },
  month: {
    average: "15.1",
    delta: 1.2,
    rank: "6 / 24",
    attendance: "95%",
    time: "3.4 س",
    homework: "16 / 20",
    marks: [
      { id: "math", mark: 16, delta: 3 },
      { id: "arabic", mark: 15, delta: 1 },
      { id: "french", mark: 12, delta: 0 },
      { id: "science", mark: 16, delta: 2 },
      { id: "social", mark: 11, delta: 1 },
      { id: "islamic", mark: 18, delta: 2 },
    ],
  },
};

export default function ReportsPage() {
  const [period, setPeriod] = useState<Period>("week");
  const [shareState, setShareState] = useState<"idle" | "copied" | "shared" | "manual">("idle");
  const [shareUrl, setShareUrl] = useState("");
  const report = reports[period];

  async function share() {
    const url = typeof window === "undefined" ? "" : window.location.href;
    setShareUrl(url);
    const text = `تقرير ياسين بنعلي — ${periods.find((p) => p.key === period)?.label}: المعدّل ${report.average}/20`;
    if (typeof navigator !== "undefined" && navigator.share) {
      try {
        await navigator.share({ title: "تقرير رفيق الأسبوعي", text, url });
        setShareState("shared");
        return;
      } catch {
        return;
      }
    }
    try {
      await navigator.clipboard.writeText(`${text}\n${url}`);
      setShareState("copied");
      window.setTimeout(() => setShareState("idle"), 2500);
    } catch {
      setShareState("manual");
    }
  }

  return (
    <Screen>
      <TopBar title="تقرير الأسبوع" sub="ياسين بنعلي · الأول إلى السادس من دجنبر" back="/parent" />
      <main className="flex-1 px-5 pb-8 pt-4">
        <div className="text-[11px] font-bold text-outline" id="report-period">
          الفترة
        </div>
        <div className="segmented mt-1.5" role="group" aria-labelledby="report-period">
          {periods.map((p) => (
            <button
              key={p.key}
              type="button"
              aria-pressed={period === p.key}
              data-active={period === p.key}
              onClick={() => setPeriod(p.key)}
            >
              {p.label}
            </button>
          ))}
        </div>

        <div className="mt-4 overflow-hidden rounded-xl bg-brand p-4 text-white">
          <div className="flex items-start justify-between">
            <div>
              <p className="text-[11px] text-white/80">المعدّل العام</p>
              <p className="mt-1 font-display text-[34px] font-semibold leading-none">
                {report.average}
                <span className="text-[14px] font-medium text-white/72"> /20</span>
              </p>
              <p className="mt-2 inline-flex items-center gap-1 rounded-full bg-white/10 px-2 py-1 text-[10px] font-bold text-amber">
                <Icon name="trending" size={11} />
                {report.delta >= 0 ? "+" : ""}
                {report.delta} عن الفترة السابقة
              </p>
            </div>
            <div className="rounded-lg bg-white/10 px-3 py-2 text-center">
              <p className="text-[10px] text-white/80">الترتيب في القسم</p>
              <p className="mt-1 font-display text-[20px] font-semibold">{report.rank}</p>
            </div>
          </div>
          <div className="mt-4 grid grid-cols-3 gap-2 border-t border-white/10 pt-3 text-center">
            <div>
              <p className="font-display text-[15px] font-semibold">{report.attendance}</p>
              <p className="text-[9.5px] text-white/78">الحضور</p>
            </div>
            <div>
              <p className="font-display text-[15px] font-semibold">{report.time}</p>
              <p className="text-[9.5px] text-white/78">وقت التعلّم</p>
            </div>
            <div>
              <p className="font-display text-[15px] font-semibold">{report.homework}</p>
              <p className="text-[9.5px] text-white/78">واجبات مُنجزة</p>
            </div>
          </div>
        </div>

        <SectionHead title="النتائج حسب المادة" />
        <div className="card divide-y divide-surface-high p-0">
          {report.marks.map((m) => {
            const s = subjects.find((x) => x.id === m.id)!;
            return (
              <div key={m.id} className="flex items-center gap-3 px-4 py-3">
                <span className={`icon-bubble h-8 w-8 ${toneStyles[s.tone].soft} ${toneStyles[s.tone].text}`}>
                  <Icon name={s.icon} size={15} />
                </span>
                <span className="flex-1 text-[12.5px] font-bold">{s.name}</span>
                <span
                  className={`text-[10px] font-bold ${
                    m.delta > 0 ? "text-success" : m.delta < 0 ? "text-danger" : "text-outline"
                  }`}
                >
                  {m.delta > 0 ? `+${m.delta}` : m.delta < 0 ? m.delta : "="}
                </span>
                <span className="w-12 text-left font-display text-[14px] font-semibold">
                  {m.mark}
                  <span className="text-[9px] font-medium text-outline">/20</span>
                </span>
              </div>
            );
          })}
        </div>

        <SectionHead title="قراءة التقرير" />
        <div className="grid grid-cols-2 gap-2.5">
          <div className="rounded-xl bg-success-soft p-3.5">
            <p className="flex items-center gap-1.5 text-[11px] font-bold text-success">
              <Icon name="trending" size={14} />
              نقاط القوة
            </p>
            <ul className="mt-2 space-y-1.5 text-[11px] leading-5 text-success-ink/80">
              <li>• إتقان جمع الكسور</li>
              <li>• انتظام في الحضور</li>
              <li>• مشاركة صفّية جيدة</li>
            </ul>
          </div>
          <div className="rounded-xl bg-coral-soft p-3.5">
            <p className="flex items-center gap-1.5 text-[11px] font-bold text-coral-deep">
              <Icon name="target" size={14} />
              يحتاج دعماً
            </p>
            <ul className="mt-2 space-y-1.5 text-[11px] leading-5 text-coral-ink/75">
              <li>• توحيد المقامات</li>
              <li>• مفردات الفرنسية</li>
              <li>• تنظيم وقت المراجعة</li>
            </ul>
          </div>
        </div>

        <SectionHead title="ملاحظة الأستاذ" />
        <div className="card">
          <div className="flex items-center gap-2.5">
            <Avatar initial="ك" tone="amber" size="h-9 w-9 text-[13px]" />
            <div className="flex-1">
              <p className="text-[12px] font-bold">كريم المنصوري</p>
              <p className="text-[10px] text-outline">أستاذ الرياضيات</p>
            </div>
            <span className="flex items-center gap-1 text-[10px] text-outline">
              <Icon name="clock" size={11} />
              10:20
            </span>
          </div>
          <p className="mt-2.5 text-[12px] leading-6 text-muted">
            «تقدّم واضح هذا الأسبوع. أقترح 10 دقائق يومياً لمراجعة المقارنة قبل اختبار الخميس، وسأخصّص حصة دعم يوم الأربعاء.»
          </p>
        </div>

        <div className="mt-4 flex items-center justify-between rounded-lg bg-surface-low px-3.5 py-3">
          <div className="flex items-center gap-2">
            <Donut value={80} size={44} stroke={6} label="80" />
            <div>
              <p className="text-[11px] font-bold">التقرير مكتمل</p>
              <p className="text-[10px] text-outline">يشمل 6 مواد و4 ملاحظات</p>
            </div>
          </div>
          <span className="text-[9.5px] text-outline">تم التوليد آلياً</span>
        </div>

        <div className="mt-4 space-y-2">
          <PrintButton label="تحميل التقرير PDF" />
          <button type="button" onClick={share} className="btn-ghost w-full">
            <Icon name="send" size={16} />
            {shareState === "copied" ? "تم نسخ رابط التقرير" : "مشاركة مع الوالد الآخر"}
          </button>
          {shareState === "manual" ? (
            <div className="rounded-lg border border-surface-high bg-surface-low p-3">
              <label htmlFor="share-link" className="text-[11px] font-bold text-muted">
                انسخ رابط التقرير وشاركه
              </label>
              <input
                id="share-link"
                readOnly
                value={shareUrl}
                onFocus={(e) => e.currentTarget.select()}
                className="mt-1.5 w-full rounded-md border border-surface-high bg-white px-2.5 py-2 text-[11px] text-muted"
                dir="ltr"
              />
            </div>
          ) : null}
          <p aria-live="polite" className="sr-only">
            {shareState === "copied" ? "تم نسخ رابط التقرير إلى الحافظة" : shareState === "shared" ? "تمت المشاركة" : ""}
          </p>
        </div>
      </main>
    </Screen>
  );
}
