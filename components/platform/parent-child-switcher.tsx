"use client";

import Image from "next/image";
import Link from "next/link";
import { Icon } from "@/components/icon";
import { cn } from "@/components/ui";
import type { ChildOverview } from "./parent-data";

const CHILD_PHOTOS = ["/generated/parent-girl.jpg", "/generated/avatar-boy.jpg"];

export function ParentChildSwitcher({
  rows,
  selectedId,
  onSelect,
}: {
  rows: ChildOverview[];
  selectedId: string | null;
  onSelect: (id: string) => void;
}) {
  return (
    <section aria-labelledby="parent-children-heading">
      <div className="mb-2.5 flex items-center justify-between">
        <h2 id="parent-children-heading" className="font-display text-[15px] font-bold text-warm-ink">
          حسابات الأبناء
        </h2>
        <Link href="/parent/children" className="warm-link">
          الكل
          <Icon name="chevron-left" size={14} />
        </Link>
      </div>

      <ul className="flex gap-2 overflow-x-auto pb-1" role="list">
        {rows.map((child, index) => {
          const selected = child.id === selectedId;
          return (
            <li key={child.id} className="w-[31%] min-w-[106px] shrink-0">
              <button
                type="button"
                onClick={() => onSelect(child.id)}
                aria-pressed={selected}
                className={cn(
                  "warm-card warm-tile flex h-full w-full flex-col items-center gap-1 px-2 py-2.5 text-center transition",
                  selected
                    ? "border-warm-forest/40 ring-2 ring-warm-forest/70"
                    : "hover:border-warm-forest/25",
                )}
              >
                <span className="relative">
                  <Image
                    src={CHILD_PHOTOS[index % CHILD_PHOTOS.length]}
                    alt=""
                    width={44}
                    height={44}
                    loading="lazy"
                    className="h-11 w-11 rounded-full object-cover ring-2 ring-white"
                  />
                  {selected ? (
                    <span className="absolute -bottom-0.5 -left-0.5 grid h-[18px] w-[18px] place-items-center rounded-full bg-warm-emerald text-white ring-2 ring-warm-card">
                      <Icon name="check" size={10} strokeWidth={3} />
                    </span>
                  ) : null}
                </span>
                <span className="mt-0.5 w-full truncate text-[12px] font-bold leading-5 text-warm-ink">
                  {child.full_name}
                </span>
                <span className="w-full truncate text-[11.5px] font-medium leading-4 text-warm-muted">
                  {child.level_name ?? "بلا مستوى"}
                </span>
                <span className="warm-pill mt-0.5 text-[11px]">
                  {child.lessons_completed}/{child.lessons_total} دروس
                </span>
              </button>
            </li>
          );
        })}

        <li className="w-[31%] min-w-[106px] shrink-0">
          <Link
            href="/parent/children"
            className="flex h-full min-h-[124px] w-full flex-col items-center justify-center gap-1.5 rounded-2xl border border-dashed border-warm-forest/30 px-2 py-3 text-center text-warm-forest transition hover:bg-warm-mint-soft focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-warm-forest"
          >
            <span className="grid h-9 w-9 place-items-center rounded-full bg-warm-mint-soft">
              <Icon name="user-plus" size={17} />
            </span>
            <span className="text-[11.5px] font-bold leading-4">إضافة طفل أو ربط</span>
          </Link>
        </li>
      </ul>
      <p className="mt-1.5 text-[11px] text-warm-muted/80">الصور تعبيرية بحسب ترتيب الأبناء.</p>
    </section>
  );
}
