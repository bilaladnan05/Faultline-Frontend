/**
 * One function per route exposed by faultline-backend/apps/api.
 *
 * Parameter names here mirror the backend validators exactly (note `bucket`, not
 * `bucketMs`, on the metrics endpoint) so a rename on either side fails loudly instead
 * of silently dropping a filter.
 */
import { apiDelete, apiGet, apiPatch, apiPost, apiPostForm, apiPut } from "./client.js";

// Reporting remains in its own contract-focused module, but is re-exported here so
// consumers keep using the app's established one-stop endpoint surface.
export {
  createIncidentSlackTicket,
  exportIncidentReport,
  getIncidentAnalytics,
  getIncidentReport,
  getIncidentSlackTicket,
  getIncidentTrends,
  getSystemSummary,
  INCIDENT_TREND_BUCKETS,
  REPORT_EXPORT_FORMATS,
} from "./reporting.js";

/* ---------------------------------------------------------- authentication */

/** Exchanges credentials for the API's server-tracked HttpOnly cookie session. */
export const login = (email, password, options = {}) =>
  apiPost("/auth/login", { email, password }, { ...options, auth: false });

export const requestPasswordReset = (email, options = {}) =>
  apiPost(
    "/auth/forgot-password",
    { email },
    { ...options, auth: false },
  );

export const resetPassword = (token, newPassword, options = {}) =>
  apiPost(
    "/auth/reset-password",
    { token, newPassword },
    { ...options, auth: false },
  );

/** Completes a password-authenticated login with a TOTP or one-time recovery code. */
export const verifyMfaLogin = (challengeToken, code, rememberDevice = false, options = {}) =>
  apiPost(
    "/auth/mfa/verify",
    { challengeToken, code, rememberDevice },
    { ...options, auth: false },
  );

export const getMfaStatus = (options) =>
  apiGet("/auth/mfa/status", undefined, options);

export const startMfaEnrollment = (currentPassword, options) =>
  apiPost("/auth/mfa/enrollment/start", { currentPassword }, options);

export const finishMfaEnrollment = (enrollmentToken, code, options) =>
  apiPost("/auth/mfa/enrollment/verify", { enrollmentToken, code }, options);

export const disableMfa = (currentPassword, code, options) =>
  apiPost("/auth/mfa/disable", { currentPassword, code }, options);

export const regenerateMfaRecoveryCodes = (currentPassword, code, options) =>
  apiPost(
    "/auth/mfa/recovery-codes/regenerate",
    { currentPassword, code },
    options,
  );

/** Revalidates the cookie session and refreshes the user's current assignments. */
export const getCurrentUser = (options) => apiGet("/auth/me", undefined, options);

/** Records a best-effort logout before the auth context discards the local token. */
export const logout = (options) => apiPost("/auth/logout", undefined, options);

/** Changes the caller's password and returns the backend's refreshed session. */
export const changePassword = (currentPassword, newPassword, options) =>
  apiPost(
    "/auth/change-password",
    { currentPassword, newPassword },
    options,
  );

/* --------------------------------------------------------------- billing */

/** Public plan catalog rendered by the landing-page subscription flow. */
export const listPlans = (options = {}) =>
  apiGet("/billing/plans", undefined, { ...options, auth: false });

/** Starts hosted checkout; account provisioning happens after signed payment. */
export const createCheckout = (body, options = {}) =>
  apiPost("/billing/checkout", body, { ...options, auth: false });

/** Creates a Basic account directly, without opening Stripe checkout. */
export const createFreeAccount = (body, options = {}) =>
  apiPost("/billing/free-signup", body, { ...options, auth: false });

/** Opens Stripe's hosted portal for the signed-in organization's billing customer. */
export const getBillingHistory = (options = {}) => apiGet("/billing/history", options);

export const createBillingPortal = (options) =>
  apiPost("/billing/portal", undefined, options);

/** Starts an authenticated upgrade for the signed-in organization. */
export const createPlanUpgrade = (plan, options) =>
  apiPost("/billing/upgrade", { plan }, options);

/** Reconciles the local subscription state with Stripe. */
export const syncBillingSubscription = (options) =>
  apiPost("/billing/sync", undefined, options);

/**
 * The signed-in account's tier: its plan, the modules it may open, the ones locked and
 * which tier unlocks each, and allowances such as the cluster limit.
 */
export const getEntitlements = (options) =>
  apiGet("/billing/entitlements", undefined, options);

/** Reads the payment provider's status without exposing account credentials. */
export const getCheckoutStatus = (sessionId, options = {}) =>
  apiGet(
    "/billing/checkout/status",
    { sessionId },
    { ...options, auth: false },
  );

/* ---------------------------------------------------------------- system */

/** Liveness. Reports the process itself, never its dependencies. */
export const getHealth = (options) => apiGet("/health", undefined, options);

/** Readiness. 503 when a critical dependency is down; degraded ones are reported. */
export const getReadiness = (options) => apiGet("/health/ready", undefined, options);

export const getSystemInfo = (options) => apiGet("/system/info", undefined, options);

/** Clusters explicitly registered by the onboarding process. */
export const listClusters = (options) => apiGet("/clusters", undefined, options);
export const getClusterSlackChannels = (id, options) =>
  apiGet(
    `/clusters/${encodeURIComponent(id)}/slack-channels`,
    undefined,
    options,
  );
export const updateClusterSlackMapping = (id, slackChannelId, options) =>
  apiPatch(
    `/clusters/${encodeURIComponent(id)}/slack-mapping`,
    { slackChannelId },
    options,
  );
export const getClusterSres = (id, options) =>
  apiGet(`/clusters/${encodeURIComponent(id)}/sres`, undefined, options);
export const assignClusterSre = (id, userId, options) =>
  apiPost(
    `/clusters/${encodeURIComponent(id)}/sres`,
    { userId },
    options,
  );
export const unassignClusterSre = (id, userId, options) =>
  apiDelete(
    `/clusters/${encodeURIComponent(id)}/sres/${encodeURIComponent(userId)}`,
    options,
  );

/** The ingestion address to offer first: the server's WireGuard address, or null. */
export const getClusterOnboardingDefaults = (options) =>
  apiGet("/cluster-onboarding/defaults", undefined, options);

/** Starts the server-side Kubernetes onboarding command and returns its background job. */
export const startClusterOnboarding = (clusterName, controlPlaneIp, ingestionEndpoint, kubeconfig, options) =>
  apiPost("/cluster-onboarding", { clusterName, controlPlaneIp, ingestionEndpoint, kubeconfig }, options);

/** Reads progress emitted by the existing cluster:onboard script. */
export const getClusterOnboarding = (id, options) =>
  apiGet(`/cluster-onboarding/${encodeURIComponent(id)}`, undefined, options);

/** Removes Faultline collectors and the owned cluster registration in the background. */
export const startClusterUninstall = (clusterId, options) =>
  apiDelete(
    `/cluster-onboarding/clusters/${encodeURIComponent(clusterId)}`,
    options,
  );

/* ------------------------------------------------------- user management */

/** Admin only. Every account, with the project assignments the caller can see. */
export const listUsers = (options) => apiGet("/admin/users", undefined, options);

/**
 * `projectIds` are granted in the same request, so a new engineer never sees nothing.
 * An onsite engineer also needs `phoneNumber` (E.164): the API
 * links the voice-enabled contact Retell calls, and refuses the account without it.
 */
export const createUser = (user, options) => apiPost("/admin/users", user, options);

/** Name, role, status and password; the API has no route that deletes a user. */
export const updateUser = (userId, changes, options) =>
  apiPatch(`/admin/users/${encodeURIComponent(userId)}`, changes, options);

/** Permanently removes a disabled user's name, email, phone contact and credentials. */
export const eraseUserData = (userId, options) =>
  apiPost(`/admin/users/${encodeURIComponent(userId)}/erase-personal-data`, undefined, options);

/** Project assignment is the only thing that lets an engineer see a cluster. */
export const assignProject = (userId, projectId, options) =>
  apiPut(
    `/admin/users/${encodeURIComponent(userId)}/projects/${encodeURIComponent(projectId)}`,
    undefined,
    options,
  );

export const unassignProject = (userId, projectId, options) =>
  apiDelete(
    `/admin/users/${encodeURIComponent(userId)}/projects/${encodeURIComponent(projectId)}`,
    options,
  );

/**
 * Admin-only, read-only audit trail. Organization scoping is enforced by the API from
 * the authenticated administrator; the browser never supplies a tenant identifier.
 */
export const listAuditLog = (filter = {}, options) =>
  apiGet(
    "/admin/audit",
    {
      userId: filter.userId,
      action: filter.action,
      resourceType: filter.resourceType,
      resourceId: filter.resourceId,
      outcome: filter.outcome,
      since: filter.since,
      until: filter.until,
      limit: filter.limit,
    },
    options,
  );

/* ------------------------------------------------------------- incidents */

/**
 * @param {{cluster?: string, namespace?: string, status?: string,
 *          severity?: string, classification?: string, search?: string,
 *          service?: string, from?: string, to?: string}} filter
 */
export const listIncidents = (filter = {}, options) =>
  apiGet(
    "/incidents",
    {
      cluster: filter.cluster,
      namespace: filter.namespace,
      status: filter.status,
      severity: filter.severity,
      classification: filter.classification,
      search: filter.search,
      service: filter.service,
      from: filter.from,
      to: filter.to,
    },
    options,
  );

export const getIncident = (id, { clusterId, ...options } = {}) =>
  apiGet(`/incidents/${encodeURIComponent(id)}`, { cluster: clusterId }, options);
export const updateIncidentEta = (id, estimatedRestorationAt, options) =>
  apiPatch(`/incidents/${encodeURIComponent(id)}/eta`, { estimatedRestorationAt }, options);

/**
 * The incident's evidence window: stored anomaly evidence plus the telemetry
 * (error logs, warning events, metric samples) from the window it occupied.
 */
export const getIncidentEvidence = (id, { leadMs, trailMs, limit } = {}, options) =>
  apiGet(
    `/incidents/${encodeURIComponent(id)}/evidence`,
    { leadMs, trailMs, limit },
    options,
  );

export const acknowledgeIncident = (id, body = {}, options) =>
  apiPost(`/incidents/${encodeURIComponent(id)}/acknowledge`, body, options);

export const getIncidentCommunications = (id, options) =>
  apiGet(`/incidents/${encodeURIComponent(id)}/communications`, undefined, options);

export const getIncidentNotificationAttempts = (id, options) =>
  apiGet(`/incidents/${encodeURIComponent(id)}/notification-attempts`, undefined, options);

/* ----------------------------------------------- bounded diagnostics */

const diagnosticScopePath = ({
  projectId,
  incidentId,
  incidentRevisionId,
  evidenceSnapshotId,
}) =>
  `/projects/${encodeURIComponent(projectId)}/incidents/${encodeURIComponent(incidentId)}/revisions/${encodeURIComponent(incidentRevisionId)}/evidence-snapshots/${encodeURIComponent(evidenceSnapshotId)}`;

/** Starts a provider-backed diagnosis for an exact incident revision and evidence snapshot. */
export const investigateIncident = (scope, options) =>
  apiPost(
    `${diagnosticScopePath(scope)}/diagnostics`,
    undefined,
    { ...options, timeoutMs: options?.timeoutMs ?? 60_000 },
  );

/** Runs one reviewed, read-only diagnostic test against the exact evidence snapshot. */
export const runDiagnosticTest = (scope, body, options) =>
  apiPost(
    `${diagnosticScopePath(scope)}/diagnostic-tests`,
    body,
    options,
  );

export const getIncidentDiagnosisContext = (projectId, incidentId, options) =>
  apiGet(`/projects/${encodeURIComponent(projectId)}/incidents/${encodeURIComponent(incidentId)}/diagnosis-context`, undefined, options);

const codeBase = (projectId) => `/projects/${encodeURIComponent(projectId)}/code`;
const codeRepository = (projectId, repositoryId) =>
  `${codeBase(projectId)}/repositories/${encodeURIComponent(repositoryId)}`;

export const getCodeConfig = (projectId, options) =>
  apiGet(`${codeBase(projectId)}/config`, undefined, options);
export const startCodeAuthorization = (projectId, options) =>
  apiPost(`${codeBase(projectId)}/oauth/start`, undefined, options);
export const getCodeConnection = (projectId, options) =>
  apiGet(`${codeBase(projectId)}/oauth/connection`, undefined, options);
export const disconnectCodeConnection = (projectId, options) =>
  apiDelete(`${codeBase(projectId)}/oauth/connection`, options);
export const getCodeGrant = (projectId, grantId, options) =>
  apiGet(`${codeBase(projectId)}/oauth/grant/${encodeURIComponent(grantId)}`, undefined, options);
export const getAvailableCodeRepositories = (projectId, installationId, grantId, options) =>
  apiGet(`${codeBase(projectId)}/installations/${encodeURIComponent(installationId)}/repositories`, { grant: grantId }, options);
export const getCodeRepositories = (projectId, options) =>
  apiGet(`${codeBase(projectId)}/repositories`, undefined, options);
export const connectCodeRepository = (projectId, binding, options) =>
  apiPost(`${codeBase(projectId)}/repositories`, binding, options);
export const removeCodeRepository = (projectId, repositoryId, options) =>
  apiDelete(codeRepository(projectId, repositoryId), options);
export const syncCodeRepository = (projectId, repositoryId, options) =>
  apiPost(`${codeRepository(projectId, repositoryId)}/sync`, undefined, options);
export const getCodeGraph = (projectId, repositoryId, filters, options) =>
  apiGet(`${codeRepository(projectId, repositoryId)}/graph`, filters, options);
export const getCodeActivity = (projectId, repositoryId, options) =>
  apiGet(`${codeRepository(projectId, repositoryId)}/activity`, undefined, options);
export const getIncidentCodeCandidates = (projectId, incidentId, options) =>
  apiGet(`/projects/${encodeURIComponent(projectId)}/incidents/${encodeURIComponent(incidentId)}/code-candidates`, undefined, options);

/** Resolves a citation back to inspectable Faultline evidence. */
export const getIncidentCitation = (scope, citationId, options) =>
  apiGet(
    `/incidents/${encodeURIComponent(scope.incidentId)}/revisions/${encodeURIComponent(scope.incidentRevisionId)}/evidence-snapshots/${encodeURIComponent(scope.evidenceSnapshotId)}/citations/${encodeURIComponent(citationId)}`,
    undefined,
    options,
  );

/* ------------------------------------------------------------- telemetry */

/** `startTime`/`endTime` are mandatory: the API refuses an unbounded window. */
export const searchLogs = (query, options) =>
  apiGet(
    "/telemetry/logs",
    {
      clusterId: query.clusterId,
      namespace: query.namespace,
      workload: query.workload,
      pod: query.pod,
      container: query.container,
      node: query.node,
      severity: query.severity,
      search: query.search,
      traceId: query.traceId,
      startTime: query.startTime,
      endTime: query.endTime,
      limit: query.limit,
      cursor: query.cursor,
    },
    options,
  );

export const queryMetrics = (query, options) =>
  apiGet(
    "/telemetry/metrics",
    {
      clusterId: query.clusterId,
      metricName: query.metricName,
      namespace: query.namespace,
      workload: query.workload,
      pod: query.pod,
      container: query.container,
      node: query.node,
      startTime: query.startTime,
      endTime: query.endTime,
      bucket: query.bucketMs,
      aggregations: query.aggregations,
      limit: query.limit,
    },
    options,
  );

export const searchKubernetesEvents = (query, options) =>
  apiGet(
    "/telemetry/kubernetes-events",
    {
      clusterId: query.clusterId,
      namespace: query.namespace,
      workload: query.workload,
      pod: query.pod,
      node: query.node,
      reason: query.reason,
      type: query.type,
      resourceName: query.resourceName,
      resourceKind: query.resourceKind,
      startTime: query.startTime,
      endTime: query.endTime,
      limit: query.limit,
      cursor: query.cursor,
    },
    options,
  );

/**
 * Everything retained about one resource in a window.
 * `resourceId` is `<scope>:<cluster>:<namespace>:<name>[:<container>]`, already
 * percent-encoded per segment by the backend's encoder — so it is passed through whole.
 */
export const getResourceTimeline = (resourceId, query, options) =>
  apiGet(
    `/resources/${resourceId}/timeline`,
    {
      startTime: query.startTime,
      endTime: query.endTime,
      limit: query.limit,
      severity: query.severity,
      metricNames: query.metricNames,
    },
    options,
  );

/* ------------------------------------------------------------- baselines */

export const listBaselines = (filter = {}, options) =>
  apiGet(
    "/baselines",
    {
      clusterId: filter.clusterId,
      namespace: filter.namespace,
      workload: filter.workload,
      metricName: filter.metricName,
      window: filter.window,
      status: filter.status,
      limit: filter.limit,
    },
    options,
  );

export const getBaseline = (resourceId, metricName, { window } = {}, options) =>
  apiGet(
    `/baselines/${resourceId}/${encodeURIComponent(metricName)}`,
    { window },
    options,
  );

/* --------------------------------------------------------- notifications */

export const listContacts = (options) => apiGet("/contacts", undefined, options);
export const createContact = (body, options) => apiPost("/contacts", body, options);
export const updateContact = (id, body, options) =>
  apiPatch(`/contacts/${encodeURIComponent(id)}`, body, options);
export const getVoiceAgentStatus = (options) =>
  apiGet("/voice-agent/status", undefined, options);
export const listVoiceAgentDeliveries = (options) =>
  apiGet("/voice-agent/deliveries", undefined, options);
export const requestVoiceAgentTestCall = (phoneNumber, options) =>
  apiPost("/voice-agent/test-call", { phoneNumber }, options);
export const getClusterWhatsApp = (clusterId, options) =>
  apiGet(`/clusters/${encodeURIComponent(clusterId)}/whatsapp`, undefined, options);
export const importClusterEndUsers = (clusterId, file, consentConfirmed, options) => {
  const form = new FormData();
  form.append("file", file);
  form.append("consentConfirmed", String(consentConfirmed));
  return apiPostForm(`/clusters/${encodeURIComponent(clusterId)}/whatsapp/contacts/import`, form, options);
};
export const deleteClusterEndUser = (clusterId, contactId, options) =>
  apiDelete(`/clusters/${encodeURIComponent(clusterId)}/whatsapp/contacts/${encodeURIComponent(contactId)}`, options);
export const requestClusterWhatsAppTest = (clusterId, options) =>
  apiPost(`/clusters/${encodeURIComponent(clusterId)}/whatsapp/test`, undefined, options);
export const listNotificationGroups = (options) =>
  apiGet("/notification-groups", undefined, options);
export const listOnCallSchedules = (options) =>
  apiGet("/on-call/schedules", undefined, options);
export const getSlackIntegration = (options) =>
  apiGet("/integrations/slack", undefined, options);
export const createSlackIntegration = (body, options) =>
  apiPost("/integrations/slack", body, options);
export const updateSlackIntegration = (body, options) =>
  apiPatch("/integrations/slack", body, options);

/** Windows and severities the API accepts, for building filter controls. */
export const BASELINE_WINDOWS = ["1h", "6h", "24h", "7d"];
export const LOG_SEVERITIES = ["trace", "debug", "info", "warn", "error", "fatal", "unknown"];
export const ERROR_SEVERITIES = ["error", "fatal"];
export const INCIDENT_STATUSES = ["OPEN", "ACTIVE", "RESOLVED"];
export const INCIDENT_SEVERITIES = ["INFO", "WARNING", "HIGH", "CRITICAL"];
export const INCIDENT_CLASSIFICATIONS = [
  "MEMORY_EXHAUSTION",
  "RESOURCE_SATURATION",
  "WORKLOAD_CRASHING",
  "DEPLOYMENT_DEGRADATION",
  "NODE_FAILURE",
  "WORKLOAD_CONFIGURATION_FAILURE",
  "SCHEDULING_FAILURE",
  "APPLICATION_DEGRADATION",
  "APPLICATION_DEPENDENCY_FAILURE",
];

const playbookPath = (projectId) => `/projects/${encodeURIComponent(projectId)}/playbooks`;
export const getPlaybookOverview = (projectId, options) => apiGet(playbookPath(projectId), undefined, options);
export const createIncidentType = (projectId, value, options) => apiPost(`${playbookPath(projectId)}/incident-types`, value, options);
export const updateIncidentType = (projectId, id, value, options) => apiPatch(`${playbookPath(projectId)}/incident-types/${encodeURIComponent(id)}`, value, options);
export const deleteIncidentType = (projectId, id, options) => apiDelete(`${playbookPath(projectId)}/incident-types/${encodeURIComponent(id)}`, options);
export const createPlaybook = (projectId, value, options) => apiPost(`${playbookPath(projectId)}/definitions`, value, options);
export const validatePlaybook = (projectId, value, options) => apiPost(`${playbookPath(projectId)}/definitions/validate`, value, options);
export const updatePlaybook = (projectId, id, value, options) => apiPatch(`${playbookPath(projectId)}/definitions/${encodeURIComponent(id)}`, value, options);
export const deletePlaybook = (projectId, id, options) => apiDelete(`${playbookPath(projectId)}/definitions/${encodeURIComponent(id)}`, options);
export const setPlaybookMapping = (projectId, value, options) => apiPut(`${playbookPath(projectId)}/mappings`, value, options);
export const requestPlaybookRun = (projectId, value, options = {}) => {
  if (!options.idempotencyKey) throw new Error("Playbook run request requires an idempotency key");
  return apiPost(`${playbookPath(projectId)}/runs`, value,
    { ...options, headers: { ...options.headers, "Idempotency-Key": options.idempotencyKey } });
};
export const approvePlaybookRun = (projectId, id, options) => apiPost(`${playbookPath(projectId)}/runs/${encodeURIComponent(id)}/approve`, { confirmed: true }, options);
export const getPlaybookRunEvents = (projectId, id, after = 0, options) => apiGet(`${playbookPath(projectId)}/runs/${encodeURIComponent(id)}/events?after=${after}`, undefined, options);
export const cancelPlaybookRun = (projectId, id, options) => apiPost(`${playbookPath(projectId)}/runs/${encodeURIComponent(id)}/cancel`, { confirmed: true }, options);
export const reconcilePlaybookRun = (projectId, id, value, options) => apiPost(`${playbookPath(projectId)}/runs/${encodeURIComponent(id)}/reconcile`, value, options);
export const TIMELINE_METRIC_NAMES = [
  "k8s.container.memory.usage",
  "k8s.container.memory.limit",
  "k8s.container.cpu.usage",
  "k8s.container.restart_count",
];
