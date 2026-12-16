import { slugify } from "./projects";
import type { Board, Subproject, Ticket } from "./types";

export const SUBPROJECT_PARAM = "sous-projet";
export const NO_SUBPROJECT = "_aucun";
export const SUBPROJECT_EXISTS = "Ce sous-projet existe déjà";

export function subprojectsOf(
  board: Pick<Board, "subprojects">,
  projectSlug: string | null,
): Subproject[] {
  return (board.subprojects ?? [])
    .filter((s) => s.projectSlug === projectSlug)
    .sort((a, b) => a.position - b.position);
}

export function subprojectOfTicket(
  board: Pick<Board, "subprojects">,
  ticket: Pick<Ticket, "projectSlug" | "subprojectSlug">,
): Subproject | undefined {
  return board.subprojects?.find(
    (s) =>
      s.projectSlug === ticket.projectSlug && s.slug === ticket.subprojectSlug,
  );
}

export function knownSubproject(
  value: string | null,
  subprojects: Subproject[],
): string | null {
  if (value === null || subprojects.length === 0) return null;
  return value === NO_SUBPROJECT || subprojects.some((s) => s.slug === value)
    ? value
    : null;
}

export function matchesSubproject(
  ticket: Pick<Ticket, "subprojectSlug">,
  value: string | null,
): boolean {
  if (value === null) return true;
  if (value === NO_SUBPROJECT) return ticket.subprojectSlug === null;
  return ticket.subprojectSlug === value;
}

export function newSubproject(
  projectSlug: string,
  name: string,
  color: string,
  existing: Subproject[],
): Subproject {
  return {
    projectSlug,
    slug: slugify(name),
    name: name.trim(),
    color,
    position: Math.max(-1, ...existing.map((s) => s.position)) + 1,
  };
}
