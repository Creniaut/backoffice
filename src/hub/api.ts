import { supabase } from "../lib/supabase";
import type { HubKind, HubLink, HubNode, TicketRow } from "./graph";

export const HUB_MISSING =
  "Les tables de la carte n'existent pas encore : la migration du hub doit être appliquée à la base.";

const MISSING_TABLE_CODES = new Set(["42P01", "PGRST205"]);

interface Response<T> {
  data: T | null;
  error: { message: string; code?: string } | null;
}

interface NodeRow {
  id: string;
  label: string;
  parent_id: string | null;
  kind: HubKind;
  url: string | null;
  description: string | null;
  project_slug: string | null;
  kpi: string | null;
  kpi_label: string | null;
  position: number;
  archived_at: string | null;
}

interface LinkRow {
  a_id: string;
  b_id: string;
}

export interface HubMap {
  nodes: HubNode[];
  links: HubLink[];
}

export interface HubCounts {
  tickets: TicketRow[];
  closedStatuses: string[];
  statusLabels: Record<string, string>;
}

function unwrap<T>({ data, error }: Response<T>): T {
  if (error && MISSING_TABLE_CODES.has(error.code ?? "")) {
    throw new Error(HUB_MISSING);
  }
  if (error) throw new Error(error.message);
  return data as T;
}

export async function fetchHubMap(): Promise<HubMap> {
  const [nodes, links] = await Promise.all([
    supabase
      .from("hub_nodes")
      .select(
        "id, label, parent_id, kind, url, description, project_slug, kpi, kpi_label, position, archived_at",
      )
      .order("created_at"),
    supabase.from("hub_links").select("a_id, b_id"),
  ]);
  return {
    nodes: (unwrap<NodeRow[]>(nodes) ?? []).map((row) => ({
      id: row.id,
      label: row.label,
      parentId: row.parent_id,
      kind: row.kind,
      url: row.url,
      description: row.description,
      projectSlug: row.project_slug,
      kpi: row.kpi,
      kpiLabel: row.kpi_label,
      position: row.position,
      archivedAt: row.archived_at,
    })),
    links: (unwrap<LinkRow[]>(links) ?? []).map((row) => ({
      aId: row.a_id,
      bId: row.b_id,
    })),
  };
}

// Écrit l'ordre des sujets d'un même rang : le premier de la liste reçoit la position 0.
export async function saveNodeOrder(ids: string[]): Promise<void> {
  const results = await Promise.all(
    ids.map((id, position) =>
      supabase.from("hub_nodes").update({ position }).eq("id", id).select("id"),
    ),
  );
  for (const result of results) {
    const rows = unwrap<Array<{ id: string }>>(result);
    if (!rows || rows.length === 0) {
      throw new Error(
        "Aucune ligne modifiée : session expirée ou accès refusé.",
      );
    }
  }
}

export async function fetchHubCounts(): Promise<HubCounts> {
  const [tickets, statuses] = await Promise.all([
    supabase
      .from("tickets")
      .select("id, title, project_slug, status, hub_node_id")
      .order("position"),
    supabase.from("statuses").select("key, label, closed"),
  ]);
  const statusRows =
    unwrap<Array<{ key: string; label: string; closed: boolean }>>(statuses) ??
    [];
  return {
    tickets: (
      unwrap<
        Array<{
          id: number;
          title: string;
          project_slug: string;
          status: string;
          hub_node_id: string | null;
        }>
      >(tickets) ?? []
    ).map((row) => ({
      id: row.id,
      title: row.title,
      projectSlug: row.project_slug,
      status: row.status,
      hubNodeId: row.hub_node_id,
    })),
    closedStatuses: statusRows.filter((s) => s.closed).map((s) => s.key),
    statusLabels: Object.fromEntries(statusRows.map((s) => [s.key, s.label])),
  };
}
