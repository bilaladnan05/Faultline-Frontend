import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";

const root = resolve(import.meta.dirname, "..");
const read = (path) => readFileSync(resolve(root, path), "utf8");

test("the application mounts authentication and protects its operator routes", () => {
  const app = read("src/app/App.jsx");

  assert.match(app, /<AuthProvider>/);
  assert.match(app, /<RequireAuth>[\s\S]*<AppLayout \/>/);
  assert.doesNotMatch(app, /path="login" element=\{<Navigate/);
});

test("the landing and registration flow remain publicly routable", () => {
  const app = read("src/app/App.jsx");
  const landing = read("src/pages/LandingPage.jsx");

  assert.match(app, /path="\/" element=\{<LandingPage \/>\}/);
  assert.match(app, /path="\/subscribe" element=\{<SubscribePage \/>\}/);
  assert.match(app, /path="\/subscription" element=\{<SubscriptionPage \/>\}/);
  assert.match(landing, /<Link to="\/subscription">Plans<\/Link>/);
  assert.match(app, /path="\/payment\/success"/);
  assert.match(app, /path="\/payment\/cancel"/);
});

test("the public landing page reflects Faultline's scope and dashboard blue theme", () => {
  const landing = read("src/pages/LandingPage.jsx");
  const styles = read("src/styles/landing.css");
  const document = read("index.html");

  for (const capability of [
    "User management and MFA",
    "GitHub code intelligence",
    "Production monitoring",
    "HolmesGPT",
    "Ansible playbooks",
    "Immutable incident ledger",
    "Reporting and communication",
    "Subscription and tier management",
    "Minikube",
    "99.99% uptime",
  ])
    assert.ok(landing.includes(capability), `landing page should mention ${capability}`);

  assert.match(styles, /--accent:\s*#2563eb;/);
  assert.match(styles, /--btn-bg:\s*#2563eb;/);
  assert.match(styles, /--btn-bg-hover:\s*#1d4ed8;/);
  assert.match(document, /<title>Faultline — AI-driven DevOps incident management<\/title>/);
});

test("the black and yellow Faultline mark is reused on every branded surface", () => {
  const mark = read("src/components/branding/FaultlineMark.jsx");
  const favicon = read("public/favicon.svg");

  assert.match(mark, /stroke="#111111"/);
  assert.match(mark, /stroke="#FACC15"/);
  assert.match(favicon, /stroke="#111111"/);
  assert.match(favicon, /stroke="#FACC15"/);

  for (const surface of [
    "src/components/layout/Sidebar.jsx",
    "src/layouts/sidebar/sidebar.jsx",
    "src/pages/LandingPage.jsx",
    "src/components/layout/AccountAccessLayout.jsx",
    "src/pages/MFAPage.jsx",
    "src/pages/ChangePasswordPage.jsx",
    "src/pages/ResetPasswordPage.jsx",
    "src/pages/SubscribePage.jsx",
    "src/pages/PaymentReturnPage.jsx",
  ])
    assert.match(read(surface), /<FaultlineMark\b/, `${surface} should render the shared logo`);

  for (const page of ["LoginPage", "ForgotPasswordPage"])
    assert.match(read(`src/pages/${page}.jsx`), /<AccountAccessLayout>/);
});

test("the payment success instructions render as three aligned steps", () => {
  const page = read("src/pages/PaymentReturnPage.jsx");
  const styles = read("src/styles/landing.css");
  assert.equal((page.match(/<li className="step">/g) ?? []).length, 3);
  for (const heading of ["Check your inbox", "Sign in", "Secure your account"])
    assert.match(page, new RegExp(heading));
  assert.match(styles, /\.step[\s\S]*grid-template-columns: 28px minmax\(0, 1fr\)/);
  assert.match(styles, /\.step-title[\s\S]*display: flex/);
});

test("signed-in users return to clusters from older guest pages in history", () => {
  const auth = read("src/auth/AuthContext.jsx");
  const guards = read("src/auth/guards.jsx");
  const app = read("src/app/App.jsx");
  const login = read("src/pages/LoginPage.jsx");
  const deployments = read("src/pages/DeploymentsPage.jsx");
  const guestRoutes = app.match(/<Route element=\{<RequireSignedOut \/>\}>([\s\S]*?)<\/Route>/)?.[1];
  assert.ok(guestRoutes);
  for (const path of ["/", "/login", "/forgot-password"])
    assert.ok(guestRoutes.includes(`path="${path}"`), `${path} should redirect for signed-in users`);
  assert.match(guards, /if \(loading\) return <Verifying \/>;\s+return isAuthenticated \? <Navigate to="\/clusters" replace \/> : <Outlet \/>;/);
  assert.match(guards, /event\.persisted[\s\S]*?window\.location\.reload\(\)/);
  assert.match(guards, /addEventListener\("pageshow", recheckCachedGuestPage\)/);
  assert.match(app, /<RequireAuth>\s*<RequirePasswordChanged>\s*<RequireMfaEnrolled>\s*<AppLayout \/>/);
  assert.match(login, /result\?\.mfaRequired[\s\S]*navigate\("\/mfa"/);
  assert.match(auth, /event\.persisted[\s\S]*?window\.location\.reload\(\)/);
  assert.match(auth, /addEventListener\("pageshow", recheckRestoredSession\)/);
  assert.doesNotMatch(login, /location\.state\?\.from/);
  assert.match(app, /path="clusters\/onboarding"/);
  assert.doesNotMatch(deployments, /<ClusterOnboardingPage/);
  assert.doesNotMatch(deployments, /clusters\.length === 0 && isAdmin/);
});

test("clusters replace dashboard as the authenticated landing tab", () => {
  const app = read("src/app/App.jsx");
  const sidebar = read("src/components/layout/Sidebar.jsx");

  assert.match(app, /path="clusters" element=\{<DeploymentsPage \/>\}/);
  assert.match(app, /path="dashboard" element=\{<Navigate to="\/clusters" replace \/>\}/);
  assert.match(app, /path="\*" element=\{<Navigate to="\/clusters" replace \/>\}/);
  assert.match(sidebar, /to: "\/clusters"[\s\S]*label: "Onboarded Clusters"/);
  assert.match(sidebar, /to: "\/clusters\/onboarding"[\s\S]*label: "Cluster Onboarding"/);
  assert.doesNotMatch(sidebar, /label: "Dashboard"/);
});

test("the onboarded clusters page omits the API dependency status strip", () => {
  const deployments = read("src/pages/DeploymentsPage.jsx");
  assert.doesNotMatch(deployments, /Faultline API|getReadiness|getSystemInfo|readinessStatus/);
  assert.match(deployments, /onClick=\{registered\.refetch\}/);
});

/** One role's `start` or `cluster` menu from the Sidebar's MENUS, as NAV keys. */
function menu(sidebar, role, mode) {
  const block = sidebar.match(new RegExp(`${role}: \\{([\\s\\S]*?)\\n  \\},`))?.[1];
  const list = block?.match(new RegExp(`${mode}: \\[([^\\]]*)\\]`))?.[1];
  return list ? [...list.matchAll(/NAV\.(\w+)/g)].map((match) => match[1]) : null;
}

test("each role starts on its own menu and switches to a cluster menu on Manage", () => {
  const sidebar = read("src/components/layout/Sidebar.jsx");
  const deployments = read("src/pages/DeploymentsPage.jsx");

  assert.deepEqual(menu(sidebar, "owner", "start"), ["clusters", "onboarding", "team", "audit", "subscription", "integrations", "security"]);
  // No separate incidents list: the Incident Ledger is the list.
  assert.deepEqual(menu(sidebar, "owner", "cluster"), [
    "alerts", "integrations", "runtime", "ledger", "code", "playbooks", "reporting", "voiceAgent", "smsAgent", "team", "audit", "subscription", "security",
  ]);
  assert.deepEqual(menu(sidebar, "engineer", "start"), ["clusters", "security"]);
  assert.deepEqual(menu(sidebar, "engineer", "cluster"), [
    "alerts", "runtime", "ledger", "code", "playbooks", "reporting", "security",
  ]);
  assert.doesNotMatch(sidebar, /to: "\/incidents"/);
  assert.match(sidebar, /const menu = isAdmin \? MENUS\.owner : MENUS\.engineer/);
  assert.match(sidebar, /audit: \{ to: "\/admin\/audit"/);
  assert.match(sidebar, /subscription: \{ to: "\/admin\/subscription"[\s\S]*label: "Subscription"/);
  assert.match(read("src/app/App.jsx"), /path="admin\/audit"[\s\S]*<RequireRole roles=\{\[ROLES\.ADMIN\]\}>[\s\S]*<AdminAuditPage/);
  assert.match(read("src/app/App.jsx"), /path="admin\/subscription"[\s\S]*<RequireRole roles=\{\[ROLES\.ADMIN\]\}>[\s\S]*<SubscriptionPage/);
  assert.match(sidebar, /const inCluster = Boolean\(activeProject\)/);
  assert.match(sidebar, /inCluster \? menu\.cluster : menu\.start/);

  // Manage opens the cluster; only the switcher and registry pages close it again.
  assert.match(deployments, /setActiveProject\(\{/);
  assert.match(deployments, /onClick=\{\(\) => open\(cluster, "\/ledger"\)\}/);
  assert.match(sidebar, /clearActiveProject\(\);\s*navigate\("\/clusters"\)/);
  assert.match(sidebar, /if \(ORGANIZATION_PATHS\.has\(pathname\)\) clearActiveProject\(\)/);
  const organizationPaths = sidebar.match(/const ORGANIZATION_PATHS = new Set\(\[([\s\S]*?)\]\);/)?.[1];
  assert.ok(organizationPaths);
  assert.match(organizationPaths, /NAV\.clusters\.to/);
  assert.match(organizationPaths, /NAV\.onboarding\.to/);
  assert.doesNotMatch(organizationPaths, /NAV\.(audit|subscription|security)\.to/);
});

test("the sidebar shows who is signed in and lets them sign out", () => {
  const sidebar = read("src/components/layout/Sidebar.jsx");
  assert.match(sidebar, /const \{ user, isAdmin, signOut(, \w+)* \} = useAuth\(\)/);
  assert.match(sidebar, /roleLabel\(user\?\.role\)/);
  assert.match(sidebar, /onClick=\{handleSignOut\}[\s\S]*?<LogOut/);
  assert.match(sidebar, /clearActiveProject\(\);\s*await signOut\(\);\s*navigate\("\/login", \{ replace: true \}\)/);
});

test("admins can start a confirmed cluster uninstall and follow its job", () => {
  const endpoints = read("src/api/endpoints.js");
  const deployments = read("src/pages/DeploymentsPage.jsx");
  const dialog = read("src/components/clusters/UninstallClusterDialog.jsx");

  assert.match(endpoints, /export const startClusterUninstall/);
  assert.match(endpoints, /apiDelete\([\s\S]*cluster-onboarding\/clusters/);
  // Confirmed in an in-app dialog by typing the cluster name, not a browser prompt.
  assert.doesNotMatch(deployments, /window\.confirm/);
  assert.match(deployments, /onClick=\{\(\) => setConfirmingUninstall\(cluster\)\}/);
  assert.match(deployments, /<UninstallClusterDialog[\s\S]*onConfirm=\{uninstall\}/);
  assert.match(dialog, /role="dialog"/);
  assert.match(dialog, /aria-modal="true"/);
  assert.match(dialog, /const matches = typed\.trim\(\) === name/);
  assert.match(dialog, /disabled=\{!matches\}/);
  assert.match(dialog, /if \(matches\) onConfirm\(cluster\)/);
  assert.match(deployments, /startClusterUninstall\(cluster\.clusterId\)/);
  assert.match(deployments, /getClusterOnboarding\(uninstallJob\.id/);
  assert.match(deployments, /\{isAdmin && \(/);
});

test("the auth context's endpoint functions remain available", () => {
  const endpoints = read("src/api/endpoints.js");

  for (const name of ["login", "getCurrentUser", "logout", "changePassword"])
    assert.match(endpoints, new RegExp(`export const ${name} =`));
  assert.match(endpoints, /apiPost\("\/auth\/login"[\s\S]*auth: false/);
});

test("frontend project hints do not give admins a cross-cluster bypass", () => {
  const roles = read("src/auth/roles.js");
  assert.match(roles, /\(user\.projectIds \?\? \[\]\)\.includes\(projectId\)/);
  assert.doesNotMatch(roles, /if \(isAdmin\(user\)\) return true/);
});

test("the public registration flow uses anonymous billing endpoints", () => {
  const endpoints = read("src/api/endpoints.js");

  for (const name of ["listPlans", "createCheckout", "getCheckoutStatus"])
    assert.match(endpoints, new RegExp(`export const ${name} =`));
  assert.match(endpoints, /"\/billing\/plans"[\s\S]*auth: false/);
  assert.match(endpoints, /"\/billing\/checkout"[\s\S]*auth: false/);
});
