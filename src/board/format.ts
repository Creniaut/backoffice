import { closedStatuses, DEFAULT_LISTS, type Column } from "./lists";
import type { Member, Ticket, TicketEvent } from "./types";

const MONTHS = [
  "janv.",
  "févr.",
  "mars",
  "avr.",
  "mai",
  "juin",
  "juil.",
  "août",
  "sept.",
  "oct.",
  "nov.",
  "déc.",
];

const MINUTE = 60_000;
const HOUR = 60 * MINUTE;
const DAY = 24 * HOUR;

function startOfDay(date: Date): number {
  return new Date(
    date.getFullYear(),
    date.getMonth(),
    date.getDate(),
  ).getTime();
}

export function formatRelative(iso: string, now: Date): string {
  const date = new Date(iso);
  const diff = now.getTime() - date.getTime();
  if (diff < MINUTE) return "à l'instant";
  if (diff < HOUR) return `il y a ${Math.floor(diff / MINUTE)} min`;

  const days = Math.round((startOfDay(now) - startOfDay(date)) / DAY);
  if (days === 0) return `il y a ${Math.floor(diff / HOUR)} h`;
  if (days === 1) return "hier";
  if (days < 7) return `il y a ${days} j`;

  const label = `${date.getDate()} ${MONTHS[date.getMonth()]}`;
  return date.getFullYear() === now.getFullYear()
    ? label
    : `${label} ${date.getFullYear()}`;
}

export function linkLabel(url: string): string {
  let parsed: URL;
  try {
    parsed = new URL(url);
  } catch {
    return url;
  }
  const github =
    parsed.hostname === "github.com" &&
    parsed.pathname.match(/^\/[^/]+\/[^/]+\/(pull|issues)\/(\d+)/);
  if (github) {
    return `${github[1] === "pull" ? "PR" : "Issue"} #${github[2]}`;
  }
  const commit =
    parsed.hostname === "github.com" &&
    parsed.pathname.match(/^\/[^/]+\/[^/]+\/commit\/([0-9a-f]{7,40})/i);
  if (commit) return `Commit ${commit[1].slice(0, 7)}`;
  return parsed.hostname.replace(/^www\./, "");
}

export function linkify(
  text: string,
): Array<{ type: "text" | "link"; value: string }> {
  const parts: Array<{ type: "text" | "link"; value: string }> = [];
  const pushText = (value: string) => {
    if (!value) return;
    const last = parts[parts.length - 1];
    if (last?.type === "text") last.value += value;
    else parts.push({ type: "text", value });
  };

  let cursor = 0;
  for (const match of text.matchAll(/https?:\/\/\S+/g)) {
    const raw = match[0];
    const url = raw.replace(/[.,;:!?)\]]+$/, "");
    pushText(text.slice(cursor, match.index));
    parts.push({ type: "link", value: url });
    cursor = (match.index ?? 0) + url.length;
  }
  pushText(text.slice(cursor));
  return parts;
}

export function actorLabel(actor: string, members: Member[]): string {
  if (actor === "claude") return "Claude";
  return members.find((m) => m.email === actor)?.name ?? actor;
}

export function eventLabel(
  event: TicketEvent,
  members: Member[],
  columns: Column[] = DEFAULT_LISTS.columns,
): string {
  switch (event.kind) {
    case "created":
      return "Créé";
    case "moved": {
      const column = columns.find((c) => c.id === event.detail);
      return column ? `Déplacé vers ${column.label}` : "Déplacé";
    }
    case "assigned":
      return event.detail
        ? `Confié à ${actorLabel(event.detail, members)}`
        : "Plus de responsable";
    case "edited":
      return "Modifié";
  }
}

export function ticketsForProject(
  tickets: Ticket[],
  slug: string | null,
): Ticket[] {
  return slug === null
    ? tickets
    : tickets.filter((t) => t.projectSlug === slug);
}

const CHECKBOX = /^(\s*[-*+]\s+)\[([ xX])\](?=\s|$)/;

export type DescriptionBlock =
  | { type: "text"; value: string }
  | { type: "check"; line: number; checked: boolean; label: string };

export function descriptionBlocks(text: string): DescriptionBlock[] {
  const blocks: DescriptionBlock[] = [];
  text.split("\n").forEach((line, index) => {
    const match = CHECKBOX.exec(line);
    if (match) {
      blocks.push({
        type: "check",
        line: index,
        checked: match[2] !== " ",
        label: line.slice(match[0].length).trim(),
      });
      return;
    }
    const last = blocks[blocks.length - 1];
    if (last?.type === "text") last.value += `\n${line}`;
    else blocks.push({ type: "text", value: line });
  });
  return blocks
    .map((block) =>
      block.type === "text"
        ? { ...block, value: block.value.replace(/^\s*\n|\s+$/g, "") }
        : block,
    )
    .filter((block) => block.type === "check" || block.value !== "");
}

export function toggleCheckbox(text: string, line: number): string {
  const lines = text.split("\n");
  const current = lines[line];
  const match = current === undefined ? null : CHECKBOX.exec(current);
  if (!match) return text;
  const mark = match[2] === " " ? "x" : " ";
  lines[line] = `${match[1]}[${mark}]${current.slice(match[0].length)}`;
  return lines.join("\n");
}

function normalize(value: string): string {
  return value.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();
}

export function matchesSearch(ticket: Ticket, query: string): boolean {
  const words = normalize(query).split(/\s+/).filter(Boolean);
  if (words.length === 0) return true;
  const haystack = normalize(
    `#${ticket.id} ${ticket.title} ${ticket.description}`,
  );
  return words.every((word) => haystack.includes(word));
}

export function openTickets(
  tickets: Ticket[],
  columns: Column[] = DEFAULT_LISTS.columns,
): Ticket[] {
  const closed = closedStatuses(columns);
  return tickets.filter((t) => !closed.has(t.status));
}
