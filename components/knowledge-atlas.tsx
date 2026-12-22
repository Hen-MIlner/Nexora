"use client";

import { useEffect, useMemo, useState } from "react";

export type AtlasStatus = "secure" | "developing" | "needs_attention" | "not_assessed";

export type AtlasNode = {
  id: string;
  label: string;
  x: number;
  y: number;
  status: AtlasStatus;
  mastery: number | null;
  evidenceCount: number;
  description: string;
  nextStep: string;
};

export type AtlasEdge = { source: string; target: string; label?: string };

type KnowledgeAtlasProps = {
  nodes: AtlasNode[];
  edges: AtlasEdge[];
  title?: string;
  subtitle?: string;
  demo?: boolean;
  initialSelectedId?: string;
  onOpenConcept?: (id: string) => void;
  onSelectConcept?: (id: string) => void;
};

const statusLabels: Record<AtlasStatus, string> = {
  secure: "Secure",
  developing: "Developing",
  needs_attention: "Needs attention",
  not_assessed: "Not assessed",
};

export default function KnowledgeAtlas({
  nodes,
  edges,
  title = "Knowledge map",
  subtitle = "Explore how ideas connect and where understanding is strongest.",
  demo = false,
  initialSelectedId = "distributive",
  onOpenConcept,
  onSelectConcept,
}: KnowledgeAtlasProps) {
  const [selectedId, setSelectedId] = useState(initialSelectedId);
  useEffect(() => { setSelectedId(initialSelectedId); }, [initialSelectedId]);
  const selected = useMemo(
    () => nodes.find((node) => node.id === selectedId) ?? nodes[0],
    [nodes, selectedId],
  );
  const connected = useMemo(() => {
    if (!selected) return new Set<string>();
    return new Set(
      edges
        .filter((edge) => edge.source === selected.id || edge.target === selected.id)
        .flatMap((edge) => [edge.source, edge.target]),
    );
  }, [edges, selected]);

  if (!selected) return null;

  return (
    <section className="atlas-module">
      <div className="atlas-module-head">
        <div>
          <div className="section-kicker">CONCEPT RELATIONSHIPS</div>
          <h2>{title}</h2>
          <p>{subtitle}</p>
        </div>
        {demo && <span className="demo-stamp">SAMPLE LEARNER DATA</span>}
      </div>
      <div className="atlas-layout">
        <div className="atlas-canvas-wrap">
          <div className="atlas-canvas-topline">
            <span><i className="atlas-live-dot" /> {nodes.length} concepts mapped</span>
            <span>SELECT A NODE TO EXPLORE</span>
          </div>
          <div className="atlas-canvas">
            <svg viewBox="0 0 1000 560" role="img" aria-label="Interactive concept map. Select any concept node to inspect its learning status.">
              <defs>
                <pattern id="atlas-grid" width="34" height="34" patternUnits="userSpaceOnUse">
                  <circle cx="1" cy="1" r="1" fill="#d9e1dc" />
                </pattern>
              </defs>
              <rect width="1000" height="560" fill="url(#atlas-grid)" opacity=".7" />
              {edges.map((edge) => {
                const from = nodes.find((node) => node.id === edge.source);
                const to = nodes.find((node) => node.id === edge.target);
                if (!from || !to) return null;
                const active = selected.id === from.id || selected.id === to.id;
                const cx = (from.x + to.x) / 2;
                const cy = (from.y + to.y) / 2 - (to.y - from.y) * 0.12 - 28;
                return (
                  <g key={edge.source + "-" + edge.target}>
                    <path d={`M ${from.x} ${from.y} Q ${cx} ${cy} ${to.x} ${to.y}`} className={active ? "atlas-edge atlas-edge-active" : "atlas-edge"} />
                    {edge.label && active && <text x={cx} y={cy - 9} className="atlas-edge-label" textAnchor="middle">{edge.label}</text>}
                  </g>
                );
              })}
              {nodes.map((node) => {
                const isSelected = selected.id === node.id;
                const isConnected = connected.has(node.id);
                return (
                  <g
                    key={node.id}
                    className={`atlas-node status-${node.status} ${isSelected ? "is-selected" : ""} ${selected.id !== node.id && !isConnected ? "is-dimmed" : ""}`}
                    role="button"
                    tabIndex={0}
                    aria-label={`${node.label}, ${statusLabels[node.status]}, ${node.mastery === null ? "not scored" : node.mastery + " percent mastery"}`}
                    aria-pressed={isSelected}
                    onClick={() => { setSelectedId(node.id); onSelectConcept?.(node.id); }}
                    onKeyDown={(event) => {
                      if (event.key === "Enter" || event.key === " ") {
                        event.preventDefault();
                        setSelectedId(node.id);
                        onSelectConcept?.(node.id);
                      }
                    }}
                  >
                    <circle className="atlas-node-halo" cx={node.x} cy={node.y} r={isSelected ? 31 : 26} />
                    <circle className="atlas-node-core" cx={node.x} cy={node.y} r={isSelected ? 19 : 15} />
                    <circle className="atlas-node-center" cx={node.x} cy={node.y} r="4" />
                    <text x={node.x} y={node.y + 43} textAnchor="middle" className="atlas-node-label">{node.label}</text>
                    <text x={node.x} y={node.y + 59} textAnchor="middle" className="atlas-node-score">
                      {node.mastery === null ? "NOT ASSESSED" : node.mastery + "%"}
                    </text>
                  </g>
                );
              })}
            </svg>
          </div>
          <div className="atlas-legend">
            <span><i className="legend-dot secure" /> Secure</span>
            <span><i className="legend-dot developing" /> Developing</span>
            <span><i className="legend-dot attention" /> Needs attention</span>
            <span><i className="legend-dot unassessed" /> Not assessed</span>
          </div>
        </div>
        <aside className="atlas-inspector" aria-live="polite">
          <div className="inspector-top">
            <span className="inspector-label">SELECTED CONCEPT</span>
            <span className={`status-chip status-${selected.status}`}>{statusLabels[selected.status]}</span>
          </div>
          <div className="inspector-index">{String(nodes.findIndex((node) => node.id === selected.id) + 1).padStart(2, "0")} / {String(nodes.length).padStart(2, "0")}</div>
          <h3>{selected.label}</h3>
          <p className="inspector-description">{selected.description}</p>
          <div className="inspector-mastery">
            <div><span>UNDERSTANDING</span><strong>{selected.mastery === null ? "—" : selected.mastery + "%"}</strong></div>
            {selected.mastery !== null && <div className="inspector-meter"><span style={{ width: selected.mastery + "%" }} /></div>}
          </div>
          <div className="inspector-evidence"><span>EVIDENCE RECORDS</span><strong>{selected.evidenceCount}</strong></div>
          <div className="inspector-next"><span>NEXT LEARNING MOVE</span><p>{selected.nextStep}</p></div>
          <div className="inspector-foot">Select another node to compare concepts and trace connections.</div>
          {onOpenConcept && <button className="inspector-open-button" onClick={() => onOpenConcept(selected.id)}>Open concept workspace <span aria-hidden="true">→</span></button>}
        </aside>
      </div>
    </section>
  );
}
