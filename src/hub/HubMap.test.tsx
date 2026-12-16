import { screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { renderWithProviders } from "../test/render";
import { buildGraph, type HubNode } from "./graph";
import { HubMap } from "./HubMap";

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

const graph = buildGraph(
  [
    node({ id: "sas" }),
    node({ id: "notias", parentId: "sas" }),
    node({
      id: "shorts",
      label: "Vidéos",
      parentId: "notias",
      kind: "document",
      kpi: "5,2 k",
      kpiLabel: "vues",
    }),
    node({
      id: "tasks",
      label: "Tâches",
      parentId: "notias",
      kind: "tasks",
      projectSlug: "notia",
    }),
  ],
  [],
);

it("shows each subject as a button, with its open tickets, and reports the click", async () => {
  const onSelect = vi.fn();
  renderWithProviders(
    <HubMap
      nodes={graph.nodes}
      links={graph.links}
      counts={new Map([["notia", { open: 4, ideas: 1 }]])}
      selected="notias"
      onSelect={onSelect}
    />,
  );
  expect(screen.getByRole("button", { name: "notias" })).toHaveAttribute(
    "aria-pressed",
    "true",
  );
  const tasks = screen.getByRole("button", {
    name: "Tâches, 4 ouvertes · 1 idée",
  });
  expect(tasks).toHaveAttribute("aria-pressed", "false");
  expect(
    screen.getByRole("button", { name: "Vidéos, 5,2 k vues" }),
  ).toHaveTextContent("5,2 k vues");
  await userEvent.click(tasks);
  expect(onSelect).toHaveBeenCalledWith("tasks");
});
