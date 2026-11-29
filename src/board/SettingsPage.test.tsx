import { screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { AppRoutes } from "../AppRoutes";
import { members, projects, tickets } from "../test/fixtures";
import { renderWithProviders } from "../test/render";
import {
  createListItem,
  deleteListItem,
  fetchBoard,
  saveLevelLabel,
  saveProjectSettings,
  updateListItem,
} from "./api";
import { DEFAULT_SETTINGS } from "./settings";

vi.mock("./api", () => ({
  fetchBoard: vi.fn(),
  saveProjectSettings: vi.fn(),
  createListItem: vi.fn(),
  updateListItem: vi.fn(),
  deleteListItem: vi.fn(),
  saveLevelLabel: vi.fn(),
}));
vi.mock("../components/toaster", () => ({ toaster: { create: vi.fn() } }));

const renderAt = (route: string) =>
  renderWithProviders(<AppRoutes />, { route });

beforeEach(() => {
  vi.clearAllMocks();
  vi.mocked(fetchBoard).mockResolvedValue({ projects, members, tickets });
  vi.mocked(saveProjectSettings).mockResolvedValue();
  vi.mocked(createListItem).mockResolvedValue();
  vi.mocked(updateListItem).mockResolvedValue();
  vi.mocked(deleteListItem).mockResolvedValue();
  vi.mocked(saveLevelLabel).mockResolvedValue();
});

it("shows the default settings of the first project", async () => {
  renderAt("/parametres");
  expect(
    await screen.findByRole("heading", { name: "Paramètres" }),
  ).toBeInTheDocument();
  expect(screen.getByLabelText("Projet")).toHaveValue("notia");
  const blocked = screen.getByRole("radiogroup", {
    name: "Affichage de Bloqué",
  });
  expect(
    within(blocked).getByRole("radio", { name: "Si non vide" }),
  ).toBeChecked();
  const fields = screen.getByRole("region", { name: "Champs du ticket" });
  expect(
    within(fields).getByRole("checkbox", { name: "Difficulté" }),
  ).toBeChecked();
});

it("hiding a column saves the project settings", async () => {
  renderAt("/parametres?projet=back-office");
  const review = await screen.findByRole("radiogroup", {
    name: "Affichage de À valider",
  });
  await userEvent.click(within(review).getByRole("radio", { name: "Masquée" }));
  await vi.waitFor(() =>
    expect(saveProjectSettings).toHaveBeenCalledWith("back-office", {
      ...DEFAULT_SETTINGS,
      columns: { ...DEFAULT_SETTINGS.columns, review: "hidden" },
    }),
  );
});

it("turning a ticket field off saves it", async () => {
  renderAt("/parametres");
  const fields = await screen.findByRole("region", {
    name: "Champs du ticket",
  });
  await userEvent.click(
    within(fields).getByRole("checkbox", { name: "Priorité" }),
  );
  await vi.waitFor(() =>
    expect(saveProjectSettings).toHaveBeenCalledWith(
      "notia",
      expect.objectContaining({
        fields: { ...DEFAULT_SETTINGS.fields, priority: false },
      }),
    ),
  );
});

it("the last used type cannot be unchecked", async () => {
  vi.mocked(fetchBoard).mockResolvedValue({
    projects,
    members,
    tickets,
    settings: { notia: { ...DEFAULT_SETTINGS, types: ["bug"] } },
  });
  renderAt("/parametres");
  const types = await screen.findByRole("region", { name: "Types utilisés" });
  expect(within(types).getByRole("checkbox", { name: "Bug" })).toBeDisabled();
  expect(
    within(types).getByRole("checkbox", { name: "Technique" }),
  ).not.toBeChecked();
});

it("a ticket field that is off disables its card option", async () => {
  vi.mocked(fetchBoard).mockResolvedValue({
    projects,
    members,
    tickets,
    settings: {
      notia: {
        ...DEFAULT_SETTINGS,
        fields: { ...DEFAULT_SETTINGS.fields, priority: false },
      },
    },
  });
  renderAt("/parametres");
  const card = await screen.findByRole("region", { name: "Sur la carte" });
  expect(
    within(card).getByRole("checkbox", { name: "Priorité" }),
  ).toBeDisabled();
});

it("« Listes communes » renames a status on blur", async () => {
  renderAt("/parametres?onglet=listes");
  const name = await screen.findByLabelText("Nom de À valider");
  await userEvent.clear(name);
  await userEvent.type(name, "Recette{Enter}");
  await vi.waitFor(() =>
    expect(updateListItem).toHaveBeenCalledWith("statuses", "review", {
      label: "Recette",
    }),
  );
});

it("a new status gets a key from its name, after the others", async () => {
  renderAt("/parametres?onglet=listes");
  await userEvent.type(await screen.findByLabelText("Nouvel état"), "En revue");
  const states = screen.getByRole("region", { name: "États" });
  await userEvent.click(
    within(states).getByRole("button", { name: "Ajouter" }),
  );
  await vi.waitFor(() =>
    expect(createListItem).toHaveBeenCalledWith(
      "statuses",
      expect.objectContaining({
        id: "en-revue",
        label: "En revue",
        closed: false,
        position: 6,
      }),
    ),
  );
});

it("base statuses cannot be deleted, the others can", async () => {
  renderAt("/parametres?onglet=listes");
  expect(
    await screen.findByRole("button", { name: "Supprimer Fait" }),
  ).toBeDisabled();
  await userEvent.click(
    screen.getByRole("button", { name: "Supprimer Bloqué" }),
  );
  await vi.waitFor(() =>
    expect(deleteListItem).toHaveBeenCalledWith("statuses", "blocked"),
  );
});

it("moving a type down swaps its position with the next one", async () => {
  renderAt("/parametres?onglet=listes");
  await userEvent.click(
    await screen.findByRole("button", { name: "Descendre Bug" }),
  );
  await vi.waitFor(() => {
    expect(updateListItem).toHaveBeenCalledWith("ticket_types", "bug", {
      position: 3,
    });
    expect(updateListItem).toHaveBeenCalledWith("ticket_types", "tech", {
      position: 2,
    });
  });
});

it("a level label is renamed", async () => {
  renderAt("/parametres?onglet=listes");
  const hard = await screen.findByLabelText("Difficulté : Difficile");
  await userEvent.clear(hard);
  await userEvent.type(hard, "Costaud{Enter}");
  await vi.waitFor(() =>
    expect(saveLevelLabel).toHaveBeenCalledWith(
      "difficulty",
      "hard",
      "Costaud",
    ),
  );
});
