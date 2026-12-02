# Frontend Static Code Analysis plan

Status: proposed. The backend `.planning/phases/04-static-code-analysis/04-PLAN.md` owns the phase contract; this document records frontend acceptance and does not freeze API paths or payloads before the 04-01 owner decision.

## Operator paths

1. A project admin opens repository settings, starts the provider installation/selection flow, sees only repositories authorized to that project, and can see sync/revocation state. Removed access hides graph/source and blocks refresh.
2. An operator opens a repository's graph at a labeled commit SHA, searches or filters entities, expands a bounded neighborhood, and opens a file/symbol location. A list alternative exposes the same nodes and edges without a canvas.
3. An operator opens CI activity, sees recent workflow runs and attempt numbers, actual jobs/stages, deployment evidence or its absence, status, timestamps, commit SHA/message/author and provider deep link. Loading, stale, empty, partial and provider-unavailable states are separate.
4. A responder opens an incident and sees ranked source candidates tied to incident revision, repository and graph SHA. Each candidate links to source, graph context, CI/deployment facts and the operational evidence used. If deployment SHA or workload mapping is absent, the UI says evidence is insufficient and avoids a culprit claim.

## Implementation order

- After backend 04-01 contract approval, extend the existing API client/endpoints with project-scoped repository, graph, CI and incident-code reads. Keep auth and error handling consistent with the current diagnosis workspace.
- Ship the 04-02 tracer with repository status and a bounded graph view using one immutable SHA; do not fetch the whole graph into the browser.
- Expand graph search/type filters, accessible list, source drilldown and performance limits with backend 04-03.
- Add CI run timeline and deployment evidence states with backend 04-04.
- Add incident candidate panel with exact revision/graph version and inspectable evidence with backend 04-05.
- Test navigation, cross-project denial, stale/revoked binding, missing graph, provider outage and missing deployment mapping. Run lint, build, tests, agentic gate and browser interaction checks before release.

No frontend implementation or dependency selection is approved by this planning document. Canvas library choice follows a representative graph size/accessibility spike in 04-03.
