import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { useLocation } from "react-router";
import { AppRoutes } from "../AppRoutes";
import { makeTicket, members, projects } from "../test/fixtures";
import { renderWithProviders } from "../test/render";
import {
  createSubproject,
  createTicket,
  deleteSubproject,
  fetchBoard,
  updateTicket,
} from "./api";
import type { Subproject } from "./types";

vi.mock("./api", () => ({
  fetchBoard: vi.fn(),
  fetchEvents: vi.fn().mockResolvedValue([]),
  fetchComments: vi.fn().mockResolvedValue([]),
  fetchCurrentEmail: vi.fn().mockResolvedValue(null),
  fetchImages: vi.fn().mockResolvedValue([]),
  createTicket: vi.fn(),
  updateTicket: vi.fn(),
  createSubproject: vi.fn(),
  updateSubproject: vi.fn(),
  deleteSubproject: vi.fn(),
}));

const sub = (slug: string, name: string, position: number): Subproject => ({
  projectSlug: "notia",
  slug,
  name,
  color: "oklch(0.55 0.14 145)",
  position,
});
const quiz = sub("quiz", "Quiz", 0);
const ludix = sub("ludix", "Ludix", 1);

const board = {
  projects,
  members,
  subprojects: [quiz, ludix],
  tickets: [
    makeTicket(1, "notia", "todo", 0, "Un quiz", { subprojectSlug: "quiz" }),
    makeTicket(2, "notia", "todo", 1, "Un Ludix", { subprojectSlug: "ludix" }),
    makeTicket(3, "notia", "done", 0, "Ludix fini", {
      subprojectSlug: "ludix",
    }),
    makeTicket(4, "notia", "idea", 0, "Pas rangé"),
    makeTicket(5, "back-office", "todo", 2, "Ailleurs"),
  ],
};

function Location() {
  const { pathname, search } = useLocation();
  return <output data-testid="location">{pathname + search}</output>;
}

const renderAt = (route: string) =>
  renderWithProviders(
    <>
      <AppRoutes />
      <Location />
    </>,
    { route },
  );
const bar = () =>
  screen.findByRole("group", { name: "Filtrer par sous-projet" });
const titles = () =>
  screen.queryAllByRole("heading", { level: 3 }).map((h) => h.textContent);
const location = () => screen.getByTestId("location").textContent;

beforeEach(() => {
  vi.clearAllMocks();
  vi.mocked(fetchBoard).mockResolvedValue(board);
});

test("a chip filters the board, counts open tickets and lives in the address", async () => {
  renderAt("/todo/notia");
  const chips = await bar();
  await userEvent.click(within(chips).getByRole("button", { name: "Ludix 1" }));
  expect(titles()).toEqual(["Un Ludix", "Ludix fini"]);
  expect(location()).toBe("/todo/notia?sous-projet=ludix");
  expect(screen.getAllByTitle("Notia › Ludix")).toHaveLength(2);
  await userEvent.click(within(chips).getByRole("button", { name: "Tous 3" }));
  expect(titles()).toHaveLength(4);
  expect(location()).toBe("/todo/notia");
});

test("tickets without a subproject have their own chip", async () => {
  renderAt("/todo/notia");
  await userEvent.click(
    within(await bar()).getByRole("button", { name: "Sans sous-projet 1" }),
  );
  expect(titles()).toEqual(["Pas rangé"]);
});

test("the bar is absent from all projects, and an unknown subproject shows everything", async () => {
  const { unmount } = renderAt("/todo");
  await screen.findByText("Un quiz");
  expect(
    screen.queryByRole("group", { name: "Filtrer par sous-projet" }),
  ).toBeNull();
  unmount();
  renderAt("/todo/notia?sous-projet=inconnu");
  await bar();
  expect(titles()).toHaveLength(4);
});

test("opening and closing a ticket keeps the subproject filter", async () => {
  renderAt("/todo/notia?sous-projet=quiz");
  await userEvent.click(await screen.findByText("Un quiz"));
  expect(location()).toBe("/todo/notia?sous-projet=quiz&ticket=1");
  await userEvent.click(
    screen.getByRole("button", { name: "Fermer le détail" }),
  );
  expect(location()).toBe("/todo/notia?sous-projet=quiz");
});

test("the ticket panel changes the subproject", async () => {
  renderAt("/todo/notia?ticket=1");
  await userEvent.selectOptions(
    await screen.findByLabelText("Sous-projet"),
    "ludix",
  );
  await waitFor(() =>
    expect(updateTicket).toHaveBeenCalledWith(1, { subprojectSlug: "ludix" }),
  );
});

test("a new ticket starts in the filtered subproject", async () => {
  vi.mocked(createTicket).mockResolvedValue(
    makeTicket(9, "notia", "todo", -1, "Neuf"),
  );
  renderAt("/todo/notia?sous-projet=quiz");
  await bar();
  await userEvent.click(screen.getByRole("button", { name: "Nouveau ticket" }));
  const dialog = await screen.findByRole("dialog");
  expect(within(dialog).getByLabelText("Sous-projet")).toHaveValue("quiz");
  await userEvent.type(within(dialog).getByLabelText("Titre"), "Neuf");
  await userEvent.selectOptions(within(dialog).getByLabelText("Type"), "bug");
  await userEvent.click(within(dialog).getByRole("button", { name: "Créer" }));
  await waitFor(() =>
    expect(createTicket).toHaveBeenCalledWith(
      expect.objectContaining({ projectSlug: "notia", subprojectSlug: "quiz" }),
    ),
  );
});

test("subprojects are created, and deleted after a confirmation", async () => {
  renderAt("/todo/notia");
  await bar();
  await userEvent.click(
    screen.getByRole("button", { name: "Gérer les sous-projets" }),
  );
  const dialog = await screen.findByRole("dialog");
  const name = within(dialog).getByLabelText("Nouveau sous-projet");
  await userEvent.type(name, "Quiz");
  expect(within(dialog).getByRole("alert")).toHaveTextContent(
    "Ce sous-projet existe déjà",
  );
  await userEvent.clear(name);
  await userEvent.type(name, "Multi joueur");
  await userEvent.click(within(dialog).getByRole("button", { name: "Créer" }));
  await waitFor(() =>
    expect(createSubproject).toHaveBeenCalledWith(
      expect.objectContaining({
        projectSlug: "notia",
        slug: "multi-joueur",
        name: "Multi joueur",
        position: 2,
      }),
    ),
  );
  const row = within(dialog).getByRole("listitem", { name: "Ludix" });
  await userEvent.click(within(row).getByRole("button", { name: "Supprimer" }));
  expect(deleteSubproject).not.toHaveBeenCalled();
  await userEvent.click(within(row).getByRole("button", { name: "Supprimer" }));
  await waitFor(() => expect(deleteSubproject).toHaveBeenCalledWith(ludix));
});

test("a project without subprojects offers to add some", async () => {
  renderAt("/todo/back-office");
  expect(
    within(await bar()).getByRole("button", {
      name: "Ajouter des sous-projets",
    }),
  ).toBeVisible();
});
