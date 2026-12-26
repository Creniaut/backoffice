import { supabase } from "../lib/supabase";
import type { MetricRow } from "./metrics";

export const ROADMAP_MISSING =
  "La table des relevés n'existe pas encore : la migration de la roadmap doit être appliquée à la base.";

const MISSING_TABLE_CODES = new Set(["42P01", "PGRST205"]);

export async function fetchRoadmapMetrics(): Promise<MetricRow[]> {
  const { data, error } = await supabase
    .from("roadmap_metrics")
    .select("metric, day, value")
    .order("day");
  if (error && MISSING_TABLE_CODES.has(error.code ?? "")) {
    throw new Error(ROADMAP_MISSING);
  }
  if (error) throw new Error(error.message);
  return (
    (data as Array<{ metric: string; day: string; value: number | string }>) ??
    []
  ).map((row) => ({
    metric: row.metric,
    day: row.day,
    value: Number(row.value),
  }));
}
