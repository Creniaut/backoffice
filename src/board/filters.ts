import {
  DIFFICULTIES,
  PRIORITIES,
  TYPES,
  type Difficulty,
  type Priority,
  type Ticket,
  type TicketType,
} from "./types";

export const NONE = "none";

export type PriorityChoice = Priority | typeof NONE;
export type DifficultyChoice = Difficulty | typeof NONE;
export type TypeChoice = TicketType | typeof NONE;

export interface BoardFilters {
  types: TypeChoice[];
  priorities: PriorityChoice[];
  difficulties: DifficultyChoice[];
  assignees: string[];
}

export const NO_FILTERS: BoardFilters = {
  types: [],
  priorities: [],
  difficulties: [],
  assignees: [],
};

const STORAGE_KEY = "board-filters";
const TYPE_CHOICES: TypeChoice[] = [...TYPES.map((t) => t.id), NONE];
const PRIORITY_CHOICES: PriorityChoice[] = [
  ...PRIORITIES.map((p) => p.id),
  NONE,
];
const DIFFICULTY_CHOICES: DifficultyChoice[] = [
  ...DIFFICULTIES.map((d) => d.id),
  NONE,
];

const accepts = <T extends string>(checked: T[], value: T) =>
  checked.length === 0 || checked.includes(value);

export function matchesFilters(ticket: Ticket, filters: BoardFilters): boolean {
  return (
    accepts(filters.types, ticket.type ?? NONE) &&
    accepts(filters.priorities, ticket.priority ?? NONE) &&
    accepts(filters.difficulties, ticket.difficulty ?? NONE) &&
    accepts(filters.assignees, ticket.assigneeEmail ?? NONE)
  );
}

export function hasFilters(filters: BoardFilters): boolean {
  return (
    filters.types.length > 0 ||
    filters.priorities.length > 0 ||
    filters.difficulties.length > 0 ||
    filters.assignees.length > 0
  );
}

function strings(value: unknown): string[] {
  return Array.isArray(value)
    ? [
        ...new Set(
          value.filter((item): item is string => typeof item === "string"),
        ),
      ]
    : [];
}

function known<T extends string>(value: unknown, choices: T[]): T[] {
  return Array.isArray(value)
    ? choices.filter((choice) => value.includes(choice))
    : [];
}

export function readFilters(): BoardFilters {
  try {
    const stored: unknown = JSON.parse(
      localStorage.getItem(STORAGE_KEY) ?? "{}",
    );
    if (typeof stored !== "object" || stored === null) return NO_FILTERS;
    const { types, priorities, difficulties, assignees } = stored as Record<
      string,
      unknown
    >;
    return {
      types: known(types, TYPE_CHOICES),
      priorities: known(priorities, PRIORITY_CHOICES),
      difficulties: known(difficulties, DIFFICULTY_CHOICES),
      assignees: strings(assignees),
    };
  } catch {
    return NO_FILTERS;
  }
}

export function writeFilters(filters: BoardFilters): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(filters));
  } catch {
    return;
  }
}
