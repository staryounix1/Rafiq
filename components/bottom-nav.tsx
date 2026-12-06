"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Icon } from "./icon";
import { navConfig } from "@/lib/nav";
import { cn } from "./ui";

export function BottomNav({ role }: { role: "parent" | "teacher" | "student" }) {
  const pathname = usePathname();
  const items = navConfig[role];

  return (
    <nav className="tabbar" aria-label="التنقل الرئيسي">
      <ul className="mx-auto flex max-w-[440px] items-stretch justify-between px-2">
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
                  "group flex flex-col items-center gap-1 py-2.5 text-[10.5px] font-bold transition",
                  active ? "text-brand" : "text-outline hover:text-muted",
                )}
              >
                <span
                  className={cn(
                    "flex h-7 w-12 items-center justify-center rounded-full transition",
                    active ? "bg-brand-soft" : "group-hover:bg-surface-mid",
                  )}
                >
                  <Icon name={item.icon} size={19} strokeWidth={active ? 2.2 : 1.8} />
                </span>
                {item.label}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
