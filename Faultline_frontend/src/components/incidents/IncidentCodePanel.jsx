import { Link } from "react-router-dom";
import { sourceUrl } from "../../api/code-links";
import { AsyncSection } from "../ui/AsyncState";

export default function IncidentCodePanel({ query, context }) {
  return <AsyncSection {...query} data={query.data} onRetry={query.refetch}>
    {query.data?.results?.length ? <div className="space-y-4">
      {query.data.results.map((result) => <section key={result.repository.id} className="rounded-xl border border-gray-200 p-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="font-semibold text-gray-900">{result.repository.owner}/{result.repository.name}</h3>
          <span className="text-xs text-gray-500">{result.status === "ready" ? `Deployed ${result.deployment.sha.slice(0, 12)}` : "Evidence insufficient"}</span>
        </div>
        {result.reason && <p className="mt-2 text-sm text-amber-700">{result.reason}</p>}
        {result.graphSnapshot && <p className="mt-1 text-xs text-gray-500">Incident revision {result.incidentRevisionId} · graph {result.graphSnapshot.sha.slice(0, 12)}</p>}
        {result.candidates.length ? <ol className="mt-3 space-y-2">{result.candidates.map((candidate) => <li key={candidate.path} className="rounded-lg bg-gray-50 px-3 py-2 text-sm">
          <div className="flex flex-wrap justify-between gap-2">
            <a href={sourceUrl(result.repository, result.graphSnapshot, { path: candidate.path, line: candidate.line })} target="_blank" rel="noreferrer" className="font-semibold text-blue-700 hover:underline">{candidate.path}{candidate.symbol ? ` · ${candidate.symbol}` : ""}</a>
            <span className="text-xs text-gray-500">Evidence score {candidate.score}/100</span>
          </div>
          <p className="text-xs text-gray-500 mt-1">{candidate.reasons.map((reason) => reason === "stack_frame" ? "Referenced in incident evidence" : "Changed in deployed commit").join(" · ")}</p>
          {candidate.evidenceIds?.map((id) => {
            const citation = context?.snapshot?.citations?.find((item) => item.citationId === id);
            return <p key={id} className="mt-1 text-xs text-gray-600">Evidence {id}: {citation?.excerpt ?? "Open the incident evidence tab for details."}</p>;
          })}
          <Link to={`/code?repositoryId=${encodeURIComponent(result.repository.id)}&focus=${encodeURIComponent(candidate.nodeId ?? `file:${candidate.path}`)}`} className="mt-1 inline-block text-xs text-blue-700 hover:underline">Explore graph neighborhood</Link>
        </li>)}</ol> : <p className="mt-3 text-sm text-gray-500">No source path has enough evidence to rank.</p>}
      </section>)}
      <p className="text-xs text-gray-500">These are investigation candidates, not confirmed root causes.</p>
    </div> : <p className="py-8 text-sm text-gray-500">{query.data?.reason ?? "No repository or verified deployment evidence is available for this incident."}</p>}
  </AsyncSection>;
}
