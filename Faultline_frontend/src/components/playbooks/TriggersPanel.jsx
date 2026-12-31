import { useState } from "react";
import { AlertTriangle, ArrowRight, Pencil, Plus, Trash2, X, Zap } from "lucide-react";
import { createIncidentType, INCIDENT_CLASSIFICATIONS, setPlaybookMapping, updateIncidentType } from "../../api/endpoints";
import { EmptyState } from "../ui/AsyncState";
import { Drawer, ErrorNote, Field } from "../ui/Overlay";
import { CATEGORIES, detectionLabel, EMPTY_TYPE, humanize, linkedTo, triggerBlocker } from "./playbookView";
import { cardClass, iconButton, inputClass, primaryButton, secondaryButton } from "../ui/styles";
import { useAction } from "../../hooks/useAction";

export function TriggersPanel({ data, clusterId, canEdit, refetch, onCreate, onEdit, onDelete, onTriggers, onCreatePlaybook }) {
  const { busy, error, run } = useAction(refetch);
  const link = (type, playbook, enabled) => run(
    () => setPlaybookMapping(clusterId, { incidentTypeId: type.id, playbookId: playbook.id, enabled }),
    enabled ? `${playbook.name} linked` : `${playbook.name} unlinked`,
  );

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="max-w-2xl text-sm leading-6 text-gray-600">When Faultline detects a matching incident, it requests a run of each linked playbook. Someone still has to approve it.{canEdit ? "" : " Only admins can change triggers."}</p>
        {canEdit && data.incidentTypes.length > 0 && <div className="flex flex-wrap gap-2">
          <button type="button" className={secondaryButton} onClick={onCreate}><Plus size={16} /> New incident type</button>
          {data.playbooks.length > 0 && <button type="button" className={secondaryButton} onClick={onTriggers}><Zap size={15} /> Set triggers</button>}
        </div>}
      </div>
      <ErrorNote message={error} />
      {!data.incidentTypes.length ? (
        <div className={`${cardClass} pb-12`}>
          <EmptyState icon={Zap} title="No triggers yet" hint={data.playbooks.length ? "Choose what Faultline should watch for and which playbook should respond." : "Create a playbook first, then choose what sets it off."} className="pb-5" />
          {canEdit && <div className="flex justify-center">{data.playbooks.length
            ? <button type="button" className={primaryButton} onClick={onTriggers}><Zap size={15} /> Set triggers</button>
            : <button type="button" className={primaryButton} onClick={onCreatePlaybook}><Plus size={16} /> New playbook</button>}</div>}
        </div>
      ) : (
        <ul className={`${cardClass} divide-y divide-gray-100`}>
          {data.incidentTypes.map((type) => {
            const linked = linkedTo(data, { typeId: type.id });
            const available = data.playbooks.filter((item) => !linked.includes(item));
            return (
              <li key={type.id} className="grid gap-4 p-5 lg:grid-cols-[minmax(0,1fr)_auto_minmax(0,1.2fr)_auto] lg:items-start">
                <div className="min-w-0">
                  <h2 className="break-words text-sm font-bold text-gray-900">{type.name}</h2>
                  <p className="mt-1 text-xs text-gray-600">{type.classification ? `When detected: ${detectionLabel(type.classification)}` : "Manual only"} · {humanize(type.category)}</p>
                  {type.description && <p className="mt-1.5 break-words text-sm text-gray-500">{type.description}</p>}
                </div>
                <ArrowRight size={16} className="mt-1 hidden text-gray-300 lg:block" aria-hidden="true" />
                <div className="min-w-0 space-y-2">
                  {linked.map((item) => {
                    const blocker = triggerBlocker(type, item, clusterId);
                    return (
                      <div key={item.id} className="flex items-start gap-2 rounded-lg border border-gray-200 bg-gray-50 py-1.5 pl-3 pr-1.5">
                        <div className="min-w-0 flex-1 py-1">
                          <p className="break-words text-sm font-semibold text-gray-800">{item.name}</p>
                          {blocker && <p className="mt-0.5 flex items-start gap-1 text-xs text-amber-700"><AlertTriangle size={13} className="mt-px shrink-0" aria-hidden="true" />Won’t be requested automatically. {blocker}.</p>}
                        </div>
                        {canEdit && <button type="button" className={iconButton} disabled={busy} aria-label={`Unlink ${item.name} from ${type.name}`} title="Unlink" onClick={() => link(type, item, false)}><X size={15} /></button>}
                      </div>
                    );
                  })}
                  {!linked.length && !canEdit && <p className="text-sm text-gray-500">No linked playbooks</p>}
                  {canEdit && available.length > 0 && (
                    <select className={inputClass} aria-label={`Link a playbook to ${type.name}`} disabled={busy} value="" onChange={(event) => link(type, available.find((item) => item.id === event.target.value), true)}>
                      <option value="">Link a playbook…</option>
                      {available.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}
                    </select>
                  )}
                  {canEdit && !data.playbooks.length && <p className="text-sm text-gray-500">Create a playbook to link it here.</p>}
                </div>
                {canEdit && (
                  <div className="flex">
                    <button type="button" className={iconButton} aria-label={`Edit ${type.name}`} title="Edit" onClick={() => onEdit(type)}><Pencil size={16} /></button>
                    <button type="button" className={iconButton} aria-label={`Delete ${type.name}`} title="Delete" onClick={() => onDelete(type)}><Trash2 size={16} /></button>
                  </div>
                )}
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}

export function IncidentTypeEditor({ type, clusterId, refetch, onClose }) {
  const [initial] = useState(() => (type
    ? { name: type.name, description: type.description, category: type.category, classification: type.classification ?? "" }
    : EMPTY_TYPE));
  const [draft, setDraft] = useState(initial);
  const { busy, error, run } = useAction(refetch);
  const change = (patch) => setDraft((current) => ({ ...current, ...patch }));
  const save = async () => {
    const input = { ...draft, classification: draft.classification || null };
    const saved = await run(
      () => (type ? updateIncidentType(clusterId, type.id, input) : createIncidentType(clusterId, input)),
      type ? "Incident type saved" : "Incident type created",
    );
    if (saved) onClose();
  };

  return (
    <Drawer
      title={type ? `Edit ${type.name}` : "New incident type"}
      dirty={JSON.stringify(draft) !== JSON.stringify(initial)}
      busy={busy}
      onClose={onClose}
      onSubmit={save}
      footer={(close) => (
        <div className="flex justify-end gap-2">
          <button type="button" className={secondaryButton} disabled={busy} onClick={close}>Cancel</button>
          <button type="submit" className={primaryButton} disabled={busy}>{busy ? "Saving…" : type ? "Save changes" : "Create incident type"}</button>
        </div>
      )}
    >
      <ErrorNote message={error} />
      <Field label="Name"><input className={inputClass} required maxLength={100} placeholder="Checkout out of memory" value={draft.name} onChange={(event) => change({ name: event.target.value })} /></Field>
      <Field label="Description"><textarea className={`${inputClass} min-h-24`} maxLength={1000} value={draft.description} onChange={(event) => change({ description: event.target.value })} /></Field>
      <Field label="When Faultline detects" hint="Choose Manual only if this type should never request runs on its own.">
        <select className={inputClass} value={draft.classification} onChange={(event) => change({ classification: event.target.value })}>
          <option value="">Manual only</option>
          {draft.classification && !INCIDENT_CLASSIFICATIONS.includes(draft.classification) && <option value={draft.classification}>{humanize(draft.classification)}</option>}
          {INCIDENT_CLASSIFICATIONS.map((name) => <option key={name} value={name}>{detectionLabel(name)}</option>)}
        </select>
      </Field>
      <Field label="Category">
        <select className={inputClass} value={draft.category} onChange={(event) => change({ category: event.target.value })}>
          {CATEGORIES.map((name) => <option key={name} value={name}>{humanize(name)}</option>)}
        </select>
      </Field>
    </Drawer>
  );
}
