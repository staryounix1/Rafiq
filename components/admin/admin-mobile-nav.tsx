"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Icon } from "@/components/icon";
import { useAdmin } from "@/lib/admin/auth";

const items = [
  { href: "/admin", label: "الرئيسية", icon: "home" },
  { href: "/admin/analytics", label: "الإحصائيات", icon: "chart" },
  { href: "/admin/security", label: "الأمان", icon: "shield" },
  { href: "/admin/settings", label: "الإعدادات", icon: "settings" },
];

export function AdminMobileNav({ onMore }: { onMore: () => void }) {
  const pathname = usePathname().replace(/\/+$/, "") || "/";
  const { signOut } = useAdmin();

  return (
    <nav
      aria-label="تنقل لوحة التحكم"
      className="fixed inset-x-0 bottom-0 z-40 border-t border-white/10 bg-[#0B0F14]/95 pb-[env(safe-area-inset-bottom)] backdrop-blur-md lg:hidden"
    >
      <ul className="mx-auto flex max-w-md items-stretch justify-between px-2 py-1.5">
        {items.map((item) => {
          const active = pathname === item.href;
          return (
            <li key={item.href} className="flex-1">
              <Link
                href={item.href}
                aria-current={active ? "page" : undefined}
                className={`relative flex flex-col items-center gap-1 rounded-lg py-1.5 text-[10px] font-bold transition ${
                  active ? "text-emerald-300" : "text-exec-muted hover:text-exec-text"
                }`}
              >
                <Icon name={item.icon} className="h-5 w-5" />
                {item.label}
                {active ? (
                  <span className="absolute -bottom-[7px] h-[2px] w-10 rounded-full bg-gradient-to-l from-emerald-400 to-emerald-300 shadow-[0_0_12px_1px_rgba(16,185,129,0.65)]" />
                ) : null}
              </Link>
            </li>
          );
        })}
        <li className="flex-1">
          <button
            type="button"
            onClick={onMore}
            aria-label="فتح القائمة الكاملة"
            className="flex w-full flex-col items-center gap-1 rounded-lg py-1.5 text-[10px] font-bold text-exec-muted transition hover:text-exec-text"
          >
            <Icon name="list" className="h-5 w-5" />
            المزيد
          </button>
        </li>
        <li className="flex-1">
          <button
            type="button"
            onClick={() => void signOut()}
            aria-label="تسجيل الخروج"
            className="flex w-full flex-col items-center gap-1 rounded-lg py-1.5 text-[10px] font-bold text-red-300 transition hover:text-red-200"
          >
            <Icon name="logout" className="h-5 w-5" />
            خروج
          </button>
        </li>
      </ul>
    </nav>
  );
}
