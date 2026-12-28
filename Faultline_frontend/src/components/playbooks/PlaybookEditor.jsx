import { useState } from "react";
import { CheckCircle2, Plus } from "lucide-react";
import { createPlaybook, updatePlaybook, validatePlaybook } from "../../api/endpoints";
import { Drawer, ErrorNote, Field } from "../ui/Overlay";
import { invalidVariables, parseNames, toPlaybookDraft, toPlaybookPayload, undeclaredVariables } from "./playbookView";
import { dangerButton, inputClass, primaryButton, secondaryButton } from "../ui/styles";
import { useAction } from "../../hooks/useAction";

export default function PlaybookEditor({ playbook, clusterId, clusterName, syntaxCheckAvailable, refetch, onClose }) {
  const [initial] = useState(() => toPlaybookDraft(playbook, clusterId));
  const [draft, setDraft] = useState(initial);
  const [discarding, setDiscarding] = useState(false);
  const [check, setCheck] = useState(null);
  const { busy, error, run } = useAction(refetch);

  const names = parseNames(draft.variables);
  const invalid = invalidVariables(names);
  const missing = undeclaredVariables(draft.content, names);
  const dirty = JSON.stringify(draft) !== JSON.stringify(initial);
  const change = (patch) => { setDraft((current) => ({ ...current, ...patch })); setCheck(null); setDiscarding(false); };
  const payload = () => toPlaybookPayload(draft, playbook, clusterId);
  const close = () => (dirty ? setDiscarding(true) : onClose());

  const save = async () => {
    const saved = await run(
      () => (playbook ? updatePlaybook(clusterId, playbook.id, payload()) : createPlaybook(clusterId, payload())),
      playbook ? "Playbook saved" : "Playbook created",
    );
    if (saved) onClose();
  };

  const validate = async () => {
    setCheck({ pending: true });
    try {
      await validatePlaybook(clusterId, payload());
      setCheck({ passed: true });
    } catch (caught) {
      setCheck({ error: caught.message || "Syntax check failed." });
    }
  };

  return (
    <Drawer
      title={playbook ? `Edit ${playbook.name}` : "New playbook"}
      subtitle={`For ${clusterName}`}
      onClose={close}
      onSubmit={save}
      footer={discarding ? (
        <div role="alert" className="flex flex-wrap items-center justify-end gap-2">
          <p className="mr-auto text-sm font-semibold text-gray-700">Discard your changes?</p>
          <button type="button" className={secondaryButton} onClick={() => setDiscarding(false)}>Keep editing</button>
          <button type="button" className={dangerButton} onClick={onClose}>Discard</button>
        </div>
      ) : (
        <div className="flex flex-wrap items-center justify-end gap-2">
          <button type="button" className={`${secondaryButton} mr-auto`} disabled={busy || check?.pending || !syntaxCheckAvailable} onClick={validate}>
            {check?.pending ? "Checking…" : "Check syntax"}
          </button>
          <button type="button" className={secondaryButton} onClick={close}>Cancel</button>
          <button type="submit" className={primaryButton} disabled={busy || invalid.length > 0}>
            {busy ? "Saving…" : playbook ? "Save changes" : "Create playbook"}
          </button>
        </div>
      )}
    >
      <ErrorNote message={error ?? check?.error} />
      {check?.passed && <p role="status" className="flex items-center gap-2 rounded-lg border border-green-200 bg-green-50 px-3 py-2 text-sm text-green-700"><CheckCircle2 size={16} /> Syntax check passed.</p>}

      <Field label="Name">
        <input className={inputClass} required maxLength={100} placeholder="Restart checkout deployment" value={draft.name} onChange={(event) => change({ name: event.target.value })} />
      </Field>
      <Field label="Description">
        <input className={inputClass} maxLength={1000} placeholder="What it changes and when to use it" value={draft.description} onChange={(event) => change({ description: event.target.value })} />
      </Field>
      <Field
        label="Playbook YAML"
        hint={`Runs on localhost and can use only kubernetes.core.k8s and kubernetes.core.k8s_info.${syntaxCheckAvailable ? "" : " Syntax checks are unavailable right now. The YAML structure is still checked when you save."}`}
      >
        <textarea className={`${inputClass} min-h-72 resize-y whitespace-pre font-mono text-[13px] leading-6`} wrap="off" spellCheck={false} required value={draft.content} onChange={(event) => change({ content: event.target.value })} />
      </Field>
      <div>
        <Field label="Required variables" hint="Separate names with commas. Whoever requests a run fills these in.">
          <input className={`${inputClass} font-mono`} aria-invalid={invalid.length > 0} spellCheck={false} placeholder="namespace, deployment" value={draft.variables} onChange={(event) => change({ variables: event.target.value })} />
        </Field>
        {invalid.length > 0 && <p role="alert" className="mt-1.5 text-xs text-red-700">Use only letters, numbers and underscores: {invalid.join(", ")}</p>}
        {missing.length > 0 && (
          <button type="button" className="mt-2 inline-flex items-center gap-1 text-left text-xs font-semibold text-blue-700 hover:underline" onClick={() => change({ variables: [...names, ...missing].join(", ") })}>
            <Plus size={13} className="shrink-0" /> Add from YAML: {missing.join(", ")}
          </button>
        )}
      </div>
      <Field label="Environment">
        <input className={inputClass} required maxLength={64} value={draft.environment} onChange={(event) => change({ environment: event.target.value })} />
      </Field>
      <label className="flex items-start gap-3 rounded-lg border border-gray-200 p-3 text-sm">
        <input type="checkbox" className="mt-0.5 h-4 w-4 accent-blue-600" checked={draft.allowed} onChange={(event) => change({ allowed: event.target.checked })} />
        <span><span className="font-semibold text-gray-800">Allow runs on {clusterName}</span><span className="mt-0.5 block text-xs text-gray-500">Every run still needs approval.</span></span>
      </label>
    </Drawer>
  );
}
