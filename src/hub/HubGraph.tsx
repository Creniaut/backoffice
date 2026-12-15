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

const RADIUS = [14, 10];
const LEAF_RADIUS = 5;
const TASKS_RADIUS = 7;

function radius(node: Node): number {
  if (node.kind === "tasks") return TASKS_RADIUS;
  return RADIUS[node.depth] ?? LEAF_RADIUS;
}

function endId(end: Link["source"]): string {
  return typeof end === "object" ? String(end.id) : String(end);
}

function token(css: CSSStyleDeclaration | null, name: string): string {
  return css?.getPropertyValue(`--chakra-colors-app-${name}`).trim() || "gray";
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
    graph.d3Force("charge")?.strength?.(-300);
    graph
      .d3Force("link")
      ?.distance?.((l: Link) => (l.trunk ? 120 : 70))
      .strength?.((l: Link) => (l.cross ? 0 : 0.8));
    graph.d3ReheatSimulation();
  }, [size.width]);

  const dim = (id: string) => (around && !around.has(id) ? 0.18 : 1);

  return (
    <Box ref={box} flex="1" minH="420px" position="relative" overflow="hidden">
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
                ? token(css, "accent")
                : (colors.get(node.branch) ?? token(css, "muted"));
            ctx.globalAlpha = dim(node.id);
            ctx.beginPath();
            ctx.arc(x, y, r, 0, 2 * Math.PI);
            if (isPending(node)) {
              ctx.fillStyle = token(css, "bg");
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
            const top = y + r + 5;
            const big = node.depth < 2;
            ctx.textAlign = "center";
            ctx.textBaseline = "top";
            ctx.font = `600 ${big ? 14 : 11}px "Instrument Sans", system-ui, sans-serif`;
            ctx.fillStyle = token(css, "ink");
            ctx.fillText(node.label, x, top);
            if (node.kind === "tasks" && node.projectSlug) {
              ctx.font = `400 10px "Instrument Sans", system-ui, sans-serif`;
              ctx.fillStyle = token(css, "muted");
              ctx.fillText(
                countLabel(counts.get(node.projectSlug)),
                x,
                top + (big ? 17 : 14),
              );
            }
            ctx.globalAlpha = 1;
          }}
          nodePointerAreaPaint={(node, color, ctx) => {
            ctx.fillStyle = color;
            ctx.beginPath();
            ctx.arc(node.x ?? 0, node.y ?? 0, radius(node) + 6, 0, 2 * Math.PI);
            ctx.fill();
          }}
          linkColor={(l) =>
            around &&
            !(around.has(endId(l.source)) && around.has(endId(l.target)))
              ? "transparent"
              : l.cross
                ? token(css, "claude")
                : token(css, "line")
          }
          linkWidth={(l) => (l.trunk ? 2 : 1.2)}
          linkCurvature={(l) => (l.cross ? 0.3 : 0.1)}
          linkLineDash={(l) => (l.cross ? [2, 5] : null)}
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
            graphRef.current?.zoomToFit(400, 60);
          }}
        />
      )}
    </Box>
  );
}
