"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { Icon } from "@/components/icon";
import { supabase, supabaseConfigured } from "@/lib/supabase";

type Announcement = { id: string; title: string; body: string; sent_at: string };

export function ParentAnnouncements() {
  const [items, setItems] = useState<Announcement[]>([]);

  useEffect(() => {
    if (!supabaseConfigured) return;
    void supabase.rpc("my_notifications").then(({ data }) => {
      if (data) setItems(data as Announcement[]);
    });
  }, []);

  if (!items.length) return null;

  return (
    <section aria-labelledby="parent-announcements-heading">
      <div className="mb-2.5 flex items-center justify-between">
        <h2
          id="parent-announcements-heading"
          className="font-display text-[15px] font-bold text-warm-ink"
        >
          إعلانات الإدارة
        </h2>
        <Link href="/parent/notifications" className="warm-link">
          كل الإعلانات
          <Icon name="chevron-left" size={14} />
        </Link>
      </div>
      <ul className="warm-card divide-y divide-warm-line overflow-hidden">
        {items.map((item) => (
          <li key={item.id} className="flex items-start gap-2.5 px-3.5 py-3">
            <span className="mt-0.5 grid h-8 w-8 shrink-0 place-items-center rounded-full bg-warm-mint-soft text-warm-forest">
              <Icon name="megaphone" size={15} />
            </span>
            <div className="min-w-0">
              <p className="text-[12.5px] font-bold leading-5 text-warm-ink">{item.title}</p>
              <p className="mt-0.5 line-clamp-2 text-[12px] leading-6 text-warm-muted">
                {item.body}
              </p>
              <p className="mt-0.5 text-[11.5px] text-warm-muted/80">
                {String(item.sent_at ?? "").slice(0, 10)}
              </p>
            </div>
          </li>
        ))}
      </ul>
    </section>
  );
}
