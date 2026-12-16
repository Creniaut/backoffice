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
import { useCallback, useMemo, useState } from "react";
import {
  buildGraph,
  countLabel,
  countTickets,
  isPending,
  projectOf,
  subjectTickets,
  treeOrder,
  type GraphNode,
  type TicketCount,
} from "./graph";
import { HubDrawer } from "./HubDrawer";
import { HubMap } from "./HubMap";
import { useHubCounts, useHubMap, useReorderNodes } from "./queries";

function SubjectButton({
  node,
  count,
  onSelect,
}: {
  node: GraphNode;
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
      color={isPending(node) ? "app.muted" : "app.ink"}
      _hover={{ bg: "app.lane" }}
      onClick={() => onSelect(node.id)}
    >
      {node.label}
      {node.kind === "tasks" && node.projectSlug && (
        <Text as="span" color="app.muted" fontWeight="400">
          {countLabel(count)}
        </Text>
      )}
    </Button>
  );
}

export function HubPage() {
  const map = useHubMap();
  const counts = useHubCounts();
  const reorder = useReorderNodes();
  const [selected, setSelected] = useState<string | null>(null);
  const close = useCallback(() => setSelected(null), []);
  // Un second clic sur la boîte ouverte referme son tiroir.
  const toggle = useCallback(
    (id: string) => setSelected((current) => (current === id ? null : id)),
    [],
  );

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

  const open = graph.nodes.find((node) => node.id === selected) ?? null;

  return (
    <Flex direction={{ base: "column", lg: "row" }} flex="1" minH="0">
      <HubMap
        nodes={graph.nodes}
        links={graph.links}
        counts={ticketCounts}
        selected={selected}
        onSelect={toggle}
        onReorder={reorder}
      />
      <Box
        as="aside"
        aria-label={open ? open.label : "Sujets"}
        flex="none"
        w={{ base: "auto", lg: "400px" }}
        maxH={{ base: "45%", lg: "none" }}
        overflowY="auto"
        px="5"
        py="5"
        fontSize="sm"
        bg="app.card"
        borderTopWidth={{ base: "1px", lg: "0" }}
        borderLeftWidth={{ base: "0", lg: "1px" }}
        borderColor="app.line"
      >
        {open ? (
          <HubDrawer
            node={open}
            nodes={graph.nodes}
            tickets={subjectTickets(
              open,
              projectOf(graph.nodes, open),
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
              <Text color="app.muted" mb="2">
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
