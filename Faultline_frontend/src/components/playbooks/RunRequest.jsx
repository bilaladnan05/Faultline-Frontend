import { useRef, useState } from "react";
import { requestPlaybookRun } from "../../api/endpoints";
import { Drawer, ErrorNote, Field } from "../ui/Overlay";
import YamlBlock from "./YamlBlock";
import { inputClass, primaryButton, secondaryButton } from "../ui/styles";
import { useAction } from "../../hooks/useAction";

export default function RunRequest({ playbook, clusterId, clusterName, refetch, onClose, onRequested }) {
  const [variables, setVariables] = useState({});
  const { busy, error, run } = useAction(refetch);
  // Retrying an unchanged request reuses the key, so a lost response cannot create two runs.
  const requestKey = useRef(null);

  const submit = async () => {
    const idempotencyKey = requestKey.current ??= globalThis.crypto.randomUUID();
    let created;
    const requested = await run(async () => {
      created = await requestPlaybookRun(clusterId, {
        playbookId: playbook.id, target: clusterId, environment: playbook.environment, variables, confirmed: true,
      }, { idempotencyKey });
    }, "Run requested");
    if (requested) onRequested(created.id);
  };

  return (
    <Drawer
      title={`Run ${playbook.name}`}
      subtitle="Nothing runs until the request is approved."
      dirty={Object.values(variables).some(Boolean)}
      busy={busy}
      onClose={onClose}
      onSubmit={submit}
      footer={(close) => (
        <div className="flex justify-end gap-2">
          <button type="button" className={secondaryButton} disabled={busy} onClick={close}>Cancel</button>
          <button type="submit" className={primaryButton} disabled={busy}>{busy ? "Requesting…" : "Request run"}</button>
        </div>
      )}
    >
      <ErrorNote message={error} />
      <dl className="grid grid-cols-2 gap-4 rounded-lg border border-gray-200 bg-gray-50 p-4 text-sm">
        <div className="min-w-0"><dt className="text-xs text-gray-500">Cluster</dt><dd className="mt-0.5 break-words font-semibold">{clusterName}</dd></div>
        <div className="min-w-0"><dt className="text-xs text-gray-500">Environment</dt><dd className="mt-0.5 break-words font-semibold">{playbook.environment}</dd></div>
      </dl>
      {playbook.requiredVariables.map((name) => (
        <Field key={name} label={<span className="font-mono">{name}</span>}>
          <input className={inputClass} required maxLength={4000} value={variables[name] ?? ""} onChange={(event) => {
            requestKey.current = null;
            setVariables((current) => ({ ...current, [name]: event.target.value }));
          }} />
        </Field>
      ))}
      <div>
        <h3 className="mb-1.5 text-sm font-semibold text-gray-700">What will run</h3>
        <YamlBlock content={playbook.content} />
      </div>
    </Drawer>
  );
}
