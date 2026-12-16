import { act, fireEvent, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { useLocation } from "react-router";
import { AppRoutes } from "../AppRoutes";
import { toaster } from "../components/toaster";
import {
  CLAUDE_TICKET_ID,
  makeEvent,
  members,
  projects,
  tickets,
} from "../test/fixtures";
import { renderWithProviders } from "../test/render";
import {
  addComment,
  deleteComment,
  deleteTicket,
  fetchBoard,
  fetchComments,
  fetchCurrentEmail,
  fetchEvents,
  fetchImages,
  updateTicket,
} from "./api";
import { DEFAULT_SETTINGS } from "./settings";

vi.mock("./api", () => ({
  fetchBoard: vi.fn(),
  createProject: vi.fn(),
  updateProject: vi.fn(),
  fetchEvents: vi.fn(),
  fetchImages: vi.fn(),
  fetchComments: vi.fn(),
  fetchCurrentEmail: vi.fn(),
  addComment: vi.fn(),
  deleteComment: vi.fn(),
  updateTicket: vi.fn(),
  deleteTicket: vi.fn(),
  uploadImage: vi.fn(),
  deleteImage: vi.fn(),
}));
vi.mock("../components/toaster", () => ({ toaster: { create: vi.fn() } }));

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

beforeEach(() => {
  vi.clearAllMocks();
  vi.useFakeTimers({ toFake: ["Date"] });
  vi.setSystemTime(new Date("2026-11-13T15:00:00"));
  vi.mocked(fetchBoard).mockResolvedValue({ projects, members, tickets });
  vi.mocked(fetchEvents).mockResolvedValue([]);
  vi.mocked(fetchImages).mockResolvedValue([]);
  vi.mocked(fetchComments).mockResolvedValue([]);
  vi.mocked(fetchCurrentEmail).mockResolvedValue("cb@example.com");
  vi.mocked(updateTicket).mockResolvedValue();
  vi.mocked(deleteTicket).mockResolvedValue();
});
afterEach(() => vi.useRealTimers());

it("?ticket=<id> opens the drawer with title, project, column and assignee", async () => {
  renderAt(`/todo?ticket=${CLAUDE_TICKET_ID}`);
  const drawer = await screen.findByRole("dialog", {
    name: "Repères : caler les scores sur une semaine de vrais joueurs",
  });
  expect(within(drawer).getByLabelText("Modifier le titre")).toHaveTextContent(
    "Repères : caler les scores sur une semaine de vrais joueurs",
  );
  expect(within(drawer).getAllByText("Notia")).toHaveLength(2);
  expect(within(drawer).getByLabelText("Projet")).toHaveValue("notia");
  expect(within(drawer).getByRole("radio", { name: "En cours" })).toBeChecked();
  expect(
    within(drawer).getByRole("button", { name: "CreniautB" }),
  ).toHaveAttribute("aria-pressed", "true");
  expect(
    within(drawer).getByRole("button", { name: "Personne" }),
  ).toHaveAttribute("aria-pressed", "false");
});

it("?ticket=999 keeps it closed, removes the param and toasts « Ticket introuvable »", async () => {
  renderAt("/todo/notia?ticket=999");
  await screen.findByRole("heading", { name: "Tableau" });
  await vi.waitFor(() =>
    expect(screen.getByTestId("location")).toHaveTextContent(/^\/todo\/notia$/),
  );
  expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  expect(toaster.create).toHaveBeenCalledWith(
    expect.objectContaining({ type: "error", title: "Ticket introuvable" }),
  );
});

it("changing « Colonne » to « Fait » sends status done at the top of the column", async () => {
  renderAt(`/todo?ticket=${CLAUDE_TICKET_ID}`);
  const drawer = await screen.findByRole("dialog");
  await userEvent.click(within(drawer).getByRole("radio", { name: "Fait" }));
  await vi.waitFor(() =>
    expect(updateTicket).toHaveBeenCalledWith(CLAUDE_TICKET_ID, {
      status: "done",
      position: -1,
    }),
  );
});

it("changing « Qui s'en occupe » to « Personne » clears the assignee", async () => {
  renderAt(`/todo?ticket=${CLAUDE_TICKET_ID}`);
  const drawer = await screen.findByRole("dialog");
  await userEvent.click(
    within(drawer).getByRole("button", { name: "Personne" }),
  );
  await vi.waitFor(() =>
    expect(updateTicket).toHaveBeenCalledWith(CLAUDE_TICKET_ID, {
      assigneeEmail: null,
    }),
  );
});

it("changing « Priorité » to « Haute » sends priority high", async () => {
  renderAt(`/todo?ticket=${CLAUDE_TICKET_ID}`);
  const drawer = await screen.findByRole("dialog");
  const group = within(drawer).getByRole("radiogroup", { name: "Priorité" });
  await userEvent.click(within(group).getByRole("radio", { name: "Haute" }));
  await vi.waitFor(() =>
    expect(updateTicket).toHaveBeenCalledWith(CLAUDE_TICKET_ID, {
      priority: "high",
    }),
  );
});

it("changing « Difficulté » to « Difficile » sends difficulty hard", async () => {
  renderAt(`/todo?ticket=${CLAUDE_TICKET_ID}`);
  const drawer = await screen.findByRole("dialog");
  const group = within(drawer).getByRole("radiogroup", { name: "Difficulté" });
  await userEvent.click(
    within(group).getByRole("radio", { name: "Difficile" }),
  );
  await vi.waitFor(() =>
    expect(updateTicket).toHaveBeenCalledWith(CLAUDE_TICKET_ID, {
      difficulty: "hard",
    }),
  );
});

it("clicking the current column or assignee sends nothing", async () => {
  renderAt(`/todo?ticket=${CLAUDE_TICKET_ID}`);
  const drawer = await screen.findByRole("dialog");
  await userEvent.click(
    within(drawer).getByRole("radio", { name: "En cours" }),
  );
  await userEvent.click(
    within(drawer).getByRole("button", { name: "CreniautB" }),
  );
  expect(updateTicket).not.toHaveBeenCalled();
});

it("« Ouvrir » opens the ticket link in a new tab", async () => {
  renderAt("/todo?ticket=7");
  const drawer = await screen.findByRole("dialog");
  const open = within(drawer).getByRole("link", { name: "Ouvrir PR #148" });
  expect(open).toHaveAttribute(
    "href",
    "https://github.com/Creniaut/notia/pull/148",
  );
  expect(open).toHaveAttribute("target", "_blank");
});

it("Escape outside a text field closes the panel", async () => {
  renderAt("/todo/notia?ticket=3");
  await screen.findByRole("dialog");
  await userEvent.keyboard("{Escape}");
  await vi.waitFor(() =>
    expect(screen.getByTestId("location")).toHaveTextContent(/^\/todo\/notia$/),
  );
  expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
});

it("the board stays usable: another card replaces the open ticket", async () => {
  renderAt("/todo?ticket=3");
  await screen.findByRole("dialog", { name: "Compléter les mentions légales" });
  await userEvent.click(
    screen.getByText("Mettre en place les e-mails @notias.fr"),
  );
  expect(
    await screen.findByRole("dialog", {
      name: "Mettre en place les e-mails @notias.fr",
    }),
  ).toBeInTheDocument();
  expect(screen.getByTestId("location")).toHaveTextContent("?ticket=4");
});

it("the open ticket's card is marked as current", async () => {
  renderAt("/todo?ticket=3");
  await screen.findByRole("dialog");
  const lane = screen.getByRole("region", { name: "À faire" });
  const card = within(lane)
    .getByRole("heading", { name: "Compléter les mentions légales" })
    .closest('[aria-roledescription="sortable"]');
  expect(card).toHaveAttribute("aria-current", "true");
});

it("history lists « Claude » « Déplacé vers En cours » « hier », newest first", async () => {
  vi.mocked(fetchEvents).mockResolvedValue([
    makeEvent("moved", "doing", {
      id: 2,
      actor: "claude",
      at: "2026-11-12T18:00:00",
    }),
    makeEvent("created", null, { id: 1 }),
  ]);
  renderAt(`/todo?ticket=${CLAUDE_TICKET_ID}`);
  const drawer = await screen.findByRole("dialog");
  const items = await within(drawer).findAllByRole("listitem");
  expect(items[0]).toHaveTextContent("Claude");
  expect(items[0]).toHaveTextContent("Déplacé vers En cours");
  expect(items[0]).toHaveTextContent("hier");
  expect(items[1]).toHaveTextContent("CreniautB");
  expect(items[1]).toHaveTextContent("Créé");
});

it("description renders URLs as links", async () => {
  renderAt("/todo?ticket=3");
  const drawer = await screen.findByRole("dialog");
  expect(
    within(drawer).getByRole("link", {
      name: "https://notias.fr/mentions-legales",
    }),
  ).toHaveAttribute("href", "https://notias.fr/mentions-legales");
});

it("editing the description saves it on blur", async () => {
  renderAt("/todo?ticket=3");
  const drawer = await screen.findByRole("dialog");
  await userEvent.click(
    within(drawer).getByRole("button", { name: "Modifier" }),
  );
  const textarea = within(drawer).getByLabelText("Description");
  await userEvent.clear(textarea);
  await userEvent.type(textarea, "Nouveau texte");
  fireEvent.blur(textarea);
  await vi.waitFor(() =>
    expect(updateTicket).toHaveBeenCalledWith(3, {
      description: "Nouveau texte",
    }),
  );
});

it("« Supprimer » asks for confirmation, deletes and closes", async () => {
  renderAt("/todo/notia?ticket=3");
  const drawer = await screen.findByRole("dialog");
  await userEvent.click(
    within(drawer).getByRole("button", { name: "Supprimer" }),
  );
  const confirm = await screen.findByRole("alertdialog");
  expect(
    within(confirm).getByText(
      "Supprimer ce ticket ? Ses images seront supprimées aussi.",
    ),
  ).toBeInTheDocument();
  await userEvent.click(
    within(confirm).getByRole("button", { name: "Supprimer" }),
  );
  await vi.waitFor(() => expect(deleteTicket).toHaveBeenCalledWith(3));
  await vi.waitFor(() =>
    expect(screen.getByTestId("location")).toHaveTextContent(/^\/todo\/notia$/),
  );
});

it("closing the drawer removes the ticket param", async () => {
  renderAt("/todo/notia?ticket=3");
  const drawer = await screen.findByRole("dialog");
  await userEvent.click(
    within(drawer).getByRole("button", { name: "Fermer le détail" }),
  );
  await vi.waitFor(() =>
    expect(screen.getByTestId("location")).toHaveTextContent(/^\/todo\/notia$/),
  );
});

it("Escape in the description cancels the edit and keeps the drawer open", async () => {
  renderAt("/todo?ticket=3");
  const drawer = await screen.findByRole("dialog");
  await act(() => new Promise((resolve) => setTimeout(resolve, 50)));
  await userEvent.click(
    within(drawer).getByRole("button", { name: "Modifier" }),
  );
  await userEvent.type(
    within(drawer).getByLabelText("Description"),
    " brouillon",
  );
  await userEvent.keyboard("{Escape}");
  await act(() => new Promise((resolve) => setTimeout(resolve, 50)));
  expect(screen.getByTestId("location")).toHaveTextContent("?ticket=3");
  expect(screen.getByRole("dialog")).toBeInTheDocument();
  expect(
    within(drawer).queryByLabelText("Description"),
  ).not.toBeInTheDocument();
  expect(updateTicket).not.toHaveBeenCalled();
});

it("Escape while editing the title cancels it and keeps the drawer open", async () => {
  renderAt("/todo?ticket=3");
  const drawer = await screen.findByRole("dialog");
  await act(() => new Promise((resolve) => setTimeout(resolve, 50)));
  await userEvent.click(within(drawer).getByLabelText("Modifier le titre"));
  const titleInput = within(drawer).getByRole("textbox", { name: "Titre" });
  act(() => titleInput.focus());
  expect(titleInput).toHaveFocus();
  await userEvent.keyboard(" brouillon{Escape}");
  await act(() => new Promise((resolve) => setTimeout(resolve, 50)));
  expect(screen.getByTestId("location")).toHaveTextContent("?ticket=3");
  expect(updateTicket).not.toHaveBeenCalled();
});

it("the drawer shows the ticket number next to the project", async () => {
  renderAt(`/todo?ticket=${CLAUDE_TICKET_ID}`);
  const drawer = await screen.findByRole("dialog", {
    name: "Repères : caler les scores sur une semaine de vrais joueurs",
  });
  expect(within(drawer).getByText(`#${CLAUDE_TICKET_ID}`)).toBeInTheDocument();
});

it("ticking a checklist box saves the description", async () => {
  vi.mocked(fetchBoard).mockResolvedValue({
    projects,
    members,
    tickets: tickets.map((t) =>
      t.id === 3
        ? { ...t, description: "Besoin\n- [ ] Éditeur\n- [x] Contact" }
        : t,
    ),
  });
  renderAt("/todo?ticket=3");
  const drawer = await screen.findByRole("dialog");
  const editor = within(drawer).getByRole("checkbox", { name: "Éditeur" });
  expect(editor).not.toBeChecked();
  expect(
    within(drawer).getByRole("checkbox", { name: "Contact" }),
  ).toBeChecked();
  await userEvent.click(editor);
  await vi.waitFor(() =>
    expect(updateTicket).toHaveBeenCalledWith(3, {
      description: "Besoin\n- [x] Éditeur\n- [x] Contact",
    }),
  );
});

it("choosing another project moves the ticket there", async () => {
  renderAt("/todo?ticket=3");
  const drawer = await screen.findByRole("dialog");
  const select = within(drawer).getByLabelText("Projet");
  expect(select).toHaveValue("notia");
  await userEvent.selectOptions(select, "back-office");
  await vi.waitFor(() =>
    expect(updateTicket).toHaveBeenCalledWith(3, {
      projectSlug: "back-office",
      subprojectSlug: null,
    }),
  );
});

const comment = (id: number, author: string, body: string) => ({
  id,
  ticketId: 3,
  author,
  body,
  createdAt: "2026-11-13T14:00:00",
});

it("comments show their author and only mine can be deleted", async () => {
  vi.mocked(fetchComments).mockResolvedValue([
    comment(1, "claude", "Voir https://notias.fr"),
    comment(2, "cb@example.com", "Je m'en occupe"),
  ]);
  vi.mocked(deleteComment).mockResolvedValue();
  renderAt("/todo?ticket=3");
  const drawer = await screen.findByRole("dialog");
  expect(await within(drawer).findByText("Je m'en occupe")).toBeInTheDocument();
  expect(
    within(drawer).getByRole("link", { name: "https://notias.fr" }),
  ).toBeInTheDocument();
  const remove = await within(drawer).findAllByRole("button", {
    name: "Supprimer le commentaire",
  });
  expect(remove).toHaveLength(1);
  await userEvent.click(remove[0]);
  await vi.waitFor(() => expect(deleteComment).toHaveBeenCalledWith(2));
});

it("« Commenter » sends the trimmed comment and empties the field", async () => {
  vi.mocked(addComment).mockResolvedValue(comment(3, "cb@example.com", "Fait"));
  renderAt("/todo?ticket=3");
  const drawer = await screen.findByRole("dialog");
  const field = within(drawer).getByLabelText("Nouveau commentaire");
  const send = within(drawer).getByRole("button", { name: "Commenter" });
  expect(send).toBeDisabled();
  await userEvent.type(field, "  Fait  ");
  await userEvent.click(send);
  await vi.waitFor(() => expect(addComment).toHaveBeenCalledWith(3, "Fait"));
  await vi.waitFor(() => expect(field).toHaveValue(""));
});

it("Ctrl+Entrée sends the comment", async () => {
  vi.mocked(addComment).mockResolvedValue(comment(4, "cb@example.com", "Ok"));
  renderAt("/todo?ticket=3");
  const drawer = await screen.findByRole("dialog");
  await userEvent.type(
    within(drawer).getByLabelText("Nouveau commentaire"),
    "Ok{Control>}{Enter}{/Control}",
  );
  await vi.waitFor(() => expect(addComment).toHaveBeenCalledWith(3, "Ok"));
});

it("« Colonne » offers « Bloqué » and « À valider »", async () => {
  renderAt("/todo?ticket=3");
  const drawer = await screen.findByRole("dialog");
  await userEvent.click(within(drawer).getByRole("radio", { name: "Bloqué" }));
  await vi.waitFor(() =>
    expect(updateTicket).toHaveBeenCalledWith(
      3,
      expect.objectContaining({ status: "blocked" }),
    ),
  );
  expect(
    within(drawer).getByRole("radio", { name: "À valider" }),
  ).toBeInTheDocument();
});

it("« Type » saves the chosen type", async () => {
  renderAt("/todo?ticket=3");
  const drawer = await screen.findByRole("dialog");
  const group = within(drawer).getByRole("radiogroup", { name: "Type" });
  await userEvent.click(within(group).getByRole("radio", { name: "Bug" }));
  await vi.waitFor(() =>
    expect(updateTicket).toHaveBeenCalledWith(3, { type: "bug" }),
  );
});

it("fields turned off in the project leave the drawer", async () => {
  vi.mocked(fetchBoard).mockResolvedValue({
    projects,
    members,
    tickets,
    settings: {
      notia: {
        ...DEFAULT_SETTINGS,
        fields: {
          ...DEFAULT_SETTINGS.fields,
          difficulty: false,
          comments: false,
        },
      },
    },
  });
  renderAt("/todo?ticket=3");
  const drawer = await screen.findByRole("dialog");
  expect(
    within(drawer).queryByRole("radiogroup", { name: "Difficulté" }),
  ).not.toBeInTheDocument();
  expect(
    within(drawer).queryByLabelText("Nouveau commentaire"),
  ).not.toBeInTheDocument();
  expect(
    within(drawer).getByRole("radiogroup", { name: "Priorité" }),
  ).toBeInTheDocument();
});
