"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";

const PRESSES_REQUIRED = 5;
const WINDOW_MS = 4000;

export function VolumeGate() {
  const router = useRouter();

  useEffect(() => {
    let presses = 0;
    let firstPress = 0;
    let startedAt = Date.now();
    let disposed = false;
    let remove: (() => void) | undefined;

    (async () => {
      try {
        const core = await import("@capacitor/core");
        if (!core.Capacitor.isNativePlatform()) return;
        if (!core.Capacitor.isPluginAvailable("VolumeKey")) return;

        const plugin = core.registerPlugin<{
          addListener: (
            event: "volumeUp",
            cb: () => void,
          ) => Promise<{ remove: () => Promise<void> }> | { remove: () => Promise<void> };
        }>("VolumeKey");

        const handle = plugin.addListener("volumeUp", () => {
          if (disposed) return;
          const now = Date.now();
          if (now - startedAt > WINDOW_MS) return;
          if (!firstPress) firstPress = now;
          presses += 1;
          if (presses >= PRESSES_REQUIRED && now - firstPress <= WINDOW_MS) {
            presses = 0;
            firstPress = 0;
            router.push("/admin/gate");
          }
        });

        const listener = await Promise.resolve(handle);
        remove = () => {
          void listener.remove();
        };
      } catch {
        /* plugin absent: web build keeps working */
      }
    })();

    startedAt = Date.now();
    return () => {
      disposed = true;
      remove?.();
    };
  }, [router]);

  return null;
}
