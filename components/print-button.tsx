"use client";

import { Icon } from "./icon";

export function PrintButton({ label = "تحميل PDF" }: { label?: string }) {
  return (
    <button type="button" onClick={() => window.print()} className="btn-secondary w-full">
      <Icon name="download" size={16} />
      {label}
    </button>
  );
}
