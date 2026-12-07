"use client";

import { useAppConfig } from "@/lib/app-config";
import { Icon } from "@/components/icon";

export function MaintenanceBanner() {
  const { maintenance } = useAppConfig();
  if (!maintenance) return null;

  const tone =
    maintenance.severity === "critical"
      ? "bg-danger-soft text-danger-ink border-danger-soft"
      : maintenance.severity === "warning"
        ? "bg-amber-soft text-amber-deep border-amber-soft"
        : "bg-brand-soft text-brand border-brand-tint";

  return (
    <div className={`border-b px-4 py-2 ${tone}`} role="status">
      <div className="mx-auto flex max-w-[1100px] items-start gap-2 text-[12px] leading-6">
        <Icon name="warning" className="mt-1 h-4 w-4 shrink-0" />
        <p>
          <span className="font-bold">{maintenance.title}</span>
          {maintenance.body ? <span> — {maintenance.body}</span> : null}
        </p>
      </div>
    </div>
  );
}
