export const CATEGORIES = ["networking", "resources", "storage", "application", "security", "infrastructure"];

export const EMPTY_TYPE = { name: "", description: "", category: "application", classification: "" };

const STARTER_YAML = `- hosts: localhost
  connection: local
  gather_facts: false
  tasks:
    - name: Inspect namespace
      kubernetes.core.k8s_info:
        kind: Namespace
        name: default
`;

const RUN_STATUS = {
  pending_approval: { label: "Needs approval", group: "approval", pill: "bg-amber-50 text-amber-700 border-amber-200", dot: "bg-amber-500" },
  queued: { label: "Queued", group: "active", pill: "bg-blue-50 text-blue-700 border-blue-200", dot: "bg-blue-400" },
  running: { label: "Running", group: "active", pill: "bg-blue-50 text-blue-700 border-blue-200", dot: "bg-blue-500 animate-pulse" },
  succeeded: { label: "Succeeded", group: "finished", pill: "bg-green-50 text-green-700 border-green-200", dot: "bg-green-500" },
  failed: { label: "Failed", group: "finished", pill: "bg-red-50 text-red-700 border-red-200", dot: "bg-red-500" },
  cancelled: { label: "Cancelled", group: "finished", pill: "bg-gray-100 text-gray-600 border-gray-200", dot: "bg-gray-400" },
  expired: { label: "Expired", group: "finished", pill: "bg-gray-100 text-gray-600 border-gray-200", dot: "bg-gray-400" },
  unknown: { label: "Outcome unknown", group: "approval", pill: "bg-orange-50 text-orange-700 border-orange-200", dot: "bg-orange-500" },
};

export const runStatus = (status) => RUN_STATUS[status]
  ?? { label: humanize(status), group: "finished", pill: "bg-gray-100 text-gray-600 border-gray-200", dot: "bg-gray-400" };

export const RUN_FILTERS = [
  { id: "all", label: "All" },
  { id: "approval", label: "Needs action" },
  { id: "active", label: "In progress" },
  { id: "finished", label: "Finished" },
];

export const filterRuns = (runs, filter) =>
  filter === "all" ? runs : runs.filter((run) => runStatus(run.status).group === filter);

export function humanize(value) {
  const text = String(value ?? "").replaceAll("_", " ").toLowerCase();
  return text.charAt(0).toUpperCase() + text.slice(1);
}

export const parseNames = (text) => [...new Set(text.split(/[\s,]+/).filter(Boolean))];

export const invalidVariables = (names) => names.filter((name) => !/^[A-Za-z_][A-Za-z0-9_]{0,63}$/.test(name));

export function undeclaredVariables(content, declared) {
  const used = [...content.matchAll(/{{\s*([A-Za-z_][A-Za-z0-9_]*)\s*}}/g)].map((match) => match[1]);
  return [...new Set(used)].filter((name) => !declared.includes(name));
}

export function toPlaybookDraft(playbook, clusterId) {
  return {
    name: playbook?.name ?? "",
    description: playbook?.description ?? "",
    content: playbook?.content ?? STARTER_YAML,
    variables: playbook?.requiredVariables.join(", ") ?? "",
    allowed: playbook ? playbook.allowedTargets.includes(clusterId) : true,
    environment: playbook?.environment ?? "production",
  };
}

/** The form edits one cluster's access, so access granted to other clusters is carried through. */
export function toPlaybookPayload(draft, playbook, clusterId) {
  const others = (playbook?.allowedTargets ?? []).filter((target) => target !== clusterId);
  return {
    name: draft.name,
    description: draft.description,
    content: draft.content,
    requiredVariables: parseNames(draft.variables),
    allowedTargets: draft.allowed ? [...others, clusterId] : others,
    environment: draft.environment,
  };
}

/** Mirrors the API's rules for turning a classified incident into a run request. */
export function triggerBlocker(type, playbook, clusterId) {
  if (!type.classification) return "This incident type is manual only";
  if (playbook.requiredVariables.length) return "It needs variables, so someone must request it";
  if (!playbook.allowedTargets.includes(clusterId)) return "It is not allowed on this cluster";
  return null;
}

export function approvalBlocker(run, playbooks, runnerAvailable) {
  const current = playbooks.find((item) => item.id === run.playbookId);
  if (!current || current.updatedAt !== run.playbookSnapshot.updatedAt)
    return "The playbook changed after this request. Cancel it and request a new run.";
  if (!runnerAvailable) return "The worker is offline. You can approve this once it is back.";
  return null;
}

export function linkedTo(data, { typeId, playbookId }) {
  if (typeId) {
    const ids = new Set(data.mappings.filter((item) => item.incidentTypeId === typeId).map((item) => item.playbookId));
    return data.playbooks.filter((item) => ids.has(item.id));
  }
  const ids = new Set(data.mappings.filter((item) => item.playbookId === playbookId).map((item) => item.incidentTypeId));
  return data.incidentTypes.filter((item) => ids.has(item.id));
}
