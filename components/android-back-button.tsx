"use client";

import { useEffect, useRef } from "react";
import { usePathname, useRouter } from "next/navigation";

const HOME = "/";

export function AndroidBackButton() {
  const router = useRouter();
  const pathname = usePathname();
  const current = useRef(pathname);

  useEffect(() => {
    current.current = pathname;
  }, [pathname]);

  useEffect(() => {
    let disposed = false;
    let listener: { remove: () => Promise<void> } | undefined;

    (async () => {
      try {
        const core = await import("@capacitor/core");
        if (!core.Capacitor.isNativePlatform()) return;
        const { App } = await import("@capacitor/app");

        const handle = await App.addListener("backButton", ({ canGoBack }) => {
          if (current.current === HOME) {
            void App.exitApp();
            return;
          }
          if (canGoBack) {
            window.history.back();
            return;
          }
          router.replace(HOME);
        });

        listener = handle;
        if (disposed) void handle.remove();
      } catch {
        /* plugin absent: web build keeps working */
      }
    })();

    return () => {
      disposed = true;
      if (listener) void listener.remove();
    };
  }, [router]);

  return null;
}
