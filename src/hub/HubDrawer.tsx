import {
  Box,
  Button,
  Flex,
  Heading,
  IconButton,
  Link,
  Stack,
  Text,
} from "@chakra-ui/react";
import { useEffect, useRef } from "react";
import { LuExternalLink, LuX } from "react-icons/lu";
import { Link as RouterLink } from "react-router";
import {
  drawerAction,
  lineageLabels,
  type GraphNode,
  type SubjectTickets,
} from "./graph";

const MAX_TICKETS = 6;

function Figure({ value, label }: { value: number | string; label: string }) {
  return (
    <Box flex="1" px="3" py="2.5" borderRadius="md" bg="app.lane">
      <Text
        fontFamily="heading"
        fontSize="2xl"
        fontWeight="700"
        lineHeight="1.1"
      >
        {value}
      </Text>
      <Text fontSize="xs" color="app.muted">
        {label}
      </Text>
    </Box>
  );
}

export function HubDrawer({
  node,
  nodes,
  tickets,
  statusLabels,
  onSelect,
  onClose,
}: {
  node: GraphNode;
  nodes: GraphNode[];
  tickets: SubjectTickets;
  statusLabels: Record<string, string>;
  onSelect: (id: string) => void;
  onClose: () => void;
}) {
  const panel = useRef<HTMLDivElement>(null);
  const action = drawerAction(nodes, node);
  const path = lineageLabels(nodes, node);
  const children = nodes.filter((n) => n.parentId === node.id);
  const isTasks = node.kind === "tasks";
  const isGroup = node.kind === "group";
  const shown = tickets.open.slice(0, MAX_TICKETS);
  const hidden = tickets.open.length - shown.length;

  useEffect(() => {
    panel.current?.focus({ preventScroll: true });
  }, [node.id]);

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") onClose();
    };
    document.addEventListener("keydown", onKeyDown);
    return () => document.removeEventListener("keydown", onKeyDown);
  }, [onClose]);

  return (
    <Stack ref={panel} tabIndex={-1} gap="5" outline="none">
      <Flex align="flex-start" gap="3">
        <Box flex="1" minW="0">
          {path.length > 0 && (
            <Text fontSize="xs" color="app.muted">
              {path.join(" › ")}
            </Text>
          )}
          <Heading as="h2" fontSize="xl" lineHeight="1.25">
            {node.label}
          </Heading>
        </Box>
        <IconButton
          aria-label="Fermer"
          size="sm"
          variant="ghost"
          color="app.muted"
          _hover={{ bg: "app.lane", color: "app.ink" }}
          onClick={onClose}
        >
          <LuX aria-hidden="true" />
        </IconButton>
      </Flex>

      {node.description && <Text color="app.muted">{node.description}</Text>}

      {node.kpi && (
        <Flex gap="2">
          <Figure value={node.kpi} label={node.kpiLabel ?? ""} />
        </Flex>
      )}

      {(isTasks || tickets.open.length + tickets.ideas.length > 0) && (
        <Flex gap="2">
          <Figure
            value={tickets.open.length}
            label={
              tickets.open.length > 1 ? "tickets ouverts" : "ticket ouvert"
            }
          />
          <Figure
            value={tickets.ideas.length}
            label={tickets.ideas.length > 1 ? "idées" : "idée"}
          />
        </Flex>
      )}

      {(!isGroup || shown.length > 0) && (
        <Box>
          <Text fontSize="xs" fontWeight="600" mb="2">
            {isTasks || isGroup
              ? "En haut de la pile"
              : "Tickets rattachés à ce sujet"}
          </Text>
          {shown.length === 0 ? (
            <Text fontSize="sm" color="app.muted">
              {isTasks ? "Aucun ticket ouvert." : "Aucun ticket rattaché."}
            </Text>
          ) : (
            <Stack as="ul" gap="1.5" listStyleType="none" m="0" p="0">
              {shown.map((ticket) => (
                <Box as="li" key={ticket.id}>
                  <Link
                    asChild
                    display="block"
                    px="3"
                    py="2"
                    borderRadius="md"
                    borderWidth="1px"
                    borderColor="app.line"
                    color="app.ink"
                    _hover={{
                      borderColor: "app.accent",
                      textDecoration: "none",
                    }}
                  >
                    <RouterLink
                      to={`/todo/${ticket.projectSlug}?ticket=${ticket.id}`}
                    >
                      <Text as="span" display="block" fontSize="sm">
                        {ticket.title}
                      </Text>
                      <Text
                        as="span"
                        display="block"
                        fontSize="xs"
                        color="app.muted"
                      >
                        {statusLabels[ticket.status] ?? ticket.status}
                      </Text>
                    </RouterLink>
                  </Link>
                </Box>
              ))}
            </Stack>
          )}
          {hidden > 0 && (
            <Text mt="2" fontSize="xs" color="app.muted">
              {`et ${hidden} autre${hidden > 1 ? "s" : ""}`}
            </Text>
          )}
        </Box>
      )}

      {children.length > 0 && (
        <Box>
          <Text fontSize="xs" fontWeight="600" mb="2">
            Contient
          </Text>
          <Flex wrap="wrap" gap="1.5">
            {children.map((child) => (
              <Button
                key={child.id}
                size="xs"
                variant="outline"
                color="app.ink"
                borderColor="app.line"
                _hover={{ bg: "app.lane" }}
                onClick={() => onSelect(child.id)}
              >
                {child.label}
              </Button>
            ))}
          </Flex>
        </Box>
      )}

      {action?.type === "board" && (
        <Button
          asChild
          bg="app.accent"
          color="app.accentFg"
          fontWeight="600"
          _hover={{ filter: "brightness(1.1)" }}
        >
          <RouterLink to={action.to}>Ouvrir le tableau</RouterLink>
        </Button>
      )}
      {action?.type === "external" && (
        <Button
          asChild
          bg="app.accent"
          color="app.accentFg"
          fontWeight="600"
          _hover={{ filter: "brightness(1.1)" }}
        >
          <a href={action.url} target="_blank" rel="noopener">
            {`Ouvrir ${node.label}`}
            <LuExternalLink aria-hidden="true" />
          </a>
        </Button>
      )}
      {!action && (
        <Text fontSize="sm" color="app.muted">
          Pas encore de lien pour ce sujet.
        </Text>
      )}
    </Stack>
  );
}
