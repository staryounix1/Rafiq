"use client";

import { useCallback, useEffect, useState } from "react";
import { supabase } from "@/lib/supabase";
import { Btn, EmptyState, Field, Notice, PageHead, Panel, Spinner, inputClass } from "@/components/admin/ui";
import { labelOf, useOptions } from "@/lib/admin/use-options";

type ImportRow = {
  id: string;
  title: string;
  file_name: string | null;
  file_hash: string | null;
  page_count: number | null;
  status: string;
  level_id: string | null;
  subject_id: string | null;
  created_at: string;
};

type ItemRow = {
  id: string;
  import_id: string;
  kind: "unit" | "lesson";
  parent_ref: string | null;
  title: string;
  position: number;
  page_from: number | null;
  page_to: number | null;
  status: string;
};

const importStatus: Record<string, string> = {
  uploaded: "مرفوع",
  extracting: "جارٍ الاستخراج",
  extracted: "مستخرج",
  reviewed: "تمت مراجعته",
  imported: "أُدرج في المنهاج",
  rejected: "مرفوض",
  failed: "فشل",
};

async function hashFile(file: File): Promise<string> {
  try {
    const buf = await file.arrayBuffer();
    const digest = await crypto.subtle.digest("SHA-256", buf);
    return Array.from(new Uint8Array(digest))
      .map((b) => b.toString(16).padStart(2, "0"))
      .join("");
  } catch {
    // Browsers without WebCrypto still get a stable identity for dedupe.
    return `name:${file.name}:${file.size}`;
  }
}

// The extraction service is an external endpoint (a Supabase Edge Function),
// so the model key never reaches the browser. Without it the reviewer types
// the structure and the same review table is used.
const aiEndpoint = process.env.NEXT_PUBLIC_CURRICULUM_AI_URL;

export default function ImportPage() {
  const levels = useOptions("levels");
  const subjects = useOptions("subjects");

  const [imports, setImports] = useState<ImportRow[]>([]);
  const [items, setItems] = useState<ItemRow[]>([]);
  const [selected, setSelected] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [flash, setFlash] = useState<string | null>(null);

  const [title, setTitle] = useState("");
  const [fileName, setFileName] = useState("");
  const [fileHash, setFileHash] = useState("");
  const [pageCount, setPageCount] = useState("");
  const [levelId, setLevelId] = useState("");
  const [subjectId, setSubjectId] = useState("");
  const [toc, setToc] = useState("");
  const [itemTitle, setItemTitle] = useState("");
  const [itemKind, setItemKind] = useState<"unit" | "lesson">("unit");

  const load = useCallback(async () => {
    setLoading(true);
    const { data, error: err } = await supabase
      .from("book_imports")
      .select("id,title,file_name,file_hash,page_count,status,level_id,subject_id,created_at")
      .order("created_at", { ascending: false })
      .limit(50);
    if (err) setError(err.message);
    else {
      setError(null);
      setImports((data ?? []) as ImportRow[]);
      if (!selected && data && data[0]) setSelected(data[0].id);
    }
    setLoading(false);
  }, [selected]);

  const loadItems = useCallback(async (importId: string) => {
    const { data, error: err } = await supabase
      .from("import_items")
      .select("id,import_id,kind,parent_ref,title,position,page_from,page_to,status")
      .eq("import_id", importId)
      .order("position", { ascending: true });
    if (err) setError(err.message);
    else setItems((data ?? []) as ItemRow[]);
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  useEffect(() => {
    if (selected) void loadItems(selected);
    else setItems([]);
  }, [selected, loadItems]);

  const onFile = async (file: File | null) => {
    if (!file) return;
    setFileName(file.name);
    setTitle((t) => t || file.name.replace(/\.pdf$/i, ""));
    setFileHash(await hashFile(file));
  };

  const createImport = async () => {
    setBusy(true);
    setError(null);
    setFlash(null);

    const { data: dup } = await supabase
      .from("book_imports")
      .select("id,title")
      .eq("file_hash", fileHash)
      .maybeSingle();

    if (dup) {
      setBusy(false);
      setError(`هذا الكتاب مرفوع سابقًا: «${dup.title}». لم تُنشأ نسخة مكررة.`);
      setSelected(dup.id);
      return;
    }

    const { data, error: err } = await supabase
      .from("book_imports")
      .insert({
        title,
        file_name: fileName || null,
        file_hash: fileHash || null,
        page_count: pageCount ? Number(pageCount) : null,
        level_id: levelId || null,
        subject_id: subjectId || null,
        status: "uploaded",
        extraction: toc ? { toc } : {},
      })
      .select("id")
      .single();

    setBusy(false);
    if (err) setError(err.message);
    else {
      setFlash("سُجِّل الكتاب. أضف الوحدات والدروس ثم راجعها.");
      setSelected(data.id);
      setTitle("");
      setFileName("");
      setFileHash("");
      setPageCount("");
      setToc("");
      await load();
    }
  };

  const askAi = async () => {
    setError(null);
    setFlash(null);
    if (!aiEndpoint) {
      setError("خدمة الاستخراج الآلي غير مهيأة (NEXT_PUBLIC_CURRICULUM_AI_URL). أدخل البنية يدويًا من الجدول أدناه.");
      return;
    }
    if (!toc.trim()) {
      setError("ألصق فهرس الكتاب أولًا حتى يستخرج الذكاء الاصطناعي الوحدات والدروس.");
      return;
    }
    setBusy(true);
    try {
      // The extraction function runs with the admin's own session: it verifies
      // the caller's JWT and reads nothing else, so the bearer token is required.
      const { data: sessionData } = await supabase.auth.getSession();
      const token = sessionData.session?.access_token;
      if (!token) {
        setError("انتهت الجلسة. أعد الدخول ثم حاول الاستخراج مجددًا.");
        setBusy(false);
        return;
      }
      const res = await fetch(aiEndpoint, {
        method: "POST",
        headers: { "content-type": "application/json", authorization: `Bearer ${token}` },
        body: JSON.stringify({
          text: toc,
          level: labelOf(levels.rows, levelId),
          subject: labelOf(subjects.rows, subjectId),
        }),
      });
      if (res.status === 401 || res.status === 403) {
        throw new Error("خدمة الاستخراج رفضت الجلسة. أعد الدخول ثم حاول مجددًا.");
      }
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const payload = (await res.json()) as {
        units?: { title: string; page_from?: number; page_to?: number; lessons?: { title: string; page_from?: number; page_to?: number }[] }[];
      };
      const rows: Record<string, unknown>[] = [];
      let position = 0;
      for (const unit of payload.units ?? []) {
        rows.push({
          import_id: selected,
          kind: "unit",
          title: unit.title,
          position: position++,
          page_from: unit.page_from ?? null,
          page_to: unit.page_to ?? null,
        });
        for (const lesson of unit.lessons ?? []) {
          rows.push({
            import_id: selected,
            kind: "lesson",
            parent_ref: unit.title,
            title: lesson.title,
            position: position++,
            page_from: lesson.page_from ?? null,
            page_to: lesson.page_to ?? null,
          });
        }
      }
      if (rows.length === 0) throw new Error("لم تُستخرج أي وحدة");
      const { error: err } = await supabase.from("import_items").insert(rows);
      if (err) throw new Error(err.message);
      await supabase.from("book_imports").update({ status: "extracted" }).eq("id", selected);
      setFlash(`استُخرجت ${rows.length} عناصر. راجعها قبل الإدراج.`);
      if (selected) await loadItems(selected);
    } catch (e) {
      setError(e instanceof Error ? e.message : "فشل الاستخراج");
    }
    setBusy(false);
  };

  const addItem = async () => {
    if (!selected || !itemTitle.trim()) return;
    setBusy(true);
    const { error: err } = await supabase.from("import_items").insert({
      import_id: selected,
      kind: itemKind,
      title: itemTitle.trim(),
      position: items.length,
    });
    setBusy(false);
    if (err) setError(err.message);
    else {
      setItemTitle("");
      await loadItems(selected);
    }
  };

  const setItemStatus = async (item: ItemRow, status: "accepted" | "rejected") => {
    const { error: err } = await supabase.from("import_items").update({ status }).eq("id", item.id);
    if (err) setError(err.message);
    else await loadItems(item.import_id);
  };

  const materialise = async () => {
    if (!selected) return;
    const current = imports.find((i) => i.id === selected);
    if (!current?.subject_id) {
      setError("اختر المادة على الكتاب قبل الإدراج في المنهاج.");
      return;
    }
    const accepted = items.filter((i) => i.status === "accepted" || i.status === "edited");
    if (accepted.length === 0) {
      setError("اعتمد عنصرًا واحدًا على الأقل قبل الإدراج.");
      return;
    }

    setBusy(true);
    setError(null);
    let unitId: string | null = null;
    let created = 0;

    for (const item of accepted.sort((a, b) => a.position - b.position)) {
      if (item.kind === "unit") {
        const { data, error: err } = await supabase
          .from("units")
          .insert({ subject_id: current.subject_id, title: item.title, sort: item.position })
          .select("id")
          .single();
        if (err) {
          setError(err.message);
          setBusy(false);
          return;
        }
        unitId = data.id;
        created += 1;
      } else {
        if (!unitId) {
          setError("أضف وحدة معتمدة قبل دروسها.");
          setBusy(false);
          return;
        }
        const slug = `${unitId.slice(0, 8)}-${item.position}-${item.title
          .replace(/\s+/g, "-")
          .slice(0, 24)}`;
        const { error: err } = await supabase.from("lessons").insert({
          unit_id: unitId,
          slug,
          title: item.title,
          status: "draft",
          sort: item.position,
        });
        if (err) {
          setError(err.message);
          setBusy(false);
          return;
        }
        created += 1;
      }
    }

    await supabase.from("book_imports").update({ status: "imported" }).eq("id", selected);
    setBusy(false);
    setFlash(`أُدرجت ${created} عناصر كمسودات. أكملها من صفحة الدروس ثم أرسلها للمراجعة.`);
    await load();
  };

  return (
    <div className="space-y-4">
      <PageHead
        title="استيراد الكتب"
        sub="كتاب واحد أو دفعة: يُكتشف المكرر بالبصمة قبل الاستخراج، والنتائج تُراجع قبل الإدراج."
      />

      {flash ? <Notice tone="success">{flash}</Notice> : null}

      <Panel title="كتاب جديد">
        <div className="grid gap-3 sm:grid-cols-2">
          <Field label="ملف PDF">
            <input
              type="file"
              accept="application/pdf"
              className={inputClass}
              onChange={(e) => void onFile(e.target.files?.[0] ?? null)}
            />
          </Field>
          <Field label="عنوان الكتاب">
            <input className={inputClass} value={title} onChange={(e) => setTitle(e.target.value)} placeholder="اللغة العربية — الأولى ابتدائي" />
          </Field>
          <Field label="المستوى">
            <select className={inputClass} value={levelId} onChange={(e) => setLevelId(e.target.value)}>
              <option value="">— اختر —</option>
              {levels.rows.map((l) => (
                <option key={l.id} value={l.id}>{l.name}</option>
              ))}
            </select>
          </Field>
          <Field label="المادة">
            <select className={inputClass} value={subjectId} onChange={(e) => setSubjectId(e.target.value)}>
              <option value="">— اختر —</option>
              {subjects.rows
                .filter((s) => !levelId || s.level_id === levelId)
                .map((s) => (
                  <option key={s.id} value={s.id}>{s.name}</option>
                ))}
            </select>
          </Field>
          <Field label="عدد الصفحات">
            <input className={inputClass} inputMode="numeric" value={pageCount} onChange={(e) => setPageCount(e.target.value)} />
          </Field>
          <Field label="البصمة (تُحسب من الملف)">
            <input className={`${inputClass} font-mono text-[11px]`} readOnly value={fileHash} placeholder="تُحسب عند اختيار الملف" />
          </Field>
          <Field label="فهرس الكتاب (نص)" hint="ألصق الفهرس كما ورد في الكتاب؛ يُستخدم للاستخراج الآلي أو للمراجعة اليدوية.">
            <textarea className={`${inputClass} min-h-[110px]`} value={toc} onChange={(e) => setToc(e.target.value)} />
          </Field>
        </div>
        <div className="mt-3 flex flex-wrap gap-2">
          <Btn onClick={() => void createImport()} disabled={busy || !title}>
            تسجيل الكتاب
          </Btn>
          {!aiEndpoint ? <Notice tone="info">الاستخراج الآلي غير مهيأ على هذا النشر؛ الإدخال اليدوي يعمل بالكامل.</Notice> : null}
        </div>
      </Panel>

      <Panel title="الكتب المسجّلة">
        {loading ? (
          <Spinner />
        ) : imports.length === 0 ? (
          <EmptyState title="لا كتب بعد" desc="سجّل أول كتاب لتبدأ الاستخراج." />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-right text-[13px]">
              <thead className="text-[11px] text-outline">
                <tr>
                  <th className="p-2 font-bold">الكتاب</th>
                  <th className="p-2 font-bold">المستوى</th>
                  <th className="p-2 font-bold">الحالة</th>
                  <th className="p-2 font-bold">الصفحات</th>
                  <th className="p-2 font-bold">اختيار</th>
                </tr>
              </thead>
              <tbody>
                {imports.map((row) => (
                  <tr key={row.id} className={`border-t border-surface-high ${selected === row.id ? "bg-brand-soft" : ""}`}>
                    <td className="p-2 font-bold text-ink">{row.title}</td>
                    <td className="p-2 text-outline">{labelOf(levels.rows, row.level_id ?? "")}</td>
                    <td className="p-2">{importStatus[row.status] ?? row.status}</td>
                    <td className="p-2 tabular-nums">{row.page_count ?? "—"}</td>
                    <td className="p-2">
                      <Btn variant="ghost" onClick={() => setSelected(row.id)}>فتح</Btn>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Panel>

      {selected ? (
        <Panel title="مراجعة نتائج الاستخراج">
          <div className="mb-3 flex flex-wrap items-end gap-2">
            <Field label="نوع العنصر">
              <select className={inputClass} value={itemKind} onChange={(e) => setItemKind(e.target.value as "unit" | "lesson")}>
                <option value="unit">وحدة</option>
                <option value="lesson">درس</option>
              </select>
            </Field>
            <Field label="العنوان">
              <input className={inputClass} value={itemTitle} onChange={(e) => setItemTitle(e.target.value)} placeholder="الوحدة الأولى" />
            </Field>
            <Btn variant="secondary" onClick={() => void addItem()} disabled={busy || !itemTitle}>
              إضافة يدوية
            </Btn>
            <Btn onClick={() => void askAi()} disabled={busy}>
              استخراج آلي
            </Btn>
          </div>

          {items.length === 0 ? (
            <EmptyState title="لا عناصر مستخرجة" desc="استخدم الاستخراج الآلي أو أضف العناصر يدويًا." />
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-right text-[13px]">
                <thead className="text-[11px] text-outline">
                  <tr>
                    <th className="p-2 font-bold">#</th>
                    <th className="p-2 font-bold">النوع</th>
                    <th className="p-2 font-bold">العنوان</th>
                    <th className="p-2 font-bold">الصفحات</th>
                    <th className="p-2 font-bold">القرار</th>
                  </tr>
                </thead>
                <tbody>
                  {items.map((item) => (
                    <tr key={item.id} className="border-t border-surface-high">
                      <td className="p-2 tabular-nums">{item.position}</td>
                      <td className="p-2">{item.kind === "unit" ? "وحدة" : "درس"}</td>
                      <td className="p-2 font-bold text-ink">
                        {item.parent_ref ? <span className="text-outline">{item.parent_ref} / </span> : null}
                        {item.title}
                      </td>
                      <td className="p-2 tabular-nums">{item.page_from ?? "—"}–{item.page_to ?? "—"}</td>
                      <td className="p-2">
                        <div className="flex flex-wrap gap-2">
                          <Btn variant="secondary" onClick={() => void setItemStatus(item, "accepted")} disabled={item.status === "accepted"}>
                            اعتماد
                          </Btn>
                          <Btn variant="ghost" onClick={() => void setItemStatus(item, "rejected")} disabled={item.status === "rejected"}>
                            رفض
                          </Btn>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          <div className="mt-3">
            <Btn onClick={() => void materialise()} disabled={busy}>
              إدراج المعتمد في المنهاج
            </Btn>
          </div>
        </Panel>
      ) : null}
    </div>
  );
}
