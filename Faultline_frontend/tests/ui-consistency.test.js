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
