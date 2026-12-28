import { useEffect, useMemo, useState } from "react";
import { ArrowLeft, ExternalLink, Loader2, Search, Waypoints } from "lucide-react";
import { sourceUrl } from "../../api/code-links";
import { getCodeGraph } from "../../api/endpoints";
import { useApiResource } from "../../hooks/useApiResource";
import { EmptyState, ErrorState, LoadingState, StaleBanner } from "../ui/AsyncState";
import { cardClass, inputClass, secondaryButton } from "../ui/styles";
import CodeGraphStage from "./CodeGraphStage";
import { defaultKind, degrees, displayName, GRAPH_LIMIT, groupFolders, KINDS, kindOf, mergeGraph, mostConnected, relationsOf, shapePath } from "./graphModel";

const EMPTY = { nodes: [], edges: [] };

/** Mount with a key per repository: explored neighborhoods belong to one repository's graph. */
export default function CodeGraphExplorer({ projectId, repository, selectedId, onSelect }) {
  const [chosenKind, setChosenKind] = useState(null);
  const kind = chosenKind ?? defaultKind(repository.snapshot);
  // An indexed commit never changes, so the map reloads only when a new one arrives.
  const indexedSha = repository.snapshot?.sha ?? "";
  const [explored, setExplored] = useState([]);
  const [lastArrival, setLastArrival] = useState(null);

  const base = useApiResource(({ signal }) => getCodeGraph(projectId, repository.id, { kind, limit: GRAPH_LIMIT }, { signal }),
    [projectId, repository.id, kind, indexedSha]);
  const around = useApiResource(
    async ({ signal }) => ({ id: selectedId, ...await getCodeGraph(projectId, repository.id, { focus: selectedId, limit: GRAPH_LIMIT }, { signal }) }),
    [projectId, repository.id, selectedId, indexedSha], { enabled: Boolean(selectedId) });

  if (around.data && around.data !== lastArrival) {
    setLastArrival(around.data);
    setExplored((current) => [...current.filter((item) => item.id !== around.data.id), around.data]);
  }

  const sha = base.data?.snapshot?.sha;
  const graph = useMemo(() => mergeGraph(base.data ?? EMPTY, explored.filter((item) => item.snapshot?.sha === sha)), [base.data, explored, sha]);
  const folders = useMemo(() => groupFolders(base.data?.nodes ?? []), [base.data]);
  const degree = useMemo(() => degrees(graph), [graph]);
  const selected = graph.nodes.find((node) => node.id === selectedId);
  const pending = Boolean(selectedId) && around.data?.id !== selectedId && !around.error;

  if (!base.data) return <div className={cardClass}>{base.error ? <ErrorState error={base.error} onRetry={base.refetch} /> : <LoadingState label="Drawing the map…" />}</div>;
  if (base.data.status === "not_indexed")
    return <div className={cardClass}><EmptyState icon={Waypoints} title="No code map yet" hint={repository.job && repository.job.status !== "failed" ? "Faultline is reading this repository. The map appears here when it finishes." : "Sync this repository to build its map."} /></div>;

  const { snapshot } = base.data;
  const showKind = (next) => { setChosenKind(next); setExplored([]); onSelect(""); };

  return (
    <div className="space-y-3">
      <StaleBanner error={base.error} onRetry={base.refetch} />
      <section aria-label="Code map" className={`${cardClass} overflow-hidden`}>
        <div className="flex flex-wrap items-center gap-3 border-b border-gray-200 p-3">
          <EntitySearch projectId={projectId} repositoryId={repository.id} onSelect={onSelect} />
          <div role="group" aria-label="Start from" className="flex flex-wrap gap-1">
            {[{ id: "", label: "Everything" }, ...KINDS].map(({ id, label }) => (
              <button key={id} type="button" aria-pressed={kind === id} onClick={() => showKind(id)}
                className={`inline-flex items-center gap-1.5 rounded-md px-2.5 py-1.5 text-xs font-semibold focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 ${kind === id ? "bg-gray-900 text-white" : "text-gray-600 hover:bg-gray-100"}`}>
                {id && <Glyph kind={id} />}{label}
              </button>
            ))}
          </div>
        </div>
        <div className="grid lg:h-[max(460px,calc(100vh-25rem))] lg:grid-cols-[minmax(0,1fr)_300px]">
          <div className="h-[440px] min-w-0 lg:h-auto lg:min-h-0">
            {graph.nodes.length ? (
              <CodeGraphStage key={kind} graph={graph} degree={degree} folders={folders} selectedId={selectedId} onSelect={onSelect}>
                {pending && <p role="status" className="pointer-events-none absolute left-4 top-4 flex items-center gap-2 rounded-lg bg-slate-800 px-3 py-1.5 text-xs font-medium text-slate-200"><Loader2 size={13} className="animate-spin" /> Finding connections…</p>}
              </CodeGraphStage>
            ) : <EmptyState icon={Waypoints} title={`No ${kind ? kindOf(kind).label.toLowerCase() : "entities"} in this commit`} hint="Pick another starting point above." />}
          </div>
          <aside aria-label="Details" className="min-h-0 border-t border-gray-200 lg:overflow-y-auto lg:border-l lg:border-t-0">
            {selectedId
              ? <Details key={selectedId} {...{ node: selected, graph, repository, snapshot, pending, onSelect }} error={around.error} onRetry={around.refetch} />
              : <Overview graph={graph} degree={degree} onSelect={onSelect} />}
          </aside>
        </div>
        <footer className="border-t border-gray-200 px-4 py-2.5 text-xs text-gray-500">
          Showing {graph.nodes.length.toLocaleString()} of {snapshot.nodeCount.toLocaleString()} entities at commit <code className="font-mono">{snapshot.sha.slice(0, 7)}</code>
        </footer>
      </section>
    </div>
  );
}

function EntitySearch({ projectId, repositoryId, onSelect }) {
  const [text, setText] = useState("");
  const [term, setTerm] = useState("");
  useEffect(() => {
    const timer = setTimeout(() => setTerm(text.trim()), 250);
    return () => clearTimeout(timer);
  }, [text]);
  const results = useApiResource(async ({ signal }) => ({ term, nodes: (await getCodeGraph(projectId, repositoryId, { search: term, limit: 20 }, { signal })).nodes }),
    [projectId, repositoryId, term], { enabled: Boolean(term) });
  const open = Boolean(text.trim());
  const current = results.data?.term === text.trim() ? results.data.nodes : null;
  const choose = (node) => { setText(""); setTerm(""); onSelect(node.id); };

  return (
    <form role="search" className="relative w-full sm:w-72" onSubmit={(event) => { event.preventDefault(); if (current?.length) choose(current[0]); }}
      onKeyDown={(event) => { if (event.key === "Escape") setText(""); }}>
      <Search size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" aria-hidden="true" />
      <input type="search" maxLength={100} aria-label="Find a file, class or function" placeholder="Find a file, class or function" className={`${inputClass} pl-9`} value={text} onChange={(event) => setText(event.target.value)} />
      {open && (
        <div className="absolute inset-x-0 top-full z-20 mt-1 max-h-80 overflow-y-auto rounded-lg border border-gray-200 bg-white p-1 shadow-lg sm:w-96">
          {current?.length ? <ul>{current.map((node) => <li key={node.id}><EntityButton node={node} onSelect={() => choose(node)} showPath /></li>)}</ul>
            : <p role="status" className="px-3 py-2 text-sm text-gray-500">{results.error ? results.error.message : current ? "Nothing matches." : "Searching…"}</p>}
        </div>
      )}
    </form>
  );
}

function Glyph({ kind, className = "" }) {
  return <svg viewBox="-13 -13 26 26" className={`h-3 w-3 shrink-0 ${className}`} aria-hidden="true"><path d={shapePath(kind, 9.5)} fill="currentColor" strokeLinejoin="round" /></svg>;
}

function EntityButton({ node, onSelect, showPath, detail }) {
  return (
    <button type="button" onClick={onSelect} title={node.path ?? node.name} className="flex w-full items-center gap-2.5 rounded-md px-2 py-1.5 text-left text-sm text-gray-700 hover:bg-gray-100 focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-500">
      <Glyph kind={node.kind} className="text-gray-500" />
      <span className="min-w-0 flex-1"><span className="block truncate font-medium">{showPath ? node.name : displayName(node)}</span>
        {showPath && <span className="block truncate text-xs text-gray-500">{kindOf(node.kind).singular}{node.path && node.path !== node.name ? ` in ${node.path}` : ""}</span>}</span>
      {detail && <span className="shrink-0 text-xs tabular-nums text-gray-500">{detail}</span>}
    </button>
  );
}

function Overview({ graph, degree, onSelect }) {
  const hubs = mostConnected(graph, degree, 10);
  return (
    <div className="space-y-4 p-4">
      <p className="text-sm leading-6 text-gray-600">Click anything on the map to pull in what it connects to. Drag to rearrange, scroll to zoom.</p>
      {hubs.length > 0 && <div>
        <h2 className="mb-1 text-sm font-bold text-gray-900">Most connected here</h2>
        <ul className="-mx-2">{hubs.map((node) => <li key={node.id}><EntityButton node={node} detail={degree.get(node.id)} onSelect={() => onSelect(node.id)} /></li>)}</ul>
      </div>}
    </div>
  );
}

function Details({ node, graph, repository, snapshot, pending, error, onRetry, onSelect }) {
  const relations = node ? relationsOf(graph, node.id) : [];
  const source = node && sourceUrl(repository, snapshot, node);
  return (
    <div className="space-y-4 p-4">
      <button type="button" onClick={() => onSelect("")} className="inline-flex items-center gap-1.5 rounded text-xs font-semibold text-gray-600 hover:text-gray-900 focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-500"><ArrowLeft size={14} /> Whole map</button>
      {node ? <>
        <div>
          <p className="flex items-center gap-2 text-xs text-gray-500"><Glyph kind={node.kind} />{kindOf(node.kind).singular}</p>
          <h2 className="mt-1 break-words text-base font-bold text-gray-900">{node.name}</h2>
          {node.path && <p className="mt-1 break-all font-mono text-xs leading-5 text-gray-500">{node.path}{node.line ? `:${node.line}` : ""}</p>}
        </div>
        {source && <a href={source} target="_blank" rel="noreferrer" className={secondaryButton}><ExternalLink size={14} /> Open on GitHub</a>}
      </> : !pending && !error && <p className="text-sm text-gray-600">This entity isn’t in the latest indexed commit.</p>}
      {error && <p role="alert" className="text-sm text-red-700">{error.message} <button type="button" className="font-semibold underline" onClick={onRetry}>Retry</button></p>}
      {relations.map(({ label, nodes }) => (
        <div key={label}>
          <h3 className="mb-1 text-xs font-semibold text-gray-500">{label} <span className="tabular-nums">{nodes.length}</span></h3>
          <ul className="-mx-2">{nodes.map((item) => <li key={item.id}><EntityButton node={item} onSelect={() => onSelect(item.id)} /></li>)}</ul>
        </div>
      ))}
      {node && !relations.length && !pending && !error && <p className="text-sm text-gray-500">Nothing connects to this.</p>}
    </div>
  );
}
