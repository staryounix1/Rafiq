"use client";

import { useState } from "react";
import { Icon } from "./icon";

export function CopyCode({ code }: { code: string }) {
  const [copied, setCopied] = useState(false);
  return (
    <div className="flex items-center gap-2 rounded-lg border border-dashed border-brand/30 bg-brand-soft/60 px-3 py-2.5">
      <Icon name="qr" size={18} className="text-brand" />
      <span className="flex-1 font-display text-[18px] font-semibold tracking-[0.2em] text-brand" dir="ltr">
        {code}
      </span>
      <button
        type="button"
        onClick={async () => {
          try {
            await navigator.clipboard.writeText(code);
          } catch {
            /* clipboard غير متاح */
          }
          setCopied(true);
          window.setTimeout(() => setCopied(false), 1800);
        }}
        className="flex h-9 items-center gap-1.5 rounded-full bg-white px-3 text-[11px] font-bold text-brand shadow-card"
      >
        <Icon name={copied ? "check" : "file"} size={13} />
        {copied ? "تم النسخ" : "نسخ"}
      </button>
    </div>
  );
}
