"use client";

import { useRef } from "react";
import { useRouter } from "next/navigation";

export function VersionLine({ text }: { text: string }) {
  const taps = useRef<number[]>([]);
  const router = useRouter();

  function onTap() {
    const now = Date.now();
    taps.current = [...taps.current.filter((t) => now - t < 3000), now];
    if (taps.current.length >= 5) {
      taps.current = [];
      router.push("/admin/gate");
    }
  }

  return (
    <p
      onClick={onTap}
      className="mt-7 select-none text-center text-[10.5px] leading-5 text-outline"
      title="رفيق"
    >
      {text}
    </p>
  );
}
