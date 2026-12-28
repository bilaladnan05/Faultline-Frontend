import { useState } from "react";
import { CheckCircle2, ExternalLink } from "lucide-react";
import { incidentWorkloadOptions } from "../../api/adapters";
import {
  connectCodeRepository, disconnectCodeConnection, getAvailableCodeRepositories, getCodeConfig, getCodeConnection,
  getCodeGrant, listIncidents, startCodeAuthorization,
} from "../../api/endpoints";
import { useAction } from "../../hooks/useAction";
import { useApiResource } from "../../hooks/useApiResource";
import { Drawer, ErrorNote, Field } from "../ui/Overlay";
import { inputClass, primaryButton, secondaryButton } from "../ui/styles";

const MANUAL = "$manual";

export default function ConnectRepository({ projectId, clusterName, refetch, onClose, onConnected }) {
  const [chosenInstallation, setChosenInstallation] = useState("");
  const [repositoryId, setRepositoryId] = useState("");
  const [workloadChoice, setWorkloadChoice] = useState("");
  const [typedWorkload, setTypedWorkload] = useState("");
  const [environment, setEnvironment] = useState("production");
  const [redirecting, setRedirecting] = useState(false);
  const [authorizationError, setAuthorizationError] = useState(null);

  const config = useApiResource(({ signal }) => getCodeConfig(projectId, { signal }), [projectId]);
  const connection = useApiResource(({ signal }) => getCodeConnection(projectId, { signal }), [projectId]);
  const incidents = useApiResource(({ signal }) => listIncidents({ cluster: projectId }, { signal }), [projectId]);
  const grantId = connection.data?.grantId ?? "";
  const grant = useApiResource(({ signal }) => getCodeGrant(projectId, grantId, { signal }), [projectId, grantId], { enabled: Boolean(grantId) });
  const installations = grantId ? grant.data ?? [] : [];
  const installationId = chosenInstallation || (installations.length === 1 ? String(installations[0].installationId) : "");
  const available = useApiResource(({ signal }) => getAvailableCodeRepositories(projectId, installationId, grantId, { signal }),
    [projectId, installationId, grantId], { enabled: Boolean(grantId && installationId) });
  const connect = useAction(refetch);
  const disconnect = useAction(connection.refetch);

  const connected = Boolean(grantId) && !grant.error;
  const configured = config.data?.configured;
  const workloads = incidentWorkloadOptions(incidents.data ?? []);
  const manual = workloadChoice === MANUAL || (!incidents.loading && !workloads.length);
  const workload = (manual ? typedWorkload : workloadChoice).trim();
  const ready = connected && repositoryId && workload && environment.trim();

  const authorize = async () => {
    setRedirecting(true);
    setAuthorizationError(null);
    try {
      window.location.assign((await startCodeAuthorization(projectId)).authorizeUrl);
    } catch (error) {
      setAuthorizationError(error.message);
      setRedirecting(false);
    }
  };

  const submit = async () => {
    let repository;
    const saved = await connect.run(async () => {
      repository = await connectCodeRepository(projectId, {
        installationId: Number(installationId), githubRepositoryId: Number(repositoryId), workload, environment: environment.trim(), grantId,
      });
    }, "Repository connected");
    if (saved) onConnected(repository);
  };

  return (
    <Drawer
      title="Connect a repository"
      subtitle={`For ${clusterName}`}
      onClose={onClose}
      onSubmit={submit}
      footer={(
        <div className="flex justify-end gap-2">
          <button type="button" className={secondaryButton} onClick={onClose}>Cancel</button>
          <button type="submit" className={primaryButton} disabled={connect.busy || !ready}>{connect.busy ? "Connecting…" : "Connect repository"}</button>
        </div>
      )}
    >
      <ErrorNote message={connect.error} />
      <section className="space-y-3 rounded-lg border border-gray-200 p-4">
        <h3 className="text-sm font-bold text-gray-900">GitHub account</h3>
        {connected
          ? <p className="flex items-center gap-2 text-sm text-green-700"><CheckCircle2 size={16} /> Connected</p>
          : <p className="text-sm leading-6 text-gray-600">{connection.loading ? "Checking your connection…" : "Install the Faultline app on GitHub, then sign in to choose from the repositories you can access."}</p>}
        {config.data && !configured && <p className="text-sm text-amber-700">GitHub isn’t set up on this Faultline server yet.</p>}
        <ErrorNote message={config.error?.message ?? connection.error?.message ?? (grantId ? grant.error?.message : null) ?? authorizationError ?? disconnect.error} />
        <div className="flex flex-wrap items-center gap-2">
          <button type="button" className={connected ? secondaryButton : primaryButton} disabled={!configured || redirecting || connection.loading} onClick={authorize}>{redirecting ? "Opening GitHub…" : grantId ? "Reconnect" : "Sign in with GitHub"}</button>
          {grantId && <button type="button" className={secondaryButton} disabled={disconnect.busy} onClick={() => disconnect.run(async () => {
            await disconnectCodeConnection(projectId);
            setChosenInstallation("");
            setRepositoryId("");
          }, "GitHub disconnected")}>Disconnect</button>}
          {configured && <a href={config.data.installUrl} target="_blank" rel="noreferrer" className="ml-1 inline-flex items-center gap-1 text-sm font-semibold text-blue-700 hover:underline">Install the app <ExternalLink size={13} /></a>}
        </div>
      </section>

      <fieldset disabled={!connected} className="space-y-5 disabled:opacity-50">
        {installations.length > 1 && (
          <Field label="GitHub installation">
            <select className={inputClass} value={installationId} onChange={(event) => { setChosenInstallation(event.target.value); setRepositoryId(""); }}>
              <option value="">Choose an installation</option>
              {installations.map((item) => <option key={item.installationId} value={item.installationId}>{item.installationId}</option>)}
            </select>
          </Field>
        )}
        <Field label="Repository" hint={connected && grant.data && !installations.length ? "No repositories yet. Install the app on GitHub, then reconnect." : undefined}>
          <select className={inputClass} required disabled={!installationId || available.loading} value={repositoryId} onChange={(event) => setRepositoryId(event.target.value)}>
            <option value="">{installationId && available.loading ? "Loading repositories…" : "Choose a repository"}</option>
            {(installationId ? available.data ?? [] : []).map((item) => <option key={item.id} value={item.id}>{item.fullName}</option>)}
          </select>
        </Field>
        {installationId && <ErrorNote message={available.error?.message} />}
        <Field label="Workload" hint="The Kubernetes workload that runs this code. Faultline uses it to match incidents to source.">
          {workloads.length > 0 && <select className={inputClass} value={workloadChoice} onChange={(event) => setWorkloadChoice(event.target.value)}>
            <option value="">Choose a workload</option>
            {workloads.map((name) => <option key={name} value={name}>{name}</option>)}
            <option value={MANUAL}>Enter another name…</option>
          </select>}
          {manual && <input className={`${inputClass} ${workloads.length ? "mt-2" : ""}`} aria-label="Workload name" required maxLength={100} pattern="[a-zA-Z0-9_.\-]+" title="Letters, numbers, dots, dashes and underscores" placeholder="checkout-api" value={typedWorkload} onChange={(event) => setTypedWorkload(event.target.value)} />}
        </Field>
        <Field label="Environment">
          <input className={inputClass} required maxLength={100} pattern="[a-zA-Z0-9_.\-]+" title="Letters, numbers, dots, dashes and underscores" value={environment} onChange={(event) => setEnvironment(event.target.value)} />
        </Field>
      </fieldset>
    </Drawer>
  );
}
