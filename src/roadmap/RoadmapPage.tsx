import { Button, Center, Spinner, Stack, Text } from "@chakra-ui/react";
import { useQuery } from "@tanstack/react-query";
import { fetchRoadmapMetrics } from "./api";
import { RoadmapView } from "./RoadmapView";

export function RoadmapPage() {
  const metrics = useQuery({
    queryKey: ["roadmap", "metrics"],
    queryFn: fetchRoadmapMetrics,
  });

  if (metrics.isPending) {
    return (
      <Center flex="1">
        <Spinner color="app.muted" />
      </Center>
    );
  }

  if (metrics.isError) {
    return (
      <Center flex="1" px="5">
        <Stack align="center" gap="3" maxW="lg" textAlign="center">
          <Text>La roadmap n'a pas pu être chargée.</Text>
          <Text color="app.muted">{metrics.error.message}</Text>
          <Button variant="outline" onClick={() => void metrics.refetch()}>
            Réessayer
          </Button>
        </Stack>
      </Center>
    );
  }

  return (
    <RoadmapView
      rows={metrics.data}
      today={new Date().toISOString().slice(0, 10)}
    />
  );
}
