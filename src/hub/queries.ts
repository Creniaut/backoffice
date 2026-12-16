import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useCallback } from "react";
import { toaster } from "../components/toaster";
import { fetchHubCounts, fetchHubMap, saveNodeOrder, type HubMap } from "./api";

export const hubMapKey = ["hub", "map"] as const;
export const hubCountsKey = ["hub", "counts"] as const;

const COUNTS_REFRESH_MS = 30_000;

export function useHubMap() {
  return useQuery({
    queryKey: hubMapKey,
    queryFn: fetchHubMap,
    refetchOnWindowFocus: false,
  });
}

export function useHubCounts() {
  return useQuery({
    queryKey: hubCountsKey,
    queryFn: fetchHubCounts,
    refetchInterval: COUNTS_REFRESH_MS,
  });
}

// Range les sujets dans l'ordre donné : la carte suit tout de suite, la base ensuite ; en cas d'échec, la carte est relue.
export function useReorderNodes() {
  const queryClient = useQueryClient();
  const { mutate } = useMutation({ mutationFn: saveNodeOrder });
  return useCallback(
    (ids: string[]) => {
      queryClient.setQueryData<HubMap>(
        hubMapKey,
        (old) =>
          old && {
            ...old,
            nodes: old.nodes.map((node) => {
              const position = ids.indexOf(node.id);
              return position < 0 ? node : { ...node, position };
            }),
          },
      );
      mutate(ids, {
        onError: (error) => {
          toaster.create({
            type: "error",
            title: "Ordre non enregistré",
            description: error.message,
          });
          void queryClient.invalidateQueries({ queryKey: hubMapKey });
        },
      });
    },
    [queryClient, mutate],
  );
}
