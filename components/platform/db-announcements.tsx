"use client";

import { useEffect, useState } from "react";
import { Icon } from "@/components/icon";
import { supabase, supabaseConfigured } from "@/lib/supabase";

type Announcement = { id: string; title: string; body: string; sent_at: string };

export function DbAnnouncements({ role }: { role: "parents" | "students" | "teachers" }) {
  const [items, setItems] = useState<Announcement[]>([]);

  useEffect(() => {
    if (!supabaseConfigured) return;
    supabase.rpc("notifications_for", { p_role: role }).then(({ data }) => {
      if (data) setItems(data as Announcement[]);
    });
  }, [role]);

  if (!items.length) return null;

  return (
    <div className="mb-4 rounded-xl border border-brand-tint bg-brand-soft/60 p-3">
      <p className="mb-2 flex items-center gap-1.5 text-[12px] font-bold text-brand">
        <Icon name="megaphone" className="h-4 w-4" />
        إعلانات الإدارة
      </p>
      <ul className="space-y-2">
        {items.map((item) => (
          <li key={item.id} className="rounded-lg bg-white/80 px-3 py-2">
            <p className="text-[13px] font-bold text-ink">{item.title}</p>
            <p className="mt-0.5 text-[12px] leading-6 text-muted">{item.body}</p>
            <p className="mt-1 text-[10px] text-outline">{String(item.sent_at ?? "").slice(0, 10)}</p>
          </li>
        ))}
      </ul>
    </div>
  );
}
