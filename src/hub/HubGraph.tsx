import { Box } from "@chakra-ui/react";
import { useEffect, useMemo, useRef, useState } from "react";
import ForceGraph2D, {
  type ForceGraphMethods,
  type LinkObject,
  type NodeObject,
} from "react-force-graph-2d";
import { useNavigate } from "react-router";
import { toaster } from "../components/toaster";
import {
  clickAction,
  countLabel,
  isPending,
  neighbours,
  type GraphLink,
  type GraphNode,
  type TicketCount,
} from "./graph";
import { useSaveNodePosition } from "./queries";

type Node = NodeObject<GraphNode>;
type Link = LinkObject<GraphNode, Pick<GraphLink, "cross" | "trunk">>;

const RADIUS = [24, 17];
const LEAF_RADIUS = 9;
const TASKS_RADIUS = 16;
const FONT = '"Instrument Sans", system-ui, sans-serif';

function flatten(strength: number) {
  let all: Node[] = [];
  const force = (alpha: number) => {
    for (const node of all) {
      node.vy = (node.vy ?? 0) - (node.y ?? 0) * strength * alpha;
    }
  };
  force.initialize = (nodes: Node[]) => {
    all = nodes;
  };
  return force;
}

function radius(node: Node): number {
  if (node.kind === "tasks") return TASKS_RADIUS;
  return RADIUS[node.depth] ?? LEAF_RADIUS;
}

function endId(end: Link["source"]): string {
  return typeof end === "object" ? String(end.id) : String(end);
}

function token(css: CSSStyleDeclaration | null, name: string): string {
  return css?.getPropertyValue(`--chakra-colors-hub-${name}`).trim() || "gray";
}

export default function HubGraph({
  nodes,
  links,
  counts,
  colors,
}: {
  nodes: GraphNode[];
  links: GraphLink[];
  counts: Map<string, TicketCount>;
  colors: Map<string, string>;
}) {
  const navigate = useNavigate();
  const save = useSaveNodePosition();
  const box = useRef<HTMLDivElement>(null);
  const graphRef = useRef<ForceGraphMethods<Node, Link>>(undefined);
  const fitted = useRef(false);
  const [size, setSize] = useState({ width: 0, height: 0 });
  const [css, setCss] = useState<CSSStyleDeclaration | null>(null);
  const [hover, setHover] = useState<string | null>(null);

  const data = useMemo(
    () => ({
      nodes: nodes.map((n) => ({ ...n })),
      links: links.map((l) => ({ ...l })),
    }),
    [nodes, links],
  );
  const around = useMemo(
    () => (hover ? neighbours(links, hover) : null),
    [links, hover],
  );

  useEffect(() => {
    const el = box.current;
    if (!el) return;
    const observer = new ResizeObserver(([entry]) => {
      setSize({
        width: entry.contentRect.width,
        height: entry.contentRect.height,
      });
      setCss(getComputedStyle(el));
    });
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    const graph = graphRef.current;
    if (!graph) return;
    graph.d3Force("charge")?.strength?.(-900);
    graph
      .d3Force("link")
      ?.distance?.((l: Link) => (l.trunk ? 210 : 125))
      .strength?.((l: Link) => (l.cross ? 0 : 0.8));
    graph.d3Force("flatten", flatten(0.09));
    graph.d3ReheatSimulation();
  }, [size.width]);

  const calm = useMemo(
    () =>
      window.matchMedia?.("(prefers-reduced-motion: reduce)").matches ?? false,
    [],
  );
  const dim = (id: string) => (around && !around.has(id) ? 0.18 : 1);

  return (
    <Box
      ref={box}
      flex="1"
      minH="420px"
      minW="0"
      bg="hub.night"
      position="relative"
      overflow="hidden"
    >
      {size.width > 0 && (
        <ForceGraph2D<GraphNode, Pick<GraphLink, "cross" | "trunk">>
          ref={graphRef}
          graphData={data}
          width={size.width}
          height={size.height}
          autoPauseRedraw={false}
          warmupTicks={80}
          cooldownTicks={140}
          nodeLabel={() => ""}
          nodeCanvasObject={(node, ctx) => {
            const x = node.x ?? 0;
            const y = node.y ?? 0;
            const r = radius(node);
            const fill =
              node.depth === 0
                ? token(css, "gold")
                : token(css, colors.get(node.branch) ?? "muted");
            ctx.globalAlpha = dim(node.id);
            ctx.beginPath();
            ctx.arc(x, y, r, 0, 2 * Math.PI);
            if (isPending(node)) {
              ctx.fillStyle = token(css, "night");
              ctx.fill();
              ctx.lineWidth = 1.5;
              ctx.strokeStyle = fill;
              ctx.setLineDash([3, 3]);
              ctx.stroke();
              ctx.setLineDash([]);
            } else {
              ctx.fillStyle = fill;
              ctx.fill();
            }
            const count =
              node.kind === "tasks" && node.projectSlug
                ? counts.get(node.projectSlug)
                : undefined;
            ctx.textAlign = "center";
            if (count) {
              ctx.textBaseline = "middle";
              ctx.font = `700 13px ${FONT}`;
              ctx.fillStyle = token(css, "night");
              ctx.fillText(String(count.open), x, y + 1);
            }
            const top = y + r + 7;
            const big = node.depth < 2;
            const write = (value: string, at: number, color: string) => {
              ctx.lineWidth = 4;
              ctx.lineJoin = "round";
              ctx.strokeStyle = token(css, "night");
              ctx.strokeText(value, x, at);
              ctx.fillStyle = color;
              ctx.fillText(value, x, at);
            };
            ctx.textBaseline = "top";
            ctx.font = `600 ${big ? 17 : 13}px ${FONT}`;
            write(node.label, top, token(css, "text"));
            if (count) {
              ctx.font = `400 12px ${FONT}`;
              write(countLabel(count), top + 17, token(css, "muted"));
            }
            ctx.globalAlpha = 1;
          }}
          nodePointerAreaPaint={(node, color, ctx) => {
            ctx.fillStyle = color;
            ctx.beginPath();
            ctx.arc(node.x ?? 0, node.y ?? 0, radius(node) + 8, 0, 2 * Math.PI);
            ctx.fill();
          }}
          linkColor={(l) =>
            around &&
            !(around.has(endId(l.source)) && around.has(endId(l.target)))
              ? "transparent"
              : l.cross
                ? token(css, "gold")
                : token(css, "line")
          }
          linkWidth={(l) => (l.cross ? 1.5 : l.trunk ? 2.5 : 1.5)}
          linkCurvature={(l) => (l.cross ? 0.3 : 0.1)}
          linkLineDash={(l) => (l.cross ? [3, 6] : null)}
          linkDirectionalParticles={(l) => (l.cross && !calm ? 2 : 0)}
          linkDirectionalParticleSpeed={0.006}
          linkDirectionalParticleWidth={4}
          linkDirectionalParticleColor={() => token(css, "gold")}
          onNodeHover={(node) => {
            setHover(node ? node.id : null);
            if (box.current) {
              box.current.style.cursor =
                node && clickAction(node) ? "pointer" : "";
            }
          }}
          onNodeClick={(node) => {
            const action = clickAction(node);
            if (action?.type === "board") void navigate(action.to);
            if (action?.type === "external") {
              window.open(action.url, "_blank", "noopener");
            }
          }}
          onNodeDragEnd={(node) => {
            if (node.x === undefined || node.y === undefined) return;
            node.fx = node.x;
            node.fy = node.y;
            save.mutate(
              { id: node.id, x: node.x, y: node.y },
              {
                onError: (error) =>
                  toaster.create({
                    type: "error",
                    title: "Position non enregistrée",
                    description: error.message,
                  }),
              },
            );
          }}
          onEngineStop={() => {
            if (fitted.current) return;
            fitted.current = true;
            graphRef.current?.zoomToFit(400, 90);
          }}
        />
      )}
    </Box>
  );
}
