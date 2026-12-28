import test from "node:test";
import assert from "node:assert/strict";
import {
  approvalBlocker, filterRuns, invalidVariables, linkedTo, parseNames, toPlaybookDraft, toPlaybookPayload, triggerBlocker, triggerChanges, triggersOf, DETECTIONS, undeclaredVariables,
} from "../src/components/playbooks/playbookView.js";
import { INCIDENT_CLASSIFICATIONS } from "../src/api/endpoints.js";

const playbook = {
  id: "p1", name: "Restart", description: "", content: "- hosts: localhost", requiredVariables: ["namespace"],
  allowedTargets: ["cluster-a", "cluster-b"], environment: "production", updatedAt: "2026-01-01T00:00:00.000Z",
};

test("editing a playbook changes only the selected cluster's access", () => {
  const draft = toPlaybookDraft(playbook, "cluster-a");
  assert.equal(draft.allowed, true);
  assert.deepEqual(toPlaybookPayload(draft, playbook, "cluster-a").allowedTargets, ["cluster-b", "cluster-a"]);
  assert.deepEqual(toPlaybookPayload({ ...draft, allowed: false }, playbook, "cluster-a").allowedTargets, ["cluster-b"]);
  assert.deepEqual(toPlaybookPayload(toPlaybookDraft(undefined, "cluster-a"), undefined, "cluster-a").allowedTargets, ["cluster-a"]);
});

test("variable helpers parse, validate and find undeclared names", () => {
  assert.deepEqual(parseNames(" namespace, app\napp "), ["namespace", "app"]);
  assert.deepEqual(invalidVariables(["ok_1", "1bad", "no-dash"]), ["1bad", "no-dash"]);
  assert.deepEqual(undeclaredVariables("a: {{ namespace }}\nb: {{app}}\nc: {{ app }}", ["namespace"]), ["app"]);
});

test("a linked playbook explains why it will not be requested automatically", () => {
  const type = { classification: "MEMORY_EXHAUSTION" };
  const ready = { ...playbook, requiredVariables: [] };
  assert.equal(triggerBlocker(type, ready, "cluster-a"), null);
  assert.match(triggerBlocker({ classification: null }, ready, "cluster-a"), /manual only/);
  assert.match(triggerBlocker(type, playbook, "cluster-a"), /variables/);
  assert.match(triggerBlocker(type, ready, "cluster-z"), /not allowed/);
});

test("approval is blocked for changed playbooks and an offline worker", () => {
  const run = { playbookId: "p1", playbookSnapshot: playbook };
  assert.equal(approvalBlocker(run, [playbook], true), null);
  assert.match(approvalBlocker(run, [playbook], false), /offline/);
  assert.match(approvalBlocker(run, [{ ...playbook, updatedAt: "2026-01-02T00:00:00.000Z" }], true), /changed/);
  assert.match(approvalBlocker(run, [], true), /changed/);
});

test("runs that need a person are grouped together and links resolve both ways", () => {
  const runs = ["pending_approval", "running", "succeeded", "unknown"].map((status) => ({ status }));
  assert.deepEqual(filterRuns(runs, "approval").map((run) => run.status), ["pending_approval", "unknown"]);
  assert.equal(filterRuns(runs, "all").length, 4);
  const data = { playbooks: [playbook], incidentTypes: [{ id: "t1" }, { id: "t2" }], mappings: [{ incidentTypeId: "t1", playbookId: "p1" }] };
  assert.deepEqual(linkedTo(data, { typeId: "t1" }), [playbook]);
  assert.deepEqual(linkedTo(data, { typeId: "t2" }), []);
  assert.deepEqual(linkedTo(data, { playbookId: "p1" }), [{ id: "t1" }]);
});

test("every detection the API reports can be chosen as a trigger", () => {
  assert.deepEqual(DETECTIONS.map(({ id }) => id).sort(), [...INCIDENT_CLASSIFICATIONS].sort());
});

test("choosing triggers reuses incident types, creates missing ones and leaves manual links alone", () => {
  const type = (id, name, classification) => ({ id, name, classification });
  const data = {
    playbooks: [playbook],
    incidentTypes: [type("t1", "OOM", "MEMORY_EXHAUSTION"), type("t2", "Crashes", "WORKLOAD_CRASHING"), type("t3", "Node failure", null)],
    mappings: ["t1", "t3"].map((incidentTypeId) => ({ incidentTypeId, playbookId: "p1" })),
  };
  assert.deepEqual([...triggersOf(data, "p1")], ["MEMORY_EXHAUSTION"]);
  assert.deepEqual(triggerChanges(data, "p1", triggersOf(data, "p1")), { link: [], unlink: [], create: [] });
  const changes = triggerChanges(data, "p1", new Set(["WORKLOAD_CRASHING", "NODE_FAILURE"]));
  assert.deepEqual(changes.unlink, ["t1"]);
  assert.deepEqual(changes.link, ["t2"]);
  assert.deepEqual(changes.create, [{ name: "Node failure (detected)", description: "", category: "infrastructure", classification: "NODE_FAILURE" }]);
});
