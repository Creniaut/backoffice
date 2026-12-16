import { Box, chakra, Text } from "@chakra-ui/react";
import { useEffect, useMemo, useRef, useState, type PointerEvent } from "react";
import {
  countLabel,
  dropOrder,
  isPending,
  kpiText,
  layoutMap,
  type GraphLink,
  type GraphNode,
  type MapBox,
  type MapLayout,
  type MapRole,
  type TicketCount,
} from "./graph";

// Fenêtre trop petite : la carte rétrécit jusqu'à 85 %, puis défile, plutôt que de rendre le texte illisible.
const MIN_SCALE = 0.85;
// En deçà, un geste reste un clic.
const DRAG_START = 5;

interface Grab {
  box: MapBox;
  base: MapLayout;
  px: number;
  py: number;
  initial: string;
  order: string[] | null;
  moved: boolean;
}

const ROLE_STYLE: Record<MapRole, object> = {
  leaf: { fontSize: "16px", fontWeight: "600", px: "4" },
  branch: {
    justifyContent: "center",
    fontSize: "18px",
    fontWeight: "700",
    px: "3",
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
  onReorder,
}: {
  nodes: GraphNode[];
  links: GraphLink[];
  counts: Map<string, TicketCount>;
  selected: string | null;
  onSelect: (id: string) => void;
  onReorder?: (ids: string[]) => void;
}) {
  const frame = useRef<HTMLDivElement>(null);
  const [scale, setScale] = useState(1);
  // Boîte tenue : elle suit le pointeur, les autres prennent déjà l'ordre qu'aurait la carte si on la lâchait.
  const [drag, setDrag] = useState<{
    id: string;
    x: number;
    y: number;
    order: string[] | null;
  } | null>(null);
  const grab = useRef<Grab | null>(null);
  const dragged = useRef(false);
  const order = drag?.order ?? null;
  const shown = useMemo(
    () =>
      order
        ? nodes.map((node) => {
            const position = order.indexOf(node.id);
            return position < 0 ? node : { ...node, position };
          })
        : nodes,
    [nodes, order],
  );
  const map = useMemo(() => layoutMap(shown, links), [shown, links]);

  const begin = (event: PointerEvent<HTMLButtonElement>, box: MapBox) => {
    dragged.current = false;
    // Au doigt, le geste fait défiler la carte : le déplacement reste à la souris et au stylet.
    if (!onReorder || box.role === "root" || event.button !== 0) return;
    if (event.pointerType === "touch") return;
    const centre = [box.x + box.w / 2, box.y + box.h / 2] as const;
    grab.current = {
      box,
      base: map,
      px: event.clientX,
      py: event.clientY,
      initial: (dropOrder(map, box.node.id, ...centre) ?? []).join(),
      order: null,
      moved: false,
    };
    event.currentTarget.setPointerCapture?.(event.pointerId);
  };
  const move = (event: PointerEvent<HTMLButtonElement>) => {
    const held = grab.current;
    if (!held) return;
    const dx = (event.clientX - held.px) / scale;
    const dy = (event.clientY - held.py) / scale;
    if (!held.moved && Math.abs(dx) + Math.abs(dy) < DRAG_START) return;
    const { box } = held;
    held.moved = true;
    held.order = dropOrder(
      held.base,
      box.node.id,
      box.x + box.w / 2 + dx,
      box.y + box.h / 2 + dy,
    );
    setDrag({
      id: box.node.id,
      x: box.x + dx,
      y: box.y + dy,
      order: held.order,
    });
  };
  const end = (commit: boolean) => {
    const held = grab.current;
    grab.current = null;
    if (!held?.moved) return;
    // Le clic qui suit le relâchement n'ouvre pas le tiroir.
    dragged.current = true;
    setDrag(null);
    if (commit && held.order && held.order.join() !== held.initial) {
      onReorder?.(held.order);
    }
  };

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
        {map.boxes.map((box) => {
          const { node, role, x, y, w, h } = box;
          const held = drag?.id === node.id ? drag : null;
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
              {...(held && {
                zIndex: "1",
                boxShadow: "lg",
                cursor: "grabbing",
              })}
              style={{
                left: held ? held.x : x,
                top: held ? held.y : y,
                width: w,
                height: h,
              }}
              onPointerDown={(event) => begin(event, box)}
              onPointerMove={move}
              onPointerUp={() => end(true)}
              onPointerCancel={() => end(false)}
              onClick={() => {
                if (dragged.current) dragged.current = false;
                else onSelect(node.id);
              }}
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
