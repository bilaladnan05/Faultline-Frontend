import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import test from "node:test";
import { getSetupChecks } from "../src/components/layout/setup-checks.js";

const root = resolve(import.meta.dirname, "..");
const read = (path) => readFileSync(resolve(root, path), "utf8");

test("the shared top bar exposes working navigation controls", () => {
  const topBar = read("src/components/layout/TopBar.jsx");
  assert.match(topBar, /onSubmit=\{submitSearch\}/);
  assert.match(topBar, /navigate\(term \? `\/ledger\?search=/);
  assert.match(topBar, /onClick=\{\(\) => navigate\("\/alerts"\)\}/);
  assert.match(topBar, /aria-label="Breadcrumb"/);
  assert.match(topBar, /<Modal onClose=\{\(\) => setShowHelp\(false\)\} labelledBy="topbar-help-title"/);
  assert.match(topBar, /unresolved\.data > 0 && <span/);
});

test("global search is consumed by the incident ledger", () => {
  const ledger = read("src/pages/LedgerPage.jsx");
  assert.match(ledger, /useSearchParams\(\)/);
  assert.match(ledger, /searchParams\.get\("search"\)/);
});

test("the clusters home header opts out of search and help", () => {
  const topBar = read("src/components/layout/TopBar.jsx");
  const clusters = read("src/pages/DeploymentsPage.jsx");
  assert.match(topBar, /showSearchAndHelp = true/);
  assert.match(topBar, /showSearchAndHelp && \(\s*<form onSubmit=\{submitSearch\}/);
  assert.match(topBar, /showSearchAndHelp && \(\s*<button[^\n]*aria-label="Open help"/);
  assert.match(clusters, /<TopBar\s+breadcrumbs=\{\["Clusters"\]\}\s+showSearchAndHelp=\{false\}/);
});

test("the home bell links confirmed setup gaps to the relevant settings", () => {
  const checks = getSetupChecks({
    mfaEnabled: false,
    clusters: { data: [] },
    slack: { data: { slackEnabled: false, botTokenConfigured: true, slackIncidentChannelId: "default" } },
    voice: { data: { stale: false, configured: false } },
  });
  assert.deepEqual(checks.filter((check) => check.state === "missing").map((check) => check.to), [
    "/security/mfa", "/clusters/onboarding", "/integrations", "/voice-agent",
  ]);
  assert.match(read("src/pages/DeploymentsPage.jsx"), /alertsControl=\{<SetupReminders clusters=\{registered\} \/>\}/);
});

test("setup checks distinguish completed, stale, failed, and inaccessible features", () => {
  const member = getSetupChecks({ mfaEnabled: true });
  assert.deepEqual(member.map((check) => check.state), ["ready"]);
  const admin = getSetupChecks({
    mfaEnabled: true,
    clusters: { loading: true },
    slack: { error: new Error("Unavailable"), data: { slackEnabled: false } },
    voice: { data: { stale: true, configured: false } },
  });
  assert.deepEqual(admin.map((check) => check.state), ["ready", "checking", "unavailable", "unavailable"]);
  const configured = getSetupChecks({
    mfaEnabled: true,
    clusters: { data: [{ id: "cluster-1" }] },
    slack: { data: { slackEnabled: true, botTokenConfigured: true, slackIncidentChannelId: "default" } },
    voice: { data: { stale: false, configured: true } },
  });
  assert.ok(configured.every((check) => check.state === "ready"));
});
