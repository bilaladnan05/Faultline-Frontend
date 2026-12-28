export const KINDS = [
  { id: "file", label: "Files", singular: "File" },
  { id: "module", label: "Folders", singular: "Folder" },
  { id: "class", label: "Classes", singular: "Class" },
  { id: "function", label: "Functions", singular: "Function" },
  { id: "method", label: "Methods", singular: "Method" },
  { id: "external", label: "Packages", singular: "Package" },
];

export const kindOf = (id) => KINDS.find((kind) => kind.id === id) ?? { id, label: id, singular: id };

/** An SVG path for each kind, so shape says what an entity is and color says where it lives. */
export function shapePath(kind, r) {
  const polygon = (...points) => `M${points.map(([x, y]) => `${(x * r).toFixed(1)} ${(y * r).toFixed(1)}`).join("L")}Z`;
  if (kind === "module") return polygon([-0.9, -0.9], [0.9, -0.9], [0.9, 0.9], [-0.9, 0.9]);
  if (kind === "class") return polygon([0, -1.25], [1.25, 0], [0, 1.25], [-1.25, 0]);
  if (kind === "function") return polygon([0, -1.2], [1.15, 0.85], [-1.15, 0.85]);
  if (kind === "method") return polygon([0, 1.2], [1.15, -0.85], [-1.15, -0.85]);
  if (kind === "external") return polygon([-0.5, -1], [0.5, -1], [1.1, 0], [0.5, 1], [-0.5, 1], [-1.1, 0]);
  return `M${-r} 0a${r} ${r} 0 1 0 ${2 * r} 0a${r} ${r} 0 1 0 ${-2 * r} 0Z`;
}

const FOLDER_COLORS = ["#2dd4bf", "#60a5fa", "#fb923c", "#f472b6", "#c4b5fd", "#facc15", "#4ade80", "#f87171"];
const NEUTRAL = "#cbd5e1";

const folderPath = (node) => {
  if (!node.path) return null;
  const parts = node.path.split("/");
  return node.kind === "module" ? parts : parts.slice(0, -1);
};

/** Splits the repository at the deepest folder level that still fits the palette. */
export function groupFolders(nodes) {
  const paths = nodes.map(folderPath).filter(Boolean);
  const at = (parts, depth) => parts.slice(0, depth).join("/") || "/";
  let depth = 1;
  while (depth < 8 && new Set(paths.map((parts) => at(parts, depth + 1))).size <= FOLDER_COLORS.length) depth += 1;
  const counts = new Map();
  for (const parts of paths) counts.set(at(parts, depth), (counts.get(at(parts, depth)) ?? 0) + 1);
  const folders = [...counts].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0])).slice(0, FOLDER_COLORS.length)
    .map(([name], index) => ({ name, color: FOLDER_COLORS[index] }));
  const colors = new Map(folders.map(({ name, color }) => [name, color]));
  const of = (node) => {
    const parts = folderPath(node);
    const name = parts && at(parts, depth);
    return colors.has(name) ? name : null;
  };
  return { folders, of, color: (node) => colors.get(of(node)) ?? NEUTRAL };
}

/** File names such as index.ts repeat across folders, so files carry their parent folder. */
export const displayName = (node) => (node.kind === "file" && node.path ? node.path.split("/").slice(-2).join("/") : node.name);

export const GRAPH_LIMIT = 100;
const MAX_NODES = 300;

/** The API returns the first matches by ID, so an unfiltered view of a large repository is an arbitrary slice. */
export const defaultKind = (snapshot) => ((snapshot?.nodeCount ?? 0) > GRAPH_LIMIT ? "file" : "");

export const edgeKey = (edge) => `${edge.kind}:${edge.from}:${edge.to}`;

/** Adds explored neighborhoods to the starting view, newest first, so the size cap drops the oldest. */
export function mergeGraph(base, expansions) {
  const nodes = new Map(base.nodes.map((node) => [node.id, node]));
  for (const { nodes: added } of [...expansions].reverse()) {
    const fresh = added.filter((node) => !nodes.has(node.id));
    if (nodes.size + fresh.length > MAX_NODES) break;
    for (const node of fresh) nodes.set(node.id, node);
  }
  const edges = new Map();
  for (const part of [base, ...expansions])
    for (const edge of part.edges)
      if (nodes.has(edge.from) && nodes.has(edge.to)) edges.set(edgeKey(edge), edge);
  return { nodes: [...nodes.values()], edges: [...edges.values()] };
}

export function degrees(graph) {
  const result = new Map(graph.nodes.map((node) => [node.id, 0]));
  for (const { from, to } of graph.edges) {
    if (from === to) continue;
    result.set(from, (result.get(from) ?? 0) + 1);
    result.set(to, (result.get(to) ?? 0) + 1);
  }
  return result;
}

export const nodeRadius = (degree) => Math.min(5 + Math.sqrt(degree) * 2.3, 20);

export function mostConnected(graph, degree, count) {
  return graph.nodes.filter((node) => degree.get(node.id) > 0)
    .sort((a, b) => degree.get(b.id) - degree.get(a.id) || a.name.localeCompare(b.name)).slice(0, count);
}

const RELATIONS = [
  ["imports", "from", "Imports"], ["imports", "to", "Imported by"],
  ["calls", "from", "Calls"], ["calls", "to", "Called by"],
  ["contains", "from", "Contains"], ["declares", "from", "Declares"],
  ["contains", "to", "Inside"], ["declares", "to", "Declared in"],
];

export function relationsOf(graph, id) {
  const nodes = new Map(graph.nodes.map((node) => [node.id, node]));
  return RELATIONS.map(([kind, side, label]) => ({
    label,
    nodes: graph.edges.filter((edge) => edge.kind === kind && edge[side] === id)
      .map((edge) => nodes.get(edge[side === "from" ? "to" : "from"])).filter(Boolean),
  })).filter((group) => group.nodes.length);
}

export function neighborhood(graph, id) {
  const ids = new Set([id]);
  for (const edge of graph.edges) {
    if (edge.from === id) ids.add(edge.to);
    if (edge.to === id) ids.add(edge.from);
  }
  return ids;
}
