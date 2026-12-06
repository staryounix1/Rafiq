"use client";

import Link from "next/link";
import { useState } from "react";
import { Icon } from "@/components/icon";
import { TopBar } from "@/components/top-bar";
import { Badge, Progress, Screen, SectionHead, toneStyles } from "@/components/ui";
import { classes, schedule } from "@/lib/data";

export default function SchedulePage() {
  const [day, setDay] = useState(0);
  const sessions = schedule[day]?.sessions ?? [];
  const total = schedule.reduce((a, d) => a + d.sessions.length, 0);

  return (
    <Screen>
      <TopBar
        title="الاستعمال الزمني"
        sub="الأسبوع 14 · 6 – 12 دجنبر"
        back="/teacher"
        action={<span className="chip bg-brand-soft text-brand">{total} حصص</span>}
      />

      <main className="flex-1 pb-8">
        <div className="flex gap-1.5 overflow-x-auto px-5 pb-1 pt-4 no-scrollbar">
          {schedule.map((d, i) => (
            <button
              key={d.day}
              type="button"
              onClick={() => setDay(i)}
              aria-pressed={day === i}
              className={`flex min-w-[62px] flex-col items-center rounded-xl px-3 py-2.5 text-[11px] font-bold transition ${
                day === i ? "bg-brand text-white" : "border border-surface-high bg-white text-muted"
              }`}
            >
              <span className={day === i ? "text-white/80" : "text-outline"}>دجنبر</span>
              <span className="mt-0.5 text-[16px] font-display">{[6, 7, 8, 9, 10, 11, 12][i]}</span>
              <span className="mt-0.5">{d.day}</span>
            </button>
          ))}
        </div>

        <div className="px-5 pt-4">
          <div className="flex items-center justify-between">
            <p className="text-[12px] font-bold text-muted">{sessions.length} حصص · {sessions.length * 60} دقيقة</p>
            <button type="button" className="link-more">
              <Icon name="plus" size={13} />
              إضافة
            </button>
          </div>

          <div className="relative mt-3 space-y-2.5 ps-4">
            <span className="absolute inset-y-2 right-[6px] w-px bg-surface-high" aria-hidden />
            {sessions.map((s, i) => {
              const cls = classes.find((c) => c.id === s.classId)!;
              return (
                <div key={`${s.time}-${i}`} className="relative">
                  <span className="absolute -right-[14px] top-5 h-2.5 w-2.5 rounded-full border-2 border-surface bg-brand" aria-hidden />
                  <Link href={`/teacher/classes/${cls.id}`} className="pressable card block p-3.5">
                    <div className="flex items-center gap-2">
                      <span className={`rounded-md px-2 py-1 text-[10.5px] font-bold ${toneStyles[cls.tone].soft} ${toneStyles[cls.tone].text}`}>
                        {s.time}
                      </span>
                      <p className="flex-1 text-[13px] font-bold">{s.title}</p>
                      <Icon name="chevron-left" size={15} className="text-outline" />
                    </div>
                    <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-[10.5px] text-muted">
                      <span className="flex items-center gap-1">
                        <Icon name="school" size={12} />
                        {cls.name}
                      </span>
                      <span className="flex items-center gap-1">
                        <Icon name="map-pin" size={12} />
                        {s.room}
                      </span>
                      <span className="flex items-center gap-1">
                        <Icon name="clock" size={12} />
                        60 دقيقة
                      </span>
                    </div>
                  </Link>
                </div>
              );
            })}
            {sessions.length === 0 ? (
              <div className="rounded-xl border border-dashed border-line bg-white px-4 py-8 text-center text-[12px] text-muted">
                لا توجد حصص في هذا اليوم.
              </div>
            ) : null}
          </div>

          <SectionHead title="هذا الأسبوع" />
          <div className="card">
            <div className="mb-3 flex items-end justify-between">
              <div>
                <p className="meta">ساعات التدريس</p>
                <p className="mt-1 font-display text-[24px] font-semibold leading-none">{total} ساعات</p>
              </div>
              <Badge tone="success">
                <Icon name="check-circle" size={11} />
                ضمن النصاب
              </Badge>
            </div>
            <div className="flex h-2 overflow-hidden rounded-full">
              <span className="w-[38%] bg-brand" />
              <span className="w-[27%] bg-coral" />
              <span className="w-[21%] bg-amber" />
              <span className="flex-1 bg-surface-high" />
            </div>
            <div className="mt-3 grid grid-cols-3 gap-2 text-[10px]">
              {classes.map((c) => (
                <div key={c.id} className="flex items-center gap-1.5">
                  <span className={`h-2 w-2 rounded-full ${toneStyles[c.tone].solid}`} />
                  <span className="truncate text-muted">{c.name.split(" ")[0]}</span>
                </div>
              ))}
            </div>
            <div className="mt-3">
              <div className="mb-1 flex justify-between text-[10px] text-outline">
                <span>التحضير المنجز</span>
                <span>9 من 14</span>
              </div>
              <Progress value={64} tone="brand" height="h-1.5" />
            </div>
          </div>
        </div>
      </main>
    </Screen>
  );
}
