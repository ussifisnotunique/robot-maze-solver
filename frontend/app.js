(() => {
  "use strict";
  const $ = id => document.getElementById(id);
  const canvas = $("world");
  const headings = ["E", "N", "W", "S"];
  let revision = 0, requestId = 0, pending = false;
  let running = false, frame = 0, lastTime = 0, elapsed = 0;
  let commandIndex = 0, layer = 0, stage = "commands", singleStep = false;
  let commandStart = null;
  let drag = null;
  let tableCells = [];
  let traceFrame = 0, traceLast = null, tracing = false;

  function status(message, error = false) {
    $("status").textContent = message;
    $("status").classList.toggle("error", error);
  }
  function stop() {
    running = false;
    if (frame) cancelAnimationFrame(frame);
    frame = 0; lastTime = 0; singleStep = false;
  }
  function updateTraceControls() {
    const total = RMS.solution ? Math.max(0, RMS.solution.path.length - 1) : 0;
    $("trace").value = String(RMS.trace);
    $("trace-value").textContent = `${Number(RMS.trace.toFixed(1))} / ${total}`;
    $("trace-play").disabled = total === 0;
    $("trace-play").textContent = tracing ? "Pause trace" : RMS.trace >= total && total > 0 ? "Replay trace" : "Play trace";
  }
  function stopTrace() {
    tracing = false;
    if (traceFrame) cancelAnimationFrame(traceFrame);
    traceFrame = 0; traceLast = null;
    updateTraceControls();
  }
  function traceTick(time) {
    if (!tracing) return;
    if (traceLast === null) traceLast = time;
    const delta = Math.min(100, time - traceLast);
    traceLast = time;
    const total = RMS.solution.path.length - 1;
    RMS.trace = Math.min(total, RMS.trace + delta * Number($("speed").value) / 1400);
    updateTraceControls(); RMS.draw();
    if (RMS.trace >= total) { stopTrace(); return; }
    traceFrame = requestAnimationFrame(traceTick);
  }
  function playTrace() {
    if (RMS.view !== "path" || !RMS.solution || RMS.solution.path.length < 2) return;
    if (tracing) { stopTrace(); return; }
    if (RMS.trace >= RMS.solution.path.length - 1) RMS.trace = 0;
    tracing = true; traceLast = null;
    updateTraceControls(); RMS.draw();
    traceFrame = requestAnimationFrame(traceTick);
  }
  function controls() {
    const playable = Boolean(RMS.solution && RMS.solution.reachable);
    $("solve").disabled = !RMS.world || pending;
    $("run").disabled = !playable || running;
    $("step").disabled = !playable || running;
    $("pause").disabled = !running;
    $("reset").disabled = !RMS.world;
    $("preset").disabled = pending;
    $("layer").disabled = !RMS.solution;
  }
  function updateLayer() {
    RMS.costLayer = layer;
    $("layer").value = String(layer);
    $("layer-value").textContent = RMS.solution ? `${layer} / ${RMS.solution.layers.length - 1}` : "—";
    for (const entry of tableCells) {
      const visible = entry.distance !== null && entry.distance <= layer;
      entry.el.textContent = visible ? String(entry.distance) : entry.distance === null ? "∞" : "·";
      entry.el.classList.toggle("filled", visible);
      entry.el.classList.toggle("frontier", visible && entry.distance === layer);
      entry.el.classList.toggle("on-path", visible && entry.path);
    }
    if (RMS.view === "cost") RMS.draw();
  }
  function updateView() {
    const s = RMS.solution;
    const messages = {
      world: "",
      cost: s ? "Each number is the minimum moves from the start. Use the DP layer slider to reveal costs."
        : "Press Solve to display minimum move costs on the map.",
      path: s ? (s.reachable ? "Trace the route from the start to the goal with the slider."
        : "No route reaches the goal in this world.") : "Press Solve to display the reconstructed path."
    };
    $("view-hint").textContent = messages[RMS.view];
    canvas.dataset.view = RMS.view;
    $("hint").hidden = RMS.view !== "world";
    $("trace-control").hidden = RMS.view !== "path";
    const total = s ? Math.max(0, s.path.length - 1) : 0;
    $("trace").max = String(total);
    $("trace").disabled = !s || !s.reachable || total === 0;
    updateTraceControls();
  }
  function buildResults() {
    const s = RMS.solution;
    RMS.trace = RMS.view === "path" ? 0 : s ? Math.max(0, s.path.length - 1) : 0;
    updateView();
    $("cost").textContent = s && s.reachable ? s.cost : "—";
    tableCells = [];
    const wrap = $("table-wrap"); wrap.replaceChildren();
    if (!s) {
      const p = document.createElement("p"); p.className = "empty";
      p.textContent = "Solve a world to inspect its costs."; wrap.append(p);
      $("layer").max = "0"; updateLayer(); controls(); return;
    }
    const path = new Set(s.path.map(([x, y]) => RMS.cellKey(x, y)));
    const table = document.createElement("table");
    const columns = RMS.world.width + 1, rows = RMS.world.height + 1;
    table.style.setProperty("--table-ratio", String(columns / rows));
    table.style.setProperty("--cell-width", String(columns));
    table.style.setProperty("--cell-height", String(rows));
    const header = table.insertRow();
    const corner = document.createElement("th"); corner.textContent = "y\\x"; header.append(corner);
    for (let x = 1; x <= RMS.world.width; x++) {
      const th = document.createElement("th"); th.textContent = x; header.append(th);
    }
    for (let y = RMS.world.height; y >= 1; y--) {
      const row = table.insertRow(), th = document.createElement("th");
      th.textContent = y; row.append(th);
      for (let x = 1; x <= RMS.world.width; x++) {
        const el = row.insertCell();
        tableCells.push({ el, distance: s.distances[y - 1][x - 1], path: path.has(RMS.cellKey(x, y)) });
      }
    }
    wrap.append(table);
    $("layer").max = String(s.layers.length - 1);
    updateLayer(); controls();
  }
  function invalidate() {
    revision++; requestId++; pending = false;
    stopTrace(); stop(); RMS.solution = null; commandIndex = 0; layer = 0; elapsed = 0; stage = "commands";
    commandStart = null;
    RMS.resetPose(); buildResults(); RMS.draw();
  }
  function installWorld(world) {
    RMS.setWorld(world); invalidate();
    $("cols").value = world.width; $("rows").value = world.height;
    $("heading").value = world.heading;
    $("dimensions").textContent = `${world.width} × ${world.height}`;
    RMS.fit();
  }
  function blankWorld(width, height) {
    return { width, height, start: [1, 1], goal: [width, height], heading: "E", walls: [], gravel: [] };
  }
  async function jsonRequest(url, options) {
    let response;
    try { response = await fetch(url, options); }
    catch (_error) { throw new Error("Cannot reach the Python server. Start it with python run.py and open http://127.0.0.1:5000."); }
    if (!response.ok) {
      let message = `Server returned HTTP ${response.status}.`;
      try { message = (await response.json()).error || message; } catch (_error) {}
      throw new Error(message);
    }
    return response.json();
  }
  async function loadPreset() {
    stopTrace(); stop();
    const id = ++requestId;
    pending = true; controls(); status("Loading preset…");
    try {
      const world = await jsonRequest("/api/preset");
      if (id !== requestId) return;
      installWorld(world); status("Preset loaded. Press Solve to find the route.");
    } catch (error) {
      if (id === requestId) status(error.message, true);
    } finally {
      if (id === requestId) { pending = false; controls(); }
    }
  }
  function finish() {
    stop(); elapsed = 0; controls(); RMS.draw();
    status(RMS.solution.reachable ? "Robot reached the goal." : "No route to the goal.");
  }
  function beginCommand() {
    if (commandIndex >= RMS.solution.commands.length) { finish(); return false; }
    return true;
  }
  function renderCommand(progress) {
    const command = RMS.solution.commands[commandIndex], pose = RMS.pose;
    if (command === "turn_left") {
      pose.angle = commandStart.angle - progress * Math.PI / 2;
    } else {
      const [dx, dy] = RMS.vectors[commandStart.heading];
      pose.x = commandStart.x + dx * progress; pose.y = commandStart.y + dy * progress;
    }
    RMS.draw();
  }
  function startCommand() {
    commandStart = { ...RMS.pose };
  }
  function tick(time) {
    if (!running) return;
    if (!lastTime) lastTime = time;
    const delta = Math.min(100, time - lastTime);
    lastTime = time;
    const speed = Number($("speed").value);
    elapsed += delta * speed;
    if (stage === "layers") {
      const duration = 250;
      const previous = layer;
      while (elapsed >= duration && layer < RMS.solution.layers.length - 1) {
        elapsed -= duration; layer++;
      }
      if (layer !== previous) updateLayer();
      if (layer === RMS.solution.layers.length - 1) {
        elapsed = 0; stage = "commands";
        if (!RMS.solution.reachable) { finish(); return; }
        if (!beginCommand()) return;
        startCommand(); status("Robot is executing commands.");
      }
    } else {
      if (!beginCommand()) return;
      if (!commandStart) startCommand();
      const command = RMS.solution.commands[commandIndex];
      const duration = command === "move" ? 1100 : 700;
      const progress = Math.min(1, elapsed / duration);
      renderCommand(progress);
      if (progress >= 1) {
        if (command === "turn_left") {
          const index = (headings.indexOf(commandStart.heading) + 1) % 4;
          RMS.pose.heading = headings[index]; RMS.pose.angle = RMS.angles[RMS.pose.heading];
        }
        commandIndex++; elapsed = 0; commandStart = null; RMS.draw();
        if (commandIndex === RMS.solution.commands.length) { finish(); return; }
        if (singleStep) {
          stop(); controls(); status(`Executed ${commandIndex} command(s).`); return;
        }
        startCommand();
      }
    }
    frame = requestAnimationFrame(tick);
  }
  function play(step = false) {
    if (!RMS.solution || !RMS.solution.reachable || running) return;
    if (RMS.view === "path") selectView("world");
    if (commandIndex >= RMS.solution.commands.length && stage === "commands") {
      RMS.resetPose(); commandIndex = 0; elapsed = 0; commandStart = null;
    }
    if (step && stage === "layers") {
      layer = RMS.solution.layers.length - 1; stage = "commands"; elapsed = 0; updateLayer();
    }
    singleStep = step; running = true; lastTime = 0;
    if (stage === "commands" && !commandStart) startCommand();
    status(stage === "layers" ? "Filling the DP table…" : "Robot is executing commands.");
    controls(); frame = requestAnimationFrame(tick);
  }
  $("solve").addEventListener("click", async () => {
    if (!RMS.world) return;
    stopTrace(); stop(); const id = ++requestId, version = revision;
    pending = true; controls(); status("Solving…");
    try {
      const solution = await jsonRequest("/api/solve", {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify(RMS.serialize())
      });
      if (id !== requestId || version !== revision) return;
      RMS.solution = solution; RMS.resetPose(); commandIndex = 0; layer = 0;
      elapsed = 0; commandStart = null; stage = "layers";
      buildResults(); RMS.draw();
      if (solution.reachable && RMS.view === "path") {
        layer = solution.layers.length - 1; stage = "commands"; updateLayer();
        status("Solution ready. Trace the route from start to goal.");
        if (!window.matchMedia("(prefers-reduced-motion: reduce)").matches) playTrace();
      } else if (solution.reachable) play();
      else {
        layer = solution.layers.length - 1; stage = "commands"; updateLayer();
        status("No route to the goal. Inspect the DP table or edit the walls.");
      }
    } catch (error) {
      if (id === requestId) status(error.message, true);
    } finally {
      if (id === requestId) { pending = false; controls(); }
    }
  });
  $("run").addEventListener("click", () => play());
  $("step").addEventListener("click", () => play(true));
  $("pause").addEventListener("click", () => {
    stop(); controls(); status("Paused.");
  });
  $("reset").addEventListener("click", () => {
    stopTrace();
    if (RMS.view === "path") selectView("world");
    stop(); RMS.resetPose(); commandIndex = 0; elapsed = 0; commandStart = null; stage = "commands";
    layer = RMS.solution ? RMS.solution.layers.length - 1 : 0;
    updateLayer(); controls(); RMS.draw(); status("Robot reset.");
  });
  $("layer").addEventListener("input", () => {
    if (!RMS.solution) return;
    stop(); layer = Number($("layer").value); updateLayer(); controls();
    status(`Inspecting DP layer ${layer}.`);
  });
  function selectView(view) {
    if (view === RMS.view) return;
    stopTrace();
    if (view === "path") {
      stop(); RMS.trace = 0; controls();
      if (RMS.solution && stage === "layers") {
        stage = "commands"; elapsed = 0; commandStart = null;
        layer = RMS.solution.layers.length - 1; updateLayer();
      }
      if (RMS.solution && RMS.solution.reachable) status("Trace from the start with the slider.");
    }
    RMS.view = view;
    for (const item of document.querySelectorAll("button[data-view]")) {
      item.setAttribute("aria-pressed", String(item.dataset.view === view));
    }
    updateView(); RMS.draw();
    if (view === "path" && !window.matchMedia("(prefers-reduced-motion: reduce)").matches) playTrace();
  }
  for (const button of document.querySelectorAll("button[data-view]")) {
    button.addEventListener("click", () => selectView(button.dataset.view));
  }
  $("trace").addEventListener("input", () => {
    const position = Number($("trace").value);
    stopTrace(); RMS.trace = position;
    updateView(); RMS.draw();
  });
  $("trace-play").addEventListener("click", playTrace);
  $("preset").addEventListener("click", loadPreset);
  $("resize").addEventListener("click", () => {
    const width = Number($("cols").value), height = Number($("rows").value);
    if (![width, height].every(n => Number.isInteger(n) && n >= 2 && n <= 30)) {
      status("Choose integer dimensions from 2 to 30.", true); return;
    }
    installWorld(blankWorld(width, height)); status("New empty world created.");
  });
  $("clear").addEventListener("click", () => {
    if (!RMS.world) return;
    RMS.world.walls.clear(); invalidate(); status("Interior walls cleared.");
  });
  $("heading").addEventListener("change", () => {
    if (!RMS.world) return;
    RMS.world.heading = $("heading").value; invalidate(); status("Robot facing updated.");
  });
  $("tool").addEventListener("change", () => {
    const hints = {
      wall: "Click or drag near a cell edge to toggle a wall.",
      start: "Click a cell to place the robot start.",
      goal: "Click a cell to place the goal flag.",
      gravel: "Click or drag across cells to add or remove gravel obstacles."
    };
    $("hint").textContent = hints[$("tool").value];
  });
  function edit(event) {
    const hit = RMS.hit(event, canvas);
    if (!hit || !drag) return;
    const tool = drag.tool, key = tool === "wall" ? hit.edge : RMS.cellKey(hit.x, hit.y);
    if (tool === "wall" || tool === "gravel") {
      if (!key || drag.visited.has(key)) return;
      if (tool === "gravel" && [RMS.world.start, RMS.world.goal].some(c => RMS.cellKey(...c) === key)) {
        status("Move the start or goal before placing gravel on that cell.", true); return;
      }
      const set = tool === "wall" ? RMS.world.walls : RMS.world.gravel;
      if (drag.add === null) drag.add = !set.has(key);
      drag.visited.add(key);
      if (drag.add) set.add(key); else set.delete(key);
    } else {
      if (drag.visited.size) return;
      RMS.world.gravel.delete(key);
      RMS.world[tool] = [hit.x, hit.y]; drag.visited.add(key);
    }
    invalidate(); status("World edited. Press Solve to calculate a new route.");
  }
  canvas.addEventListener("pointerdown", event => {
    if (!RMS.world || RMS.view !== "world" || event.button !== 0) return;
    drag = { tool: $("tool").value, visited: new Set(), add: null, pointer: event.pointerId };
    canvas.setPointerCapture(event.pointerId); edit(event);
  });
  canvas.addEventListener("pointermove", event => {
    if (drag && drag.pointer === event.pointerId) edit(event);
  });
  for (const eventName of ["pointerup", "pointercancel", "lostpointercapture"]) {
    canvas.addEventListener(eventName, () => { drag = null; });
  }
  installWorld(blankWorld(6, 6));
  loadPreset();
})();
