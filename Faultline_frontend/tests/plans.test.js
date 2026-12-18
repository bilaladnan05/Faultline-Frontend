import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { afterEach, test } from "node:test";
import { createBillingPortal, createFreeAccount, createPlanUpgrade, getEntitlements, syncBillingSubscription } from "../src/api/endpoints.js";
import { FEATURES, clusterLimit, lockFor, planIncludes } from "../src/auth/plans.js";

const root = resolve(import.meta.dirname, "..");
const read = (path) => readFileSync(resolve(root, path), "utf8");

/** What `/billing/entitlements` answers for a Basic organization. */
const basic = {
  plan: "basic",
  planName: "Basic",
  enforced: true,
  limits: { clusters: 1 },
  usage: { clusters: 1 },
  features: ["clusters", "cluster-onboarding", "incidents", "alerts", "incident-ledger"].map((id) => ({ id })),
  locked: [
    { id: "team-management", label: "Team & Roles", requiredPlan: "pro", requiredPlanName: "Pro" },
    { id: "log-aggregator", label: "Runtime", requiredPlan: "pro", requiredPlanName: "Pro" },
    { id: "auto-remediation", label: "Remediation", requiredPlan: "enterprise", requiredPlanName: "Enterprise" },
  ],
};

const originalFetch = globalThis.fetch;
afterEach(() => {
  globalThis.fetch = originalFetch;
});

test("the frontend's module ids match the backend's tiers", () => {
  // Basic, Pro and Enterprise modules, in the ids @faultline/billing enforces.
  assert.deepEqual(Object.values(FEATURES), [
    "clusters", "cluster-onboarding", "incidents", "alerts", "incident-ledger",
    "team-management", "integrations", "log-aggregator", "reporting", "voice-call-agent",
    "auto-remediation",
  ]);
});

test("a plan includes its own modules and locks the rest with the tier that unlocks them", () => {
  assert.ok(planIncludes(basic, FEATURES.INCIDENTS));
  assert.ok(!planIncludes(basic, FEATURES.LOG_AGGREGATOR));
  assert.equal(lockFor(basic, FEATURES.INCIDENTS), null);
  assert.equal(lockFor(basic, FEATURES.LOG_AGGREGATOR).requiredPlanName, "Pro");
  assert.equal(lockFor(basic, FEATURES.AUTO_REMEDIATION).requiredPlanName, "Enterprise");
  assert.equal(clusterLimit(basic), 1);
});

test("unknown or unenforced entitlements lock nothing, leaving the API to decide", () => {
  assert.ok(planIncludes(null, FEATURES.REPORTING));
  assert.ok(planIncludes({ ...basic, enforced: false }, FEATURES.REPORTING));
  assert.equal(lockFor(null, FEATURES.REPORTING), null);
  assert.equal(clusterLimit(null), null);
  assert.equal(clusterLimit({ ...basic, enforced: false }), null);
});

test("entitlements are read from the billing endpoint", async () => {
  globalThis.fetch = async (url, options) => {
    getEntitlements.last = { url: String(url), options };
    return new Response(JSON.stringify(basic), { status: 200, headers: { "content-type": "application/json" } });
  };
  assert.deepEqual(await getEntitlements(), basic);
  assert.equal(getEntitlements.last.url, "/api/billing/entitlements");
  assert.equal(getEntitlements.last.options.method, "GET");
});

test("billing management opens through the authenticated Stripe portal endpoint", async () => {
  globalThis.fetch = async (url, options) => {
    createBillingPortal.last = { url: String(url), options };
    return new Response(
      JSON.stringify({ portalUrl: "https://billing.stripe.test/session/portal_1" }),
      { status: 200, headers: { "content-type": "application/json" } },
    );
  };
  assert.deepEqual(await createBillingPortal(), {
    portalUrl: "https://billing.stripe.test/session/portal_1",
  });
  assert.equal(createBillingPortal.last.url, "/api/billing/portal");
  assert.equal(createBillingPortal.last.options.method, "POST");

  const page = read("src/pages/SubscriptionPage.jsx");
  assert.match(page, /window\.location\.assign\(portalUrl\)/);
  assert.match(page, /Update payment methods, view invoices, and manage renewal or cancellation settings/);
  assert.doesNotMatch(page, /4242|Expires 08 \/ 26|July 17, 2026/);
});

test("Basic to Pro upgrade opens authenticated Stripe checkout", async () => {
  globalThis.fetch = async (url, options) => {
    createPlanUpgrade.last = { url: String(url), options };
    return new Response(
      JSON.stringify({ checkoutUrl: "https://checkout.stripe.test/upgrade_1" }),
      { status: 201, headers: { "content-type": "application/json" } },
    );
  };
  const result = await createPlanUpgrade("pro");
  assert.equal(result.checkoutUrl, "https://checkout.stripe.test/upgrade_1");
  assert.equal(createPlanUpgrade.last.url, "/api/billing/upgrade");
  assert.equal(createPlanUpgrade.last.options.method, "POST");
  assert.deepEqual(JSON.parse(createPlanUpgrade.last.options.body), { plan: "pro" });

  const page = read("src/pages/SubscriptionPage.jsx");
  assert.match(page, /await createPlanUpgrade\(plan\.id\)/);
  assert.match(page, /window\.location\.assign\(checkoutUrl\)/);
  assert.match(page, /await refreshEntitlements\(\)/);
  assert.match(page, /fresh\?\.plan === upgradeTarget/);
  assert.doesNotMatch(page, /Upgrade to \$\{plan\.name\} initiated/);
});

test("the subscription page synchronizes Stripe before showing renewal state", async () => {
  globalThis.fetch = async (url, options) => {
    syncBillingSubscription.last = { url: String(url), options };
    return new Response(JSON.stringify({ synchronized: true }), {
      status: 201,
      headers: { "content-type": "application/json" },
    });
  };
  assert.deepEqual(await syncBillingSubscription(), { synchronized: true });
  assert.equal(syncBillingSubscription.last.url, "/api/billing/sync");
  assert.equal(syncBillingSubscription.last.options.method, "POST");

  const page = read("src/pages/SubscriptionPage.jsx");
  assert.match(page, /syncBillingSubscription\(\)/);
  assert.match(page, /\.then\(\(\) => refreshEntitlements\(\)\)/);
});

test("the free plan creates an account without opening Stripe", async () => {
  globalThis.fetch = async (url, options) => {
    createFreeAccount.last = { url: String(url), options };
    return new Response(
      JSON.stringify({ created: true, email: "free@example.com", deliveryPending: false }),
      { status: 201, headers: { "content-type": "application/json" } },
    );
  };

  const result = await createFreeAccount({ email: "free@example.com" });
  assert.equal(result.created, true);
  assert.equal(createFreeAccount.last.url, "/api/billing/free-signup");
  assert.equal(createFreeAccount.last.options.method, "POST");

  const page = read("src/pages/SubscribePage.jsx");
  const styles = read("src/styles/landing.css");
  assert.match(page, /if \(free\)/);
  assert.match(page, /await createFreeAccount\(/);
  assert.match(page, /organizationName: form\.organizationName\.trim\(\) \|\| undefined/);
  assert.match(page, /No card or payment provider is required for the free plan/);
  assert.match(page, /className="hint secure-hint"[\s\S]*?<Lock[\s\S]*?<span>/);
  assert.match(styles, /\.secure-hint\s*\{[\s\S]*?grid-template-columns:[\s\S]*?text-align: left/);
  assert.match(styles, /\.check\s*\{[\s\S]*?grid-template-columns:[\s\S]*?text-align: left/);
  assert.match(page, /disabled=\{!freeTier && entry\.available === false\}/);
});

test("every plan accepts organization details and Enterprise requires them", () => {
  const page = read("src/pages/SubscribePage.jsx");
  assert.match(page, /required=\{enterprise\}/);
  assert.doesNotMatch(page, /\{enterprise && \([\s\S]*?sub-organization/);
  assert.match(page, /entry\.priceLabel/);
  assert.doesNotMatch(page, /Enterprise coming soon/);
});

test("the subscription page marks the plan returned by entitlements as current", () => {
  const page = read("src/pages/SubscriptionPage.jsx");
  assert.match(page, /const \{ entitlements, isAuthenticated, isAdmin, loading, refreshEntitlements \} = useAuth\(\)/);
  assert.match(page, /const currentPlan = entitlements\?\.plan/);
  assert.match(page, /const isCurrent = plan\.id === currentPlan/);
  assert.doesNotMatch(page, /current:\s*true/);
});

test("the subscription page displays the subscription status returned by entitlements", () => {
  const page = read("src/pages/SubscriptionPage.jsx");
  assert.match(page, /entitlements\.subscriptionStatus/);
  for (const status of ["active", "past_due", "canceled", "incomplete"])
    assert.match(page, new RegExp(`${status}: \\{`));
  for (const label of ["Active", "Past due", "Cancelled", "Incomplete"])
    assert.match(page, new RegExp(`label: "${label}"`));
  assert.match(page, /aria-label="Subscription status"/);
  assert.match(page, /entitlements\?\.subscriptionPeriodEnd/);
  assert.match(page, /entitlements\.cancelAtPeriodEnd/);
  assert.match(page, /plan renews on/);
  assert.match(page, /Your organization will switch to Basic automatically/);
  assert.match(page, /aria-label=\{billingDate\.label\}/);
});

test("the cluster onboarding page displays real cluster usage and allowance", () => {
  const page = read("src/pages/ClusterOnboardingPage.jsx");
  const subscription = read("src/pages/SubscriptionPage.jsx");
  assert.match(page, /entitlements\?\.usage\?\.clusters/);
  assert.match(page, /aria-label="Cluster allowance"/);
  assert.match(page, /aria-label="Cluster allowance used"/);
  assert.doesNotMatch(page, /Usage across your organization|Registered clusters/);
  assert.doesNotMatch(subscription, /Registered clusters|Cluster allowance used/);
});

test("the session loads the tier with the identity and exposes hasFeature", () => {
  const auth = read("src/auth/AuthContext.jsx");
  assert.match(auth, /if \(fresh\.mustChangePassword\) return;\s*const granted = await readEntitlements/);
  assert.match(auth, /session\.user\?\.mustChangePassword \? null : await readEntitlements\(\)/);
  assert.match(auth, /hasFeature: \(feature\) => planIncludes\(entitlements, feature\)/);
  assert.match(auth, /setEntitlements\(null\);/);
});

test("every Pro and Enterprise page is gated on its route", () => {
  const app = read("src/app/App.jsx");
  for (const [feature, page] of [
    ["AUTO_REMEDIATION", "PRIssuancePage"],
    ["INTEGRATIONS", "IntegrationsPage"],
    ["LOG_AGGREGATOR", "RuntimeMonitoringPage"],
    ["REPORTING", "ReportingPage"],
    ["VOICE_AGENT", "VoiceAgentPage"],
    ["TEAM_MANAGEMENT", "TeamRolesPage"],
  ])
    assert.match(
      app,
      new RegExp(`<RequireFeature feature=\\{FEATURES\\.${feature}\\}>\\s*<${page} />`),
      `${page} is gated by ${feature}`,
    );
  // Basic pages are on every plan and stay ungated.
  for (const page of ["AlertsPage", "LedgerPage", "IncidentDetailPage"])
    assert.match(app, new RegExp(`element=\\{<${page} />\\}`));
});

test("the Incident Ledger is the incidents list, and incident details remain", () => {
  const app = read("src/app/App.jsx");
  const detail = read("src/pages/IncidentDetailPage.jsx");
  assert.match(app, /path="incidents" element=\{<Navigate to="\/ledger" replace \/>\}/);
  assert.match(app, /path="incidents\/:id" element=\{<IncidentDetailPage \/>\}/);
  assert.doesNotMatch(app, /IncidentsListPage/);
  assert.match(detail, /navigate\('\/ledger'\)/);
});

test("the ledger carries the list's search, filters and live refresh", () => {
  const ledger = read("src/pages/LedgerPage.jsx");
  // Every filter goes to the API and is retained in the URL.
  assert.match(ledger, /listIncidents\([\s\S]*search: deferredSearch[\s\S]*classification[\s\S]*severity[\s\S]*service: deferredService[\s\S]*from: localInstant\(from\)[\s\S]*to: localInstant\(to\)[\s\S]*status/);
  assert.match(ledger, /useSearchParams/);
  assert.match(ledger, /aria-label="Filter by incident type"/);
  assert.match(ledger, /aria-label="Filter by severity"/);
  assert.match(ledger, /aria-label="Filter by affected service"/);
  assert.match(ledger, /aria-label="Detected from"/);
  assert.match(ledger, /aria-label="Detected to"/);
  assert.match(ledger, /aria-label="Filter by resolution status"/);
  assert.match(ledger, /<IncidentSearchField label="Search incidents"/);
  assert.match(ledger, /<StaleBanner error=\{query\.data \? query\.error : null\}/);
  // Newest first, and every row still opens the incident's details page.
  assert.match(ledger, /Date\.parse\(b\.firstSeen\) - Date\.parse\(a\.firstSeen\)/);
  assert.match(ledger, /navigate\(`\/incidents\/\$\{encodeURIComponent\(entry\.id\)\}`\)/);
});

test("a locked module explains itself instead of rendering", () => {
  const guards = read("src/auth/guards.jsx");
  const locked = read("src/pages/PlanLockedPage.jsx");
  assert.match(guards, /hasFeature\(feature\) \? children : <PlanLockedPage feature=\{feature\} \/>/);
  assert.match(locked, /lockFor\(entitlements, feature\)/);
  assert.match(locked, /Ask your organization's administrator to upgrade/);
});

test("the sidebar marks every page with its module and locks what the plan lacks", () => {
  const sidebar = read("src/components/layout/Sidebar.jsx");
  const nav = sidebar.match(/const NAV = \{([\s\S]*?)\n\};/)?.[1];
  assert.ok(nav, "NAV is declared");
  const items = nav.split("\n").filter((line) => /^\s+\w+: \{ to:/.test(line));
  assert.equal(items.length, 15);
  for (
    const item of items.filter(
      (item) =>
        !item.includes("security:") &&
        !item.includes("audit:") &&
        !item.includes("subscription:") &&
        !item.includes("code:"),
    )
  )
    assert.match(item, /feature: FEATURES\.\w+ \}/);
  assert.match(nav, /security: \{ to: "\/security\/mfa"/);
  assert.match(nav, /audit: \{ to: "\/admin\/audit"/);
  assert.match(nav, /subscription: \{ to: "\/admin\/subscription"/);
  assert.match(sidebar, /const lock = lockFor\(entitlements, feature\)/);
  assert.match(sidebar, /<Lock size=\{9\} \/> \{lock\.requiredPlanName\}/);
});

test("the Basic cluster allowance is shown before the form, and the API's refusal is shown as-is", () => {
  const page = read("src/pages/ClusterOnboardingPage.jsx");
  const form = read("src/components/clusters/ClusterOnboardingForm.jsx");
  const states = read("src/components/ui/AsyncState.jsx");
  assert.match(page, /const atLimit = limit !== null && Boolean\(clusters\.data\) && used >= limit/);
  assert.match(page, /atLimit \? \(\s*<ClusterLimitNotice/);
  assert.match(form, /caught\?\.status === 403 && !caught\?\.body\?\.requiredPlan/);
  assert.match(states, /error\.status === 403 && error\.body\?\.requiredPlanName/);
});
