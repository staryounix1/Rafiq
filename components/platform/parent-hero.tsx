"use client";

import Image from "next/image";
import Link from "next/link";
import { useEffect, useState } from "react";
import { Icon } from "@/components/icon";
import { Wordmark } from "@/components/logo";
import { useAuth } from "@/lib/auth/session";

function greetingFor(hour: number) {
  if (hour < 12) return "صباح الخير";
  if (hour < 18) return "مساء الخير";
  return "مساء الخير";
}

export function ParentHero({ alerts = 0 }: { alerts?: number }) {
  const { account } = useAuth();
  const [greeting, setGreeting] = useState("صباح الخير");
  const [today, setToday] = useState("");

  useEffect(() => {
    const now = new Date();
    setGreeting(greetingFor(now.getHours()));
    setToday(
      now.toLocaleDateString("ar", { weekday: "long", day: "numeric", month: "long" }),
    );
  }, []);

  const firstName = (account?.name ?? "").trim().split(/\s+/)[0] || "ولي الأمر";

  return (
    <header className="relative overflow-hidden bg-warm-forest text-warm-card">
      <div
        aria-hidden
        className="pointer-events-none absolute -left-16 -top-24 h-56 w-56 rounded-full bg-white/5"
      />
      <div className="relative px-4 pb-10 pt-4">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2.5">
            <Image
              src="/generated/parent-avatar.jpg"
              alt=""
              width={44}
              height={44}
              priority
              className="h-11 w-11 rounded-full object-cover ring-2 ring-white/25"
            />
            <Wordmark tone="light" />
          </div>
          <div className="flex items-center gap-2">
            <Link
              href="/parent/notifications"
              aria-label={alerts > 0 ? `الإشعارات، ${alerts} جديد` : "الإشعارات"}
              className="relative grid h-10 w-10 place-items-center rounded-full bg-white/10 text-warm-card transition hover:bg-white/15 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-warm-card"
            >
              <Icon name="bell" size={18} />
              {alerts > 0 ? (
                <span className="absolute -right-0.5 -top-0.5 grid h-[18px] min-w-[18px] place-items-center rounded-full bg-[#E5484D] px-1 text-[10px] font-bold leading-none text-white">
                  {alerts > 9 ? "9+" : alerts}
                </span>
              ) : null}
            </Link>
            <Link
              href="/parent/settings"
              aria-label="الإعدادات"
              className="grid h-10 w-10 place-items-center rounded-full bg-white/10 text-warm-card transition hover:bg-white/15 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-warm-card"
            >
              <Icon name="settings" size={18} />
            </Link>
          </div>
        </div>

        <div className="mt-5 text-right">
          <p className="min-h-[15px] text-[11.5px] font-medium text-white/90" suppressHydrationWarning>
            {today}
          </p>
          <h1 className="mt-1 font-display text-[23px] font-bold leading-tight">
            <span suppressHydrationWarning>{greeting}</span>، {firstName} 👋
          </h1>
          <p className="mt-1.5 text-[12.5px] leading-6 text-white/85">
            تابع تقدّم أبنائك وإنجازاتهم اليوم.
          </p>
        </div>
      </div>

      <svg
        aria-hidden
        viewBox="0 0 375 34"
        preserveAspectRatio="none"
        className="relative block h-[26px] w-full text-warm-bg"
      >
        <path d="M0 34h375V10C300 30 75 30 0 10v24Z" fill="currentColor" />
      </svg>
    </header>
  );
}
