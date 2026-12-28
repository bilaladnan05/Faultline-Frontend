import test from "node:test";
import assert from "node:assert/strict";
import { getCodeRepositories, getCodeGraph, getCodeActivity, getIncidentCodeCandidates,
  disconnectCodeConnection, getCodeConnection, getCodeGrant, getAvailableCodeRepositories } from "../src/api/endpoints.js";

const previousFetch = globalThis.fetch;

test("code intelligence reads retain project, repository and incident scope", async () => {
  const calls = [];
  globalThis.fetch = async (url, init) => {
    calls.push({ url: String(url), method: init.method, credentials: init.credentials });
    return new Response("{}", { status: 200, headers: { "content-type": "application/json" } });
  };
  try {
    await getCodeRepositories("project/1");
    await getCodeGraph("project/1", "repo/2", { focus: "file:src/app.ts" });
    await getCodeActivity("project/1", "repo/2");
    await getIncidentCodeCandidates("project/1", "incident/3");
    await getCodeGrant("project/1", "grant/4");
    await getAvailableCodeRepositories("project/1", 5, "grant/4");
    assert.deepEqual(calls.map((call) => call.url), [
      "/api/projects/project%2F1/code/repositories",
      "/api/projects/project%2F1/code/repositories/repo%2F2/graph?focus=file%3Asrc%2Fapp.ts",
      "/api/projects/project%2F1/code/repositories/repo%2F2/activity",
      "/api/projects/project%2F1/incidents/incident%2F3/code-candidates",
      "/api/projects/project%2F1/code/oauth/grant/grant%2F4",
      "/api/projects/project%2F1/code/installations/5/repositories?grant=grant%2F4",
    ]);
    assert.ok(calls.every((call) => call.credentials === "include"));
  } finally { globalThis.fetch = previousFetch; }
});

test("saved GitHub connection is read and removed for the selected cluster", async () => {
  const calls = [];
  globalThis.fetch = async (url, init) => {
    calls.push([init.method, String(url)]);
    return init.method === "DELETE"
      ? new Response(null, { status: 204 })
      : new Response('{"grantId":"grant-1"}', { status: 200, headers: { "content-type": "application/json" } });
  };
  try {
    assert.deepEqual(await getCodeConnection("project/1"), { grantId: "grant-1" });
    await disconnectCodeConnection("project/1");
    assert.deepEqual(calls, [
      ["GET", "/api/projects/project%2F1/code/oauth/connection"],
      ["DELETE", "/api/projects/project%2F1/code/oauth/connection"],
    ]);
  } finally { globalThis.fetch = previousFetch; }
});
