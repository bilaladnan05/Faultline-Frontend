import { placePoints, tick } from "./forceLayout.js";

const MIN_ZOOM = 0.2, MAX_ZOOM = 3, SETTLED = 0.012, COOLING = 0.983, STEP_MS = 8, CLICK_SLOP = 5;
const clampZoom = (value) => Math.min(Math.max(value, MIN_ZOOM), MAX_ZOOM);

/**
 * Owns node positions, the camera and pointer gestures for one graph <svg>.
 *
 * React renders which nodes and edges exist; this writes where they are, straight to the
 * DOM, so a frame of animation never costs a React render.
 */
export function createGraphEngine(svg, { onSelect }) {
  const world = svg.querySelector("[data-world]");
  const reducedMotion = globalThis.matchMedia("(prefers-reduced-motion: reduce)");
  const camera = { x: 0, y: 0, zoom: 1 };
  let points = new Map(), graph = { nodes: [], edges: [] }, degree = new Map();
  let nodeElements = [], edgeElements = [];
  let framing = null; // null: hold the camera; "all" or a Set of ids: keep those in view
  let alpha = 0, frame = 0, lastFrame = 0, gesture = null;

  const size = () => ({ width: svg.clientWidth || 1, height: svg.clientHeight || 1 });

  function paint() {
    const { width, height } = size();
    world.setAttribute("transform", `translate(${width / 2 - camera.x * camera.zoom} ${height / 2 - camera.y * camera.zoom}) scale(${camera.zoom})`);
    world.style.setProperty("--label", `${11 / Math.max(camera.zoom, 0.45)}px`);
    svg.style.backgroundPosition = `${width / 2 - camera.x * camera.zoom}px ${height / 2 - camera.y * camera.zoom}px`;
    svg.style.backgroundSize = `${28 * camera.zoom}px ${28 * camera.zoom}px`;
    for (const [element, point] of nodeElements) element.setAttribute("transform", `translate(${point.x.toFixed(1)} ${point.y.toFixed(1)})`);
    for (const [element, from, to] of edgeElements) {
      element.setAttribute("x1", from.x.toFixed(1)); element.setAttribute("y1", from.y.toFixed(1));
      element.setAttribute("x2", to.x.toFixed(1)); element.setAttribute("y2", to.y.toFixed(1));
    }
  }

  /** React adds and removes labels as the highlight changes; pick those up without disturbing the layout. */
  function relabel() {
    nodeElements = [...world.querySelectorAll("[data-node], [data-label]")].map((element) => [element, points.get(element.dataset.node ?? element.dataset.label)]);
    paint();
  }

  function moveCamera(ease) {
    if (!framing) return true;
    const framed = framing === "all" ? [...points.values()] : [...framing].map((id) => points.get(id)).filter(Boolean);
    if (!framed.length) return true;
    let left = Infinity, right = -Infinity, top = Infinity, bottom = -Infinity;
    for (const { x, y, radius } of framed) {
      left = Math.min(left, x - radius); right = Math.max(right, x + radius);
      top = Math.min(top, y - radius); bottom = Math.max(bottom, y + radius);
    }
    const { width, height } = size();
    const zoom = Math.min(clampZoom(Math.min((width - 120) / (right - left), (height - 110) / (bottom - top))), 1.5);
    const dx = (left + right) / 2 - camera.x, dy = (top + bottom) / 2 - camera.y, dz = zoom - camera.zoom;
    camera.x += dx * ease; camera.y += dy * ease; camera.zoom += dz * ease;
    return Math.hypot(dx, dy) * zoom < 0.5 && Math.abs(dz) < 0.002;
  }

  function step(now) {
    // Advance by elapsed time so the map settles in about two seconds at any frame rate.
    const steps = Math.min(Math.max(Math.round((now - lastFrame) / STEP_MS), 1), 5);
    lastFrame = now;
    frame = 0;
    let arrived = false;
    for (let i = 0; i < steps; i += 1) {
      if (alpha > SETTLED) { tick(points, graph.edges, degree, alpha); alpha *= COOLING; }
      arrived = moveCamera(0.07);
    }
    paint();
    if (alpha > SETTLED || !arrived) run();
  }

  function run() {
    if (reducedMotion.matches) {
      while (alpha > SETTLED) { tick(points, graph.edges, degree, alpha); alpha *= COOLING; }
      moveCamera(1);
      paint();
    } else if (!frame) frame = requestAnimationFrame(step);
  }

  function zoomAt(factor, clientX, clientY) {
    const bounds = svg.getBoundingClientRect();
    const offsetX = clientX - bounds.left - bounds.width / 2, offsetY = clientY - bounds.top - bounds.height / 2;
    const zoom = clampZoom(camera.zoom * factor);
    camera.x += offsetX / camera.zoom - offsetX / zoom;
    camera.y += offsetY / camera.zoom - offsetY / zoom;
    camera.zoom = zoom;
    framing = null;
    paint();
  }

  const listeners = {
    pointerdown(event) {
      if (event.button !== 0 || gesture) return;
      const id = event.target.closest("[data-node]")?.dataset.node;
      gesture = { pointer: event.pointerId, id, x: event.clientX, y: event.clientY, moved: false };
      svg.setPointerCapture(event.pointerId);
    },
    pointermove(event) {
      if (gesture?.pointer !== event.pointerId) return;
      const dx = event.clientX - gesture.x, dy = event.clientY - gesture.y;
      if (!gesture.moved && Math.hypot(dx, dy) < CLICK_SLOP) return;
      gesture.moved = true; gesture.x = event.clientX; gesture.y = event.clientY;
      framing = null;
      const point = points.get(gesture.id);
      if (point) {
        point.fixed = true;
        point.x += dx / camera.zoom; point.y += dy / camera.zoom;
        alpha = Math.max(alpha, 0.35);
        run();
      } else {
        camera.x -= dx / camera.zoom; camera.y -= dy / camera.zoom;
        paint();
      }
    },
    pointerup(event) {
      if (gesture?.pointer !== event.pointerId) return;
      const { id, moved } = gesture;
      release();
      if (!moved) onSelect(id ?? "");
    },
    pointercancel(event) { if (gesture?.pointer === event.pointerId) release(); },
    wheel(event) {
      event.preventDefault();
      const pixels = event.deltaMode === 1 ? event.deltaY * 16 : event.deltaY;
      zoomAt(Math.exp(-pixels * 0.0015), event.clientX, event.clientY);
    },
  };

  function release() {
    const point = points.get(gesture.id);
    if (point) point.fixed = false;
    gesture = null;
  }

  for (const [name, listener] of Object.entries(listeners)) svg.addEventListener(name, listener, { passive: false });
  const resize = new ResizeObserver(() => { paint(); run(); });
  resize.observe(svg);

  return {
    update(nextGraph, nextDegree, groupOf) {
      const changed = nextGraph.nodes.some((node) => !points.has(node.id)) || nextGraph.nodes.length !== points.size
        || nextGraph.edges.length !== graph.edges.length;
      const first = !points.size;
      graph = nextGraph; degree = nextDegree;
      points = placePoints(points, graph, degree, groupOf);
      relabel();
      edgeElements = [...world.querySelectorAll("[data-from]")].map((element) => [element, points.get(element.dataset.from), points.get(element.dataset.to)]);
      if (changed) alpha = first ? 1 : Math.max(alpha, 0.6);
      paint();
      run();
    },
    relabel,
    frame(target) { framing = target; run(); },
    zoom(factor) {
      const { left, top, width, height } = svg.getBoundingClientRect();
      zoomAt(factor, left + width / 2, top + height / 2);
    },
    destroy() {
      cancelAnimationFrame(frame);
      resize.disconnect();
      for (const [name, listener] of Object.entries(listeners)) svg.removeEventListener(name, listener);
    },
  };
}
