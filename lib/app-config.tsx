"use client";

import { createContext, useContext, useEffect, useMemo, useState } from "react";
import { supabase, supabaseConfigured } from "@/lib/supabase";

export type Maintenance = { id: string; title: string; body: string | null; severity: "info" | "warning" | "critical" };
export type Release = { version: string; notes: string | null };

export type AppConfig = {
  name: string;
  tagline: string;
  supportEmail: string;
  locale: string;
  direction: "rtl" | "ltr";
  pointsPerLesson: number;
  passPercent: number;
  flags: Record<string, boolean>;
  maintenance: Maintenance | null;
  version: Release | null;
};

const fallback: AppConfig = {
  name: "رفيق",
  tagline: "رفيق دربك في التعلّم",
  supportEmail: "support@rafiq.ma",
  locale: "ar",
  direction: "rtl",
  pointsPerLesson: 10,
  passPercent: 60,
  flags: {},
  maintenance: null,
  version: null,
};

const AppConfigContext = createContext<AppConfig>(fallback);

function clean(value: unknown, fallbackValue: string): string {
  return typeof value === "string" && value.trim() ? value : fallbackValue;
}

export function AppConfigProvider({ children }: { children: React.ReactNode }) {
  const [config, setConfig] = useState<AppConfig>(fallback);

  useEffect(() => {
    if (!supabaseConfigured) return;
    // Design-check pages render offline fixtures; skip live config fetches there.
    if (typeof window !== "undefined" && /-check\/?$/.test(window.location.pathname)) return;
    let alive = true;

    (async () => {
      const [settings, flags, maintenance, versions, locales] = await Promise.all([
        supabase.from("app_settings").select("key,value"),
        supabase.from("feature_flags").select("key,enabled"),
        supabase
          .from("maintenance_messages")
          .select("id,title,body,severity")
          .order("created_at", { ascending: false })
          .limit(1)
          .maybeSingle(),
        supabase.from("app_versions").select("version,notes").eq("status", "live").order("released_at", { ascending: false }).limit(1).maybeSingle(),
        supabase.from("locales").select("code,direction").eq("is_default", true).maybeSingle(),
      ]);

      if (!alive) return;
      const map = new Map<string, any>();
      (settings.data ?? []).forEach((row: any) => map.set(row.key, row.value));

      const locale = clean(locales.data?.code, fallback.locale);
      const direction = (locales.data?.direction as "rtl" | "ltr") ?? fallback.direction;

      setConfig({
        name: clean(map.get("app.name"), fallback.name),
        tagline: clean(map.get("app.tagline"), fallback.tagline),
        supportEmail: clean(map.get("app.support_email"), fallback.supportEmail),
        locale,
        direction,
        pointsPerLesson: Number(map.get("points.per_lesson") ?? fallback.pointsPerLesson) || fallback.pointsPerLesson,
        passPercent: Number(map.get("points.pass_percent") ?? fallback.passPercent) || fallback.passPercent,
        flags: Object.fromEntries((flags.data ?? []).map((f: any) => [f.key, Boolean(f.enabled)])),
        maintenance: (maintenance.data as Maintenance | null) ?? null,
        version: (versions.data as Release | null) ?? null,
      });
    })();

    const report = (message: string, details: Record<string, unknown>) => {
      void supabase.rpc("report_app_error", {
        p_source: "web",
        p_message: message,
        p_details: details,
        p_severity: "error",
        p_platform: "web",
      });
    };
    const onError = (event: ErrorEvent) => report(event.message, { file: event.filename, line: event.lineno });
    const onRejection = (event: PromiseRejectionEvent) =>
      report(String((event.reason as any)?.message ?? event.reason ?? "unhandled rejection"), {});

    window.addEventListener("error", onError);
    window.addEventListener("unhandledrejection", onRejection);
    void supabase.rpc("log_usage", { p_event: "app_open", p_user_type: "guest" });

    return () => {
      alive = false;
      window.removeEventListener("error", onError);
      window.removeEventListener("unhandledrejection", onRejection);
    };
  }, []);

  useEffect(() => {
    document.documentElement.lang = config.locale;
    document.documentElement.dir = config.direction;
  }, [config.locale, config.direction]);

  const value = useMemo(() => config, [config]);

  return <AppConfigContext.Provider value={value}>{children}</AppConfigContext.Provider>;
}

export function useAppConfig() {
  return useContext(AppConfigContext);
}

export function useFeatureFlag(key: string): boolean {
  const config = useAppConfig();
  if (!(key in config.flags)) return true;
  return config.flags[key];
}
