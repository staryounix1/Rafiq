"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { supabase } from "@/lib/supabase";
import { Btn, Confirm, EmptyState, Field, Modal, Notice, PageHead, Panel, Spinner, StatusPill, inputClass } from "./ui";
import { Icon } from "@/components/icon";

export type Column = {
  key: string;
  label: string;
  className?: string;
  render?: (row: Record<string, any>) => React.ReactNode;
};

export type FieldDef = {
  name: string;
  label: string;
  type: "text" | "textarea" | "number" | "date" | "select" | "switch";
  required?: boolean;
  options?: { value: string; label: string }[];
  hint?: string;
  defaultValue?: any;
  span?: 1 | 2;
  placeholder?: string;
};

export type FilterDef = {
  column: string;
  label: string;
  value: string;
  options: { value: string; label: string }[];
  onChange: (value: string) => void;
};

type Props = {
  table: string;
  title: string;
  sub?: string;
  singular: string;
  columns: Column[];
  fields: FieldDef[];
  order?: { column: string; ascending?: boolean };
  searchKeys?: string[];
  filter?: FilterDef;
  addLabel?: string;
  emptyDesc?: string;
  head?: boolean;
  onChanged?: () => void;
};

export function ResourcePage({
  table,
  title,
  sub,
  singular,
  columns,
  fields,
  order = { column: "sort", ascending: true },
  searchKeys = [],
  filter,
  addLabel = "إضافة",
  emptyDesc,
  head = true,
  onChanged,
}: Props) {
  const [rows, setRows] = useState<Record<string, any>[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);

  const [query, setQuery] = useState("");
  const [modal, setModal] = useState(false);
  const [editing, setEditing] = useState<Record<string, any> | null>(null);
  const [values, setValues] = useState<Record<string, any>>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [confirming, setConfirming] = useState<Record<string, any> | null>(null);
  const [deleteError, setDeleteError] = useState<string | null>(null);
  const [flash, setFlash] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setLoadError(null);
    let request = supabase.from(table).select("*").order(order.column, { ascending: order.ascending ?? true });
    if (filter?.value) request = request.eq(filter.column, filter.value);
    const { data, error } = await request;
    if (error) setLoadError(error.message);
    else setRows((data ?? []) as Record<string, any>[]);
    setLoading(false);
  }, [table, order.column, order.ascending, filter?.column, filter?.value]);

  useEffect(() => {
    void load();
  }, [load]);

  useEffect(() => {
    if (!flash) return;
    const t = setTimeout(() => setFlash(null), 2500);
    return () => clearTimeout(t);
  }, [flash]);

  const filtered = useMemo(() => {
    if (!query.trim() || !searchKeys.length) return rows;
    const q = query.trim().toLowerCase();
    return rows.filter((r) => searchKeys.some((k) => String(r[k] ?? "").toLowerCase().includes(q)));
  }, [rows, query, searchKeys]);

  function openCreate() {
    const initial: Record<string, any> = {};
    fields.forEach((f) => {
      initial[f.name] = f.defaultValue ?? (f.type === "switch" ? true : f.type === "number" ? 0 : "");
    });
    if (filter?.value && fields.some((f) => f.name === filter.column)) initial[filter.column] = filter.value;
    setValues(initial);
    setEditing(null);
    setFormError(null);
    setModal(true);
  }

  function openEdit(row: Record<string, any>) {
    const initial: Record<string, any> = {};
    fields.forEach((f) => {
      initial[f.name] = row[f.name] ?? (f.type === "switch" ? false : f.type === "number" ? 0 : "");
    });
    setValues(initial);
    setEditing(row);
    setFormError(null);
    setModal(true);
  }

  async function submit() {
    setFormError(null);
    for (const f of fields) {
      if (f.required && (values[f.name] === "" || values[f.name] === null || values[f.name] === undefined)) {
        setFormError(`الحقل «${f.label}» مطلوب.`);
        return;
      }
    }

    const payload: Record<string, any> = {};
    fields.forEach((f) => {
      let v = values[f.name];
      if (f.type === "number") v = v === "" || v === null ? 0 : Number(v);
      if (f.type === "date" && v === "") v = null;
      if (f.type === "select" && v === "") v = null;
      payload[f.name] = v;
    });

    setBusy(true);
    const result = editing
      ? await supabase.from(table).update(payload).eq("id", editing.id)
      : await supabase.from(table).insert(payload);

    setBusy(false);
    if (result.error) {
      setFormError(result.error.message);
      return;
    }
    setModal(false);
    setFlash(editing ? `${singular}: تم حفظ التعديلات` : `${singular}: تمت الإضافة`);
    await load();
    onChanged?.();
  }

  async function remove() {
    if (!confirming) return;
    setBusy(true);
    setDeleteError(null);
    const { error } = await supabase.from(table).delete().eq("id", confirming.id);
    setBusy(false);
    if (error) {
      setDeleteError(
        error.code === "23503"
          ? "لا يمكن الحذف: هذا العنصر مرتبط بعناصر أخرى. احذف العناصر التابعة أولًا أو أخفِه بدل حذفه."
          : error.message,
      );
      return;
    }
    setConfirming(null);
    setFlash(`${singular}: تم الحذف`);
    await load();
    onChanged?.();
  }

  return (
    <div className="space-y-4">
      {head ? (
        <PageHead
          title={title}
          sub={sub}
          action={
            <Btn icon="plus" onClick={openCreate}>
              {addLabel}
            </Btn>
          }
        />
      ) : null}

      {flash ? <Notice tone="success">{flash}</Notice> : null}

      <Panel>
        <div className="flex flex-wrap items-center gap-2 border-b border-surface-high px-3 py-2.5">
          {searchKeys.length ? (
            <div className="relative min-w-[180px] flex-1">
              <Icon name="search" className="pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-outline" />
              <input
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="بحث…"
                className="w-full rounded-md border border-surface-high py-2 pr-9 pl-3 text-[13px] focus:border-brand focus:outline-none"
              />
            </div>
          ) : null}

          {filter ? (
            <select
              value={filter.value}
              onChange={(e) => filter.onChange(e.target.value)}
              aria-label={filter.label}
              className="rounded-md border border-surface-high px-2.5 py-2 text-[13px] text-muted focus:border-brand focus:outline-none"
            >
              <option value="">{filter.label}: الكل</option>
              {filter.options.map((o) => (
                <option key={o.value} value={o.value}>
                  {o.label}
                </option>
              ))}
            </select>
          ) : null}

          <span className="rounded-full bg-surface-low px-2.5 py-1 text-[11px] font-bold tabular-nums text-outline">{filtered.length}</span>
          <button type="button" onClick={() => void load()} className="rounded-md p-2 text-outline hover:bg-surface-low hover:text-brand" aria-label="تحديث">
            <Icon name="refresh" className="h-4 w-4" />
          </button>
        </div>

        {loading ? (
          <Spinner />
        ) : loadError ? (
          <div className="p-4">
            <Notice tone="error">تعذّر التحميل: {loadError}</Notice>
          </div>
        ) : filtered.length === 0 ? (
          <EmptyState
            title={query ? "لا نتائج مطابقة" : "لا توجد عناصر بعد"}
            desc={query ? "جرّب كلمة أخرى." : emptyDesc ?? `ابدأ بإضافة ${singular} جديد.`}
            action={!query ? <Btn icon="plus" onClick={openCreate}>{addLabel}</Btn> : undefined}
          />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[560px] text-right">
              <thead>
                <tr className="border-b border-surface-high bg-surface-low/60">
                  {columns.map((c) => (
                    <th key={c.key} className="px-3 py-2.5 text-[11px] font-bold uppercase tracking-wide text-outline">
                      {c.label}
                    </th>
                  ))}
                  <th className="px-3 py-2.5 text-[11px] font-bold text-outline">إجراءات</th>
                </tr>
              </thead>
              <tbody>
                {filtered.map((row) => (
                  <tr key={row.id} className="border-b border-surface-high/70 last:border-0 hover:bg-surface-low/40">
                    {columns.map((c) => (
                      <td key={c.key} className={`px-3 py-3 text-[13px] text-muted ${c.className ?? ""}`}>
                        {c.render ? c.render(row) : row[c.key]}
                      </td>
                    ))}
                    <td className="px-3 py-3">
                      <div className="flex items-center gap-1">
                        <button type="button" onClick={() => openEdit(row)} aria-label={`تعديل ${singular}`} className="rounded-md p-1.5 text-outline hover:bg-brand-soft hover:text-brand">
                          <Icon name="pencil" className="h-4 w-4" />
                        </button>
                        <button type="button" onClick={() => { setConfirming(row); setDeleteError(null); }} aria-label={`حذف ${singular}`} className="rounded-md p-1.5 text-outline hover:bg-danger-soft hover:text-danger-ink">
                          <Icon name="trash" className="h-4 w-4" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Panel>

      <Modal
        open={modal}
        title={editing ? `تعديل ${singular}` : `إضافة ${singular}`}
        onClose={() => setModal(false)}
        wide
        footer={
          <>
            <Btn variant="ghost" onClick={() => setModal(false)} disabled={busy}>
              إلغاء
            </Btn>
            <Btn onClick={() => void submit()} disabled={busy} icon="save">
              {busy ? "جارٍ الحفظ…" : "حفظ"}
            </Btn>
          </>
        }
      >
        <div className="grid gap-3 sm:grid-cols-2">
          {fields.map((f) => (
            <Field key={f.name} label={f.label + (f.required ? " *" : "")} hint={f.hint} className={f.span === 2 ? "sm:col-span-2" : ""}>
              {f.type === "textarea" ? (
                <textarea
                  rows={3}
                  value={values[f.name] ?? ""}
                  onChange={(e) => setValues((v) => ({ ...v, [f.name]: e.target.value }))}
                  className={inputClass}
                  placeholder={f.placeholder}
                />
              ) : f.type === "select" ? (
                <select
                  value={values[f.name] ?? ""}
                  onChange={(e) => setValues((v) => ({ ...v, [f.name]: e.target.value }))}
                  className={inputClass}
                >
                  <option value="">— اختر —</option>
                  {(f.options ?? []).map((o) => (
                    <option key={o.value} value={o.value}>
                      {o.label}
                    </option>
                  ))}
                </select>
              ) : f.type === "switch" ? (
                <button
                  type="button"
                  role="switch"
                  aria-checked={Boolean(values[f.name])}
                  onClick={() => setValues((v) => ({ ...v, [f.name]: !v[f.name] }))}
                  className={`inline-flex h-9 items-center gap-2 rounded-md border px-3 text-[13px] font-bold ${
                    values[f.name] ? "border-success-soft bg-success-soft/60 text-success-ink" : "border-surface-high bg-surface-low text-outline"
                  }`}
                >
                  <span className={`h-2 w-2 rounded-full ${values[f.name] ? "bg-success" : "bg-outline"}`} />
                  {values[f.name] ? "مفعّل" : "موقوف"}
                </button>
              ) : (
                <input
                  type={f.type === "number" ? "number" : f.type === "date" ? "date" : "text"}
                  value={values[f.name] ?? ""}
                  onChange={(e) => setValues((v) => ({ ...v, [f.name]: e.target.value }))}
                  className={inputClass}
                  placeholder={f.placeholder}
                  dir={f.type === "date" || f.type === "number" ? "ltr" : undefined}
                />
              )}
            </Field>
          ))}
        </div>

        {formError ? <div className="mt-3"><Notice tone="error">{formError}</Notice></div> : null}
      </Modal>

      <Confirm
        open={Boolean(confirming)}
        title={`حذف ${singular}`}
        body={
          <>
            <p>سيُحذف العنصر نهائيًا. لا يمكن التراجع.</p>
            {deleteError ? <p className="mt-2 rounded-md bg-danger-soft/50 px-3 py-2 text-[13px] text-danger-ink">{deleteError}</p> : null}
          </>
        }
        busy={busy}
        onCancel={() => setConfirming(null)}
        onConfirm={() => void remove()}
      />
    </div>
  );
}

export function ActiveBadge({ active }: { active: boolean }) {
  return <StatusPill status={active ? "active" : "off"} />;
}
