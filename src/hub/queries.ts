import { useQuery } from "@tanstack/react-query";
import { fetchHubCounts, fetchHubMap } from "./api";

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
