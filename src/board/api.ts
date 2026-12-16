import { supabase } from "../lib/supabase";
import { imageExtension, validateImage } from "./images";
import { PROJECT_EXISTS } from "./projects";
import {
  DEFAULT_LISTS,
  type Column,
  type Level,
  type Lists,
  type TypeDef,
} from "./lists";
import { SUBPROJECT_EXISTS } from "./subprojects";
import { parseSettings, type ProjectSettings } from "./settings";
import type {
  Board,
  Difficulty,
  Member,
  Priority,
  Project,
  Status,
  Subproject,
  Ticket,
  TicketComment,
  TicketEvent,
  TicketImage,
  TicketPatch,
  TicketType,
} from "./types";

const BUCKET = "ticket-images";
const SIGNED_URL_SECONDS = 3600;
const TICKET_COLUMNS = "*, ticket_images(count), ticket_comments(count)";

const UNIQUE_VIOLATION = "23505";

interface Response<T> {
  data: T | null;
  error: { message: string; code?: string } | null;
}

interface ProjectRow {
  slug: string;
  name: string;
  color: string;
  archived_at?: string | null;
}

export interface ProjectPatch {
  name?: string;
  color?: string;
  archivedAt?: string | null;
}

interface SubprojectRow {
  project_slug: string;
  slug: string;
  name: string;
  color: string;
  position: number;
}

interface TicketRow {
  id: number;
  project_slug: string;
  subproject_slug?: string | null;
  title: string;
  description: string;
  status: Status;
  assignee_email: string | null;
  link: string | null;
  position: number;
  created_at: string;
  updated_at: string;
  last_actor: string;
  priority?: Priority | null;
  difficulty?: Difficulty | null;
  type?: TicketType | null;
  ticket_images?: Array<{ count: number }>;
  ticket_comments?: Array<{ count: number }>;
}

interface EventRow {
  id: number;
  ticket_id: number;
  actor: string;
  kind: TicketEvent["kind"];
  detail: string | null;
  at: string;
}

interface ImageRow {
  id: number;
  ticket_id: number;
  path: string;
  created_at: string;
}

function unwrap<T>({ data, error }: Response<T>): T {
  if (error) throw new Error(error.message);
  return data as T;
}

function ensureRows(rows: unknown[] | null): void {
  if (!rows || rows.length === 0) {
    throw new Error("Aucune ligne modifiée : session expirée ou accès refusé.");
  }
}

function toTicket(row: TicketRow): Ticket {
  return {
    id: row.id,
    projectSlug: row.project_slug,
    subprojectSlug: row.subproject_slug ?? null,
    title: row.title,
    description: row.description,
    status: row.status,
    assigneeEmail: row.assignee_email,
    link: row.link,
    position: row.position,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
    lastActor: row.last_actor,
    imageCount: row.ticket_images?.[0]?.count ?? 0,
    commentCount: row.ticket_comments?.[0]?.count ?? 0,
    priority: row.priority ?? null,
    difficulty: row.difficulty ?? null,
    type: row.type ?? null,
  };
}

function toRow(patch: TicketPatch): Record<string, unknown> {
  const columns: Record<keyof TicketPatch, string> = {
    projectSlug: "project_slug",
    subprojectSlug: "subproject_slug",
    title: "title",
    description: "description",
    status: "status",
    assigneeEmail: "assignee_email",
    link: "link",
    position: "position",
    priority: "priority",
    difficulty: "difficulty",
    type: "type",
  };
  return Object.fromEntries(
    Object.entries(patch).map(([key, value]) => [
      columns[key as keyof TicketPatch],
      value,
    ]),
  );
}

export async function fetchBoard(): Promise<Board> {
  const [
    projects,
    members,
    tickets,
    settings,
    statuses,
    types,
    levels,
    subprojects,
  ] = await Promise.all([
    supabase
      .from("projects")
      .select("slug, name, color, archived_at")
      .order("name"),
    supabase.from("members").select("email, name, initials").order("name"),
    supabase.from("tickets").select(TICKET_COLUMNS).order("position"),
    supabase.from("project_settings").select("project_slug, settings"),
    supabase
      .from("statuses")
      .select("key, label, color, position, closed, builtin")
      .order("position"),
    supabase
      .from("ticket_types")
      .select("key, label, icon, position")
      .order("position"),
    supabase.from("level_labels").select("kind, key, label"),
    supabase
      .from("subprojects")
      .select("project_slug, slug, name, color, position")
      .order("position"),
  ]);
  return {
    projects: (unwrap<ProjectRow[]>(projects) ?? []).map(toProject),
    subprojects: (unwrap<SubprojectRow[]>(subprojects) ?? []).map(
      ({ project_slug, ...rest }) => ({ projectSlug: project_slug, ...rest }),
    ),
    members: unwrap<Member[]>(members) ?? [],
    tickets: (unwrap<TicketRow[]>(tickets) ?? []).map(toTicket),
    settings: Object.fromEntries(
      (unwrap<SettingsRow[]>(settings) ?? []).map((row) => [
        row.project_slug,
        parseSettings(row.settings),
      ]),
    ),
    lists: toLists(
      unwrap<StatusRow[]>(statuses) ?? [],
      unwrap<TypeRow[]>(types) ?? [],
      unwrap<LevelRow[]>(levels) ?? [],
    ),
  };
}

interface StatusRow {
  key: string;
  label: string;
  color: string;
  position: number;
  closed: boolean;
  builtin: boolean;
}

interface TypeRow {
  key: string;
  label: string;
  icon: string;
  position: number;
}

interface LevelRow {
  kind: "priority" | "difficulty";
  key: string;
  label: string;
}

function relabel<T extends string>(
  defaults: Level<T>[],
  rows: LevelRow[],
  kind: LevelRow["kind"],
): Level<T>[] {
  return defaults.map((level) => ({
    ...level,
    label:
      rows.find((r) => r.kind === kind && r.key === level.id)?.label ??
      level.label,
  }));
}

function toLists(
  statuses: StatusRow[],
  types: TypeRow[],
  levels: LevelRow[],
): Lists {
  return {
    columns:
      statuses.length > 0
        ? statuses.map(({ key, ...rest }) => ({ id: key, ...rest }))
        : DEFAULT_LISTS.columns,
    types:
      types.length > 0
        ? types.map(({ key, ...rest }) => ({ id: key, ...rest }))
        : DEFAULT_LISTS.types,
    priorities: relabel(DEFAULT_LISTS.priorities, levels, "priority"),
    difficulties: relabel(DEFAULT_LISTS.difficulties, levels, "difficulty"),
  };
}

export type ListTable = "statuses" | "ticket_types";
export type StatusInput = Omit<Column, "builtin">;
export type TypeInput = TypeDef;

const IN_USE = "23503";
export const LIST_ITEM_IN_USE = "Encore utilisé par des tickets";

function itemRow(item: StatusInput | TypeInput): Record<string, unknown> {
  const { id, ...rest } = item;
  return { key: id, ...rest };
}

export async function createListItem(
  table: ListTable,
  item: StatusInput | TypeInput,
): Promise<void> {
  const { error } = await supabase.from(table).insert(itemRow(item));
  if (error?.code === UNIQUE_VIOLATION)
    throw new Error("Cette clé existe déjà");
  if (error) throw new Error(error.message);
}

export async function updateListItem(
  table: ListTable,
  id: string,
  patch: Partial<Omit<StatusInput, "id">> | Partial<Omit<TypeInput, "id">>,
): Promise<void> {
  ensureRows(
    unwrap(
      await supabase.from(table).update(patch).eq("key", id).select("key"),
    ),
  );
}

export async function deleteListItem(
  table: ListTable,
  id: string,
): Promise<void> {
  const { data, error } = await supabase
    .from(table)
    .delete()
    .eq("key", id)
    .select("key");
  if (error?.code === IN_USE) throw new Error(LIST_ITEM_IN_USE);
  if (error) throw new Error(error.message);
  ensureRows(data);
}

export async function saveLevelLabel(
  kind: LevelRow["kind"],
  key: string,
  label: string,
): Promise<void> {
  unwrap(
    await supabase
      .from("level_labels")
      .upsert({ kind, key, label })
      .select("key"),
  );
}

interface SettingsRow {
  project_slug: string;
  settings: unknown;
}

export async function saveProjectSettings(
  slug: string,
  settings: ProjectSettings,
): Promise<void> {
  ensureRows(
    unwrap(
      await supabase
        .from("project_settings")
        .upsert({ project_slug: slug, settings })
        .select("project_slug"),
    ),
  );
}

function toProject(row: ProjectRow): Project {
  return {
    slug: row.slug,
    name: row.name,
    color: row.color,
    archivedAt: row.archived_at ?? null,
  };
}

export async function createProject(input: {
  slug: string;
  name: string;
  color: string;
}): Promise<void> {
  const { error } = await supabase.from("projects").insert({
    slug: input.slug,
    name: input.name,
    color: input.color,
  });
  if (error?.code === UNIQUE_VIOLATION) throw new Error(PROJECT_EXISTS);
  if (error) throw new Error(error.message);
}

export async function updateProject(
  slug: string,
  patch: ProjectPatch,
): Promise<void> {
  const row: Record<string, unknown> = {};
  if (patch.name !== undefined) row.name = patch.name;
  if (patch.color !== undefined) row.color = patch.color;
  if (patch.archivedAt !== undefined) row.archived_at = patch.archivedAt;
  ensureRows(
    unwrap(
      await supabase
        .from("projects")
        .update(row)
        .eq("slug", slug)
        .select("slug"),
    ),
  );
}

export type SubprojectPatch = Partial<Pick<Subproject, "name" | "color">>;

export async function createSubproject(input: Subproject): Promise<void> {
  const { projectSlug, ...rest } = input;
  const { error } = await supabase
    .from("subprojects")
    .insert({ project_slug: projectSlug, ...rest });
  if (error?.code === UNIQUE_VIOLATION) throw new Error(SUBPROJECT_EXISTS);
  if (error) throw new Error(error.message);
}

export async function updateSubproject(
  { projectSlug, slug }: Subproject,
  patch: SubprojectPatch,
): Promise<void> {
  ensureRows(
    unwrap(
      await supabase
        .from("subprojects")
        .update(patch)
        .eq("project_slug", projectSlug)
        .eq("slug", slug)
        .select("slug"),
    ),
  );
}

export async function deleteSubproject({
  projectSlug,
  slug,
}: Subproject): Promise<void> {
  ensureRows(
    unwrap(
      await supabase
        .from("subprojects")
        .delete()
        .eq("project_slug", projectSlug)
        .eq("slug", slug)
        .select("slug"),
    ),
  );
}

export async function fetchIsMember(email: string): Promise<boolean> {
  const row = unwrap(
    await supabase
      .from("members")
      .select("email")
      .eq("email", email)
      .maybeSingle(),
  );
  return row !== null;
}

export async function createTicket(input: {
  projectSlug: string;
  subprojectSlug?: string | null;
  title: string;
  description: string;
  status: Status;
  assigneeEmail: string | null;
  position: number;
  priority?: Priority | null;
  difficulty?: Difficulty | null;
  type?: TicketType | null;
}): Promise<Ticket> {
  const row = unwrap<TicketRow>(
    await supabase
      .from("tickets")
      .insert({
        project_slug: input.projectSlug,
        subproject_slug: input.subprojectSlug ?? null,
        title: input.title,
        description: input.description,
        status: input.status,
        assignee_email: input.assigneeEmail,
        position: input.position,
        priority: input.priority ?? null,
        difficulty: input.difficulty ?? null,
        type: input.type ?? null,
      })
      .select(TICKET_COLUMNS)
      .single(),
  );
  return toTicket(row);
}

export async function updateTicket(
  id: number,
  patch: TicketPatch,
): Promise<void> {
  ensureRows(
    unwrap(
      await supabase
        .from("tickets")
        .update(toRow(patch))
        .eq("id", id)
        .select("id"),
    ),
  );
}

export async function deleteTicket(id: number): Promise<void> {
  const images =
    unwrap<Array<{ path: string }>>(
      await supabase.from("ticket_images").select("path").eq("ticket_id", id),
    ) ?? [];
  if (images.length > 0) {
    unwrap(
      await supabase.storage
        .from(BUCKET)
        .remove(images.map((image) => image.path)),
    );
  }
  ensureRows(
    unwrap(await supabase.from("tickets").delete().eq("id", id).select("id")),
  );
}

export async function fetchEvents(ticketId: number): Promise<TicketEvent[]> {
  const rows =
    unwrap<EventRow[]>(
      await supabase
        .from("ticket_events")
        .select("*")
        .eq("ticket_id", ticketId)
        .order("at", { ascending: false }),
    ) ?? [];
  return rows.map((row) => ({
    id: row.id,
    ticketId: row.ticket_id,
    actor: row.actor,
    kind: row.kind,
    detail: row.detail,
    at: row.at,
  }));
}

export async function fetchImages(ticketId: number): Promise<TicketImage[]> {
  const rows =
    unwrap<ImageRow[]>(
      await supabase
        .from("ticket_images")
        .select("*")
        .eq("ticket_id", ticketId)
        .order("created_at"),
    ) ?? [];
  if (rows.length === 0) return [];
  const signed =
    unwrap<Array<{ path: string | null; signedUrl: string | null }>>(
      await supabase.storage.from(BUCKET).createSignedUrls(
        rows.map((row) => row.path),
        SIGNED_URL_SECONDS,
      ),
    ) ?? [];
  const urls = new Map(signed.map((s) => [s.path, s.signedUrl]));
  return rows.map((row) => ({
    id: row.id,
    ticketId: row.ticket_id,
    path: row.path,
    url: urls.get(row.path) ?? "",
    createdAt: row.created_at,
  }));
}

export async function uploadImage(ticketId: number, file: File): Promise<void> {
  const invalid = validateImage(file);
  if (invalid) throw new Error(invalid);
  const path = `${ticketId}/${crypto.randomUUID()}.${imageExtension(file)}`;
  unwrap(
    await supabase.storage
      .from(BUCKET)
      .upload(path, file, { contentType: file.type }),
  );
  try {
    unwrap(
      await supabase
        .from("ticket_images")
        .insert({ ticket_id: ticketId, path }),
    );
  } catch (error) {
    await supabase.storage.from(BUCKET).remove([path]);
    throw error;
  }
}

export async function deleteImage(image: TicketImage): Promise<void> {
  unwrap(await supabase.storage.from(BUCKET).remove([image.path]));
  unwrap(await supabase.from("ticket_images").delete().eq("id", image.id));
}

interface CommentRow {
  id: number;
  ticket_id: number;
  author: string;
  body: string;
  created_at: string;
}

function toComment(row: CommentRow): TicketComment {
  return {
    id: row.id,
    ticketId: row.ticket_id,
    author: row.author,
    body: row.body,
    createdAt: row.created_at,
  };
}

export async function fetchComments(
  ticketId: number,
): Promise<TicketComment[]> {
  const rows =
    unwrap<CommentRow[]>(
      await supabase
        .from("ticket_comments")
        .select("*")
        .eq("ticket_id", ticketId)
        .order("created_at"),
    ) ?? [];
  return rows.map(toComment);
}

export async function addComment(
  ticketId: number,
  body: string,
): Promise<TicketComment> {
  return toComment(
    unwrap<CommentRow>(
      await supabase
        .from("ticket_comments")
        .insert({ ticket_id: ticketId, body })
        .select("*")
        .single(),
    ),
  );
}

export async function deleteComment(id: number): Promise<void> {
  ensureRows(
    unwrap(
      await supabase.from("ticket_comments").delete().eq("id", id).select("id"),
    ),
  );
}

export async function fetchCurrentEmail(): Promise<string | null> {
  const { data } = await supabase.auth.getSession();
  return data.session?.user.email?.toLowerCase() ?? null;
}
