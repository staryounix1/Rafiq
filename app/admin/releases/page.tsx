"use client";

import { useCallback, useEffect, useState } from "react";
import { Btn, Notice, PageHead, Panel, Spinner, Toggle } from "@/components/admin/ui";
import { ResourcePage } from "@/components/admin/resource-page";
import { Icon } from "@/components/icon";
import { supabase, supabaseConfigured } from "@/lib/supabase";

type Flag = { key: string; label: string; description: string | null; enabled: boolean; rollout: number; updated_at: string };
type Version = { id: string; version: string; platform: string; status: string; notes: string | null; released_at: string | null };

const tabs = [
  { key: "versions", label: "الإصدارات" },
  { key: "changelog", label: "سجل التغييرات" },
  { key: "maintenance", label: "رسائل الصيانة" },
  { key: "flags", label: "المزايا" },
] as const;

export default function ReleasesPage() {
  const [tab, setTab] = useState<(typeof tabs)[number]["key"]>("versions");
  const [flags, setFlags] = useState<Flag[]>([]);
  const [versions, setVersions] = useState<Version[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const load = useCallback(async () => {
    if (!supabaseConfigured) {
      setLoading(false);
      return;
    }
    const [f, v] = await Promise.all([
      supabase.from("feature_flags").select("*").order("label"),
      supabase.from("app_versions").select("id,version,platform,status,notes,released_at").order("created_at", { ascending: false }),
    ]);
    if (f.error) setError(f.error.message);
    setFlags((f.data ?? []) as Flag[]);
    setVersions((v.data ?? []) as Version[]);
    setLoading(false);
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  async function toggleFlag(flag: Flag) {
    setError(null);
    const { error: updateError } = await supabase
      .from("feature_flags")
      .update({ enabled: !flag.enabled })
      .eq("key", flag.key);
    if (updateError) {
      setError(updateError.message);
      return;
    }
    setFlagList(flag.key, !flag.enabled);
    setNotice(`ميزة «${flag.label}» ${!flag.enabled ? "مفعّلة" : "معطّلة"} في التطبيق الآن.`);
  }

  function setFlagList(key: string, enabled: boolean) {
    setFlags((list) => list.map((f) => (f.key === key ? { ...f, enabled } : f)));
  }

  const versionOptions = versions.map((v) => ({ value: v.id, label: `${v.version} (${v.platform})` }));

  return (
    <div className="space-y-4">
      <PageHead title="الإصدارات والمزايا والتحديثات" sub="نشر الإصدارات، إدارة سجل التغييرات، رسائل الصيانة، وتفعيل المزايا فورًا." />

      {notice ? <Notice tone="success">{notice}</Notice> : null}
      {error ? <Notice tone="error">{error}</Notice> : null}

      <div className="flex flex-wrap gap-2">
        {tabs.map((item) => (
          <button
            key={item.key}
            type="button"
            onClick={() => setTab(item.key)}
            className={`rounded-full px-3 py-1.5 text-[12px] font-bold ${
              tab === item.key ? "bg-brand text-white" : "bg-white text-muted border border-surface-high"
            }`}
          >
            {item.label}
          </button>
        ))}
      </div>

      {loading ? (
        <Spinner />
      ) : tab === "flags" ? (
        <Panel title="تفعيل المزايا" desc="التغيير يسري على التطبيق مباشرة؛ الميزة الموقوفة تختفي من الواجهة.">
          <ul className="divide-y divide-surface-high">
            {flags.map((flag) => (
              <li key={flag.key} className="flex flex-wrap items-center gap-3 px-4 py-3">
                <span className="flex h-8 w-8 items-center justify-center rounded-full bg-brand-soft text-brand">
                  <Icon name="sparkles" className="h-4 w-4" />
                </span>
                <div className="min-w-0 flex-1">
                  <p className="text-[13px] font-bold text-ink">{flag.label}</p>
                  <p className="text-[11px] text-outline">
                    {flag.description ?? flag.key} · <span dir="ltr">{flag.key}</span>
                  </p>
                </div>
                <span className="text-[11px] text-outline">تغطية {flag.rollout}%</span>
                <Toggle label={flag.enabled ? "مفعّلة" : "موقوفة"} checked={flag.enabled} onChange={() => void toggleFlag(flag)} />
              </li>
            ))}
          </ul>
        </Panel>
      ) : tab === "versions" ? (
        <>
          <ResourcePage
            head={false}
            table="app_versions"
            title="الإصدارات"
            sub=""
            singular="إصدار"
            addLabel="إصدار جديد"
            order={{ column: "created_at", ascending: false }}
            searchKeys={["version", "notes"]}
            columns={[
              { key: "version", label: "الإصدار", render: (r) => <span className="font-bold text-ink" dir="ltr">{r.version}</span> },
              { key: "platform", label: "المنصة", render: (r) => ({ android: "أندرويد", web: "الويب", ios: "iOS" } as Record<string, string>)[r.platform] ?? r.platform },
              {
                key: "status",
                label: "الحالة",
                render: (r) => {
                  const map: Record<string, { label: string; cls: string }> = {
                    live: { label: "منشور", cls: "bg-success-soft text-success-ink" },
                    draft: { label: "مسودة", cls: "bg-amber-soft text-amber-deep" },
                    rolled_back: { label: "مُرجَع", cls: "bg-danger-soft text-danger-ink" },
                    archived: { label: "مؤرشف", cls: "bg-surface-low text-outline" },
                  };
                  const info = map[r.status] ?? map.draft;
                  return <span className={`rounded-full px-2 py-0.5 text-[11px] font-bold ${info.cls}`}>{info.label}</span>;
                },
              },
              { key: "notes", label: "ملاحظات", render: (r) => <span className="line-clamp-1 block max-w-[260px] text-[12px] text-muted">{r.notes || "—"}</span> },
              { key: "released_at", label: "تاريخ النشر", render: (r) => (r.released_at ? String(r.released_at).slice(0, 10) : "—") },
            ]}
            fields={[
              { name: "version", label: "رقم الإصدار", type: "text", required: true, hint: "مثال: 1.3.0" },
              {
                name: "platform",
                label: "المنصة",
                type: "select",
                defaultValue: "android",
                options: [
                  { value: "android", label: "أندرويد" },
                  { value: "web", label: "الويب" },
                  { value: "ios", label: "iOS" },
                ],
              },
              {
                name: "status",
                label: "الحالة",
                type: "select",
                defaultValue: "draft",
                options: [
                  { value: "draft", label: "مسودة" },
                  { value: "live", label: "منشور" },
                  { value: "rolled_back", label: "مُرجَع" },
                  { value: "archived", label: "مؤرشف" },
                ],
              },
              { name: "notes", label: "ملاحظات الإصدار", type: "textarea", span: 2 },
            ]}
            onChanged={() => void load()}
          />
          <Panel title="تسليم الإصدار">
            <p className="px-4 py-3 text-[12px] leading-7 text-muted">
              الإصدار المنشور هنا يُعلن داخل التطبيق؛ رفع حزمة APK يبقى عبر GitHub Releases. الإصدار المنشور فقط هو ما تقرأه واجهة
              «ما الجديد»، والمسودات لا تظهر للمستخدمين.
            </p>
          </Panel>
        </>
      ) : tab === "changelog" ? (
        <ResourcePage
          head={false}
          table="changelog_entries"
          title="سجل التغييرات"
          sub=""
          singular="تغيير"
          addLabel="إضافة تغيير"
          order={{ column: "created_at", ascending: false }}
          searchKeys={["title", "body"]}
          columns={[
            { key: "title", label: "العنوان", render: (r) => <span className="font-bold text-ink">{r.title}</span> },
            {
              key: "kind",
              label: "النوع",
              render: (r) => ({ feature: "ميزة", fix: "إصلاح", security: "أمان", improvement: "تحسين" } as Record<string, string>)[r.kind] ?? r.kind,
            },
            {
              key: "version_id",
              label: "الإصدار",
              render: (r) => versions.find((v) => v.id === r.version_id)?.version ?? "—",
            },
            {
              key: "is_public",
              label: "الظهور",
              render: (r) => (
                <span className={`rounded-full px-2 py-0.5 text-[11px] font-bold ${r.is_public ? "bg-success-soft text-success-ink" : "bg-surface-low text-outline"}`}>
                  {r.is_public ? "ظاهر" : "داخلي"}
                </span>
              ),
            },
            { key: "published_at", label: "النشر", render: (r) => (r.published_at ? String(r.published_at).slice(0, 10) : "—") },
          ]}
          fields={[
            { name: "title", label: "العنوان", type: "text", required: true, span: 2 },
            { name: "body", label: "الوصف", type: "textarea", span: 2 },
            {
              name: "kind",
              label: "النوع",
              type: "select",
              defaultValue: "feature",
              options: [
                { value: "feature", label: "ميزة" },
                { value: "fix", label: "إصلاح" },
                { value: "security", label: "أمان" },
                { value: "improvement", label: "تحسين" },
              ],
            },
            {
              name: "version_id",
              label: "الإصدار",
              type: "select",
              options: versionOptions,
            },
            { name: "is_public", label: "ظاهر للمستخدمين", type: "switch", defaultValue: true },
          ]}
        />
      ) : (
        <ResourcePage
          head={false}
          table="maintenance_messages"
          title="رسائل الصيانة"
          sub=""
          singular="رسالة"
          addLabel="رسالة صيانة"
          order={{ column: "created_at", ascending: false }}
          searchKeys={["title", "body"]}
          columns={[
            { key: "title", label: "العنوان", render: (r) => <span className="font-bold text-ink">{r.title}</span> },
            {
              key: "severity",
              label: "الأهمية",
              render: (r) => ({ info: "معلومة", warning: "تنبيه", critical: "حرج" } as Record<string, string>)[r.severity] ?? r.severity,
            },
            { key: "starts_at", label: "البداية", render: (r) => String(r.starts_at ?? "").slice(0, 16).replace("T", " ") },
            {
              key: "active",
              label: "الحالة",
              render: (r) => (
                <span className={`rounded-full px-2 py-0.5 text-[11px] font-bold ${r.active ? "bg-amber-soft text-amber-deep" : "bg-surface-low text-outline"}`}>
                  {r.active ? "ظاهرة" : "موقوفة"}
                </span>
              ),
            },
          ]}
          fields={[
            { name: "title", label: "العنوان", type: "text", required: true, span: 2 },
            { name: "body", label: "النص", type: "textarea", span: 2 },
            {
              name: "severity",
              label: "الأهمية",
              type: "select",
              defaultValue: "info",
              options: [
                { value: "info", label: "معلومة" },
                { value: "warning", label: "تنبيه" },
                { value: "critical", label: "حرج" },
              ],
            },
            { name: "active", label: "ظاهرة الآن", type: "switch", defaultValue: true },
            { name: "starts_at", label: "تبدأ في", type: "date" },
            { name: "ends_at", label: "تنتهي في", type: "date" },
          ]}
        />
      )}

      <div className="flex justify-end">
        <Btn variant="ghost" onClick={() => void load()} icon="refresh">
          تحديث
        </Btn>
      </div>
    </div>
  );
}
