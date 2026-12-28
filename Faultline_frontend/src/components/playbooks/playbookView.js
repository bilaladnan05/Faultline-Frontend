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

/** What Faultline can detect, in the words an operator would use, with the category a new incident type gets. */
export const DETECTIONS = [
  { id: "MEMORY_EXHAUSTION", label: "Out of memory", hint: "A container hits its memory limit or is killed for it.", category: "resources" },
  { id: "RESOURCE_SATURATION", label: "Resources running out", hint: "A resource is under pressure. Also covers incidents that fit nothing else here.", category: "resources" },
  { id: "WORKLOAD_CRASHING", label: "Workload keeps crashing", hint: "Containers restart repeatedly or pods never become ready.", category: "application" },
  { id: "DEPLOYMENT_DEGRADATION", label: "Deployment is unhealthy", hint: "Fewer replicas are available than requested.", category: "application" },
  { id: "NODE_FAILURE", label: "Node failure", hint: "A cluster node stops working properly.", category: "infrastructure" },
  { id: "WORKLOAD_CONFIGURATION_FAILURE", label: "Bad workload configuration", hint: "A workload can’t start because of a bad setting, missing image or missing volume.", category: "application" },
  { id: "SCHEDULING_FAILURE", label: "Pods can’t be scheduled", hint: "No node can take the pod.", category: "infrastructure" },
  { id: "APPLICATION_DEGRADATION", label: "Application is slow or failing", hint: "It still runs, but serves worse than usual.", category: "application" },
  { id: "APPLICATION_DEPENDENCY_FAILURE", label: "A dependency is failing", hint: "Something the application relies on isn’t responding.", category: "application" },
];

export const detectionLabel = (id) => DETECTIONS.find((item) => item.id === id)?.label ?? humanize(id);

export const triggersOf = (data, playbookId) =>
  new Set(linkedTo(data, { playbookId }).map((type) => type.classification).filter(Boolean));

/**
 * The changes that make a playbook respond to exactly `wanted` detections.
 *
 * The API links playbooks to incident types rather than detections, so a detection without
 * a type yet needs one (`create`), and turning one off unlinks every type that uses it.
 */
export function triggerChanges(data, playbookId, wanted) {
  const linked = linkedTo(data, { playbookId });
  const names = new Set(data.incidentTypes.map((type) => type.name.toLowerCase()));
  const unlink = linked.filter((type) => type.classification && !wanted.has(type.classification)).map((type) => type.id);
  const link = [], create = [];
  for (const { id, label, category } of DETECTIONS) {
    if (!wanted.has(id) || linked.some((type) => type.classification === id)) continue;
    const existing = data.incidentTypes.find((type) => type.classification === id);
    if (existing) link.push(existing.id);
    else create.push({ name: names.has(label.toLowerCase()) ? `${label} (detected)` : label, description: "", category, classification: id });
  }
  return { link, unlink, create };
}
