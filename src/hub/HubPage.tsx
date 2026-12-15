import {
  Box,
  Button,
  Center,
  Flex,
  List,
  Spinner,
  Stack,
  Text,
} from "@chakra-ui/react";
import { lazy, Suspense, useCallback, useMemo, useState } from "react";
import {
  branchTones,
  buildGraph,
  countLabel,
  countTickets,
  isPending,
  subjectTickets,
  treeOrder,
  type GraphNode,
  type TicketCount,
} from "./graph";
import { HubDrawer } from "./HubDrawer";
import { useHubCounts, useHubMap } from "./queries";

const HubGraph = lazy(() => import("./HubGraph"));

function toneOf(node: GraphNode, tones: Map<string, string>): string {
  return node.depth === 0 ? "gold" : (tones.get(node.branch) ?? "muted");
}

function SubjectButton({
  node,
  tone,
  count,
  onSelect,
}: {
  node: GraphNode;
  tone: string;
  count: TicketCount | undefined;
  onSelect: (id: string) => void;
}) {
  return (
    <Button
      variant="plain"
      size="sm"
      h="auto"
      minH="8"
      px="2"
      py="1"
      justifyContent="flex-start"
      textAlign="start"
      fontWeight={node.depth < 2 ? "600" : "400"}
      color={isPending(node) ? "hub.muted" : "hub.text"}
      _hover={{ bg: "hub.edge" }}
      onClick={() => onSelect(node.id)}
    >
      <Box flex="none" w="8px" h="8px" borderRadius="full" bg={`hub.${tone}`} />
      {node.label}
      {node.kind === "tasks" && node.projectSlug && (
        <Text as="span" color="hub.muted" fontWeight="400">
          {countLabel(count)}
        </Text>
      )}
    </Button>
  );
}

export function HubPage() {
  const map = useHubMap();
  const counts = useHubCounts();
  const [selected, setSelected] = useState<string | null>(null);
  const close = useCallback(() => setSelected(null), []);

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
  const tones = useMemo(
    () => (graph ? branchTones(graph.nodes) : new Map<string, string>()),
    [graph],
  );

  if (map.isPending) {
    return (
      <Center flex="1" bg="hub.night">
        <Spinner color="hub.muted" />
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

  const open = graph.nodes.find((node) => node.id === selected) ?? null;

  return (
    <Flex
      direction={{ base: "column", lg: "row" }}
      flex="1"
      minH="0"
      bg="hub.night"
      color="hub.text"
    >
      <Suspense
        fallback={
          <Center flex="1" minH="420px">
            <Spinner color="hub.muted" />
          </Center>
        }
      >
        <HubGraph
          nodes={graph.nodes}
          links={graph.links}
          counts={ticketCounts}
          colors={tones}
          selected={selected}
          onSelect={setSelected}
        />
      </Suspense>
      <Box
        as="aside"
        aria-label={open ? open.label : "Sujets"}
        flex="none"
        w={{ base: "auto", lg: "340px" }}
        maxH={{ base: "45%", lg: "none" }}
        overflowY="auto"
        px="5"
        py="5"
        fontSize="sm"
        bg="hub.panel"
        borderTopWidth={{ base: "1px", lg: "0" }}
        borderLeftWidth={{ base: "0", lg: "1px" }}
        borderColor="hub.edge"
      >
        {open ? (
          <HubDrawer
            node={open}
            nodes={graph.nodes}
            tone={toneOf(open, tones)}
            tickets={subjectTickets(
              open,
              counts.data?.tickets ?? [],
              counts.data?.closedStatuses ?? [],
            )}
            statusLabels={counts.data?.statusLabels ?? {}}
            onSelect={setSelected}
            onClose={close}
          />
        ) : (
          <Box as="nav" aria-label="Sujets">
            <Text fontWeight="600" mb="3">
              Sujets
            </Text>
            {counts.isError && (
              <Text color="hub.muted" mb="2">
                Les compteurs de tickets n'ont pas pu être chargés.
              </Text>
            )}
            <List.Root variant="plain" gap="0.5">
              {treeOrder(graph.nodes).map((node) => (
                <List.Item
                  key={node.id}
                  ps={`${node.depth * 14}px`}
                  mt={node.depth === 1 ? "2" : "0"}
                >
                  <SubjectButton
                    node={node}
                    tone={toneOf(node, tones)}
                    count={
                      node.projectSlug
                        ? ticketCounts.get(node.projectSlug)
                        : undefined
                    }
                    onSelect={setSelected}
                  />
                </List.Item>
              ))}
            </List.Root>
          </Box>
        )}
      </Box>
    </Flex>
  );
}
