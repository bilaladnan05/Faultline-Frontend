import { useState } from "react";
import { sourceUrl } from "../../api/code-links";

const colors = { module: "#2563eb", file: "#0d9488", class: "#7c3aed", function: "#ea580c", method: "#db2777", external: "#64748b" };

export default function CodeGraphExplorer({ graph, repository, onFocus, onClearFocus }) {
  const [zoom, setZoom] = useState(1);
  const [offset, setOffset] = useState({ x: 0, y: 0 });
  const [drag, setDrag] = useState(null);
  const nodes = graph?.nodes ?? [];
  const edges = graph?.edges ?? [];
  const positions = new Map(nodes.map((node, index) => {
    const angle = (2 * Math.PI * index) / Math.max(nodes.length, 1);
    const radius = 80 + 18 * Math.sqrt(nodes.length);
    return [node.id, { x: 400 + Math.cos(angle) * radius, y: 260 + Math.sin(angle) * radius }];
  }));
  const move = (event) => {
    if (!drag) return;
    setOffset({ x: drag.offset.x + event.clientX - drag.x, y: drag.offset.y + event.clientY - drag.y });
  };

  if (!graph || graph.status === "not_indexed")
    return <p className="text-sm text-gray-500 py-8">No indexed graph yet. An administrator can start a sync.</p>;
  return <div className="space-y-3">
    <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-gray-500">
      <span>Commit <code>{graph.snapshot.sha.slice(0, 12)}</code> · {graph.snapshot.nodeCount} entities · {graph.snapshot.edgeCount} relationships</span>
      <div className="flex gap-2">
        <button type="button" onClick={() => setZoom((value) => Math.max(0.5, value - 0.25))} aria-label="Zoom out code graph" className="rounded border px-2 py-1">−</button>
        <button type="button" onClick={() => setZoom((value) => Math.min(2, value + 0.25))} aria-label="Zoom in code graph" className="rounded border px-2 py-1">+</button>
        <button type="button" onClick={() => { setOffset({ x: 0, y: 0 }); setZoom(1); onClearFocus(); }} className="rounded border px-2 py-1">Reset</button>
      </div>
    </div>
    <svg viewBox="0 0 800 520" role="img" aria-label="Interactive code relationship graph" className="w-full rounded-xl border border-gray-200 bg-slate-50" onPointerDown={(event) => setDrag({ x: event.clientX, y: event.clientY, offset })} onPointerMove={move} onPointerUp={() => setDrag(null)} onPointerLeave={() => setDrag(null)}>
      <g transform={`translate(${offset.x} ${offset.y}) translate(400 260) scale(${zoom}) translate(-400 -260)`}>
        {edges.map((edge) => {
          const from = positions.get(edge.from), to = positions.get(edge.to);
          return from && to ? <line key={`${edge.kind}:${edge.from}:${edge.to}`} x1={from.x} y1={from.y} x2={to.x} y2={to.y} stroke="#cbd5e1" strokeWidth="1.5" /> : null;
        })}
        {nodes.map((node) => {
          const position = positions.get(node.id);
          return <g key={node.id} onClick={() => onFocus(node.id)} className="cursor-pointer">
            <circle cx={position.x} cy={position.y} r="10" fill={colors[node.kind] ?? "#64748b"} />
            <text x={position.x + 14} y={position.y + 4} fontSize="11" fill="#334155">{node.name.slice(0, 24)}</text>
            <title>{`${node.kind}: ${node.path ?? node.name}`}</title>
          </g>;
        })}
      </g>
    </svg>
    <details open className="rounded-xl border border-gray-200 bg-white p-3">
      <summary className="cursor-pointer text-sm font-semibold text-gray-800">Entities and dependencies</summary>
      <ul className="mt-3 grid gap-2 sm:grid-cols-2" aria-label="Code entities">
        {nodes.map((node) => <li key={node.id} className="rounded border border-gray-100 px-3 py-2 text-xs">
          <button type="button" onClick={() => onFocus(node.id)} className="font-semibold text-blue-700 hover:underline">{node.name}</button>
          <span className="ml-2 text-gray-500">{node.kind}</span>
          {node.path && <p className="mt-1 truncate text-gray-500">{node.path}{node.line ? `:${node.line}` : ""}</p>}
          {sourceUrl(repository, graph.snapshot, node) && <a href={sourceUrl(repository, graph.snapshot, node)} target="_blank" rel="noreferrer" className="text-blue-600 hover:underline">Open source</a>}
        </li>)}
      </ul>
      {edges.length > 0 && <p className="mt-3 text-xs text-gray-500">{edges.length} visible relationships. Select an entity to show its neighborhood.</p>}
    </details>
  </div>;
}
