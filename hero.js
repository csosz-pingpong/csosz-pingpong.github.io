// Labdamenet egy valós méretű asztalon (méterben), saját 3D-vetítéssel.
export function startRally(canvas, { intro = true, center = false } = {}) {
  const ctx = canvas.getContext("2d");
  const calm = matchMedia("(prefers-reduced-motion: reduce)");
  let W, H, S, ox, oy, cam, f, r, u, raf = 0, last = 0, seen = true;
  const L = 1.37, B = 0.7625, FLOOR = -0.76, G = 9.8;
  let px = 0, tx = 0, open = intro && !calm.matches ? 0 : 1, rise = 0;
  const soft = (k) => 1 - Math.pow(1 - k, 4);

  const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
  const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
  const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
  const unit = (a) => { const l = Math.hypot(...a); return a.map((v) => v / l); };

  function aim() {
    // nyitáskor beúszik, görgetésre az asztal fölé emelkedik
    const o = 1 - soft(open), q = rise * rise * (3 - 2 * rise);
    const a = -2.52 + px * 0.09 - o * 1.5 + q * 0.75, far = 4.5 + o * 3.2 - q * 3.5;
    cam = [Math.cos(a) * far, Math.sin(a) * far, 1.75 + o * 1.7 + q * 2.7];
    f = unit(sub([0, 0, -0.1 * (1 - q)], cam)); r = unit(cross(f, [0, 0, 1])); u = cross(r, f);
  }
  const view = (p) => { const d = sub(p, cam); return [dot(d, r), dot(d, u), dot(d, f)]; };
  const flat = (v) => [ox + (v[0] / v[2]) * S, oy - (v[1] / v[2]) * S, S / v[2]];
  const pt = (x, y, z) => flat(view([x, y, z]));

  function poly(points, fill) {
    const v = points.map(view), out = [], N = 0.3;
    v.forEach((a, i) => {
      const b = v[(i + 1) % v.length];
      if (a[2] >= N) out.push(a);
      if ((a[2] >= N) !== (b[2] >= N)) { const t = (N - a[2]) / (b[2] - a[2]); out.push(a.map((q, k) => q + (b[k] - q) * t)); }
    });
    if (out.length < 3) return;
    ctx.beginPath();
    out.forEach((a, i) => { const s = flat(a); i ? ctx.lineTo(s[0], s[1]) : ctx.moveTo(s[0], s[1]); });
    ctx.closePath(); ctx.fillStyle = fill; ctx.fill();
  }
  const rect = (x0, x1, y0, y1, z, c) => poly([[x0, y0, z], [x1, y0, z], [x1, y1, z], [x0, y1, z]], c);

  /* Egy ütés: ütőtől pattanásig, majd a másik ütőig */
  const rnd = (a, b) => a + Math.random() * (b - a);
  let side = -1, from = [-1.55, 0.1, 0.24], shot, t = 0, trail = [], rings = [];
  const bats = { "-1": [-1.62, 0.1, 0.24], 1: [1.62, 0, 0.24] };
  function serve() {
    const b = [-side * rnd(0.75, 1.1), rnd(-0.5, 0.5), 0.02];
    const e = [-side * 1.55, b[1] + (b[1] - from[1]) * 0.45, rnd(0.2, 0.34)];
    shot = { a: from, b, e, t1: 0.44, t2: 0.25 };
    t = 0;
  }
  const arc = (a, b, T, s) => {
    const k = s / T, vz = (b[2] - a[2] + 0.5 * G * T * T) / T;
    return [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k, a[2] + vz * s - 0.5 * G * s * s];
  };
  const where = () => (t < shot.t1 ? arc(shot.a, shot.b, shot.t1, t) : arc(shot.b, shot.e, shot.t2, Math.min(t - shot.t1, shot.t2)));
  serve();

  function step(dt) {
    const was = t; t += dt;
    if (was < shot.t1 && t >= shot.t1) rings.push({ p: shot.b, a: 0 });
    if (t >= shot.t1 + shot.t2) { from = shot.e; side = -side; serve(); }
    rings = rings.filter((q) => (q.a += dt * 1.9) < 1);
    const away = bats[-side], home = bats[side], ease = 1 - Math.exp(-dt * 9);
    away[1] += (shot.e[1] - away[1]) * ease; away[2] += (shot.e[2] - away[2]) * ease;
    away[0] += (-side * 1.62 - away[0]) * ease;
    home[0] += (side * 1.8 - home[0]) * ease * 0.6; home[1] += (0 - home[1]) * ease * 0.25;
    trail.push(where()); if (trail.length > 22) trail.shift();
  }

  function bat(p, s) {
    const R = 0.085, ring = [];
    for (let i = 0; i < 28; i++) { const q = (i / 28) * Math.PI * 2; ring.push([p[0] + Math.sin(q) * 0.02 * s, p[1] + Math.cos(q) * R, p[2] + Math.sin(q) * R]); }
    poly([[p[0], p[1] - 0.014, p[2] - 0.07], [p[0], p[1] + 0.014, p[2] - 0.07], [p[0], p[1] + 0.016, p[2] - 0.2], [p[0], p[1] - 0.016, p[2] - 0.2]], "#e9b42c");
    poly(ring.map((q) => [q[0] + 0.012 * s, q[1], q[2]]), "#f0cd6d");
    poly(ring, s < 0 ? "#d63426" : "#101d2e");
  }

  function drawBall(p) {
    ctx.strokeStyle = "#e9b42c";
    for (let i = 1; i < trail.length; i++) {
      const a = pt(...trail[i - 1]), b = pt(...trail[i]), k = i / trail.length;
      ctx.globalAlpha = k * k * 0.55; ctx.lineWidth = 0.04 * b[2] * k;
      ctx.beginPath(); ctx.moveTo(a[0], a[1]); ctx.lineTo(b[0], b[1]); ctx.stroke();
    }
    ctx.globalAlpha = 1;
    const s = pt(...p), R = Math.max(3, 0.026 * s[2]);
    const g = ctx.createRadialGradient(s[0] - R * 0.35, s[1] - R * 0.4, R * 0.1, s[0], s[1], R);
    g.addColorStop(0, "#ffffff"); g.addColorStop(0.45, "#f4f0e6"); g.addColorStop(1, "#b9b3a4");
    ctx.fillStyle = g; ctx.beginPath(); ctx.arc(s[0], s[1], R, 0, 7); ctx.fill();
  }

  function draw() {
    aim();
    ctx.clearRect(0, 0, W, H);
    /* játéktér */
    const fl = pt(0, 0, FLOOR), g = ctx.createRadialGradient(fl[0], fl[1], 0, fl[0], fl[1], S * 0.72);
    g.addColorStop(0, "#2a4a6d"); g.addColorStop(0.5, "rgba(24,45,71,.75)"); g.addColorStop(1, "rgba(24,45,71,0)");
    rect(-5, 6, -3.4, 3.4, FLOOR, g);
    rect(-1.25, 1.25, -0.66, 0.66, FLOOR, "rgba(3,8,15,.5)");
    for (const x of [-1, 1]) for (const y of [-0.6, 0.6]) poly([[x - 0.03, y, FLOOR], [x + 0.03, y, FLOOR], [x + 0.03, y, 0], [x - 0.03, y, 0]], "#0a0c12");
    /* asztal */
    poly([[-L, -B, 0], [L, -B, 0], [L, -B, -0.05], [-L, -B, -0.05]], "#10294a");
    poly([[-L, -B, 0], [-L, B, 0], [-L, B, -0.05], [-L, -B, -0.05]], "#0d223e");
    const a = pt(-L, -B, 0), b = pt(L, B, 0), tg = ctx.createLinearGradient(a[0], a[1], b[0], b[1]);
    tg.addColorStop(0, "#1d4675"); tg.addColorStop(0.55, "#3a74b0"); tg.addColorStop(1, "#1f4a7b");
    rect(-L, L, -B, B, 0, tg);
    const w = "#f1f3ee";
    rect(-L, L, -B, -B + 0.02, 0, w); rect(-L, L, B - 0.02, B, 0, w);
    rect(-L, -L + 0.02, -B, B, 0, w); rect(L - 0.02, L, -B, B, 0, w); rect(-L, L, -0.003, 0.003, 0, w);
    for (const q of rings) {
      ctx.strokeStyle = `rgba(255,214,150,${(1 - q.a) * 0.8})`; ctx.lineWidth = 2; ctx.beginPath();
      for (let i = 0; i <= 32; i++) { const k = (i / 32) * 6.2832, R = 0.03 + q.a * 0.2, s = pt(q.p[0] + Math.cos(k) * R, q.p[1] + Math.sin(k) * R, 0); i ? ctx.lineTo(s[0], s[1]) : ctx.moveTo(s[0], s[1]); }
      ctx.stroke();
    }
    const p = where();
    if (Math.abs(p[0]) < L && Math.abs(p[1]) < B) {
      const s = pt(p[0], p[1], 0); ctx.fillStyle = "rgba(4,12,32,.45)";
      ctx.beginPath(); ctx.ellipse(s[0], s[1], 0.03 * s[2], 0.014 * s[2], 0, 0, 7); ctx.fill();
    }
    bat(bats[1], 1);
    if (p[0] > 0) drawBall(p);
    poly([[0, -B - 0.15, 0], [0, B + 0.15, 0], [0, B + 0.15, 0.1525], [0, -B - 0.15, 0.1525]], "rgba(12,18,34,.55)");
    poly([[0, -B - 0.15, 0.138], [0, B + 0.15, 0.138], [0, B + 0.15, 0.1525], [0, -B - 0.15, 0.1525]], w);
    if (p[0] <= 0) drawBall(p);
    bat(bats[-1], -1);
  }

  function size() {
    const d = Math.min(devicePixelRatio || 1, 2), q = canvas.getBoundingClientRect();
    if (!q.width) return;
    W = q.width; H = q.height; canvas.width = W * d; canvas.height = H * d; ctx.setTransform(d, 0, 0, d, 0, 0);
    const wide = W > 900;
    S = wide ? Math.min(W * 0.74, H * 1.4) : Math.min(W * 1.4, H * 0.95);
    ox = wide ? W * 0.72 : W * 0.52; oy = wide ? H * 0.5 : H * 0.7;
    if (center) { S = Math.min(W * (wide ? 0.62 : 1.15), H * 0.8); ox = W * 0.5; oy = H * 0.72; }
    draw();
  }
  function loop(now) {
    raf = 0;
    if (!canvas.isConnected) return stop();
    const dt = Math.min((now - last) / 1000, 0.034) * 0.72; last = now;
    px += (tx - px) * 0.05; open = Math.min(1, open + dt / 1.9);
    rise += (Math.min(1, Math.max(0, scrollY / (H * 0.85))) - rise) * 0.14; step(dt); draw(); play();
  }
  function play() { if (!raf && seen && !document.hidden && !calm.matches) raf = requestAnimationFrame(loop); }
  function wake() { last = performance.now(); play(); }
  const move = (e) => { tx = (e.clientX / innerWidth) * 2 - 1; };
  const ro = new ResizeObserver(size), io = new IntersectionObserver(([e]) => { seen = e.isIntersecting; wake(); });
  function stop() {
    cancelAnimationFrame(raf); ro.disconnect(); io.disconnect();
    removeEventListener("pointermove", move); document.removeEventListener("visibilitychange", wake);
  }
  for (let i = 0; i < 16; i++) step(0.016);
  size(); ro.observe(canvas); io.observe(canvas);
  addEventListener("pointermove", move, { passive: true }); document.addEventListener("visibilitychange", wake);
  wake();
  return stop;
}
