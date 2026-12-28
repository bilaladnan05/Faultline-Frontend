import { CheckCircle2, CircleDashed, CircleSlash, ExternalLink, Rocket, XCircle } from "lucide-react";
import { EmptyState } from "../ui/AsyncState";
import { cardClass } from "../ui/styles";

const OUTCOMES = {
  success: { label: "Passed", icon: CheckCircle2, color: "text-green-600" },
  failure: { label: "Failed", icon: XCircle, color: "text-red-600" },
  error: { label: "Failed", icon: XCircle, color: "text-red-600" },
  timed_out: { label: "Timed out", icon: XCircle, color: "text-red-600" },
  cancelled: { label: "Cancelled", icon: CircleSlash, color: "text-gray-500" },
  skipped: { label: "Skipped", icon: CircleSlash, color: "text-gray-500" },
  in_progress: { label: "Running", icon: CircleDashed, color: "text-blue-600" },
};
const outcome = (value) => OUTCOMES[value] ?? { label: String(value ?? "unknown").replaceAll("_", " "), icon: CircleDashed, color: "text-gray-500" };

export default function DeliveryActivity({ activity }) {
  return (
    <div className="grid gap-5 xl:grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)] xl:items-start">
      <section className={cardClass}>
        <h2 className="border-b border-gray-100 px-5 py-4 text-sm font-bold text-gray-900">Builds</h2>
        {activity.runs.length ? <ul className="divide-y divide-gray-100">{activity.runs.map((run) => <Build key={`${run.id}:${run.attempt}`} run={run} />)}</ul>
          : <EmptyState title="No builds yet" hint="GitHub Actions runs appear here." />}
      </section>
      <section className={cardClass}>
        <div className="border-b border-gray-100 px-5 py-4">
          <h2 className="text-sm font-bold text-gray-900">Deployments</h2>
          <p className="mt-1 text-xs text-gray-500">A passing build doesn’t mean the code was deployed.</p>
        </div>
        {activity.deployments.length ? <ul className="divide-y divide-gray-100">{activity.deployments.map((item) => (
          <li key={item.id} className="space-y-1 px-5 py-3.5">
            <div className="flex items-center justify-between gap-3"><span className="min-w-0 break-words text-sm font-semibold text-gray-900">{item.environment}</span><Outcome value={item.state} success="Deployed" /></div>
            <p className="text-xs text-gray-500"><code className="font-mono">{item.sha.slice(0, 7)}</code> · {formatDate(item.deployedAt)}</p>
            {item.url && <a href={item.url} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 text-xs font-semibold text-blue-700 hover:underline">View deployment <ExternalLink size={12} /></a>}
          </li>
        ))}</ul> : <EmptyState icon={Rocket} title="No deployments recorded" hint="Faultline needs GitHub deployment records to know which commit is live." />}
      </section>
    </div>
  );
}

function Build({ run }) {
  return (
    <li className="space-y-2.5 px-5 py-4">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="truncate text-sm font-semibold text-gray-900">{run.commit?.message?.split("\n")[0] ?? run.name}</p>
          <p className="mt-0.5 break-words text-xs text-gray-500">
            <a href={run.url} target="_blank" rel="noreferrer" className="font-semibold text-blue-700 hover:underline">{run.name}</a>
            {run.attempt > 1 && ` (attempt ${run.attempt})`} · <code className="font-mono">{run.headSha.slice(0, 7)}</code>{run.commit?.author && ` · ${run.commit.author}`} · {formatDate(run.createdAt)}
          </p>
        </div>
        <Outcome value={run.conclusion ?? run.status} />
      </div>
      {run.jobs.length > 0 && <ol aria-label={`${run.name} jobs`} className="flex flex-wrap gap-x-4 gap-y-1.5">{run.jobs.map((job) => {
        const { icon: Icon, color, label } = outcome(job.conclusion ?? job.status);
        return <li key={job.id} className="inline-flex min-w-0 items-center gap-1.5 text-xs text-gray-600"><Icon size={14} className={`shrink-0 ${color}`} aria-hidden="true" /><span className="min-w-0 break-words">{job.name}</span><span className="sr-only">: {label}</span></li>;
      })}</ol>}
    </li>
  );
}

function Outcome({ value, success }) {
  const { icon: Icon, color, label } = outcome(value);
  return <span className={`inline-flex shrink-0 items-center gap-1.5 text-xs font-semibold first-letter:uppercase ${color}`}><Icon size={15} aria-hidden="true" />{value === "success" && success ? success : label}</span>;
}

const formatDate = (value) => new Date(value).toLocaleString(undefined, { dateStyle: "medium", timeStyle: "short" });
