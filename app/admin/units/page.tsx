"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { supabase } from "@/lib/supabase";
import { UnitsBoard, type UnitRow } from "@/components/admin/units-board";

export default function UnitsPage() {
  const [units, setUnits] = useState<UnitRow[]>([]);
  const [subjects, setSubjects] = useState<{ id: string; name: string }[]>([]);
  const [lessonRows, setLessonRows] = useState<{ id: string; unit_id: string | null; status: string | null }[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [flash, setFlash] = useState<string | null>(null);

  const [query, setQuery] = useState("");
  const [subjectFilter, setSubjectFilter] = useState("");
  const [busy, setBusy] = useState(false);

  const [dialog, setDialog] = useState({
    open: false,
    editing: false,
    id: "" as string,
    subject: "",
    title: "",
    summary: "",
    sort: "0",
    active: true,
    formError: "" as string | null,
  });
  const [deleting, setDeleting] = useState<{ unit: UnitRow | null }>({ unit: null });

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    const [unitsRes, subjectsRes, lessonsRes] = await Promise.all([
      supabase.from("units").select("*").order("sort", { ascending: true }),
      supabase.from("subjects").select("id,name").order("sort", { ascending: true }),
      supabase.from("lessons").select("id,unit_id,status"),
    ]);
    if (unitsRes.error) setError(unitsRes.error.message);
    else setUnits((unitsRes.data ?? []) as UnitRow[]);
    if (subjectsRes.error) setError((e) => e ?? subjectsRes.error!.message);
    else setSubjects((subjectsRes.data ?? []) as { id: string; name: string }[]);
    if (lessonsRes.error) setError((e) => e ?? lessonsRes.error!.message);
    else setLessonRows((lessonsRes.data ?? []) as { id: string; unit_id: string | null; status: string | null }[]);
    setLoading(false);
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  useEffect(() => {
    if (!flash) return;
    const t = setTimeout(() => setFlash(null), 2500);
    return () => clearTimeout(t);
  }, [flash]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return units.filter((u) => {
      if (subjectFilter && u.subject_id !== subjectFilter) return false;
      if (!q) return true;
      return [u.title, u.summary].some((v) => String(v ?? "").toLowerCase().includes(q));
    });
  }, [units, query, subjectFilter]);

  const lessonCounts = useMemo(() => {
    const map: Record<string, { total: number; published: number }> = {};
    for (const row of lessonRows) {
      if (!row.unit_id) continue;
      map[row.unit_id] ??= { total: 0, published: 0 };
      map[row.unit_id].total += 1;
      if (row.status === "published") map[row.unit_id].published += 1;
    }
    return map;
  }, [lessonRows]);

  const counts = useMemo(
    () => ({
      all: units.length,
      active: units.filter((u) => u.active !== false).length,
      subjects: new Set(units.map((u) => u.subject_id).filter(Boolean)).size,
      lessons: lessonRows.length,
    }),
    [units, lessonRows],
  );

  const subjectName = useCallback(
    (id: string | null) => subjects.find((s) => s.id === id)?.name ?? "بلا مادة",
    [subjects],
  );

  function openCreate() {
    setDialog({ open: true, editing: false, id: "", subject: subjectFilter, title: "", summary: "", sort: "0", active: true, formError: null });
  }

  function openEdit(unit: UnitRow) {
    setDialog({
      open: true,
      editing: true,
      id: unit.id,
      subject: unit.subject_id ?? "",
      title: unit.title ?? "",
      summary: unit.summary ?? "",
      sort: String(unit.sort ?? 0),
      active: unit.active !== false,
      formError: null,
    });
  }

  async function submitDialog() {
    setBusy(true);
    const payload = {
      subject_id: dialog.subject || null,
      title: dialog.title.trim(),
      summary: dialog.summary.trim() || null,
      sort: Number(dialog.sort) || 0,
      active: dialog.active,
    };
    const request = dialog.editing
      ? supabase.from("units").update(payload).eq("id", dialog.id)
      : supabase.from("units").insert(payload);
    const { error: writeError } = await request;
    setBusy(false);
    if (writeError) {
      setError(writeError.message);
      return;
    }
    setDialog((d) => ({ ...d, open: false }));
    setFlash(dialog.editing ? "حُفظت تعديلات الوحدة." : "أُنشئت الوحدة.");
    void load();
  }

  async function confirmDelete() {
    if (!deleting.unit) return;
    setBusy(true);
    const { error: deleteError } = await supabase.from("units").delete().eq("id", deleting.unit.id);
    setBusy(false);
    if (deleteError) {
      setError(deleteError.message);
      setDeleting({ unit: null });
      return;
    }
    setDeleting({ unit: null });
    setFlash("حُذفت الوحدة.");
    void load();
  }

  return (
    <UnitsBoard
      units={units}
      filtered={filtered}
      subjectName={subjectName}
      lessonCounts={lessonCounts}
      subjects={subjects}
      counts={counts}
      query={query}
      onQuery={setQuery}
      subjectFilter={subjectFilter}
      onSubjectFilter={setSubjectFilter}
      loading={loading}
      error={error}
      flash={flash}
      busy={busy}
      onRefresh={() => void load()}
      onCreate={openCreate}
      onEdit={openEdit}
      onAskDelete={(unit) => setDeleting({ unit })}
      dialog={{
        ...dialog,
        onSubject: (v) => setDialog((d) => ({ ...d, subject: v })),
        onTitle: (v) => setDialog((d) => ({ ...d, title: v })),
        onSummary: (v) => setDialog((d) => ({ ...d, summary: v })),
        onSort: (v) => setDialog((d) => ({ ...d, sort: v })),
        onActive: (v) => setDialog((d) => ({ ...d, active: v })),
        onClose: () => setDialog((d) => ({ ...d, open: false })),
        onSubmit: () => void submitDialog(),
      }}
      deleting={{
        ...deleting,
        onClose: () => setDeleting({ unit: null }),
        onConfirm: () => void confirmDelete(),
      }}
    />
  );
}
