import { useState } from "react";
import { GitBranch, Plus, RefreshCw, Trash2 } from "lucide-react";
import { Link, useSearchParams } from "react-router-dom";
import { getCodeActivity, getCodeRepositories, removeCodeRepository, syncCodeRepository } from "../api/endpoints";
import { useAuth } from "../auth/AuthContext";
import CodeGraphExplorer from "../components/code/CodeGraphExplorer";
import ConnectRepository from "../components/code/ConnectRepository";
import DeliveryActivity from "../components/code/DeliveryActivity";
import TopBar from "../components/layout/TopBar";
import { AsyncSection, EmptyState, StaleBanner } from "../components/ui/AsyncState";
import { ConfirmDialog, ErrorNote } from "../components/ui/Overlay";
import { cardClass, dangerButton, iconButton, inputClass, primaryButton, secondaryButton } from "../components/ui/styles";
import { useProject } from "../context/useProject";
import { useAction } from "../hooks/useAction";
import { useApiResource } from "../hooks/useApiResource";
import { formatTimestamp } from "../api/adapters";

const TABS = [{ id: "map", label: "Code map" }, { id: "delivery", label: "Builds and deployments" }];

export default function CodeIntelligencePage() {
  const { activeProject } = useProject();
  const { isAdmin } = useAuth();
  const projectId = activeProject?.clusterId;
  const clusterName = activeProject?.name ?? projectId;
  const [params, setParams] = useSearchParams();
  const repositories = useApiResource(({ signal }) => getCodeRepositories(projectId, { signal }), [projectId], { enabled: Boolean(projectId), pollMs: 10000 });
  const { data, refetch } = repositories;
  const repo = data?.find((item) => item.id === params.get("repositoryId")) ?? data?.[0];
  const tab = params.get("tab") === "delivery" ? "delivery" : "map";
  // GitHub sends the user back here with ?grant= once they have signed in.
  const [dialog, setDialog] = useState(() => (params.has("grant") ? "connect" : null));
  const sync = useAction(refetch);
  const remove = useAction(refetch);

  const go = (changes, options) => setParams((current) => {
    const next = new URLSearchParams(current);
    for (const [name, value] of Object.entries({ grant: "", projectId: "", ...changes })) {
      if (value) next.set(name, value);
      else next.delete(name);
    }
    return next;
  }, options);
  const closeDialog = () => { setDialog(null); if (params.has("grant")) go({}, { replace: true }); };

  return (
    <div className="flex min-w-0 flex-1 flex-col">
      <TopBar inCluster breadcrumbs={["Code Intelligence"]} />
      <main className="flex-1 space-y-5 p-4 sm:p-6">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="min-w-0">
            <h1 className="text-xl font-bold text-gray-900">Code Intelligence</h1>
            <p className="mt-1 break-words text-sm text-gray-500">{projectId ? `See how the code behind ${clusterName} fits together.` : "See how the code behind a cluster fits together."}</p>
          </div>
          {isAdmin && data?.length > 0 && <button type="button" className={secondaryButton} onClick={() => setDialog("connect")}><Plus size={16} /> Connect repository</button>}
        </div>

        {!projectId ? (
          <div className={`${cardClass} p-10 text-center`}>
            <p className="text-sm text-gray-600">Select a cluster to see its code.</p>
            <Link to="/clusters" className={`${primaryButton} mt-4`}>Choose a cluster</Link>
          </div>
        ) : (
          <AsyncSection loading={repositories.loading} error={repositories.error} data={data} onRetry={refetch} loadingLabel="Loading repositories…">
            <StaleBanner error={repositories.error} onRetry={refetch} />
            {!repo ? (
              <div className={`${cardClass} pb-12`}>
                <EmptyState icon={GitBranch} title="No repositories connected" hint="Connect the GitHub repository behind a workload to map its code and link incidents to source." className="pb-5" />
                {isAdmin && <div className="flex justify-center"><button type="button" className={primaryButton} onClick={() => setDialog("connect")}><Plus size={16} /> Connect repository</button></div>}
              </div>
            ) : <>
              <div className="flex flex-wrap items-center gap-x-4 gap-y-3">
                <select aria-label="Repository" className={`${inputClass} max-w-full font-semibold sm:!w-auto`} value={repo.id} onChange={(event) => go({ repositoryId: event.target.value, focus: "" })}>
                  {data.map((item) => <option key={item.id} value={item.id}>{item.owner}/{item.name} ({item.workload}, {item.environment})</option>)}
                </select>
                <SyncState repository={repo} />
                {isAdmin && <div className="flex items-center gap-1 sm:ml-auto">
                  <button type="button" className={secondaryButton} disabled={sync.busy} onClick={() => sync.run(() => syncCodeRepository(projectId, repo.id), "Sync started")}><RefreshCw size={14} className={sync.busy ? "animate-spin" : ""} /> Sync</button>
                  <button type="button" className={iconButton} aria-label={`Remove ${repo.owner}/${repo.name}`} title="Remove repository" onClick={() => { remove.clearError(); setDialog("remove"); }}><Trash2 size={16} /></button>
                </div>}
              </div>
              <ErrorNote message={sync.error} />
              {repo.job?.status === "failed" && <ErrorNote message={`The last sync failed: ${repo.job.error ?? "unknown error"}.${repo.snapshot ? " The map shows the last commit that worked." : ""}`} />}
              <nav aria-label="Code sections" className="flex gap-6 border-b border-gray-200">
                {TABS.map(({ id, label }) => (
                  <button key={id} type="button" aria-current={tab === id ? "page" : undefined} onClick={() => go({ tab: id === "map" ? "" : id })}
                    className={`whitespace-nowrap border-b-2 px-1 pb-3 pt-1 text-sm font-semibold focus:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-blue-500 ${tab === id ? "border-blue-600 text-blue-700" : "border-transparent text-gray-500 hover:text-gray-800"}`}>{label}</button>
                ))}
              </nav>
              {tab === "map"
                ? <CodeGraphExplorer key={repo.id} projectId={projectId} repository={repo} selectedId={params.get("focus") ?? ""} onSelect={(id) => { if (id !== (params.get("focus") ?? "")) go({ focus: id }); }} />
                : <Delivery key={repo.id} projectId={projectId} repositoryId={repo.id} />}
            </>}
          </AsyncSection>
        )}
        {projectId && isAdmin && dialog === "connect" && (
          <ConnectRepository projectId={projectId} clusterName={clusterName} refetch={refetch} onClose={closeDialog}
            onConnected={(created) => { setDialog(null); go({ repositoryId: created.id, focus: "", tab: "" }, { replace: true }); }} />
        )}
        {repo && dialog === "remove" && (
          <ConfirmDialog title={`Remove ${repo.owner}/${repo.name}?`} confirmLabel={remove.busy ? "Removing…" : "Remove"} confirmClass={dangerButton} busy={remove.busy} error={remove.error} onClose={closeDialog}
            onConfirm={async () => { if (await remove.run(() => removeCodeRepository(projectId, repo.id), "Repository removed")) { setDialog(null); go({ repositoryId: "", focus: "" }, { replace: true }); } }}>
            <p>Faultline will drop its code map and stop linking {repo.workload} incidents to this repository. Nothing changes on GitHub.</p>
          </ConfirmDialog>
        )}
      </main>
    </div>
  );
}

function SyncState({ repository: { job, snapshot } }) {
  const indexing = job?.status === "queued" || job?.status === "running";
  const [dot, label] = indexing ? ["bg-blue-500 animate-pulse", job.status === "queued" ? "Sync queued" : "Reading code…"]
    : job?.status === "failed" ? ["bg-red-500", "Sync failed"]
      : snapshot ? ["bg-green-500", `Synced ${formatTimestamp(snapshot.indexedAt)}`]
        : ["bg-gray-400", "Not synced yet"];
  return <span className="inline-flex items-center gap-2 text-sm text-gray-600"><span className={`h-2 w-2 rounded-full ${dot}`} aria-hidden="true" />{label}</span>;
}

function Delivery({ projectId, repositoryId }) {
  const activity = useApiResource(({ signal }) => getCodeActivity(projectId, repositoryId, { signal }), [projectId, repositoryId], { pollMs: 15000 });
  return (
    <AsyncSection loading={activity.loading} error={activity.error} data={activity.data} onRetry={activity.refetch} loadingLabel="Loading builds…">
      <StaleBanner error={activity.error} onRetry={activity.refetch} />
      {activity.data && <DeliveryActivity activity={activity.data} />}
    </AsyncSection>
  );
}
