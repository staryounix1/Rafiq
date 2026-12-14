"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Icon } from "./icon";
import { useExplorerChromeActive } from "./explorer-nav";
import { navConfig } from "@/lib/nav";
import { cn } from "./ui";

export function BottomNav({
  role,
  variant = "default",
  activeHref,
}: {
  role: "parent" | "teacher" | "student";
  variant?: "default" | "warm";
  activeHref?: string;
}) {
  const pathname = usePathname();
  const currentPath = activeHref ?? pathname;
  const explorerChrome = useExplorerChromeActive();
  const items = navConfig[role];
  const warm = variant === "warm";

  // Grades 4–6 screens bring their own tab bar; the shared one steps aside.
  if (role === "student" && explorerChrome) return null;

  return (
    <nav className={cn("tabbar", warm && "tabbar-warm")} aria-label="التنقل الرئيسي">
      <ul className={cn("flex items-stretch justify-between", warm ? "px-2 py-1" : "px-2 sm:px-4")}>
        {items.map((item) => {
          const active =
            item.href === `/${role}`
              ? currentPath === item.href
              : currentPath === item.href || currentPath.startsWith(item.href + "/");
          return (
            <li key={item.href} className="flex-1">
              <Link
                href={item.href}
                aria-current={active ? "page" : undefined}
                className={cn(
                  "relative flex min-h-[58px] flex-col items-center justify-center gap-1 px-1 pb-1.5 pt-2 text-[11px] font-bold transition",
                  warm ? "rounded-2xl" : "rounded-lg",
                  warm
                    ? active
                      ? "bg-[#F6EFDD] text-warm-deep"
                      : "text-[#CFE6DA] hover:bg-white/5 hover:text-white"
                    : active
                      ? "text-brand"
                      : "text-outline hover:text-muted",
                )}
              >
                <span
                  aria-hidden
                  className={cn(
                    "absolute inset-x-3 top-0 h-[3px] rounded-full bg-brand transition-opacity",
                    warm ? "hidden" : active ? "opacity-100" : "opacity-0",
                  )}
                />
                <span
                  className={cn(
                    "flex h-8 w-[52px] items-center justify-center rounded-full transition",
                    warm ? "" : active ? "bg-brand-soft" : "",
                  )}
                >
                  <Icon
                    name={item.icon}
                    size={19}
                    strokeWidth={active ? 2.2 : 1.8}
                    className={warm && active ? "text-warm-gold" : undefined}
                  />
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
