import { useState } from "react";
import { Link } from "react-router-dom";
import { AlertTriangle, History } from "lucide-react";
import { approvePlaybookRun, cancelPlaybookRun, getPlaybookRunEvents, reconcilePlaybookRun } from "../../api/endpoints";
import { useApiResource } from "../../hooks/useApiResource";
import { EmptyState } from "../ui/AsyncState";
import { ConfirmDialog, Field } from "../ui/Overlay";
import RunBadge from "./RunBadge";
import YamlBlock from "./YamlBlock";
import { approvalBlocker, filterRuns, RUN_FILTERS, runStatus } from "./playbookView";
import { cardClass, dangerButton, inputClass, primaryButton, secondaryButton } from "../ui/styles";
import { useAction } from "../../hooks/useAction";

export default function RunsPanel({ data, clusterId, clusterName, userId, canEdit, canRun, selectedId, onSelect, refetch }) {
  const [filter, setFilter] = useState("all");
  const visible = filterRuns(data.runs, filter);
  const selected = visible.find((run) => run.id === selectedId) ?? visible[0];

  if (!data.runs.length) {
    return <div className={cardClass}><EmptyState icon={History} title="No runs yet" hint="Run a playbook or link one to an incident type. Requests show up here for approval." /></div>;
  }

  return (
    <div className="space-y-4">
      <div role="group" aria-label="Filter runs" className="flex flex-wrap gap-2">
        {RUN_FILTERS.map(({ id, label }) => (
          <button key={id} type="button" aria-pressed={filter === id} onClick={() => setFilter(id)}
            className={`rounded-full border px-3 py-1.5 text-xs font-semibold transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 ${filter === id ? "border-blue-600 bg-blue-50 text-blue-700" : "border-gray-200 bg-white text-gray-600 hover:bg-gray-50"}`}>
            {label} <span className="ml-1 font-medium tabular-nums">{filterRuns(data.runs, id).length}</span>
          </button>
        ))}
      </div>
      {!selected ? <p className={`${cardClass} p-8 text-center text-sm text-gray-500`}>No runs in this view.</p> : (
        <div className="grid gap-4 lg:grid-cols-[320px_minmax(0,1fr)] lg:items-start">
          <ul className={`${cardClass} max-h-72 divide-y divide-gray-100 overflow-y-auto lg:max-h-[calc(100vh-18rem)]`}>
            {visible.map((run) => (
              <li key={run.id}>
                <button type="button" aria-current={run.id === selected.id ? "true" : undefined} onClick={() => onSelect(run.id)}
                  className={`w-full space-y-2 px-4 py-3 text-left focus:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-blue-500 ${run.id === selected.id ? "bg-blue-50" : "hover:bg-gray-50"}`}>
                  <span className="block break-words text-sm font-semibold text-gray-900">{run.playbookSnapshot.name}</span>
                  <span className="flex flex-wrap items-center justify-between gap-2 text-xs text-gray-500"><RunBadge status={run.status} />{formatDate(run.createdAt)}</span>
                </button>
              </li>
            ))}
          </ul>
          <RunDetail key={selected.id} {...{ run: selected, data, clusterId, clusterName, userId, canEdit, canRun, refetch }} />
        </div>
      )}
    </div>
  );
}

function RunDetail({ run, data, clusterId, clusterName, userId, canEdit, canRun, refetch }) {
  const [dialog, setDialog] = useState(null);
  const [note, setNote] = useState("");
  const action = useAction(refetch);
  const name = run.playbookSnapshot.name;
  const pending = run.status === "pending_approval";
  const blocker = pending ? approvalBlocker(run, data.playbooks, data.runnerAvailable) : null;
  const cancellable = canRun && ["pending_approval", "queued", "running"].includes(run.status);
  const variables = Object.keys(run.variables ?? {});
  const target = run.target === clusterId ? clusterName : run.target;

  const open = (next) => { action.clearError(); setNote(""); setDialog(next); };
  const perform = async (request, success) => { if (await action.run(request, success)) setDialog(null); };
  const dialogProps = { busy: action.busy, error: action.error, onClose: () => setDialog(null) };

  return (
    <section aria-label={`Run of ${name}`} className={`${cardClass} min-w-0`}>
      <header className="space-y-4 border-b border-gray-100 p-5">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <h2 className="min-w-0 break-words text-base font-bold text-gray-900">{name}</h2>
          <RunBadge status={run.status} />
        </div>
        <dl className="grid grid-cols-2 gap-4 text-sm xl:grid-cols-4">
          <Detail label="Cluster">{target}</Detail>
          <Detail label="Environment">{run.environment}</Detail>
          <Detail label="Requested">{formatDate(run.createdAt)}</Detail>
          <Detail label="Requested by">{run.source === "incident" ? "Faultline" : run.requestedBy === userId ? "You" : "A teammate"}</Detail>
          {run.incidentId && <Detail label="Incident"><Link className="text-blue-700 hover:underline" to={`/incidents/${encodeURIComponent(run.incidentId)}`}>View incident</Link></Detail>}
          {variables.length > 0 && <Detail label="Variables set"><span className="break-all font-mono text-xs">{variables.join(", ")}</span></Detail>}
        </dl>
        {pending && <p className="text-sm text-gray-600">Review the playbook below before approving. This is the exact version that will run.</p>}
        {blocker && canRun && <p className="flex items-start gap-2 rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-sm text-amber-800"><AlertTriangle size={16} className="mt-0.5 shrink-0" aria-hidden="true" />{blocker}</p>}
        {run.status === "unknown" && <p className="text-sm text-gray-600">Faultline lost track of this run. Check the cluster, then record what happened.{canEdit ? "" : " An admin can do this."}</p>}
        <div className="flex flex-wrap gap-2 empty:hidden">
          {pending && canRun && <button type="button" className={primaryButton} disabled={Boolean(blocker)} onClick={() => open("approve")}>Approve run</button>}
          {cancellable && <button type="button" className={secondaryButton} onClick={() => open("cancel")}>{pending ? "Cancel request" : "Cancel run"}</button>}
          {run.status === "unknown" && canEdit && <>
            <button type="button" className={secondaryButton} onClick={() => open("succeeded")}>Mark succeeded</button>
            <button type="button" className={secondaryButton} onClick={() => open("failed")}>Mark failed</button>
          </>}
        </div>
      </header>
      <div className="space-y-6 p-5">
        {!pending && <RunProgress projectId={clusterId} runId={run.id} status={run.status} />}
        {run.output && <div><h3 className="mb-2 text-sm font-bold text-gray-900">Output</h3><pre tabIndex={0} aria-label="Run output" className="max-h-96 overflow-auto whitespace-pre-wrap break-words rounded-lg bg-gray-900 p-4 font-mono text-xs leading-5 text-gray-100">{run.output}</pre></div>}
        <div><h3 className="mb-2 text-sm font-bold text-gray-900">Playbook</h3><YamlBlock content={run.playbookSnapshot.content} /></div>
      </div>

      {dialog === "approve" && (
        <ConfirmDialog {...dialogProps} title={`Approve ${name}?`} confirmLabel={action.busy ? "Approving…" : "Approve run"} confirmClass={primaryButton} confirmDisabled={Boolean(blocker)}
          onConfirm={() => perform(() => approvePlaybookRun(clusterId, run.id), "Run approved")}>
          <p>It will be queued to run on <strong className="text-gray-900">{target}</strong> ({run.environment}) and may change workloads there.</p>
        </ConfirmDialog>
      )}
      {dialog === "cancel" && (
        <ConfirmDialog {...dialogProps} title={`Cancel ${name}?`} confirmLabel={action.busy ? "Cancelling…" : pending ? "Cancel request" : "Cancel run"} confirmClass={dangerButton} confirmDisabled={!cancellable}
          onConfirm={() => perform(() => cancelPlaybookRun(clusterId, run.id), "Cancellation requested")}>
          <p>{run.status === "running" ? "This run has started. Changes it already made to the cluster will stay." : "It has not started, so nothing on the cluster will change."}</p>
        </ConfirmDialog>
      )}
      {(dialog === "succeeded" || dialog === "failed") && (
        <ConfirmDialog {...dialogProps} title={`Mark this run as ${dialog}?`} confirmLabel={action.busy ? "Saving…" : `Mark ${dialog}`} confirmClass={primaryButton} confirmDisabled={note.trim().length < 10}
          onConfirm={() => perform(() => reconcilePlaybookRun(clusterId, run.id, { status: dialog, note: note.trim() }), "Outcome recorded")}>
          <Field label="What did you see on the cluster?" hint="At least 10 characters. Saved with the run.">
            <textarea className={`${inputClass} min-h-24`} maxLength={2000} value={note} onChange={(event) => setNote(event.target.value)} />
          </Field>
        </ConfirmDialog>
      )}
    </section>
  );
}

function RunProgress({ projectId, runId, status }) {
  const active = runStatus(status).group === "active";
  const events = useApiResource(({ signal }) => getPlaybookRunEvents(projectId, runId, 0, { signal }), [projectId, runId, status], { pollMs: 2000, paused: !active });
  return (
    <div>
      <h3 className="mb-2 text-sm font-bold text-gray-900">Progress</h3>
      {events.error && <p role="alert" className="mb-2 text-sm text-red-700">{events.error.message} <button type="button" className="font-semibold underline" onClick={events.refetch}>Retry</button></p>}
      {events.data?.length ? (
        <ol className="max-h-64 space-y-2 overflow-y-auto border-l-2 border-gray-200 pl-4 text-sm">
          {events.data.map((item) => <li key={item.sequence} className="flex gap-3"><time dateTime={item.createdAt} className="shrink-0 text-xs leading-5 tabular-nums text-gray-500">{new Date(item.createdAt).toLocaleTimeString()}</time><span className="min-w-0 break-words text-gray-700">{item.message}</span></li>)}
        </ol>
      ) : !events.error && <p className="text-sm text-gray-500">{events.loading ? "Loading progress…" : active ? "Waiting for the worker to report." : "No progress was recorded."}</p>}
    </div>
  );
}

function Detail({ label, children }) {
  return <div className="min-w-0"><dt className="text-xs text-gray-500">{label}</dt><dd className="mt-0.5 break-words font-semibold text-gray-800">{children}</dd></div>;
}

const formatDate = (value) => new Date(value).toLocaleString(undefined, { dateStyle: "medium", timeStyle: "short" });
