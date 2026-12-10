import test from "node:test";
import assert from "node:assert/strict";
import { getPlaybookOverview, createIncidentType, createPlaybook, setPlaybookMapping, requestPlaybookRun, approvePlaybookRun } from "../src/api/endpoints.js";

test("playbook requests preserve project scope and authenticated JSON payloads", async () => {
  const before = globalThis.fetch;
  const calls = [];
  globalThis.fetch = async (url, options) => {
    calls.push({ url: String(url), method: options.method, credentials: options.credentials, headers: options.headers, body: options.body && JSON.parse(options.body) });
    return new Response("{}", { status: 200, headers: { "content-type": "application/json" } });
  };
  try {
    await getPlaybookOverview("cluster/1");
    await createIncidentType("cluster/1", { name: "Crash", category: "application" });
    await createPlaybook("cluster/1", { name: "Inspect", content: "- hosts: all" });
    await setPlaybookMapping("cluster/1", { incidentTypeId: "type-1", playbookId: "book-1", enabled: true });
    await requestPlaybookRun("cluster/1", { playbookId: "book-1", target: "cluster/1", environment: "production", variables: {}, confirmed: true }, { idempotencyKey: "manual-run-request-1" });
    await approvePlaybookRun("cluster/1", "run/1");
    assert.deepEqual(calls.map(({ url, method }) => [method, url]), [
      ["GET", "/api/projects/cluster%2F1/playbooks"],
      ["POST", "/api/projects/cluster%2F1/playbooks/incident-types"],
      ["POST", "/api/projects/cluster%2F1/playbooks/definitions"],
      ["PUT", "/api/projects/cluster%2F1/playbooks/mappings"],
      ["POST", "/api/projects/cluster%2F1/playbooks/runs"],
      ["POST", "/api/projects/cluster%2F1/playbooks/runs/run%2F1/approve"],
    ]);
    assert.ok(calls.every((call) => call.credentials === "include"));
    assert.deepEqual(calls[4].body.variables, {});
    assert.equal(calls[4].headers["Idempotency-Key"], "manual-run-request-1");
  } finally { globalThis.fetch = before; }
});
