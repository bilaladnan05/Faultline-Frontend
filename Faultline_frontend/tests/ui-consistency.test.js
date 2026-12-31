import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import { resolve } from "node:path";
import test from "node:test";
import { setToastHandler, showToast } from "../src/utils/toast.js";

const root = resolve(import.meta.dirname, "..", "src");
const sources = ["pages", "components"].flatMap((folder) =>
  readdirSync(resolve(root, folder), { recursive: true })
    .filter((name) => name.endsWith(".jsx"))
    .map((name) => ({ name, text: readFileSync(resolve(root, folder, name), "utf8") })));

test("pop-ups use the shared modal and never the browser's own prompts", () => {
  for (const { name, text } of sources) {
    assert.doesNotMatch(text, /window\.(confirm|alert|prompt)\(/, name);
    assert.doesNotMatch(text, /role="dialog"/, name);
  }
});

test("toasts carry whether the message is a failure", (t) => {
  t.after(() => setToastHandler(null));
  const shown = [];
  setToastHandler((...args) => shown.push(args));
  showToast("Saved");
  showToast("Could not save", "error");
  assert.deepEqual(shown, [["Saved", "success"], ["Could not save", "error"]]);
});

test("ledger incidents are links, so the keyboard can open them", () => {
  const ledger = sources.find(({ name }) => name === "LedgerPage.jsx").text;
  assert.match(ledger, /<Link\s+to=\{`\/incidents\/\$\{encodeURIComponent\(entry\.id\)\}`\}/);
});

test("the menu, breadcrumb and heading give each page the same name", () => {
  const menu = readFileSync(resolve(root, "components/layout/Sidebar.jsx"), "utf8");
  const labels = [...menu.matchAll(/label: "([^"]+)"/g)].map((match) => match[1]);
  assert.equal(labels.length, 15);
  const pages = sources.filter(({ text }) => text.includes("<TopBar"));
  for (const label of labels) {
    assert.ok(
      pages.some(({ text }) =>
        text.includes(`>${label}</h1>`) && new RegExp(`breadcrumbs=\\{\\[[^\\]]*"${label}"\\]\\}`).test(text)),
      label,
    );
  }
});

test("dates go through the shared formatters", () => {
  for (const { name, text } of sources) {
    assert.doesNotMatch(text, /new Date\([^)]*\)\.toLocale(Date|Time)?String\(/, name);
  }
});

// Side pane: create, edit or view one record. Centred pop-up: a yes/no question or a short notice.
// (Sidebar uses the modal for the small-screen menu.)
test("buttons open forms and details in the side pane, and only notices in a bare pop-up", () => {
  const bare = sources.filter(({ text }) => /<Modal\b/.test(text)).map(({ name }) => name.split(/[\\/]/).at(-1)).sort();
  assert.deepEqual(bare, ["Overlay.jsx", "Sidebar.jsx", "SlackTicketStatus.jsx", "TopBar.jsx", "UninstallClusterDialog.jsx"]);
  for (const file of [
    "OnsiteEngineersCard.jsx", "WhatsAppPage.jsx", "AdminAuditPage.jsx", "IncidentDiagnosisPanel.jsx",
    "MfaPanels.jsx", "ChangePasswordDrawer.jsx", "PlaybookEditor.jsx", "TriggerEditor.jsx", "TriggersPanel.jsx",
    "RunRequest.jsx", "ConnectRepository.jsx",
  ]) {
    assert.match(sources.find(({ name }) => name.endsWith(file)).text, /<Drawer\b/, file);
  }
});

test("recovery codes cannot be closed by accident", () => {
  const panels = sources.find(({ name }) => name.endsWith("MfaPanels.jsx")).text;
  assert.match(panels, /dirty\s+discard=\{UNSAVED_CODES\}/);
});
