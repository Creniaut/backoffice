export type HubKind = "tasks" | "tool" | "document" | "group";

export interface HubNode {
  id: string;
  label: string;
  parentId: string | null;
  kind: HubKind;
  url: string | null;
  projectSlug: string | null;
  x: number | null;
  y: number | null;
  archivedAt: string | null;
}

export interface HubLink {
  aId: string;
  bId: string;
}

export interface TicketStatusRow {
  projectSlug: string;
  status: string;
}

export interface TicketCount {
  open: number;
  ideas: number;
}

export interface GraphNode {
  id: string;
  label: string;
  parentId: string | null;
  kind: HubKind;
  depth: number;
  branch: string;
  url: string | null;
  projectSlug: string | null;
  fx?: number;
  fy?: number;
}

export interface GraphLink {
  source: string;
  target: string;
  cross: boolean;
  trunk: boolean;
}

export type ClickAction =
  { type: "board"; to: string } | { type: "external"; url: string } | null;

export const IDEA_STATUS = "idea";

export function visibleNodes(nodes: HubNode[]): HubNode[] {
  const byId = new Map(nodes.map((n) => [n.id, n]));
  const visible = (node: HubNode): boolean => {
    const seen = new Set<string>();
    let current: HubNode | undefined = node;
    while (current && !seen.has(current.id)) {
      if (current.archivedAt) return false;
      seen.add(current.id);
      current = current.parentId ? byId.get(current.parentId) : undefined;
    }
    return true;
  };
  return nodes.filter(visible);
}

export function buildGraph(
  nodes: HubNode[],
  links: HubLink[],
): { nodes: GraphNode[]; links: GraphLink[] } {
  const shown = visibleNodes(nodes);
  const byId = new Map(shown.map((n) => [n.id, n]));
  const lineage = (node: HubNode): HubNode[] => {
    const chain: HubNode[] = [];
    let current: HubNode | undefined = node;
    while (current && !chain.includes(current)) {
      chain.unshift(current);
      current = current.parentId ? byId.get(current.parentId) : undefined;
    }
    return chain;
  };
  const graphNodes = shown.map((node): GraphNode => {
    const chain = lineage(node);
    const placed =
      node.x !== null && node.y !== null ? { fx: node.x, fy: node.y } : {};
    return {
      id: node.id,
      label: node.label,
      parentId: node.parentId && byId.has(node.parentId) ? node.parentId : null,
      kind: node.kind,
      depth: chain.length - 1,
      branch: (chain[1] ?? chain[0]).id,
      url: node.url,
      projectSlug: node.projectSlug,
      ...placed,
    };
  });
  const tree = shown
    .filter((n) => n.parentId !== null && byId.has(n.parentId))
    .map((n) => ({
      source: n.parentId as string,
      target: n.id,
      cross: false,
      trunk: byId.get(n.parentId as string)?.parentId === null,
    }));
  const cross = links
    .filter((l) => byId.has(l.aId) && byId.has(l.bId))
    .map((l) => ({ source: l.aId, target: l.bId, cross: true, trunk: false }));
  return { nodes: graphNodes, links: [...tree, ...cross] };
}

export function neighbours(links: GraphLink[], id: string): Set<string> {
  const around = new Set([id]);
  for (const link of links) {
    if (link.source === id) around.add(link.target);
    if (link.target === id) around.add(link.source);
  }
  return around;
}

export function countTickets(
  tickets: TicketStatusRow[],
  closedStatuses: string[],
): Map<string, TicketCount> {
  const closed = new Set(closedStatuses);
  const counts = new Map<string, TicketCount>();
  for (const ticket of tickets) {
    if (closed.has(ticket.status)) continue;
    const count = counts.get(ticket.projectSlug) ?? { open: 0, ideas: 0 };
    if (ticket.status === IDEA_STATUS) count.ideas += 1;
    else count.open += 1;
    counts.set(ticket.projectSlug, count);
  }
  return counts;
}

export function clickAction(
  node: Pick<GraphNode, "kind" | "url" | "projectSlug">,
): ClickAction {
  if (node.kind === "tasks" && node.projectSlug) {
    return { type: "board", to: `/todo/${node.projectSlug}` };
  }
  if (node.url) return { type: "external", url: node.url };
  return null;
}

export function isPending(
  node: Pick<GraphNode, "kind" | "url" | "projectSlug">,
): boolean {
  return node.kind !== "group" && clickAction(node) === null;
}

export function countLabel(count: TicketCount | undefined): string {
  const open = count?.open ?? 0;
  const ideas = count?.ideas ?? 0;
  const openText = `${open} ouverte${open > 1 ? "s" : ""}`;
  return ideas > 0
    ? `${openText} · ${ideas} idée${ideas > 1 ? "s" : ""}`
    : openText;
}

export function branchColors(
  nodes: GraphNode[],
  projectColors: Map<string, string>,
): Map<string, string> {
  const colors = new Map<string, string>();
  for (const node of nodes) {
    const color = node.projectSlug
      ? projectColors.get(node.projectSlug)
      : undefined;
    if (color && !colors.has(node.branch)) colors.set(node.branch, color);
  }
  return colors;
}

export function treeOrder(nodes: GraphNode[]): GraphNode[] {
  const children = new Map<string | null, GraphNode[]>();
  for (const node of nodes) {
    children.set(node.parentId, [...(children.get(node.parentId) ?? []), node]);
  }
  const ordered: GraphNode[] = [];
  const visit = (parentId: string | null) => {
    const list = [...(children.get(parentId) ?? [])].sort((a, b) =>
      a.label.localeCompare(b.label, "fr"),
    );
    for (const node of list) {
      ordered.push(node);
      visit(node.id);
    }
  };
  visit(null);
  return ordered;
}
