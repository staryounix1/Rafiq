"use client";

import { Icon } from "@/components/icon";
import { TopBar } from "@/components/top-bar";
import { Screen, SectionHead } from "@/components/ui";
import { LinkedChildren } from "@/components/platform/linked-children";
import { useAuth } from "@/lib/auth/session";

export default function ParentChildrenPage() {
  const { account } = useAuth();
  const firstName = account?.name?.split(" ")[0] ?? "ولي الأمر";

  return (
    <Screen>
      <TopBar
        title="الأبناء"
        sub="حساب واحد لكل أفراد الأسرة"
        back="/parent"
        action={
          <span className="flex h-10 w-10 items-center justify-center rounded-full bg-brand-soft text-brand">
            <Icon name="users" size={19} />
          </span>
        }
      />
      <main className="flex-1 px-5 pb-8 pt-4">
        <div className="rounded-xl bg-brand px-4 py-4 text-white">
          <div className="flex items-center gap-3">
            <span className="flex h-9 w-9 items-center justify-center rounded-full bg-white/15 font-display text-[13px] font-semibold">
              {firstName.slice(0, 1)}
            </span>
            <div className="min-w-0 flex-1">
              <p className="font-display text-[15px] font-semibold">حساب {firstName}</p>
              <p className="truncate text-[11px] text-white/80" dir="ltr">
                {account?.email ?? ""}
              </p>
            </div>
          </div>
        </div>

        <SectionHead title="الأبناء وحساباتهم" action="بيانات حقيقية" />
        <LinkedChildren />
      </main>
    </Screen>
  );
}
