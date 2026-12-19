const RMS = {};

(() => {
  "use strict";
  RMS.world = null;
  RMS.solution = null;
  RMS.pose = null;
  RMS.view = "world";
  RMS.costLayer = 0;
  RMS.trace = 0;
  RMS.geometry = null;
  RMS.cellKey = (x, y) => `${x},${y}`;
  RMS.edgeKey = (x, y, d) => `${x},${y},${d}`;
  RMS.angles = { E: 0, N: -Math.PI / 2, W: -Math.PI, S: -3 * Math.PI / 2 };
  RMS.vectors = { E: [1, 0], N: [0, 1], W: [-1, 0], S: [0, -1] };
  RMS.setWorld = (world) => {
    RMS.world = {
      ...world,
      start: [...world.start],
      goal: [...world.goal],
      walls: new Set(world.walls.map(w => RMS.edgeKey(...w))),
      gravel: new Set((world.gravel || []).map(c => RMS.cellKey(...c)))
    };
  };
  RMS.serialize = () => {
    const w = RMS.world;
    return {
      width: w.width, height: w.height, start: w.start, goal: w.goal,
      heading: w.heading,
      gravel: [...w.gravel].map(key => key.split(",").map(Number)),
      walls: [...w.walls].map(key => {
        const [x, y, d] = key.split(",");
        return [Number(x), Number(y), d];
      })
    };
  };
  RMS.resetPose = () => {
    if (!RMS.world) return;
    RMS.pose = { x: RMS.world.start[0], y: RMS.world.start[1],
      angle: RMS.angles[RMS.world.heading], heading: RMS.world.heading };
  };
  RMS.traceState = () => {
    const path = RMS.solution && RMS.solution.path;
    if (!path || !path.length) return null;
    const progress = Math.max(0, Math.min(path.length - 1, RMS.trace));
    const completed = Math.floor(progress);
    const index = completed;
    const current = path[index];
    const next = index < path.length - 1 ? path[index + 1] : null;
    const fraction = progress - completed;
    const x = next ? current[0] + (next[0] - current[0]) * fraction : current[0];
    const y = next ? current[1] + (next[1] - current[1]) * fraction : current[1];
    const from = next ? current : path.length > 1 ? path[path.length - 2] : null;
    const to = next || current;
    const dx = from ? to[0] - from[0] : 0, dy = from ? to[1] - from[1] : 0;
    const heading = dx > 0 ? "E" : dx < 0 ? "W" : dy > 0 ? "N" : dy < 0 ? "S" : RMS.world.heading;
    return { x, y, heading, index, fraction };
  };
  RMS.edgeAt = (x, y, side) => {
    const w = RMS.world;
    if (side === "W") { x--; side = "E"; }
    else if (side === "S") { y--; side = "N"; }
    if (x < 1 || y < 1 || x > w.width || y > w.height ||
        (side === "E" && x === w.width) || (side === "N" && y === w.height)) return null;
    return RMS.edgeKey(x, y, side);
  };
  RMS.geometryFor = () => {
    const size = 80, left = 62, top = 20, right = 20, bottom = 58;
    const { width, height } = RMS.world;
    return { size, left, top, width: left + width * size + right,
      height: top + height * size + bottom };
  };
  RMS.center = (x, y) => {
    const g = RMS.geometry, w = RMS.world;
    return [g.left + (x - .5) * g.size, g.top + (w.height - y + .5) * g.size];
  };
  RMS.hit = (event, canvas) => {
    if (!RMS.world || !RMS.geometry) return null;
    const r = canvas.getBoundingClientRect(), g = RMS.geometry;
    const px = (event.clientX - r.left) * g.width / r.width;
    const py = (event.clientY - r.top) * g.height / r.height;
    const col = (px - g.left) / g.size, row = (py - g.top) / g.size;
    if (col < 0 || row < 0 || col >= RMS.world.width || row >= RMS.world.height) return null;
    const x = Math.floor(col) + 1, y = RMS.world.height - Math.floor(row);
    const dx = col % 1, dy = row % 1;
    const edges = [["W", dx], ["E", 1 - dx], ["N", dy], ["S", 1 - dy]];
    edges.sort((a, b) => a[1] - b[1]);
    return { x, y, edge: edges[0][1] <= .28 ? RMS.edgeAt(x, y, edges[0][0]) : null };
  };
})();
