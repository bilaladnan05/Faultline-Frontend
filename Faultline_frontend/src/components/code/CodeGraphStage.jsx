import { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { Maximize2, Minus, Plus } from "lucide-react";
import { createGraphEngine } from "./graphEngine";
import { displayName, edgeKey, kindOf, mostConnected, neighborhood, nodeRadius, shapePath } from "./graphModel";

const control = "flex h-9 w-9 items-center justify-center text-slate-300 hover:bg-slate-700 hover:text-white focus:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-blue-400";

export default function CodeGraphStage({ graph, degree, folders, selectedId, onSelect, children }) {
  const svgRef = useRef(null);
  const engineRef = useRef(null);
  const selectRef = useRef(onSelect);
  const [hoveredId, setHoveredId] = useState("");
  const [folder, setFolder] = useState("");

  const present = (id) => (degree.has(id) ? id : "");
  const selected = present(selectedId);
  const active = present(hoveredId) || selected;
  const folderNodes = useMemo(() => (folder ? new Set(graph.nodes.filter((node) => folders.of(node) === folder).map((node) => node.id)) : null), [graph, folders, folder]);
  const lit = useMemo(() => (active ? neighborhood(graph, active) : folderNodes), [graph, active, folderNodes]);
  const colors = useMemo(() => new Map(graph.nodes.map((node) => [node.id, folders.color(node)])), [graph, folders]);
  const landmarks = useMemo(() => new Set(mostConnected(graph, degree, 12).map((node) => node.id)), [graph, degree]);

  useEffect(() => { selectRef.current = onSelect; });
  useLayoutEffect(() => {
    const engine = createGraphEngine(svgRef.current, { onSelect: (id) => selectRef.current(id) });
    engineRef.current = engine;
    return () => engine.destroy();
  }, []);
  useLayoutEffect(() => { engineRef.current.update(graph, degree, folders.of); }, [graph, degree, folders]);
  useLayoutEffect(() => { engineRef.current.relabel(); }, [graph, lit]);
  useEffect(() => {
    engineRef.current.frame(selected ? neighborhood(graph, selected) : folderNodes ?? "all");
  }, [graph, selected, folderNodes]);

  return (
    <div className="relative h-full min-h-0 overflow-hidden bg-slate-900">
      <svg ref={svgRef} role="img" aria-label={`Code map with ${graph.nodes.length} entities and ${graph.edges.length} relationships. Use the search and the details panel to explore it by keyboard.`}
        className="code-stage h-full w-full"
        onPointerOver={(event) => setHoveredId(event.target.closest("[data-node]")?.dataset.node ?? "")}
        onPointerLeave={() => setHoveredId("")}>
        <g data-world="">
          {graph.edges.map((edge) => {
            const flowing = active && (edge.from === active || edge.to === active);
            return <line key={edgeKey(edge)} data-from={edge.from} data-to={edge.to}
              className={`code-edge ${flowing ? "code-edge-flow" : lit ? "code-edge-dim" : ""}`}
              stroke={flowing ? colors.get(edge.from) : "#64748b"} />;
          })}
          {graph.nodes.map((node) => {
            const color = colors.get(node.id);
            const radius = nodeRadius(degree.get(node.id));
            return (
              <g key={node.id} data-node={node.id} className={`code-node ${lit && !lit.has(node.id) ? "code-node-dim" : ""}`}>
                <g className="code-node-body">
                  {node.id === selected && <circle r={radius + 5} className="code-node-pulse" fill="none" stroke={color} strokeWidth="2" />}
                  <circle r={radius + 5} fill={color} opacity={node.id === active ? 0.35 : 0.12} />
                  <path d={shapePath(node.kind, radius)} fill={color} stroke={node.id === selected ? "#fff" : "#0f172a"} strokeWidth="2" strokeLinejoin="round" />
                </g>
                <title>{`${kindOf(node.kind).singular}: ${node.path ?? node.name}`}</title>
              </g>
            );
          })}
          {graph.nodes.filter((node) => (active ? lit : landmarks).has(node.id) && (!lit || lit.has(node.id))).map((node) => (
            <g key={node.id} data-label={node.id} className="pointer-events-none">
              <text y={nodeRadius(degree.get(node.id)) + 6} dy="1em" textAnchor="middle" className="code-label">{shorten(displayName(node))}</text>
            </g>
          ))}
        </g>
      </svg>
      {children}
      {folders.folders.length > 1 && (
        <div role="group" aria-label="Highlight a folder" className="absolute bottom-4 left-4 flex max-h-[45%] max-w-[45%] flex-col items-start overflow-y-auto rounded-lg bg-slate-900/80 p-1">
          {folders.folders.map(({ name, color }) => (
            <button key={name} type="button" aria-pressed={folder === name} title={name} onClick={() => { onSelect(""); setFolder(folder === name ? "" : name); }}
              className={`flex max-w-full items-center gap-2 rounded px-2 py-1 text-xs font-medium focus:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-blue-400 ${folder === name ? "bg-slate-700 text-white" : "text-slate-300 hover:bg-slate-800 hover:text-white"}`}>
              <span className="h-2.5 w-2.5 shrink-0 rounded-full" style={{ backgroundColor: color }} aria-hidden="true" /><span className="truncate">{name}</span>
            </button>
          ))}
        </div>
      )}
      <div className="absolute bottom-4 right-4 flex flex-col divide-y divide-slate-700 overflow-hidden rounded-lg border border-slate-700 bg-slate-800">
        <button type="button" className={control} aria-label="Zoom in" title="Zoom in" onClick={() => engineRef.current.zoom(1.35)}><Plus size={16} /></button>
        <button type="button" className={control} aria-label="Zoom out" title="Zoom out" onClick={() => engineRef.current.zoom(1 / 1.35)}><Minus size={16} /></button>
        <button type="button" className={control} aria-label="Fit map to view" title="Fit to view" onClick={() => { setFolder(""); engineRef.current.frame("all"); }}><Maximize2 size={15} /></button>
      </div>
    </div>
  );
}

const shorten = (name) => (name.length > 26 ? `${name.slice(0, 25)}…` : name);
