import { fireEvent, screen } from "@testing-library/react";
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

it("reorders the subjects of an activity when one is dragged past another", () => {
  const onSelect = vi.fn();
  const onReorder = vi.fn();
  renderWithProviders(
    <HubMap
      nodes={graph.nodes}
      links={graph.links}
      counts={new Map()}
      selected={null}
      onSelect={onSelect}
      onReorder={onReorder}
    />,
  );
  const tasks = screen.getByRole("button", { name: "Tâches" });
  fireEvent.pointerDown(tasks, { button: 0, clientX: 100, clientY: 100 });
  fireEvent.pointerMove(tasks, { clientX: 100, clientY: 180 });
  fireEvent.pointerUp(tasks);
  fireEvent.click(tasks);
  expect(onReorder).toHaveBeenCalledWith(["shorts", "tasks"]);
  expect(onSelect).not.toHaveBeenCalled();

  fireEvent.pointerDown(tasks, { button: 0, clientX: 100, clientY: 100 });
  fireEvent.pointerMove(tasks, { clientX: 102, clientY: 101 });
  fireEvent.pointerUp(tasks);
  fireEvent.click(tasks);
  expect(onReorder).toHaveBeenCalledTimes(1);
  expect(onSelect).toHaveBeenCalledWith("tasks");
});
