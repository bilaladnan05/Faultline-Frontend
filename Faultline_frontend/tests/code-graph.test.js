import test from "node:test";
import assert from "node:assert/strict";
import { placePoints, tick } from "../src/components/code/forceLayout.js";
import { defaultKind, degrees, displayName, groupFolders, mergeGraph, mostConnected, neighborhood, relationsOf } from "../src/components/code/graphModel.js";

const node = (id, kind = "file") => ({ id, kind, name: id });
const edge = (from, to, kind = "imports") => ({ from, to, kind });

test("large repositories open on files and small ones show everything", () => {
  assert.equal(defaultKind({ nodeCount: 2000 }), "file");
  assert.equal(defaultKind({ nodeCount: 40 }), "");
  assert.equal(defaultKind(null), "");
});

test("explored neighborhoods merge without duplicates or dangling edges", () => {
  const base = { nodes: [node("a"), node("b")], edges: [edge("a", "b")] };
  const merged = mergeGraph(base, [{ nodes: [node("b"), node("c")], edges: [edge("b", "c"), edge("a", "b"), edge("c", "gone")] }]);
  assert.deepEqual(merged.nodes.map((item) => item.id), ["a", "b", "c"]);
  assert.equal(merged.edges.length, 2);
});

test("the size cap keeps the newest neighborhood", () => {
  const many = (prefix, count) => Array.from({ length: count }, (_, index) => node(`${prefix}${index}`));
  const merged = mergeGraph({ nodes: many("base", 100), edges: [] },
    ["old", "mid", "new"].map((prefix) => ({ nodes: many(prefix, 90), edges: [] })));
  const ids = new Set(merged.nodes.map((item) => item.id));
  assert.ok(ids.has("new0") && ids.has("mid0") && !ids.has("old0"));
  assert.ok(ids.size <= 300);
});

test("relations keep direction and hubs rank by connections", () => {
  const graph = { nodes: [node("a"), node("b"), node("c"), node("alone")], edges: [edge("a", "b"), edge("c", "b"), edge("b", "a", "calls")] };
  assert.deepEqual(relationsOf(graph, "b").map(({ label, nodes }) => [label, nodes.map((item) => item.id)]), [["Imported by", ["a", "c"]], ["Calls", ["a"]]]);
  assert.deepEqual([...neighborhood(graph, "c")].sort(), ["b", "c"]);
  assert.deepEqual(mostConnected(graph, degrees(graph), 5).map((item) => item.id), ["b", "a", "c"]);
});

test("the layout settles without overlaps and keeps known nodes in place on expansion", () => {
  const nodes = Array.from({ length: 60 }, (_, index) => node(`n${index}`));
  const graph = { nodes, edges: nodes.slice(1).map((item, index) => edge(`n${Math.floor(index / 4)}`, item.id)) };
  const degree = degrees(graph);
  const points = placePoints(new Map(), graph, degree);
  for (let alpha = 1; alpha > 0.012; alpha *= 0.983) tick(points, graph.edges, degree, alpha);
  const list = [...points.values()];
  assert.ok(list.every(({ x, y }) => Number.isFinite(x) && Number.isFinite(y) && Math.hypot(x, y) < 1500));
  for (let i = 0; i < list.length; i += 1) for (let j = i + 1; j < list.length; j += 1)
    assert.ok(Math.hypot(list[i].x - list[j].x, list[i].y - list[j].y) > list[i].radius + list[j].radius);

  const before = { ...points.get("n5") };
  const grown = { nodes: [...nodes, node("fresh")], edges: [...graph.edges, edge("n5", "fresh")] };
  const next = placePoints(points, grown, degrees(grown));
  assert.equal(next.get("n5").x, before.x);
  assert.ok(Math.hypot(next.get("fresh").x - before.x, next.get("fresh").y - before.y) < 40);
});

test("folders split at the deepest level the palette can cover", () => {
  const file = (path) => ({ id: `file:${path}`, kind: "file", name: path.split("/").at(-1), path });
  const { folders, of, color } = groupFolders([file("src/cart/a.ts"), file("src/cart/deep/b.ts"), file("src/auth/index.ts")]);
  assert.deepEqual(folders.map(({ name }) => name).sort(), ["src/auth", "src/cart", "src/cart/deep"]);
  assert.equal(of({ kind: "method", path: "src/auth/index.ts" }), "src/auth");
  assert.equal(of({ kind: "external", name: "react" }), null);
  assert.notEqual(color(file("src/cart/a.ts")), color(file("src/auth/index.ts")));

  const wide = groupFolders(Array.from({ length: 30 }, (_, index) => file(`src/f${index}/a.ts`)));
  assert.deepEqual(wide.folders.map(({ name }) => name), ["src"]);
  assert.equal(groupFolders([file("README.ts")]).folders[0].name, "/");
  assert.equal(displayName(file("src/auth/index.ts")), "auth/index.ts");
});
