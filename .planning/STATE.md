# Frontend state

## 2026-12-22 cluster isolation

Ledger now sends the selected cluster with every query. Reports send it for analytics, trends, system summary, and export. Incident details assert the same cluster before loading evidence and actions. The workspace clears scoped page state and polling when the cluster changes and restores selection for the same signed-in user on reload. Web onboarding requires the target cluster's exported kubeconfig. Lint, build, all 129 tests, and the agentic SDLC gate passed. Chrome verified two populated clusters and one empty cluster with mocked API data, including refresh, navigation, and a delayed poll during switching.

## 2026-12-18 Runtime cluster selection

Runtime uses the cluster opened through Manage or View Logs for logs, metrics, and Kubernetes events. The cluster picker is removed, and opening `/runtime` without an active cluster redirects to Onboarded Clusters. Frontend lint, build, 128 tests, and the agentic verification gate passed. A Chrome run with two mocked clusters verified both entry points, reload, severity filtering, and the redirect.

## 2026-12-18 Clusters setup reminders

The Clusters bell opens a checklist for account MFA, first-cluster onboarding, Slack notifications, and the Calling Agent. The checklist reads existing session, cluster, and integration status. Admin-only checks follow the active plan. Failed or stale reads display an unavailable status and do not increase the missing count. WhatsApp is unavailable in this version. Frontend build, lint, 128 tests, and browser checks with mocked API responses passed.

## 2026-12-17 sign-in and password recovery design

Sign-in and forgot password share a responsive account-access layout with a sample incident timeline on desktop. Form labels, password visibility, and recovery feedback are accessible. Authentication and recovery requests retain their existing payloads and routing. Frontend lint, build, 125 tests, the control-plane check, and desktop/mobile browser checks with mocked auth responses passed.

The account pages now animate their entrance and sample incident signal, show motion while requests are pending, and animate the reset confirmation. Reduced-motion mode preserves the status messages without motion. Browser checks exercised both motion preferences and the existing mocked request flows.

The shared layout fits sign-in and forgot password to the visible viewport, with tighter spacing on shorter screens. The form panel can scroll internally when the viewport is unusually short so controls remain reachable. Edge layout checks passed across six viewport sizes, including a login validation error at 320 × 568.

The sign-in route waits for session verification and replaces its history entry with Onboarded Clusters for signed-in users. Existing password-change and MFA guards run at that destination. When the browser restores a cached signed-in page or login document, the frontend reloads it so the session check runs again. Edge checks with a mock API passed for old login history entries, profile sign-out, returning to a cached dashboard after sign-out, and the account setup flows.

On 2026-12-18, Chrome reproduced a remaining Back path from `/clusters` to the public landing page. The landing, sign-in, and forgot-password routes now share the signed-out guard. Chrome confirmed that Back through the original landing entry ends at `/clusters`, including across restored browser documents. The profile sign-out flow and public access for signed-out users still passed with mocked auth.

## 2026-12-10 playbook cluster selector

The Ansible playbook page now displays the selected cluster name and ID and replaces manual allowed-target ID entry with a dropdown for that cluster. Existing playbook definitions and backend scope rules are unchanged: a project-scoped playbook can request runs only for its selected cluster. Frontend lint, build, 123 tests and agentic gate passed; authenticated browser interaction was unavailable because the local preview was not running.

## 2026-12-10 remediation request safety slice

The Ansible panel now confirms a manual request before submission and sends a stable idempotency key across retries; changing the selected playbook or variables starts a new intent. The API still refuses approval/execution. Lint, build, tests and agentic gate passed. Live browser/cluster execution remains unverified, and the backend migration 0036 could not be applied while local PostgreSQL/Docker were unavailable.

## Enterprise billing slice

The landing, checkout and billing dashboard consume the backend catalog. Admins can select Enterprise for upgrade, inspect Stripe-backed billing history, and use Stripe for payment and cancellation. UI acceptance for real test-mode checkout remains open; the panel continues to report that execution is unavailable.

## Ansible playbook panel (2026-12-04)

`feature/ansible-playbook-panel` adds an Enterprise-gated cluster panel for incident types, categorized playbooks, mappings, manual requests, syntax-check availability, and approval status. The backend currently refuses approval/execution until the owner resolves the production-execution safety policy; the panel reports this as unavailable. Phase 3/4 acceptance remains unchanged.

## Proposed Phase 4 (2026-12-02)

The frontend Static Code Analysis page, graph explorer, CI/deployment view and incident candidate panel are implemented against the owner-approved PostgreSQL backend contract. The repository-connection form now offers cluster-scoped incident workload choices matching the backend correlation key, with manual entry for workloads without incidents. Lint/build and automated tests pass; live provider acceptance remains open. Existing Phase 1-3 parity work remains open.

## Current focus

Phase 3 diagnosis workspace implemented as an exact-scope frontend surface. Runtime activation is blocked until the incident read contract exposes the backend revision/snapshot scope.

## Status

Active. Backend Phase 3 is implemented through Plan 03-07, while G2 remains blocked pending the human/live evidence described in `Faultline-Backend/.planning/phases/03-integrated-incident-diagnosis/03-08-PLAN.md`.

## Current acceptance criteria

- Diagnosis UI is exact-scope by incident revision and evidence snapshot.
- Authoritative diagnosis is shown only for backend-validated output.
- Stale, unavailable, invalid, partial-history, and manual-retry states are distinct.
- Evidence, blast radius, hypotheses, and citations remain bounded and inspectable.
- No UI exposes mutation, Secret, admin, or production-execution controls from the read-only diagnosis path.

## Completed in this slice

- Added a Diagnosis tab to incident detail.
- Added exact-scope investigation, citation detail, read-only `kubectl_read` test, authoritative hypothesis rendering, and provider failure messaging.
- Refused to infer scope when the backend incident response does not provide revision/snapshot identifiers.

## Validation evidence

Validation: frontend lint, build, 120 tests, agentic SDLC gate, and `git diff --check` passed. Browser user-flow verification and backend changes were not run; runtime diagnosis remains blocked on the missing scope exposure.
## 2026-12-10 remediation runner UI

The Enterprise playbook panel now confirms human approval of the exact playbook snapshot, polls bounded task/state events, displays progress and terminal outcomes, supports cancellation, and lets an admin reconcile an unknown outcome with evidence. It continues to disable approval when the backend reports no healthy worker. The backend migration, worker, and disposable-cluster test evidence are recorded in the backend Phase 5 state. Authenticated browser acceptance remains open.

## 2026-12-11 owner-directed remediation completion

The owner marked the implemented remediation-runner feature complete and directed merge to frontend main and backend master. This is administrative completion; authenticated browser acceptance and production worker deployment remain unverified release follow-ups, not passing checks. The frontend API/UI contract remains paired with backend Phase 5.

## 2026-12-17 subscription organization names

The public Subscribe page displays Organization name for every plan. It is optional for Basic and Pro, required for Enterprise, and is forwarded through both free signup and hosted checkout. The terms checkbox and payment-security lock use two-column rows aligned to the first line of left-aligned wrapping text.
