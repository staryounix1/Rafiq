"use client";

import { useEffect, useState } from "react";
import { Icon } from "@/components/icon";
import { supabase, supabaseConfigured } from "@/lib/supabase";

type Child = {
  id: string;
  full_name: string;
  status: string;
  invite_code: string;
  points: number;
  level_name: string | null;
  last_active_at: string | null;
};

export function LinkedChildren() {
  const [children, setChildren] = useState<Child[]>([]);
  const [state, setState] = useState<"loading" | "ready" | "empty" | "error">("loading");

  useEffect(() => {
    if (!supabaseConfigured) {
      setState("empty");
      return;
    }
    let email = "";
    try {
      email = window.localStorage.getItem("rafiq.parent.handle") ?? "";
    } catch {
      /* ignore */
    }
    if (!email) {
      setState("empty");
      return;
    }
    supabase
      .rpc("children_for_parent", { p_email: email })
      .then(({ data, error }) => {
        if (error) {
          setState("error");
          return;
        }
        const rows = (data ?? []) as Child[];
        setChildren(rows);
        setState(rows.length ? "ready" : "empty");
      });
  }, []);

  if (state === "loading") return <p className="text-[12px] text-outline">جارٍ تحميل الحسابات المرتبطة…</p>;
  if (state === "empty")
    return (
      <p className="text-[12.5px] leading-6 text-muted">
        لا توجد حسابات أطفال مرتبطة بهذا البريد في قاعدة البيانات. يربطها المشرف من لوحة «الأطفال والتلاميذ»، أو تُضاف تلقائيًا عند قبول الدعوة.
      </p>
    );
  if (state === "error")
    return <p className="text-[12px] text-danger-ink">تعذّر جلب الحسابات المرتبطة الآن.</p>;

  return (
    <div className="space-y-2">
      {children.map((child) => (
        <div key={child.id} className="flex flex-wrap items-center gap-3 rounded-lg border border-surface-high px-3 py-2.5">
          <span className="flex h-9 w-9 items-center justify-center rounded-full bg-brand-soft font-display text-[13px] font-bold text-brand">
            {child.full_name.slice(0, 1)}
          </span>
          <div className="min-w-0 flex-1">
            <p className="text-[13px] font-bold text-ink">{child.full_name}</p>
            <p className="text-[11px] text-outline">
              {child.level_name ?? "بلا مستوى"} · رمز <span dir="ltr">{child.invite_code}</span> · {child.points} نقطة
            </p>
          </div>
          <span
            className={`rounded-full px-2 py-0.5 text-[11px] font-bold ${
              child.status === "active" ? "bg-success-soft text-success-ink" : "bg-danger-soft text-danger-ink"
            }`}
          >
            {child.status === "active" ? (
              <span className="inline-flex items-center gap-1">
                <Icon name="check-circle" className="h-3 w-3" /> نشط
              </span>
            ) : (
              "موقوف"
            )}
          </span>
        </div>
      ))}
      {children.some((c) => c.status !== "active") ? (
        <p className="text-[11px] leading-6 text-danger-ink">
          الحساب الموقوف لا يستطيع الدخول إلى منصة التلميذ إلى أن تعيد الإدارة تفعيله.
        </p>
      ) : null}
      <p className="text-[11px] text-outline">
        هذه القائمة تتبع لوحة الإدارة مباشرة: أي ربط أو تعطيل يظهر هنا فور تحديث الصفحة.
      </p>
    </div>
  );
}
