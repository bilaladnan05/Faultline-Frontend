import { useRef, useState } from "react";
import { useAuth } from "../auth/AuthContext";
import { useProject } from "../context/useProject";
import { useApiResource } from "../hooks/useApiResource";
import { AsyncSection } from "../components/ui/AsyncState";
import TopBar from "../components/layout/TopBar";
import {
  approvePlaybookRun, cancelPlaybookRun, createIncidentType, createPlaybook, deleteIncidentType, deletePlaybook,
  getPlaybookOverview, getPlaybookRunEvents, reconcilePlaybookRun, requestPlaybookRun, setPlaybookMapping, updateIncidentType, updatePlaybook, validatePlaybook,
  INCIDENT_CLASSIFICATIONS,
} from "../api/endpoints";

const categories = ["networking", "resources", "storage", "application", "security", "infrastructure"];
const emptyType = { name: "", description: "", category: "application", classification: "" };
const emptyBook = { name: "", description: "", content: "- hosts: localhost\n  connection: local\n  gather_facts: false\n  tasks:\n    - name: Inspect namespace\n      kubernetes.core.k8s_info:\n        kind: Namespace\n        name: default\n", requiredVariables: "", allowedTargets: "", environment: "production" };
const field = "w-full rounded-lg border border-gray-300 bg-white px-3 py-2 text-sm focus:border-blue-500 focus:outline-none";
const button = "rounded-lg bg-blue-600 px-4 py-2 text-sm font-semibold text-white disabled:opacity-50";
const secondary = "rounded-lg border border-gray-300 px-3 py-2 text-sm font-medium text-gray-700 disabled:opacity-50";

export default function PlaybookManagementPage() {
  const { activeProject } = useProject();
  const { isAdmin } = useAuth();
  const projectId = activeProject?.clusterId;
  const overview = useApiResource(({ signal }) => getPlaybookOverview(projectId, { signal }), [projectId],
    { enabled: Boolean(projectId), pollMs: 10000 });
  const [typeDraft, setTypeDraft] = useState(emptyType);
  const [typeId, setTypeId] = useState("");
  const [bookDraft, setBookDraft] = useState(emptyBook);
  const [bookId, setBookId] = useState("");
  const [selectedBook, setSelectedBook] = useState("");
  const [variables, setVariables] = useState({});
  const [message, setMessage] = useState(null);
  const [busy, setBusy] = useState(false);
  const [selectedRun, setSelectedRun] = useState("");
  const runKey = useRef(null);
  const data = overview.data ?? { incidentTypes: [], playbooks: [], mappings: [], runs: [], runnerAvailable: false, syntaxCheckAvailable: false };
  const activeBook = data.playbooks.find((item) => item.id === selectedBook) ?? data.playbooks[0];
  const currentAllowed = bookDraft.allowedTargets.split(",").map((value) => value.trim()).includes(projectId);

  const mutate = async (action, success, onSuccess) => {
    setBusy(true); setMessage(null);
    try { await action(); await overview.refetch(); onSuccess?.(); setMessage({ text: success }); }
    catch (error) { setMessage({ error: true, text: error.message }); }
    finally { setBusy(false); }
  };
  const editType = (item) => { setTypeId(item.id); setTypeDraft({ name: item.name, description: item.description, category: item.category, classification: item.classification ?? "" }); };
  const editBook = (item) => { setBookId(item.id); setBookDraft({ ...item, requiredVariables: item.requiredVariables.join(", "), allowedTargets: item.allowedTargets.join(", ") }); };

  return <div className="flex flex-1 flex-col">
    <TopBar breadcrumbs={["Ansible playbooks"]} />
    <main className="flex-1 space-y-6 overflow-y-auto p-6">
      <div><h1 className="text-xl font-bold text-gray-900">Ansible playbooks</h1>
        <p className="mt-1 text-sm text-gray-500">Organize incident types, map remediation playbooks, and review execution requests for the selected cluster.</p>
        {projectId && <p className="mt-1 text-xs text-gray-500">Selected cluster: {activeProject?.name ?? projectId} · ID: {projectId}</p>}</div>
      {!projectId ? <p className="rounded-xl border bg-white p-5 text-sm text-gray-600">Select a cluster to manage its playbooks.</p> : <>
        {message && <p role={message.error ? "alert" : "status"} className={`rounded-lg p-3 text-sm ${message.error ? "bg-red-50 text-red-700" : "bg-green-50 text-green-700"}`}>{message.text}</p>}
        <AsyncSection {...overview} data={overview.data} onRetry={overview.refetch}>
          <div className="grid gap-6 xl:grid-cols-2">
            <section className="rounded-xl border bg-white p-5 shadow-sm">
              <h2 className="font-bold text-gray-900">Incident types</h2><p className="mt-1 text-xs text-gray-500">Custom types can follow a Faultline classification so investigation events propose mapped playbooks.</p>
              <ul className="mt-4 space-y-2">{data.incidentTypes.map((item) => <li key={item.id} className="flex items-start justify-between gap-3 rounded-lg border bg-gray-50 p-3 text-sm">
                <div><span className="font-semibold">{item.name}</span><span className="ml-2 rounded bg-blue-50 px-2 py-0.5 text-xs text-blue-700">{item.category}</span><p className="mt-1 text-xs text-gray-500">{item.description || item.classification || "No description"}</p></div>
                {isAdmin && <div className="flex gap-2"><button type="button" onClick={() => editType(item)} className="text-blue-700">Edit</button><button type="button" disabled={busy} onClick={() => { if (globalThis.confirm(`Delete ${item.name}?`)) mutate(() => deleteIncidentType(projectId, item.id), "Incident type removed."); }} className="text-red-700">Delete</button></div>}
              </li>)}</ul>
              {!data.incidentTypes.length && <p className="mt-4 text-sm text-gray-500">No incident types yet.</p>}
              {isAdmin && <form className="mt-5 grid gap-3" onSubmit={(event) => { event.preventDefault(); mutate(async () => {
                const input = { ...typeDraft, classification: typeDraft.classification || null };
                await (typeId ? updateIncidentType(projectId, typeId, input) : createIncidentType(projectId, input));
                setTypeId(""); setTypeDraft(emptyType);
              }, typeId ? "Incident type updated." : "Incident type added."); }}>
                <h3 className="text-sm font-semibold">{typeId ? "Edit incident type" : "Add incident type"}</h3>
                <input className={field} aria-label="Incident type name" placeholder="Incident type name" required maxLength={100} value={typeDraft.name} onChange={(event) => setTypeDraft({ ...typeDraft, name: event.target.value })} />
                <textarea className={field} aria-label="Incident type description" placeholder="Description" maxLength={1000} value={typeDraft.description} onChange={(event) => setTypeDraft({ ...typeDraft, description: event.target.value })} />
                <div className="grid gap-3 sm:grid-cols-2"><label className="text-xs font-semibold">Category<select className={`${field} mt-1`} value={typeDraft.category} onChange={(event) => setTypeDraft({ ...typeDraft, category: event.target.value })}>{categories.map((name) => <option key={name}>{name}</option>)}</select></label>
                  <label className="text-xs font-semibold">Faultline classification<select className={`${field} mt-1`} value={typeDraft.classification} onChange={(event) => setTypeDraft({ ...typeDraft, classification: event.target.value })}><option value="">Manual only</option>{INCIDENT_CLASSIFICATIONS.map((name) => <option key={name}>{name}</option>)}</select></label></div>
                <div className="flex gap-2"><button className={button} disabled={busy}>{typeId ? "Save type" : "Add type"}</button>{typeId && <button type="button" className={secondary} onClick={() => { setTypeId(""); setTypeDraft(emptyType); }}>Cancel</button>}</div>
              </form>}
            </section>

            <section className="rounded-xl border bg-white p-5 shadow-sm">
              <h2 className="font-bold text-gray-900">Playbook repository</h2><p className="mt-1 text-xs text-gray-500">Definitions are project-scoped. Target allowlists and required variables are checked for every request.</p>
              <ul className="mt-4 space-y-2">{data.playbooks.map((item) => <li key={item.id} className="flex items-start justify-between gap-3 rounded-lg border bg-gray-50 p-3 text-sm">
                <div className="min-w-0 flex-1"><span className="font-semibold">{item.name}</span><p className="mt-1 text-xs text-gray-500">{item.description || "No description"} · {item.environment} · {item.allowedTargets.length} allowed target(s)</p>
                  <details className="mt-2"><summary className="cursor-pointer text-xs font-semibold text-blue-700">Inspect parameters and YAML</summary>
                    <p className="mt-2 text-xs">Required variables: {item.requiredVariables.join(", ") || "none"}</p>
                    <p className="mt-1 text-xs">Allowed targets: {item.allowedTargets.join(", ") || "none"}</p>
                    <pre className="mt-2 max-h-48 overflow-auto whitespace-pre-wrap rounded bg-gray-900 p-2 text-xs text-white">{item.content}</pre>
                  </details></div>
                {isAdmin && <div className="flex gap-2"><button type="button" onClick={() => editBook(item)} className="text-blue-700">Inspect / edit</button><button type="button" disabled={busy} onClick={() => { if (globalThis.confirm(`Delete ${item.name}?`)) mutate(() => deletePlaybook(projectId, item.id), "Playbook removed."); }} className="text-red-700">Delete</button></div>}
              </li>)}</ul>
              {!data.playbooks.length && <p className="mt-4 text-sm text-gray-500">No playbooks in this project.</p>}
              {isAdmin && <form className="mt-5 grid gap-3" onSubmit={(event) => { event.preventDefault(); mutate(async () => {
                const input = { ...bookDraft, requiredVariables: bookDraft.requiredVariables.split(",").map((value) => value.trim()).filter(Boolean), allowedTargets: bookDraft.allowedTargets.split(",").map((value) => value.trim()).filter(Boolean) };
                await (bookId ? updatePlaybook(projectId, bookId, input) : createPlaybook(projectId, input));
                setBookId(""); setBookDraft(emptyBook);
              }, bookId ? "Playbook updated." : "Playbook added."); }}>
                <h3 className="text-sm font-semibold">{bookId ? "Inspect and edit playbook" : "Add playbook"}</h3>
                <input className={field} aria-label="Playbook name" placeholder="Playbook name" required maxLength={100} value={bookDraft.name} onChange={(event) => setBookDraft({ ...bookDraft, name: event.target.value })} />
                <input className={field} aria-label="Playbook description" placeholder="Description" maxLength={1000} value={bookDraft.description} onChange={(event) => setBookDraft({ ...bookDraft, description: event.target.value })} />
                <label className="text-xs font-semibold">Playbook YAML<textarea className={`${field} mt-1 min-h-48 font-mono`} value={bookDraft.content} onChange={(event) => setBookDraft({ ...bookDraft, content: event.target.value })} required /></label>
                <div className="grid gap-3 sm:grid-cols-2"><label className="text-xs font-semibold">Required variables (comma separated)<input className={`${field} mt-1`} value={bookDraft.requiredVariables} onChange={(event) => setBookDraft({ ...bookDraft, requiredVariables: event.target.value })} /></label>
                  <label className="text-xs font-semibold">Allowed target cluster<select className={`${field} mt-1`} value={currentAllowed ? projectId : ""} onChange={(event) => setBookDraft({ ...bookDraft, allowedTargets: event.target.value })}>
                    <option value="">No cluster selected</option><option value={projectId}>{activeProject?.name ?? projectId} ({projectId})</option>
                  </select></label></div>
                <label className="text-xs font-semibold">Environment<input className={`${field} mt-1`} value={bookDraft.environment} onChange={(event) => setBookDraft({ ...bookDraft, environment: event.target.value })} required /></label>
                <div className="flex flex-wrap gap-2"><button className={button} disabled={busy}>{bookId ? "Save playbook" : "Add playbook"}</button>
                  <button type="button" className={secondary} disabled={busy || !data.syntaxCheckAvailable} onClick={() => mutate(() => validatePlaybook(projectId, { ...bookDraft, requiredVariables: bookDraft.requiredVariables.split(",").map((value) => value.trim()).filter(Boolean), allowedTargets: bookDraft.allowedTargets.split(",").map((value) => value.trim()).filter(Boolean) }), "Ansible syntax check passed.")}>Validate syntax</button>
                  {bookId && <button type="button" className={secondary} onClick={() => { setBookId(""); setBookDraft(emptyBook); }}>Cancel</button>}</div>
                {!data.syntaxCheckAvailable && <p className="text-xs text-amber-700">Ansible syntax checking needs a configured runner. YAML structure is still checked on save.</p>}
              </form>}
            </section>
          </div>

          <section className="rounded-xl border bg-white p-5 shadow-sm"><h2 className="font-bold text-gray-900">Incident-to-playbook mapping</h2>
            <p className="mt-1 text-xs text-gray-500">A matching incident revision creates an approval request only when the playbook needs no input variables and allows this cluster.</p>
            {data.incidentTypes.length && data.playbooks.length ? <div className="mt-4 space-y-3">{data.incidentTypes.map((type) => <div key={type.id} className="flex flex-wrap items-center gap-3 border-b pb-3 text-sm"><span className="min-w-40 font-semibold">{type.name}</span>{data.playbooks.map((item) => {
              const checked = data.mappings.some((mapping) => mapping.incidentTypeId === type.id && mapping.playbookId === item.id);
              return <label key={item.id} className="inline-flex items-center gap-2"><input type="checkbox" disabled={!isAdmin || busy} checked={checked} onChange={(event) => mutate(() => setPlaybookMapping(projectId, { incidentTypeId: type.id, playbookId: item.id, enabled: event.target.checked }), "Mapping updated.")} />{item.name}</label>;
            })}</div>)}</div> : <p className="mt-3 text-sm text-gray-500">Add an incident type and playbook to create a mapping.</p>}
          </section>

          <div className="grid gap-6 xl:grid-cols-2">
            <section className="rounded-xl border bg-white p-5 shadow-sm"><h2 className="font-bold text-gray-900">Manual execution request</h2>
              <p className="mt-1 text-xs text-gray-500">Configure the target and variables, then submit for human approval.</p>
              {activeBook ? <form className="mt-4 grid gap-3" onSubmit={(event) => { event.preventDefault(); if (!globalThis.confirm(`Request ${activeBook.name} for cluster ${projectId} in ${activeBook.environment}?`)) return; const idempotencyKey = runKey.current ??= globalThis.crypto.randomUUID(); mutate(() => requestPlaybookRun(projectId, { playbookId: activeBook.id, target: projectId, environment: activeBook.environment, variables, confirmed: true }, { idempotencyKey }), "Run request created. Review it below before approval.", () => { runKey.current = null; }); }}>
                <label className="text-xs font-semibold">Playbook<select className={`${field} mt-1`} value={activeBook.id} onChange={(event) => { runKey.current = null; setSelectedBook(event.target.value); setVariables({}); }}>{data.playbooks.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}</select></label>
                <div className="rounded-lg bg-gray-50 p-3 text-xs text-gray-600">Target: {projectId} · Environment: {activeBook.environment}</div>
                {activeBook.requiredVariables.map((name) => <label key={name} className="text-xs font-semibold">{name}<input className={`${field} mt-1`} required value={variables[name] ?? ""} onChange={(event) => { runKey.current = null; setVariables({ ...variables, [name]: event.target.value }); }} /></label>)}
                <button className={button} disabled={busy || !activeBook.allowedTargets.includes(projectId)}>Request execution</button>
                {!activeBook.allowedTargets.includes(projectId) && <p className="text-xs text-amber-700">This cluster is not in the playbook target allowlist.</p>}
              </form> : <p className="mt-4 text-sm text-gray-500">Add a playbook to request a run.</p>}
            </section>
            <section className="rounded-xl border bg-white p-5 shadow-sm"><h2 className="font-bold text-gray-900">Execution requests</h2>
              <p className="mt-1 text-xs text-gray-500">{data.runnerAvailable ? "Worker available for approved runs." : "Worker unavailable. Approval and execution are disabled."}</p>
              <ul className="mt-4 space-y-2">{data.runs.map((run) => <li key={run.id} className="rounded-lg border bg-gray-50 p-3 text-sm">
                <div className="flex items-start justify-between gap-3"><span className="font-semibold">{run.playbookSnapshot.name}</span><span className="rounded bg-blue-50 px-2 py-0.5 text-xs text-blue-700">{run.status.replaceAll("_", " ")}</span></div>
                <p className="mt-1 text-xs text-gray-500">{run.source} · {run.target} · {new Date(run.createdAt).toLocaleString()}</p>
                {run.incidentId && <p className="mt-1 text-xs text-gray-500">Incident {run.incidentId}</p>}
                {run.output && <pre className="mt-2 max-h-32 overflow-auto whitespace-pre-wrap rounded bg-gray-900 p-2 text-xs text-white">{run.output}</pre>}
                <button type="button" className={`${secondary} mt-2`} onClick={() => setSelectedRun(run.id)}>View progress</button>
                {run.status === "pending_approval" && <><details className="mt-2"><summary className="cursor-pointer text-xs font-semibold">Review exact playbook snapshot</summary><pre className="mt-2 max-h-48 overflow-auto whitespace-pre-wrap rounded bg-gray-900 p-2 text-xs text-white">{run.playbookSnapshot.content}</pre></details><button type="button" disabled={busy || !data.runnerAvailable} className={`${secondary} mt-2`} onClick={() => { if (globalThis.confirm(`Approve ${run.playbookSnapshot.name} for cluster ${run.target}? Review the exact YAML snapshot first.`)) mutate(() => approvePlaybookRun(projectId, run.id), "Run approved and queued."); }}>Approve run</button></>}
                {["pending_approval", "queued", "running"].includes(run.status) && <button type="button" disabled={busy} className={`${secondary} ml-2 mt-2`} onClick={() => { if (globalThis.confirm(`Cancel ${run.playbookSnapshot.name}? An already-running change may have taken effect.`)) mutate(() => cancelPlaybookRun(projectId, run.id), "Cancellation requested."); }}>Cancel</button>}
                {run.status === "unknown" && isAdmin && <div className="mt-2 flex gap-2">{["succeeded", "failed"].map((status) => <button key={status} type="button" disabled={busy} className={secondary} onClick={() => { const note = globalThis.prompt(`Evidence that this run ${status}:`); if (note?.trim().length >= 10) mutate(() => reconcilePlaybookRun(projectId, run.id, { status, note }), "Outcome reconciled."); }}>Mark {status}</button>)}</div>}
              </li>)}</ul>
              {selectedRun && <RunProgress key={selectedRun} projectId={projectId} runId={selectedRun} />}
              {!data.runs.length && <p className="mt-4 text-sm text-gray-500">No execution requests yet.</p>}
            </section>
          </div>
        </AsyncSection>
      </>}
    </main>
  </div>;
}

function RunProgress({ projectId, runId }) {
  const events = useApiResource(({ signal }) => getPlaybookRunEvents(projectId, runId, 0, { signal }),
    [projectId, runId], { pollMs: 2000 });
  return <section className="mt-4 rounded-lg border p-3"><h3 className="text-sm font-semibold">Execution progress</h3>
    {events.error && <p className="text-xs text-red-700">{events.error.message}</p>}
    <ol className="mt-2 max-h-64 space-y-1 overflow-auto text-xs">{events.data?.map((item) => <li key={item.sequence}>{new Date(item.createdAt).toLocaleTimeString()} · {item.message}</li>)}</ol>
    {!events.data?.length && <p className="text-xs text-gray-500">No execution events yet.</p>}
  </section>;
}
