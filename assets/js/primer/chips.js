/* Chapter D7 — Chips: what a quiet amplifier costs, where the heat goes, and how little a decoder needs */
(function () {
  "use strict";
  const P = window.Primer, C = P.C;
  const M = (P.models = P.models || {});

  /* ------------------------------------------------------------ noise against power
     A current is a stream of single electrons. The more of them flow, the smoother the stream. For the input of an amplifier that means:
     noise density squared = NEF² · 4kT · U_T / I. NEF says how many times noisier it is than one ideal transistor with the same current.
     All amplifiers here run on 1 volt, so 1 microwatt is 1 microampere */
  M.T = 310; M.KT4 = 4 * 1.380649e-23 * M.T; M.UT = (1.380649e-23 * M.T) / 1.602177e-19; M.NEF = 4;
  M.hiss = (uw, hz) => 1e6 * M.NEF * Math.sqrt((M.KT4 * M.UT * hz) / (uw * 1e-6));      // microvolts, from microwatts and bandwidth
  M.price = (uv, hz) => (1e6 * M.NEF ** 2 * M.KT4 * M.UT * hz) / (uv * 1e-6) ** 2;       // the other way around
  M.cdf = (x) => { const t = 1 / (1 + 0.3275911 * Math.abs(x) * Math.SQRT1_2), e = 1 - t * (0.254829592 + t * (-0.284496736 + t * (1.421413741 + t * (-1.453152027 + t * 1.061405429)))) * Math.exp((-x * x) / 2); return x < 0 ? (1 - e) / 2 : (1 + e) / 2; };

  /* two cells from the recording in the lab: averages of 3,371 and 3,979 spikes, 24.4 samples per millisecond, 1 = the height of the peak */
  M.FS = 24414;
  M.LOUD = { uv: 124, w: [0, 0, -1, -4, -17, -46, -82, -99, -83, -50, -18, 3, 19, 32, 43, 51, 57, 61, 63, 61, 58, 53, 47, 41, 35, 30, 25, 20, 16, 12, 8, 5, 2, 0, -2, -4, -6, -7, -8, -9, -10, -11, -11, -11] };
  M.SOFT = { uv: 54, w: [-1, -1, -2, -7, -22, -52, -85, -99, -84, -49, -16, 8, 24, 36, 44, 50, 53, 52, 50, 46, 41, 37, 32, 28, 24, 21, 17, 14, 11, 9, 7, 5, 3, 1, 0, -2, -3, -3, -4, -5, -5, -6, -7, -7] };
  M.BANDS = { wide: [300, 10000], mid: [300, 3000], low: [300, 1000] };
  M.BRAIN = 9;      // microvolts: noise before the spikes, median of the 85 electrodes that recorded something
  // one electrode for a few seconds. The brain's own hum is made of thousands of faraway spikes, so it has their spectrum. Everything
  // passes the same filter. hum and white are scaled so that they can be mixed later
  M.wire = (seed, sec = 5) => {
    const r = P.rng(seed), n = Math.round(sec * M.FS), pad = 400, put = (x, at, s) => s.w.forEach((v, k) => { const i = at + k; if (i >= 0 && i < x.length) x[i] += (v / 100) * s.uv; });
    const spikes = [], x = new Float64Array(n + 2 * pad), hum0 = new Float64Array(n + 2 * pad), hum = new Float64Array(n + 2 * pad), white = new Float64Array(n + 2 * pad);
    [[M.LOUD, 9], [M.SOFT, 13]].forEach(([s, hz], who) => { for (let t = 0.01 + 0.05 * r.u(); t < sec - 0.01; t += 0.006 - Math.log(1 - r.u()) / (hz * 1.1)) { const i = Math.round(t * M.FS); if (spikes.some((q) => Math.abs(q.i - i) < 50)) continue; spikes.push({ who, i }); put(x, pad + i - 7, s); } });
    spikes.sort((a, b) => a.i - b.i);
    for (let i = 0; i < hum0.length; i++) { hum0[i] = r.n(); white[i] = r.n() * Math.sqrt(M.FS / 2); }
    for (let i = 44; i < hum.length; i++) { let s = 0; for (let k = 0; k < 44; k++) s += hum0[i - k] * M.SOFT.w[k]; hum[i] = s / 100; }
    const out = { sec, n, spikes, band: {} }; let one = 0;
    for (const k in M.BANDS) {
      const [lo, hi] = M.BANDS[k], hp = P.butter("high", 1, lo, M.FS), lp = P.butter("low", 1, hi, M.FS), f = (v) => Float32Array.from(P.filtfilt(lp, P.filtfilt(hp, v))).slice(pad, pad + n), h = f(hum), a = f(white), rms = (v) => Math.sqrt(v.reduce((s, q) => s + q * q, 0) / v.length);
      if (!one) one = rms(h);
      const top = (s) => { const v = new Float64Array(1200); put(v, 600 - 7, s); const q = P.filtfilt(lp, P.filtfilt(hp, v)); return -Math.min(...q); };
      for (let i = 0; i < n; i++) h[i] *= M.BRAIN / one;
      out.band[k] = { x: f(x), hum: h, white: a, humUv: rms(h), hz: rms(a) ** 2, loud: top(M.LOUD), soft: top(M.SOFT) };
    }
    return out;
  };
  // the total noise, and the share of spikes that pass a threshold of four times the noise
  M.hear = (w, uw, band, brain = true) => { const b = w.band[band], amp = M.hiss(uw, b.hz), all = Math.hypot(amp, brain ? b.humUv : 0), found = (uv) => M.cdf((uv - 4 * all) / all); return { amp, all, loud: found(b.loud), soft: found(b.soft), cut: -4 * all }; };

  /* ------------------------------------------------------------ power, and what it does to the temperature
     °C per milliwatt and the limit, as published: a chip on a Utah array on the brain (Kim and others 2007), a titanium unit in the skull
     (1 °C at 70 mW, between 47 and 81) and one under the skin of the chest (2 °C at 378 to 538 mW, the careful end is used here) */
  M.PLACES = { brain: { name: "on the brain", per: 0.029, limit: 1 }, skull: { name: "in the skull", per: 1 / 70, limit: 1 }, chest: { name: "in the chest", per: 2 / 378, limit: 2 } };
  // bits per second: for every electrode, and for all of them together. The last one needs a decoder on the implant. A chip from Michigan
  // did that for 93 electrodes with 588 microwatts, so 6.3 per electrode
  M.SEND = { raw: { each: 300000, all: 0, uw: 0 }, bit: { each: 1000, all: 0, uw: 0 }, count: { each: 60, all: 0, uw: 0 }, answer: { each: 0, all: 320, uw: 6.3 } };
  M.budget = ({ n, uw, pj, send, place }) => {
    const s = M.SEND[send], q = M.PLACES[place], rate = n * s.each + s.all, chip = (n * uw) / 1000, think = (n * s.uw) / 1000, radio = rate * pj * 1e-9, mw = chip + think + radio;
    const most = q.limit / q.per, each = uw / 1000 + s.uw / 1000 + s.each * pj * 1e-9;
    return { rate, chip, think, radio, mw, warm: mw * q.per, limit: q.limit, most, fits: Math.max(0, Math.floor((most - s.all * pj * 1e-9) / each)) };
  };

  /* ------------------------------------------------------------ a monkey, 96 electrodes, and a decoder
     Everything is set to the recording in the lab: a new target every 1.17 s, neurons that run about 125 ms ahead of the hand, 8.7 spikes per
     second and electrode, counting noise, rates that grow
     exponentially with speed in the direction a cell likes, and information that falls off from the best electrode to the worst */
  M.DT = 0.05; M.N = 96; M.AHEAD = 0.125;
  M.monkey = (seed, sec = 420) => {
    const r = P.rng(seed), n = Math.round(sec / M.DT), sub = 5, h = M.DT / sub, m = n * sub + 40, pos = [new Float64Array(m), new Float64Array(m)], go = [], grid = () => (Math.floor(r.u() * 8) - 3.5) * 15;
    let i = 0, at = [0, 0];
    while (i < m) { // straight reaches with the smoothest speed, then a short rest
      let to = [grid(), grid()]; while (Math.hypot(to[0] - at[0], to[1] - at[1]) < 14) to = [grid(), grid()];
      const len = Math.hypot(to[0] - at[0], to[1] - at[1]), T = 0.22 + 0.0018 * len, k = Math.round(T / h), rest = Math.round((0.842 + 0.12 * r.n()) / h); go.push({ from: i / sub, to: (i + k) / sub, a: at.slice(), b: to.slice() });
      for (let j = 0; j < k + rest && i < m; j++, i++) { const u = Math.min(1, j / k), s = u * u * u * (10 - 15 * u + 6 * u * u); for (let d = 0; d < 2; d++) pos[d][i] = at[d] + (to[d] - at[d]) * s; } at = to;
    }
    const v = [0, 1].map((d) => Float64Array.from({ length: n }, (_, t) => (pos[d][(t + 1) * sub] - pos[d][t * sub]) / M.DT)), lead = Math.round(M.AHEAD / h), soon = [0, 1].map((d) => Float64Array.from({ length: n }, (_, t) => (pos[d][Math.min(m - 1, (t + 1) * sub + lead)] - pos[d][Math.min(m - 1, t * sub + lead)]) / M.DT));
    const RMS = 77, order = r.shuffle(P.range(M.N)), cells = P.range(M.N, (k) => { const info = 0.045 * Math.exp(-k / 13.5), rate = k < 16 ? 9 + 26 * r.u() : k < 85 ? 0.5 + 14 * r.u() ** 1.5 : 0.1, g = Math.sqrt((info * rate) / M.DT), a = 6.283 * r.u(); return { rate, g: [g * Math.cos(a), g * Math.sin(a)] }; });
    const spikes = P.range(M.N, () => null); cells.forEach((q, k) => { const x = new Uint8Array(n); for (let t = 0; t < n; t++) { const e = (q.g[0] * soon[0][t] + q.g[1] * soon[1][t]) / RMS; x[t] = Math.min(50, r.pois(q.rate * Math.exp(Math.min(2.6, e / q.rate)) * M.DT)); } spikes[order[k]] = x; });
    return { n, v, go, spikes, cells };
  };
  // what is sent. wait: one count per so many steps of 50 ms. bits: the count can go up to 2^bits − 1. err: chance that a bit arrives wrong.
  // fine: a bit per millisecond instead of counts. Returns what the receiver knows at every step: the last count that is finished
  M.send = (w, { wait = 1, bits = 3, err = 0, fine = false }, seed = 5) => {
    const r = P.rng(seed), top = 2 ** bits - 1, n = w.n;
    return w.spikes.map((x) => {
      const y = new Float32Array(n);
      if (fine) { for (let t = 0; t < n; t++) { let c = x[t]; if (err) { let miss = 0; for (let q = 0; q < c; q++) if (r.u() < err) miss++; c += r.pois((50 - c) * err) - miss; } y[t] = c; } return y; }
      let got = 0; for (let t = 0; t < n; t++) { if ((t + 1) % wait === 0) { let c = 0; for (let q = 0; q < wait; q++) c += x[t - q]; c = Math.min(c, top); if (err) for (let q = 0; q < bits; q++) if (r.u() < err) c ^= 1 << q; got = c / wait; } y[t] = got; }
      return y;
    });
  };
  M.rate = ({ wait = 1, bits = 3, fine = false, raw = false }) => (raw ? 480000 : fine ? 1000 : (bits * 20) / wait);     // bits per second and electrode
  // small linear systems
  M.solve = (A, B) => { const n = A.length; A = A.map((q, i) => [...q, ...B[i]]); for (let i = 0; i < n; i++) { const d = A[i][i]; for (let j = i + 1; j < n; j++) { const f = A[j][i] / d; if (f) for (let k = i; k < A[i].length; k++) A[j][k] -= f * A[i][k]; } } const X = B.map((q) => q.slice()); for (let i = n - 1; i >= 0; i--) for (let c = 0; c < X[0].length; c++) { let s = A[i][n + c]; for (let k = i + 1; k < n; k++) s -= A[i][k] * X[k][c]; X[i][c] = s / A[i][i]; } return X; };
  /* the decoder learns from the first three quarters and is tested on the rest. First it finds out how each electrode changes with the hand,
     then it adds all electrodes, weighted by how much they say, then it fits the last half second. keep: how many electrodes, best: the ones that say most */
  M.decode = (w, y, { wait = 1, keep = M.N, best = true } = {}) => {
    const n = w.n, cut = Math.floor(n * 0.75), age = (wait * M.DT) / 2 + ((wait - 1) * M.DT) / 2, shift = Math.round((M.AHEAD + M.DT / 2 - age) / M.DT), LAG = 10, lo = Math.max(0, -shift), hi = Math.min(cut, n - Math.max(0, shift));
    let a = 0, c = 0, d = 0, m0 = 0, m1 = 0; for (let t = lo; t < hi; t++) { const p = w.v[0][t + shift], q = w.v[1][t + shift]; a += p * p; c += p * q; d += q * q; m0 += p; m1 += q; } const N = hi - lo; a -= (m0 * m0) / N; c -= (m0 * m1) / N; d -= (m1 * m1) / N; m0 /= N; m1 /= N; const det = a * d - c * c;
    let E = y.map((x, i) => { let s = 0, p = 0, q = 0, ss = 0; for (let t = lo; t < hi; t++) { const v = x[t]; s += v; ss += v * v; p += v * (w.v[0][t + shift] - m0); q += v * (w.v[1][t + shift] - m1); } const mean = s / N, h0 = (d * p - c * q) / det, h1 = (a * q - c * p) / det, res = Math.max(1e-4, (ss - N * mean * mean - h0 * p - h1 * q) / N); return { i, mean, w: [h0 / res, h1 / res], say: (h0 * h0 + h1 * h1) / res }; });
    E = best ? E.sort((p, q) => q.say - p.say).slice(0, keep) : E.slice(0, keep);
    const z = [new Float64Array(n), new Float64Array(n)]; E.forEach((e) => { const x = y[e.i]; for (let t = 0; t < n; t++) { const v = x[t] - e.mean; z[0][t] += e.w[0] * v; z[1][t] += e.w[1] * v; } });
    const K = 2 * LAG + 1, G = P.range(K, () => new Float64Array(K)), H = P.range(K, () => [0, 0]), f = new Float64Array(K), look = (t) => { for (let l = 0; l < LAG; l++) { f[2 * l] = t >= l ? z[0][t - l] : 0; f[2 * l + 1] = t >= l ? z[1][t - l] : 0; } f[K - 1] = 1; };
    for (let t = LAG; t < cut; t++) { look(t); for (let i = 0; i < K; i++) { const p = f[i]; for (let j = i; j < K; j++) G[i][j] += p * f[j]; H[i][0] += p * w.v[0][t]; H[i][1] += p * w.v[1][t]; } }
    for (let i = 0; i < K; i++) { for (let j = 0; j < i; j++) G[i][j] = G[j][i]; } for (let i = 0; i < K; i++) G[i][i] *= 1.0001; for (let i = 0; i < K; i++) G[i][i] += 1e-9;
    const W = M.solve(G.map((q) => [...q]), H), out = [new Float32Array(n), new Float32Array(n)]; let e = 0, s = 0; const mv = [0, 1].map((k) => P.mean(Array.from(w.v[k].slice(cut))));
    for (let t = cut; t < n; t++) { look(t); for (let k = 0; k < 2; k++) { let g = 0; for (let i = 0; i < K; i++) g += f[i] * W[i][k]; out[k][t] = g; e += (w.v[k][t] - g) ** 2; s += (w.v[k][t] - mv[k]) ** 2; } }
    return { r2: 1 - e / s, v: out, cut, E };
  };
  const INK = "#04133d", num = (v) => (v >= 1000 ? Math.round(v).toLocaleString("en-US") : v >= 100 ? P.fmt(v, 0) : v >= 10 ? P.fmt(v, v % 1 ? 1 : 0) : P.fmt(v, v % 1 ? (v < 1 ? 2 : 1) : 0));
  const pct = (v) => `${Math.round(100 * v)}%`, bps = (v) => (v >= 1e6 ? `${num(Math.round(v / 1e5) / 10)} Mb/s` : v >= 1e4 ? `${num(Math.round(v / 100) / 10)} kb/s` : `${num(Math.round(v))} b/s`), rgba = (h, a) => `rgba(${[1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16)).join()},${a})`;
  const sig = (v) => (v >= 100 ? num(v) : v >= 10 ? P.fmt(v, 0) : v >= 1 ? P.fmt(v, 1) : P.fmt(v, 2));

  /* what a quiet amplifier costs */
  P.sim("quiet", (b) => {
    let w = M.wire(3), take = 3, t = 0.745; const WIN = 0.06, SLOW = 45;
    const c = b.canvas({ h: (W) => (W < 620 ? 520 : 306), label: "Left: the voltage of one electrode in slow motion. Triangles mark the true spikes of a loud and a quiet cell, filled when they cross the threshold. Right: the noise of the amplifier and of everything together, against the power of the amplifier" });
    b.legend([[C.aqua, "Loud cell"], [C.coral, "Quiet cell"], [C.butter, "Noise of the amplifier"], [C.paper, "All noise together"]]);
    b.range("uw", { label: "Power per amplifier", min: 0.1, max: 50, step: 0.05, value: 1, log: true, fmt: (v) => `${sig(v)} µW`, color: C.butter });
    b.choice("band", { label: "Frequencies it lets through", options: [["wide", "300–10,000 Hz"], ["mid", "300–3,000 Hz"], ["low", "300–1,000 Hz"]], value: "wide" }); b.toggle("brain", { label: "The brain’s own hum", value: true, color: C.lav }); b.button("Another recording", () => { w = M.wire(++take); });
    const o1 = b.out("Amplifier alone"), o2 = b.out("All noise together"), o3 = b.out("Quiet cell: spikes found"), o4 = b.out("1,000 amplifiers take");
    const hear = () => M.hear(w, b.v.uw, b.v.band, b.v.brain), first = M.hear(w, 1, "wide").amp;
    b.onchange(() => { const h = hear(), v = b.v; if (v.band === "wide" && Math.abs(h.amp / first - 0.5) < 0.03) b.done("half"); if (v.brain && v.uw >= 30) b.done("floor"); if (v.brain && h.soft >= 0.895 && v.uw <= 6) b.done("cheap"); if (v.band === "mid" && v.uw <= 0.35 && v.brain) b.done("narrow"); });
    b.reset(() => { take = 3; w = M.wire(3); t = 0.745; }); b.loop((dt) => { t += dt / SLOW; if (t > w.sec - WIN - 0.02) t = 0.02; });
    b.draw(() => {
      const { g, W } = c, sm = W < 620, h = hear(), q = w.band[b.v.band], a = 1e6 * M.NEF * Math.sqrt((M.KT4 * M.UT) / (b.v.uw * 1e-6)), x0 = 16, tw = sm ? W - 32 : Math.round(W * 0.56), y0 = 34, th = sm ? 224 : 246, Y = (v) => y0 + th * 0.36 - (v / 150) * th * 0.56, X = (i) => x0 + ((i / M.FS - t) / WIN) * tw; c.clear();
      const i0 = Math.max(0, Math.floor(t * M.FS)), i1 = Math.min(w.n - 1, Math.ceil((t + WIN) * M.FS)), at = (i) => q.x[i] + (b.v.brain ? q.hum[i] : 0) + a * q.white[i];
      P.rrect(g, x0, y0, tw, th, 5, "rgba(240,238,233,.035)"); g.save(); g.beginPath(); g.rect(x0, y0 - 14, tw, th + 14); g.clip(); P.rrect(g, x0, Y(4 * h.all / 4), tw, Y(-h.all) - Y(h.all), 0, "rgba(240,238,233,.07)");
      g.beginPath(); for (let i = i0; i <= i1; i++) { const y = Y(at(i)); i === i0 ? g.moveTo(X(i), y) : g.lineTo(X(i), y); } g.strokeStyle = "rgba(240,238,233,.85)"; g.lineWidth = 1.1; g.lineJoin = "round"; g.stroke(); P.seg(g, x0, Y(h.cut), x0 + tw, Y(h.cut), C.red, 1.2, [5, 4]);
      w.spikes.forEach((s) => { if (s.i < i0 - 20 || s.i > i1 + 20) return; let lo = 1e9; for (let i = Math.max(0, s.i - 8); i <= Math.min(w.n - 1, s.i + 8); i++) lo = Math.min(lo, at(i)); const x = X(s.i), col = s.who ? C.coral : C.aqua, hit = lo < h.cut; g.beginPath(); g.moveTo(x - 5, y0 - 11); g.lineTo(x + 5, y0 - 11); g.lineTo(x, y0 - 2); g.closePath(); g.lineWidth = 1.3; g.strokeStyle = col; g.stroke(); if (hit) { g.fillStyle = col; g.fill(); } P.seg(g, x, y0 + 1, x, y0 + th, rgba(col, hit ? 0.28 : 0.12), 1); }); g.restore();
      P.text(g, "threshold: 4 times the noise", x0 + tw - 6, Y(h.cut) + 10, { size: 9.5, align: "right", c: C.red, halo: INK }); P.text(g, `${WIN * 1000} ms, slowed down ${SLOW} times`, x0, y0 + th + 12, { size: 9.5, c: C.faint }); P.seg(g, x0 + tw - 7, Y(-100), x0 + tw - 7, Y(-150), C.dim, 1.5); P.text(g, "50 µV", x0 + tw - 13, Y(-125), { size: 9.5, align: "right", c: C.dim, halo: INK });
      const bx = sm ? 46 : x0 + tw + 62, K = P.axes(g, { box: [bx, sm ? 318 : 34, W - bx - 16, sm ? 150 : 222], x: [0.1, 50], y: [1, 40], logx: true, logy: true, xt: [[0.1, "0.1"], [1, "1"], [10, "10"], [50, "50"]], yt: [[1, "1"], [3, "3"], [10, "10"], [30, "30"]], xl: "power per amplifier, µW", yl: "noise, µV" }), us = P.range(60, (i) => 0.1 * 500 ** (i / 59)), amp = us.map((u) => M.hiss(u, q.hz)); g.save(); g.beginPath(); g.rect(K.bx, K.by, K.bw, K.bh); g.clip();
      if (b.v.brain) { P.seg(g, K.bx, K.Y(q.humUv), K.bx + K.bw, K.Y(q.humUv), C.lav, 1.4, [4, 4]); K.path(us, amp.map((v) => Math.hypot(v, q.humUv)), { c: C.paper, w: 2.4 }); } K.path(us, amp, { c: C.butter, w: 2 }); g.restore();
      if (b.v.brain) P.text(g, "the brain", K.bx + K.bw - 5, K.Y(q.humUv) + 9, { size: 9.5, align: "right", c: C.lav, halo: INK }); if (b.v.band === "wide") { const x = K.X(5.2), y = K.Y(5.9); g.save(); g.translate(x, y); g.rotate(Math.PI / 4); g.fillStyle = C.dim; g.fillRect(-3.4, -3.4, 6.8, 6.8); g.restore(); P.text(g, "2019 chip", x + 8, y, { size: 9.5, c: C.dim, halo: INK }); }
      P.seg(g, K.X(b.v.uw), K.by, K.X(b.v.uw), K.by + K.bh, "rgba(240,238,233,.22)", 1); P.dot(g, K.X(b.v.uw), K.Y(Math.max(1, h.amp)), 5, C.butter, INK); if (b.v.brain) P.dot(g, K.X(b.v.uw), K.Y(h.all), 5.5, C.paper, INK);
      o1.set(`${sig(h.amp)} <small>µV</small>`, h.amp < q.humUv / 2 ? "good" : h.amp > q.humUv ? "bad" : "warn"); o2.set(`${P.fmt(h.all, 1)} <small>µV</small>`); o3.set(pct(h.soft), h.soft >= 0.895 ? "good" : h.soft < 0.5 ? "bad" : "warn"); o4.set(`${sig(b.v.uw)} <small>mW</small>`);
      b.say(!b.v.brain ? "Without the brain’s hum, every extra microwatt helps. No implant has that luxury." : b.v.band === "low" ? "Hardly any amplifier noise, but this band also cuts the spikes down to a third. Counting them gets hard. Their power still tells you a lot." : h.amp > 1.3 * q.humUv ? "The amplifier is the loudest thing on this electrode." : h.amp > 0.55 * q.humUv ? "Amplifier and brain are about equally loud." : b.v.uw < 12 ? "Now the brain is the loudest. Paying more brings little." : "The amplifier is nearly silent, and the trace looks the same as before. This money is wasted.");
    });
  });

  /* where the heat goes */
  P.sim("heat", (b) => {
    const SENDS = [["raw", "Every voltage"], ["bit", "A bit per ms"], ["count", "Counts"], ["answer", "Only the answer"]], NAME = { raw: "every voltage", bit: "a bit per ms", count: "counts", answer: "only the answer" }, near = (l) => (v) => l.reduce((m, q) => (Math.abs(Math.log(q / v)) < 0.06 ? q : m), v);
    const c = b.canvas({ h: (W) => (W < 620 ? 610 : 372), label: "Left: a person with an implant, and the warmth around it. Right, top: what the implant spends its power on, against the budget. Right, bottom: warming against the number of electrodes" });
    b.legend([[C.aqua, "Amplifiers and converters"], [C.lav, "Computing"], [C.coral, "Radio"]]);
    b.range("n", { label: "Electrodes", min: 10, max: 100000, step: 1, value: 100, log: true, snap: near([100, 1000, 10000, 100000]), fmt: (v) => num(v), color: C.paper }); b.range("uw", { label: "Amplifier and converter, per electrode", min: 1, max: 100, step: 0.5, value: 23, log: true, fmt: (v) => `${sig(v)} µW`, color: C.aqua });
    b.range("pj", { label: "Radio, per bit", min: 5, max: 5000, step: 0.5, value: 2100, log: true, snap: near([8.5, 2100]), fmt: (v) => (v >= 1000 ? `${P.fmt(v / 1000, 1)} nJ` : `${sig(v)} pJ`), color: C.coral }); b.choice("send", { label: "Send", options: SENDS, value: "raw" }); b.choice("place", { label: "The electronics sit", options: [["brain", "On the brain"], ["skull", "In the skull"], ["chest", "In the chest"]], value: "brain" });
    const o1 = b.out("Power"), o2 = b.out("Tissue warms by"), o3 = b.out("Data"), o4 = b.out("Electrodes that fit"); let been = {}, hot = 0;
    b.onchange(() => { const q = M.budget(b.v), v = b.v, ok = q.warm <= q.limit; if (v.n >= 1000 && v.send === "raw" && v.pj >= 2000) { b.done("all"); been.all = 1; } if (v.n >= 1000 && v.pj >= 2000 && v.place === "brain" && ok) b.done("cool"); if (v.n >= 10000 && ok) b.done("ten"); });
    b.reset(() => { been = {}; }); b.loop((dt) => { const q = M.budget(b.v); hot += (q.warm - hot) * Math.min(1, dt * 5); });
    b.draw(() => {
      const { g, W } = c, sm = W < 620, q = M.budget(b.v), ok = q.warm <= q.limit; c.clear(); if (!b.playing && !hot) hot = q.warm;
      // a person, seen from the front, 200 wide and 330 high
      const S = sm ? 0.72 : 1, px = sm ? W / 2 - 100 * S : 14, py = sm ? 8 : 22, p = (x, y) => [px + x * S, py + y * S], site = { brain: [129, 52], skull: [142, 42], chest: [146, 262] }[b.v.place];
      g.save(); g.lineJoin = "round"; g.beginPath(); g.moveTo(...p(4, 330)); g.bezierCurveTo(...p(4, 236), ...p(22, 214), ...p(66, 202)); g.bezierCurveTo(...p(80, 196), ...p(80, 186), ...p(78, 170)); g.bezierCurveTo(...p(54, 150), ...p(44, 118), ...p(44, 84)); g.bezierCurveTo(...p(44, 36), ...p(70, 14), ...p(100, 14)); g.bezierCurveTo(...p(130, 14), ...p(156, 36), ...p(156, 84)); g.bezierCurveTo(...p(156, 118), ...p(146, 150), ...p(122, 170)); g.bezierCurveTo(...p(120, 186), ...p(120, 196), ...p(134, 202)); g.bezierCurveTo(...p(178, 214), ...p(196, 236), ...p(196, 330)); g.closePath(); g.fillStyle = "rgba(133,206,209,.07)"; g.fill(); g.strokeStyle = "rgba(240,238,233,.4)"; g.lineWidth = 1.3; g.stroke(); g.clip();
      g.beginPath(); g.ellipse(...p(100, 78), 49 * S, 55 * S, 0, 0, 7); g.strokeStyle = "rgba(240,238,233,.16)"; g.lineWidth = 5 * S; g.stroke(); g.beginPath(); g.ellipse(...p(100, 80), 41 * S, 46 * S, 0, 0, 7); g.fillStyle = "rgba(185,166,255,.13)"; g.fill(); g.strokeStyle = "rgba(185,166,255,.35)"; g.lineWidth = 1; g.stroke(); P.seg(g, ...p(100, 35), ...p(100, 125), "rgba(185,166,255,.25)", 1);
      const [sx, sy] = p(...site), rel = P.clamp(hot / q.limit, 0, 12), R = (16 + 40 * Math.sqrt(rel)) * S, col = rel > 1 ? C.red : C.butter, G = g.createRadialGradient(sx, sy, 0, sx, sy, R); G.addColorStop(0, rgba(col, 0.75)); G.addColorStop(0.45, rgba(col, 0.3)); G.addColorStop(1, rgba(col, 0)); g.fillStyle = G; g.beginPath(); g.arc(sx, sy, R, 0, 7); g.fill(); g.restore();
      if (b.v.place === "chest") { g.beginPath(); g.moveTo(...p(129, 52)); g.bezierCurveTo(...p(164, 90), ...p(130, 190), ...p(146, 254)); g.strokeStyle = C.dim; g.lineWidth = 1.4; g.stroke(); P.rrect(g, ...p(123, 48), 12 * S, 8 * S, 1.5, C.dim); } const s2 = b.v.place === "chest" ? [30, 22] : b.v.place === "skull" ? [20, 11] : [14, 10]; g.save(); g.translate(sx, sy); if (b.v.place !== "chest") g.rotate(0.85); P.rrect(g, (-s2[0] / 2) * S, (-s2[1] / 2) * S, s2[0] * S, s2[1] * S, 2, INK, C.paper); g.restore();
      P.text(g, q.warm > 50 ? "over 50 °C" : `+${sig(q.warm)} °C`, ...p(site[0] + (b.v.place === "chest" ? -24 : 28), site[1] + (b.v.place === "chest" ? -2 : -20)), { size: 12, align: b.v.place === "chest" ? "right" : "left", c: ok ? C.butter : C.red, w: 600, halo: INK });
      // the budget
      const x0 = sm ? 16 : 246, w0 = W - x0 - 16, y0 = sm ? 276 : 34, top = Math.max(q.mw, q.most * 1.12), X = (v) => (v / top) * w0; P.text(g, "the implant’s power against its budget", x0, y0 - 14, { size: 10, c: C.faint }); P.rrect(g, x0, y0, w0, 30, 4, "rgba(240,238,233,.05)"); let x = x0; [[q.chip, C.aqua], [q.think, C.lav], [q.radio, C.coral]].forEach(([v, k]) => { g.fillStyle = k; g.fillRect(x, y0, X(v), 30); x += X(v); });
      const xl = x0 + X(q.most); P.seg(g, xl, y0 - 5, xl, y0 + 37, ok ? C.butter : C.red, 2); P.text(g, `${num(Math.round(q.most))} mW warm it by ${q.limit} °C`, P.clamp(xl, x0 + 76, x0 + w0 - 76), y0 + 46, { size: 9.5, align: "center", c: ok ? C.butter : C.red });
      const K = P.axes(g, { box: [x0 + (sm ? 34 : 30), sm ? 366 : 126, w0 - (sm ? 44 : 40), sm ? 196 : 204], x: [10, 100000], y: [0.01, 100], logx: true, logy: true, xt: [[10, "10"], [100, "100"], [1000, "1,000"], [10000, "10,000"], [100000, "100,000"]], yt: [[0.01, "0.01"], [0.1, "0.1"], [1, "1"], [10, "10"], [100, "100"]], xl: "electrodes", yl: "warmer by, °C" }), ns = P.range(30, (i) => 10 ** (1 + (4 * i) / 29));
      g.save(); g.beginPath(); g.rect(K.bx, K.by, K.bw, K.bh); g.clip(); g.fillStyle = "rgba(255,90,78,.09)"; g.fillRect(K.bx, K.by, K.bw, K.Y(q.limit) - K.by); P.seg(g, K.bx, K.Y(q.limit), K.bx + K.bw, K.Y(q.limit), C.red, 1.2, [5, 4]); SENDS.forEach(([s]) => { const me = s === b.v.send; K.path(ns, ns.map((n) => M.budget({ ...b.v, n, send: s }).warm), { c: me ? C.paper : "rgba(240,238,233,.22)", w: me ? 2.4 : 1.2 }); }); g.restore(); if (q.fits > 10 && q.fits < 1e5) P.dot(g, K.X(q.fits), K.Y(q.limit), 4, INK, C.red); P.dot(g, K.X(b.v.n), K.Y(P.clamp(q.warm, 0.01, 100)), 6, ok ? C.butter : C.red, INK); P.text(g, "too warm", K.bx + 7, K.Y(q.limit) - 9, { size: 9.5, c: C.red, halo: INK }); P.text(g, "gray: the other three ways to send", K.bx + K.bw - 5, K.by + K.bh - 9, { size: 9.5, align: "right", c: C.faint, halo: INK });
      o1.set(`${sig(q.mw)} <small>mW</small>`); o2.set(`${q.warm > 50 ? "over 50" : sig(q.warm)} <small>°C, limit ${q.limit}</small>`, ok ? "good" : "bad"); o3.set(bps(q.rate)); o4.set(q.fits >= 1e6 ? "over 1 million" : num(q.fits >= 1000 ? Math.round(q.fits / 100) * 100 : q.fits), q.fits >= b.v.n ? "good" : "bad");
      const r = q.radio / q.mw, a = q.chip / q.mw; b.say(!ok && r > 0.6 ? `The radio makes ${pct(r)} of the heat. A bit it doesn’t send costs nothing.` : !ok && b.v.place === "brain" ? `Now the amplifiers make ${pct(a)} of the heat. Sending less won’t help. Spend less on them, or move the electronics.` : !ok ? "Still too warm, even here." : b.v.place === "chest" ? "The chest takes much more heat. The price is a cable through the neck, with a wire, or its share of one, for every electrode." : b.v.send === "answer" ? "The decoder sits in the implant, and a few hundred bits per second leave it. Nobody outside can check what it heard." : a > 0.9 ? `Cool enough. ${pct(a)} of the heat comes from the amplifiers now.` : "Cool enough.");
    });
  });

  /* how little can you send */
  P.sim("throwaway", (b) => {
    const WAIT = [1, 2, 4, 6], w = M.monkey(4), SHOW = 14; let r, tried = [], best = 0, from = 0; const key = () => [b.v.what, b.v.what === "count" ? [b.v.wait, b.v.bits] : "", b.v.n, b.v.err].join("|"), memo = {};
    const setup = () => ({ wait: b.v.what === "count" ? +b.v.wait : 1, bits: b.v.bits, fine: b.v.what !== "count", err: b.v.what === "raw" || b.v.err <= 1.01e-5 ? 0 : b.v.err }), run = () => { const k = key(), s = setup(); if (!memo[k]) { const d = M.decode(w, M.send(w, s), { wait: s.wait, keep: b.v.n }); memo[k] = { ...d, r2: Math.max(0, d.r2), rate: b.v.n * M.rate({ ...s, raw: b.v.what === "raw" }), err: s.err, what: b.v.what }; } r = memo[k]; if (!tried.includes(r)) tried.push(r); if (!s.err) best = Math.max(best, r.r2); };
    const c = b.canvas({ h: (W) => (W < 620 ? 622 : 372), label: "Left: reaches of a hand between targets, thin where the hand really went, thick where the decoder says it went. Right: how good the decoder is against the bits sent per second. Every setting you try leaves a dot" });
    b.legend([[C.paper, "The hand"], [C.aqua, "The decoder"], [C.butter, "Your settings"]]);
    b.choice("what", { label: "What each electrode sends", options: [["raw", "Every voltage"], ["bit", "A bit per ms: spike or no spike"], ["count", "Counts"]], value: "raw" }); b.choice("wait", { label: "One count every", options: WAIT.map((v) => [String(v), `${v * 50} ms`]), value: "1" }); b.range("bits", { label: "Bits per count", min: 1, max: 4, step: 1, value: 4, fmt: (v) => `${v}, up to ${2 ** v - 1}`, color: C.butter });
    b.range("n", { label: "Electrodes, the best ones first", min: 4, max: 96, step: 1, value: 96, color: C.aqua }); b.range("err", { label: "Bits that arrive wrong", min: 1e-5, max: 0.2, step: 1e-5, value: 1e-5, log: true, fmt: (v) => (v <= 1.01e-5 ? "none" : `1 in ${num(Math.round(1 / v >= 100 ? Math.round(1 / v / 10) * 10 : 1 / v))}`), color: C.red }); b.button("Other reaches", () => { from += SHOW; }, "is-main"); b.button("Wipe the dots", () => { tried = [r]; });
    const o1 = b.out("Bits per second"), o2 = b.out("R² of the hand’s speed"), o3 = b.out("In a day");
    const show = () => { const off = b.v.what !== "count"; ["wait", "bits"].forEach((k) => { b.ctl[k].el.style.opacity = off ? 0.4 : 1; }); b.ctl.err.el.style.opacity = b.v.what === "raw" ? 0.4 : 1; };
    b.onchange(() => { run(); show(); const v = b.v; if (v.what === "bit" && v.n === 96 && !r.err) b.done("one"); if (r.rate <= 1000 && r.r2 >= 0.5) b.done("thousand"); if (r.err && r.r2 < best / 2 && v.n >= 48) b.done("wrong"); if (v.what === "count" && v.wait === "6") b.done("late"); }); b.reset(() => { tried = []; from = 0; run(); show(); }); run(); show();
    b.draw(() => {
      const { g, W } = c, sm = W < 620, S = sm ? Math.min(300, W - 40) : 316, x0 = sm ? (W - S) / 2 : 16, y0 = 32, X = (x) => x0 + ((x + 62) / 124) * S, Y = (y) => y0 + S - ((y + 62) / 124) * S; c.clear(); P.text(g, "each reach starts at the hand’s true place", x0, 16, { size: 10, c: C.faint }); P.rrect(g, x0, y0, S, S, 5, "rgba(240,238,233,.035)");
      for (let i = 0; i < 8; i++) for (let j = 0; j < 8; j++) P.dot(g, X((i - 3.5) * 15), Y((j - 3.5) * 15), 1.3, "rgba(240,238,233,.2)"); const all = w.go.filter((q) => q.from > r.cut + 2 && q.to + 4 < w.n), list = P.range(SHOW, (k) => all[(from + k) % all.length]); g.save(); g.beginPath(); g.rect(x0, y0, S, S); g.clip();
      list.forEach((q) => { P.seg(g, X(q.a[0]), Y(q.a[1]), X(q.b[0]), Y(q.b[1]), "rgba(240,238,233,.45)", 1); P.dot(g, X(q.a[0]), Y(q.a[1]), 2.4, "rgba(240,238,233,.7)"); }); list.forEach((q) => { let x = q.a[0], y = q.a[1]; g.beginPath(); g.moveTo(X(x), Y(y)); for (let t = Math.floor(q.from); t < Math.ceil(q.to) + 2; t++) { x += r.v[0][t] * M.DT; y += r.v[1][t] * M.DT; g.lineTo(X(x), Y(y)); } g.strokeStyle = rgba(C.aqua, 0.9); g.lineWidth = 2; g.lineJoin = "round"; g.stroke(); P.dot(g, X(x), Y(y), 2.6, C.aqua); }); g.restore();
      const bx = sm ? 46 : x0 + S + 58, K = P.axes(g, { box: [bx, sm ? y0 + S + 34 : 32, W - bx - 18, sm ? 188 : 280], x: [30, 1e8], y: [0, 0.7], logx: true, xt: [[100, "100"], [1e4, "10,000"], [1e6, "1 million"], [1e8, ""]], yt: [[0, "0"], [0.2, "0.2"], [0.4, "0.4"], [0.6, "0.6"]], xl: "bits per second, all electrodes together", yl: "R²" }); P.seg(g, K.X(1000), K.by, K.X(1000), K.by + K.bh, "rgba(243,211,107,.35)", 1, [3, 4]); P.text(g, "1,000", K.X(1000) + 4, K.by + 9, { size: 9.5, c: C.butter });
      const good = tried.filter((q) => !q.err).sort((p, q) => p.rate - q.rate); let top = 0; const line = [[], []]; good.forEach((q) => { if (q.r2 > top) { if (line[0].length) { line[0].push(q.rate); line[1].push(top); } top = q.r2; line[0].push(q.rate); line[1].push(top); } }); if (line[0].length) { line[0].push(1e8); line[1].push(top); K.path(line[0], line[1], { c: "rgba(243,211,107,.45)", w: 1.4 }); } tried.forEach((q) => { if (q !== r) P.dot(g, K.X(P.clamp(q.rate, 30, 1e8)), K.Y(P.clamp(q.r2, 0, 0.7)), 3.4, q.err ? null : rgba(C.butter, 0.75), q.err ? C.red : undefined); }); P.dot(g, K.X(P.clamp(r.rate, 30, 1e8)), K.Y(P.clamp(r.r2, 0, 0.7)), 6.5, r.err ? C.red : C.butter, C.paper); P.text(g, "line: the best you got for so many bits. Hollow: with errors", K.bx + K.bw, K.by + K.bh + 45, { size: 9.5, align: "right", c: C.faint });
      const day = (r.rate * 86400) / 8; o1.set(num(r.rate), r.rate <= 1000 ? "good" : ""); o2.set(P.fmt(r.r2, 2), r.r2 >= 0.5 ? "good" : r.r2 < 0.3 ? "bad" : "warn"); o3.set(day >= 1e9 ? `${num(Math.round(day / 1e9))} <small>GB</small>` : `${num(Math.round(day / 1e6))} <small>MB</small>`);
      b.say(r.err > 0 && r.r2 < best * 0.6 ? "Every wrong bit is a spike that never happened, or a missing one." : r.err > 0 && r.r2 > best * 0.93 ? "A few wrong bits. The decoder doesn’t notice." : r.what === "raw" ? (b.v.err > 1.01e-5 ? "Wrong bits only touch spikes and counts here. Choose one of those first." : `${num(Math.round(r.rate / 1e6))} million bits per second. The decoder looks for spikes in them, and ignores the rest.`) : r.what === "bit" ? (b.v.n === 96 && !r.err ? "480 times fewer bits, and the decoder does exactly the same." : "One bit per millisecond and electrode.") : b.v.wait === "6" ? "Too late. While the implant counts, the hand has already moved on." : b.v.wait === "4" ? "Few bits, but the answer comes late, and half of a reach is over." : b.v.bits === 1 ? "One bit can only say that something happened. Busy electrodes always say yes." : b.v.n < 12 ? "Too few voices left." : r.rate <= 1000 && r.r2 >= 0.5 ? "A thousand bits per second. That’s 46,000 times less than what you started with." : r.r2 > best * 0.96 ? "Nothing is lost yet. Go on." : "Something is lost now. Is it worth the bits?");
    });
  });
})();
