import {
  branchTones,
  buildGraph,
  clickAction,
  countLabel,
  countTickets,
  isPending,
  neighbours,
  treeOrder,
  type HubNode,
} from "./graph";

function node(partial: Partial<HubNode> & Pick<HubNode, "id">): HubNode {
  return {
    label: partial.id,
    parentId: null,
    kind: "group",
    url: null,
    projectSlug: null,
    x: null,
    y: null,
    archivedAt: null,
    ...partial,
  };
}

const rows: HubNode[] = [
  node({ id: "sas" }),
  node({ id: "notias", parentId: "sas" }),
  node({
    id: "tasks",
    parentId: "notias",
    kind: "tasks",
    projectSlug: "notia",
  }),
  node({
    id: "analytics",
    parentId: "notias",
    kind: "tool",
    url: "https://analytics.notias.fr",
    x: 10,
    y: -4,
  }),
  node({ id: "legal", parentId: "notias", kind: "document" }),
  node({ id: "old", parentId: "notias", archivedAt: "2026-12-01" }),
  node({ id: "under-old", parentId: "old", kind: "tool" }),
];

describe("buildGraph", () => {
  const graph = buildGraph(rows, [
    { aId: "analytics", bId: "tasks" },
    { aId: "analytics", bId: "old" },
  ]);

  it("hides archived subjects and their children", () => {
    expect(graph.nodes.map((n) => n.id)).toEqual([
      "sas",
      "notias",
      "tasks",
      "analytics",
      "legal",
    ]);
  });

  it("links each subject to its parent and keeps visible cross links", () => {
    expect(graph.links).toEqual([
      { source: "sas", target: "notias", cross: false, trunk: true },
      { source: "notias", target: "tasks", cross: false, trunk: false },
      { source: "notias", target: "analytics", cross: false, trunk: false },
      { source: "notias", target: "legal", cross: false, trunk: false },
      { source: "analytics", target: "tasks", cross: true, trunk: false },
    ]);
  });

  it("fixes a subject at its saved position", () => {
    const analytics = graph.nodes.find((n) => n.id === "analytics");
    const tasks = graph.nodes.find((n) => n.id === "tasks");
    expect(analytics).toMatchObject({ fx: 10, fy: -4 });
    expect(tasks).not.toHaveProperty("fx");
  });

  it("computes depth and branch", () => {
    const tasks = graph.nodes.find((n) => n.id === "tasks");
    expect(tasks).toMatchObject({ depth: 2, branch: "notias" });
    expect(graph.nodes[0]).toMatchObject({ depth: 0, branch: "sas" });
  });

  it("orders the accessible list as a tree", () => {
    expect(treeOrder(graph.nodes).map((n) => n.id)).toEqual([
      "sas",
      "notias",
      "analytics",
      "legal",
      "tasks",
    ]);
  });

  it("finds the neighbours of a subject", () => {
    expect([...neighbours(graph.links, "analytics")].sort()).toEqual([
      "analytics",
      "notias",
      "tasks",
    ]);
  });

  it("gives each branch its own tone, in a stable order", () => {
    const tones = branchTones(graph.nodes);
    const branches = graph.nodes.filter((n) => n.depth === 1).map((n) => n.id);
    expect([...tones.keys()]).toEqual([...branches].sort());
    expect(new Set(tones.values()).size).toBe(branches.length);
  });
});

describe("countTickets", () => {
  it("counts open tickets and ideas apart, ignoring closed ones", () => {
    const counts = countTickets(
      [
        { projectSlug: "notia", status: "todo" },
        { projectSlug: "notia", status: "doing" },
        { projectSlug: "notia", status: "idea" },
        { projectSlug: "notia", status: "done" },
        { projectSlug: "kids", status: "archived" },
      ],
      ["done", "archived"],
    );
    expect(counts.get("notia")).toEqual({ open: 2, ideas: 1 });
    expect(counts.has("kids")).toBe(false);
  });

  it("writes the count label", () => {
    expect(countLabel(undefined)).toBe("0 ouverte");
    expect(countLabel({ open: 3, ideas: 1 })).toBe("3 ouvertes · 1 idée");
  });
});

describe("clickAction", () => {
  it("opens the board filtered on the project for a tasks subject", () => {
    expect(
      clickAction({ kind: "tasks", url: null, projectSlug: "kids" }),
    ).toEqual({ type: "board", to: "/todo/kids" });
  });

  it("opens the tool for a subject with a url", () => {
    expect(
      clickAction({ kind: "tool", url: "https://x.fr", projectSlug: null }),
    ).toEqual({ type: "external", url: "https://x.fr" });
  });

  it("does nothing for a subject without url", () => {
    const legal = { kind: "document" as const, url: null, projectSlug: null };
    expect(clickAction(legal)).toBeNull();
    expect(isPending(legal)).toBe(true);
    expect(isPending({ kind: "group", url: null, projectSlug: null })).toBe(
      false,
    );
  });
});
