import {
  buildGraph,
  clickAction,
  countLabel,
  countTickets,
  drawerAction,
  lineageLabels,
  subjectTickets,
  dropOrder,
  isPending,
  layoutMap,
  projectOf,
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
    kpi: null,
    kpiLabel: null,
    position: 0,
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
});

describe("layoutMap", () => {
  const wide = buildGraph(
    [
      ...rows,
      node({ id: "kids", parentId: "sas" }),
      node({ id: "book", parentId: "kids", kind: "document" }),
      node({ id: "societe", parentId: "sas" }),
    ],
    [{ aId: "book", bId: "analytics" }],
  );
  const map = layoutMap(wide.nodes, wide.links);
  const box = (id: string) => {
    const found = map.boxes.find((b) => b.node.id === id);
    if (!found) throw new Error(id);
    return found;
  };

  it("gives every subject one box inside the map, none over another", () => {
    expect(map.boxes.map((b) => b.node.id).sort()).toEqual(
      wide.nodes.map((n) => n.id).sort(),
    );
    map.boxes.forEach((a, i) => {
      expect(a.x).toBeGreaterThanOrEqual(0);
      expect(a.y).toBeGreaterThanOrEqual(0);
      expect(a.x + a.w).toBeLessThanOrEqual(map.width);
      expect(a.y + a.h).toBeLessThanOrEqual(map.height);
      for (const b of map.boxes.slice(i + 1)) {
        const apart =
          a.x + a.w <= b.x ||
          b.x + b.w <= a.x ||
          a.y + a.h <= b.y ||
          b.y + b.h <= a.y;
        expect(apart, `${a.node.id} / ${b.node.id}`).toBe(true);
      }
    });
  });

  it("puts the root between its activities and aligns the subjects of a side", () => {
    expect(box("kids").x).toBeGreaterThan(box("sas").x);
    expect(box("societe").x).toBeLessThan(box("sas").x);
    expect(box("tasks").x).toBe(box("analytics").x);
    expect(box("tasks").y).toBeLessThan(box("analytics").y);
  });

  it("ranks activities and subjects by position before their label", () => {
    const ranked = buildGraph(
      [
        node({ id: "sas" }),
        node({ id: "alpha", parentId: "sas" }),
        node({ id: "zeta", parentId: "sas", position: -1 }),
        node({ id: "tasks", parentId: "zeta", kind: "tasks" }),
        node({ id: "code", parentId: "zeta", kind: "tool", position: -1 }),
      ],
      [],
    );
    const placed = layoutMap(ranked.nodes, ranked.links).boxes;
    const at = (id: string) => placed.find((b) => b.node.id === id)!;
    expect(at("zeta").x).toBeGreaterThan(at("sas").x);
    expect(at("alpha").x).toBeLessThan(at("sas").x);
    expect(at("code").y).toBeLessThan(at("tasks").y);
    expect(treeOrder(ranked.nodes).map((n) => n.id)).toEqual([
      "sas",
      "zeta",
      "code",
      "tasks",
      "alpha",
    ]);
  });

  it("ranks a dropped subject among those of its activity", () => {
    const tasks = box("tasks");
    const below = box("legal").y + box("legal").h;
    expect(dropOrder(map, "tasks", tasks.x, tasks.y + 1)).toEqual([
      "tasks",
      "analytics",
      "legal",
    ]);
    expect(dropOrder(map, "tasks", tasks.x, below)).toEqual([
      "analytics",
      "legal",
      "tasks",
    ]);
    expect(dropOrder(map, "sas", 0, 0)).toBeNull();
  });

  it("gives a dropped activity a place on the side it is dropped", () => {
    const right = map.boxes
      .filter((b) => b.role === "branch" && b.x > box("sas").x)
      .sort((a, b) => a.y - b.y)
      .map((b) => b.node.id);
    expect(right).toEqual(["kids", "notias"]);
    expect(dropOrder(map, "societe", map.width, 0)).toEqual([
      "societe",
      "kids",
      "notias",
    ]);
    expect(dropOrder(map, "kids", 0, map.height)).toEqual([
      "notias",
      "societe",
      "kids",
    ]);
    expect(dropOrder(map, "kids", map.width, 0)).toEqual([
      "kids",
      "notias",
      "societe",
    ]);
  });

  it("draws one path per link", () => {
    expect(map.paths.map((p) => p.kind).sort()).toEqual(
      wide.links
        .map((l) => (l.cross ? "cross" : l.trunk ? "trunk" : "leaf"))
        .sort(),
    );
  });

  it("puts deeper subjects one column further out, beside their parent", () => {
    const flatRows = [
      node({ id: "sas" }),
      node({ id: "kids", parentId: "sas", position: -1 }),
      node({ id: "drive", parentId: "kids", kind: "document" }),
      node({ id: "gen", parentId: "kids", kind: "tool", position: 1 }),
      node({ id: "societe", parentId: "sas" }),
      node({ id: "juridique", parentId: "societe", kind: "document" }),
    ];
    const deepRows = [
      ...flatRows,
      node({ id: "pilotage", parentId: "drive", kind: "document" }),
      node({ id: "production", parentId: "drive", position: 1 }),
      node({ id: "images", parentId: "production", kind: "document" }),
      node({ id: "kdp", parentId: "drive", position: 2 }),
      node({ id: "a-publier", parentId: "kdp", kind: "document" }),
      node({ id: "publie", parentId: "kdp", position: 1 }),
      node({ id: "statuts", parentId: "juridique", kind: "document" }),
    ];
    const flat = buildGraph(flatRows, []);
    const deep = buildGraph(deepRows, []);
    const placed = layoutMap(deep.nodes, deep.links);
    const at = (id: string) => placed.boxes.find((b) => b.node.id === id)!;
    const middle = (id: string) => at(id).y + at(id).h / 2;
    const step = at("pilotage").x - at("drive").x;

    expect(placed.boxes).toHaveLength(deep.nodes.length);
    placed.boxes.forEach((a, i) => {
      expect(a.x).toBeGreaterThanOrEqual(0);
      expect(a.x + a.w).toBeLessThanOrEqual(placed.width);
      expect(a.y + a.h).toBeLessThanOrEqual(placed.height);
      for (const b of placed.boxes.slice(i + 1)) {
        const apart =
          a.x + a.w <= b.x ||
          b.x + b.w <= a.x ||
          a.y + a.h <= b.y ||
          b.y + b.h <= a.y;
        expect(apart, `${a.node.id} / ${b.node.id}`).toBe(true);
      }
    });

    expect(at("drive").x).toBe(at("gen").x);
    expect(at("pilotage").x).toBeGreaterThan(at("drive").x + at("drive").w);
    expect(at("kdp").x).toBe(at("pilotage").x);
    expect(at("images").x).toBe(at("pilotage").x + step);
    expect(at("publie").x).toBe(at("images").x);
    expect(at("statuts").x + at("statuts").w).toBeLessThan(at("juridique").x);
    expect(at("juridique").x - at("statuts").x).toBe(step);

    expect(middle("images")).toBe(middle("production"));
    expect(middle("statuts")).toBe(middle("juridique"));
    expect(middle("kdp")).toBe(
      (at("a-publier").y + at("publie").y + at("publie").h) / 2,
    );
    expect(middle("drive")).toBe(
      (at("pilotage").y + at("publie").y + at("publie").h) / 2,
    );
    expect(at("gen").y).toBeGreaterThan(at("publie").y + at("publie").h);

    expect(placed.width).toBe(
      layoutMap(flat.nodes, flat.links).width + 3 * step,
    );
    const path = (key: string) => placed.paths.find((p) => p.key === key)!.d;
    expect(path("kdp>publie")).toMatch(
      new RegExp(`^M${at("kdp").x + at("kdp").w} `),
    );
    expect(path("juridique>statuts")).toMatch(
      new RegExp(`^M${at("juridique").x} `),
    );

    expect(dropOrder(placed, "kdp", at("kdp").x, at("pilotage").y)).toEqual([
      "kdp",
      "pilotage",
      "production",
    ]);
    expect(
      dropOrder(placed, "a-publier", at("publie").x, middle("publie") + 1),
    ).toEqual(["publie", "a-publier"]);
  });

  it("stays empty without subjects", () => {
    expect(layoutMap([], [])).toEqual({
      width: 0,
      height: 0,
      boxes: [],
      paths: [],
    });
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
    const project = projectOf(graph.nodes, find("tasks"));
    const mine = subjectTickets(find("tasks"), project, tickets, ["done"]);
    expect(ids(mine.open)).toEqual([1]);
    expect(ids(mine.ideas)).toEqual([2]);
  });

  it("gives an activity the tickets of its tasks, and no project to the rest", () => {
    const project = projectOf(graph.nodes, find("notias"));
    expect(project).toBe("notia");
    expect(
      ids(subjectTickets(find("notias"), project, tickets, ["done"]).open),
    ).toEqual([1]);
    expect(projectOf(graph.nodes, find("sas"))).toBeNull();
    expect(projectOf(graph.nodes, find("analytics"))).toBeNull();
  });

  it("lists another subject's tickets by attachment, whatever the project", () => {
    const mine = subjectTickets(find("analytics"), null, tickets, ["done"]);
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
