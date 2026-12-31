import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { afterEach, test } from "node:test";
import { verifyMfaLogin } from "../src/api/endpoints.js";

const root = resolve(import.meta.dirname, "..");
const read = (path) => readFileSync(resolve(root, path), "utf8");
const originalFetch = globalThis.fetch;

afterEach(() => { globalThis.fetch = originalFetch; });

test("MFA login submits the challenge and code without an access token", async () => {
  globalThis.fetch = async (url, options) => {
    assert.equal(String(url), "/api/auth/mfa/verify");
    assert.equal(options.method, "POST");
    assert.deepEqual(JSON.parse(options.body), {
      challengeToken: "challenge",
      code: "123456",
      rememberDevice: true,
    });
    assert.equal(options.headers.Authorization, undefined);
    return new Response(JSON.stringify({ accessToken: "token", user: {} }), { status: 200 });
  };
  assert.equal((await verifyMfaLogin("challenge", "123456", true)).accessToken, "token");
});

test("the real MFA pages are routed and never accept arbitrary six-digit input", () => {
  const app = read("src/app/App.jsx");
  const login = read("src/pages/MFAPage.jsx");
  const security = read("src/pages/AccountSecurityPage.jsx");
  const panels = read("src/components/security/MfaPanels.jsx");
  const layout = read("src/components/layout/AppLayout.jsx");
  assert.match(app, /path="\/mfa" element=\{<MFAPage \/>\}/);
  assert.match(app, /path="\/security\/mfa" element=\{<Navigate to="\/security" replace \/>\}/);
  assert.match(app, /path="\/security"[\s\S]*<AppLayout>[\s\S]*<AccountSecurityPage \/>/);
  assert.match(layout, /children \?\? <Outlet\b/);
  assert.match(security, /<TopBar breadcrumbs=\{\["Account Security"\]\} \/>/);
  assert.match(login, /completeMfaSignIn\(challengeToken, normalized, rememberDevice\)/);
  assert.match(login, /Trust this device for \{trustedDeviceTtlDays\} days/);
  assert.doesNotMatch(login, /enter any 6 digits|setTimeout\(/i);
  assert.match(panels, /startMfaEnrollment/);
  assert.match(panels, /finishMfaEnrollment/);
  assert.match(panels, /recoveryCodes/);
  assert.match(panels, /QRCode\.toDataURL\(value/);
  assert.match(panels, /alt="QR code for adding Faultline to an authenticator app"/);
  assert.match(panels, /The QR code is generated locally in this browser/);
  assert.match(security, /<main className="space-y-6">/);
});
