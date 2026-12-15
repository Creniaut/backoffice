import {
  Box,
  Button,
  Center,
  Flex,
  Link,
  List,
  Spinner,
  Stack,
  Text,
} from "@chakra-ui/react";
import { lazy, Suspense, useMemo } from "react";
import { Link as RouterLink } from "react-router";
import {
  branchColors,
  buildGraph,
  clickAction,
  countLabel,
  countTickets,
  treeOrder,
  type GraphNode,
  type TicketCount,
} from "./graph";
import { useHubCounts, useHubMap } from "./queries";

const HubGraph = lazy(() => import("./HubGraph"));

function SubjectLink({
  node,
  count,
}: {
  node: GraphNode;
  count: TicketCount | undefined;
}) {
  const action = clickAction(node);
  if (action?.type === "board") {
    return (
      <Link asChild color="app.ink">
        <RouterLink to={action.to}>
          {node.label}
          <Text as="span" color="app.muted" ms="1.5">
            {countLabel(count)}
          </Text>
        </RouterLink>
      </Link>
    );
  }
  if (action?.type === "external") {
    return (
      <Link href={action.url} target="_blank" rel="noopener" color="app.ink">
        {node.label}
      </Link>
    );
  }
  return (
    <Text as="span" color="app.muted">
      {node.label}
      {node.kind === "group" ? "" : " (à brancher)"}
    </Text>
  );
}

export function HubPage() {
  const map = useHubMap();
  const counts = useHubCounts();

  const graph = useMemo(
    () => (map.data ? buildGraph(map.data.nodes, map.data.links) : null),
    [map.data],
  );
  const ticketCounts = useMemo(
    () =>
      counts.data
        ? countTickets(counts.data.tickets, counts.data.closedStatuses)
        : new Map<string, TicketCount>(),
    [counts.data],
  );
  const colors = useMemo(
    () =>
      graph && map.data
        ? branchColors(graph.nodes, map.data.projectColors)
        : new Map<string, string>(),
    [graph, map.data],
  );

  if (map.isPending) {
    return (
      <Center flex="1">
        <Spinner color="app.muted" />
      </Center>
    );
  }

  if (map.isError || !graph) {
    return (
      <Center flex="1" px="5">
        <Stack align="center" gap="3" maxW="lg" textAlign="center">
          <Text>La carte n'a pas pu être chargée.</Text>
          <Text color="app.muted">{map.error?.message}</Text>
          <Button variant="outline" onClick={() => void map.refetch()}>
            Réessayer
          </Button>
        </Stack>
      </Center>
    );
  }

  return (
    <Flex direction={{ base: "column", lg: "row" }} flex="1" minH="0">
      <Suspense
        fallback={
          <Center flex="1" minH="420px">
            <Spinner color="app.muted" />
          </Center>
        }
      >
        <HubGraph
          nodes={graph.nodes}
          links={graph.links}
          counts={ticketCounts}
          colors={colors}
        />
      </Suspense>
      <Box
        as="nav"
        aria-label="Sujets"
        flex="none"
        w={{ base: "auto", lg: "280px" }}
        maxH={{ base: "40%", lg: "none" }}
        overflowY="auto"
        px="5"
        py="4"
        fontSize="sm"
        borderTopWidth={{ base: "1px", lg: "0" }}
        borderLeftWidth={{ base: "0", lg: "1px" }}
        borderColor="app.line"
      >
        <Text fontWeight="600" mb="3">
          Sujets
        </Text>
        {counts.isError && (
          <Text color="app.muted" mb="2">
            Les compteurs de tickets n'ont pas pu être chargés.
          </Text>
        )}
        <List.Root variant="plain" gap="1">
          {treeOrder(graph.nodes).map((node) => (
            <List.Item
              key={node.id}
              ps={`${node.depth * 14}px`}
              fontWeight={node.depth < 2 ? "600" : "400"}
              mt={node.depth === 1 ? "2" : "0"}
            >
              <SubjectLink
                node={node}
                count={
                  node.projectSlug
                    ? ticketCounts.get(node.projectSlug)
                    : undefined
                }
              />
            </List.Item>
          ))}
        </List.Root>
      </Box>
    </Flex>
  );
}
