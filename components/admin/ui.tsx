"use client";

import { useEffect, useId, useRef, useState } from "react";
import { Icon } from "@/components/icon";

export function PageHead({
  title,
  sub,
  action,
}: {
  title: string;
  sub?: string;
  action?: React.ReactNode;
}) {
  return (
    <header className="flex flex-wrap items-end justify-between gap-3 border-b border-surface-high pb-4">
      <div>
        <h1 className="font-display text-[24px] font-bold leading-tight text-ink">{title}</h1>
        {sub ? <p className="mt-1 text-[13px] text-outline">{sub}</p> : null}
      </div>
      {action}
    </header>
  );
}

export function Panel({
  title,
  desc,
  action,
  children,
  className = "",
}: {
  title?: string;
  desc?: string;
  action?: React.ReactNode;
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <section className={`rounded-xl border border-surface-high bg-white ${className}`}>
      {title ? (
        <header className="flex flex-wrap items-center justify-between gap-2 border-b border-surface-high px-4 py-3">
          <div>
            <h2 className="text-[15px] font-bold text-ink">{title}</h2>
            {desc ? <p className="text-[12px] text-outline">{desc}</p> : null}
          </div>
          {action}
        </header>
      ) : null}
      {children}
    </section>
  );
}

export function StatusPill({ status }: { status: "draft" | "ai_draft" | "in_review" | "approved" | "published" | "hidden" | "archived" | "active" | "off" }) {
  const map = {
    draft: ["مسودة", "bg-amber-soft text-amber-deep"],
    ai_draft: ["مسودة آلية", "bg-amber-soft text-amber-ink"],
    in_review: ["قيد المراجعة", "bg-info-soft text-info"],
    approved: ["معتمد", "bg-brand-soft text-brand"],
    published: ["منشور", "bg-success-soft text-success-ink"],
    hidden: ["مخفي", "bg-surface-high text-muted"],
    archived: ["مؤرشف", "bg-surface-high text-outline"],
    active: ["مفعّل", "bg-success-soft text-success-ink"],
    off: ["موقوف", "bg-surface-high text-outline"],
  } as const;
  const [label, cls] = map[status];
  return <span className={`inline-flex items-center rounded-full px-2 py-0.5 text-[11px] font-bold ${cls}`}>{label}</span>;
}

export function Btn({
  variant = "primary",
  icon,
  children,
  className = "",
  ...props
}: React.ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: "primary" | "secondary" | "ghost" | "danger" | "coral";
  icon?: string;
}) {
  const styles = {
    primary: "bg-brand text-white hover:bg-brand-mid",
    secondary: "border border-brand bg-white text-brand hover:bg-brand-soft",
    ghost: "border border-surface-high bg-white text-muted hover:border-brand-tint hover:text-brand",
    danger: "bg-danger text-white hover:bg-danger-ink",
    coral: "bg-[#C0472F] text-white hover:bg-[#9E3A27]",
  }[variant];
  return (
    <button
      type="button"
      className={`inline-flex min-h-[40px] items-center justify-center gap-1.5 rounded-md px-3.5 text-[13px] font-bold transition disabled:pointer-events-none disabled:opacity-50 ${styles} ${className}`}
      {...props}
    >
      {icon ? <Icon name={icon} className="h-4 w-4" /> : null}
      {children}
    </button>
  );
}

export function Field({
  label,
  hint,
  error,
  children,
  className = "",
}: {
  label: string;
  hint?: string;
  error?: string;
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <label className={`block ${className}`}>
      <span className="mb-1.5 block text-[12px] font-bold text-muted">{label}</span>
      {children}
      {error ? <span className="mt-1 block text-[12px] text-danger">{error}</span> : hint ? <span className="mt-1 block text-[11px] text-outline">{hint}</span> : null}
    </label>
  );
}

export const inputClass =
  "block w-full rounded-md border border-line bg-white px-3 py-2.5 text-[14px] text-ink placeholder:text-outline focus:border-brand focus:outline-none focus:ring-2 focus:ring-brand/15 disabled:bg-surface-low";

export type UnitSelectGroup = {
  key: string;
  label: string;
  units: { id: string; label: string; path: string }[];
};

export function UnitSelect({
  groups,
  value,
  onChange,
  ariaLabel,
  placeholder = "— اختر الوحدة —",
  showPath = true,
  disabled,
  className = "",
}: {
  groups: UnitSelectGroup[];
  value: string;
  onChange: (value: string) => void;
  ariaLabel: string;
  placeholder?: string;
  showPath?: boolean;
  disabled?: boolean;
  className?: string;
}) {
  const chosen = groups.flatMap((g) => g.units).find((u) => u.id === value);
  return (
    <div className={className}>
      <select
        value={value}
        onChange={(e) => onChange(e.target.value)}
        aria-label={ariaLabel}
        disabled={disabled}
        className={inputClass}
      >
        <option value="">{placeholder}</option>
        {groups.map((group) => (
          <optgroup key={group.key} label={group.label}>
            {group.units.map((unit) => (
              <option key={unit.id} value={unit.id}>
                {unit.label}
              </option>
            ))}
          </optgroup>
        ))}
      </select>
      {showPath ? (
        <span className="mt-1 block min-h-[16px] text-[11px] leading-4 text-outline">{chosen ? chosen.path : "المسار الكامل للمستوى والمادة والوحدة يظهر هنا بعد الاختيار."}</span>
      ) : null}
    </div>
  );
}

export function Toggle({ checked, onChange, label }: { checked: boolean; onChange: (v: boolean) => void; label: string }) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      onClick={() => onChange(!checked)}
      className="inline-flex items-center gap-2 text-[12px] font-bold text-muted"
    >
      <span className={`relative h-5 w-9 rounded-full transition ${checked ? "bg-brand" : "bg-surface-high"}`}>
        <span className={`absolute top-0.5 h-4 w-4 rounded-full bg-white shadow transition-all ${checked ? "right-0.5" : "right-4.5"}`} style={{ right: checked ? 2 : 18 }} />
      </span>
      {label}
    </button>
  );
}

export function Modal({
  open,
  title,
  onClose,
  children,
  footer,
  wide,
}: {
  open: boolean;
  title: string;
  onClose: () => void;
  children: React.ReactNode;
  footer?: React.ReactNode;
  wide?: boolean;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const headingId = useId();

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
      if (e.key === "Tab" && ref.current) {
        const nodes = ref.current.querySelectorAll<HTMLElement>('button,[href],input,select,textarea,[tabindex]:not([tabindex="-1"])');
        if (!nodes.length) return;
        const first = nodes[0];
        const last = nodes[nodes.length - 1];
        if (e.shiftKey && document.activeElement === first) {
          e.preventDefault();
          last.focus();
        } else if (!e.shiftKey && document.activeElement === last) {
          e.preventDefault();
          first.focus();
        }
      }
    };
    document.addEventListener("keydown", onKey);
    document.body.style.overflow = "hidden";
    return () => {
      document.removeEventListener("keydown", onKey);
      document.body.style.overflow = "";
    };
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-ink/45 p-0 sm:items-center sm:p-6" role="presentation" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div
        ref={ref}
        role="dialog"
        aria-modal="true"
        aria-labelledby={headingId}
        className={`max-h-[92dvh] w-full overflow-y-auto rounded-t-xl bg-white p-5 shadow-float sm:rounded-xl ${wide ? "sm:max-w-3xl" : "sm:max-w-lg"}`}
      >
        <div className="mb-4 flex items-center justify-between">
          <h2 id={headingId} className="font-display text-[18px] font-bold text-ink">
            {title}
          </h2>
          <button type="button" onClick={onClose} aria-label="إغلاق" className="rounded-md p-1.5 text-outline hover:bg-surface-low hover:text-ink">
            <Icon name="x" className="h-5 w-5" />
          </button>
        </div>
        {children}
        {footer ? <div className="mt-5 flex flex-wrap justify-end gap-2 border-t border-surface-high pt-4">{footer}</div> : null}
      </div>
    </div>
  );
}

export function EmptyState({ icon = "inbox", title, desc, action }: { icon?: string; title: string; desc?: string; action?: React.ReactNode }) {
  return (
    <div className="flex flex-col items-center gap-2 px-4 py-12 text-center">
      <span className="flex h-12 w-12 items-center justify-center rounded-full bg-surface-low text-outline">
        <Icon name={icon} className="h-6 w-6" />
      </span>
      <p className="text-[15px] font-bold text-ink">{title}</p>
      {desc ? <p className="max-w-sm text-[13px] text-outline">{desc}</p> : null}
      {action}
    </div>
  );
}

export function Notice({ tone = "info", children }: { tone?: "info" | "error" | "success"; children: React.ReactNode }) {
  const cls = {
    info: "border-brand-tint bg-brand-soft text-brand",
    error: "border-danger-soft bg-danger-soft/50 text-danger-ink",
    success: "border-success-soft bg-success-soft/60 text-success-ink",
  }[tone];
  return <div className={`rounded-md border px-3 py-2 text-[13px] leading-6 ${cls}`}>{children}</div>;
}

export function Spinner({ label = "جارٍ التحميل…" }: { label?: string }) {
  return (
    <div className="flex items-center justify-center gap-2 py-10 text-[13px] text-outline" role="status">
      <span className="h-4 w-4 animate-spin rounded-full border-2 border-brand-tint border-t-brand" />
      {label}
    </div>
  );
}

export function Confirm({
  open,
  title,
  body,
  confirmLabel = "حذف",
  onCancel,
  onConfirm,
  busy,
}: {
  open: boolean;
  title: string;
  body: React.ReactNode;
  confirmLabel?: string;
  onCancel: () => void;
  onConfirm: () => void;
  busy?: boolean;
}) {
  return (
    <Modal
      open={open}
      title={title}
      onClose={onCancel}
      footer={
        <>
          <Btn variant="ghost" onClick={onCancel} disabled={busy}>
            إلغاء
          </Btn>
          <Btn variant="danger" onClick={onConfirm} disabled={busy}>
            {busy ? "جارٍ التنفيذ…" : confirmLabel}
          </Btn>
        </>
      }
    >
      <div className="text-[14px] leading-7 text-muted">{body}</div>
    </Modal>
  );
}

export function useSavedFlash() {
  const [saved, setSaved] = useState(false);
  useEffect(() => {
    if (!saved) return;
    const t = setTimeout(() => setSaved(false), 2200);
    return () => clearTimeout(t);
  }, [saved]);
  return { saved, flash: () => setSaved(true) };
}
