import { supabase } from "../lib/supabase";
import type { HubKind, HubLink, HubNode, TicketStatusRow } from "./graph";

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
  project_slug: string | null;
  x: number | null;
  y: number | null;
  archived_at: string | null;
}

interface LinkRow {
  a_id: string;
  b_id: string;
}

export interface HubMap {
  nodes: HubNode[];
  links: HubLink[];
  projectColors: Map<string, string>;
}

export interface HubCounts {
  tickets: TicketStatusRow[];
  closedStatuses: string[];
}

function unwrap<T>({ data, error }: Response<T>): T {
  if (error && MISSING_TABLE_CODES.has(error.code ?? "")) {
    throw new Error(HUB_MISSING);
  }
  if (error) throw new Error(error.message);
  return data as T;
}

export async function fetchHubMap(): Promise<HubMap> {
  const [nodes, links, projects] = await Promise.all([
    supabase
      .from("hub_nodes")
      .select(
        "id, label, parent_id, kind, url, project_slug, x, y, archived_at",
      )
      .order("created_at"),
    supabase.from("hub_links").select("a_id, b_id"),
    supabase.from("projects").select("slug, color"),
  ]);
  return {
    nodes: (unwrap<NodeRow[]>(nodes) ?? []).map((row) => ({
      id: row.id,
      label: row.label,
      parentId: row.parent_id,
      kind: row.kind,
      url: row.url,
      projectSlug: row.project_slug,
      x: row.x,
      y: row.y,
      archivedAt: row.archived_at,
    })),
    links: (unwrap<LinkRow[]>(links) ?? []).map((row) => ({
      aId: row.a_id,
      bId: row.b_id,
    })),
    projectColors: new Map(
      (unwrap<Array<{ slug: string; color: string }>>(projects) ?? []).map(
        (p) => [p.slug, p.color],
      ),
    ),
  };
}

export async function fetchHubCounts(): Promise<HubCounts> {
  const [tickets, statuses] = await Promise.all([
    supabase.from("tickets").select("project_slug, status"),
    supabase.from("statuses").select("key, closed"),
  ]);
  return {
    tickets: (
      unwrap<Array<{ project_slug: string; status: string }>>(tickets) ?? []
    ).map((row) => ({ projectSlug: row.project_slug, status: row.status })),
    closedStatuses: (
      unwrap<Array<{ key: string; closed: boolean }>>(statuses) ?? []
    )
      .filter((s) => s.closed)
      .map((s) => s.key),
  };
}

export async function saveNodePosition(
  id: string,
  x: number,
  y: number,
): Promise<void> {
  const rows = unwrap(
    await supabase.from("hub_nodes").update({ x, y }).eq("id", id).select("id"),
  );
  if (!rows || rows.length === 0) {
    throw new Error("Aucune ligne modifiée : session expirée ou accès refusé.");
  }
}
