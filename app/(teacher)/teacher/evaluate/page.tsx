"use client";

import Link from "next/link";
import { useState } from "react";
import { Icon } from "@/components/icon";
import { TopBar } from "@/components/top-bar";
import { Avatar, Progress, Screen } from "@/components/ui";
import { classes, students } from "@/lib/data";

type Mark = "mastered" | "partial" | "support";
const options: { key: Mark; label: string; base: string; active: string }[] = [
  { key: "mastered", label: "متمكّن", base: "border-success/30 text-success", active: "bg-success text-white border-success" },
  { key: "partial", label: "جزئي", base: "border-amber/40 text-amber-deep", active: "bg-amber text-white border-amber" },
  { key: "support", label: "يحتاج دعماً", base: "border-coral/30 text-coral-deep", active: "bg-coral text-white border-coral" },
];

export default function EvaluatePage() {
  const roster = students.filter((s) => s.classId === "c3a");
  const [marks, setMarks] = useState<Record<string, Mark>>({});
  const [saved, setSaved] = useState(false);
  const done = Object.keys(marks).length;

  function set(id: string, m: Mark) {
    setMarks((prev) => ({ ...prev, [id]: m }));
    setSaved(false);
  }

  return (
    <Screen>
      <TopBar
        title="التقييم اليومي"
        sub="الرياضيات · الثالث ابتدائي أ"
        back="/teacher"
        action={<span className="chip bg-brand-soft text-brand">{done}/{roster.length}</span>}
      />

      <main className="flex-1 px-5 pb-4 pt-4">
        <div className="card">
          <div className="flex items-center gap-3">
            <span className="icon-bubble h-10 w-10 bg-brand-soft text-brand">
              <Icon name="book-open" size={18} />
            </span>
            <div className="min-w-0 flex-1">
              <p className="text-[13px] font-bold">الكسور: الجمع والطرح</p>
              <p className="mt-0.5 text-[10.5px] text-outline">الحصة 10:30 · القاعة 12 · 24 تلميذاً</p>
            </div>
            <Icon name="chevron-down" size={16} className="text-outline" />
          </div>
          <div className="mt-3 flex items-center justify-between rounded-md bg-surface-low px-3 py-2">
            <span className="text-[10.5px] text-muted">معيار التقييم: توحيد المقامات والجمع</span>
            <button type="button" className="text-[10px] font-bold text-brand">تعديل</button>
          </div>
          <div className="mt-3 flex items-center gap-2">
            <Progress value={(done / roster.length) * 100} tone="brand" />
            <span className="shrink-0 text-[10px] font-bold text-muted">{Math.round((done / roster.length) * 100)}%</span>
          </div>
        </div>

        <div className="mt-3 flex gap-2 overflow-x-auto no-scrollbar">
          {classes.map((c, i) => (
            <Link
              key={c.id}
              href={`/teacher/classes/${c.id}`}
              className={`chip shrink-0 ${i === 0 ? "bg-brand text-white" : "border border-surface-high bg-white text-muted"}`}
            >
              {c.name.split(" ").slice(0, 2).join(" ")}
            </Link>
          ))}
        </div>

        <div className="mt-4 space-y-2">
          {roster.map((s) => (
            <div key={s.id} className={`rounded-xl border bg-white p-3 transition ${marks[s.id] ? "border-brand-tint" : "border-surface-high"}`}>
              <div className="flex items-center gap-2.5">
                <Avatar initial={s.initial} tone={marks[s.id] === "support" ? "coral" : marks[s.id] === "mastered" ? "success" : "brand"} size="h-9 w-9 text-[13px]" />
                <div className="min-w-0 flex-1">
                  <p className="text-[12.5px] font-bold">{s.name}</p>
                  <p className="text-[10px] text-outline">آخر نشاط {s.lastActive}</p>
                </div>
                <button type="button" aria-label={`ملاحظة عن ${s.name}`} className="flex h-8 w-8 items-center justify-center rounded-full bg-surface-low text-outline">
                  <Icon name="pen" size={14} />
                </button>
              </div>
              <div className="mt-2.5 grid grid-cols-3 gap-1.5">
                {options.map((o) => {
                  const active = marks[s.id] === o.key;
                  return (
                    <button
                      key={o.key}
                      type="button"
                      aria-pressed={active}
                      onClick={() => set(s.id, o.key)}
                      className={`rounded-[8px] border px-1 py-2 text-[10.5px] font-bold transition ${active ? o.active : `bg-white ${o.base}`}`}
                    >
                      {o.label}
                    </button>
                  );
                })}
              </div>
            </div>
          ))}
        </div>

        <div className="mt-3 rounded-xl bg-brand-soft px-3.5 py-3">
          <p className="flex items-center gap-1.5 text-[11px] font-bold text-brand">
            <Icon name="sparkles" size={14} />
            أداة رفيق
          </p>
          <p className="mt-1 text-[11px] leading-5 text-muted">
            اكتب ملاحظة صوتية وسيحوّلها رفيق نصاً، ثم يقترح رسالة للأهل.
          </p>
        </div>
      </main>

      <div className="sticky bottom-0 z-20 border-t border-surface-high bg-white/95 px-5 py-3 backdrop-blur">
        {saved ? (
          <p className="mb-2 flex items-center justify-center gap-1.5 text-[11px] font-bold text-success">
            <Icon name="check-circle" size={14} />
            تم حفظ تقييم {done} تلميذاً — سيظهر للأهل
          </p>
        ) : null}
        <button
          type="button"
          disabled={done === 0}
          onClick={() => setSaved(true)}
          className="btn-primary w-full"
        >
          <Icon name="send" size={16} />
          حفظ وإشعار الأهل
        </button>
      </div>
    </Screen>
  );
}
