/* Chapter 2 — The brain: a clickable atlas, a population-vector decoder, coupled oscillators */
(function () {
  "use strict";
  const P = window.Primer, C = P.C;
  const M = (P.models = P.models || {});
  const TAU = Math.PI * 2, wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));

  /* ------------------------------------------------------------ 2.1 atlas
     Drawn by hand in a 1000 × 760 frame, left hemisphere, front of the head to the left. */
  const curve = (pts, closed) => { // smooth line through points (Catmull–Rom)
    const p = new Path2D(), n = pts.length, q = (i) => pts[closed ? (i + n) % n : P.clamp(i, 0, n - 1)]; p.moveTo(...pts[0]);
    for (let i = 0; i < (closed ? n : n - 1); i++) { const a = q(i - 1), b = q(i), c = q(i + 1), d = q(i + 2); p.bezierCurveTo(b[0] + (c[0] - a[0]) / 6, b[1] + (c[1] - a[1]) / 6, c[0] - (d[0] - b[0]) / 6, c[1] - (d[1] - b[1]) / 6, c[0], c[1]); }
    if (closed) p.closePath(); return p;
  };
  const poly = (pts) => { const p = new Path2D(); pts.forEach(([x, y], i) => (i ? p.lineTo(x, y) : p.moveTo(x, y))); p.closePath(); return p; };
  const CEREBRUM = curve([[92, 392], [84, 330], [104, 246], [158, 172], [246, 112], [350, 76], [460, 60], [572, 64], [682, 90], [778, 140], [854, 212], [904, 298], [918, 376], [896, 436], [838, 466], [768, 486], [700, 514], [604, 548], [500, 570], [402, 574], [316, 552], [268, 508], [266, 466], [286, 438], [244, 446], [176, 446], [118, 430]], true);
  const CS = [[560, 40], [552, 100], [536, 150], [522, 202], [500, 250], [482, 300], [458, 350], [440, 402]], PRE = [[502, 40], [496, 100], [482, 150], [468, 200], [448, 252], [430, 300], [410, 346], [394, 412]], POST = [[616, 40], [606, 100], [592, 150], [576, 200], [556, 252], [538, 300], [520, 340], [508, 386]], PMF = [[432, 40], [426, 100], [414, 150], [404, 200], [390, 250], [376, 292]];
  const SYLV = [[284, 438], [340, 434], [400, 412], [460, 398], [520, 380], [580, 354], [634, 324], [664, 288]];
  const rev = (a) => a.slice().reverse(), upTo = (a, y) => a.filter((p) => p[1] <= y);
  const CEREBELLUM = curve([[664, 540], [724, 510], [790, 490], [850, 482], [888, 514], [886, 566], [846, 616], [782, 646], [716, 648], [672, 612], [654, 572]], true);
  const STEM = curve([[556, 566], [604, 552], [652, 548], [664, 590], [660, 640], [646, 690], [646, 752], [598, 754], [596, 700], [570, 654], [552, 610]], true);
  const SULCI = [[[132, 262], [196, 206], [280, 172], [352, 154], [412, 158]], [[142, 344], [206, 306], [276, 286], [338, 266], [388, 256]], [[176, 276], [236, 246], [300, 224], [366, 206]], [[118, 330], [130, 296], [152, 270]], [[128, 398], [188, 388], [252, 398]], [[332, 432], [336, 392], [326, 350]], [[306, 434], [292, 404], [264, 392]], [[246, 122], [262, 152], [252, 182]], [[348, 84], [358, 116], [346, 142]], [[586, 222], [636, 202], [692, 206], [748, 224], [802, 232]], [[648, 88], [658, 130], [644, 168]], [[716, 112], [720, 150], [704, 184]], [[776, 146], [770, 178], [786, 204]], [[668, 290], [696, 262], [730, 268], [740, 304]], [[600, 268], [626, 256], [650, 262]], [[292, 502], [372, 488], [452, 470], [540, 456], [620, 436], [690, 404], [738, 356]], [[340, 540], [424, 530], [512, 516], [602, 496], [692, 466]], [[800, 296], [842, 306], [880, 334]], [[784, 366], [832, 372], [886, 400]], [[790, 430], [836, 424], [872, 434]], [[816, 196], [836, 230], [824, 266]], [[470, 440], [500, 428], [540, 420]]];
  const FOLIA = P.range(7, (i) => [[664 + i * 7, 556 + i * 13], [730 + i * 5, 528 + i * 15], [806 + i * 1, 516 + i * 16], [884 - i * 8, 516 + i * 16]]);
  const tube = (pts, w0, w1) => { // a tapering worm, for deep structures that curl
    const L = [], R = [], n = 26, at = (t) => { const f = t * (pts.length - 1), i = Math.min(pts.length - 2, Math.floor(f)), u = f - i, q = (k) => pts[P.clamp(k, 0, pts.length - 1)], cr = (a, b, c, d) => 0.5 * (2 * b + (c - a) * u + (2 * a - 5 * b + 4 * c - d) * u * u + (3 * b - a - 3 * c + d) * u * u * u); return [0, 1].map((k) => cr(q(i - 1)[k], q(i)[k], q(i + 1)[k], q(i + 2)[k])); };
    for (let i = 0; i <= n; i++) { const t = i / n, a = at(Math.max(0, t - 0.01)), b = at(Math.min(1, t + 0.01)), m = at(t), d = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, w = P.lerp(w0, w1, t) / 2, nx = (-(b[1] - a[1]) / d) * w, ny = ((b[0] - a[0]) / d) * w; L.push([m[0] + nx, m[1] + ny]); R.unshift([m[0] - nx, m[1] - ny]); }
    return curve(L.concat(R), true);
  };
  const oval = (x, y, rx, ry, a = 0) => { const p = new Path2D(); p.ellipse(x, y, rx, ry, a, 0, TAU); return p; };
  const R = {
    prefrontal: { v: "top", c: C.lav, at: [230, 262], p: poly([[40, 30], ...PMF, [330, 306], [292, 350], [286, 438], [244, 454], [40, 480]]) },
    premotor: { v: "top", c: C.lav, at: [436, 176], p: poly([...PMF, [420, 312], ...rev(upTo(PRE, 300))]) },
    motor: { v: "top", c: C.coral, at: [505, 160], p: poly([...upTo(PRE, 300), ...rev(upTo(CS, 300))]) },
    speech: { v: "top", c: C.coral, at: [434, 352], p: poly([[430, 300], [410, 346], [394, 412], [440, 402], [458, 350], [482, 300]]) },
    touch: { v: "top", c: C.butter, at: [556, 206], p: poly([...CS, ...rev(POST)]) },
    parietal: { v: "top", c: C.aqua, at: [694, 236], p: poly([...POST, [580, 354], [634, 324], [700, 316], [752, 344], [784, 260], [806, 176], [792, 40]]) },
    broca: { v: "top", c: C.red, at: [350, 366], p: curve([[332, 304], [376, 293], [418, 314], [409, 350], [394, 410], [340, 432], [290, 434], [288, 360]], true) },
    wernicke: { v: "top", c: C.red, at: [676, 366], p: curve([[604, 350], [640, 324], [700, 314], [750, 342], [738, 396], [676, 421], [618, 408]], true) },
    auditory: { v: "top", c: C.butter, at: [528, 410], p: curve([[432, 410], [460, 399], [520, 381], [580, 356], [606, 348], [616, 406], [540, 437], [450, 451]], true) },
    temporal: { v: "top", c: C.lav, at: [500, 514], p: poly([[250, 470], [286, 438], [340, 434], [400, 412], [430, 408], [446, 452], [540, 436], [616, 408], [676, 420], [738, 398], [786, 500], [700, 620], [250, 620]]) },
    visual: { v: "top", c: C.aqua, at: [842, 340], p: poly([[806, 176], [784, 260], [752, 344], [738, 398], [786, 500], [960, 500], [960, 140]]) },
    cerebellum: { v: "both", c: C.soft, at: [772, 576], own: true, p: CEREBELLUM },
    brainstem: { v: "both", c: C.soft, at: [612, 664], own: true, p: STEM },
    thalamus: { v: "deep", c: C.butter, at: [566, 332], own: true, p: oval(566, 332, 58, 33, -0.16) },
    striatum: { v: "deep", c: C.lav, at: [430, 300], own: true, p: (() => { const p = tube([[404, 322], [424, 264], [492, 226], [572, 226], [638, 262], [664, 322], [638, 378], [584, 408]], 56, 10); p.addPath(oval(464, 338, 44, 27, -0.2)); return p; })() },
    stn: { v: "deep", c: C.red, at: [530, 392], own: true, p: oval(530, 392, 21, 11, -0.35) },
    hippocampus: { v: "deep", c: C.coral, at: [500, 494], own: true, p: tube([[430, 486], [470, 498], [530, 488], [590, 462], [632, 424]], 40, 13) },
    amygdala: { v: "deep", c: C.aqua, at: [396, 474], own: true, p: oval(396, 474, 23, 19) }
  };
  M.atlas = R;
  const TINT = { [C.lav]: "#2e3069", [C.coral]: "#6b3340", [C.butter]: "#5f5022", [C.aqua]: "#1c4a66", [C.red]: "#5e1f38", [C.soft]: "#27456a" };
  P.sim("atlas", (b) => {
    const list = P.$("ul.cards", b.fig), li = {}; P.$$("li[data-r]", list).forEach((e) => { li[e.dataset.r] = e; const h = P.make("h4", "", e.dataset.name); e.prepend(h); e.hidden = true; });
    const ids = Object.keys(R).filter((k) => li[k]), ctx = document.createElement("canvas").getContext("2d"); let sel = null, hov = null, ask = null, order = [], got = 0, asked = 0, first = true, flash = null; const seen = new Set();
    const s = b.canvas({ h: (w) => Math.round(Math.min(560, w * 0.8)), label: "Drawing of the left side of a human brain. Click a region, or use the arrow keys to move through them.", hover: (x, y) => { hov = hit(x, y); s.cv.style.cursor = hov ? "pointer" : "default"; }, leave: () => { hov = null; }, keys: (e) => { const d = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[e.key]; if (!d || ask) return false; const v = ids.filter(vis), i = v.indexOf(sel); pick(v[(i + d + v.length) % v.length]); } });
    s.cv.addEventListener("click", (e) => { const r = s.cv.getBoundingClientRect(), k = hit(e.clientX - r.left, e.clientY - r.top); if (k) pick(k); });
    b.choice("view", { label: "View", options: [["top", "Surface"], ["deep", "Deep"]], value: "top" });
    b.choice("mode", { label: "Mode", options: [["explore", "Explore"], ["quiz", "Quiz me"]], value: "explore" });
    b.panel.append(list);
    const fr = () => { const k = Math.min(s.W / 1000, (s.H - 6) / 768); return { k, x: (s.W - 1000 * k) / 2, y: (s.H - 768 * k) / 2 - 8 * k }; };
    const vis = (k) => R[k].v === "both" || R[k].v === b.v.view;
    function hit(x, y) { const f = fr(), u = (x - f.x) / f.k, v = (y - f.y) / f.k, pad = ["stn", "amygdala"]; for (const k of ids.slice().reverse()) if (vis(k)) { const q = R[k]; if (pad.includes(k) ? Math.hypot(u - q.at[0], v - q.at[1]) < 32 : ctx.isPointInPath(q.p, u, v) && (q.own || ctx.isPointInPath(CEREBRUM, u, v))) return k; } return null; }
    function show(k) { sel = k; ids.forEach((i) => { li[i].hidden = i !== k; }); }
    function next() { if (!order.length) order = P.rng(Date.now() % 1e6).shuffle(ids.filter((k) => li[k].dataset.q)); ask = order.pop(); first = true; show(null); b.say(`Find ${li[ask].dataset.q}.`); b.redraw(); }
    function pick(k) {
      if (!ask) { show(k); seen.add(k); if (seen.has("motor") && seen.has("touch")) b.done("strips"); if (k === "stn") b.done("deep"); b.redraw(); return; }
      if (k === ask) { if (first) got++; asked++; flash = k; show(k); b.say(`<em>Yes.</em> ${li[k].dataset.name}. ${first ? "" : "Got there in the end. "}You have ${got} right out of ${asked}.`); if (got >= 6) b.done("quiz"); ask = null; go.hidden = false; go.focus({ preventScroll: true }); }
      else { first = false; b.say(`That’s ${li[k].dataset.the || li[k].dataset.name.toLowerCase()}. ${vis(ask) ? "Try again" : "The one we want is in the other view"}: find ${li[ask].dataset.q}.`); }
      b.redraw();
    }
    const go = b.button("Next question", () => { go.hidden = true; flash = null; next(); }, "is-main"); go.hidden = true;
    b.onchange((id) => { if (id === "mode" || id === "reset") { ask = null; flash = null; got = asked = 0; order = []; go.hidden = true; if (b.v.mode === "quiz") next(); else { show("motor"); b.say("Click any region. Colors only mark where one region ends and the next begins."); } } else if (id === "view" && !ask && sel && !vis(sel)) show(b.v.view === "deep" ? "stn" : "motor"); });
    document.addEventListener("primer:card", (e) => { if (li[e.detail]) { if (!vis(e.detail)) b.ctl.view.set(R[e.detail].v); b.ctl.mode.set("explore"); show(e.detail); b.redraw(); } });
    show("motor"); b.say("Click any region. Colors only mark where one region ends and the next begins.");
    const rgba = (hex, a) => { const n = parseInt(hex.slice(1), 16); return `rgba(${n >> 16},${(n >> 8) & 255},${n & 255},${a})`; };
    b.draw(() => {
      const { g } = s, f = fr(), deep = b.v.view === "deep"; s.clear(); g.save(); g.translate(f.x, f.y); g.scale(f.k, f.k); g.lineJoin = g.lineCap = "round"; const lw = (w) => w / Math.max(0.55, f.k);
      const paint = (k) => { const q = R[k], on = k === sel || k === flash, h = k === hov, quiet = ask && !on; g.save(); if (!q.own) g.clip(CEREBRUM); g.globalAlpha = quiet && deep ? 0.6 : 1; if (on) { g.shadowColor = rgba(q.c, 0.7); g.shadowBlur = 26; } g.fillStyle = on ? q.c : deep && q.v === "both" ? rgba(q.c, h ? 0.3 : 0.12) : TINT[q.c]; g.fill(q.p); g.shadowBlur = 0; if (h && !on) { g.fillStyle = rgba(q.c, 0.34); g.fill(q.p); } g.strokeStyle = on ? C.deep : "rgba(0,15,48,.9)"; g.lineWidth = lw(q.own ? 1 : 3); if (!q.own) g.stroke(q.p); else { g.strokeStyle = rgba(q.c, on ? 1 : 0.6); g.lineWidth = lw(1.6); g.stroke(q.p); } g.restore(); };
      paint("brainstem"); paint("cerebellum"); g.save(); g.clip(CEREBELLUM); FOLIA.forEach((l) => { g.strokeStyle = "rgba(240,238,233,.24)"; g.lineWidth = lw(1.2); g.stroke(curve(l)); }); g.restore();
      g.fillStyle = C.deep; g.fill(CEREBRUM); g.fillStyle = "rgba(240,238,233,.05)"; g.fill(CEREBRUM);
      if (!deep) ids.filter((k) => R[k].v === "top").forEach(paint);
      if (!deep) { const lg = g.createRadialGradient(360, 170, 40, 480, 330, 560); lg.addColorStop(0, "rgba(240,238,233,.17)"); lg.addColorStop(0.55, "rgba(240,238,233,.02)"); lg.addColorStop(1, "rgba(0,8,30,.5)"); g.fillStyle = lg; g.fill(CEREBRUM); }
      g.save(); g.clip(CEREBRUM); const ln = (pts, w, a) => { g.strokeStyle = `rgba(240,238,233,${a})`; g.lineWidth = lw(w); g.stroke(curve(pts)); }; const dim = deep ? 0.35 : 1; SULCI.forEach((l) => ln(l, 1.4, 0.3 * dim)); [PRE, POST].forEach((l) => ln(l, 1.4, 0.34 * dim)); ln(CS, 2.6, 0.72 * dim); ln(SYLV, 3, 0.8 * dim); g.restore();
      g.strokeStyle = `rgba(240,238,233,${deep ? 0.4 : 0.85})`; g.lineWidth = lw(2.4); g.stroke(CEREBRUM); if (deep) ["striatum", "thalamus", "hippocampus", "amygdala", "stn"].filter((k) => li[k]).forEach(paint);
      g.restore(); const T = (t, x, y, o) => P.text(g, t, f.x + x * f.k, f.y + y * f.k, o), sz = s.W < 520 ? 9.5 : 11;
      if (s.W > 420) { T("← front", 60, 700, { size: sz, c: C.faint }); T("back →", 958, 700, { size: sz, c: C.faint, align: "right" }); }
      if (!deep && !ask) { T("central sulcus", 604, 34, { size: sz, c: C.dim }); P.seg(g, f.x + 562 * f.k, f.y + 58 * f.k, f.x + 598 * f.k, f.y + 38 * f.k, C.faint); }
      const k = ask ? null : hov || sel; if (k && vis(k)) { const q = R[k], nm = li[k].dataset.short || li[k].dataset.name; g.font = `600 ${sz + 1.5}px "IBM Plex Mono", monospace`; const w = g.measureText(nm).width + 18, far = q.v === "deep", x = P.clamp(f.x + (far ? 742 : q.at[0]) * f.k, w / 2 + 6, s.W - w / 2 - 6), y = f.y + (far ? 168 : q.at[1]) * f.k; if (far) P.seg(g, x, y, f.x + q.at[0] * f.k, f.y + q.at[1] * f.k, "rgba(240,238,233,.7)", 1.2); P.rrect(g, x - w / 2, y - 12, w, 24, 12, C.paper); P.text(g, nm, x, y + 0.5, { align: "center", size: sz + 1.5, w: 600, c: C.ink }); }
    });
  });

  /* ------------------------------------------------------------ 2.2 population vector
     N cosine-tuned neurons, Poisson spike counts. Decode the direction from one count per neuron. */
  M.Pop = class {
    constructor(n, uneven, seed = 5, b = 20, m = 15) { const r = P.rng(seed); this.n = n; this.b = b; this.m = m; this.r = r; this.pd = P.range(n, (i) => { const u = (i + 0.5) / n; return uneven ? wrap(0.5 + 2 * (u - 0.5) + (r.u() - 0.5) * 0.3) : wrap(u * TAU + (r.u() - 0.5) * (n > 6 ? TAU / n : 0)); }); this.c = this.pd.map(Math.cos); this.s = this.pd.map(Math.sin); }
    rate(th, i) { return this.b + this.m * (Math.cos(th) * this.c[i] + Math.sin(th) * this.s[i]); }
    counts(th, T) { return P.range(this.n, (i) => this.r.pois(this.rate(th, i) * T)); }
    vector(k, T) { let x = 0, y = 0; for (let i = 0; i < this.n; i++) { const w = k[i] / T - this.b; x += w * this.c[i]; y += w * this.s[i]; } return Math.atan2(y, x); }
    ml(k, T) { // maximum likelihood: coarse grid, then Newton steps
      let bx = 0, bl = -1e18; const L = (t) => { let l = 0; const c = Math.cos(t), s = Math.sin(t); for (let i = 0; i < this.n; i++) { const r = this.b + this.m * (c * this.c[i] + s * this.s[i]); l += k[i] * Math.log(r) - T * r; } return l; };
      for (let j = 0; j < 36; j++) { const t = (j / 36) * TAU, l = L(t); if (l > bl) { bl = l; bx = t; } }
      for (let q = 0; q < 5; q++) { let d1 = 0, d2 = 0; const c = Math.cos(bx), s = Math.sin(bx); for (let i = 0; i < this.n; i++) { const u = c * this.c[i] + s * this.s[i], r = this.b + this.m * u, dr = this.m * (c * this.s[i] - s * this.c[i]); d1 += k[i] * (dr / r) - T * dr; d2 += k[i] * ((-this.m * u) / r - (dr / r) ** 2) + T * this.m * u; } if (d2 < 0) bx += P.clamp(-d1 / d2, -0.2, 0.2); else break; }
      return wrap(bx);
    }
    limit(T) { let a = 0; for (let j = 0; j < 72; j++) { const t = (j / 72) * TAU; let J = 0; for (let i = 0; i < this.n; i++) { const dr = this.m * Math.sin(this.pd[i] - t); J += (T * dr * dr) / this.rate(t, i); } a += 1 / J / 72; } return Math.sqrt(a); } // Cramér–Rao bound, averaged over directions
    rms(how, T, trials = 360) { let a = 0; for (let j = 0; j < trials; j++) { const t = (j / trials) * TAU, e = wrap(this[how](this.counts(t, T), T) - t); a += (e * e) / trials; } return Math.sqrt(a); }
  };
  P.sim("popvec", (b) => {
    let pop, k, est = 0, shown = 0, len = P.range(400, () => 0), dots = [], timer = 0, th = 0.9, stat = { e: 0, lim: 0 }, pvUneven = null;
    const s = b.canvas({ h: (w) => (w < 560 ? w * 0.94 + 210 : 400), label: "Neurons drawn as lines pointing in their preferred directions, with length showing activity, and an arrow showing the decoded direction. Drag around the circle to change the true direction.", touch: "grab", drag: (x, y, ph) => { const q = geo(); if (ph === "down" && Math.hypot(x - q.x, y - q.y) > q.r + 30) return false; th = Math.atan2(q.y - y, x - q.x); dots = []; reach(); timer = 0; }, keys: (e) => { const d = { ArrowLeft: 1, ArrowUp: 1, ArrowRight: -1, ArrowDown: -1 }[e.key]; if (!d) return false; th = wrap(th + d * 0.12); dots = []; reach(); } });
    b.legend([[C.aqua, "Each neuron’s vote"], [C.butter, "True direction"], [C.lav, "Decoded direction"]]);
    b.range("n", { label: "Neurons recorded", min: 3, max: 200, value: 12, log: true, fmt: (v) => P.fmt(v, 0), snap: Math.round, color: C.aqua });
    b.range("T", { label: "Listening time", min: 40, max: 600, step: 20, value: 200, unit: "ms", color: C.butter });
    b.choice("how", { label: "Decoder", options: [["vector", "Population vector"], ["ml", "Best-fitting hill"]], value: "vector" });
    b.toggle("uneven", { label: "Preferred directions bunched up", value: false, color: C.coral });
    const oE = b.out("This reach"), oR = b.out("Typical error"), oL = b.out("Best possible");
    const geo = () => (s.W < 560 ? { r: s.W * 0.36, x: s.W / 2, y: s.W * 0.45 } : { r: 148, x: 196, y: 200 });
    const reach = () => { k = pop.counts(th, b.v.T / 1000); est = pop[b.v.how](k, b.v.T / 1000); dots.push(est); if (dots.length > 60) dots.shift(); };
    const rebuild = () => { pop = new M.Pop(b.v.n, b.v.uneven); const T = b.v.T / 1000; stat = { e: pop.rms(b.v.how, T), lim: pop.limit(T) }; dots = []; reach(); timer = 0; if (b.v.uneven && b.v.how === "vector") pvUneven = { e: stat.e, n: b.v.n, T: b.v.T }; };
    b.onchange(rebuild); b.reset(() => { th = 0.9; }); rebuild(); shown = est;
    b.loop((dt) => { timer += dt; if (timer > 0.85) { timer = 0; reach(); } });
    b.draw(() => {
      const { g, W, H } = s, q = geo(), T = b.v.T / 1000, ease = b.playing ? 0.16 : 1; s.clear(); shown += wrap(est - shown) * ease;
      for (let i = 1; i <= 3; i++) { g.beginPath(); g.arc(q.x, q.y, (q.r * i) / 3, 0, TAU); g.strokeStyle = i === 3 ? "rgba(240,238,233,.26)" : C.grid; g.lineWidth = 1; g.stroke(); }
      for (let i = 0; i < pop.n; i++) { const v = P.clamp((k[i] / T - pop.b) / 34, -1, 1); len[i] += (v - len[i]) * ease; const L = len[i] * q.r * 0.86; g.globalAlpha = pop.n > 60 ? 0.5 : 0.85; P.seg(g, q.x, q.y, q.x + pop.c[i] * L, q.y - pop.s[i] * L, len[i] >= 0 ? C.aqua : "rgba(133,206,209,.45)", pop.n > 60 ? 1.2 : 2.2); g.globalAlpha = 1; P.dot(g, q.x + pop.c[i] * q.r, q.y - pop.s[i] * q.r, pop.n > 60 ? 1.6 : 2.6, C.aqua); }
      dots.forEach((d, i) => P.dot(g, q.x + Math.cos(d) * (q.r + 13), q.y - Math.sin(d) * (q.r + 13), 3, `rgba(185,166,255,${0.2 + 0.6 * (i / dots.length)})`));
      const tx = q.x + Math.cos(th) * (q.r + 13), ty = q.y - Math.sin(th) * (q.r + 13); P.seg(g, q.x, q.y, tx, ty, "rgba(243,211,107,.55)", 1.5, [3, 5]); P.arrow(g, q.x, q.y, q.x + Math.cos(shown) * q.r * 0.93, q.y - Math.sin(shown) * q.r * 0.93, C.lav, 4, 15); P.dot(g, tx, ty, 9, C.deep, C.butter); P.dot(g, tx, ty, 4.5, C.butter); P.text(g, "drag", tx + (Math.cos(th) >= 0 ? 15 : -15), ty, { align: Math.cos(th) >= 0 ? "left" : "right", size: 10.5, c: C.butter });
      // spike counts against preferred direction, with the fitted hill
      const nar = W < 560, box = nar ? [40, H - 176, W - 56, 128] : [q.x + q.r + 112, 62, W - (q.x + q.r + 112) - 24, 268], mx = Math.max(6, (pop.b + pop.m) * T * 1.7), step = mx > 30 ? 10 : mx > 12 ? 5 : 2, deg = (a) => ((a * 180) / Math.PI + 360) % 360;
      const a = P.axes(g, { box, x: [0, 360], y: [0, mx], xt: [0, 90, 180, 270, 360], fx: (v) => v + "°", yt: P.range(Math.floor(mx / step) + 1, (i) => i * step), xl: "preferred direction", yl: `spikes in ${b.v.T} ms` });
      a.fn((x) => T * (pop.b + pop.m * Math.cos((x * Math.PI) / 180 - th)), { c: C.butter, w: 1.4, dash: [3, 4], a: 0.8 }); a.fn((x) => T * (pop.b + pop.m * Math.cos((x * Math.PI) / 180 - shown)), { c: C.lav, w: 2.4 });
      g.save(); g.beginPath(); g.rect(box[0] - 3, box[1] - 4, box[2] + 6, box[3] + 8); g.clip(); for (let i = 0; i < pop.n; i++) P.dot(g, a.X(deg(pop.pd[i])), a.Y(k[i]), pop.n > 60 ? 2.2 : 3.6, "rgba(133,206,209,.85)"); g.restore();
      const D = 180 / Math.PI, e = Math.abs(wrap(est - th)) * D, r = stat.e * D; oE.set("off by " + P.fmt(e, 0) + "°", e < 10 ? "good" : e > 40 ? "bad" : ""); oR.set("±" + P.fmt(r, r < 10 ? 1 : 0) + "°", r < 10 ? "good" : r > 40 ? "bad" : ""); oL.set("±" + P.fmt(stat.lim * D, stat.lim * D < 10 ? 1 : 0) + "°");
      if (b.v.how === "vector" && !b.v.uneven && r < 10 && b.v.T <= 300) b.done("ten"); if (b.v.uneven && b.v.how === "vector" && b.v.n >= 20 && r > 13) b.done("lean"); if (b.v.uneven && b.v.how === "ml" && pvUneven && pvUneven.n === b.v.n && pvUneven.T === b.v.T && stat.e < pvUneven.e * 0.6) b.done("fix");
    });
  });

  /* ------------------------------------------------------------ 2.3 coupled oscillators (Kuramoto)
     Natural frequencies: Lorentzian, half-width gamma. Theory: r = sqrt(1 − Kc/K) with Kc = 2·gamma. */
  M.Kura = class {
    constructor(n = 160, seed = 11) { const r = P.rng(seed); this.r = r; this.n = n; this.z = r.shuffle(P.range(n, (i) => Math.tan(Math.PI * ((i + 0.5) / n - 0.5)))); this.scatter(); }
    scatter() { this.th = P.range(this.n, () => this.r.u() * TAU); this.order(); }
    order() { let x = 0, y = 0; for (const t of this.th) { x += Math.cos(t); y += Math.sin(t); } this.x = x / this.n; this.y = y / this.n; this.R = Math.hypot(this.x, this.y); this.psi = Math.atan2(this.y, this.x); return this.R; }
    step(dt, K, gam, f0 = 10) { this.order(); const { x, y } = this; for (let i = 0; i < this.n; i++) { const t = this.th[i]; this.th[i] = t + TAU * dt * (f0 + gam * this.z[i] + K * (y * Math.cos(t) - x * Math.sin(t))); } }
  };
  M.kuraTheory = (K, gam) => (K > 2 * gam ? Math.sqrt(1 - (2 * gam) / K) : 0);
  P.sim("sync", (b) => {
    const SLOW = 10, h = 0.0005, N = 160, WIN = 1.6, L = Math.round(WIN / 0.002); let k = new M.Kura(N), sig = new Float32Array(L), rs = new Float32Array(L), head = 0, acc = 0, sub = 0, rA = 0, visited = [], low = false, settle = 0, scat = null;
    const s = b.canvas({ h: (w) => (w < 560 ? 560 : 420), label: "A ring of oscillators, their summed signal, and a plot of synchrony against coupling" });
    b.legend([[C.aqua, "One oscillator each"], [C.butter, "Their sum: what an electrode hears"], [C.coral, "Synchrony"]]);
    b.range("K", { label: "Coupling", min: 0, max: 6, step: 0.1, value: 0.6, unit: "Hz", color: C.coral, hint: "How hard each cell is pulled toward the crowd" });
    b.range("g", { label: "Spread of natural rhythms", min: 0.2, max: 2, step: 0.1, value: 1, unit: "Hz", color: C.aqua, hint: "They all center on 10 Hz" });
    b.button("Scatter the crowd", () => { k.scatter(); if (b.v.K >= 2.5 * b.v.g) scat = 0; settle = 0; });
    const oR = b.out("Synchrony"), oK = b.out("Tipping point"), oA = b.out("Louder than chaos by");
    const run = (T) => { acc += T; while (acc > h) { acc -= h; k.step(h, b.v.K, b.v.g); if (++sub % 4 === 0) { sig[head] = k.x; rs[head] = k.R; head = (head + 1) % L; rA += (k.R - rA) * 0.008; } settle += h; if (scat !== null) scat += h; } };
    b.onchange(() => { settle = 0; }); b.reset(() => { k = new M.Kura(N); visited = []; low = false; scat = null; run(2); }); run(2.2); rA = k.R;
    b.loop((dt) => run(dt / SLOW));
    b.draw(() => {
      const { g, W, H } = s, nar = W < 560, K = b.v.K, gam = b.v.g, q = nar ? { x: W / 2, y: 116, r: 92 } : { x: 134, y: 142, r: 104 }; s.clear();
      g.beginPath(); g.arc(q.x, q.y, q.r, 0, TAU); g.strokeStyle = "rgba(240,238,233,.2)"; g.lineWidth = 1; g.stroke(); for (let i = 0; i < N; i++) P.dot(g, q.x + Math.cos(k.th[i]) * (q.r + ((i % 5) - 2) * 4), q.y - Math.sin(k.th[i]) * (q.r + ((i % 5) - 2) * 4), 3, "rgba(133,206,209,.75)");
      P.dot(g, q.x, q.y, 3, C.dim); if (k.R <= 0.14) P.seg(g, q.x, q.y, q.x + k.x * q.r * 0.9, q.y - k.y * q.r * 0.9, C.coral, 3.5); else P.arrow(g, q.x, q.y, q.x + k.x * q.r * 0.9, q.y - k.y * q.r * 0.9, C.coral, 3.5, 12);
      const bx = nar ? [44, 262, W - 60, 92] : [300, 52, W - 324, 176], a = P.axes(g, { box: bx, x: [0, WIN], y: [-1.05, 1.05], xt: P.range(5, (i) => i * 0.4), fx: (v) => P.fmt(v, 1), yt: [[-1, "−1"], [0, "0"], [1, "1"]], xl: "seconds of brain time (shown 10× slower)", yl: "summed signal" }), xs = [], y1 = [], y2 = []; for (let i = 0; i < L; i++) { const j = (head + i) % L; xs.push((i / L) * WIN); y1.push(sig[j]); y2.push(rs[j]); }
      a.path(xs, y2, { c: "rgba(255,138,107,.75)", w: 1.2 }); a.path(xs, y1, { c: C.butter, w: 1.8 });
      const b2 = nar ? [44, H - 134, W - 60, 92] : [52, H - 118, W - 76, 74], z = P.axes(g, { box: b2, x: [0, 6], y: [0, 1], xt: [0, 1, 2, 3, 4, 5, 6], yt: [0, 0.5, 1], xl: "coupling, Hz", yl: "synchrony, theory (line) and this crowd (dots)" }); z.fn((v) => M.kuraTheory(v, gam), { c: "rgba(240,238,233,.55)", w: 1.6, n: 300 }); P.seg(g, z.X(2 * gam), b2[1], z.X(2 * gam), b2[1] + b2[3], "rgba(240,238,233,.3)", 1, [3, 4]);
      if (settle > 1.1) { const c = visited.find((v) => Math.abs(v[0] - K) < 0.01 && v[2] === gam); if (c) c[1] = rA; else visited.push([K, rA, gam]); } visited.filter((v) => v[2] === gam).forEach((v) => P.dot(g, z.X(v[0]), z.Y(v[1]), 3.5, "rgba(255,138,107,.55)")); P.dot(g, z.X(K), z.Y(rA), 6, C.coral, C.deep);
      const loud = rA * Math.sqrt(N); oR.set(P.fmt(rA * 100, 0) + "%", rA > 0.8 ? "good" : ""); oK.set(P.fmt(2 * gam, 1) + " Hz"); oA.set(loud < 1.6 ? "about 1×" : P.fmt(loud, 0) + "×", loud > 6 ? "good" : "");
      if (rA > 0.8) b.done("lock"); if (Math.abs(gam - 1) < 0.01) { if (K <= 1.6 && settle > 0.5) low = true; if (low && K >= 2.1 && K <= 3 && rA > 0.3 && settle > 0.5) b.done("tip"); } if (scat !== null && scat > 0.12 && k.R > 0.55) { b.done("scatter"); scat = null; }
    });
  });
})();
