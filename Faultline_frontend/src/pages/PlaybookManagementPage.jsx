import { useState } from "react";
import { Plus } from "lucide-react";
import { Link, useSearchParams } from "react-router-dom";
import { deleteIncidentType, deletePlaybook, getPlaybookOverview } from "../api/endpoints";
import { useAuth } from "../auth/AuthContext";
import { PERMISSIONS } from "../auth/roles";
import TopBar from "../components/layout/TopBar";
import { ConfirmDialog } from "../components/ui/Overlay";
import PlaybookEditor from "../components/playbooks/PlaybookEditor";
import PlaybookLibrary from "../components/playbooks/PlaybookLibrary";
import RunRequest from "../components/playbooks/RunRequest";
import RunsPanel from "../components/playbooks/RunsPanel";
import TriggerEditor from "../components/playbooks/TriggerEditor";
import { IncidentTypeEditor, TriggersPanel } from "../components/playbooks/TriggersPanel";
import { filterRuns } from "../components/playbooks/playbookView";
import { cardClass, dangerButton, primaryButton } from "../components/ui/styles";
import { useAction } from "../hooks/useAction";
import { AsyncSection, StaleBanner } from "../components/ui/AsyncState";
import { useProject } from "../context/useProject";
import { useApiResource } from "../hooks/useApiResource";

const TABS = [
  { id: "playbooks", label: "Playbooks" },
  { id: "runs", label: "Runs" },
  { id: "triggers", label: "Incident triggers" },
];

export default function PlaybookManagementPage() {
  const { activeProject } = useProject();
  const { can, user } = useAuth();
  const clusterId = activeProject?.clusterId;
  const clusterName = activeProject?.name ?? clusterId;
  const canEdit = can(PERMISSIONS.PROJECT_EDIT);
  const canRun = can(PERMISSIONS.REMEDIATION_ACT);
  const [params, setParams] = useSearchParams();
  const tab = TABS.some(({ id }) => id === params.get("tab")) ? params.get("tab") : "playbooks";
  const [panel, setPanel] = useState(null);
  const overview = useApiResource(({ signal }) => getPlaybookOverview(clusterId, { signal }), [clusterId],
    { enabled: Boolean(clusterId), pollMs: 10000 });
  const { data, refetch } = overview;

  const close = () => setPanel(null);
  const openRun = (id) => { setPanel(null); setParams({ tab: "runs", run: id }); };
  const open = (kind) => (item) => setPanel({ kind, item });
  const shared = { clusterId, clusterName, refetch };
  const needsAction = data ? filterRuns(data.runs, "approval").length : 0;

  return (
    <div className="flex min-w-0 flex-1 flex-col">
      <TopBar inCluster breadcrumbs={["Ansible Playbooks"]} />
      <main className="flex-1 space-y-5 p-4 sm:p-6">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="min-w-0">
            <h1 className="text-xl font-bold text-gray-900">Ansible Playbooks</h1>
            <p className="mt-1 break-words text-sm text-gray-500">{clusterId ? `Fix problems on ${clusterName} with reviewed, approved steps.` : "Fix cluster problems with reviewed, approved steps."}</p>
          </div>
          {data && (
            <div className="flex flex-wrap items-center gap-4">
              <span className="inline-flex items-center gap-2 text-sm text-gray-600">
                <span className={`h-2 w-2 rounded-full ${data.runnerAvailable ? "bg-green-500" : "bg-amber-500"}`} aria-hidden="true" />
                {data.runnerAvailable ? "Worker online" : "Worker offline"}
              </span>
              {canEdit && data.playbooks.length > 0 && <button type="button" className={primaryButton} onClick={() => open("playbook")()}><Plus size={16} /> New playbook</button>}
            </div>
          )}
        </div>

        {!clusterId ? (
          <div className={`${cardClass} p-10 text-center`}>
            <p className="text-sm text-gray-600">Select a cluster to see its playbooks.</p>
            <Link to="/clusters" className={`${primaryButton} mt-4`}>Choose a cluster</Link>
          </div>
        ) : (
          <AsyncSection loading={overview.loading} error={overview.error} data={data} onRetry={refetch} loadingLabel="Loading playbooks…">
            {data && <>
              <StaleBanner error={overview.error} onRetry={refetch} />
              <nav aria-label="Playbook sections" className="flex gap-6 overflow-x-auto border-b border-gray-200">
                {TABS.map(({ id, label }) => (
                  <button key={id} type="button" aria-current={tab === id ? "page" : undefined} onClick={() => setParams(id === "playbooks" ? {} : { tab: id })}
                    className={`inline-flex items-center gap-2 whitespace-nowrap border-b-2 px-1 pb-3 pt-1 text-sm font-semibold focus:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-blue-500 ${tab === id ? "border-blue-600 text-blue-700" : "border-transparent text-gray-500 hover:text-gray-800"}`}>
                    {label}
                    {id === "runs" && needsAction > 0 && <span className="rounded-full bg-amber-100 px-2 py-0.5 text-xs text-amber-800">{needsAction}<span className="sr-only"> need action</span></span>}
                  </button>
                ))}
              </nav>
              {tab === "playbooks" && <PlaybookLibrary {...{ data, clusterId, canEdit, canRun }} onCreate={() => open("playbook")()} onEdit={open("playbook")} onRun={open("run")} onDelete={open("deletePlaybook")} onOpenRun={openRun} onTriggers={open("triggers")} />}
              {tab === "runs" && <RunsPanel {...shared} {...{ data, canEdit, canRun }} userId={user?.id} selectedId={params.get("run")} onSelect={(id) => setParams({ tab: "runs", run: id }, { replace: true })} />}
              {tab === "triggers" && <TriggersPanel {...{ data, clusterId, canEdit, refetch }} onCreate={() => open("type")()} onEdit={open("type")} onDelete={open("deleteType")} onTriggers={() => open("triggers")()} onCreatePlaybook={() => open("playbook")()} />}

              {panel?.kind === "playbook" && <PlaybookEditor {...shared} playbook={panel.item} syntaxCheckAvailable={data.syntaxCheckAvailable} onClose={close} />}
              {panel?.kind === "run" && <RunRequest {...shared} playbook={panel.item} onClose={close} onRequested={openRun} />}
              {panel?.kind === "triggers" && <TriggerEditor {...{ data, clusterId, refetch }} playbook={panel.item} onClose={close} />}
              {panel?.kind === "type" && <IncidentTypeEditor {...{ clusterId, refetch }} type={panel.item} onClose={close} />}
              {panel?.kind === "deletePlaybook" && <DeleteDialog item={panel.item} refetch={refetch} onClose={close} remove={() => deletePlaybook(clusterId, panel.item.id)} detail="It will also be unlinked from any incident types." />}
              {panel?.kind === "deleteType" && <DeleteDialog item={panel.item} refetch={refetch} onClose={close} remove={() => deleteIncidentType(clusterId, panel.item.id)} detail="Its playbooks stay, but matching incidents will no longer request them through this type." />}
            </>}
          </AsyncSection>
        )}
      </main>
    </div>
  );
}

function DeleteDialog({ item, detail, remove, refetch, onClose }) {
  const { busy, error, run } = useAction(refetch);
  return (
    <ConfirmDialog title={`Delete ${item.name}?`} confirmLabel={busy ? "Deleting…" : "Delete"} confirmClass={dangerButton} busy={busy} error={error} onClose={onClose}
      onConfirm={async () => { if (await run(remove, `${item.name} deleted`)) onClose(); }}>
      <p>{detail} This can’t be undone.</p>
    </ConfirmDialog>
  );
}
