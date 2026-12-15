import {
  branchTones,
  buildGraph,
  clickAction,
  countLabel,
  countTickets,
  drawerAction,
  lineageLabels,
  subjectTickets,
  isPending,
  neighbours,
  treeOrder,
  type HubNode,
  type TicketRow,
} from "./graph";

function node(partial: Partial<HubNode> & Pick<HubNode, "id">): HubNode {
  return {
    label: partial.id,
    parentId: null,
    kind: "group",
    url: null,
    description: null,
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

describe("drawer", () => {
  const graph = buildGraph(rows, []);
  const tickets: TicketRow[] = [
    {
      id: 1,
      title: "a",
      projectSlug: "notia",
      status: "todo",
      hubNodeId: null,
    },
    {
      id: 2,
      title: "b",
      projectSlug: "notia",
      status: "idea",
      hubNodeId: "analytics",
    },
    {
      id: 3,
      title: "c",
      projectSlug: "notia",
      status: "done",
      hubNodeId: "analytics",
    },
    {
      id: 4,
      title: "d",
      projectSlug: "societe",
      status: "doing",
      hubNodeId: "analytics",
    },
  ];
  const find = (id: string) => {
    const found = graph.nodes.find((n) => n.id === id);
    if (!found) throw new Error(id);
    return found;
  };
  const ids = (list: TicketRow[]) => list.map((ticket) => ticket.id);

  it("lists a tasks subject's tickets by project, ideas apart, closed ones out", () => {
    const mine = subjectTickets(find("tasks"), tickets, ["done"]);
    expect(ids(mine.open)).toEqual([1]);
    expect(ids(mine.ideas)).toEqual([2]);
  });

  it("lists another subject's tickets by attachment, whatever the project", () => {
    const mine = subjectTickets(find("analytics"), tickets, ["done"]);
    expect(ids(mine.open)).toEqual([4]);
    expect(ids(mine.ideas)).toEqual([2]);
  });

  it("sends a group to the board of its tasks and the root to every project", () => {
    expect(drawerAction(graph.nodes, find("notias"))).toEqual({
      type: "board",
      to: "/todo/notia",
    });
    expect(drawerAction(graph.nodes, find("sas"))).toEqual({
      type: "board",
      to: "/todo",
    });
    expect(drawerAction(graph.nodes, find("legal"))).toBeNull();
    expect(drawerAction(graph.nodes, find("analytics"))).toEqual({
      type: "external",
      url: "https://analytics.notias.fr",
    });
  });

  it("names the parents of a subject, root first", () => {
    expect(lineageLabels(graph.nodes, find("tasks"))).toEqual([
      "sas",
      "notias",
    ]);
    expect(lineageLabels(graph.nodes, find("sas"))).toEqual([]);
  });
});
