/* Chapter D6 — Neurons that glow: photons shared by many cells, turning glow back into spikes, and light that leaks in from the neighbors */
(function () {
  "use strict";
  const P = window.Primer, C = P.C;
  const M = (P.models = P.models || {});

  /* ------------------------------------------------------------ indicators and photons
     a: how much brighter one spike makes the cell. half: seconds until half of that is gone. rise: time constant of the rise.
     bend: two spikes at once glow 2^bend times as much as one. All measured with assets/labs/light.py in public recordings of
     cells that were filmed and recorded with an electrode at the same time; rise from the same averages. */
  M.DYES = { s6: { name: "GCaMP6s", a: 0.24, half: 0.36, rise: 0.06, bend: 1.43 }, f8: { name: "jGCaMP8f", a: 0.36, half: 0.04, rise: 0.003, bend: 1 }, s8: { name: "jGCaMP8s", a: 0.79, half: 0.15, rise: 0.005, bend: 1 } };
  // one spike over time: it rises quickly, peaks at 1, and half of it is gone about d.half seconds after the peak
  M.tail = (d) => (d.half - d.rise) / Math.LN2;
  M.pulse = (t, q) => { const pk = (t / q) ** (-q / (t - q)) * (1 - q / t); return { at: (u) => (u < 0 ? 0 : (Math.exp(-u / t) - Math.exp(-u / q)) / pk), area: (t / 2 + q / 2 - (2 * t * q) / (t + q)) / pk ** 2 }; };
  M.shape = (d) => M.pulse(M.tail(d), d.rise);
  // photons per second from one cell. n cells take turns under one beam of mw milliwatts, z mm below the surface.
  // Two photons have to arrive at once, so twice the power gives four times the light. Set so that 150 cells at 0.2 mm and 60 mW
  // have the noise of a large public dataset, 0.94% per root hertz. Light on its way down is scattered with a length of 0.2 mm
  M.light = (n, mw, z) => 11300 * (mw / 60) ** 2 * (150 / n) * Math.exp((-2 * (z - 0.2)) / 0.2);
  // heating in °C: 1.8 per 100 mW, measured on one square millimeter. About 30,000 cells fit into a picture of that size. More cells need
  // a wider picture, and that spreads the heat: 450 mW over a field of 4 mm warm the brain by about 1 °C
  M.warm = (mw, n) => 0.018 * mw * Math.max(1, n / 31000) ** -0.6;
  // one spike against photon noise with the best possible filter: how many standard deviations does it stand out? For a glow that
  // jumps up and fades to a third in the time tau, the area under its square is tau / 2, and this is the formula in the text
  M.stands = (d, F) => d.a * Math.sqrt(F * M.shape(d).area);
  M.cdf = (x) => { const t = 1 / (1 + 0.3275911 * Math.abs(x) * Math.SQRT1_2), e = 1 - t * (0.254829592 + t * (-0.284496736 + t * (1.421413741 + t * (-1.453152027 + t * 1.061405429)))) * Math.exp((-x * x) / 2); return x < 0 ? (1 - e) / 2 : (1 + e) / 2; };
  // share of lone spikes above a threshold that noise alone passes in 1 of 100 windows. Spikes differ in height by 20%
  M.found = (dp, cv = 0.2) => { let s = 0, w = 0; for (let q = -3; q <= 3.001; q += 0.25) { const p = Math.exp((-q * q) / 2); s += p * M.cdf(dp * Math.max(0, 1 + cv * q) - 2.3263); w += p; } return s / w; };

  /* ------------------------------------------------------------ from spikes to glow, and back */
  // glow of spikes at the given times, one spike = 1, sampled fr times a second for T seconds. Bending also makes the tail fade faster,
  // so what is bent has to fade more slowly for the glow to end up with the right half-time
  M.glow = (at, d, fr, T) => {
    const n = Math.round(T * fr), y = new Float64Array(n), t = M.tail(d) * d.bend, one = M.pulse(t, d.rise);
    for (const s of at) for (let i = Math.max(0, Math.floor(s * fr)); i < n; i++) { const u = (i + 0.5) / fr - s; if (u > 12 * t) break; y[i] += one.at(u); }
    return d.bend === 1 ? y : y.map((v) => v ** d.bend);
  };
  // the smallest squared error among all traces that jump up and otherwise fade by the factor g per frame: nonnegative spikes s with
  // c[t] = g c[t−1] + s[t]. lam makes every bit of spike cost something. Exact, in one pass (Friedrich and others 2017)
  M.unglow = (y, g, lam = 0) => {
    const n = y.length, V = [], W = [], T = [], L = [], c = new Float64Array(n), s = new Float64Array(n);
    for (let t = 0; t < n; t++) {
      V.push(y[t] - lam * (t < n - 1 ? 1 - g : 1)); W.push(1); T.push(t); L.push(1);
      while (V.length > 1 && V[V.length - 1] < V[V.length - 2] * g ** L[L.length - 2]) {
        const v = V.pop(), w = W.pop(), l = L.pop(), k = V.length - 1; T.pop(); const f = g ** L[k]; V[k] = (W[k] * V[k] + f * w * v) / (W[k] + f * f * w); W[k] += f * f * w; L[k] += l;
      }
      if (V.length === 1 && V[0] < 0) V[0] = 0;
    }
    V.forEach((v, k) => { let q = Math.max(0, v); for (let i = 0; i < L[k]; i++) { c[T[k] + i] = q; q *= g; } });
    for (let t = 0; t < n; t++) { const v = t ? c[t] - g * c[t - 1] : c[0]; s[t] = v > 1e-9 ? v : 0; }
    return { c, s };
  };
  // which true spikes were reported, and how much was reported where there was none? A report counts if it comes at most 60 ms (or two frames) late
  M.judge = (s, at, fr) => {
    const late = Math.max(0.06, 2 / fr), near = new Float64Array(at.length); let total = 0, made = 0; const good = new Uint8Array(s.length);
    for (let i = 0; i < s.length; i++) { if (!s[i]) continue; total += s[i]; const t = (i + 0.5) / fr; let best = -1; at.forEach((a, k) => { const u = t - a; if (u >= 0 ? u < late + 0.5 / fr : u > -1 / fr && best < 0) best = k; }); if (best < 0) made += s[i]; else { near[best] += s[i]; good[i] = 1; } }
    return { total, made, good, near, missed: near.filter((v) => v < 0.35).length };
  };

  /* ------------------------------------------------------------ two cells in a glowing fog. The fog is the light of thousands of thin
     fibers. Here it's twelve patches, each brighter and darker in its own time */
  M.FR = 10; M.SEC = 90;
  M.PATCH = P.range(12, (k) => [((k % 4) + 0.5 + (Math.floor(k / 4) % 2 ? 0.22 : -0.22)) / 4, (Math.floor(k / 4) + 0.5) / 3]);
  M.near = ([x, y]) => { const w = M.PATCH.map(([a, c]) => Math.exp(-((x - a) ** 2 + (y - c) ** 2) / (2 * 0.17 ** 2))), s = Math.sqrt(w.reduce((q, v) => q + v * v, 0)); return w.map((v) => v / s); };
  M.world = (seed) => {
    const r = P.rng(seed), n = M.FR * M.SEC, k = Math.exp(-1 / (M.FR * 1.3)), fog = M.PATCH.map(() => { let v = r.n(); return Float64Array.from({ length: n }, () => (v = v * k + Math.sqrt(1 - k * k) * r.n())); });
    const train = (rate) => { const o = []; let t = 0; for (;;) { t += -Math.log(1 - r.u()) / rate; if (t > M.SEC) return o; o.push(t); } };
    const own = [train(0.35), train(0.35)], both = train(0.3), rest = [train(0.15), train(0.15)], noise = P.range(4, () => Float64Array.from({ length: n }, () => r.n()));
    return { fog, own, noise, pair: rest.map((q) => q.concat(both).sort((a, c) => a - c)) };
  };
  // what the microscope reports: the cell's own glow, plus the share `leak` of the fog around it, minus `cut` times the fog in a ring next to it
  M.look = (W, at, { leak, cut, pair }) => {
    const d = M.DYES.s8, own = (pair ? W.pair : W.own).map((q) => M.glow(q, d, M.FR, M.SEC)), w = at.map(M.near), n = own[0].length;
    const fog = w.map((q) => Float64Array.from({ length: n }, (_, t) => q.reduce((s, v, k) => s + v * W.fog[k][t], 0) * 0.62));
    const seen = own.map((c, j) => c.map((v, t) => v + leak * fog[j][t] - cut * (fog[j][t] + 0.12 * W.noise[2 + j][t]) + 0.08 * W.noise[j][t]));
    return { own, fog, seen, r: M.corr(seen[0], seen[1]), truth: M.corr(own[0], own[1]), alike: M.corr(fog[0], fog[1]) };
  };
  M.corr = (a, c) => { const n = a.length, p = P.mean(a), q = P.mean(c); let s = 0, u = 0, v = 0; for (let i = 0; i < n; i++) { s += (a[i] - p) * (c[i] - q); u += (a[i] - p) ** 2; v += (c[i] - q) ** 2; } return s / Math.sqrt(u * v); };

  const rgba = (h, a) => `rgba(${parseInt(h.slice(1, 3), 16)},${parseInt(h.slice(3, 5), 16)},${parseInt(h.slice(5, 7), 16)},${a})`, pct = (v) => `${Math.round(100 * v)}%`, INK = "rgba(1,10,38,.9)";
  const big = (n) => (n >= 1e6 ? "1 million" : n >= 1000 ? `${n / 1000},000` : String(n)), near = (list) => (v) => list.reduce((p, q) => (Math.abs(Math.log(q / v)) < Math.abs(Math.log(p / v)) ? q : p));
  // dark blue to aqua to warm white: how bright a pixel is
  const SHADE = [[0, 3, 14, 46], [0.22, 8, 44, 78], [0.5, 40, 122, 140], [0.78, 133, 206, 209], [1, 246, 232, 170], [1.5, 255, 250, 232]];
  const shade = (v) => { let k = 1; while (k < SHADE.length - 1 && v > SHADE[k][0]) k++; const a = SHADE[k - 1], c = SHADE[k], t = P.clamp((v - a[0]) / (c[0] - a[0]), 0, 1); return [1, 2, 3].map((i) => a[i] + (c[i] - a[i]) * t); };

  /* ------------------------------------------------------------ D6.1 one laser, many cells */
  P.sim("movie", (b) => {
    const NS = [1, 3, 10, 30, 100, 300, 1000, 3000, 10000, 30000, 100000, 300000, 1000000], PX = 132, FPS = 30, WIN = 6, STEP = 0.1; let r, map, glow, avg, t, next, spikes, trace, acc, own, tick, been = {};
    const dye = () => M.DYES[b.v.dye], light = () => M.light(b.v.n, b.v.mw, b.v.z), share = () => M.found(M.stands(dye(), light()));
    // which cell each pixel belongs to, and how bright that part of the cell is: a ring around a darker nucleus
    const layout = () => {
      const n = b.v.n, side = n < 2 ? 1 : Math.ceil(Math.sqrt(n * 1.12)), pitch = PX / side, q = P.rng(77), id = new Int32Array(PX * PX).fill(-1), w = new Float32Array(PX * PX); own = { x: PX / 2, y: PX / 2, rad: Math.max(0.5, pitch * 0.37), d: 1e9, id: 0, area: 1 };
      if (pitch < 1.4) { for (let i = 0; i < id.length; i++) { id[i] = i; w[i] = 0.55 + 0.3 * q.u(); } own.id = Math.floor(PX / 2) * PX + Math.floor(PX / 2); own.area = (PX * PX) / n; map = { id, w, n: id.length, per: n / id.length }; return; }
      let k = 0;
      for (let j = 0; j < side; j++) for (let i = 0; i < side && k < n; i++) {
        if (n > 8 && q.u() < 0.1) continue; const loose = n < 3 ? 0 : n > 100 ? 0.46 : 0.27, cx = (i + 0.5 + (n < 3 ? 0 : (j % 2 ? 0.2 : -0.2)) + loose * (2 * q.u() - 1)) * pitch, cy = (j + 0.5 + loose * (2 * q.u() - 1)) * pitch, R = pitch * (0.33 + 0.1 * q.u()), dim = 0.75 + 0.35 * q.u(), d = Math.hypot(cx - PX / 2, cy - PX / 2);
        if (d < own.d) Object.assign(own, { x: cx, y: cy, rad: R, d, id: k, area: Math.PI * R * R });
        for (let y = Math.max(0, Math.floor(cy - R)); y <= Math.min(PX - 1, cy + R); y++) for (let x = Math.max(0, Math.floor(cx - R)); x <= Math.min(PX - 1, cx + R); x++) { const u = Math.hypot(x + 0.5 - cx, y + 0.5 - cy) / R; if (u > 1 && R > 1) continue; const v = dim * (R < 2.5 ? 0.85 : u < 0.55 ? 0.5 + 0.12 * u : P.clamp((1.02 - u) / 0.12, 0, 1)); if (v > w[y * PX + x]) { w[y * PX + x] = v; id[y * PX + x] = k; } }
        k++;
      }
      map = { id, w, n: Math.max(1, k), per: 1 };
    };
    const zero = () => { r = P.rng(12); t = 0; next = 0.7; spikes = []; trace = []; acc = 0; tick = 0; layout(); glow = new Float64Array(map.n); avg = null; };
    // one frame of the marked cell's brightness, counted photon by photon
    const frame = () => { const d = dye(), F = light() / FPS, one = M.shape(d); let g = 0; for (const s of spikes) g += one.at(t - s.t) * d.a; trace.push([t, r.pois(F * (1 + g)) / F - 1, g]); while (trace.length && trace[0][0] < t - WIN - 2) trace.shift(); };
    const check = () => { const d = dye(), one = M.shape(d), F = light() / FPS, end = Math.min(1.3, 2.4 * M.tail(d) + 2 * d.rise); for (const s of spikes) if (s.ok === undefined && t > s.t + end) { let q = 0, w = 0; for (const [u, y] of trace) if (u > s.t && u < s.t + end) { const k = one.at(u - s.t); q += k * y; w += k * k; } s.ok = q > 2.3263 * Math.sqrt(w / F); } spikes = spikes.filter((s) => s.t > t - WIN - 2); };
    // the picture: a running average over about half a second, so that nothing flickers
    const film = (dt, k) => {
      const d = dye(), f = Math.exp(-dt / M.tail(d)), ph = (light() / own.area) * dt, N = map.id.length; for (let i = 0; i < glow.length; i++) glow[i] *= f; for (let i = r.pois(glow.length * 0.35 * dt * Math.min(map.per, 40)); i > 0; i--) glow[Math.floor(r.u() * glow.length)] += d.a / Math.min(map.per, 40);
      const one = M.shape(d); let g = 0; for (const s of spikes) g += one.at(t - s.t) * d.a; glow[own.id] = g; if (!avg) { avg = new Float32Array(N); k = 1; }
      for (let i = 0; i < N; i++) { const v = map.id[i] < 0 ? 0.07 : 0.07 + map.w[i] * (0.42 + 0.75 * Math.min(1.6, (glow[map.id[i]] / d.a) * 0.9)); avg[i] += k * (r.pois(ph * v * 2.2) / (ph * 2.2) - avg[i]); }
    };
    const run = (dt) => { acc += dt; while (acc > 1 / FPS) { acc -= 1 / FPS; t += 1 / FPS; if (t > next) { spikes.push({ t: next }); next += 1.35 + -0.7 * Math.log(1 - r.u()); } frame(); } check(); };
    const c = b.canvas({ h: (w) => (w < 620 ? 596 : 372), label: "Left: the picture the microscope makes, with one cell marked. Right: the brightness of that cell over the last six seconds, its true spikes below, and which of them can be found" });
    b.legend([[C.aqua, "Measured brightness"], [C.butter, "What the glow really did"], [C.coral, "A missed spike"]]);
    b.range("n", { label: "Cells that share the laser", min: 1, max: 1000000, step: 1, value: 1, log: true, snap: near(NS), fmt: big, color: C.aqua }); b.range("mw", { label: "Laser power", min: 10, max: 450, step: 5, value: 20, unit: "mW", log: true, color: C.coral }); b.range("z", { label: "Depth in the brain", min: 0.1, max: 0.8, step: 0.1, value: 0.2, fmt: (v) => `${v.toFixed(1)} mm`, color: C.lav }); b.choice("dye", { label: "Indicator", options: [["s6", "GCaMP6s, 2013"], ["f8", "jGCaMP8f, 2023"], ["s8", "jGCaMP8s, 2023"]], value: "s6" });
    const o1 = b.out("Light from the cell"), o2 = b.out("Lone spikes found"), o3 = b.out("The brain warms by");
    const look = () => { const q = share(), v = b.v; if (v.n === 1) been.one = 1; if (been.one && v.n >= 1000 && q < 0.6) b.done("share"); if (v.n >= 10000 && q >= 0.9) b.done("power"); if (v.z >= 0.6 && v.n >= 100 && v.mw <= 250 && q >= 0.9) b.done("deep"); if (v.n >= 3000 && M.warm(v.mw, v.n) < 1 && q >= 0.9) b.done("cool"); };
    const warmup = () => { for (let i = 0; i < 230; i++) run(1 / FPS); for (let i = 0; i < 14; i++) film(STEP, 0.25); };
    b.onchange((id) => { if (id === "n") { layout(); glow = new Float64Array(map.n); avg = null; } if (id === "dye") glow.fill(0); trace = []; spikes = []; next = t + 0.5; warmup(); look(); }); b.reset(() => { been = {}; zero(); warmup(); been.one = 1; }); zero(); warmup(); been.one = 1;
    b.loop((dt) => { run(dt); tick += dt; if (tick >= STEP) { film(tick, 0.2); tick = 0; } });
    b.draw(() => {
      const { g, W } = c, sm = W < 620, S = sm ? Math.min(300, W - 32) : 304, fx = sm ? (W - S) / 2 : 16, fy = 30, d = dye(), F = light(), q = share(), hot = M.warm(b.v.mw, b.v.n); c.clear();
      const im = b._im || (b._im = document.createElement("canvas")); im.width = im.height = PX; const h = im.getContext("2d"), px = h.createImageData(PX, PX); for (let i = 0; i < avg.length; i++) { const [x, y, z] = shade(avg[i]); px.data[4 * i] = x; px.data[4 * i + 1] = y; px.data[4 * i + 2] = z; px.data[4 * i + 3] = 255; } h.putImageData(px, 0, 0);
      P.text(g, b.v.n > 30000 ? `${big(b.v.n)} cells, each smaller than a pixel` : b.v.n === 1 ? "one cell fills the picture" : `${big(b.v.n)} cells`, fx, 17, { size: 10, c: C.dim }); g.save(); g.beginPath(); g.rect(fx, fy, S, S); g.clip(); g.imageSmoothingEnabled = true; g.imageSmoothingQuality = "high"; g.drawImage(im, fx, fy, S, S); g.restore();
      const k = S / PX, mx = fx + own.x * k, my = fy + own.y * k, R = Math.max(8, own.rad * k * 1.12); if (b.v.n > 1) { P.dot(g, mx, my, R, null, C.butter); P.text(g, "this one", mx, my + R + 9 > fy + S - 4 ? my - R - 9 : my + R + 9, { size: 10, align: "center", c: C.butter, halo: INK }); }
      const top = d.a * 3, x0 = sm ? 44 : fx + S + 62, A = P.axes(g, { box: [x0, sm ? fy + S + 40 : 44, W - x0 - 16, sm ? 130 : 196], x: [t - WIN, t], y: [-d.a * 1.6, top], xt: [], yt: [[0, "0"], [d.a, `+${Math.round(100 * d.a)}%`], [2 * d.a, `+${2 * Math.round(100 * d.a)}%`]], yl: "brighter than at rest", ylx: sm ? 0 : -44 });
      const live = trace.filter((p) => p[0] >= t - WIN); A.path(live.map((p) => p[0]), live.map((p) => p[1]), { c: C.aqua, w: 1.1, a: 0.85 }); A.path(live.map((p) => p[0]), live.map((p) => p[2]), { c: C.butter, w: 1.6 });
      const y0 = A.by + A.bh + 12; P.text(g, `true spikes in the last ${WIN} seconds`, x0, y0 + 42, { size: 10, c: C.faint }); P.text(g, "now", x0 + A.bw, y0 + 42, { size: 10, align: "right", c: C.faint }); spikes.forEach((s) => { const x = A.X(s.t); if (x < x0) return; P.seg(g, x, y0, x, y0 + 14, s.ok === false ? C.coral : C.paper, 2.2); if (s.ok !== undefined) P.text(g, s.ok ? "found" : "missed", P.clamp(x, x0 + 18, x0 + A.bw - 18), y0 + 23, { size: 9.5, align: "center", c: s.ok ? C.aqua : C.coral }); });
      o1.set(`${F >= 10000 ? P.fmt(F / 1000, 0) + ",000" : F >= 1000 ? P.fmt(F / 1000, 1).replace(".", ",") + "00" : F >= 1 ? P.fmt(F, 0) : "under 1"} <small>photons/s</small>`); o2.set(pct(q), q >= 0.9 ? "good" : q < 0.5 ? "bad" : "warn"); o3.set(`${P.fmt(hot, 1)} °C`, hot > 4.5 ? "bad" : hot > 2 ? "warn" : "good");
      b.say(hot > 4.5 ? "Too much. In mice, more than 250 mW on one square millimeter left lasting damage." : b.v.n === 1 ? "One cell gets all the light, and every spike stands out." : b.v.n >= 1e6 && q < 0.9 ? "A million cells, and this is what each of them looks like. At this size, only bursts stand out." : b.v.z >= 0.6 && q < 0.9 ? "Most of the light is scattered on its way down. What arrives has to be squared, because it takes two photons at once." : q < 0.6 ? `The laser is a single point, and ${big(b.v.n)} cells take turns under it. Each gets a small share of the photons.` : q >= 0.9 && b.v.n >= 1000 ? (b.v.dye === "s8" ? "A brighter answer to each spike does the work of a lot of laser." : "Twice the power gives four times the light. The heat only doubles.") : b.v.dye === "f8" ? "Fast, so two spikes stay apart. But a short glow leaves less time to collect photons." : "Still enough photons for most spikes.");
    });
  });

  /* ------------------------------------------------------------ D6.2 from glow back to spikes */
  P.sim("unglow", (b) => {
    const T = 6, SET = { mix: [0.5, 1.35, 1.75, 2.55, 2.62, 2.7, 2.78, 3.75, 4.5, 4.95], pair: [1.5, 1.55, 3.6, 3.65], burst: [0.6, 1.8, 1.83, 1.86, 1.89, 1.92, 3.4, 4.4, 4.43, 4.46] }; let at, y, fit, j, seed = 4, tap = false;
    const kind = () => (b.v.dye === "s6" ? M.DYES.s6 : M.DYES.s8), hush = () => Math.sqrt(b.v.fr / 10 ** b.v.light) / kind().a;
    const make = () => { const r = P.rng(seed), d = kind(), sd = hush(); at.sort((p, q) => p - q); y = M.glow(at, d, b.v.fr, T).map((v) => v + sd * Math.sqrt(1 + d.a * v) * r.n()); solve(); };
    const solve = () => { fit = M.unglow(y, Math.exp(-Math.LN2 / (b.v.fr * b.v.half)), b.v.lam); j = M.judge(fit.s, at, b.v.fr); const d = kind(), q = b.v.half / d.half; if (b.v.dye !== "s6" && q < 0.55 && j.made > 0.2 * j.total && at.length > 2) b.done("tail"); if (q > 2.5 && at.length > 3 && j.missed >= 2) b.done("blind"); if (b.v.set === "pair" && at.length === 4 && b.v.dye !== "s6" && apart()) b.done("pair"); if (b.v.dye === "s6" && q > 0.6 && q < 1.7 && at.length >= 4 && j.total > 1.25 * at.length) b.done("count"); };
    // two reports with a gap between them?
    const apart = () => [0, 2].every((k) => { const lo = Math.floor((at[k] - 0.02) * b.v.fr), hi = Math.ceil((at[k + 1] + 0.07) * b.v.fr), s = Array.from(fit.s.slice(Math.max(0, lo), hi)), cut = Math.round((at[k] + 0.03) * b.v.fr) - lo, a = s.slice(0, cut), z = s.slice(cut), sum = (q) => q.reduce((u, v) => u + v, 0); return b.v.fr >= 40 && sum(a) > 0.5 && sum(z) > 0.5 && Math.min(...s.slice(Math.max(0, cut - 1), cut + 2)) < 0.25 * Math.max(...a, ...z); });
    const box = () => ({ x: c.W < 620 ? 40 : 66, w: c.W - (c.W < 620 ? 52 : 84) });
    const edit = (x) => { const B = box(), s = P.clamp(((x - B.x) / B.w) * T, 0.02, T - 0.05), k = at.findIndex((v) => Math.abs(v - s) < 0.05); if (k >= 0) at.splice(k, 1); else if (at.length < 40) at.push(s); make(); b.redraw(); };
    const c = b.canvas({ h: (w) => (w < 620 ? 420 : 400), touch: "grab", label: "Top: true spikes. Press in this row to add or remove one. Middle: the glow as the camera sees it, and the trace the method believes in. Bottom: the spikes it reports", drag: (x, yy, ph, e) => { if (ph !== "down") return; tap = false; if (yy > 74) return false; if (e.pointerType === "touch") { tap = true; return false; } edit(x); } });
    c.cv.addEventListener("click", (e) => { if (!tap) return; tap = false; edit(e.clientX - c.cv.getBoundingClientRect().left); });
    b.legend([[C.aqua, "The glow, frame by frame"], [C.butter, "What the method believes"], [C.coral, "Reported where there was no spike"]]);
    b.choice("set", { label: "Spikes", options: [["mix", "A mix"], ["pair", "Pairs, 50 ms apart"], ["burst", "Bursts"]], value: "mix" }); b.range("half", { label: "Assumed: half gone after", min: 0.03, max: 2, step: 0.01, value: 0.15, log: true, fmt: (v) => `${v.toFixed(2)} s`, color: C.butter }); b.range("lam", { label: "Price of a reported spike", min: 0, max: 3, step: 0.1, value: 0.5, fmt: (v) => v.toFixed(1), color: C.butter }); b.range("fr", { label: "Pictures a second", min: 5, max: 120, step: 5, value: 30, color: C.aqua }); b.range("light", { label: "Photons a second", min: 2, max: 5, step: 0.1, value: 3.4, fmt: (v) => { const q = 10 ** v, p = 10 ** Math.floor(v - 0.3); return (Math.round(q / p) * p).toLocaleString("en-US"); }, color: C.aqua });
    b.choice("dye", { label: "Indicator", options: [["s8", "jGCaMP8s: half gone in 0.15 s"], ["s6", "GCaMP6s: 0.36 s, and it bends"]], value: "s8" }); b.button("Record again", () => { seed++; make(); }, "is-main");
    const o1 = b.out("True spikes"), o2 = b.out("The method reports"), o3 = b.out("Out of thin air");
    b.onchange((id) => { if (id === "set") at = SET[b.v.set].slice(); if (id === "half" || id === "lam") solve(); else make(); }); b.reset(() => { seed = 4; at = SET.mix.slice(); make(); }); at = SET.mix.slice(); make();
    b.draw(() => {
      const { g, W } = c, sm = W < 620, B = box(), X = (s) => B.x + (s / T) * B.w, d = kind(), n = y.length, ts = P.range(n, (i) => (i + 0.5) / b.v.fr); c.clear();
      P.text(g, sm ? "true spikes: tap to add or remove" : "true spikes: press in this row to add or remove one", B.x, 16, { size: 10, c: C.dim }); P.rrect(g, B.x, 28, B.w, 34, 4, "rgba(240,238,233,.045)"); at.forEach((s, k) => P.seg(g, X(s), 32, X(s), 58, j.near[k] < 0.35 ? C.coral : C.paper, 2.4)); if (j.missed) P.text(g, "missed", X(at[j.near.findIndex((v) => v < 0.35)]), 70, { size: 9.5, align: "center", c: C.coral });
      const hi = Math.max(2.4, Math.min(13, Math.max(...fit.c) * 1.18)), A = P.axes(g, { box: [B.x, 98, B.w, sm ? 150 : 140], x: [0, T], y: [-0.9, hi], xt: [], yt: [[0, "0"], [1, "1"], ...(hi > 3.4 ? [[3, "3"]] : []), ...(hi > 6 ? [[6, "6"]] : []), ...(hi > 10.5 ? [[10, "10"]] : [])], yl: "glow, in units of one spike" }); A.path(ts, Array.from(y), { c: C.aqua, w: 1.1, a: 0.75 }); if (b.v.fr <= 30) ts.forEach((s, i) => { const q = A.Y(y[i]); if (q > 98) P.dot(g, X(s), q, 1.7, C.aqua); }); A.path(ts, Array.from(fit.c), { c: C.butter, w: 2 });
      const top = Math.max(1.3, Math.min(6, Math.max(...fit.s) * 1.12)), D = P.axes(g, { box: [B.x, sm ? 290 : 280, B.w, 80], x: [0, T], y: [0, top], xt: P.range(T + 1, (i) => [i, i === T ? `${i} s` : String(i)]), yt: [[0, "0"], [1, "1"], ...(top > 3.4 ? [[3, "3"]] : [])], yl: "spikes the method reports" }), w = Math.max(1.6, Math.min(5, (B.w / n) * 0.8)); P.seg(g, B.x, D.Y(1), B.x + B.w, D.Y(1), "rgba(240,238,233,.22)", 1, [4, 4]); fit.s.forEach((v, i) => { if (v > 0.015) { const q = D.Y(Math.min(v, top)); g.fillStyle = j.good[i] ? C.paper : C.coral; g.fillRect(X(ts[i]) - w / 2, q, w, D.by + D.bh - q); } });
      const q = b.v.half / d.half, share = j.total ? j.made / j.total : 0; o1.set(String(at.length)); o2.set(P.fmt(j.total, 1), Math.abs(j.total - at.length) < 0.2 * at.length ? "good" : "warn"); o3.set(`${P.fmt(j.made, 1)} <small>spikes</small>`, share > 0.2 ? "bad" : share > 0.08 ? "warn" : "good");
      b.say(!at.length ? "No spikes at all, and still a few reports. That’s noise." : b.v.dye === "s6" && q > 0.6 && q < 1.7 && j.total > 1.25 * at.length ? "This indicator bends: two spikes together glow 2.7 times as much as one. The method counts light, not spikes." : q < 0.55 ? "The method expects the glow to fade faster than it does. It has to explain the rest, so it invents small spikes in every tail." : q > 2.5 ? "It believes that every glow lasts long. A spike that comes soon after another one hides in the glow it expected anyway." : b.v.lam > 1.6 ? "Reporting has a price, so the method swallows small spikes and shrinks the large ones." : hush() > 1.1 ? "So few photons that noise looks like spikes." : b.v.set === "pair" ? (apart() ? "Two reports, 50 ms apart. That takes enough pictures and enough photons." : "One report for two spikes. Between two pictures, the method can’t know.") : "Right decay, enough light, and the spikes come back at the right moments. Their sizes are only roughly right.");
    });
  });

  /* ------------------------------------------------------------ D6.3 whose light is it? */
  P.sim("whose", (b) => {
    const A0 = [0.36, 0.52], B0 = [0.78, 0.4], VIEW = 30, q0 = P.rng(8), FIB = P.range(150, () => { const x = q0.u(), y = q0.u(), a = q0.u() * 6.28, l = 0.05 + 0.1 * q0.u(), k = 0.05 * q0.n(); return { p: [x - l * Math.cos(a), y - l * Math.sin(a), x + k * Math.sin(a), y - k * Math.cos(a), x + l * Math.cos(a), y + l * Math.sin(a)], w: M.near([x, y]), b: 0.7 + 0.6 * q0.u() }; }); let W0, at, o, curve, t = 0, held = -1, moved = false, tick = 0;
    const solve = () => { const q = { leak: b.v.leak, pair: b.v.who === "pair" }; o = M.look(W0, at, { ...q, cut: b.v.cut }); curve = P.range(16, (i) => [i / 10, M.look(W0, at, { ...q, cut: i / 10 }).r]); const far = Math.hypot(at[0][0] - at[1][0], (at[0][1] - at[1][1]) * 0.75);
      if (!q.pair && moved && b.v.cut < 0.05 && o.r > 0.5) b.done("friends"); if (!q.pair && b.v.leak >= 0.4 && o.alike > 0.5 && Math.abs(b.v.cut - b.v.leak) < 0.08) b.done("clean"); if (!q.pair && b.v.leak >= 0.3 && b.v.cut > b.v.leak + 0.25 && o.r > 0.25) b.done("back"); if (q.pair && b.v.leak >= 0.4 && Math.abs(b.v.cut - b.v.leak) < 0.08) b.done("real"); return far; };
    const geo = () => { const sm = c.W < 620; return sm ? { sm, x: 16, y: 30, w: c.W - 32, h: 236 } : { sm, x: 16, y: 30, w: 312, h: 236 }; };
    const move = (k, x, y) => { const G = geo(), q = at[1 - k], p = [P.clamp((x - G.x) / G.w, 0.09, 0.91), P.clamp((y - G.y) / G.h, 0.12, 0.88)], dx = (p[0] - q[0]) * G.w, dy = (p[1] - q[1]) * G.h, l = Math.hypot(dx, dy) || 1, need = 50; if (l < need) { p[0] = q[0] + ((dx / l) * need) / G.w; p[1] = q[1] + ((dy / l) * need) / G.h; } at[k] = p; moved = true; solve(); b.redraw(); };
    const c = b.canvas({ h: (w) => (w < 620 ? 660 : 420), touch: "grab", label: "Left: two cells in a fog of light. Drag them, or use the arrow keys for the coral one. Right: the brightness of both over time. Below: how correlated they look, depending on how much fog is subtracted",
      drag: (x, y, ph) => { const G = geo(); if (ph === "down") { held = at.findIndex((p) => Math.hypot(x - G.x - p[0] * G.w, y - G.y - p[1] * G.h) < 30); if (held < 0) return false; } if (held >= 0 && ph !== "up") move(held, x, y); if (ph === "up") held = -1; },
      keys: (e) => { const d = { arrowleft: [-14, 0], arrowright: [14, 0], arrowup: [0, -14], arrowdown: [0, 14] }[e.key.toLowerCase()]; if (!d) return false; const G = geo(); move(1, G.x + at[1][0] * G.w + d[0], G.y + at[1][1] * G.h + d[1]); } });
    b.legend([[C.aqua, "Cell A"], [C.coral, "Cell B"], [C.butter, "How correlated they look"]]);
    b.choice("who", { label: "The two cells", options: [["own", "Have nothing in common"], ["pair", "Really work together"]], value: "own" }); b.range("leak", { label: "Fog that leaks into a cell", min: 0, max: 1, step: 0.05, value: 0.7, fmt: (v) => pct(v), color: C.lav }); b.range("cut", { label: "Fog you subtract", min: 0, max: 1.5, step: 0.05, value: 0, fmt: (v) => pct(v), color: C.butter }); b.button("Record again", () => { W0 = M.world(++seed); solve(); }, "is-main"); let seed = 3;
    const o1 = b.out("They look correlated"), o2 = b.out("They really are"), o3 = b.out("The fog around them");
    b.onchange(() => solve()); b.reset(() => { seed = 3; W0 = M.world(3); at = [A0.slice(), B0.slice()]; t = 0; moved = false; solve(); }); W0 = M.world(3); at = [A0.slice(), B0.slice()]; solve();
    b.loop((dt) => { t = (t + dt) % (M.SEC - 1); });
    b.draw(() => {
      const { g, W } = c, G = geo(), sm = G.sm, i0 = Math.floor(t * M.FR), u = t * M.FR - i0, now = (q) => q[i0] * (1 - u) + q[i0 + 1] * u; c.clear(); const f = W0.fog.map(now), soft = (s) => 1 / (1 + Math.exp(-1.1 * s));
      P.text(g, "two cells in a fog of light: drag them", G.x, 17, { size: 10, c: C.dim }); P.heat(g, G.x, G.y, G.w, G.h, 26, (x, y) => { const w = M.near([x, y]); let s = 0; for (let k = 0; k < 12; k++) s += w[k] * f[k]; return [...shade(0.1 + 0.36 * soft(s)), 1]; }, 20);
      g.save(); g.beginPath(); g.rect(G.x, G.y, G.w, G.h); g.clip(); g.lineCap = "round"; FIB.forEach((q) => { let s = 0; for (let k = 0; k < 12; k++) s += q.w[k] * f[k]; const p = q.p; g.beginPath(); g.moveTo(G.x + p[0] * G.w, G.y + p[1] * G.h); g.quadraticCurveTo(G.x + p[2] * G.w, G.y + p[3] * G.h, G.x + p[4] * G.w, G.y + p[5] * G.h); g.strokeStyle = rgba("#a5e0dd", P.clamp(0.04 + 0.5 * soft(s) ** 1.6 * q.b, 0, 0.6)); g.lineWidth = 1.1; g.stroke(); }); g.restore();
      at.forEach((p, k) => { const x = G.x + p[0] * G.w, y = G.y + p[1] * G.h, v = now(o.own[k]) + b.v.leak * now(o.fog[k]), col = k ? C.coral : C.aqua, s = shade(P.clamp(0.56 + 0.3 * v, 0.34, 1.3)); g.setLineDash([3, 4]); P.dot(g, x, y, 31, null, rgba(col, 0.75)); g.setLineDash([]); P.dot(g, x, y, 19, `rgb(${s.map(Math.round).join()})`, col); P.dot(g, x, y, 9, "rgba(3,14,46,.55)"); P.text(g, k ? "B" : "A", x, y + 0.5, { size: 11, align: "center", c: C.paper, w: 600 }); });
      const x0 = sm ? 16 : 352, w0 = W - x0 - 16, y0 = sm ? 296 : 44, from = P.clamp(t - VIEW * 0.75, 0, M.SEC - VIEW), I = P.range(VIEW * M.FR, (k) => Math.floor(from * M.FR) + k), lo = Math.min(...o.seen.map((q) => I.reduce((m, i) => Math.min(m, q[i]), 9))), h1 = 84;
      P.text(g, b.v.cut > 0 ? "brightness, minus the ring around each cell" : "brightness of the two cells", x0, y0 - 14, { size: 10, c: C.faint });
      o.seen.forEach((q, k) => { const y = y0 + k * (h1 + 8), Y = (v) => y + h1 - ((v - Math.min(-0.5, lo)) / 4.2) * h1; P.rrect(g, x0, y, w0, h1, 4, "rgba(240,238,233,.035)"); g.save(); g.beginPath(); g.rect(x0, y, w0, h1); g.clip(); g.beginPath(); I.forEach((i, n) => { const x = x0 + (n / (I.length - 1)) * w0; n ? g.lineTo(x, Y(q[i])) : g.moveTo(x, Y(q[i])); }); g.strokeStyle = k ? C.coral : C.aqua; g.lineWidth = 1.5; g.stroke(); (b.v.who === "pair" ? W0.pair : W0.own)[k].forEach((s) => { if (s > from && s < from + VIEW) P.seg(g, x0 + ((s - from) / VIEW) * w0, y + h1 - 7, x0 + ((s - from) / VIEW) * w0, y + h1 - 1, "rgba(240,238,233,.75)", 1.5); }); g.restore(); });
      const xn = x0 + ((t - from) / VIEW) * w0; P.seg(g, xn, y0, xn, y0 + 2 * h1 + 8, "rgba(240,238,233,.3)", 1); P.text(g, "white: true spikes", x0, y0 + 2 * h1 + 20, { size: 9.5, c: C.faint }); P.text(g, `${VIEW} s`, x0 + w0, y0 + 2 * h1 + 20, { size: 9.5, align: "right", c: C.faint });
      const bx = sm ? 44 : 60, K = P.axes(g, { box: [bx, sm ? 530 : 306, W - bx - 16, sm ? 84 : 70], x: [0, 1.5], y: [-0.2, 1], xt: [[0, "0"], [0.5, "50%"], [1, "100%"], [1.5, "150%"]], yt: [[0, "0"], [0.5, "0.5"], [1, "1"]], xl: "fog you subtract", yl: "correlation of A and B" }); P.seg(g, K.X(b.v.leak), K.by, K.X(b.v.leak), K.by + K.bh, C.lav, 1.2, [4, 4]); P.text(g, "what leaked in", K.X(b.v.leak) + (b.v.leak > 0.85 ? -6 : 6), K.by + 7, { size: 9.5, align: b.v.leak > 0.85 ? "right" : "left", c: C.lav }); P.seg(g, K.bx, K.Y(o.truth), K.bx + K.bw, K.Y(o.truth), "rgba(240,238,233,.45)", 1.2, [2, 4]); P.text(g, "truth", K.bx + K.bw - 4, K.Y(o.truth) + (o.truth > 0.4 ? -8 : 8), { size: 9.5, align: "right", c: C.dim }); K.path(curve.map((q) => q[0]), curve.map((q) => q[1]), { c: C.butter, w: 2.2 }); P.dot(g, K.X(b.v.cut), K.Y(o.r), 5.5, C.butter, INK);
      const off = Math.abs(o.r - o.truth), over = b.v.cut - b.v.leak; o1.set(P.fmt(o.r, 2), off < 0.12 ? "good" : off > 0.3 ? "bad" : "warn"); o2.set(P.fmt(o.truth, 2)); o3.set(`${P.fmt(o.alike, 2)} <small>alike</small>`);
      b.say(b.v.leak < 0.05 && b.v.cut < 0.05 ? "No leak, no trouble. Real microscopes always leak." : b.v.who === "pair" ? (Math.abs(over) < 0.08 ? `At the right amount, ${P.fmt(o.r, 2)} is left. That part is real.` : over > 0.2 ? "Too much. Both cells now carry the same mistake, and look more alike again." : "Part of this is real, and part is fog. From one number, you can’t tell which.") : Math.abs(over) < 0.08 && b.v.leak > 0.1 ? "The false friendship is gone. This works only because you know how much leaked in." : over > 0.2 ? "Too much. Both cells now dip whenever the fog brightens, so they’re correlated again." : o.r > 0.5 ? "They have nothing in common, except the fog between them." : o.alike < 0.3 ? "Far apart, each cell sits in its own fog. Drag them closer together." : "The nearer they are, the more fog they share.");
    });
  });
})();
