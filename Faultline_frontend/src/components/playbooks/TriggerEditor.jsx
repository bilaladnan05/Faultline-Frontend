import { useState } from "react";
import { AlertTriangle } from "lucide-react";
import { createIncidentType, setPlaybookMapping } from "../../api/endpoints";
import { useAction } from "../../hooks/useAction";
import { Drawer, ErrorNote, Field } from "../ui/Overlay";
import { inputClass, primaryButton, secondaryButton } from "../ui/styles";
import { DETECTIONS, triggerBlocker, triggerChanges, triggersOf } from "./playbookView";

/** Chooses what sets a playbook off. Without a `playbook`, the user picks one first. */
export default function TriggerEditor({ playbook, data, clusterId, refetch, onClose }) {
  const [playbookId, setPlaybookId] = useState(playbook?.id ?? (data.playbooks.length === 1 ? data.playbooks[0].id : ""));
  const [edited, setEdited] = useState(null);
  const { busy, error, run } = useAction(refetch);
  const selected = data.playbooks.find((item) => item.id === playbookId);
  const wanted = edited ?? triggersOf(data, playbookId);
  const blocker = selected && triggerBlocker({ classification: "any" }, selected, clusterId);

  const toggle = (id, on) => {
    const next = new Set(wanted);
    if (on) next.add(id);
    else next.delete(id);
    setEdited(next);
  };

  const save = async () => {
    const saved = await run(async () => {
      const { link, unlink, create } = triggerChanges(data, playbookId, wanted);
      const map = (incidentTypeId, enabled) => setPlaybookMapping(clusterId, { incidentTypeId, playbookId, enabled });
      try {
        for (const id of unlink) await map(id, false);
        for (const id of link) await map(id, true);
        for (const type of create) await map((await createIncidentType(clusterId, type)).id, true);
      } catch (caught) {
        // Some changes may have been saved; reload so a retry sends only what is left.
        await refetch();
        throw caught;
      }
    }, "Triggers saved");
    if (saved) onClose();
  };

  return (
    <Drawer
      title={playbook ? `Triggers for ${playbook.name}` : "Set triggers"}
      subtitle="Faultline requests a run when it detects one of these. Someone still approves it."
      dirty={Boolean(edited)}
      busy={busy}
      onClose={onClose}
      onSubmit={save}
      footer={(close) => (
        <div className="flex justify-end gap-2">
          <button type="button" className={secondaryButton} disabled={busy} onClick={close}>Cancel</button>
          <button type="submit" className={primaryButton} disabled={busy || !selected || !edited}>{busy ? "Saving…" : "Save triggers"}</button>
        </div>
      )}
    >
      <ErrorNote message={error} />
      {!playbook && (
        <Field label="Playbook">
          <select className={inputClass} required value={playbookId} onChange={(event) => { setPlaybookId(event.target.value); setEdited(null); }}>
            <option value="">Choose a playbook</option>
            {data.playbooks.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}
          </select>
        </Field>
      )}
      {blocker && <p className="flex items-start gap-2 rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-sm text-amber-800"><AlertTriangle size={16} className="mt-0.5 shrink-0" aria-hidden="true" /><span>Triggers won’t start this playbook yet. {blocker}. Edit the playbook to change that.</span></p>}
      <fieldset disabled={!selected || busy} className="disabled:opacity-50">
        <legend className="mb-2 text-sm font-semibold text-gray-700">Request a run when Faultline detects</legend>
        <div className="divide-y divide-gray-100 rounded-lg border border-gray-200">
          {DETECTIONS.map(({ id, label, hint }) => (
            <label key={id} className="flex cursor-pointer items-start gap-3 px-4 py-3 hover:bg-gray-50">
              <input type="checkbox" name={id} className="mt-0.5 h-4 w-4 accent-blue-600" checked={wanted.has(id)} onChange={(event) => toggle(id, event.target.checked)} />
              <span><span className="block text-sm font-semibold text-gray-800">{label}</span><span className="mt-0.5 block text-xs text-gray-500">{hint}</span></span>
            </label>
          ))}
        </div>
      </fieldset>
    </Drawer>
  );
}
