"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useSyncExternalStore } from "react";
import { Icon } from "@/components/icon";
import { cn } from "@/components/ui";

// The explorer tab bar replaces the shared `BottomNav` for grades 4–6. The
// explorer screens mount it (or call `useExplorerChrome()` when the screen is
// full-canvas, like the station and the quiz), and `BottomNav` steps aside
// while any of them is on screen — no extra data fetch is involved.

let activeScreens = 0;
const listeners = new Set<() => void>();

function emit() {
  for (const listener of listeners) listener();
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

function isActive() {
  return activeScreens > 0;
}

/** Hides the shared bottom nav while an explorer screen (or the tab bar) is mounted. */
export function useExplorerChrome() {
  useEffect(() => {
    activeScreens += 1;
    emit();
    return () => {
      activeScreens = Math.max(0, activeScreens - 1);
      emit();
    };
  }, []);
}

export function useExplorerChromeActive() {
  return useSyncExternalStore(subscribe, isActive, () => false);
}

const TABS = [
  { href: "/student", label: "الرئيسية", icon: "home" },
  { href: "/student/lessons", label: "الدروس", icon: "book-open" },
  { href: "/student/achievements", label: "دوري التحدي", icon: "trophy" },
  { href: "/student/profile", label: "ملفي", icon: "user" },
] as const;

function tabActive(pathname: string, href: string) {
  if (href === "/student") return pathname === "/student";
  if (href === "/student/lessons") return pathname.startsWith("/student/lessons");
  return pathname.startsWith(href);
}

export function ExplorerNav() {
  const pathname = usePathname() ?? "/student";
  useExplorerChrome();

  return (
    <nav
      aria-label="تنقل المستكشف"
      className="fixed inset-x-0 bottom-0 z-40 border-t border-[color:var(--ex-line)] bg-[rgba(6,39,48,0.88)] px-2 pt-1.5 backdrop-blur-xl"
      style={{ paddingBottom: "max(0.5rem, env(safe-area-inset-bottom))" }}
    >
      <ul className="mx-auto flex max-w-[560px] items-stretch justify-between gap-1">
        {TABS.map((tab) => {
          const on = tabActive(pathname, tab.href);
          return (
            <li key={tab.href} className="flex-1">
              <Link
                href={tab.href}
                aria-current={on ? "page" : undefined}
                className={cn(
                  "flex min-h-[58px] flex-col items-center justify-center gap-1 rounded-2xl px-1 text-[10.5px] font-bold transition focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[color:var(--ex-gold-bright)]",
                  on ? "text-[color:var(--ex-gold-ink)]" : "text-[color:var(--ex-muted)] hover:text-white",
                )}
              >
                <span
                  className={cn(
                    "flex h-9 w-[52px] items-center justify-center rounded-2xl transition",
                    on ? "ex-gold" : "bg-white/[0.06] ring-1 ring-white/10",
                  )}
                >
                  <Icon name={tab.icon} size={19} />
                </span>
                <span className="leading-none">{tab.label}</span>
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
