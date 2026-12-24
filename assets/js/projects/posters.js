/* =========================================================================
   The animated drawings of our finished projects.
   <canvas data-poster="rave | dance | fingers"> becomes a poster, on Home, on
   Projects and at the top of the project pages. The pieces (dancer, controller,
   hand …) are shared with the project pages through window.NTPArt.
   ========================================================================= */
(function () {
  "use strict";
  const { $$, C, rng, reduceMotion } = window.NTPSite;
  const TAU = Math.PI * 2, clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v)), mix = (a, b, k) => a + (b - a) * k;
  const DISPLAY = '"Fraunces", Georgia, serif', MONO = '"IBM Plex Mono", monospace', TEXT = '"IBM Plex Sans", system-ui, sans-serif';

  /* ---------------------------------------------------------------- canvas */
  function fit(canvas) {
    const dpr = Math.min(window.devicePixelRatio || 1, 2), W = canvas.clientWidth, H = canvas.clientHeight;
    const w = Math.round(W * dpr), h = Math.round(H * dpr);
    if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; }
    const ctx = canvas.getContext("2d");
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    return { ctx, W, H };
  }

  /* Calls draw(ctx, W, H, t, dt) for every frame while the canvas is on screen.
     With reduced motion it draws a single picture instead, at the time "still". */
  function loop(canvas, draw, { still = 0, fps = 60 } = {}) {
    let t = still, on = false, raf = 0, last = 0;
    const paint = (dt = 0) => { if (!canvas.clientWidth || !canvas.clientHeight) return; const s = fit(canvas); draw(s.ctx, s.W, s.H, t, dt); };
    new ResizeObserver(() => paint()).observe(canvas);
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(() => paint());
    if (reduceMotion) return { paint, get t() { return t; } };
    const frame = (now) => {
      raf = 0; if (!on) return;
      if (now - last >= 1000 / fps - 3) { const dt = Math.min(0.05, (now - last) / 1000); last = now; t += dt; paint(dt); }
      raf = requestAnimationFrame(frame);
    };
    new IntersectionObserver(([en]) => { on = en.isIntersecting; if (on && !raf) { last = performance.now(); raf = requestAnimationFrame(frame); } }).observe(canvas);
    return { paint, get t() { return t; } };
  }

  const rgb = (hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
  const blend = (a, b, k) => { const p = rgb(a), q = rgb(b); return `rgb(${p.map((v, i) => Math.round(mix(v, q[i], k))).join(",")})`; };
  function box(ctx, x, y, w, h, r) { ctx.beginPath(); if (ctx.roundRect) ctx.roundRect(x, y, w, h, Math.min(r, w / 2, h / 2)); else ctx.rect(x, y, w, h); }
  function disc(ctx, x, y, r, color) { ctx.beginPath(); ctx.arc(x, y, Math.max(0, r), 0, TAU); ctx.fillStyle = color; ctx.fill(); }

  /* ------------------------------------------------------------- NeuroRave
     A head seen from above is round, with sensors on it. So is a record. */
  const MOODS = {
    calm: { name: "calm", color: "#3bb0b6" },
    deep_focus: { name: "deep focus", color: "#9f86fd" },
    focus: { name: "focus", color: "#bc9827" },
    hype: { name: "hype", color: "#cc4640" }
  };
  // how much of a slow, a medium and a fast rhythm the grooves carry in each mood
  const GROOVE = { calm: [1, 0.12, 0.05], focus: [0.55, 0.42, 0.12], deep_focus: [0.3, 0.3, 0.08], hype: [0.25, 0.5, 0.5] };
  const SITES = [["Fp1", -0.31, 0.95], ["Fp2", 0.31, 0.95], ["F7", -0.81, 0.59], ["F3", -0.44, 0.55], ["Fz", 0, 0.5], ["F4", 0.44, 0.55], ["F8", 0.81, 0.59], ["T7", -1, 0], ["C3", -0.5, 0], ["C4", 0.5, 0], ["T8", 1, 0], ["P7", -0.81, -0.59], ["P3", -0.44, -0.55], ["Pz", 0, -0.5], ["P4", 0.44, -0.55], ["P8", 0.81, -0.59], ["O1", -0.31, -0.95], ["O2", 0.31, -0.95]];

  const RINGS = 9, STEPS = 540;
  let grooves = null;
  function makeGrooves() {
    const R = rng("grooves"), cos = new Float32Array(STEPS + 1), sin = new Float32Array(STEPS + 1);
    for (let k = 0; k <= STEPS; k++) { cos[k] = Math.cos((k / STEPS) * TAU); sin[k] = Math.sin((k / STEPS) * TAU); }
    const rings = Array.from({ length: RINGS }, (_, i) => {
      // whole numbers of waves, so that every groove closes on itself
      const n = [18 + i * 3, 41 + i * 5, 67 + i * 6], ph = n.map(() => R() * TAU), e = R() * TAU, m = 2 + Math.floor(R() * 3);
      return n.map((f, b) => Float32Array.from({ length: STEPS + 1 }, (_, k) => { const a = (k / STEPS) * TAU; return Math.sin(f * a + ph[b]) * (b ? 1 : 0.62 + 0.38 * Math.sin(m * a + e)); }));
    });
    return { cos, sin, rings };
  }
  function record(ctx, cx, cy, R, turn, weights, color, { sensors = true, ground = C.deep } = {}) {
    grooves = grooves || makeGrooves();
    // the head: ears, nose, outline
    ctx.lineWidth = Math.max(1.4, R * 0.018); ctx.strokeStyle = "rgba(240,238,233,.85)"; ctx.lineJoin = "round";
    ctx.beginPath(); ctx.moveTo(cx - R * 0.17, cy - R * 1.045); ctx.lineTo(cx, cy - R * 1.24); ctx.lineTo(cx + R * 0.17, cy - R * 1.045); ctx.stroke();
    for (const s of [-1, 1]) { ctx.beginPath(); ctx.ellipse(cx + s * R * 1.1, cy, R * 0.075, R * 0.2, 0, 0, TAU); ctx.stroke(); }
    disc(ctx, cx, cy, R * 1.06, "#00091f");
    ctx.beginPath(); ctx.arc(cx, cy, R * 1.06, 0, TAU); ctx.stroke();
    // grooves
    const gap = (R * 0.66) / RINGS;
    ctx.save(); ctx.translate(cx, cy); ctx.rotate(turn);
    for (let i = 0; i < RINGS; i++) {
      const r0 = R * 0.33 + gap * (i + 0.5), [a, b, g] = grooves.rings[i], lit = i === 3 || i === 6;
      ctx.beginPath();
      for (let k = 0; k <= STEPS; k++) { const r = r0 + gap * 0.46 * (weights[0] * a[k] + weights[1] * b[k] + weights[2] * g[k]); k ? ctx.lineTo(r * grooves.cos[k], r * grooves.sin[k]) : ctx.moveTo(r * grooves.cos[k], r * grooves.sin[k]); }
      ctx.strokeStyle = lit ? color : `rgba(240,238,233,${(0.26 + 0.03 * i).toFixed(2)})`; ctx.lineWidth = lit ? Math.max(1.3, R * 0.012) : Math.max(0.8, R * 0.0065); ctx.stroke();
    }
    // label, turning with the record
    disc(ctx, 0, 0, R * 0.26, color);
    ctx.strokeStyle = "rgba(0,15,48,.55)"; ctx.lineWidth = Math.max(1, R * 0.01);
    ctx.beginPath(); ctx.arc(0, 0, R * 0.2, 0.4, 2.2); ctx.stroke(); ctx.beginPath(); ctx.arc(0, 0, R * 0.2, 3.5, 5.3); ctx.stroke();
    ctx.restore();
    disc(ctx, cx, cy, R * 0.035, ground);
    if (sensors) for (const [, x, y] of SITES) {
      const px = cx + x * R * 0.86, py = cy - y * R * 0.86, r = Math.max(2.4, R * 0.04);
      disc(ctx, px, py, r + Math.max(1.2, R * 0.012), "#00091f"); disc(ctx, px, py, r, "#f0eee9");
    }
  }
  function tonearm(ctx, cx, cy, R, sway) {
    // from the pivot, top right, to a groove on the record
    const px = cx + R * 1.5, py = cy - R * 0.98, a = -0.42 + sway, nx = cx + Math.cos(a) * R * 0.74, ny = cy + Math.sin(a) * R * 0.74;
    const dx = px - nx, dy = py - ny, L = Math.hypot(dx, dy), ux = dx / L, uy = dy / L;
    ctx.lineCap = "round"; ctx.strokeStyle = "#f0eee9"; ctx.lineWidth = Math.max(2.4, R * 0.032);
    ctx.beginPath(); ctx.moveTo(px + ux * R * 0.2, py + uy * R * 0.2); ctx.lineTo(nx + ux * R * 0.13, ny + uy * R * 0.13); ctx.stroke();
    ctx.lineWidth = Math.max(5, R * 0.085); ctx.beginPath(); ctx.moveTo(nx + ux * R * 0.14, ny + uy * R * 0.14); ctx.lineTo(nx + ux * R * 0.03, ny + uy * R * 0.03); ctx.stroke();
    ctx.lineWidth = Math.max(6, R * 0.11); ctx.beginPath(); ctx.moveTo(px + ux * R * 0.17, py + uy * R * 0.17); ctx.lineTo(px + ux * R * 0.25, py + uy * R * 0.25); ctx.stroke();
    disc(ctx, px, py, R * 0.1, "#f0eee9"); disc(ctx, px, py, R * 0.045, C.deep);
  }
  const ORDER = ["calm", "focus", "hype", "deep_focus"], EACH = 6.5;
  function rave(ctx, W, H, t) {
    ctx.fillStyle = C.deep; ctx.fillRect(0, 0, W, H);
    const k = t / EACH, now = ORDER[Math.floor(k) % 4], prev = ORDER[(Math.floor(k) + 3) % 4], f = clamp((k % 1) * EACH / 1.4), e = f * f * (3 - 2 * f);
    const color = blend(MOODS[prev].color, MOODS[now].color, e), w = GROOVE[now].map((v, i) => mix(GROOVE[prev][i], v, e));
    const R = Math.min(H * 0.35, W * 0.29), cx = W * 0.5 - R * 0.14, cy = H * 0.53;
    record(ctx, cx, cy, R, t * 0.42, w, color);
    tonearm(ctx, cx, cy, R, 0.012 * Math.sin(t * 1.3));
    const size = clamp(W * 0.052, 17, 34), x = W * 0.045, y = H - W * 0.045;
    ctx.textBaseline = "alphabetic"; ctx.textAlign = "left"; ctx.font = `italic 400 ${size}px ${DISPLAY}`;
    ctx.globalAlpha = e; ctx.fillStyle = "#f0eee9"; ctx.fillText(MOODS[now].name, x + size * 0.62, y);
    ctx.globalAlpha = 1 - e; if (e < 1) ctx.fillText(MOODS[prev].name, x + size * 0.62, y);
    ctx.globalAlpha = 1; disc(ctx, x + size * 0.17, y - size * 0.24, size * 0.17, color);
  }

  /* ------------------------------------------------------------ dance game
     The drawings come from the game itself, dance_sim_game.py. */
  const G = { bg: "#f3ecda", ink: "#222222", panel: "#fcf8ee", alt: "#f2ead6", glow: "#ffdc78", green: "#3ab85f", red: "#cf4848", blue: "#5882eb", note: "#785bd6", accent: "#ffb043", white: "#fafafa", edge: "#e0d4b9" };
  const shade = (c, d) => `rgb(${c.map((v) => clamp(v + d, 0, 255)).join(",")})`;
  const LIGHT = -Math.SQRT1_2;
  function capsule(ctx, color, a, b, r) { ctx.strokeStyle = color; ctx.lineCap = "round"; ctx.lineWidth = r * 2; ctx.beginPath(); ctx.moveTo(a[0], a[1]); ctx.lineTo(b[0], b[1]); ctx.stroke(); }
  function limb(ctx, c, a, b, r) {
    capsule(ctx, shade(c, -28), a, b, r);
    const dx = b[0] - a[0], dy = b[1] - a[1], L = Math.hypot(dx, dy); if (L < 1) return;
    const nx = -dy / L, ny = dx / L, s = nx * LIGHT + ny * LIGHT >= 0 ? 1 : -1, ox = nx * s * r * 0.24, oy = ny * s * r * 0.24, off = (p, k) => [p[0] + ox * k, p[1] + oy * k];
    capsule(ctx, shade(c, 0), off(a, 0.5), off(b, 0.5), r * 0.86);
    capsule(ctx, shade(c, 60), off(a, 1.9), off(b, 1.9), Math.max(2, r * 0.32));
  }
  function joint(ctx, p, r, c) {
    disc(ctx, p[0], p[1], r, shade(c, -28)); disc(ctx, p[0], p[1], r * 0.88, shade(c, 0));
    disc(ctx, p[0] - r * 0.28, p[1] - r * 0.3, Math.max(2, r * 0.46), shade(c, 65)); disc(ctx, p[0] - r * 0.28, p[1] - r * 0.3, Math.max(1, r * 0.2), "#f5f5ff");
  }
  const BODY = [38, 35, 52], FRONT = [62, 58, 84], SKIN = [198, 158, 115];
  /* x, y: where the feet stand. s: size, 1 is as tall as in the original (about 665 px). */
  function dancer(ctx, t, x, y, s, { frown = false } = {}) {
    const S = Math.sin, K = Math.cos, floor = 0, up = -790, b = S(t * 4) * 12;   // the original has its floor at y = 790
    const head = 180 + b + up, neck = 235 + b + up, hip = 405 + b + up;
    const lHand = [-150 + S(t * 3.2) * 44, 265 + S(t * 6) * 38 + up], rHand = [145 + K(t * 3.4) * 36, 255 + S(t * 5.4 + 1) * 50 + up];
    const lKnee = [-65 + S(t * 3.6 + 0.9) * 34, 545 + S(t * 4.2) * 16 + up], rKnee = [58 + K(t * 3.9 + 0.4) * 30, 540 + K(t * 4) * 16 + up];
    const lFoot = [-92 + S(t * 5) * 28, floor], rFoot = [95 + K(t * 4.8) * 24, floor];
    const lSh = [-76, neck + 26], rSh = [72, neck + 26], lHip = [-42, hip], rHip = [40, hip];
    const lEl = [(lSh[0] + lHand[0]) / 2 + S(t * 2.8) * 26, (lSh[1] + lHand[1]) / 2 + 20], rEl = [(rSh[0] + rHand[0]) / 2 + K(t * 3.1) * 22, (rSh[1] + rHand[1]) / 2 + 20];
    const lWr = [lEl[0] * 0.28 + lHand[0] * 0.72 + S(t * 7.3) * 10, lEl[1] * 0.28 + lHand[1] * 0.72 + K(t * 6.9) * 7], rWr = [rEl[0] * 0.28 + rHand[0] * 0.72 + K(t * 6.8) * 9, rEl[1] * 0.28 + rHand[1] * 0.72 + S(t * 7.5) * 6];
    const lAn = [lKnee[0] * 0.18 + lFoot[0] * 0.82 + S(t * 5.3) * 8, lKnee[1] * 0.18 + lFoot[1] * 0.82], rAn = [rKnee[0] * 0.18 + rFoot[0] * 0.82 + K(t * 4.9) * 7, rKnee[1] * 0.18 + rFoot[1] * 0.82];
    ctx.save(); ctx.translate(x, y); ctx.scale(s, s);
    const arm = (c, sh, el, wr, hand) => { limb(ctx, c, sh, el, 14); limb(ctx, c, el, wr, 11); limb(ctx, c, wr, hand, 8); joint(ctx, sh, 15, c); joint(ctx, el, 13, c); joint(ctx, wr, 10, c); joint(ctx, hand, 13, SKIN); };
    const leg = (c, hp, kn, an, ft, shoe) => { limb(ctx, c, hp, kn, 19); limb(ctx, c, kn, an, 15); limb(ctx, c, an, ft, 11); joint(ctx, hp, 18, c); joint(ctx, kn, 17, c); joint(ctx, an, 13, c); ctx.fillStyle = shoe; ctx.beginPath(); ctx.ellipse(ft[0] - 4, ft[1], 22, 10, 0, 0, TAU); ctx.fill(); };
    arm(BODY, rSh, rEl, rWr, rHand); leg(BODY, rHip, rKnee, rAn, rFoot, "#191623");
    const waist = (neck + hip) / 2 + 10, poly = (c, pts) => { ctx.fillStyle = c; ctx.beginPath(); pts.forEach((p, i) => (i ? ctx.lineTo(p[0], p[1]) : ctx.moveTo(p[0], p[1]))); ctx.closePath(); ctx.fill(); };
    poly(shade(BODY, 0), [lSh, rSh, [34, waist], rHip, lHip, [-34, waist]]);
    poly(shade(FRONT, 0), [[lSh[0] + 12, lSh[1] + 5], [rSh[0] - 12, rSh[1] + 5], [16, waist - 8], [-16, waist - 8]]);
    limb(ctx, BODY, [0, neck], [0, neck + 28], 14);
    arm(FRONT, lSh, lEl, lWr, lHand); leg(FRONT, lHip, lKnee, lAn, lFoot, "#2a263a");
    joint(ctx, [0, head], 54, BODY); joint(ctx, [-52, head + 4], 12, SKIN); joint(ctx, [52, head + 4], 12, SKIN); disc(ctx, 0, head, 46, shade(SKIN, 0));
    for (const ex of [-16, 16]) { disc(ctx, ex, head - 8, 10, "#fff"); disc(ctx, ex, head - 8, 6, "#23190f"); disc(ctx, ex + 2, head - 11, 2, "#fff"); }
    ctx.strokeStyle = "#9b4b41"; ctx.lineWidth = 3; ctx.beginPath(); ctx.ellipse(0, head + 18, 15, 8, 0, frown ? Math.PI : 0, frown ? TAU : Math.PI); ctx.stroke();
    ctx.restore();
  }
  function note(ctx, x, y, s) {
    ctx.strokeStyle = G.note; ctx.fillStyle = G.note; ctx.lineWidth = Math.max(1.5, s * 0.15); ctx.lineCap = "butt";
    ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x, y - s * 1.5); ctx.lineTo(x + s * 0.55, y - s * 1.35); ctx.stroke();
    ctx.beginPath(); ctx.ellipse(x - s * 0.04, y, s * 0.26, s * 0.19, -0.2, 0, TAU); ctx.fill();
  }
  const MIRROR = [[255, 60, 60], [60, 255, 110], [60, 110, 255], [255, 240, 50], [255, 55, 220], [55, 225, 255], [255, 150, 50], [150, 255, 60], [255, 120, 200], [120, 200, 255]];
  const BEAMS = [[255, 20, 70, 38, 1], [20, 200, 100, 52, 1], [70, 110, 255, 31, 1], [240, 190, 20, 44, 1], [255, 30, 220, 35, 1], [20, 190, 235, 58, 1], [255, 130, 30, 27, 0], [130, 30, 255, 63, 0], [30, 210, 170, 41, 0], [255, 80, 150, 33, 0]];
  function lasers(ctx, x, y, len, t, k = 1) {
    ctx.lineCap = "butt";
    for (const [r, g, b, v, main] of BEAMS) {
      const a = (t * v * 0.35 * Math.PI) / 180 + v, ex = x + Math.cos(a) * len, ey = y + Math.sin(a) * len;   // slower than in the original
      for (const [w, o] of main ? [[18, 0.11], [6, 0.24], [2, 0.7]] : [[10, 0.08], [2, 0.42]]) { ctx.strokeStyle = `rgba(${r},${g},${b},${o})`; ctx.lineWidth = Math.max(0.8, w * k); ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(ex, ey); ctx.stroke(); }
    }
  }
  function discoBall(ctx, x, y, r, t) {
    const n = 8, tile = (r * 2) / 15.2, step = Math.floor(t * 1.6);   // the tiles change color 1.6 times a second; the original does it five times
    ctx.strokeStyle = "#b4aa9b"; ctx.lineWidth = Math.max(1.5, r * 0.06); ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, y - r); ctx.stroke();
    disc(ctx, x, y, r, "#12121c");
    for (let row = -n; row <= n; row++) for (let col = -n; col <= n; col++) {
      const nx = col * tile, ny = row * tile, d = Math.hypot(nx, ny); if (d > r * 0.94) continue;
      const c = MIRROR[(((col * 3 + row * 2 + step) % 10) + 10) % 10], l = Math.max(0.12, 1 - (d / r) * 0.7);
      ctx.fillStyle = `rgb(${c.map((v) => Math.round(v * l)).join(",")})`; ctx.fillRect(x + nx - tile / 2 + tile * 0.1, y + ny - tile / 2 + tile * 0.1, tile * 0.78, tile * 0.78);
    }
    disc(ctx, x - r * 0.26, y - r * 0.32, r * 0.12, "#fff"); disc(ctx, x + r * 0.18, y - r * 0.41, r * 0.07, "#dcdcff");
  }
  const ANGLE = { RIGHT: 0, DOWN: 90, LEFT: 180, UP: 270 };
  /* Draws the controller into a w × h box and returns where its buttons are, for clicks. */
  function controller(ctx, x, y, w, h, action, { fill = G.accent, press = 0 } = {}) {
    const bx = x, by = y + h * 0.1, bh = h * 0.9, r = Math.min(18, w * 0.05);
    ctx.lineWidth = Math.max(1, w * 0.006);
    const sw = w * 0.35, sh = bh * 0.18, sy = by - sh * 0.55, L = { x: bx + w * 0.04, y: sy, w: sw, h: sh }, R = { x: bx + w - sw - w * 0.04, y: sy, w: sw, h: sh };
    box(ctx, bx, by, w, bh, r); ctx.fillStyle = "#e8dfcb"; ctx.fill(); ctx.strokeStyle = "#c6baa2"; ctx.stroke();
    for (const [name, q] of [["LB", L], ["RB", R]]) { box(ctx, q.x, q.y, q.w, q.h, sh * 0.35); ctx.fillStyle = action === name ? fill : "#b0a48e"; ctx.fill(); ctx.strokeStyle = "#c6baa2"; ctx.stroke(); }
    const cy = by + bh * 0.12, ch = bh * 0.83, sr = w * 0.07, ring = sr * 1.22;
    const sticks = { L: [bx + w * 0.27, cy + ch * 0.42], R: [bx + w * 0.6, cy + ch * 0.72] };
    for (const side of ["L", "R"]) {
      const [sx, syy] = sticks[side]; let ox = 0, oy = 0;
      disc(ctx, sx, syy, ring, "#b0a48e"); disc(ctx, sx, syy, sr, "#918674");
      if (action && action[1] === "_" && action[0] === side) {
        const a = (ANGLE[action.slice(2)] * Math.PI) / 180; ox = Math.cos(a) * sr * 0.3 * press; oy = Math.sin(a) * sr * 0.3 * press;
        disc(ctx, sx + ox, syy + oy, sr * 0.74, "#786e60");
        ctx.beginPath(); ctx.moveTo(sx, syy); ctx.arc(sx, syy, ring * 1.03, a - Math.PI / 8, a + Math.PI / 8); ctx.closePath(); ctx.fillStyle = fill; ctx.globalAlpha = 0.85; ctx.fill(); ctx.globalAlpha = 1;
      } else disc(ctx, sx, syy, sr * 0.74, "#786e60");
    }
    const fx = bx + w * 0.79, fy = cy + ch * 0.42, g = w * 0.066, br = w * 0.041, face = { Y: [fx, fy - g], A: [fx, fy + g], X: [fx - g, fy], B: [fx + g, fy] };
    ctx.font = `600 ${br * 1.05}px ${TEXT}`; ctx.textAlign = "center"; ctx.textBaseline = "middle";
    for (const n in face) { disc(ctx, face[n][0], face[n][1], br, action === n ? fill : "#c8bca4"); ctx.strokeStyle = "#c6baa2"; ctx.beginPath(); ctx.arc(face[n][0], face[n][1], br, 0, TAU); ctx.stroke(); ctx.fillStyle = action === n ? "#4a3000" : "#83785f"; ctx.fillText(n, face[n][0], face[n][1] + br * 0.06); }
    return { sticks, ring, face, br, LB: L, RB: R };
  }
  const NAMES = { A: "A", B: "B", X: "X", Y: "Y", LB: "Left bumper", RB: "Right bumper", L_UP: "Left stick up", L_DOWN: "Left stick down", L_LEFT: "Left stick left", L_RIGHT: "Left stick right", R_UP: "Right stick up", R_DOWN: "Right stick down", R_LEFT: "Right stick left", R_RIGHT: "Right stick right" };
  const DEMO = ["L_UP", "X", "R_LEFT", "A", "RB", "L_RIGHT", "Y", "R_DOWN", "LB", "B"];
  const floaters = (() => { const R = rng("notes"); return Array.from({ length: 9 }, () => ({ x: R(), y: R(), v: 0.03 + R() * 0.04, p: R() * TAU, s: 0.7 + R() * 0.6 })); })();
  function notes(ctx, x, y, w, h, t, s) {
    for (const f of floaters) { const k = (((f.y - f.v * t) % 1) + 1) % 1, a = clamp(Math.min(k, 1 - k) * 8); ctx.globalAlpha = a; note(ctx, x + (0.06 + 0.88 * f.x) * w + Math.sin(t * 1.8 + f.p) * s * 0.4, y + k * h, s * f.s); }
    ctx.globalAlpha = 1;
  }
  function dance(ctx, W, H, t) {
    ctx.fillStyle = G.bg; ctx.fillRect(0, 0, W, H);
    const left = W * 0.54, x = left * 0.5, floor = H * 0.9, s = (H * 0.72) / 665, beat = 1.5;
    const ball = Math.min(H * 0.085, W * 0.05), k = Math.min(1, W / 1100);
    ctx.save(); ctx.beginPath(); ctx.rect(0, 0, left, H); ctx.clip(); lasers(ctx, x, ball * 1.25, W + H, t, k); ctx.restore();
    ctx.fillStyle = "#e1d6c0"; ctx.beginPath(); ctx.ellipse(x, floor + H * 0.01, left * 0.42, H * 0.035, 0, 0, TAU); ctx.fill();
    notes(ctx, 0, H * 0.12, left, H * 0.76, t, clamp(W * 0.024, 8, 20));
    discoBall(ctx, x, ball * 1.25, ball, t);
    dancer(ctx, t * 0.85, x, floor, s);
    // what to press next, and what comes after that
    const cw = W * 0.38, ch = cw * 0.5, cx = W * 0.575, gap = ch * 0.14, i = Math.floor(t / beat), p = (t / beat) % 1, slide = p < 0.16 ? 1 - p / 0.16 : 0, ease = slide * slide;
    const card = cw * 0.62;
    ctx.save(); ctx.beginPath(); ctx.rect(left, 0, W - left, H); ctx.clip();
    const top = (H - (card * 2 + gap)) / 2;
    for (let j = -1; j < 3; j++) {
      const a = DEMO[(((i + j) % 10) + 10) % 10], y = top + (j + ease) * (card + gap), first = j === 0;
      ctx.globalAlpha = j === -1 ? ease : 1;
      box(ctx, cx, y, cw, card, W * 0.018); ctx.fillStyle = G.panel; ctx.fill(); ctx.lineWidth = first ? Math.max(2, W * 0.005) : 1.2; ctx.strokeStyle = first ? (p > 0.7 ? G.green : G.glow) : G.edge; ctx.stroke();
      controller(ctx, cx + cw * 0.07, y + card * 0.1, cw * 0.86, card * 0.8, a, { press: first && p > 0.7 ? 1 : 0 });
    }
    ctx.restore(); ctx.globalAlpha = 1;
  }

  /* ------------------------------------------------------------- the hand
     Palm towards you. flex: five numbers from 0 (straight) to 1 (curled), thumb first. */
  const DIGITS = [
    { x: -45, y: -34, a: -52, l: [40, 34], w: 25 },
    { x: -36, y: -112, a: -8, l: [38, 27, 21], w: 22.5 },
    { x: -11, y: -118, a: -1.5, l: [43, 31, 22], w: 23 },
    { x: 14, y: -115, a: 5, l: [40, 29, 21], w: 22 },
    { x: 37, y: -104, a: 13, l: [31, 21, 19], w: 19 }
  ];
  function hand(ctx, x, y, s, flex, { fill = "#f7f5f1", line = C.ink, hot = -1, hotFill = "#ff8a6b", width = 2.6, cuff = true } = {}) {
    ctx.save(); ctx.translate(x, y); ctx.scale(s, s); ctx.lineCap = "round"; ctx.lineJoin = "round";
    const seg = (a, b, w, c) => { ctx.strokeStyle = line; ctx.lineWidth = w + width * 2; ctx.beginPath(); ctx.moveTo(a[0], a[1]); ctx.lineTo(b[0], b[1]); ctx.stroke(); ctx.strokeStyle = c; ctx.lineWidth = w; ctx.stroke(); };
    const palm = () => {
      ctx.beginPath(); ctx.moveTo(-30, 26); ctx.bezierCurveTo(-34, 6, -56, -14, -58, -40); ctx.bezierCurveTo(-58, -66, -49, -92, -47, -108);
      ctx.bezierCurveTo(-44, -122, -26, -126, -10, -127); ctx.bezierCurveTo(10, -128, 30, -124, 45, -112); ctx.bezierCurveTo(56, -100, 52, -66, 47, -42); ctx.bezierCurveTo(42, -20, 32, 4, 32, 26);
      ctx.closePath();
    };
    if (cuff) { ctx.beginPath(); ctx.moveTo(-30, 24); ctx.lineTo(-31, 62); ctx.lineTo(33, 62); ctx.lineTo(32, 24); ctx.fillStyle = fill; ctx.fill(); ctx.strokeStyle = line; ctx.lineWidth = width; ctx.beginPath(); ctx.moveTo(-30, 24); ctx.lineTo(-31, 62); ctx.moveTo(32, 24); ctx.lineTo(33, 62); ctx.stroke(); }
    // straight fingers first, then the palm, then whatever curls in front of it
    const shape = DIGITS.map((d, i) => {
      const f = clamp(flex[i]), thumb = !i, bend = thumb ? [0, 62] : [58, 92, 62], turn = thumb ? 62 * f : 0, dir = ((d.a + turn) * Math.PI) / 180;
      let ang = 0, px = d.x, py = d.y; const pts = [[px, py]];
      d.l.forEach((len, j) => { ang += (bend[j] * f * Math.PI) / 180; const k = Math.cos(ang) * len * (thumb ? 1 - 0.12 * f : 1); px += Math.sin(dir) * k; py -= Math.cos(dir) * k; pts.push([px, py]); });
      return { pts, w: d.w, c: i === hot ? hotFill : fill, f, i };
    });
    shape.forEach((q) => { if (q.i) seg(q.pts[0], q.pts[1], q.w, q.c); });
    palm(); ctx.fillStyle = fill; ctx.fill(); ctx.strokeStyle = line; ctx.lineWidth = width; ctx.stroke();
    // cover the outline where the fingers leave the palm, then draw the creases
    shape.forEach((q) => { if (!q.i) return; const [a, b] = q.pts, k = 0.42; ctx.strokeStyle = q.c; ctx.lineWidth = q.w; ctx.beginPath(); ctx.moveTo(a[0], a[1]); ctx.lineTo(mix(a[0], b[0], k), mix(a[1], b[1], k)); ctx.stroke(); });
    ctx.strokeStyle = line; ctx.globalAlpha = 0.55; ctx.lineWidth = width * 0.62;
    ctx.beginPath(); ctx.moveTo(-50, -72); ctx.bezierCurveTo(-26, -84, -10, -62, -14, -6); ctx.stroke(); ctx.beginPath(); ctx.moveTo(48, -78); ctx.bezierCurveTo(24, -92, -8, -88, -22, -98); ctx.stroke();
    ctx.globalAlpha = 1;
    shape.forEach((q) => { if (!q.i) return; for (let j = 1; j < q.pts.length - 1; j++) seg(q.pts[j], q.pts[j + 1], q.w * (1 - 0.045 * j + 0.1 * q.f), q.c); });
    const th = shape[0]; seg(th.pts[0], th.pts[1], th.w, th.c); seg(th.pts[1], th.pts[2], th.w * 0.92, th.c);
    ctx.strokeStyle = th.c; ctx.lineWidth = th.w * 0.96; ctx.beginPath(); ctx.moveTo(th.pts[0][0] + 9, th.pts[0][1] + 7); ctx.lineTo(mix(th.pts[0][0], th.pts[1][0], 0.3), mix(th.pts[0][1], th.pts[1][1], 0.3)); ctx.stroke();
    ctx.restore();
    return shape.map((q) => q.pts[q.pts.length - 1].map((v, k) => (k ? y : x) + v * s));
  }

  /* One finger moves at a time, three times, then a rest: how the recordings were made. */
  const TURN = 4.2, TURNS = [1, 0, 4, 2, 1, 3, 0, 4, 2, 3];
  function cue(t) { const n = Math.floor(t / TURN); return { finger: TURNS[((n % 10) + 10) % 10], p: t - n * TURN }; }
  function glove(i, t) { const c = cue(t); if (c.finger !== i || c.p > 2.7) return 0; const s = Math.sin((c.p / 0.9) * Math.PI); return s * s * 0.95; }
  function guess(i, t) {
    // what a decoder makes of it: late, smoother, too small, and a bit of the neighbor
    const d = t - 0.09, w = 0.5 * glove(i, d) + 0.25 * (glove(i, d - 0.12) + glove(i, d + 0.12)), near = (i ? glove(i - 1, d) : 0) + (i < 4 ? glove(i + 1, d) : 0);
    return 0.74 * w + (i === 3 || i === 2 ? 0.2 : 0.09) * near + 0.05 + 0.045 * Math.sin(t * 2.3 + i * 1.9) + 0.03 * Math.sin(t * 5.1 + i * 4);
  }
  function fingers(ctx, W, H, t) {
    ctx.fillStyle = C.aqua; ctx.fillRect(0, 0, W, H);
    const flex = [0, 1, 2, 3, 4].map((i) => glove(i, t)), c = cue(t), s = Math.min(H / 330, (W * 0.4) / 172), hx = W * 0.045 + 100 * s;
    // traces leave the fingers and run to the right
    const x0 = W * 0.47, x1 = W * 0.955, span = 6.4, rows = H * 0.76, top = H * 0.13, gap = rows / 5, amp = gap * 0.7;
    ctx.lineJoin = "round"; ctx.lineCap = "butt"; ctx.textBaseline = "alphabetic"; ctx.textAlign = "left";
    for (let i = 0; i < 5; i++) {
      const y = top + gap * (i + 0.92), at = (f, color, w) => { ctx.beginPath(); for (let x = x0; x <= x1; x += 2) { const v = f(i, t - ((x - x0) / (x1 - x0)) * span); x === x0 ? ctx.moveTo(x, y - v * amp) : ctx.lineTo(x, y - v * amp); } ctx.strokeStyle = color; ctx.lineWidth = w; ctx.stroke(); };
      ctx.strokeStyle = "rgba(1,31,91,.2)"; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(x0, y); ctx.lineTo(x1, y); ctx.stroke();
      at(glove, C.ink, Math.max(1.6, W * 0.0036)); at(guess, C.penRed, Math.max(1.4, W * 0.0028));
    }
    if (W > 460) {
      ctx.font = `500 ${clamp(W * 0.018, 10.5, 13)}px ${MONO}`; const y = H - H * 0.05;
      ctx.fillStyle = C.ink; ctx.fillText("glove", x0, y); const w = ctx.measureText("glove").width; ctx.fillStyle = C.penRed; ctx.fillText("decoder", x0 + w + 18, y);
      ctx.fillStyle = "rgba(1,31,91,.66)"; ctx.textAlign = "right"; ctx.fillText("simulated", x1, y);
    }
    hand(ctx, hx, H * 0.5 + 92 * s, s, flex, { hot: c.p < 2.7 ? c.finger : -1 });
  }

  /* ----------------------------------------------------------------- start */
  const POSTERS = { rave: [rave, 2.6], dance: [dance, 5.05], fingers: [fingers, 9.35] };
  $$("canvas[data-poster]").forEach((c) => { const p = POSTERS[c.dataset.poster]; if (p) loop(c, p[0], { still: p[1], fps: 40 }); });

  window.NTPArt = { POSTERS, TAU, clamp, mix, fit, loop, box, disc, blend, MOODS, SITES, record, tonearm, G, NAMES, dancer, note, notes, lasers, discoBall, controller, hand, glove, guess, cue, fonts: { DISPLAY, MONO, TEXT } };
})();
