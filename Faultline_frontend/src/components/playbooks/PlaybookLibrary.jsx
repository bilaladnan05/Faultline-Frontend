import { useState } from "react";
import { BookOpen, Pencil, Play, Plus, Search, Trash2, Zap } from "lucide-react";
import { EmptyState } from "../ui/AsyncState";
import RunBadge from "./RunBadge";
import { linkedTo } from "./playbookView";
import { cardClass, iconButton, inputClass, primaryButton, secondaryButton } from "../ui/styles";
import { formatDate } from "../../api/adapters";

export default function PlaybookLibrary({ data, clusterId, canEdit, canRun, onCreate, onEdit, onRun, onDelete, onOpenRun, onTriggers }) {
  const [query, setQuery] = useState("");
  const term = query.trim().toLowerCase();
  const visible = data.playbooks.filter((item) => `${item.name} ${item.description} ${item.environment}`.toLowerCase().includes(term));

  if (!data.playbooks.length) {
    return (
      <div className={`${cardClass} pb-12`}>
        <EmptyState icon={BookOpen} title="No playbooks yet" hint="A playbook is a set of Kubernetes steps you can run on this cluster after approval." className="pb-5" />
        {canEdit && <div className="flex justify-center"><button type="button" className={primaryButton} onClick={onCreate}><Plus size={16} /> New playbook</button></div>}
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <div className="relative max-w-sm">
        <Search size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-500" aria-hidden="true" />
        <input type="search" aria-label="Search playbooks" placeholder="Search playbooks" className={`${inputClass} pl-9`} value={query} onChange={(event) => setQuery(event.target.value)} />
      </div>
      {!visible.length && <p className={`${cardClass} p-8 text-center text-sm text-gray-500`}>No playbooks match “{query.trim()}”.</p>}
      <ul className="grid gap-4 lg:grid-cols-2 2xl:grid-cols-3">
        {visible.map((item) => {
          const allowed = item.allowedTargets.includes(clusterId);
          const triggers = linkedTo(data, { playbookId: item.id });
          const lastRun = data.runs.find((run) => run.playbookId === item.id);
          return (
            <li key={item.id} className={`${cardClass} flex min-w-0 flex-col`}>
              <div className="flex-1 space-y-4 p-5">
                <div>
                  <div className="flex items-start justify-between gap-3">
                    <h2 className="min-w-0 break-words text-sm font-bold text-gray-900">{item.name}</h2>
                    <span className="max-w-[45%] shrink-0 truncate rounded-md bg-gray-100 px-2 py-0.5 text-xs font-medium text-gray-600">{item.environment}</span>
                  </div>
                  <p className="mt-1 line-clamp-2 break-words text-sm leading-6 text-gray-500">{item.description || "No description"}</p>
                </div>
                <dl className="space-y-2 text-xs">
                  <Row label="Variables">{item.requiredVariables.length
                    ? <span className="break-all font-mono text-gray-700">{item.requiredVariables.join(", ")}</span>
                    : <span className="text-gray-500">None</span>}</Row>
                  <Row label="Triggers"><span className="flex flex-wrap items-baseline gap-x-2 gap-y-1">{triggers.length
                    ? <span className="inline-flex items-start gap-1 break-words text-gray-700"><Zap size={13} className="mt-px shrink-0 text-blue-600" aria-hidden="true" />{triggers.map((type) => type.name).join(", ")}</span>
                    : <span className="text-gray-500">None</span>}
                  {canEdit && <button type="button" aria-label={`${triggers.length ? "Change" : "Set"} triggers for ${item.name}`} className="rounded font-semibold text-blue-700 hover:underline focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-500" onClick={() => onTriggers(item)}>{triggers.length ? "Change" : "Set triggers"}</button>}</span></Row>
                  <Row label="Last run">{lastRun
                    ? <button type="button" className="inline-flex flex-wrap items-center gap-2 text-left text-gray-600 hover:text-blue-700" onClick={() => onOpenRun(lastRun.id)}><RunBadge status={lastRun.status} />{formatDate(lastRun.createdAt)}</button>
                    : <span className="text-gray-500">Never</span>}</Row>
                </dl>
              </div>
              <div className="flex items-center gap-2 border-t border-gray-100 px-5 py-3">
                {canRun && allowed && <button type="button" className={secondaryButton} onClick={() => onRun(item)}><Play size={14} /> Run</button>}
                {!allowed && <span className="text-xs font-medium text-amber-700">Not allowed on this cluster</span>}
                {canEdit && (
                  <div className="ml-auto flex">
                    <button type="button" className={iconButton} aria-label={`Edit ${item.name}`} title="Edit" onClick={() => onEdit(item)}><Pencil size={16} /></button>
                    <button type="button" className={iconButton} aria-label={`Delete ${item.name}`} disabled={Boolean(lastRun)} title={lastRun ? "Playbooks with run history can’t be deleted" : "Delete"} onClick={() => onDelete(item)}><Trash2 size={16} /></button>
                  </div>
                )}
              </div>
            </li>
          );
        })}
      </ul>
    </div>
  );
}

function Row({ label, children }) {
  return <div className="flex items-baseline gap-3"><dt className="w-16 shrink-0 py-0.5 text-gray-500">{label}</dt><dd className="min-w-0 py-0.5">{children}</dd></div>;
}
