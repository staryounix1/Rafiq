"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Icon } from "./icon";
import { useExplorerChromeActive } from "./explorer-nav";
import { navConfig } from "@/lib/nav";
import { cn } from "./ui";

export function BottomNav({ role }: { role: "parent" | "teacher" | "student" }) {
  const pathname = usePathname();
  const explorerChrome = useExplorerChromeActive();
  const items = navConfig[role];

  // Grades 4–6 screens bring their own tab bar; the shared one steps aside.
  if (role === "student" && explorerChrome) return null;

  return (
    <nav className="tabbar" aria-label="التنقل الرئيسي">
      <ul className="flex items-stretch justify-between px-2 sm:px-4">
        {items.map((item) => {
          const active =
            item.href === `/${role}`
              ? pathname === item.href
              : pathname === item.href || pathname.startsWith(item.href + "/");
          return (
            <li key={item.href} className="flex-1">
              <Link
                href={item.href}
                aria-current={active ? "page" : undefined}
                className={cn(
                  "relative flex min-h-[58px] flex-col items-center justify-center gap-1 rounded-lg px-1 pb-1.5 pt-2 text-[11px] font-bold transition",
                  active ? "text-brand" : "text-outline hover:text-muted",
                )}
              >
                <span
                  aria-hidden
                  className={cn(
                    "absolute inset-x-3 top-0 h-[3px] rounded-full bg-brand transition-opacity",
                    active ? "opacity-100" : "opacity-0",
                  )}
                />
                <span
                  className={cn(
                    "flex h-8 w-[52px] items-center justify-center rounded-full transition",
                    active ? "bg-brand-soft" : "",
                  )}
                >
                  <Icon name={item.icon} size={19} strokeWidth={active ? 2.2 : 1.8} />
                </span>
                <span className="max-w-full truncate leading-none">{item.label}</span>
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
