export type HubKind = "tasks" | "tool" | "document" | "group";

export interface HubNode {
  id: string;
  label: string;
  parentId: string | null;
  kind: HubKind;
  url: string | null;
  description: string | null;
  projectSlug: string | null;
  kpi: string | null;
  kpiLabel: string | null;
  position: number;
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

export interface TicketRow extends TicketStatusRow {
  id: number;
  title: string;
  hubNodeId: string | null;
}

export interface SubjectTickets {
  open: TicketRow[];
  ideas: TicketRow[];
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
  description: string | null;
  projectSlug: string | null;
  kpi: string | null;
  kpiLabel: string | null;
  position: number;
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
    return {
      id: node.id,
      label: node.label,
      parentId: node.parentId && byId.has(node.parentId) ? node.parentId : null,
      kind: node.kind,
      depth: chain.length - 1,
      branch: (chain[1] ?? chain[0]).id,
      url: node.url,
      description: node.description,
      projectSlug: node.projectSlug,
      kpi: node.kpi,
      kpiLabel: node.kpiLabel,
      position: node.position,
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

export function drawerAction(nodes: GraphNode[], node: GraphNode): ClickAction {
  const direct = clickAction(node);
  if (direct || node.kind !== "group") return direct;
  if (node.depth === 0) return { type: "board", to: "/todo" };
  const project = projectOf(nodes, node);
  return project ? { type: "board", to: `/todo/${project}` } : null;
}

// Projet du tableau d'un sujet : le sien pour « Tâches », celui de ses tâches pour une activité.
export function projectOf(nodes: GraphNode[], node: GraphNode): string | null {
  if (node.kind === "tasks") return node.projectSlug;
  if (node.kind !== "group" || node.depth === 0) return null;
  const tasks = nodes.find(
    (n) => n.parentId === node.id && n.kind === "tasks" && n.projectSlug,
  );
  return tasks?.projectSlug ?? null;
}

export function subjectTickets(
  node: Pick<GraphNode, "id">,
  project: string | null,
  tickets: TicketRow[],
  closedStatuses: string[],
): SubjectTickets {
  const closed = new Set(closedStatuses);
  const mine = tickets.filter(
    (t) =>
      !closed.has(t.status) &&
      (project !== null ? t.projectSlug === project : t.hubNodeId === node.id),
  );
  return {
    open: mine.filter((t) => t.status !== IDEA_STATUS),
    ideas: mine.filter((t) => t.status === IDEA_STATUS),
  };
}

export function lineageLabels(nodes: GraphNode[], node: GraphNode): string[] {
  const byId = new Map(nodes.map((n) => [n.id, n]));
  const labels: string[] = [];
  let parent = node.parentId ? byId.get(node.parentId) : undefined;
  while (parent && labels.length < nodes.length) {
    labels.unshift(parent.label);
    parent = parent.parentId ? byId.get(parent.parentId) : undefined;
  }
  return labels;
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

export function treeOrder(nodes: GraphNode[]): GraphNode[] {
  const children = new Map<string | null, GraphNode[]>();
  for (const node of nodes) {
    children.set(node.parentId, [...(children.get(node.parentId) ?? []), node]);
  }
  const ordered: GraphNode[] = [];
  const visit = (parentId: string | null) => {
    const list = [...(children.get(parentId) ?? [])].sort(byOrder);
    for (const node of list) {
      ordered.push(node);
      visit(node.id);
    }
  };
  visit(null);
  return ordered;
}

export type MapRole = "root" | "branch" | "leaf";

export interface MapBox {
  node: GraphNode;
  role: MapRole;
  x: number;
  y: number;
  w: number;
  h: number;
}

export interface MapPath {
  key: string;
  d: string;
  kind: "trunk" | "leaf" | "cross";
}

export interface MapLayout {
  width: number;
  height: number;
  boxes: MapBox[];
  paths: MapPath[];
}

const LEAF = { w: 156, h: 46 };
const BRANCH = { w: 184, h: 58 };
const ROOT = { w: 168, h: 64 };
const GAP = 10;
const GROUP_GAP = 26;
const PAD = 20;
const LEAF_GUTTER = 40;
const TRUNK_GUTTER = 48;

function byLabel(a: GraphNode, b: GraphNode): number {
  return a.label.localeCompare(b.label, "fr");
}

// Parmi les sujets d'un même parent : `position` d'abord (le plus petit en premier), puis l'ordre alphabétique.
function byOrder(a: GraphNode, b: GraphNode): number {
  return a.position - b.position || byLabel(a, b);
}

// Chiffre clé d'un sujet, écrit en base : « 5,2 k vues ».
export function kpiText(
  node: Pick<GraphNode, "kpi" | "kpiLabel">,
): string | null {
  return node.kpi ? `${node.kpi} ${node.kpiLabel ?? ""}`.trim() : null;
}

// Un lien part du bord de la boîte qui regarde l'autre ; deux boîtes de la même colonne se relient par leur bord droit.
function curve(a: MapBox, b: MapBox): string {
  const y1 = a.y + a.h / 2;
  const y2 = b.y + b.h / 2;
  if (a.x === b.x) {
    const x1 = a.x + a.w;
    const x2 = b.x + b.w;
    const out = Math.max(x1, x2) + LEAF_GUTTER / 2;
    return `M${x1} ${y1} C${out} ${y1} ${out} ${y2} ${x2} ${y2}`;
  }
  const forward = b.x > a.x;
  const x1 = forward ? a.x + a.w : a.x;
  const x2 = forward ? b.x : b.x + b.w;
  const mid = (x1 + x2) / 2;
  return `M${x1} ${y1} C${mid} ${y1} ${mid} ${y2} ${x2} ${y2}`;
}

// Carte en colonnes : la racine au centre, les activités de part et d'autre, leurs sujets alignés à l'extérieur,
// chaque niveau plus profond dans une colonne de plus vers l'extérieur, à côté de son parent.
// Les positions se calculent à partir des sujets : rien à enregistrer, rien qui bouge d'un chargement à l'autre.
export function layoutMap(nodes: GraphNode[], links: GraphLink[]): MapLayout {
  const root = nodes.find((n) => n.depth === 0);
  if (!root) return { width: 0, height: 0, boxes: [], paths: [] };
  const branches = nodes
    .filter((n) => n.id === n.branch && n.id !== root.id)
    .sort(byOrder);
  const childrenOf = (parent: GraphNode) =>
    nodes
      .filter((n) => n.parentId === parent.id && n.depth === parent.depth + 1)
      .sort(
        (a, b) =>
          a.position - b.position ||
          Number(b.kind === "tasks") - Number(a.kind === "tasks") ||
          byLabel(a, b),
      );
  const stack = (list: GraphNode[]): number =>
    list.reduce((sum, n) => sum + tall(n, LEAF.h) + GAP, -GAP);
  const tall = (node: GraphNode, own: number) =>
    Math.max(own, stack(childrenOf(node)));
  const sideHeight = (side: GraphNode[]) =>
    side.reduce((sum, b) => sum + tall(b, BRANCH.h), 0) +
    Math.max(0, side.length - 1) * GROUP_GAP;
  const STEP = LEAF.w + LEAF_GUTTER;
  const extra = (side: GraphNode[]) =>
    STEP *
    Math.max(
      0,
      ...nodes
        .filter((n) => side.some((b) => b.id === n.branch))
        .map((n) => n.depth - 2),
    );

  const right = branches.slice(0, Math.ceil(branches.length / 2));
  const left = branches.slice(right.length);
  const inner = Math.max(ROOT.h, sideHeight(left), sideHeight(right));
  const leftWidth =
    left.length > 0
      ? extra(left) + LEAF.w + LEAF_GUTTER + BRANCH.w + TRUNK_GUTTER
      : 0;
  const rightWidth =
    right.length > 0
      ? TRUNK_GUTTER + BRANCH.w + LEAF_GUTTER + LEAF.w + extra(right)
      : 0;
  const rootX = PAD + leftWidth;

  const boxes: MapBox[] = [
    {
      node: root,
      role: "root",
      x: rootX,
      y: PAD + (inner - ROOT.h) / 2,
      ...ROOT,
    },
  ];
  const placeChildren = (
    parent: GraphNode,
    height: number,
    top: number,
    x: number,
    step: number,
  ) => {
    const children = childrenOf(parent);
    let y = top + (height - stack(children)) / 2;
    for (const child of children) {
      const span = tall(child, LEAF.h);
      boxes.push({
        node: child,
        role: "leaf",
        x,
        y: y + (span - LEAF.h) / 2,
        ...LEAF,
      });
      placeChildren(child, span, y, x + step, step);
      y += span + GAP;
    }
  };
  const place = (
    side: GraphNode[],
    branchX: number,
    leafX: number,
    step: number,
  ) => {
    let y = PAD + (inner - sideHeight(side)) / 2;
    for (const branch of side) {
      const height = tall(branch, BRANCH.h);
      boxes.push({
        node: branch,
        role: "branch",
        x: branchX,
        y: y + (height - BRANCH.h) / 2,
        ...BRANCH,
      });
      placeChildren(branch, height, y, leafX, step);
      y += height + GROUP_GAP;
    }
  };
  place(
    left,
    PAD + extra(left) + LEAF.w + LEAF_GUTTER,
    PAD + extra(left),
    -STEP,
  );
  place(
    right,
    rootX + ROOT.w + TRUNK_GUTTER,
    rootX + ROOT.w + TRUNK_GUTTER + BRANCH.w + LEAF_GUTTER,
    STEP,
  );

  const byId = new Map(boxes.map((box) => [box.node.id, box]));
  const paths = links.flatMap((link): MapPath[] => {
    const a = byId.get(link.source);
    const b = byId.get(link.target);
    if (!a || !b) return [];
    return [
      {
        key: `${link.source}>${link.target}`,
        d: curve(a, b),
        kind: link.cross ? "cross" : link.trunk ? "trunk" : "leaf",
      },
    ];
  });
  return {
    width: rootX + ROOT.w + rightWidth + PAD,
    height: inner + 2 * PAD,
    boxes,
    paths,
  };
}

// Ordre des boîtes de même rang quand `id` est lâchée, son centre au point (x, y) de la carte `base` :
// un sujet se range parmi ceux de son parent, une activité prend une place à gauche ou à droite de la racine.
// Renvoie les identifiants dans leur nouvel ordre (à écrire dans `position`), ou null si la boîte ne se déplace pas.
export function dropOrder(
  base: MapLayout,
  id: string,
  x: number,
  y: number,
): string[] | null {
  const held = base.boxes.find((box) => box.node.id === id);
  const root = base.boxes.find((box) => box.role === "root");
  if (!held || !root || held.role === "root") return null;
  const above = (box: MapBox) => box.y + box.h / 2 < y;
  const insert = (others: MapBox[], at: number) => {
    const ids = others.map((box) => box.node.id);
    ids.splice(at, 0, id);
    return ids;
  };
  const byY = (a: MapBox, b: MapBox) => a.y - b.y;
  if (held.role === "leaf") {
    const others = base.boxes
      .filter(
        (box) =>
          box.role === "leaf" &&
          box.node.parentId === held.node.parentId &&
          box !== held,
      )
      .sort(byY);
    return insert(others, others.filter(above).length);
  }
  const branches = base.boxes.filter((box) => box.role === "branch");
  const rightCount = Math.ceil(branches.length / 2);
  const others = branches.filter((box) => box !== held);
  const right = others.filter((box) => box.x > root.x).sort(byY);
  const left = others.filter((box) => box.x < root.x).sort(byY);
  const at =
    x >= root.x + root.w / 2
      ? Math.min(right.filter(above).length, rightCount - 1)
      : Math.min(rightCount + left.filter(above).length, others.length);
  return insert([...right, ...left], at);
}
