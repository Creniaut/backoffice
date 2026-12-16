import type { Lists } from "./lists";
import type { ProjectSettings } from "./settings";

export type Status = string;
export type TicketType = string;

export const FEEDBACK_PROJECT = "retours-utilisateurs";

export type Priority = "high" | "medium" | "low";
export type Difficulty = "easy" | "medium" | "hard";

export interface Member {
  email: string;
  name: string;
  initials: string;
}

export interface Project {
  slug: string;
  name: string;
  color: string;
  archivedAt: string | null;
}

export interface Subproject {
  projectSlug: string;
  slug: string;
  name: string;
  color: string;
  position: number;
}

export interface Ticket {
  id: number;
  projectSlug: string;
  subprojectSlug: string | null;
  title: string;
  description: string;
  status: Status;
  assigneeEmail: string | null;
  link: string | null;
  position: number;
  createdAt: string;
  updatedAt: string;
  lastActor: string;
  imageCount: number;
  commentCount: number;
  priority: Priority | null;
  difficulty: Difficulty | null;
  type: TicketType | null;
}

export type EventKind = "created" | "moved" | "assigned" | "edited";

export interface TicketEvent {
  id: number;
  ticketId: number;
  actor: string;
  kind: EventKind;
  detail: string | null;
  at: string;
}

export interface TicketImage {
  id: number;
  ticketId: number;
  path: string;
  url: string;
  createdAt: string;
}

export interface Board {
  projects: Project[];
  subprojects?: Subproject[];
  members: Member[];
  tickets: Ticket[];
  settings?: Record<string, ProjectSettings>;
  lists?: Lists;
}

export type TicketPatch = Partial<
  Pick<
    Ticket,
    | "projectSlug"
    | "subprojectSlug"
    | "title"
    | "description"
    | "status"
    | "assigneeEmail"
    | "link"
    | "position"
    | "priority"
    | "difficulty"
    | "type"
  >
>;

export interface TicketComment {
  id: number;
  ticketId: number;
  author: string;
  body: string;
  createdAt: string;
}
