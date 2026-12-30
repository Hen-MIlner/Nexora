import type { AtlasEdge, AtlasNode } from "@/components/knowledge-atlas";

/** The knowledge map as a night sky: each concept lights up once it has evidence. */
export default function Constellation({ nodes, edges, onOpen }: { nodes: AtlasNode[]; edges: AtlasEdge[]; onOpen: (id: string) => void }) {
  const lit = nodes.filter((node) => node.mastery !== null).length;
  return (
    <figure className="sky">
      <svg viewBox="70 60 820 430" role="group" aria-label="Your concepts">
        {edges.map((edge) => {
          const from = nodes.find((node) => node.id === edge.source);
          const to = nodes.find((node) => node.id === edge.target);
          if (!from || !to) return null;
          const on = from.mastery !== null || to.mastery !== null;
          return <line key={`${edge.source}-${edge.target}`} x1={from.x} y1={from.y} x2={to.x} y2={to.y} className={on ? "sky-line is-on" : "sky-line"} />;
        })}
        {nodes.map((node, index) => (
          <g key={node.id} className={`sky-star status-${node.status}`} role="button" tabIndex={0} aria-label={`${node.label}, ${node.mastery === null ? "not assessed" : `${node.mastery}% mastery`}`}
            onClick={() => onOpen(node.id)} onKeyDown={(event) => { if (event.key === "Enter" || event.key === " ") { event.preventDefault(); onOpen(node.id); } }}>
            <circle className="sky-halo" cx={node.x} cy={node.y} r="30" style={{ animationDelay: `${index * -0.6}s` }} />
            <circle className="sky-core" cx={node.x} cy={node.y} r={node.mastery === null ? 9 : 9 + node.mastery / 12} />
            <title>{node.label}</title>
          </g>
        ))}
      </svg>
      <figcaption>{lit === 0 ? "Your sky is dark. Answer a question to light your first star." : `${lit} of ${nodes.length} concepts lit.`}</figcaption>
    </figure>
  );
}
