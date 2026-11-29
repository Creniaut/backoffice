import { screen } from "@testing-library/react";
import { DndContext } from "@dnd-kit/core";
import { SortableContext } from "@dnd-kit/sortable";
import { makeTicket, members, projects, tickets } from "../test/fixtures";
import { renderWithProviders } from "../test/render";
import { TicketCard } from "./TicketCard";
import type { Ticket } from "./types";

function renderCard(ticket: Ticket) {
  const project = projects.find((p) => p.slug === ticket.projectSlug)!;
  const assignee =
    members.find((m) => m.email === ticket.assigneeEmail) ?? null;
  return renderWithProviders(
    <DndContext>
      <SortableContext items={[ticket.id]}>
        <TicketCard
          ticket={ticket}
          project={project}
          assignee={assignee}
          onOpen={() => {}}
        />
      </SortableContext>
    </DndContext>,
  );
}

beforeEach(() => {
  vi.useFakeTimers({ toFake: ["Date"] });
  vi.setSystemTime(new Date("2026-11-13T15:00:00"));
});
afterEach(() => vi.useRealTimers());

it("shows project, title, initials, PR label and « Claude · <time> »", () => {
  renderCard(tickets.find((t) => t.id === 7)!);
  expect(screen.getByText("Notia")).toBeInTheDocument();
  expect(screen.getByText("Accueil direction E en ligne")).toBeInTheDocument();
  expect(screen.getByText("CB")).toHaveAttribute("title", "CreniautB");
  expect(screen.getByText("PR #148")).toBeInTheDocument();
  expect(screen.getByText("Claude · il y a 3 j")).toBeInTheDocument();
});

it("shows « Claude · hier » for a ticket Claude moved yesterday", () => {
  renderCard(tickets.find((t) => t.id === 5)!);
  expect(screen.getByText("Claude · hier")).toBeInTheDocument();
});

it("shows the image count when the ticket has images", () => {
  renderCard(tickets.find((t) => t.id === 3)!);
  expect(screen.getByLabelText("2 images")).toBeInTheDocument();
  expect(screen.queryByText(/^Claude/)).not.toBeInTheDocument();
});

it("shows « Priorité haute » and « Facile » when set", () => {
  renderCard(
    makeTicket(20, "notia", "todo", 0, "Prioritaire", {
      priority: "high",
      difficulty: "easy",
    }),
  );
  expect(screen.getByLabelText("Priorité haute")).toHaveTextContent("Haute");
  expect(screen.getByLabelText("Difficulté facile")).toHaveTextContent(
    "Facile",
  );
});

it("tells a medium difficulty apart from a medium priority (icon and tooltip)", () => {
  renderCard(
    makeTicket(21, "notia", "todo", 0, "Moyen partout", {
      priority: "medium",
      difficulty: "medium",
    }),
  );
  const priority = screen.getByLabelText("Priorité moyenne");
  const difficulty = screen.getByLabelText("Difficulté moyenne");
  expect(priority).toHaveAttribute("title", "Priorité moyenne");
  expect(difficulty).toHaveAttribute("title", "Difficulté moyenne");
  expect(difficulty.querySelector("svg")).not.toBeNull();
});

it("shows no priority nor difficulty when unset", () => {
  renderCard(tickets.find((t) => t.id === 1)!);
  expect(screen.queryByLabelText(/^Priorité/)).not.toBeInTheDocument();
  expect(screen.queryByLabelText(/^Difficulté/)).not.toBeInTheDocument();
});

it("unassigned card shows the dashed « – » avatar", () => {
  renderCard(tickets.find((t) => t.id === 1)!);
  expect(screen.getByText("–")).toHaveAttribute("title", "Personne");
});

it("shows the ticket number", () => {
  renderCard(tickets.find((t) => t.id === 7)!);
  expect(screen.getByText("#7")).toHaveAttribute("title", "Ticket n° 7");
});

it("shows the comment count only when there are comments", () => {
  renderCard(
    makeTicket(90, "notia", "todo", 0, "Commenté", { commentCount: 2 }),
  );
  expect(screen.getByLabelText("2 commentaires")).toBeInTheDocument();
});

it("hides the comment count without comments", () => {
  renderCard(makeTicket(91, "notia", "todo", 0, "Muet"));
  expect(screen.queryByLabelText(/commentaire/)).not.toBeInTheDocument();
});

it("shows the ticket type next to the project", () => {
  renderCard(makeTicket(92, "notia", "todo", 0, "Plantage", { type: "bug" }));
  expect(screen.getByLabelText("Type : Bug")).toBeInTheDocument();
});
