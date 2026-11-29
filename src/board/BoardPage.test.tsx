import { act, fireEvent, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { useLocation } from "react-router";
import { AppRoutes } from "../AppRoutes";
import {
  makeFile,
  makeTicket,
  members,
  projects,
  tickets,
} from "../test/fixtures";
import { renderWithProviders } from "../test/render";
import { fetchBoard } from "./api";
import { DEFAULT_LISTS } from "./lists";
import { DEFAULT_SETTINGS } from "./settings";

vi.mock("./api", () => ({
  fetchBoard: vi.fn(),
  createProject: vi.fn(),
  updateProject: vi.fn(),
  fetchEvents: vi.fn().mockResolvedValue([]),
  fetchComments: vi.fn().mockResolvedValue([]),
  fetchCurrentEmail: vi.fn().mockResolvedValue(null),
  addComment: vi.fn(),
  deleteComment: vi.fn(),
  fetchImages: vi.fn().mockResolvedValue([]),
  updateTicket: vi.fn(),
  deleteTicket: vi.fn(),
  uploadImage: vi.fn(),
  deleteImage: vi.fn(),
}));

function LocationDisplay() {
  const location = useLocation();
  return (
    <output data-testid="location">
      {location.pathname + location.search}
    </output>
  );
}

function renderAt(route: string) {
  return renderWithProviders(
    <>
      <AppRoutes />
      <LocationDisplay />
    </>,
    { route },
  );
}

const chip = async (name: RegExp) =>
  within(
    await screen.findByRole("radiogroup", { name: "Filtrer par projet" }),
  ).getByRole("radio", { name });

const titles = () =>
  screen.queryAllByRole("heading", { level: 3 }).map((h) => h.textContent);

const laneTitles = (lane: string) =>
  within(screen.getByRole("region", { name: lane }))
    .queryAllByRole("heading", { level: 3 })
    .map((h) => h.textContent);

const sortBy = async (name: string) => {
  await userEvent.click(screen.getByRole("button", { name: /^Tri :/ }));
  await userEvent.click(await screen.findByRole("menuitemradio", { name }));
};

const check = async (menu: RegExp, option: RegExp) => {
  await userEvent.click(screen.getByRole("button", { name: menu }));
  await userEvent.click(
    await screen.findByRole("menuitemcheckbox", { name: option }),
  );
  await userEvent.keyboard("{Escape}");
};

const leveled = [
  makeTicket(61, "notia", "todo", 0, "Haute facile", {
    priority: "high",
    difficulty: "easy",
  }),
  makeTicket(62, "notia", "todo", 1, "Basse difficile", {
    priority: "low",
    difficulty: "hard",
  }),
  makeTicket(63, "notia", "todo", 2, "Sans niveau"),
  makeTicket(64, "back-office", "todo", 3, "Haute ailleurs", {
    priority: "high",
  }),
];

beforeEach(() => {
  vi.mocked(fetchBoard).mockResolvedValue({ projects, members, tickets });
});

afterEach(() => localStorage.clear());

it("/ redirects to /todo", async () => {
  renderAt("/");
  await screen.findByRole("heading", { name: "Tableau" });
  expect(screen.getByTestId("location")).toHaveTextContent("/todo");
});

it("/todo shows every ticket and « Tous les projets » counts the open ones", async () => {
  renderAt("/todo");
  const all = await chip(/Tous les projets/);
  expect(all).toBeChecked();
  expect(all).toHaveAccessibleName(
    `Tous les projets ${tickets.filter((t) => t.status !== "done").length}`,
  );
  expect(titles()).toHaveLength(tickets.length);
});

it("/todo/notia shows only Notia tickets and marks the Notia chip pressed", async () => {
  renderAt("/todo/notia");
  const notia = await chip(/^Notia/);
  expect(notia).toBeChecked();
  expect(titles()).toHaveLength(
    tickets.filter((t) => t.projectSlug === "notia").length,
  );
  expect(
    screen.queryByText("Créer le projet Supabase"),
  ).not.toBeInTheDocument();
});

it("clicking the Back-office chip navigates to /todo/back-office", async () => {
  renderAt("/todo");
  await userEvent.click(await chip(/^Back-office/));
  await vi.waitFor(() =>
    expect(screen.getByTestId("location")).toHaveTextContent(
      "/todo/back-office",
    ),
  );
  expect(titles()).toEqual([
    "Créer le projet Supabase",
    "Valider la maquette du tableau",
    "Initialiser le repo",
  ]);
});

it("/todo/inconnu shows « Projet inconnu » and a « Voir tous les projets » link", async () => {
  renderAt("/todo/inconnu");
  expect(await screen.findByText("Projet inconnu")).toBeInTheDocument();
  expect(
    screen.getByRole("link", { name: "Voir tous les projets" }),
  ).toHaveAttribute("href", "/todo");
});

const withNotiaArchived = () =>
  vi.mocked(fetchBoard).mockResolvedValue({
    projects: projects.map((p) =>
      p.slug === "notia" ? { ...p, archivedAt: "2026-11-19T10:00:00Z" } : p,
    ),
    members,
    tickets,
  });

const backOfficeTickets = tickets.filter(
  (t) => t.projectSlug === "back-office",
);
const backOfficeCount = backOfficeTickets.length;

it("an archived project leaves the tabs and « Tous les projets »", async () => {
  withNotiaArchived();
  renderAt("/todo");
  const all = await chip(/Tous les projets/);
  expect(all).toHaveAccessibleName(
    `Tous les projets ${backOfficeTickets.filter((t) => t.status !== "done").length}`,
  );
  expect(
    within(
      screen.getByRole("radiogroup", { name: "Filtrer par projet" }),
    ).queryByRole("radio", { name: /^Notia/ }),
  ).not.toBeInTheDocument();
  expect(titles()).toHaveLength(backOfficeCount);
});

it("/todo/<archived> goes back to /todo without « Projet inconnu »", async () => {
  withNotiaArchived();
  renderAt("/todo/notia");
  await vi.waitFor(() =>
    expect(screen.getByTestId("location")).toHaveTextContent(/^\/todo$/),
  );
  expect(screen.queryByText("Projet inconnu")).not.toBeInTheDocument();
});

it("the toolbar shows no ticket count and reads « Tri : Manuel »", async () => {
  renderAt("/todo/notia");
  expect(
    await screen.findByRole("button", { name: /^Tri : Manuel/ }),
  ).toBeInTheDocument();
  expect(screen.queryByText(/tickets · /)).not.toBeInTheDocument();
  expect(
    screen.queryByRole("button", { name: "Effacer les filtres" }),
  ).not.toBeInTheDocument();
});

it("« Priorité » keeps the checked levels, « Sans priorité » included, and remembers them", async () => {
  vi.mocked(fetchBoard).mockResolvedValue({
    projects,
    members,
    tickets: leveled,
  });
  const { unmount } = renderAt("/todo");
  await screen.findByRole("heading", { level: 3, name: "Sans niveau" });
  await userEvent.click(screen.getByRole("button", { name: /^Priorité/ }));
  await userEvent.click(
    await screen.findByRole("menuitemcheckbox", { name: /^Priorité haute/ }),
  );
  await userEvent.click(
    screen.getByRole("menuitemcheckbox", { name: /^Sans priorité/ }),
  );
  await userEvent.keyboard("{Escape}");
  const expected = ["Haute facile", "Sans niveau", "Haute ailleurs"];
  expect(laneTitles("À faire")).toEqual(expected);
  expect(screen.getByRole("button", { name: /^Priorité/ })).toHaveTextContent(
    "2",
  );
  expect(JSON.parse(localStorage.getItem("board-filters") ?? "")).toEqual({
    types: [],
    priorities: ["high", "none"],
    difficulties: [],
    assignees: [],
  });

  unmount();
  renderAt("/todo");
  await screen.findByRole("heading", { level: 3, name: "Sans niveau" });
  expect(laneTitles("À faire")).toEqual(expected);
});

it("« Difficulté » narrows what « Priorité » keeps", async () => {
  localStorage.setItem(
    "board-filters",
    JSON.stringify({ priorities: ["high"], difficulties: [] }),
  );
  vi.mocked(fetchBoard).mockResolvedValue({
    projects,
    members,
    tickets: leveled,
  });
  renderAt("/todo");
  await screen.findByRole("heading", { level: 3, name: "Haute ailleurs" });
  await check(/^Difficulté/, /^Difficulté facile/);
  expect(laneTitles("À faire")).toEqual(["Haute facile"]);
});

it("the menus count the tickets of the selected project", async () => {
  vi.mocked(fetchBoard).mockResolvedValue({
    projects,
    members,
    tickets: leveled,
  });
  renderAt("/todo/notia");
  await screen.findByRole("heading", { level: 3, name: "Sans niveau" });
  await userEvent.click(screen.getByRole("button", { name: /^Priorité/ }));
  const high = await screen.findByRole("menuitemcheckbox", {
    name: /^Priorité haute/,
  });
  expect(within(high).getByText("1")).toBeInTheDocument();
});

it("« Effacer les filtres » shows every ticket again", async () => {
  localStorage.setItem(
    "board-filters",
    JSON.stringify({ priorities: ["low"], difficulties: ["hard"] }),
  );
  vi.mocked(fetchBoard).mockResolvedValue({
    projects,
    members,
    tickets: leveled,
  });
  renderAt("/todo");
  await screen.findByRole("heading", { level: 3, name: "Basse difficile" });
  expect(laneTitles("À faire")).toEqual(["Basse difficile"]);
  await userEvent.click(
    screen.getByRole("button", { name: "Effacer les filtres" }),
  );
  expect(laneTitles("À faire")).toHaveLength(leveled.length);
  expect(
    screen.queryByRole("button", { name: "Effacer les filtres" }),
  ).not.toBeInTheDocument();
  expect(JSON.parse(localStorage.getItem("board-filters") ?? "")).toEqual({
    types: [],
    priorities: [],
    difficulties: [],
    assignees: [],
  });
});

it("« Tout afficher » clears its own menu and keeps the other filter", async () => {
  localStorage.setItem(
    "board-filters",
    JSON.stringify({ priorities: ["low"], difficulties: ["none"] }),
  );
  vi.mocked(fetchBoard).mockResolvedValue({
    projects,
    members,
    tickets: leveled,
  });
  renderAt("/todo");
  await screen.findByRole("region", { name: "À faire" });
  await userEvent.click(screen.getByRole("button", { name: /^Priorité/ }));
  await userEvent.click(
    await screen.findByRole("menuitem", { name: "Tout afficher" }),
  );
  expect(laneTitles("À faire")).toEqual(["Sans niveau", "Haute ailleurs"]);
  expect(JSON.parse(localStorage.getItem("board-filters") ?? "")).toEqual({
    types: [],
    priorities: [],
    difficulties: ["none"],
    assignees: [],
  });
});

it("« Personne » keeps the checked members, « Non assigné » included", async () => {
  vi.mocked(fetchBoard).mockResolvedValue({
    projects,
    members,
    tickets: [
      makeTicket(71, "notia", "todo", 0, "Pour CB", {
        assigneeEmail: "cb@example.com",
      }),
      makeTicket(72, "notia", "todo", 1, "Pour EC", {
        assigneeEmail: "ec@example.com",
      }),
      makeTicket(73, "notia", "todo", 2, "Personne dessus"),
    ],
  });
  renderAt("/todo");
  await screen.findByRole("heading", { level: 3, name: "Pour EC" });
  await userEvent.click(screen.getByRole("button", { name: /^Personne/ }));
  const cb = await screen.findByRole("menuitemcheckbox", {
    name: /CreniautB/,
  });
  expect(within(cb).getByText("1")).toBeInTheDocument();
  await userEvent.click(cb);
  await userEvent.click(
    screen.getByRole("menuitemcheckbox", { name: /Non assigné/ }),
  );
  await userEvent.keyboard("{Escape}");
  expect(laneTitles("À faire")).toEqual(["Pour CB", "Personne dessus"]);
  expect(screen.getByRole("button", { name: /^Personne/ })).toHaveTextContent(
    "2",
  );
  expect(JSON.parse(localStorage.getItem("board-filters") ?? "")).toEqual({
    types: [],
    priorities: [],
    difficulties: [],
    assignees: ["cb@example.com", "none"],
  });
});

it("« Gérer les projets » sits apart from the project tabs and opens the projects dialog", async () => {
  renderAt("/todo");
  const manage = await screen.findByRole("button", {
    name: "Gérer les projets",
  });
  expect(
    within(
      screen.getByRole("radiogroup", { name: "Filtrer par projet" }),
    ).queryByRole("button", { name: "Gérer les projets" }),
  ).not.toBeInTheDocument();
  await userEvent.click(manage);
  expect(await screen.findByRole("dialog")).toBeInTheDocument();
});

it("a column the filters empty says so", async () => {
  localStorage.setItem(
    "board-filters",
    JSON.stringify({ priorities: ["medium"], difficulties: [] }),
  );
  vi.mocked(fetchBoard).mockResolvedValue({
    projects,
    members,
    tickets: leveled,
  });
  renderAt("/todo");
  const lane = await screen.findByRole("region", { name: "À faire" });
  expect(
    within(lane).getByText("Aucun ticket pour ces filtres."),
  ).toBeInTheDocument();
  expect(within(lane).queryByText("Aucun ticket ici.")).not.toBeInTheDocument();
});

it("« Difficulté » ranks cards by difficulty, then priority", async () => {
  vi.mocked(fetchBoard).mockResolvedValue({
    projects,
    members,
    tickets: [
      makeTicket(51, "notia", "todo", 0, "Difficile", { difficulty: "hard" }),
      makeTicket(52, "notia", "todo", 1, "Sans difficulté"),
      makeTicket(53, "notia", "todo", 2, "Facile basse", {
        difficulty: "easy",
        priority: "low",
      }),
      makeTicket(54, "notia", "todo", 3, "Facile haute", {
        difficulty: "easy",
        priority: "high",
      }),
    ],
  });
  renderAt("/todo");
  await screen.findByRole("heading", { level: 3, name: "Difficile" });
  await sortBy("Difficulté");
  expect(laneTitles("À faire")).toEqual([
    "Facile haute",
    "Facile basse",
    "Difficile",
    "Sans difficulté",
  ]);
  expect(
    screen.getByRole("button", { name: /^Tri : Difficulté/ }),
  ).toBeInTheDocument();
  expect(localStorage.getItem("board-sort")).toBe("difficulty");
});

it("an empty column says so and « Ajouter » creates a ticket in it", async () => {
  renderAt("/todo/back-office");
  const lane = await screen.findByRole("region", { name: "Idées" });
  expect(within(lane).getByText("Aucun ticket ici.")).toBeInTheDocument();
  await userEvent.click(within(lane).getByRole("button", { name: "Ajouter" }));
  const dialog = await screen.findByRole("dialog");
  expect(within(dialog).getByLabelText("Colonne")).toHaveValue("idea");
});

it("« Fait » shows the 5 most recent and unfolds the older ones", async () => {
  const done = Array.from({ length: 7 }, (_, i) =>
    makeTicket(100 + i, "notia", "done", i, `Fait ${i + 1}`),
  );
  vi.mocked(fetchBoard).mockResolvedValue({
    projects,
    members,
    tickets: done,
  });
  renderAt("/todo");
  const lane = await screen.findByRole("region", { name: "Fait" });
  const shown = () =>
    within(lane)
      .getAllByRole("heading", { level: 3 })
      .map((h) => h.textContent);
  expect(shown()).toEqual(["Fait 1", "Fait 2", "Fait 3", "Fait 4", "Fait 5"]);
  await userEvent.click(
    within(lane).getByRole("button", { name: "Voir les 2 plus anciens" }),
  );
  expect(shown()).toHaveLength(7);
  await userEvent.click(
    within(lane).getByRole("button", { name: "Masquer les plus anciens" }),
  );
  expect(shown()).toHaveLength(5);
});

it("cards sit in their column, sorted by position", async () => {
  renderAt("/todo");
  const lane = await screen.findByRole("region", { name: "En cours" });
  expect(
    within(lane)
      .getAllByRole("heading", { level: 3 })
      .map((h) => h.textContent),
  ).toEqual([
    "Repères : caler les scores sur une semaine de vrais joueurs",
    "Accueil : vérifier la direction E",
    "Valider la maquette du tableau",
  ]);
});

it("« Tri : Priorité » ranks cards by priority and is remembered", async () => {
  vi.mocked(fetchBoard).mockResolvedValue({
    projects,
    members,
    tickets: [
      makeTicket(31, "notia", "todo", 0, "Basse", { priority: "low" }),
      makeTicket(32, "notia", "todo", 1, "Sans priorité"),
      makeTicket(33, "notia", "todo", 2, "Haute", { priority: "high" }),
    ],
  });
  const { unmount } = renderAt("/todo");
  await screen.findByRole("heading", { level: 3, name: "Haute" });
  expect(laneTitles("À faire")).toEqual(["Basse", "Sans priorité", "Haute"]);

  await sortBy("Priorité");
  expect(laneTitles("À faire")).toEqual(["Haute", "Basse", "Sans priorité"]);
  expect(localStorage.getItem("board-sort")).toBe("priority");

  unmount();
  renderAt("/todo");
  await screen.findByRole("heading", { level: 3, name: "Haute" });
  expect(laneTitles("À faire")).toEqual(["Haute", "Basse", "Sans priorité"]);
});

it("« Fait » keeps the most recent first in priority mode", async () => {
  localStorage.setItem("board-sort", "priority");
  vi.mocked(fetchBoard).mockResolvedValue({
    projects,
    members,
    tickets: [
      makeTicket(41, "notia", "done", 0, "Récent", { priority: "low" }),
      makeTicket(42, "notia", "done", 1, "Ancien", { priority: "high" }),
    ],
  });
  renderAt("/todo");
  await screen.findByRole("heading", { level: 3, name: "Récent" });
  expect(
    within(screen.getByRole("region", { name: "Fait" }))
      .getAllByRole("heading", { level: 3 })
      .map((h) => h.textContent),
  ).toEqual(["Récent", "Ancien"]);
});

it("clicking a card sets ?ticket=<id>", async () => {
  renderAt("/todo/notia");
  await userEvent.click(
    await screen.findByText("Compléter les mentions légales"),
  );
  expect(screen.getByTestId("location")).toHaveTextContent(
    "/todo/notia?ticket=3",
  );
});

it("a board load error offers a retry", async () => {
  vi.mocked(fetchBoard).mockRejectedValue(new Error("réseau"));
  renderAt("/todo");
  expect(
    await screen.findByRole("button", { name: "Réessayer" }),
  ).toBeInTheDocument();
});

it("a failed background refetch keeps the board on screen", async () => {
  const { queryClient } = renderAt("/todo");
  await screen.findByRole("heading", { name: "Tableau" });
  vi.mocked(fetchBoard).mockRejectedValue(new Error("réseau"));
  await act(() => queryClient.refetchQueries({ queryKey: ["board"] }));
  await act(() => new Promise((resolve) => setTimeout(resolve, 50)));
  expect(screen.getByRole("heading", { name: "Tableau" })).toBeInTheDocument();
  expect(
    screen.queryByRole("button", { name: "Réessayer" }),
  ).not.toBeInTheDocument();
});

it("dropping a file on the board does not make the browser leave the app", async () => {
  renderAt("/todo");
  const lane = await screen.findByRole("region", { name: "À faire" });
  const file = makeFile("capture.png", "image/png", 1000);
  const dataTransfer = { files: [file], types: ["Files"] };
  expect(fireEvent.dragOver(lane, { dataTransfer })).toBe(false);
  expect(fireEvent.drop(lane, { dataTransfer })).toBe(false);
});

it("the search keeps tickets whose title or description match, accents aside", async () => {
  renderAt("/todo");
  const search = await screen.findByRole("searchbox", {
    name: "Rechercher un ticket",
  });
  await userEvent.type(search, "mentions legales");
  expect(titles()).toEqual(["Compléter les mentions légales"]);
  await userEvent.clear(search);
  await userEvent.type(search, "notias.fr");
  expect(titles()).toEqual([
    "Compléter les mentions légales",
    "Mettre en place les e-mails @notias.fr",
  ]);
  await userEvent.click(
    screen.getByRole("button", { name: "Effacer la recherche" }),
  );
  expect(titles()).toHaveLength(tickets.length);
});

it("« Effacer les filtres » also clears the search", async () => {
  renderAt("/todo");
  const search = await screen.findByRole("searchbox", {
    name: "Rechercher un ticket",
  });
  await userEvent.type(search, "introuvable");
  expect(titles()).toHaveLength(0);
  await userEvent.click(
    screen.getByRole("button", { name: "Effacer les filtres" }),
  );
  expect(search).toHaveValue("");
  expect(titles()).toHaveLength(tickets.length);
});

it("« Bloqué » only shows when a ticket is blocked, « À valider » always", async () => {
  renderAt("/todo");
  expect(
    await screen.findByRole("region", { name: "À valider" }),
  ).toBeInTheDocument();
  expect(
    screen.queryByRole("region", { name: "Bloqué" }),
  ).not.toBeInTheDocument();
});

it("a blocked ticket opens the « Bloqué » column", async () => {
  vi.mocked(fetchBoard).mockResolvedValue({
    projects,
    members,
    tickets: [
      ...tickets,
      makeTicket(70, "notia", "blocked", 0, "Attend un arbitrage"),
    ],
  });
  renderAt("/todo");
  await screen.findByRole("region", { name: "Bloqué" });
  expect(laneTitles("Bloqué")).toEqual(["Attend un arbitrage"]);
});

it("« Type » keeps the checked types", async () => {
  vi.mocked(fetchBoard).mockResolvedValue({
    projects,
    members,
    tickets: [
      makeTicket(80, "notia", "todo", 0, "Un bug", { type: "bug" }),
      makeTicket(81, "notia", "todo", 1, "Une idée", { type: "feature" }),
      makeTicket(82, "notia", "todo", 2, "Sans type"),
    ],
  });
  renderAt("/todo");
  await screen.findByRole("heading", { level: 3, name: "Un bug" });
  await check(/^Type/, /^Type : Bug/);
  expect(laneTitles("À faire")).toEqual(["Un bug"]);
});

it("a column hidden in the project settings leaves the board", async () => {
  vi.mocked(fetchBoard).mockResolvedValue({
    projects,
    members,
    tickets,
    settings: {
      notia: {
        ...DEFAULT_SETTINGS,
        columns: { ...DEFAULT_SETTINGS.columns, review: "hidden" },
      },
    },
  });
  renderAt("/todo/notia");
  await screen.findByRole("region", { name: "À faire" });
  expect(
    screen.queryByRole("region", { name: "À valider" }),
  ).not.toBeInTheDocument();
});

it("a field turned off removes its filter menu", async () => {
  vi.mocked(fetchBoard).mockResolvedValue({
    projects,
    members,
    tickets,
    settings: {
      notia: {
        ...DEFAULT_SETTINGS,
        fields: { ...DEFAULT_SETTINGS.fields, difficulty: false },
      },
    },
  });
  renderAt("/todo/notia");
  await screen.findByRole("region", { name: "À faire" });
  expect(
    screen.queryByRole("button", { name: /^Difficulté/ }),
  ).not.toBeInTheDocument();
  expect(screen.getByRole("button", { name: /^Priorité/ })).toBeInTheDocument();
});

it("a status added to the common lists becomes a column", async () => {
  vi.mocked(fetchBoard).mockResolvedValue({
    projects,
    members,
    tickets: [makeTicket(90, "notia", "recette", 0, "En recette")],
    lists: {
      ...DEFAULT_LISTS,
      columns: [
        ...DEFAULT_LISTS.columns,
        {
          id: "recette",
          label: "Recette",
          color: "oklch(0.5 0.1 200)",
          closed: false,
          builtin: false,
          position: 9,
        },
      ],
    },
  });
  renderAt("/todo");
  await screen.findByRole("region", { name: "Recette" });
  expect(laneTitles("Recette")).toEqual(["En recette"]);
});
