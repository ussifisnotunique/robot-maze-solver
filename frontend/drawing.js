(() => {
  "use strict";
  const canvas = document.getElementById("world");
  const ctx = canvas.getContext("2d");
  const tiles = new Map();
  const images = {};
  let tintedGravel = null;
  for (const name of ["grass", "gravel", "racing_flag", "robot_e", "robot_n", "robot_w", "robot_s"]) {
    const image = new Image();
    image.onload = () => RMS.draw();
    image.src = `/assets/images/${name}.png`;
    images[name] = image;
  }
  function ready(name) {
    return images[name] && images[name].complete && images[name].naturalWidth > 0;
  }
  function gravelImage() {
    if (!tintedGravel) {
      tintedGravel = document.createElement("canvas");
      tintedGravel.width = tintedGravel.height = 40;
      const c = tintedGravel.getContext("2d");
      c.drawImage(images.gravel, 0, 0);
      c.globalCompositeOperation = "multiply";
      c.fillStyle = "#d7b47f"; c.fillRect(0, 0, 40, 40);
    }
    return tintedGravel;
  }
  function random(seed) {
    return () => {
      seed = (seed * 1664525 + 1013904223) >>> 0;
      return seed / 4294967296;
    };
  }
  function tile(kind, x, y) {
    const key = `${kind}:${x}:${y}`;
    if (tiles.has(key)) return tiles.get(key);
    const image = document.createElement("canvas");
    image.width = image.height = 80;
    const c = image.getContext("2d"), rand = random(x * 107 + y * 7919);
    const grass = kind === "grass";
    c.fillStyle = grass ? "#429c32" : "#b99562";
    c.fillRect(0, 0, 80, 80);
    const colors = grass ? ["#32802b", "#69b44a", "#4eaa37", "#84bc58"]
      : ["#987344", "#d1b27e", "#a78351", "#c3a474", "#876c45"];
    for (let i = 0; i < (grass ? 850 : 1100); i++) {
      const px = rand() * 80, py = rand() * 80;
      c.fillStyle = colors[Math.floor(rand() * colors.length)];
      if (grass) c.fillRect(px, py, 1 + rand() * 2, 1 + rand() * 4);
      else {
        c.beginPath();
        c.ellipse(px, py, .5 + rand() * 2.2, .5 + rand() * 1.3, rand() * 3, 0, Math.PI * 2);
        c.fill();
      }
    }
    tiles.set(key, image);
    return image;
  }
  function flag(cx, cy) {
    if (ready("racing_flag")) {
      ctx.save(); ctx.imageSmoothingEnabled = false;
      ctx.drawImage(images.racing_flag, cx - 40, cy - 40, 80, 80);
      ctx.restore(); return;
    }
    ctx.save();
    ctx.translate(cx, cy);
    ctx.fillStyle = "#333";
    ctx.beginPath(); ctx.ellipse(0, 25, 14, 4, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = "#ddd"; ctx.fillRect(-3, -30, 4, 54);
    ctx.fillStyle = "#333"; ctx.fillRect(1, -30, 2, 54);
    ctx.fillStyle = "#e2c45a";
    ctx.beginPath(); ctx.arc(-1, -31, 4, 0, Math.PI * 2); ctx.fill();
    for (let row = 0; row < 4; row++) for (let col = 0; col < 6; col++) {
      ctx.fillStyle = (row + col) % 2 ? "#111" : "#fff";
      ctx.fillRect(3 + col * 5, -27 + row * 5, 5, 5);
    }
    ctx.strokeStyle = "#222"; ctx.lineWidth = 1.5;
    ctx.strokeRect(3, -27, 30, 20);
    ctx.restore();
  }
  function robot(cx, cy, angle) {
    const directions = ["E", "N", "W", "S"];
    const index = ((Math.round(-angle / (Math.PI / 2)) % 4) + 4) % 4;
    const heading = directions[index];
    const name = `robot_${heading.toLowerCase()}`;
    if (ready(name)) {
      ctx.save(); ctx.translate(cx, cy);
      ctx.imageSmoothingEnabled = false;
      ctx.drawImage(images[name], -40, -40, 80, 80);
      ctx.restore(); return;
    }
    ctx.save(); ctx.translate(cx, cy); ctx.rotate(angle);
    ctx.fillStyle = "#202124";
    ctx.fillRect(-24, -25, 43, 8); ctx.fillRect(-24, 17, 43, 8);
    for (let i = -21; i < 17; i += 6) {
      ctx.fillStyle = "#666";
      ctx.fillRect(i, -24, 3, 5); ctx.fillRect(i, 19, 3, 5);
    }
    const shade = ctx.createLinearGradient(-22, -19, 18, 20);
    shade.addColorStop(0, "#e0e1e3"); shade.addColorStop(.55, "#a0a3a6"); shade.addColorStop(1, "#676a6e");
    ctx.fillStyle = shade; ctx.strokeStyle = "#393b3e"; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.roundRect(-24, -18, 43, 36, 5); ctx.fill(); ctx.stroke();
    ctx.fillStyle = "#777b80"; ctx.fillRect(16, -12, 9, 24);
    ctx.fillStyle = "#d0d2d4"; ctx.fillRect(21, -9, 5, 18);
    ctx.fillStyle = "#55585c"; ctx.fillRect(-16, -11, 18, 22);
    ctx.fillStyle = "#bfc2c5"; ctx.fillRect(-14, -9, 14, 18);
    ctx.fillStyle = "#c62121";
    ctx.beginPath(); ctx.arc(8, 0, 4, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = "#ff7770";
    ctx.beginPath(); ctx.arc(7, -1, 1.5, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
  }
  RMS.draw = () => {
    if (!RMS.world) return;
    const w = RMS.world, g = RMS.geometryFor();
    const trace = RMS.view === "path" ? RMS.traceState() : null;
    RMS.geometry = g;
    const rect = canvas.getBoundingClientRect();
    const dpr = window.devicePixelRatio || 1;
    const pixelWidth = Math.max(1, Math.round(rect.width * dpr));
    const pixelHeight = Math.max(1, Math.round(rect.width * g.height / g.width * dpr));
    if (canvas.width !== pixelWidth || canvas.height !== pixelHeight) {
      canvas.width = pixelWidth; canvas.height = pixelHeight;
    }
    ctx.setTransform(pixelWidth / g.width, 0, 0, pixelHeight / g.height, 0, 0);
    ctx.clearRect(0, 0, g.width, g.height);
    ctx.fillStyle = "#f5f9f3"; ctx.fillRect(0, 0, g.width, g.height);
    ctx.fillStyle = "#000"; ctx.fillRect(g.left, g.top, w.width * 80, w.height * 80);
    for (let y = 1; y <= w.height; y++) for (let x = 1; x <= w.width; x++) {
      const [cx, cy] = RMS.center(x, y), left = cx - 40, top = cy - 40;
      const kind = x === w.goal[0] && y === w.goal[1] ? "grass"
        : w.gravel.has(RMS.cellKey(x, y)) ? "gravel" : null;
      if (kind && ready(kind)) {
        ctx.save(); ctx.imageSmoothingEnabled = false;
        ctx.drawImage(kind === "gravel" ? gravelImage() : images[kind], left, top, 80, 80); ctx.restore();
      }
      else if (kind) ctx.drawImage(tile(kind, x, y), left, top);
    }
    if (RMS.view === "cost" && RMS.solution) {
      ctx.save();
      ctx.textAlign = "center"; ctx.textBaseline = "middle";
      ctx.font = "bold 25px system-ui";
      for (let y = 1; y <= w.height; y++) for (let x = 1; x <= w.width; x++) {
        const [cx, cy] = RMS.center(x, y);
        const distance = RMS.solution.distances[y - 1][x - 1];
        const visible = distance !== null && distance <= RMS.costLayer;
        const gravel = w.gravel.has(RMS.cellKey(x, y));
        ctx.fillStyle = gravel ? "#a78960" : visible ? "#cce7ce" : "#202820";
        ctx.fillRect(cx - 40, cy - 40, 80, 80);
        ctx.fillStyle = visible ? "#184c28" : "#a2b4a2";
        ctx.fillText(gravel ? "×" : visible ? String(distance) : distance === null ? "∞" : "·", cx, cy);
        if ((x === w.start[0] && y === w.start[1]) || (x === w.goal[0] && y === w.goal[1])) {
          const start = x === w.start[0] && y === w.start[1];
          ctx.fillStyle = start ? "#1b6e37" : "#916000";
          ctx.fillRect(cx - 39, cy - 39, 78, 5);
          ctx.font = "bold 13px system-ui";
          ctx.fillText(start ? "START" : "GOAL", cx, cy + 26);
          ctx.font = "bold 25px system-ui";
        }
      }
      ctx.restore();
    }
    if (trace || (RMS.view === "world" && RMS.solution && RMS.solution.path.length > 1)) {
      const path = RMS.solution.path;
      const last = trace ? trace.index : path.length - 1;
      ctx.save(); ctx.strokeStyle = "#f5ce4c"; ctx.lineWidth = 4;
      ctx.setLineDash([7, 6]); ctx.beginPath();
      for (let i = 0; i <= last; i++) {
        const [cx, cy] = RMS.center(...path[i]);
        if (i === 0) ctx.moveTo(cx, cy); else ctx.lineTo(cx, cy);
      }
      if (trace) ctx.lineTo(...RMS.center(trace.x, trace.y));
      ctx.stroke(); ctx.restore();
      if (trace) {
        const [tx, ty] = RMS.center(trace.x, trace.y);
        ctx.save(); ctx.fillStyle = "#fff4ad"; ctx.strokeStyle = "#8b6100"; ctx.lineWidth = 2;
        ctx.beginPath(); ctx.arc(tx, ty, 7, 0, Math.PI * 2); ctx.fill(); ctx.stroke(); ctx.restore();
      }
    }
    ctx.strokeStyle = "#a52a2a"; ctx.lineWidth = 6; ctx.lineCap = "square"; ctx.lineJoin = "miter";
    ctx.strokeRect(g.left, g.top, w.width * 80, w.height * 80);
    ctx.beginPath();
    for (const key of w.walls) {
      const [xs, ys, d] = key.split(","), [cx, cy] = RMS.center(+xs, +ys);
      if (d === "E") { ctx.moveTo(cx + 40, cy - 40); ctx.lineTo(cx + 40, cy + 40); }
      else { ctx.moveTo(cx - 40, cy - 40); ctx.lineTo(cx + 40, cy - 40); }
    }
    ctx.stroke();
    ctx.fillStyle = "#252525"; ctx.font = "bold 19px system-ui"; ctx.textAlign = "center"; ctx.textBaseline = "middle";
    for (let x = 1; x <= w.width; x++) ctx.fillText(x, RMS.center(x, 1)[0], g.top + w.height * 80 + 17);
    for (let y = 1; y <= w.height; y++) ctx.fillText(y, g.left - 19, RMS.center(1, y)[1]);
    ctx.fillStyle = "#a52a2a"; ctx.font = "bold 22px system-ui";
    ctx.fillText("x", g.left + w.width * 40, g.top + w.height * 80 + 43);
    ctx.fillText("y", 13, g.top + w.height * 40);
    if (RMS.view !== "cost" || !RMS.solution) {
      flag(...RMS.center(...w.goal));
      if (trace) {
        robot(...RMS.center(trace.x, trace.y), RMS.angles[trace.heading]);
      } else if (RMS.pose) robot(...RMS.center(RMS.pose.x, RMS.pose.y), RMS.pose.angle);
    }
  };
  RMS.fit = () => {
    if (!RMS.world) return;
    const g = RMS.geometryFor();
    canvas.style.setProperty("--world-ratio", String(g.width / g.height));
    canvas.style.aspectRatio = `${g.width} / ${g.height}`;
    RMS.draw();
  };
  new ResizeObserver(() => RMS.draw()).observe(canvas);
})();
