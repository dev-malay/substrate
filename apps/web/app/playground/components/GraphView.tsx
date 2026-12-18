"use client";

import { useId, useMemo } from "react";
import type { Entity, KnowledgeGraphData, PathEdge, Relationship } from "../types";

type Positioned = {
  name: string;
  type: string;
  x: number;
  y: number;
};

type EdgeLayout = {
  key: string;
  from: string;
  to: string;
  type: string;
  x1: number;
  y1: number;
  x2: number;
  y2: number;
  labelX: number;
  labelY: number;
};

function entityColorVar(type: string): string {
  const value = type.toLowerCase();
  if (value.includes("person")) return "--pg-blue";
  if (value.includes("org")) return "--pg-amber";
  if (value.includes("place") || value.includes("location")) return "--pg-green";
  if (value.includes("event")) return "--pg-red";
  if (value.includes("thing") || value.includes("product")) return "--pg-violet";
  return "--pg-text-muted";
}

function shortLabel(value: string, max = 17): string {
  return value.length > max ? value.slice(0, max - 1).trimEnd() + "." : value;
}

function estimateTextWidth(text: string, fontSize: number): number {
  let units = 0;
  for (const ch of text) {
    if (ch === " ") units += 0.28;
    else if (ch === "_") units += 0.55;
    else if (ch === "." || ch === "," || ch === "-" || ch === ":" || ch === "'") units += 0.34;
    else if (ch >= "A" && ch <= "Z") units += 0.68;
    else if (ch >= "0" && ch <= "9") units += 0.62;
    else units += 0.52;
  }
  return units * fontSize * 1.05;
}

function clampLabelX(rawX: number, text: string, width: number, fontSize: number): number {
  const half = estimateTextWidth(text, fontSize) / 2 + 4;
  return Math.min(width - 8 - half, Math.max(8 + half, rawX));
}

type LabelBox = { x1: number; y1: number; x2: number; y2: number };

function overlapArea(a: LabelBox, b: LabelBox): number {
  const w = Math.min(a.x2, b.x2) - Math.max(a.x1, b.x1);
  const h = Math.min(a.y2, b.y2) - Math.max(a.y1, b.y1);
  return w > 0 && h > 0 ? w * h : 0;
}

function edgeKey(edge: { from: string; to: string; relationship_type?: string; type?: string }): string {
  return `${edge.from}\u0000${edge.to}\u0000${edge.relationship_type ?? edge.type ?? ""}`;
}

function layoutGraph(
  nodes: Array<{ name: string; type: string }>,
  edges: Array<{ from: string; to: string }>,
  width: number,
  height: number,
): Map<string, Positioned> {
  const centerX = width / 2;
  const centerY = height / 2;
  const count = nodes.length;
  const xs: number[] = [];
  const ys: number[] = [];
  const vxs: number[] = [];
  const vys: number[] = [];
  const index = new Map<string, number>();

  const radiusX = width * 0.3;
  const radiusY = height * 0.3;
  nodes.forEach((node, i) => {
    index.set(node.name, i);
    const angle = (i / Math.max(1, count)) * Math.PI * 2 - Math.PI / 2;
    xs.push(centerX + Math.cos(angle) * radiusX);
    ys.push(centerY + Math.sin(angle) * radiusY);
    vxs.push(0);
    vys.push(0);
  });

  const springPairs: Array<[number, number]> = [];
  const seenPairs = new Set<string>();
  for (const edge of edges) {
    const a = index.get(edge.from);
    const b = index.get(edge.to);
    if (a === undefined || b === undefined || a === b) continue;
    const pairKey = a < b ? `${a}-${b}` : `${b}-${a}`;
    if (seenPairs.has(pairKey)) continue;
    seenPairs.add(pairKey);
    springPairs.push([a, b]);
  }

  const padX = 56;
  const padY = 48;
  const iterations = count <= 1 ? 0 : 240;
  for (let step = 0; step < iterations; step += 1) {
    const fx = new Array<number>(count).fill(0);
    const fy = new Array<number>(count).fill(0);
    for (let i = 0; i < count; i += 1) {
      for (let j = i + 1; j < count; j += 1) {
        let dx = xs[i]! - xs[j]!;
        let dy = ys[i]! - ys[j]!;
        let dist2 = dx * dx + dy * dy;
        if (dist2 < 1) {
          dx = (i % 2 === 0 ? 1 : -1) * 0.7;
          dy = 0.6;
          dist2 = 1;
        }
        const dist = Math.sqrt(dist2);
        const force = Math.min(4200 / dist2, 18);
        const ux = dx / dist;
        const uy = dy / dist;
        fx[i]! += ux * force;
        fy[i]! += uy * force;
        fx[j]! -= ux * force;
        fy[j]! -= uy * force;
      }
    }
    const ideal = Math.min(150, Math.max(48, Math.sqrt((width * height) / Math.max(1, count)) * 0.5));
    for (const [a, b] of springPairs) {
      const dx = xs[b]! - xs[a]!;
      const dy = ys[b]! - ys[a]!;
      const dist = Math.sqrt(dx * dx + dy * dy) || 0.01;
      const force = (dist - ideal) * 0.018;
      const ux = dx / dist;
      const uy = dy / dist;
      fx[a]! += ux * force;
      fy[a]! += uy * force;
      fx[b]! -= ux * force;
      fy[b]! -= uy * force;
    }
    for (let i = 0; i < count; i += 1) {
      fx[i]! += (centerX - xs[i]!) * 0.008;
      fy[i]! += (centerY - ys[i]!) * 0.008;
      vxs[i] = (vxs[i]! + fx[i]!) * 0.8;
      vys[i] = (vys[i]! + fy[i]!) * 0.8;
      const speed = Math.sqrt(vxs[i]! * vxs[i]! + vys[i]! * vys[i]!);
      if (speed > 24) {
        vxs[i] = (vxs[i]! / speed) * 24;
        vys[i] = (vys[i]! / speed) * 24;
      }
      xs[i] = Math.min(width - padX, Math.max(padX, xs[i]! + vxs[i]!));
      ys[i] = Math.min(height - padY, Math.max(padY, ys[i]! + vys[i]!));
    }
  }

  const result = new Map<string, Positioned>();
  nodes.forEach((node, i) => {
    const x = count === 1 ? centerX : Math.min(width - padX, Math.max(padX, xs[i]!));
    const y = count === 1 ? centerY : Math.min(height - padY, Math.max(padY, ys[i]!));
    result.set(node.name, { name: node.name, type: node.type, x, y });
  });
  return result;
}

export function GraphView({
  graph,
  selected,
  onSelect,
  path,
  height = 380,
  emptyMessage = "No entities to draw yet.",
  ariaLabel = "Knowledge graph",
}: {
  graph: KnowledgeGraphData;
  selected?: string | null;
  onSelect?: (name: string) => void;
  path?: PathEdge[];
  height?: number;
  emptyMessage?: string;
  ariaLabel?: string;
}) {
  const rawId = useId();
  const markerBase = `pg-arrow-${rawId.replace(/[^a-zA-Z0-9_-]/g, "")}`;
  const width = 600;

  const model = useMemo(() => {
    const entityTypes = new Map<string, string>();
    const names = new Set<string>();
    for (const entity of graph.entities || []) {
      entityTypes.set(entity.name, entity.entity_type || "Other");
      names.add(entity.name);
    }
    for (const edge of graph.edges || []) {
      if (edge.from) names.add(edge.from);
      if (edge.to) names.add(edge.to);
      if (!entityTypes.has(edge.from)) entityTypes.set(edge.from, "Other");
      if (!entityTypes.has(edge.to)) entityTypes.set(edge.to, "Other");
    }
    const sortedNames = Array.from(names).sort((a, b) => a.localeCompare(b));
    const nodes = sortedNames.map((name) => ({ name, type: entityTypes.get(name) || "Other" }));
    const edges = (graph.edges || []).filter(
      (edge) => edge.from && edge.to && edge.from !== edge.to,
    );
    const positions = layoutGraph(nodes, edges, width, height);
    return { nodes, edges, positions };
  }, [graph, height]);

  const pathKeys = useMemo(() => {
    const keys = new Set<string>();
    for (const edge of path || []) keys.add(edgeKey(edge));
    return keys;
  }, [path]);
  const pathNodes = useMemo(() => {
    const names = new Set<string>();
    for (const edge of path || []) {
      names.add(edge.from);
      names.add(edge.to);
    }
    return names;
  }, [path]);
  const hasPath = pathKeys.size > 0;

  const edgeLayouts = useMemo<EdgeLayout[]>(() => {
    const pairTotals = new Map<string, number>();
    const pairSeen = new Map<string, number>();
    for (const edge of model.edges) {
      const pairKey = [edge.from, edge.to].sort().join("\u0000");
      pairTotals.set(pairKey, (pairTotals.get(pairKey) || 0) + 1);
    }
    const obstacles: LabelBox[] = [];
    for (const node of model.nodes) {
      const pos = model.positions.get(node.name);
      if (!pos) continue;
      obstacles.push({ x1: pos.x - 18, y1: pos.y - 18, x2: pos.x + 18, y2: pos.y + 18 });
      const nodeText = shortLabel(node.name);
      const half = estimateTextWidth(nodeText, 12.5) / 2 + 4;
      const labelX = clampLabelX(pos.x, nodeText, width, 12.5);
      const baseline = Math.min(height - 6, pos.y + 8.5 + 15);
      obstacles.push({ x1: labelX - half, y1: baseline - 12, x2: labelX + half, y2: baseline + 4 });
    }

    const placed: LabelBox[] = [];
    const out: EdgeLayout[] = [];
    for (const edge of model.edges) {
      const from = model.positions.get(edge.from);
      const to = model.positions.get(edge.to);
      if (!from || !to) continue;
      const dx = to.x - from.x;
      const dy = to.y - from.y;
      const dist = Math.sqrt(dx * dx + dy * dy) || 1;
      const ux = dx / dist;
      const uy = dy / dist;
      const pairKey = [edge.from, edge.to].sort().join("\u0000");
      const total = pairTotals.get(pairKey) || 1;
      const seen = pairSeen.get(pairKey) || 0;
      pairSeen.set(pairKey, seen + 1);
      const shift = (seen - (total - 1) / 2) * 12;
      const px = -uy * shift;
      const py = ux * shift;
      const startX = from.x + ux * 12 + px;
      const startY = from.y + uy * 12 + py;
      const endX = to.x - ux * 14 + px;
      const endY = to.y - uy * 14 + py;

      // Spread labels along the edge and alternate sides when several relationships share a pair.
      const t = total === 1 ? 0.5 : 0.3 + (0.4 * seen) / (total - 1);
      let nx = -uy;
      let ny = ux;
      if (ny < 0) {
        nx = -nx;
        ny = -ny;
      }
      const preferredSide = total > 1 ? (seen % 2 === 0 ? -1 : 1) : 1;
      const text = shortLabel(edge.relationship_type || "", 16);
      const halfW = estimateTextWidth(text, 11.5) / 2 + 3;
      const tOptions =
        total > 1
          ? [t, 0.5, 0.38, 0.62, 0.28, 0.72, 0.2, 0.8]
          : [0.5, 0.4, 0.6, 0.32, 0.68, 0.24, 0.76];
      const sideOptions = total > 1 ? [preferredSide, -preferredSide] : [1, -1];
      const distOptions = [10, 18, 28, 40, 54];
      let bestX = from.x + dx * t;
      let bestY = from.y + dy * t;
      let bestScore = Number.POSITIVE_INFINITY;
      let found = false;
      for (const side of sideOptions) {
        for (const normalDist of distOptions) {
          for (const candidateT of tOptions) {
            const rawX = from.x + dx * candidateT + nx * normalDist * side + px * 0.35;
            const rawY = from.y + dy * candidateT + ny * normalDist * side + py * 0.35;
            const x = clampLabelX(rawX, text, width, 11.5);
            const y = Math.min(height - 6, Math.max(14, rawY));
            const box = { x1: x - halfW, y1: y - 11, x2: x + halfW, y2: y + 4 };
            let score = 0;
            for (const obstacle of obstacles) score += overlapArea(box, obstacle) * 4;
            for (const prior of placed) score += overlapArea(box, prior) * 3;
            if (score < bestScore) {
              bestScore = score;
              bestX = x;
              bestY = y;
            }
            if (score === 0) {
              found = true;
              break;
            }
          }
          if (found) break;
        }
        if (found) break;
      }
      placed.push({ x1: bestX - halfW, y1: bestY - 11, x2: bestX + halfW, y2: bestY + 4 });

      out.push({
        key: `${edgeKey(edge)}-${out.length}`,
        from: edge.from,
        to: edge.to,
        type: edge.relationship_type,
        x1: startX,
        y1: startY,
        x2: endX,
        y2: endY,
        labelX: bestX,
        labelY: bestY,
      });
    }
    return out;
  }, [model]);

  if (model.nodes.length === 0) {
    return (
      <div className="pg-graph pg-graph-empty" style={{ height }}>
        <span>{emptyMessage}</span>
      </div>
    );
  }

  return (
    <div className="pg-graph" style={{ height }}>
      <svg
        viewBox={`0 0 ${width} ${height}`}
        width="100%"
        height="100%"
        preserveAspectRatio="xMidYMid meet"
        role="img"
        aria-label={ariaLabel}
      >
        <defs>
          <marker
            id={`${markerBase}-soft`}
            viewBox="0 0 10 10"
            refX="8"
            refY="5"
            markerWidth="6"
            markerHeight="6"
            orient="auto-start-reverse"
          >
            <path d="M0,0 L10,5 L0,10 z" style={{ fill: "var(--color-text-dim)" }} />
          </marker>
          <marker
            id={`${markerBase}-hot`}
            viewBox="0 0 10 10"
            refX="8"
            refY="5"
            markerWidth="7"
            markerHeight="7"
            orient="auto-start-reverse"
          >
            <path d="M0,0 L10,5 L0,10 z" style={{ fill: "var(--color-green)" }} />
          </marker>
        </defs>

        <g>
          {edgeLayouts.map((edge) => {
            const highlighted = pathKeys.has(
              `${edge.from}\u0000${edge.to}\u0000${edge.type}`,
            );
            const incident =
              selected === edge.from || selected === edge.to;
            const dimmed = hasPath && !highlighted;
            const showLabel =
              model.edges.length <= 9 || highlighted || incident || hasPath;
            const edgeText = shortLabel(edge.type, 16);
            return (
              <g key={edge.key} style={{ opacity: dimmed ? 0.2 : 1 }}>
                <line
                  x1={edge.x1}
                  y1={edge.y1}
                  x2={edge.x2}
                  y2={edge.y2}
                  stroke={highlighted ? "var(--color-green)" : "var(--color-border)"}
                  strokeWidth={highlighted ? 2 : 1.2}
                  markerEnd={
                    highlighted
                      ? `url(#${markerBase}-hot)`
                      : `url(#${markerBase}-soft)`
                  }
                />
                {showLabel && (
                  <text
                    x={edge.labelX}
                    y={edge.labelY}
                    textAnchor="middle"
                    className="pg-gedge-label"
                    style={{
                      fill: highlighted ? "var(--color-green)" : "var(--color-text-dim)",
                      fontWeight: highlighted ? 600 : 500,
                      paintOrder: "stroke",
                      stroke: "var(--color-bg)",
                      strokeWidth: 3,
                      strokeLinejoin: "round",
                    }}
                  >
                    {edgeText}
                  </text>
                )}
              </g>
            );
          })}
        </g>

        <g>
          {model.nodes.map((node) => {
            const pos = model.positions.get(node.name);
            if (!pos) return null;
            const isSelected = selected === node.name;
            const inPath = pathNodes.has(node.name);
            const dimmed = hasPath && !inPath && !isSelected;
            const radius = isSelected || inPath ? 10.5 : 8.5;
            const nodeText = shortLabel(node.name);
            const labelX = clampLabelX(pos.x, nodeText, width, 12.5);
            const labelY = Math.min(height - 6, pos.y + radius + 15);
            const interactive = Boolean(onSelect);
            return (
              <g
                key={node.name}
                className="pg-gnode"
                style={{
                  opacity: dimmed ? 0.3 : 1,
                  cursor: interactive ? "pointer" : "default",
                }}
                onClick={interactive ? () => onSelect?.(node.name) : undefined}
                onKeyDown={
                  interactive
                    ? (event) => {
                        if (event.key === "Enter" || event.key === " ") {
                          event.preventDefault();
                          onSelect?.(node.name);
                        }
                      }
                    : undefined
                }
                role={interactive ? "button" : undefined}
                tabIndex={interactive ? 0 : undefined}
                aria-label={interactive ? `Inspect ${node.name}` : undefined}
              >
                <title>{`${node.name} (${node.type})`}</title>
                {(isSelected || inPath) && (
                  <circle
                    cx={pos.x}
                    cy={pos.y}
                    r={radius + 6}
                    style={{ fill: "var(--green-glow)" }}
                  />
                )}
                <circle
                  cx={pos.x}
                  cy={pos.y}
                  r={radius}
                  style={{
                    fill: `var(${entityColorVar(node.type)})`,
                    stroke: isSelected ? "var(--color-text)" : "var(--color-bg)",
                    strokeWidth: isSelected ? 2.5 : 1.5,
                  }}
                />
                <text
                  x={labelX}
                  y={labelY}
                  textAnchor="middle"
                  className="pg-gnode-label"
                  style={{
                    fill: isSelected ? "var(--color-text)" : "var(--color-text-muted)",
                    fontWeight: isSelected ? 600 : 500,
                    paintOrder: "stroke",
                    stroke: "var(--color-bg)",
                    strokeWidth: 3,
                    strokeLinejoin: "round",
                  }}
                >
                  {nodeText}
                </text>
              </g>
            );
          })}
        </g>
      </svg>
    </div>
  );
}

export type { Entity, Relationship };
