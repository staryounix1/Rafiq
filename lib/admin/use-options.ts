"use client";

import { useEffect, useState } from "react";
import { supabase } from "@/lib/supabase";

export type OptionRow = { id: string; name?: string; title?: string; [key: string]: any };

export function useOptions(table: string, columns = "id,name", order = "sort") {
  const [rows, setRows] = useState<OptionRow[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let alive = true;
    (async () => {
      const { data } = await supabase.from(table).select(columns).order(order);
      if (!alive) return;
      setRows((data ?? []) as unknown as OptionRow[]);
      setLoading(false);
    })();
    return () => {
      alive = false;
    };
  }, [table, columns, order]);

  return { rows, loading };
}

export function labelOf(rows: OptionRow[], id: string): string {
  const row = rows.find((r) => r.id === id);
  return row ? (row.name ?? row.title ?? "—") : "—";
}
