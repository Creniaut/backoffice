import { screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { AppRoutes } from "../AppRoutes";
import { members, projects, tickets } from "../test/fixtures";
import { renderWithProviders } from "../test/render";
import { fetchBoard, saveProjectSettings } from "./api";
import { DEFAULT_SETTINGS } from "./settings";

vi.mock("./api", () => ({
  fetchBoard: vi.fn(),
  saveProjectSettings: vi.fn(),
}));
vi.mock("../components/toaster", () => ({ toaster: { create: vi.fn() } }));

const renderAt = (route: string) =>
  renderWithProviders(<AppRoutes />, { route });

beforeEach(() => {
  vi.clearAllMocks();
  vi.mocked(fetchBoard).mockResolvedValue({ projects, members, tickets });
  vi.mocked(saveProjectSettings).mockResolvedValue();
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
