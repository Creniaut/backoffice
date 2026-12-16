import { Box, chakra, Text } from "@chakra-ui/react";
import { useEffect, useMemo, useRef, useState } from "react";
import {
  countLabel,
  isPending,
  kpiText,
  layoutMap,
  type GraphLink,
  type GraphNode,
  type MapRole,
  type TicketCount,
} from "./graph";

// Fenêtre trop petite : la carte rétrécit jusqu'à 85 %, puis défile, plutôt que de rendre le texte illisible.
const MIN_SCALE = 0.85;

const ROLE_STYLE: Record<MapRole, object> = {
  leaf: { fontSize: "16px", fontWeight: "600", px: "4" },
  branch: {
    justifyContent: "center",
    fontSize: "18px",
    fontWeight: "700",
    px: "3",
    borderWidth: "2.5px",
    borderColor: "app.ink",
  },
  root: {
    justifyContent: "center",
    fontSize: "18px",
    fontWeight: "700",
    px: "3",
    bg: "app.ink",
    borderColor: "app.ink",
    color: "app.card",
  },
};

export function HubMap({
  nodes,
  links,
  counts,
  selected,
  onSelect,
}: {
  nodes: GraphNode[];
  links: GraphLink[];
  counts: Map<string, TicketCount>;
  selected: string | null;
  onSelect: (id: string) => void;
}) {
  const frame = useRef<HTMLDivElement>(null);
  const [scale, setScale] = useState(1);
  const map = useMemo(() => layoutMap(nodes, links), [nodes, links]);

  useEffect(() => {
    const el = frame.current;
    if (!el || map.width === 0) return;
    const observer = new ResizeObserver(() => {
      if (el.clientWidth === 0) return;
      setScale(
        Math.max(
          MIN_SCALE,
          Math.min(1, el.clientWidth / map.width, el.clientHeight / map.height),
        ),
      );
    });
    observer.observe(el);
    return () => observer.disconnect();
  }, [map.width, map.height]);

  return (
    <Box
      ref={frame}
      flex="1"
      minH={{ base: "420px", lg: "0" }}
      minW="0"
      display="flex"
      overflow="auto"
      bg="app.bg"
    >
      <Box
        role="group"
        aria-label="Carte des sujets"
        position="relative"
        flex="none"
        m="auto"
        style={{ width: map.width, height: map.height, zoom: scale }}
      >
        <chakra.svg
          aria-hidden="true"
          position="absolute"
          inset="0"
          w="full"
          h="full"
          overflow="visible"
          pointerEvents="none"
          color="app.muted"
        >
          {map.paths.map((path) => (
            <path
              key={path.key}
              d={path.d}
              fill="none"
              stroke="currentColor"
              strokeWidth={path.kind === "trunk" ? 2.25 : 1.5}
              strokeDasharray={path.kind === "cross" ? "7 6" : undefined}
            />
          ))}
        </chakra.svg>
        {map.boxes.map(({ node, role, x, y, w, h }) => {
          const on = node.id === selected;
          const count =
            node.kind === "tasks" && node.projectSlug
              ? counts.get(node.projectSlug)
              : undefined;
          const kpi = kpiText(node);
          return (
            <chakra.button
              key={node.id}
              type="button"
              aria-pressed={on}
              aria-label={[node.label, count && countLabel(count), kpi]
                .filter(Boolean)
                .join(", ")}
              position="absolute"
              display="flex"
              alignItems="center"
              gap="2"
              borderWidth="1.5px"
              borderColor="app.line"
              borderRadius="10px"
              bg="app.card"
              color="app.ink"
              whiteSpace="nowrap"
              textAlign="start"
              cursor="pointer"
              _hover={{ borderColor: "app.muted" }}
              _focusVisible={{
                outline: "2px solid",
                outlineColor: "app.accent",
                outlineOffset: "2px",
              }}
              {...ROLE_STYLE[role]}
              {...(isPending(node) && {
                borderStyle: "dashed",
                color: "app.muted",
              })}
              {...(on && {
                bg: "app.accent",
                borderColor: "app.accent",
                color: "app.accentFg",
                _hover: { borderColor: "app.accent" },
              })}
              style={{ left: x, top: y, width: w, height: h }}
              onClick={() => onSelect(node.id)}
            >
              <chakra.span
                display="flex"
                flexDirection="column"
                minW="0"
                lineHeight="1.2"
              >
                <Text as="span" overflow="hidden" textOverflow="ellipsis">
                  {node.label}
                </Text>
                {kpi && (
                  <Text
                    as="span"
                    fontSize="12px"
                    fontWeight="600"
                    color={on ? "inherit" : "app.accent"}
                  >
                    {kpi}
                  </Text>
                )}
              </chakra.span>
              {count && (
                <Text
                  as="span"
                  ml="auto"
                  fontWeight="700"
                  color={on ? "inherit" : "app.accent"}
                >
                  {count.open}
                </Text>
              )}
            </chakra.button>
          );
        })}
      </Box>
    </Box>
  );
}
