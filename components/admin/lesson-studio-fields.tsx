"use client";

import { useId } from "react";
import type { KeyboardEvent, ReactNode } from "react";
import { Icon } from "@/components/icon";

export function StudioField({
  label,
  hint,
  icon,
  htmlFor,
  className,
  children,
}: {
  label: string;
  hint?: string;
  icon?: string;
  htmlFor?: string;
  className?: string;
  children: ReactNode;
}) {
  return (
    <div className={className}>
      <label htmlFor={htmlFor} className="mb-1.5 flex items-center gap-1.5 text-[11.5px] font-medium text-slate-400">
        {icon ? <Icon name={icon} size={13} className="text-slate-500" /> : null}
        <span>{label}</span>
      </label>
      {children}
      {hint ? <p className="mt-1 text-[10.5px] leading-4 text-slate-500">{hint}</p> : null}
    </div>
  );
}

export function StudioSelect({
  value,
  onChange,
  options,
  placeholder,
  disabled,
  label,
}: {
  value: string;
  onChange: (value: string) => void;
  options: { value: string; label: string }[];
  placeholder: string;
  disabled?: boolean;
  label: string;
}) {
  const id = useId();
  const empty = !value;
  return (
    <div className="relative">
      <select
        id={id}
        aria-label={label}
        className={`studio-input ${empty ? "text-slate-400" : ""}`}
        value={value}
        disabled={disabled || options.length === 0}
        onChange={(event) => onChange(event.target.value)}
      >
        <option value="">{options.length === 0 && !disabled ? "لا توجد عناصر" : placeholder}</option>
        {options.map((option) => (
          <option key={option.value} value={option.value}>
            {option.label}
          </option>
        ))}
      </select>
      <Icon
        name="chevron-down"
        size={15}
        className="pointer-events-none absolute inset-y-0 start-3 my-auto text-slate-500"
      />
    </div>
  );
}

export function StudioInput({
  value,
  onChange,
  placeholder,
  label,
  icon,
  type = "text",
  disabled,
  className,
  onBlur,
}: {
  value: string | number;
  onChange: (value: string) => void;
  placeholder?: string;
  label: string;
  icon?: string;
  type?: string;
  disabled?: boolean;
  className?: string;
  onBlur?: () => void;
}) {
  const id = useId();
  return (
    <div className={`relative ${icon ? "" : ""}`}>
      <input
        id={id}
        aria-label={label}
        type={type}
        className={`studio-input ${icon ? "pe-10" : ""} ${className ?? ""}`}
        value={value}
        placeholder={placeholder}
        disabled={disabled}
        onBlur={onBlur}
        onChange={(event) => onChange(event.target.value)}
      />
      {icon ? (
        <Icon name={icon} size={15} className="pointer-events-none absolute inset-y-0 end-3 my-auto text-slate-500" />
      ) : null}
    </div>
  );
}

export type StudioTab = { key: string; label: string; icon?: string };

export function StudioTabs({
  tabs,
  active,
  onChange,
  label,
}: {
  tabs: StudioTab[];
  active: string;
  onChange: (key: string) => void;
  label: string;
}) {
  function onKeyDown(event: KeyboardEvent<HTMLDivElement>) {
    if (event.key !== "ArrowLeft" && event.key !== "ArrowRight") return;
    event.preventDefault();
    const index = tabs.findIndex((tab) => tab.key === active);
    const step = event.key === "ArrowLeft" ? 1 : -1;
    const next = tabs[(index + step + tabs.length) % tabs.length];
    onChange(next.key);
  }

  return (
    <div
      role="tablist"
      aria-label={label}
      onKeyDown={onKeyDown}
      className="studio-scroll flex flex-wrap items-center gap-x-5 gap-y-1 border-b border-white/10 px-1"
    >
      {tabs.map((tab) => (
        <button
          key={tab.key}
          type="button"
          role="tab"
          id={`studio-tab-${tab.key}`}
          aria-selected={active === tab.key}
          aria-controls={`studio-panel-${tab.key}`}
          tabIndex={active === tab.key ? 0 : -1}
          onClick={() => onChange(tab.key)}
          className="studio-tab inline-flex shrink-0 items-center gap-1.5"
        >
          {tab.icon ? <Icon name={tab.icon} size={13} /> : null}
          {tab.label}
        </button>
      ))}
    </div>
  );
}

export function IconAction({
  icon,
  label,
  onClick,
  tone = "muted",
  disabled,
}: {
  icon: string;
  label: string;
  onClick: () => void;
  tone?: "muted" | "danger";
  disabled?: boolean;
}) {
  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      disabled={disabled}
      onClick={onClick}
      className={`inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-white/10 transition hover:border-white/25 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-400/60 disabled:opacity-40 ${
        tone === "danger" ? "text-rose-300/80 hover:text-rose-200" : "text-slate-400 hover:text-slate-100"
      }`}
    >
      <Icon name={icon} size={16} />
    </button>
  );
}

export function GhostButton({
  icon,
  onClick,
  children,
  disabled,
  className,
}: {
  icon?: string;
  onClick: () => void;
  children: ReactNode;
  disabled?: boolean;
  className?: string;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      className={`inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl border border-white/10 px-4 text-[12.5px] font-medium text-slate-300 transition hover:border-white/25 hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-400/60 disabled:opacity-40 ${className ?? ""}`}
    >
      {icon ? <Icon name={icon} size={15} /> : null}
      {children}
    </button>
  );
}

export function GhostTone({ children }: { children: ReactNode }) {
  return <span className="text-[10.5px] text-slate-500">{children}</span>;
}
