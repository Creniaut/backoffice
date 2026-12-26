import { screen } from "@testing-library/react";
import { expect, it, vi } from "vitest";
import { AppRoutes } from "./AppRoutes";
import { renderWithProviders } from "./test/render";

vi.mock("./hub/HubPage", () => ({ HubPage: () => <h1>Carte</h1> }));
vi.mock("./roadmap/RoadmapPage", () => ({
  RoadmapPage: () => <h1>Roadmap</h1>,
}));
vi.mock("./board/BoardPage", () => ({ BoardPage: () => <h1>Tableau</h1> }));
vi.mock("./board/SettingsPage", () => ({
  SettingsPage: () => <h1>Paramètres</h1>,
}));

it.each(["/", "/hub", "/inconnu"])("%s shows the map", (route) => {
  renderWithProviders(<AppRoutes />, { route });
  expect(screen.getByRole("heading", { name: "Carte" })).toBeInTheDocument();
});

it.each(["/todo", "/todo/notia"])("%s shows the board", (route) => {
  renderWithProviders(<AppRoutes />, { route });
  expect(screen.getByRole("heading", { name: "Tableau" })).toBeInTheDocument();
});

it("/roadmap shows the roadmap", () => {
  renderWithProviders(<AppRoutes />, { route: "/roadmap" });
  expect(screen.getByRole("heading", { name: "Roadmap" })).toBeInTheDocument();
});
