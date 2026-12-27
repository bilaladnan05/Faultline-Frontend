import { useState } from "react";
import { useSearchParams } from "react-router-dom";
import { GitBranch, RefreshCw, Trash2 } from "lucide-react";
import { useAuth } from "../auth/AuthContext";
import { useProject } from "../context/useProject";
import { incidentWorkloadOptions } from "../api/adapters";
import {
  connectCodeRepository, disconnectCodeConnection, getAvailableCodeRepositories, getCodeActivity, getCodeConfig,
  getCodeConnection,
  getCodeGrant, getCodeGraph, getCodeRepositories, listIncidents, removeCodeRepository,
  startCodeAuthorization, syncCodeRepository,
} from "../api/endpoints";
import CodeGraphExplorer from "../components/code/CodeGraphExplorer";
import TopBar from "../components/layout/TopBar";
import { AsyncSection } from "../components/ui/AsyncState";
import { useApiResource } from "../hooks/useApiResource";

export default function CodeIntelligencePage() {
  const { activeProject } = useProject();
  const { isAdmin } = useAuth();
  const projectId = activeProject?.clusterId;
  const [urlParams] = useSearchParams();
  const [selectedId, setSelectedId] = useState(urlParams.get("repositoryId") ?? "");
  const [search, setSearch] = useState("");
  const [kind, setKind] = useState("");
  const [focus, setFocus] = useState(urlParams.get("focus") ?? "");
  const [message, setMessage] = useState(null);
  const [busy, setBusy] = useState(false);
  const config = useApiResource(({ signal }) => getCodeConfig(projectId, { signal }), [projectId], { enabled: Boolean(projectId) });
  const incidents = useApiResource(({ signal }) => listIncidents({ cluster: projectId }, { signal }), [projectId], { enabled: Boolean(projectId && isAdmin) });
  const repositories = useApiResource(({ signal }) => getCodeRepositories(projectId, { signal }), [projectId], { enabled: Boolean(projectId), pollMs: 10000 });
  const repo = repositories.data?.find((item) => item.id === selectedId) ?? repositories.data?.[0];
  const graph = useApiResource(({ signal }) => getCodeGraph(projectId, repo.id, { kind, search, focus, limit: 80 }, { signal }),
    [projectId, repo?.id, kind, search, focus], { enabled: Boolean(projectId && repo?.id), pollMs: 15000 });
  const activity = useApiResource(({ signal }) => getCodeActivity(projectId, repo.id, { signal }),
    [projectId, repo?.id], { enabled: Boolean(projectId && repo?.id), pollMs: 15000 });

  const mutate = async (action) => {
    setBusy(true); setMessage(null);
    try { await action(); await Promise.all([repositories.refetch(), graph.refetch(), activity.refetch()]); }
    catch (error) { setMessage({ error: true, text: error.message }); }
    finally { setBusy(false); }
  };

  return <div className="flex flex-col flex-1">
    <TopBar breadcrumbs={["Code intelligence"]} />
    <main className="flex-1 overflow-y-auto p-6 space-y-5">
      <div><h1 className="text-xl font-bold text-gray-900">Code intelligence</h1><p className="text-sm text-gray-500 mt-1">Explore source dependencies and actual delivery activity for the selected cluster.</p></div>
      {!projectId ? <p className="rounded-xl bg-white border p-5 text-sm text-gray-600">Select a cluster to view its repositories.</p> : <>
        {isAdmin && <RepositoryConnection key={projectId} projectId={projectId} config={config} workloadOptions={incidentWorkloadOptions(incidents.data ?? [])} workloadError={incidents.error} busy={busy} onConnect={(input) => mutate(async () => {
          const connected = await connectCodeRepository(projectId, input);
          setMessage(connected.syncStatus === "failed"
            ? { error: true, text: `Repository connected, but initial sync failed: ${connected.syncError}` }
            : { text: "Repository connected. Indexing is queued." });
        })} />}
        {message && <p role="status" className={`rounded-lg px-4 py-2 text-sm ${message.error ? "bg-red-50 text-red-700" : "bg-green-50 text-green-700"}`}>{message.text}</p>}
        <AsyncSection {...repositories} data={repositories.data} onRetry={repositories.refetch}>
          {repositories.data?.length ? <>
            <div className="flex flex-wrap items-center gap-3 rounded-xl border border-gray-200 bg-white p-4">
              <label className="text-sm font-semibold text-gray-700">Repository
                <select value={repo?.id ?? ""} onChange={(event) => { setSelectedId(event.target.value); setFocus(""); }} className="ml-2 rounded-lg border px-2 py-1.5 font-normal">
                  {repositories.data.map((item) => <option key={item.id} value={item.id}>{item.owner}/{item.name} · {item.workload}</option>)}
                </select>
              </label>
              {repo && <span className="text-xs text-gray-500">{repo.environment} · latest index {repo.snapshot?.sha.slice(0, 12) ?? "pending"} · sync {repo.job?.status ?? "not queued"}</span>}
              {isAdmin && repo && <div className="ml-auto flex gap-2">
                <button type="button" disabled={busy} onClick={() => mutate(async () => { await syncCodeRepository(projectId, repo.id); setMessage({ text: "Sync queued." }); })} className="flex items-center gap-1 rounded-lg border px-3 py-1.5 text-xs font-semibold text-blue-700"><RefreshCw size={13} />Sync</button>
                <button type="button" disabled={busy} onClick={() => mutate(async () => { await removeCodeRepository(projectId, repo.id); setSelectedId(""); setMessage({ text: "Repository access removed." }); })} className="flex items-center gap-1 rounded-lg border px-3 py-1.5 text-xs font-semibold text-red-700"><Trash2 size={13} />Remove</button>
              </div>}
            </div>
            {repo?.job?.status === "failed" && <p role="alert" className="rounded-lg bg-red-50 px-4 py-2 text-sm text-red-700">Repository sync failed: {repo.job.error ?? "Unknown error"}. Retry with Sync.</p>}
            <section className="rounded-xl border border-gray-200 bg-white p-5 shadow-sm">
              <h2 className="text-lg font-bold text-gray-900">Code knowledge graph</h2>
              <p className="text-xs text-gray-500 mt-1">A bounded view of the selected commit. Search or select an entity to inspect its dependencies.</p>
              <div className="mt-4 flex flex-wrap gap-2">
                <input aria-label="Search code graph" value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Search entities or paths" className="rounded-lg border px-3 py-2 text-sm" />
                <select aria-label="Filter code entity type" value={kind} onChange={(event) => setKind(event.target.value)} className="rounded-lg border px-3 py-2 text-sm">
                  <option value="">All entities</option>{["module", "file", "class", "function", "method", "external"].map((value) => <option key={value} value={value}>{value}</option>)}
                </select>
                {focus && <button type="button" onClick={() => setFocus("")} className="text-sm text-blue-600 hover:underline">Clear focus</button>}
              </div>
              <AsyncSection {...graph} data={graph.data} onRetry={graph.refetch}><CodeGraphExplorer graph={graph.data} repository={repo} onFocus={setFocus} onClearFocus={() => setFocus("")} /></AsyncSection>
            </section>
            <section className="rounded-xl border border-gray-200 bg-white p-5 shadow-sm">
              <h2 className="text-lg font-bold text-gray-900">CI/CD activity</h2>
              <p className="text-xs text-gray-500 mt-1">A successful build does not establish a production deployment. Deployment records appear separately below.</p>
              <AsyncSection {...activity} data={activity.data} onRetry={activity.refetch}><PipelineActivity activity={activity.data} /></AsyncSection>
            </section>
          </> : <p className="rounded-xl border bg-white p-5 text-sm text-gray-500">No repositories connected to this cluster.</p>}
        </AsyncSection>
      </>}
    </main>
  </div>;
}

function RepositoryConnection({ projectId, config, workloadOptions, workloadError, busy, onConnect }) {
  const [installationId, setInstallationId] = useState("");
  const [repositoryId, setRepositoryId] = useState("");
  const [authorizationError, setAuthorizationError] = useState("");
  const [workload, setWorkload] = useState("");
  const [manualWorkload, setManualWorkload] = useState(false);
  const [environment, setEnvironment] = useState("production");
  const [disconnecting, setDisconnecting] = useState(false);
  const connection = useApiResource(({ signal }) => getCodeConnection(projectId, { signal }),
    [projectId], { enabled: Boolean(projectId) });
  const grantId = connection.data?.grantId ?? "";
  const grant = useApiResource(({ signal }) => getCodeGrant(projectId, grantId, { signal }),
    [projectId, grantId], { enabled: Boolean(projectId && grantId) });
  const available = useApiResource(({ signal }) => getAvailableCodeRepositories(projectId, installationId, grantId, { signal }),
    [projectId, installationId, grantId], { enabled: Boolean(projectId && grantId && /^\d+$/.test(installationId)) });
  const authorize = async () => {
    setAuthorizationError("");
    try {
      const result = await startCodeAuthorization(projectId);
      window.location.assign(result.authorizeUrl);
    } catch (error) { setAuthorizationError(error.message); }
  };
  const disconnect = async () => {
    setAuthorizationError("");
    setDisconnecting(true);
    try {
      await disconnectCodeConnection(projectId);
      setInstallationId("");
      setRepositoryId("");
      await connection.refetch();
    } catch (error) { setAuthorizationError(error.message); }
    finally { setDisconnecting(false); }
  };
  return <section className="rounded-xl border border-gray-200 bg-white p-5 shadow-sm space-y-3">
    <h2 className="flex items-center gap-2 font-bold text-gray-900"><GitBranch size={17} />Connect GitHub repository</h2>
    {config.data?.configured ? <a href={config.data.installUrl} target="_blank" rel="noreferrer" className="text-sm text-blue-700 underline">Install the Faultline GitHub App</a> : <p className="text-sm text-amber-700">GitHub App configuration is unavailable on the API.</p>}
    <p className="text-xs text-gray-500">Install the App, then connect your GitHub account to select repositories you can access. Your connection is saved for this cluster. Choose the incident workload that actually runs this repository's code.</p>
    <div className="flex flex-wrap items-center gap-2">
      {grantId && !grant.error && <span className="text-sm font-semibold text-green-700">GitHub account connected</span>}
      <button type="button" disabled={busy || disconnecting || connection.loading || !config.data?.configured} onClick={() => void authorize()} className="rounded-lg border px-3 py-2 text-sm font-semibold text-blue-700 disabled:text-gray-400">{grantId ? "Reconnect GitHub" : "Connect GitHub account"}</button>
      {grantId && <button type="button" disabled={busy || disconnecting} onClick={() => void disconnect()} className="rounded-lg border px-3 py-2 text-sm font-semibold text-gray-700 disabled:text-gray-400">Disconnect</button>}
    </div>
    {connection.error && <p role="alert" className="text-xs text-red-700">{connection.error.message}</p>}
    {authorizationError && <p role="alert" className="text-xs text-red-700">{authorizationError}</p>}
    {grantId && grant.error && <p role="alert" className="text-xs text-red-700">{grant.error.message}</p>}
    <div className="grid gap-2 sm:grid-cols-4">
      <select aria-label="GitHub installation" value={installationId} onChange={(event) => { setInstallationId(event.target.value); setRepositoryId(""); }} className="rounded-lg border px-3 py-2 text-sm">
        <option value="">Select installation</option>{(grantId ? grant.data ?? [] : []).map((item) => <option key={item.installationId} value={item.installationId}>{item.installationId}</option>)}
      </select>
      <select aria-label="GitHub repository" value={repositoryId} onChange={(event) => setRepositoryId(event.target.value)} className="rounded-lg border px-3 py-2 text-sm">
        <option value="">Select repository</option>{(grantId && installationId ? available.data ?? [] : []).map((repo) => <option key={repo.id} value={repo.id}>{repo.fullName}</option>)}
      </select>
      <div>
        <select aria-label="Mapped workload" value={manualWorkload ? "$manual" : workload} onChange={(event) => {
          setManualWorkload(event.target.value === "$manual");
          setWorkload(event.target.value === "$manual" ? "" : event.target.value);
        }} className="w-full rounded-lg border px-3 py-2 text-sm">
          <option value="">Select incident workload</option>
          {workloadOptions.map((name) => <option key={name} value={name}>{name}</option>)}
          <option value="$manual">Enter another workload…</option>
        </select>
        {manualWorkload && <input aria-label="Workload name" value={workload} onChange={(event) => setWorkload(event.target.value)} placeholder="Kubernetes workload name" className="mt-2 w-full rounded-lg border px-3 py-2 text-sm" />}
        {workloadError && <p role="alert" className="mt-1 text-xs text-amber-700">Incident workloads unavailable. Enter a workload manually.</p>}
      </div>
      <input aria-label="Deployment environment" value={environment} onChange={(event) => setEnvironment(event.target.value)} placeholder="Environment" className="rounded-lg border px-3 py-2 text-sm" />
    </div>
    {available.error && <p role="alert" className="text-xs text-red-700">{available.error.message}</p>}
    <button type="button" disabled={busy || !grantId || !repositoryId || !workload || !environment} onClick={() => onConnect({ installationId: Number(installationId), githubRepositoryId: Number(repositoryId), workload, environment, grantId })} className="rounded-lg bg-blue-600 px-4 py-2 text-sm font-semibold text-white disabled:bg-gray-300">Connect repository</button>
  </section>;
}

export function PipelineActivity({ activity }) {
  const runs = activity?.runs ?? [];
  const deployments = activity?.deployments ?? [];
  return <div className="mt-4 grid gap-5 lg:grid-cols-2">
    <div><h3 className="text-sm font-semibold text-gray-800">Workflow runs</h3>
      {runs.length ? <ul className="mt-2 space-y-2">{runs.map((run) => <li key={`${run.id}:${run.attempt}`} className="rounded-lg border bg-gray-50 p-3 text-xs">
        <div className="flex justify-between gap-2"><a href={run.url} target="_blank" rel="noreferrer" className="font-semibold text-blue-700 hover:underline">{run.name} · attempt {run.attempt}</a><span>{run.conclusion ?? run.status}</span></div>
        <p className="mt-1 text-gray-500">{run.headSha.slice(0, 12)} · {run.commit?.message ?? "Commit details unavailable"} · {run.commit?.author ?? "Unknown author"}</p>
        <ol aria-label={`${run.name} execution stages`} className="mt-3 flex gap-2 overflow-x-auto pb-1">{run.jobs.map((job) => <li key={job.id} className="min-w-32 rounded-md border border-gray-200 bg-white px-2 py-2">
          <span className="block font-semibold text-gray-800">{job.name}</span><span className="block mt-1 text-gray-500">{job.conclusion ?? job.status}</span>
        </li>)}</ol>
      </li>)}</ul> : <p className="mt-2 text-xs text-gray-500">No workflow runs available.</p>}
    </div>
    <div><h3 className="text-sm font-semibold text-gray-800">Deployment evidence</h3>
      {deployments.length ? <ul className="mt-2 space-y-2">{deployments.map((deployment) => <li key={deployment.id} className="rounded-lg border bg-gray-50 p-3 text-xs">
        <div className="flex justify-between gap-2"><span className="font-semibold">{deployment.environment}</span><span>{deployment.state}</span></div>
        <p className="mt-1 text-gray-500">{deployment.sha.slice(0, 12)} · {new Date(deployment.deployedAt).toLocaleString()}</p>
        {deployment.url && <a href={deployment.url} target="_blank" rel="noreferrer" className="text-blue-700 hover:underline">View deployment</a>}
      </li>)}</ul> : <p className="mt-2 text-xs text-gray-500">No deployment evidence available. Build success alone cannot identify deployed code.</p>}
    </div>
  </div>;
}
