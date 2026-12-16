import {
  Button,
  chakra,
  Dialog,
  Input,
  NativeSelect,
  Portal,
  Stack,
  Textarea,
} from "@chakra-ui/react";
import { useState, type ReactNode } from "react";
import { topPosition } from "./position";
import { activeProjects } from "./projects";
import { subprojectsOf } from "./subprojects";
import {
  settingsFor,
  statusChoices,
  typeChoices,
  typeRequiredFor,
} from "./settings";
import { useCreateTicket, useLists } from "./queries";
import {
  FEEDBACK_PROJECT,
  type Board,
  type Difficulty,
  type Priority,
  type Status,
  type TicketType,
} from "./types";

const Label = chakra("label", {
  base: { fontSize: "13px", fontWeight: "500", color: "app.muted" },
});

function Field({
  id,
  label,
  children,
}: {
  id: string;
  label: string;
  children: ReactNode;
}) {
  return (
    <Stack gap="1">
      <Label htmlFor={id}>{label}</Label>
      {children}
    </Stack>
  );
}

export function NewTicketDialog({
  board,
  status: initialStatus,
  projectSlug,
  subprojectSlug = null,
  onClose,
  onCreated,
}: {
  board: Board;
  status: Status;
  projectSlug: string | null;
  subprojectSlug?: string | null;
  onClose: () => void;
  onCreated: (id: number) => void;
}) {
  const create = useCreateTicket();
  const lists = useLists();
  const [title, setTitle] = useState("");
  const [project, setProject] = useState(projectSlug ?? "");
  const [subproject, setSubproject] = useState(subprojectSlug ?? "");
  const subprojects = subprojectsOf(board, project);
  const [status, setStatus] = useState<Status>(initialStatus);
  const [assignee, setAssignee] = useState("");
  const [description, setDescription] = useState("");
  const [priority, setPriority] = useState<Priority | "">("");
  const [type, setType] = useState<TicketType | "">("");
  const settings = settingsFor(board, project);
  const typeRequired =
    typeRequiredFor(settings) && project !== FEEDBACK_PROJECT;
  const [difficulty, setDifficulty] = useState<Difficulty | "">("");
  const ready =
    title.trim() !== "" && project !== "" && (type !== "" || !typeRequired);

  const submit = () => {
    if (!ready) return;
    create.mutate(
      {
        projectSlug: project,
        subprojectSlug: subproject || null,
        title: title.trim(),
        description,
        status,
        assigneeEmail: assignee || null,
        position: topPosition(board.tickets, status),
        priority: (settings.fields.priority && priority) || null,
        difficulty: (settings.fields.difficulty && difficulty) || null,
        type: (settings.fields.type && type) || null,
      },
      { onSuccess: (ticket) => onCreated(ticket.id) },
    );
  };

  return (
    <Dialog.Root
      open
      onOpenChange={(details) => {
        if (!details.open) onClose();
      }}
      initialFocusEl={() => document.getElementById("new-ticket-title")}
    >
      <Portal>
        <Dialog.Backdrop />
        <Dialog.Positioner>
          <Dialog.Content bg="app.card" color="app.ink">
            <form
              onSubmit={(event) => {
                event.preventDefault();
                submit();
              }}
            >
              <Dialog.Header>
                <Dialog.Title fontFamily="heading">Nouveau ticket</Dialog.Title>
              </Dialog.Header>
              <Dialog.Body>
                <Stack gap="3">
                  <Field id="new-ticket-title" label="Titre">
                    <Input
                      id="new-ticket-title"
                      value={title}
                      onChange={(event) => setTitle(event.target.value)}
                    />
                  </Field>
                  <Field id="new-ticket-project" label="Projet">
                    <NativeSelect.Root>
                      <NativeSelect.Field
                        id="new-ticket-project"
                        value={project}
                        onChange={(event) => {
                          setProject(event.target.value);
                          setSubproject("");
                        }}
                      >
                        <option value="">Choisir un projet</option>
                        {activeProjects(board.projects).map((p) => (
                          <option key={p.slug} value={p.slug}>
                            {p.name}
                          </option>
                        ))}
                      </NativeSelect.Field>
                      <NativeSelect.Indicator />
                    </NativeSelect.Root>
                  </Field>
                  {subprojects.length > 0 && (
                    <Field id="new-ticket-subproject" label="Sous-projet">
                      <NativeSelect.Root>
                        <NativeSelect.Field
                          id="new-ticket-subproject"
                          value={subproject}
                          onChange={(event) =>
                            setSubproject(event.target.value)
                          }
                        >
                          <option value="">Aucun</option>
                          {subprojects.map((s) => (
                            <option key={s.slug} value={s.slug}>
                              {s.name}
                            </option>
                          ))}
                        </NativeSelect.Field>
                        <NativeSelect.Indicator />
                      </NativeSelect.Root>
                    </Field>
                  )}
                  {settings.fields.type && (
                    <Field id="new-ticket-type" label="Type">
                      <NativeSelect.Root>
                        <NativeSelect.Field
                          id="new-ticket-type"
                          value={type}
                          onChange={(event) =>
                            setType(event.target.value as TicketType | "")
                          }
                        >
                          <option value="">
                            {typeRequired ? "Choisir un type" : "Aucun"}
                          </option>
                          {typeChoices(lists.types, settings).map((t) => (
                            <option key={t.id} value={t.id}>
                              {t.label}
                            </option>
                          ))}
                        </NativeSelect.Field>
                        <NativeSelect.Indicator />
                      </NativeSelect.Root>
                    </Field>
                  )}
                  <Field id="new-ticket-status" label="Colonne">
                    <NativeSelect.Root>
                      <NativeSelect.Field
                        id="new-ticket-status"
                        value={status}
                        onChange={(event) =>
                          setStatus(event.target.value as Status)
                        }
                      >
                        {statusChoices(lists.columns, settings, status).map(
                          (column) => (
                            <option key={column.id} value={column.id}>
                              {column.label}
                            </option>
                          ),
                        )}
                      </NativeSelect.Field>
                      <NativeSelect.Indicator />
                    </NativeSelect.Root>
                  </Field>
                  <Field id="new-ticket-assignee" label="Qui s'en occupe">
                    <NativeSelect.Root>
                      <NativeSelect.Field
                        id="new-ticket-assignee"
                        value={assignee}
                        onChange={(event) => setAssignee(event.target.value)}
                      >
                        <option value="">Personne</option>
                        {board.members.map((member) => (
                          <option key={member.email} value={member.email}>
                            {member.name}
                          </option>
                        ))}
                      </NativeSelect.Field>
                      <NativeSelect.Indicator />
                    </NativeSelect.Root>
                  </Field>
                  {settings.fields.priority && (
                    <Field id="new-ticket-priority" label="Priorité">
                      <NativeSelect.Root>
                        <NativeSelect.Field
                          id="new-ticket-priority"
                          value={priority}
                          onChange={(event) =>
                            setPriority(event.target.value as Priority | "")
                          }
                        >
                          <option value="">Aucune</option>
                          {lists.priorities.map((p) => (
                            <option key={p.id} value={p.id}>
                              {p.label}
                            </option>
                          ))}
                        </NativeSelect.Field>
                        <NativeSelect.Indicator />
                      </NativeSelect.Root>
                    </Field>
                  )}
                  {settings.fields.difficulty && (
                    <Field id="new-ticket-difficulty" label="Difficulté">
                      <NativeSelect.Root>
                        <NativeSelect.Field
                          id="new-ticket-difficulty"
                          value={difficulty}
                          onChange={(event) =>
                            setDifficulty(event.target.value as Difficulty | "")
                          }
                        >
                          <option value="">Aucune</option>
                          {lists.difficulties.map((d) => (
                            <option key={d.id} value={d.id}>
                              {d.label}
                            </option>
                          ))}
                        </NativeSelect.Field>
                        <NativeSelect.Indicator />
                      </NativeSelect.Root>
                    </Field>
                  )}
                  <Field id="new-ticket-description" label="Description">
                    <Textarea
                      id="new-ticket-description"
                      autoresize
                      minH="96px"
                      value={description}
                      onChange={(event) => setDescription(event.target.value)}
                    />
                  </Field>
                </Stack>
              </Dialog.Body>
              <Dialog.Footer>
                <Dialog.ActionTrigger asChild>
                  <Button variant="outline" type="button">
                    Annuler
                  </Button>
                </Dialog.ActionTrigger>
                <Button
                  type="submit"
                  bg="app.accent"
                  color="app.accentFg"
                  disabled={!ready}
                  loading={create.isPending}
                >
                  Créer
                </Button>
              </Dialog.Footer>
            </form>
          </Dialog.Content>
        </Dialog.Positioner>
      </Portal>
    </Dialog.Root>
  );
}
