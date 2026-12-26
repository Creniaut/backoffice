import type { Milestone } from "./plan";

export interface MetricRow {
  metric: string;
  day: string;
  value: number;
}

export type MilestoneState = "upcoming" | "met" | "missed" | "unknown";

export const WINDOW_DAYS = 7;

const DAY_MS = 86_400_000;

export function shiftDay(day: string, delta: number): string {
  return new Date(Date.parse(`${day}T00:00:00Z`) + delta * DAY_MS)
    .toISOString()
    .slice(0, 10);
}

export function series(rows: MetricRow[], metric: string): MetricRow[] {
  return rows
    .filter((row) => row.metric === metric)
    .sort((a, b) => a.day.localeCompare(b.day));
}

export function lastDay(rows: MetricRow[], metric: string): string | null {
  return series(rows, metric).at(-1)?.day ?? null;
}

export function average(
  rows: MetricRow[],
  metric: string,
  end: string,
  days = WINDOW_DAYS,
): number | null {
  const start = shiftDay(end, 1 - days);
  const values = series(rows, metric)
    .filter((row) => row.day >= start && row.day <= end)
    .map((row) => row.value);
  if (values.length === 0) return null;
  return values.reduce((sum, value) => sum + value, 0) / values.length;
}

export function latest(rows: MetricRow[], metric: string): number | null {
  return series(rows, metric).at(-1)?.value ?? null;
}

export function milestoneState(
  milestone: Milestone,
  rows: MetricRow[],
  metric: string,
  today: string,
): MilestoneState {
  if (today <= milestone.day) return "upcoming";
  const reached = average(rows, metric, milestone.day);
  if (reached === null) return "unknown";
  return reached >= milestone.target ? "met" : "missed";
}

export function nextMilestone(
  milestones: Milestone[],
  today: string,
): Milestone | null {
  return milestones.find((milestone) => today <= milestone.day) ?? null;
}
