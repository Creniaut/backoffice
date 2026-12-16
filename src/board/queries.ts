import {
  useMutation,
  useQuery,
  useQueryClient,
  type QueryClient,
} from "@tanstack/react-query";
import { toaster } from "../components/toaster";
import {
  addComment,
  createListItem,
  deleteListItem,
  saveLevelLabel,
  updateListItem,
  type ListTable,
  type StatusInput,
  type TypeInput,
  createProject,
  createSubproject,
  createTicket,
  deleteComment,
  deleteImage,
  deleteSubproject,
  deleteTicket,
  fetchBoard,
  fetchComments,
  fetchCurrentEmail,
  fetchEvents,
  fetchImages,
  saveProjectSettings,
  updateProject,
  updateSubproject,
  updateTicket,
  uploadImage,
  type ProjectPatch,
  type SubprojectPatch,
} from "./api";
import { listsOf, type Lists } from "./lists";
import type { ProjectSettings } from "./settings";
import type { Board, Subproject, TicketImage, TicketPatch } from "./types";

export const boardKey = ["board"] as const;
export const eventsKey = (id: number) => ["events", id] as const;
export const imagesKey = (id: number) => ["images", id] as const;

const SIGNED_URL_STALE_MS = 30 * 60_000;

function fail(title: string) {
  toaster.create({ type: "error", title });
}

function refreshTicket(queryClient: QueryClient, id: number) {
  void queryClient.invalidateQueries({ queryKey: boardKey });
  void queryClient.invalidateQueries({ queryKey: eventsKey(id) });
}

export function useBoard() {
  return useQuery({ queryKey: boardKey, queryFn: fetchBoard });
}

export function useLists(): Lists {
  const board = useQuery({
    queryKey: boardKey,
    queryFn: fetchBoard,
    enabled: false,
  });
  return listsOf(board.data);
}

export function useUpdateTicket() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ id, patch }: { id: number; patch: TicketPatch }) =>
      updateTicket(id, patch),
    onMutate: async ({ id, patch }) => {
      await queryClient.cancelQueries({ queryKey: boardKey });
      const previous = queryClient.getQueryData<Board>(boardKey);
      if (previous) {
        queryClient.setQueryData<Board>(boardKey, {
          ...previous,
          tickets: previous.tickets.map((t) =>
            t.id === id ? { ...t, ...patch } : t,
          ),
        });
      }
      return { previous };
    },
    onError: (_error, _variables, context) => {
      if (context?.previous) {
        queryClient.setQueryData(boardKey, context.previous);
      }
      fail("Modification non enregistrée");
    },
    onSettled: (_data, _error, { id }) => refreshTicket(queryClient, id),
  });
}

export function useCreateTicket() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (input: Parameters<typeof createTicket>[0]) =>
      createTicket(input),
    onSuccess: (ticket) => {
      const board = queryClient.getQueryData<Board>(boardKey);
      if (board) {
        queryClient.setQueryData<Board>(boardKey, {
          ...board,
          tickets: [...board.tickets, ticket],
        });
      }
    },
    onError: () => fail("Ticket non créé"),
    onSettled: () => queryClient.invalidateQueries({ queryKey: boardKey }),
  });
}

export function useCreateProject() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (input: Parameters<typeof createProject>[0]) => {
      await createProject(input);
      await queryClient.refetchQueries({ queryKey: boardKey });
      const board = queryClient.getQueryData<Board>(boardKey);
      return board?.projects.some((p) => p.slug === input.slug) ?? false;
    },
    onError: () => queryClient.invalidateQueries({ queryKey: boardKey }),
  });
}

export function useUpdateProject() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ slug, patch }: { slug: string; patch: ProjectPatch }) =>
      updateProject(slug, patch),
    onError: () => fail("Projet non enregistré"),
    onSettled: () => queryClient.invalidateQueries({ queryKey: boardKey }),
  });
}

export function useDeleteTicket() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (id: number) => deleteTicket(id),
    onError: () => fail("Ticket non supprimé"),
    onSettled: () => queryClient.invalidateQueries({ queryKey: boardKey }),
  });
}

export function useTicketEvents(id: number | null) {
  return useQuery({
    queryKey: eventsKey(id ?? -1),
    queryFn: () => fetchEvents(id as number),
    enabled: id !== null,
  });
}

export function useTicketImages(id: number | null) {
  return useQuery({
    queryKey: imagesKey(id ?? -1),
    queryFn: () => fetchImages(id as number),
    enabled: id !== null,
    staleTime: SIGNED_URL_STALE_MS,
  });
}

export function useUploadImage(ticketId: number) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (file: File) => uploadImage(ticketId, file),
    onError: (error) =>
      toaster.create({
        type: "error",
        title: "Image non ajoutée",
        description: error.message,
      }),
    onSettled: () => {
      void queryClient.invalidateQueries({ queryKey: imagesKey(ticketId) });
      void queryClient.invalidateQueries({ queryKey: boardKey });
    },
  });
}

export function useDeleteImage(ticketId: number) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (image: TicketImage) => deleteImage(image),
    onError: () => fail("Image non supprimée"),
    onSettled: () => {
      void queryClient.invalidateQueries({ queryKey: imagesKey(ticketId) });
      void queryClient.invalidateQueries({ queryKey: boardKey });
    },
  });
}

export const commentsKey = (id: number) => ["comments", id] as const;

export function useTicketComments(id: number) {
  return useQuery({
    queryKey: commentsKey(id),
    queryFn: () => fetchComments(id),
  });
}

export function useCurrentEmail() {
  return useQuery({
    queryKey: ["current-email"],
    queryFn: fetchCurrentEmail,
    staleTime: Infinity,
  });
}

export function useAddComment(ticketId: number) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (body: string) => addComment(ticketId, body),
    onError: () => fail("Commentaire non enregistré"),
    onSettled: () => {
      void queryClient.invalidateQueries({ queryKey: commentsKey(ticketId) });
      void queryClient.invalidateQueries({ queryKey: boardKey });
    },
  });
}

export function useDeleteComment(ticketId: number) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (id: number) => deleteComment(id),
    onError: () => fail("Commentaire non supprimé"),
    onSettled: () => {
      void queryClient.invalidateQueries({ queryKey: commentsKey(ticketId) });
      void queryClient.invalidateQueries({ queryKey: boardKey });
    },
  });
}

export function useSaveProjectSettings() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({
      slug,
      settings,
    }: {
      slug: string;
      settings: ProjectSettings;
    }) => saveProjectSettings(slug, settings),
    onMutate: async ({ slug, settings }) => {
      await queryClient.cancelQueries({ queryKey: boardKey });
      const previous = queryClient.getQueryData<Board>(boardKey);
      if (previous) {
        queryClient.setQueryData<Board>(boardKey, {
          ...previous,
          settings: { ...previous.settings, [slug]: settings },
        });
      }
      return { previous };
    },
    onError: (_error, _variables, context) => {
      if (context?.previous) {
        queryClient.setQueryData(boardKey, context.previous);
      }
      fail("Réglage non enregistré");
    },
    onSettled: () => void queryClient.invalidateQueries({ queryKey: boardKey }),
  });
}

function useBoardWrite<T>(run: (input: T) => Promise<void>, failure: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: run,
    onError: (error) =>
      toaster.create({
        type: "error",
        title: failure,
        description: error instanceof Error ? error.message : undefined,
      }),
    onSettled: () => void queryClient.invalidateQueries({ queryKey: boardKey }),
  });
}

export function useSubprojectWrites() {
  return {
    create: useBoardWrite(
      (input: Subproject) => createSubproject(input),
      "Sous-projet non créé",
    ),
    update: useBoardWrite(
      ({
        subproject,
        patch,
      }: {
        subproject: Subproject;
        patch: SubprojectPatch;
      }) => updateSubproject(subproject, patch),
      "Sous-projet non enregistré",
    ),
    remove: useBoardWrite(
      (subproject: Subproject) => deleteSubproject(subproject),
      "Sous-projet non supprimé",
    ),
  };
}

export function useListWrites() {
  return {
    create: useBoardWrite(
      ({ table, item }: { table: ListTable; item: StatusInput | TypeInput }) =>
        createListItem(table, item),
      "Ajout non enregistré",
    ),
    update: useBoardWrite(
      ({
        table,
        id,
        patch,
      }: {
        table: ListTable;
        id: string;
        patch: Parameters<typeof updateListItem>[2];
      }) => updateListItem(table, id, patch),
      "Modification non enregistrée",
    ),
    remove: useBoardWrite(
      ({ table, id }: { table: ListTable; id: string }) =>
        deleteListItem(table, id),
      "Suppression impossible",
    ),
    relabel: useBoardWrite(
      ({
        kind,
        key,
        label,
      }: {
        kind: "priority" | "difficulty";
        key: string;
        label: string;
      }) => saveLevelLabel(kind, key, label),
      "Libellé non enregistré",
    ),
  };
}
