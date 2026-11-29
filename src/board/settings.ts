import type { Column, TypeDef } from "./lists";
import type { Board, Status, Ticket, TicketType } from "./types";

export type ColumnVisibility = "always" | "nonEmpty" | "hidden";
export type TicketField =
  "type" | "priority" | "difficulty" | "link" | "images" | "comments";
export type CardField =
  | "type"
  | "priority"
  | "difficulty"
  | "assignee"
  | "link"
  | "counts"
  | "claude";

export interface ProjectSettings {
  columns: Record<Status, ColumnVisibility>;
  fields: Record<TicketField, boolean>;
  typeRequired: boolean;
  types: TicketType[] | null;
  card: Record<CardField, boolean>;
}

export const VISIBILITIES: ReadonlyArray<{
  id: ColumnVisibility;
  label: string;
}> = [
  { id: "always", label: "Toujours" },
  { id: "nonEmpty", label: "Si non vide" },
  { id: "hidden", label: "Masquée" },
];

export const TICKET_FIELDS: ReadonlyArray<{ id: TicketField; label: string }> =
  [
    { id: "type", label: "Type" },
    { id: "priority", label: "Priorité" },
    { id: "difficulty", label: "Difficulté" },
    { id: "link", label: "Lien" },
    { id: "images", label: "Images" },
    { id: "comments", label: "Commentaires" },
  ];

export const CARD_FIELDS: ReadonlyArray<{ id: CardField; label: string }> = [
  { id: "type", label: "Type" },
  { id: "priority", label: "Priorité" },
  { id: "difficulty", label: "Difficulté" },
  { id: "assignee", label: "Responsable" },
  { id: "link", label: "Lien" },
  { id: "counts", label: "Images et commentaires" },
  { id: "claude", label: "« Claude · hier »" },
];

export const CARD_NEEDS: Partial<Record<CardField, TicketField>> = {
  type: "type",
  priority: "priority",
  difficulty: "difficulty",
  link: "link",
};

export const DEFAULT_SETTINGS: ProjectSettings = {
  columns: {
    idea: "always",
    todo: "always",
    doing: "always",
    blocked: "nonEmpty",
    review: "always",
    done: "always",
  },
  fields: {
    type: true,
    priority: true,
    difficulty: true,
    link: true,
    images: true,
    comments: true,
  },
  typeRequired: true,
  types: null,
  card: {
    type: true,
    priority: true,
    difficulty: true,
    assignee: true,
    link: true,
    counts: true,
    claude: true,
  },
};

const RANK: Record<ColumnVisibility, number> = {
  hidden: 0,
  nonEmpty: 1,
  always: 2,
};

const isVisibility = (value: unknown): value is ColumnVisibility =>
  VISIBILITIES.some((v) => v.id === value);

function record(value: unknown): Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : {};
}

function booleans<K extends string>(
  value: unknown,
  defaults: Record<K, boolean>,
): Record<K, boolean> {
  const stored = record(value);
  return Object.fromEntries(
    Object.entries(defaults).map(([key, fallback]) => [
      key,
      typeof stored[key] === "boolean" ? stored[key] : fallback,
    ]),
  ) as Record<K, boolean>;
}

export function parseSettings(raw: unknown): ProjectSettings {
  const stored = record(raw);
  const columns = Object.fromEntries(
    Object.entries(record(stored.columns)).filter(([, v]) => isVisibility(v)),
  ) as Record<Status, ColumnVisibility>;
  const types = Array.isArray(stored.types)
    ? [
        ...new Set(
          stored.types.filter((t): t is string => typeof t === "string"),
        ),
      ]
    : [];
  return {
    columns: { ...DEFAULT_SETTINGS.columns, ...columns },
    fields: booleans(stored.fields, DEFAULT_SETTINGS.fields),
    typeRequired:
      typeof stored.typeRequired === "boolean"
        ? stored.typeRequired
        : DEFAULT_SETTINGS.typeRequired,
    types: types.length > 0 ? types : null,
    card: booleans(stored.card, DEFAULT_SETTINGS.card),
  };
}

export function settingsFor(
  board: Board,
  slug: string | null | undefined,
): ProjectSettings {
  return (slug && board.settings?.[slug]) || DEFAULT_SETTINGS;
}

export function visibilityOf(
  settings: ProjectSettings,
  status: Status,
): ColumnVisibility {
  return settings.columns[status] ?? "always";
}

export function columnVisibility(
  list: ProjectSettings[],
  status: Status,
): ColumnVisibility {
  const all = list.length > 0 ? list : [DEFAULT_SETTINGS];
  return all
    .map((s) => visibilityOf(s, status))
    .reduce((best, v) => (RANK[v] > RANK[best] ? v : best), "hidden");
}

export function visibleColumns(
  columns: Column[],
  list: ProjectSettings[],
  tickets: Ticket[],
): Column[] {
  return columns.filter(({ id }) => {
    const visibility = columnVisibility(list, id);
    return (
      visibility === "always" ||
      (visibility === "nonEmpty" && tickets.some((t) => t.status === id))
    );
  });
}

export function statusChoices(
  columns: Column[],
  settings: ProjectSettings,
  current?: Status,
): Column[] {
  return columns.filter(
    ({ id }) => visibilityOf(settings, id) !== "hidden" || id === current,
  );
}

export function usesType(settings: ProjectSettings, type: TicketType): boolean {
  return settings.types === null || settings.types.includes(type);
}

export function typeChoices(
  types: TypeDef[],
  settings: ProjectSettings,
  current?: TicketType | null,
): TypeDef[] {
  return types.filter(({ id }) => usesType(settings, id) || id === current);
}

export function fieldOn(list: ProjectSettings[], field: TicketField): boolean {
  const all = list.length > 0 ? list : [DEFAULT_SETTINGS];
  return all.some((s) => s.fields[field]);
}

export function cardShows(
  settings: ProjectSettings,
  field: CardField,
): boolean {
  const needs = CARD_NEEDS[field];
  return (
    settings.card[field] && (needs === undefined || settings.fields[needs])
  );
}

export function typeRequiredFor(settings: ProjectSettings): boolean {
  return settings.fields.type && settings.typeRequired;
}
