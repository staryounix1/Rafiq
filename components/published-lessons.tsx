"use client";

import Link from "next/link";
import { Icon } from "@/components/icon";
import { Badge } from "@/components/ui";
import { useContent } from "@/lib/content/provider";
import { lessons as seedLessons } from "@/lib/data";

const seedIds = new Set(seedLessons.map((l) => l.id));

export function PublishedLessons({ audience }: { audience: "student" | "parent" }) {
  const { bundle, loading, offline } = useContent();
  const subjectName = (unitId: string) => {
    const unit = bundle.units.find((u) => u.id === unitId);
    const subject = unit ? bundle.subjects.find((s) => s.id === unit.subject_id) : undefined;
    return subject?.name ?? "درس منشور";
  };

  const items = bundle.lessons.filter((l) => !seedIds.has(l.id)).slice(0, 6);

  if (!items.length && loading) return null;
  if (!items.length) return null;

  return (
    <section className="mt-4" aria-labelledby="published-lessons-title">
      <div className="mb-2 flex items-center justify-between">
        <h2 id="published-lessons-title" className="font-display text-[14px] font-semibold">
          دروس منشورة حديثًا
        </h2>
        <span className="chip bg-brand-soft text-brand">
          <Icon name="sparkles" size={11} /> {items.length}
        </span>
      </div>

      <div className="space-y-2">
        {items.map((l) => (
          <Link key={l.id} href={`/${audience}/lessons/view?id=${l.id}`} className="card flex items-center gap-3 p-3.5">
            <span className="icon-bubble h-10 w-10 bg-brand-soft text-brand">
              <Icon name="book-open" size={18} />
            </span>
            <div className="min-w-0 flex-1">
              <p className="truncate font-display text-[13px] font-semibold leading-5">{l.title}</p>
              <p className="mt-0.5 text-[10.5px] text-outline">
                {subjectName(l.unit_id)} · {l.duration} دقيقة
              </p>
            </div>
            <Badge tone="brand">جديد</Badge>
          </Link>
        ))}
      </div>

      {offline ? <p className="mt-2 text-[10.5px] text-outline">قائمة الدروس من النسخة المحفوظة على الجهاز.</p> : null}
    </section>
  );
}
