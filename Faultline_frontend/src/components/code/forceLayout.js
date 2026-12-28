import { nodeRadius } from "./graphModel.js";

const GOLDEN_ANGLE = Math.PI * (3 - Math.sqrt(5));

/** Keeps known positions and starts new nodes beside a placed neighbor, so expansions burst out of it. */
export function placePoints(previous, graph, degree, groupOf = () => null) {
  const points = new Map();
  const neighbor = new Map();
  for (const { from, to } of graph.edges) {
    if (previous.has(from)) neighbor.set(to, previous.get(from));
    if (previous.has(to)) neighbor.set(from, previous.get(to));
  }
  graph.nodes.forEach((node, index) => {
    const radius = nodeRadius(degree.get(node.id) ?? 0);
    const known = previous.get(node.id);
    if (known) { known.radius = radius; known.group = groupOf(node); points.set(node.id, known); return; }
    const origin = neighbor.get(node.id);
    const angle = index * GOLDEN_ANGLE;
    const distance = origin ? 12 + (index % 5) * 3 : 16 * Math.sqrt(index + 1);
    points.set(node.id, {
      x: (origin?.x ?? 0) + Math.cos(angle) * distance,
      y: (origin?.y ?? 0) + Math.sin(angle) * distance,
      vx: 0, vy: 0, radius, group: groupOf(node), fixed: false,
    });
  });
  return points;
}

/** One step of repulsion, springs, and pulls toward the center and each node's group. `alpha` cools from 1 to 0 as the layout settles. */
export function tick(points, edges, degree, alpha) {
  const list = [...points.values()];
  for (let i = 0; i < list.length; i += 1) {
    const a = list[i];
    for (let j = i + 1; j < list.length; j += 1) {
      const b = list[j];
      const dx = b.x - a.x || 0.1, dy = b.y - a.y || 0.1;
      const squared = Math.max(dx * dx + dy * dy, 25);
      if (squared > 250000) continue;
      const distance = Math.sqrt(squared);
      const overlap = Math.max(a.radius + b.radius + 10 - distance, 0);
      const push = ((48 * alpha) / distance + overlap * 0.15) / distance;
      a.vx -= dx * push; a.vy -= dy * push;
      b.vx += dx * push; b.vy += dy * push;
    }
  }
  for (const { from, to } of edges) {
    const a = points.get(from), b = points.get(to);
    if (!a || !b || a === b) continue;
    const dx = b.x - a.x, dy = b.y - a.y;
    const distance = Math.max(Math.hypot(dx, dy), 1);
    const fromDegree = Math.max(degree.get(from) ?? 1, 1), toDegree = Math.max(degree.get(to) ?? 1, 1);
    const pull = ((distance - 60 - a.radius - b.radius) / distance) * alpha / Math.min(fromDegree, toDegree) * 0.7;
    const share = fromDegree / (fromDegree + toDegree);
    a.vx += dx * pull * (1 - share); a.vy += dy * pull * (1 - share);
    b.vx -= dx * pull * share; b.vy -= dy * pull * share;
  }
  const groups = new Map();
  for (const { group, x, y } of list) {
    if (!group) continue;
    const total = groups.get(group) ?? { x: 0, y: 0, count: 0 };
    total.x += x; total.y += y; total.count += 1;
    groups.set(group, total);
  }
  for (const point of list) {
    const group = groups.get(point.group);
    if (group) {
      point.vx += (group.x / group.count - point.x) * 0.09 * alpha;
      point.vy += (group.y / group.count - point.y) * 0.09 * alpha;
    }
    if (point.fixed) { point.vx = 0; point.vy = 0; continue; }
    point.vx = (point.vx - point.x * 0.03 * alpha) * 0.62;
    point.vy = (point.vy - point.y * 0.03 * alpha) * 0.62;
    point.x += point.vx;
    point.y += point.vy;
  }
}
