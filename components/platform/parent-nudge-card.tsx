"use client";

import Image from "next/image";
import Link from "next/link";
import { Icon } from "@/components/icon";
import type { ChildNextLesson } from "./parent-data";

export function ParentNudgeCard({
  childName,
  lesson,
}: {
  childName: string;
  lesson: ChildNextLesson;
}) {
  return (
    <section
      aria-labelledby="parent-nudge-heading"
      className="warm-card overflow-hidden border-[#F0E2C4] bg-warm-amber-soft"
    >
      <div className="flex items-start gap-3 p-4">
        <div className="min-w-0 flex-1">
          <h2
            id="parent-nudge-heading"
            className="flex items-center gap-1.5 text-[12.5px] font-bold text-[#8A6A1F]"
          >
            <Icon name="lightbulb" size={15} />
            مقترح اليوم {childName ? `ل${childName.split(/\s+/)[0]}` : ""}:
          </h2>
          <p className="mt-1.5 text-[13px] leading-6 text-warm-ink">
            درس «{lesson.lesson_title}» في انتظار طفلك، خصّص معه 5 دقائق للاستماع والترديد معاً.
          </p>
          <div className="mt-2 flex flex-wrap items-center gap-1.5">
            <span className="warm-pill bg-white/70 text-[11px] text-[#8A6A1F]">{lesson.subject_name}</span>
            <span className="rounded-full bg-white/60 px-2 py-1 text-[11px] font-bold text-[#8A6A1F]">
              {lesson.unit_name}
            </span>
          </div>
          <Link
            href={`/parent/lessons/experience?id=${encodeURIComponent(lesson.lesson_id)}`}
            className="warm-cta mt-3"
          >
            <Icon name="sparkles" size={15} />
            ابدأ الجلسة الآن
          </Link>
        </div>
        <Image
          src="/generated/parent-nudge.jpg"
          alt=""
          width={480}
          height={320}
          loading="lazy"
          className="mt-6 h-[92px] w-[118px] shrink-0 rounded-xl object-cover sm:h-[104px] sm:w-[136px]"
        />
      </div>
    </section>
  );
}
