"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import type { PointerEvent as ReactPointerEvent } from "react";

export type AtlasStatus = "secure" | "developing" | "needs_attention" | "not_assessed";
export type AtlasNode = {
  id: string; label: string; x: number; y: number; status: AtlasStatus;
  mastery: number | null; evidenceCount: number; description: string; nextStep: string;
};
export type AtlasEdge = { source: string; target: string; label?: string };
type KnowledgeAtlasProps = {
  nodes: AtlasNode[]; edges: AtlasEdge[]; title?: string; subtitle?: string;
  demo?: boolean; initialSelectedId?: string; onOpenConcept?: (id: string) => void;
  onSelectConcept?: (id: string) => void;
};
type Point = { x: number; y: number };
type Gesture =
  | { kind: "pan"; pointerId: number; start: Point; origin: Point }
  | { kind: "node"; pointerId: number; id: string; start: Point; origin: Point };

const statusLabels: Record<AtlasStatus, string> = {
  secure: "Secure", developing: "Developing", needs_attention: "Needs attention", not_assessed: "Not assessed",
};
const WIDTH = 1000;
const HEIGHT = 560;
const CARD_W = 196;
const CARD_H = 86;

export default function KnowledgeAtlas({
  nodes, edges, title = "Knowledge map",
  subtitle = "See how concepts build on one another. Select a card to inspect your understanding.",
  demo = false, initialSelectedId = "distributive", onOpenConcept, onSelectConcept,
}: KnowledgeAtlasProps) {
  const [selectedId, setSelectedId] = useState(initialSelectedId);
  const [positions, setPositions] = useState<Record<string, Point>>(() => Object.fromEntries(nodes.map(n => [n.id, { x: n.x, y: n.y }])));
  const [zoom, setZoom] = useState(1);
  const [pan, setPan] = useState<Point>({ x: 0, y: 0 });
  const gestureRef = useRef<Gesture | null>(null);
  const draggedRef = useRef(false);
  const [isDragging, setIsDragging] = useState(false);

  useEffect(() => { setSelectedId(initialSelectedId); }, [initialSelectedId]);
  useEffect(() => {
    setPositions(current => {
      const next: Record<string, Point> = {};
      nodes.forEach(node => { next[node.id] = current[node.id] ?? { x: node.x, y: node.y }; });
      return next;
    });
  }, [nodes]);

  const positionedNodes = useMemo(() => nodes.map(node => ({ ...node, ...(positions[node.id] ?? { x: node.x, y: node.y }) })), [nodes, positions]);
  const selected = positionedNodes.find(node => node.id === selectedId) ?? positionedNodes[0];
  const connected = useMemo(() => {
    if (!selected) return new Set<string>();
    return new Set(edges.filter(edge => edge.source === selected.id || edge.target === selected.id).flatMap(edge => [edge.source, edge.target]));
  }, [edges, selected?.id]);

  if (!selected) return null;

  const pointFromEvent = (event: ReactPointerEvent<Element>) => {
    const svg = event.currentTarget.tagName.toLowerCase() === "svg"
      ? event.currentTarget as SVGSVGElement
      : (event.currentTarget as SVGGElement).ownerSVGElement!;
    const rect = svg.getBoundingClientRect();
    return { x: (event.clientX - rect.left) * WIDTH / rect.width, y: (event.clientY - rect.top) * HEIGHT / rect.height };
  };
  const beginPan = (event: ReactPointerEvent<SVGSVGElement>) => {
    if (event.button !== 0 || (event.target as Element).closest(".atlas-node")) return;
    const point = pointFromEvent(event);
    gestureRef.current = { kind: "pan", pointerId: event.pointerId, start: point, origin: pan };
    draggedRef.current = false;
    setIsDragging(true);
    event.currentTarget.setPointerCapture(event.pointerId);
  };
  const beginNodeDrag = (event: ReactPointerEvent<SVGGElement>, id: string) => {
    if (event.button !== 0) return;
    event.stopPropagation();
    const point = pointFromEvent(event);
    const origin = positions[id] ?? { x: nodes.find(n => n.id === id)!.x, y: nodes.find(n => n.id === id)!.y };
    gestureRef.current = { kind: "node", pointerId: event.pointerId, id, start: point, origin };
    draggedRef.current = false;
    setSelectedId(id);
    onSelectConcept?.(id);
    setIsDragging(true);
    (event.currentTarget.ownerSVGElement as SVGSVGElement).setPointerCapture(event.pointerId);
  };
  const movePointer = (event: ReactPointerEvent<SVGSVGElement>) => {
    const gesture = gestureRef.current;
    if (!gesture || gesture.pointerId !== event.pointerId) return;
    const point = pointFromEvent(event);
    const dx = point.x - gesture.start.x;
    const dy = point.y - gesture.start.y;
    if (Math.abs(dx) + Math.abs(dy) > 3) draggedRef.current = true;
    if (gesture.kind === "pan") setPan({ x: gesture.origin.x + dx, y: gesture.origin.y + dy });
    else setPositions(current => ({ ...current, [gesture.id]: {
      x: Math.max(CARD_W / 2 + 8, Math.min(WIDTH - CARD_W / 2 - 8, gesture.origin.x + dx / zoom)),
      y: Math.max(CARD_H / 2 + 8, Math.min(HEIGHT - CARD_H / 2 - 8, gesture.origin.y + dy / zoom)),
    }}));
  };
  const endPointer = (event: ReactPointerEvent<SVGSVGElement>) => {
    if (gestureRef.current?.pointerId !== event.pointerId) return;
    gestureRef.current = null;
    setIsDragging(false);
  };
  const zoomBy = (amount: number) => setZoom(current => Math.max(.65, Math.min(1.8, Number((current + amount).toFixed(2)))));
  const resetView = () => { setZoom(1); setPan({ x: 0, y: 0 }); };

  return (
    <section className="atlas-module">
      <div className="atlas-module-head">
        <div>
          <div className="section-kicker">YOUR LEARNING PATHWAY</div>
          <h2>{title}</h2>
          <p>{subtitle}</p>
        </div>
        {demo && <span className="demo-stamp">SAMPLE LEARNER DATA</span>}
      </div>
      <div className="atlas-layout">
        <div className="atlas-canvas-wrap">
          <div className="atlas-canvas-topline">
            <span><i className="atlas-live-dot" /> {nodes.length} concepts · select a card to explore</span>
            <span className="atlas-canvas-hint">DRAG CARDS · PAN BACKGROUND · SCROLL TO ZOOM</span>
          </div>
          <div className={`atlas-canvas ${isDragging ? "is-interacting" : ""}`}>
            <svg viewBox={`0 0 ${WIDTH} ${HEIGHT}`} role="application"
              aria-label="Interactive learning pathway. Drag cards to rearrange them, drag the background to pan, and select a card to inspect it."
              onPointerDown={beginPan} onPointerMove={movePointer} onPointerUp={endPointer} onPointerCancel={endPointer}
              onWheel={event => { event.preventDefault(); zoomBy(event.deltaY < 0 ? .08 : -.08); }}>
              <defs>
                <pattern id="atlas-grid" width="32" height="32" patternUnits="userSpaceOnUse"><circle cx="1" cy="1" r="1" fill="#59616d" opacity=".35" /></pattern>
              </defs>
              <rect width={WIDTH} height={HEIGHT} fill="url(#atlas-grid)" opacity=".8" />
              <g transform={`translate(${pan.x} ${pan.y}) scale(${zoom})`}>
                {edges.map(edge => {
                  const from = positionedNodes.find(node => node.id === edge.source);
                  const to = positionedNodes.find(node => node.id === edge.target);
                  if (!from || !to) return null;
                  const dx = to.x - from.x, dy = to.y - from.y;
                  const length = Math.max(1, Math.hypot(dx, dy));
                  const ux = dx / length, uy = dy / length;
                  const sx = from.x + ux * (CARD_W * .48), sy = from.y + uy * (CARD_H * .32);
                  const tx = to.x - ux * (CARD_W * .48), ty = to.y - uy * (CARD_H * .32);
                  const bend = Math.max(-65, Math.min(65, dy * .18));
                  const active = selected.id === from.id || selected.id === to.id;
                  return <g key={edge.source + "-" + edge.target}>
                    <path d={`M ${sx} ${sy} C ${sx + dx * .34} ${sy + bend}, ${tx - dx * .34} ${ty - bend}, ${tx} ${ty}`} className={active ? "atlas-edge atlas-edge-active" : "atlas-edge"} />
                    {edge.label && active && <text x={(sx + tx) / 2} y={(sy + ty) / 2 - 10} textAnchor="middle" className="atlas-edge-label">{edge.label}</text>}
                  </g>;
                })}
                {positionedNodes.map((node, index) => {
                  const isSelected = selected.id === node.id;
                  const isConnected = connected.has(node.id);
                  const accent = node.status === "secure" ? "#63b981" : node.status === "developing" ? "#e7b64d" : node.status === "needs_attention" ? "#ff8954" : "#89919d";
                  return <g key={node.id}
                    className={`atlas-node status-${node.status} ${isSelected ? "is-selected" : ""} ${selected.id !== node.id && !isConnected ? "is-dimmed" : ""}`}
                    role="button" tabIndex={0}
                    aria-label={`${node.label}, ${statusLabels[node.status]}, ${node.mastery === null ? "not assessed" : node.mastery + " percent mastery"}`}
                    aria-pressed={isSelected}
                    onPointerDown={event => beginNodeDrag(event, node.id)}
                    onClick={() => { if (draggedRef.current) { draggedRef.current = false; return; } setSelectedId(node.id); onSelectConcept?.(node.id); }}
                    onKeyDown={event => { if (event.key === "Enter" || event.key === " ") { event.preventDefault(); setSelectedId(node.id); onSelectConcept?.(node.id); } }}>
                    <rect className="atlas-card" x={node.x - CARD_W / 2} y={node.y - CARD_H / 2} width={CARD_W} height={CARD_H} />
                    <rect className="atlas-card-accent" x={node.x - CARD_W / 2} y={node.y - CARD_H / 2} width="5" height={CARD_H} fill={accent} />
                    <text className="atlas-card-title" x={node.x - CARD_W / 2 + 17} y={node.y - 10}>{node.label}</text>
                    <text className="atlas-card-status" x={node.x - CARD_W / 2 + 17} y={node.y + 12}>{statusLabels[node.status].toUpperCase()}</text>
                    <text className="atlas-card-score" x={node.x + CARD_W / 2 - 15} y={node.y + 12} textAnchor="end">{node.mastery === null ? "—" : node.mastery + "%"}</text>
                    <rect className="atlas-card-track" x={node.x - CARD_W / 2 + 17} y={node.y + 25} width={CARD_W - 34} height="5" rx="3" />
                    {node.mastery !== null && <rect className="atlas-card-progress" x={node.x - CARD_W / 2 + 17} y={node.y + 25} width={(CARD_W - 34) * Math.max(0, Math.min(100, node.mastery)) / 100} height="5" rx="3" />}
                  </g>;
                })}
              </g>
            </svg>
            <div className="atlas-zoom-controls" aria-label="Map controls">
              <button type="button" aria-label="Zoom in" onClick={() => zoomBy(.15)}>+</button>
              <span>{Math.round(zoom * 100)}%</span>
              <button type="button" aria-label="Zoom out" onClick={() => zoomBy(-.15)}>−</button>
              <button type="button" aria-label="Reset map view" onClick={resetView}>Reset</button>
            </div>
          </div>
          <div className="atlas-legend">
            <span><i className="legend-dot secure" /> Secure</span>
            <span><i className="legend-dot developing" /> Developing</span>
            <span><i className="legend-dot attention" /> Needs attention</span>
            <span><i className="legend-dot unassessed" /> Not assessed</span>
          </div>
        </div>
        <aside className="atlas-inspector" aria-live="polite">
          <div className="inspector-top"><span className="inspector-label">SELECTED CONCEPT</span><span className={`status-chip status-${selected.status}`}>{statusLabels[selected.status]}</span></div>
          <div className="inspector-index">{String(nodes.findIndex(node => node.id === selected.id) + 1).padStart(2, "0")} / {String(nodes.length).padStart(2, "0")}</div>
          <h3>{selected.label}</h3>
          <p className="inspector-description">{selected.description}</p>
          <div className="inspector-mastery">
            <div><span>UNDERSTANDING</span><strong>{selected.mastery === null ? "—" : selected.mastery + "%"}</strong></div>
            {selected.mastery !== null && <div className="inspector-meter"><span style={{ width: selected.mastery + "%" }} /></div>}
          </div>
          <div className="inspector-evidence"><span>EVIDENCE RECORDS</span><strong>{selected.evidenceCount}</strong></div>
          <div className="inspector-next"><span>NEXT LEARNING MOVE</span><p>{selected.nextStep}</p></div>
          <div className="inspector-foot">Select another card to explore its prerequisites and next steps.</div>
          {onOpenConcept && <button className="inspector-open-button" onClick={() => onOpenConcept(selected.id)}>Open concept workspace <span aria-hidden="true">→</span></button>}
        </aside>
      </div>
    </section>
  );
}
