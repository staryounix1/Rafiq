"use client";

import { useCallback, useEffect, useState } from "react";
import { Btn, Field, Notice, PageHead, Panel, Spinner, inputClass } from "@/components/admin/ui";
import { supabase, supabaseConfigured } from "@/lib/supabase";

type Role = {
  id: string;
  key: string;
  label: string;
  description: string | null;
  scope: "teacher" | "parent" | "student" | "admin";
  permissions: string[];
  is_system: boolean;
};

const permissionCatalog: { key: string; label: string }[] = [
  { key: "classes", label: "إدارة الأقسام" },
  { key: "attendance", label: "الحضور والغياب" },
  { key: "grades", label: "التقييمات والنقاط" },
  { key: "reports", label: "التقارير اليومية والأسبوعية" },
  { key: "messages", label: "مراسلة الآباء" },
  { key: "supervise", label: "الإشراف على أساتذة آخرين" },
  { key: "children", label: "متابعة الأبناء" },
];

const scopeOptions: { value: Role["scope"]; label: string }[] = [
  { value: "teacher", label: "منصة الأستاذ" },
  { value: "parent", label: "منصة الوالدين" },
  { value: "student", label: "منصة التلميذ" },
  { value: "admin", label: "الإدارة (مقيّد)" },
];

export default function RolesPage() {
  const [roles, setRoles] = useState<Role[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [draft, setDraft] = useState<Partial<Role>>({ key: "", label: "", scope: "teacher", permissions: [] });

  const load = useCallback(async () => {
    setLoading(true);
    const { data, error: loadError } = await supabase.from("roles").select("*").order("scope").order("label");
    if (loadError) setError(loadError.message);
    setRoles((data ?? []) as Role[]);
    setLoading(false);
  }, []);

  useEffect(() => {
    if (!supabaseConfigured) {
      setLoading(false);
      return;
    }
    void load();
  }, [load]);

  function patch(id: string, partial: Partial<Role>) {
    setRoles((list) => list.map((r) => (r.id === id ? { ...r, ...partial } : r)));
    setNotice(null);
  }

  function togglePermission(role: Role, key: string) {
    const permissions = role.permissions.includes(key)
      ? role.permissions.filter((p) => p !== key)
      : [...role.permissions, key];
    patch(role.id, { permissions });
  }

  async function saveRole(role: Role) {
    setBusy(role.id);
    setError(null);
    const { error: saveError } = await supabase
      .from("roles")
      .update({
        label: role.label,
        description: role.description,
        scope: role.scope,
        permissions: role.permissions,
      })
      .eq("id", role.id);
    setBusy(null);
    if (saveError) {
      setError(saveError.message);
      return;
    }
    setNotice(`حُفظت صلاحيات «${role.label}»؛ تظهر مباشرة في منصة الأستاذ.`);
  }

  async function removeRole(role: Role) {
    if (role.is_system) return;
    setBusy(role.id);
    const { error: deleteError } = await supabase.from("roles").delete().eq("id", role.id);
    setBusy(null);
    if (deleteError) {
      setError(
        deleteError.code === "23503"
          ? "لا يمكن الحذف: الدور مستعمل من قبل أساتذة. انقله إلى دور آخر أولًا."
          : deleteError.message,
      );
      return;
    }
    setRoles((list) => list.filter((r) => r.id !== role.id));
    setNotice("حُذف الدور.");
  }

  async function createRole() {
    if (!draft.key?.trim() || !draft.label?.trim()) {
      setError("مفتاح الدور واسمه مطلوبان.");
      return;
    }
    setBusy("new");
    setError(null);
    const { error: insertError } = await supabase.from("roles").insert({
      key: draft.key.trim(),
      label: draft.label.trim(),
      scope: draft.scope ?? "teacher",
      description: draft.description ?? null,
      permissions: draft.permissions ?? [],
    });
    setBusy(null);
    if (insertError) {
      setError(insertError.code === "23505" ? "هذا المفتاح موجود مسبقًا." : insertError.message);
      return;
    }
    setDraft({ key: "", label: "", scope: "teacher", permissions: [], description: "" });
    setNotice("أُضيف الدور الجديد.");
    await load();
  }

  return (
    <div className="space-y-4">
      <PageHead
        title="الأدوار والصلاحيات"
        sub="تحديد ما يستطيع كل أستاذ أو ولي أمر فعله في منصته، دون منح أي وصول إداري."
      />

      {notice ? <Notice tone="success">{notice}</Notice> : null}
      {error ? <Notice tone="error">{error}</Notice> : null}

      <Notice tone="info">
        صلاحيات Super Admin محجوزة لمالك التطبيق ولا يمكن إسنادها من هنا؛ كل الأدوار أدناه تعمل داخل منصتها فقط.
      </Notice>

      {loading ? (
        <Spinner />
      ) : (
        <div className="grid gap-4 lg:grid-cols-2">
          {roles.map((role) => (
            <Panel key={role.id} className="p-0">
              <div className="flex items-start justify-between gap-2 border-b border-surface-high px-4 py-3">
                <div className="flex-1 space-y-2">
                  <Field label="اسم الدور">
                    <input
                      value={role.label}
                      onChange={(e) => patch(role.id, { label: e.target.value })}
                      className={inputClass}
                    />
                  </Field>
                  <Field label="المفتاح" hint="ثابت لا يُعدَّل من الواجهة">
                    <input value={role.key} readOnly dir="ltr" className={`${inputClass} bg-surface-low text-outline`} />
                  </Field>
                </div>
                <span className="rounded-full bg-surface-low px-2 py-0.5 text-[10px] font-bold text-outline">
                  {role.is_system ? "دور أساسي" : "دور مخصص"}
                </span>
              </div>

              <div className="space-y-3 px-4 py-3">
                <Field label="الوصف">
                  <input
                    value={role.description ?? ""}
                    onChange={(e) => patch(role.id, { description: e.target.value })}
                    className={inputClass}
                  />
                </Field>
                <Field label="نطاق الدور">
                  <select
                    value={role.scope}
                    onChange={(e) => patch(role.id, { scope: e.target.value as Role["scope"] })}
                    className={inputClass}
                    disabled={role.is_system}
                  >
                    {scopeOptions.map((o) => (
                      <option key={o.value} value={o.value}>
                        {o.label}
                      </option>
                    ))}
                  </select>
                </Field>
                <Field label="الصلاحيات">
                  <div className="grid grid-cols-2 gap-2">
                    {permissionCatalog.map((permission) => (
                      <label key={permission.key} className="flex items-center gap-2 text-[12px] text-muted">
                        <input
                          type="checkbox"
                          checked={role.permissions.includes(permission.key)}
                          onChange={() => togglePermission(role, permission.key)}
                          className="h-4 w-4 accent-[#0f5c4f]"
                        />
                        {permission.label}
                      </label>
                    ))}
                  </div>
                </Field>
              </div>

              <div className="flex items-center gap-2 border-t border-surface-high px-4 py-3">
                <Btn onClick={() => void saveRole(role)} disabled={busy === role.id} icon="save">
                  {busy === role.id ? "جارٍ الحفظ…" : "حفظ الصلاحيات"}
                </Btn>
                {!role.is_system ? (
                  <Btn variant="ghost" onClick={() => void removeRole(role)} disabled={busy === role.id}>
                    حذف الدور
                  </Btn>
                ) : null}
              </div>
            </Panel>
          ))}
        </div>
      )}

      <Panel title="إضافة دور جديد" desc="مناسب لمنسق تربوي أو مشرف أو أي دور مخصص.">
        <div className="grid gap-3 p-4 sm:grid-cols-2">
          <Field label="الاسم الظاهر">
            <input value={draft.label ?? ""} onChange={(e) => setDraft({ ...draft, label: e.target.value })} className={inputClass} />
          </Field>
          <Field label="المفتاح" hint="حروف لاتينية صغيرة وشرطات سفلية">
            <input value={draft.key ?? ""} onChange={(e) => setDraft({ ...draft, key: e.target.value })} dir="ltr" className={inputClass} />
          </Field>
          <Field label="الوصف" className="sm:col-span-2">
            <input
              value={draft.description ?? ""}
              onChange={(e) => setDraft({ ...draft, description: e.target.value })}
              className={inputClass}
            />
          </Field>
          <Field label="النطاق">
            <select
              value={draft.scope}
              onChange={(e) => setDraft({ ...draft, scope: e.target.value as Role["scope"] })}
              className={inputClass}
            >
              {scopeOptions.map((o) => (
                <option key={o.value} value={o.value}>
                  {o.label}
                </option>
              ))}
            </select>
          </Field>
          <Field label="الصلاحيات">
            <div className="flex flex-wrap gap-2">
              {permissionCatalog.map((permission) => (
                <label key={permission.key} className="flex items-center gap-1.5 text-[12px] text-muted">
                  <input
                    type="checkbox"
                    checked={(draft.permissions ?? []).includes(permission.key)}
                    onChange={() =>
                      setDraft((d) => ({
                        ...d,
                        permissions: (d.permissions ?? []).includes(permission.key)
                          ? (d.permissions ?? []).filter((p) => p !== permission.key)
                          : [...(d.permissions ?? []), permission.key],
                      }))
                    }
                    className="h-4 w-4 accent-[#0f5c4f]"
                  />
                  {permission.label}
                </label>
              ))}
            </div>
          </Field>
          <div className="sm:col-span-2">
            <Btn onClick={() => void createRole()} disabled={busy === "new"} icon="plus">
              {busy === "new" ? "جارٍ الإضافة…" : "إضافة الدور"}
            </Btn>
          </div>
        </div>
      </Panel>
    </div>
  );
}
