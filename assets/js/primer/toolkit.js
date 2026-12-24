/* Chapter 11 — Toolkit: a whole pipeline to build and break, and packets that arrive late */
(function () {
  "use strict";
  const P = window.Primer, C = P.C, TAU = Math.PI * 2;
  const M = (P.models = P.models || {});
  const rgba = (hex, a) => { const n = parseInt(hex.slice(1), 16); return `rgba(${n >> 16},${(n >> 8) & 255},${n & 255},${a})`; }, pct = (v) => P.fmt(v * 100, 0) + "%";

  /* ------------------------------------------------------------ 11.1 the whole loop
     Five electrodes (one over the hand area, four around it), simulated at 500 Hz. A person switches between resting and acting. Everything after that
     (sampling, filters, features, decoder, device) is really computed, and scored on minutes it wasn't trained on. */
  const RATE = 500, STEP = 0.05, TRAIN = 120;
  const CH = [["C3", -0.4, 0], ["F3", -0.33, 0.4], ["P3", -0.33, -0.4], ["T7", -0.8, 0], ["Cz", 0, 0]], NC = CH.length;
  const spot = (x, y, s, dx = 0, dy = 0) => CH.map(([, a, b]) => Math.exp(-((a + dx - x) ** 2 + (b + dy - y) ** 2) / (2 * s * s)));
  const LOCAL = [1, 0.5, 0.45, 0.25, 0.4]; // implant contacts and forearm electrodes, nearest first
  // amplitudes in microvolts
  M.KIT = {
    dry: { mu: 6.5, hg: 0.1, emg: 0, hum: 45, white: 2.2, pink: 6, drift: 70, jolt: 1 / 40, blink: 90, muscle: 3.4, ref: 9 },
    gel: { mu: 6.5, hg: 0.1, emg: 0, hum: 22, white: 0.7, pink: 3.4, drift: 22, jolt: 0, blink: 90, muscle: 1.8, ref: 9 },
    arm: { mu: 0, hg: 0, emg: 5, hum: 12, white: 1.5, pink: 3, drift: 25, jolt: 0, blink: 0, muscle: 0, ref: 2, local: true },
    implant: { mu: 40, hg: 14, emg: 0, hum: 4, white: 1.2, pink: 12, drift: 40, jolt: 0, blink: 0, muscle: 0, ref: 6, local: true }
  };
  const biquads = (sos, x) => { for (const [b0, b1, b2, a1, a2] of sos) { let z1 = 0, z2 = 0; for (let i = 0; i < x.length; i++) { const v = x[i], y = b0 * v + z1; z1 = b1 * v - a1 * y + z2; z2 = b2 * v - a2 * y; x[i] = y; } } return x; };
  M.record = (kind, moves = true, seed = 3, secs = 360) => {
    const K = M.KIT[kind], r = P.rng(seed * 101 + 7), n = secs * RATE, want = new Uint8Array(n), X = CH.map(() => new Float32Array(n)), cuts = [];
    for (let i = 0, s = 0; i < n; s = 1 - s) { const m = Math.min(n, i + Math.round((5 + 4 * r.u()) * RATE)); want.fill(s, i, m); cuts.push([i, m, s]); i = m; }
    const unit = (x) => { let q = 0; for (let i = 0; i < n; i++) q += x[i] * x[i]; q = 1 / Math.sqrt(q / n); for (let i = 0; i < n; i++) x[i] *= q; return x; };
    const white = () => { const x = new Float32Array(n); for (let i = 0; i < n; i++) x[i] = r.n(); return x; };
    const act = (wait, tau) => { const y = new Float32Array(n), a = 1 / (tau * RATE), D = Math.round(wait * RATE); let v = 0; for (let i = 0; i < n; i++) { v += a * ((i >= D ? want[i - D] : 0) - v); y[i] = v; } return y; };
    const slow = (tau, sd) => { const y = new Float32Array(n), a = Math.exp(-0.04 / tau), k = sd * Math.sqrt(1 - a * a); let u = sd * r.n(), v = a * u + k * r.n(); for (let i = 0; i < n; i++) { const j = i % 20; if (i && !j) { u = v; v = a * v + k * r.n(); } y[i] = u + ((v - u) * j) / 20; } return y; };
    const tone = (f, bw) => { const x = white(), q = Math.exp((-Math.PI * bw) / RATE), c = 2 * q * Math.cos((TAU * f) / RATE); let y1 = 0, y2 = 0; for (let i = 0; i < n; i++) { const y = c * y1 - q * q * y2 + x[i]; y2 = y1; y1 = y; x[i] = y; } return unit(x); };
    const band = (lo, hi) => unit(biquads(P.butter("high", 4, lo, RATE).concat(P.butter("low", 4, hi, RATE)), white()));
    const put = (x, w, amp) => { for (let c = 0; c < NC; c++) { const k = amp * w[c]; if (k < 0.01 * amp) continue; const y = X[c]; for (let i = 0; i < n; i++) y[i] += k * x[i]; } };
    const times = (x, f) => { for (let i = 0; i < n; i++) x[i] *= f(i); return x; };
    const dx = 0.07 * r.n(), dy = 0.07 * r.n(), day = () => Math.exp(0.3 * r.n()), here = K.local ? LOCAL.map((v) => v * Math.exp(0.12 * r.n())) : spot(-0.4, 0, 0.3, dx, dy); // the cap and the person differ from day to day
    if (K.mu) { // the rhythm over the hand area shrinks while the person acts; it takes a moment to do so
      const e = act(0.35, 0.25), s = slow(3, 0.22), s2 = slow(3, 0.28);
      put(times(tone(10.5, 2.5), (i) => Math.exp(s[i]) * (1 - 0.5 * e[i])), here, K.mu * (K.local ? day() : 1)); put(times(tone(21, 5), (i) => 1 - 0.5 * e[i]), here, K.mu * 0.35);
      if (!K.local) { put(times(tone(11, 2.5), (i) => Math.exp(s2[i]) * (1 - 0.12 * e[i])), spot(0.4, 0, 0.3, dx, dy), K.mu * 0.85 * day()); const a = slow(4, 0.5); put(times(tone(10, 2), (i) => Math.exp(a[i])), spot(0, -0.8, 0.42, dx, dy), 13 * day()); }
      const h = act(0.08, 0.05); put(times(band(70, 110), (i) => 0.35 + 1.05 * h[i]), here, K.hg); // fast activity of the cells right below
    }
    if (K.emg) { const e = act(0.05, 0.03); put(times(band(20, 150), (i) => 1 + (moves ? 13 * e[i] : 0)), LOCAL, K.emg); }
    if (K.ref) { const x = band(6, 34); put(x, CH.map(() => 1), K.ref * day()); } // whatever the reference electrode picks up lands on all of them
    if (K.blink) { const w = spot(0, 1.15, 0.5); let t = 1; const x = new Float32Array(n); while (t < secs - 1) { const i0 = Math.round(t * RATE), m = Math.round((0.25 + 0.15 * r.u()) * RATE); for (let j = 0; j < m; j++) x[i0 + j] += Math.sin((Math.PI * j) / m) ** 2; t += 1.2 + 5 * r.u(); } put(x, w, K.blink); }
    const hiss = white(), mus = K.muscle ? band(20, 150) : null; // broadband noise: one long strip, read seconds apart by each electrode
    for (let c = 0; c < NC; c++) {
      const y = X[c], pk = P.pink(n, r), h = slow(1.5, 0.35), dr = slow(2.5, K.drift), hum = K.hum * (0.55 + 0.9 * r.u()), ph = TAU * r.u() * 0.15, off = Math.floor((n / NC) * c + 1000 * r.u()), mg = K.muscle ? slow(1.2, 0.7) : null, ma = K.muscle * (c === 3 ? 2 : 1);
      for (let i = 0; i < n; i++) { const j = (i + off) % n; y[i] += K.pink * pk[i] + K.white * hiss[j] + dr[i] + hum * Math.max(0, 1 + h[i]) * Math.sin((TAU * 60 * i) / RATE + ph) + (mus ? ma * Math.exp(mg[i] - 0.25) * mus[j] : 0); }
      if (K.jolt) for (let t = 2 * r.u(); t < secs - 2; t += -Math.log(1 - r.u()) / K.jolt) { const i0 = Math.round(t * RATE), amp = (40 + 90 * r.u()) * (r.u() < 0.5 ? -1 : 1), tau = 0.1 + 0.25 * r.u(); for (let j = 0; j < 2 * RATE && i0 + j < n; j++) y[i0 + j] += amp * Math.exp(-j / (tau * RATE)) * (1 + 0.5 * Math.sin((TAU * 7 * j) / RATE)); }
    }
    return { n, secs, want, X, cuts, kind };
  };

  // stages 1 to 3: sample, compare with the neighbors, filter. Only the main electrode goes on to the decoder
  M.front = (S, { fs, space, filt }) => {
    const k = RATE / fs, n = Math.floor(S.n / k), raw = new Float32Array(n), y = new Float32Array(n), top = fs / 2; let empty = false;
    for (let i = 0; i < n; i++) { const X = S.X, j = i * k; raw[i] = X[0][j]; y[i] = space === "near" ? raw[i] - (X[1][j] + X[2][j] + X[3][j] + X[4][j]) / 4 : raw[i]; }
    if (filt !== "none") { const [lo, hi] = filt === "low" ? [8, 30] : [70, 110]; if (lo >= top) { empty = true; y.fill(0); } else biquads(P.butter("high", 4, lo, fs).concat(hi < 0.95 * top ? P.butter("low", 4, hi, fs) : []), y); }
    const s1 = new Float64Array(n + 1), s2 = new Float64Array(n + 1); for (let i = 0; i < n; i++) { s1[i + 1] = s1[i] + y[i]; s2[i + 1] = s2[i] + y[i] * y[i]; }
    return { fs, n, raw, y, s1, s2, empty };
  };
  // stage 4: one number from the window that ends now; "clean" marks windows inside one stretch
  const features = (S, F, { feat, win }) => {
    const { fs, n, s1, s2 } = F, L = Math.max(2, Math.round(win * fs)), T = Math.floor(S.secs / STEP), wantAt = (i) => S.want[Math.min(S.n - 1, Math.max(0, Math.round(i * STEP * RATE) - 1))];
    const f = P.range(T + 1, (i) => { const e = Math.min(n, Math.round(i * STEP * fs)), a = e - L; if (a < 0) return null; const m = (s1[e] - s1[a]) / L; return feat === "volt" ? m : Math.log10(Math.max(1e-4, (s2[e] - s2[a]) / L - m * m)); });
    const clean = new Uint8Array(T + 1); // the body gets 0.6 s to follow the intention
    for (const [a, z] of S.cuts) for (let i = Math.ceil((a / RATE + win + 0.6) / STEP); i <= Math.floor(z / RATE / STEP) && i <= T; i++) if (f[i] !== null) clean[i] = 1;
    return { f, clean, T, wantAt };
  };
  // stages 5 and 6: decoder and device. Trained on the first two minutes of S0, scored on what comes after them in S
  M.back = (S, F, q, S0 = S, F0 = F) => {
    const { f, clean, T, wantAt } = features(S, F, q), A = S0 === S ? { f, clean, wantAt } : features(S0, F0, q), t0 = Math.round(TRAIN / STEP), G = [[], []];
    for (let i = 1; i < t0; i++) if (A.clean[i]) G[A.wantAt(i)].push(A.f[i]);
    // linear discriminant for one number: a threshold halfway between the two averages, and how steeply to trust it
    const ma = P.mean(G[0]), mb = P.mean(G[1]); let v2 = 0; G.forEach((g, k) => g.forEach((x) => { v2 += (x - (k ? mb : ma)) ** 2; })); const w = (mb - ma) / Math.max(1e-9, v2 / (G[0].length + G[1].length)), c = (-w * (ma + mb)) / 2, need = Math.round(q.hold / STEP), prob = new Float32Array(T + 1), state = new Uint8Array(T + 1), hit = [0, 0], all = [0, 0], late = [], slips = []; let st = 0, run = 0, open = null;
    for (let i = 1; i <= T; i++) {
      const z = f[i] === null ? 0 : c + w * f[i]; prob[i] = 1 / (1 + Math.exp(-z)); const d = z > 0 ? 1 : 0, now = wantAt(i);
      if (i > t0 && clean[i]) { all[now]++; if (d === now) hit[now]++; }
      const was = st; if (d !== st) { if (++run > need) { st = d; run = 0; } } else run = 0; state[i] = st;
      if (i <= t0 + 1) continue; if (now !== wantAt(i - 1)) { if (open !== null) late.push(Infinity); open = st === now ? null : i - 1; }
      if (st !== was) { if (st !== now) slips.push(i); else if (open !== null) { late.push((i - open) * STEP); open = null; } }
    }
    late.sort((a, b) => a - b); return { f, w, c, prob, state, T, right: (hit[0] / all[0] + hit[1] / all[1]) / 2, delay: late.length ? late[late.length >> 1] : Infinity, slips, wantAt, t0 };
  };

  const WHO = {
    spell: { name: "A speller", who: "For someone with ALS who can’t move, and who doesn’t want surgery.", moves: false, right: 0.88, delay: 4, kits: ["dry", "gel", "arm"], wear: "no surgery" },
    game: { name: "A game", who: "For your friends, who’ll give it five minutes before they walk off.", moves: true, right: 0.9, delay: 0.3, kits: ["dry", "arm"], wear: "on in five minutes" },
    hand: { name: "A robotic hand", who: "For someone whose arm is paralyzed. They’re open to surgery, and they’d like to drink coffee.", moves: false, slips: 0, delay: 0.8, kits: ["dry", "gel", "arm", "implant"], wear: "worth it to them" }
  };
  const WEAR = { dry: "Quick to put on, never sits still", gel: "Someone else puts it on, gel in the hair", arm: "On in a minute", implant: "An operation on the brain" }, SPOT = { dry: "electrode C3", gel: "electrode C3", arm: "the forearm electrode", implant: "contact 1" };

  P.sim("pipeline", (b) => {
    const bank = {}, fronts = {}, layer = document.createElement("canvas"), lg = layer.getContext("2d"); let S, F, R, from = 0, cur = 6.4, dirty = true, best = 0, last = "";
    b.layout("stack");
    const span = () => (s.W < 560 ? 9 : 16);
    const s = b.canvas({ h: (w) => (w < 560 ? 500 : 480), label: "Sixteen seconds of the test session, step by step: what the person wants, the raw signal, the filtered signal, its strength, the decoder’s guess and what the device does", drag: (x) => { b.setPlaying && b.playing && b.setPlaying(false); cur = P.clamp((x - 16) / wide(), 0, 1) * span(); }, keys: (e) => { const d = { ArrowRight: 0.25, ArrowLeft: -0.25 }[e.key]; if (!d) return false; if (b.playing) b.setPlaying(false); cur = P.clamp(cur + d, 0, span()); } });
    const wide = () => s.W - 32 - (s.W < 560 ? 0 : 132);
    b.legend([[C.butter, "What the person wants"], [C.lav, "The window the decoder sees"], [C.aqua, "Device is right"], [C.coral, "Wrong or late"]]);
    const o1 = b.out("Right"), o2 = b.out("Delay"), o3 = b.out("Slips in 4 minutes"), o4 = b.out("To wear it"), o5 = b.out("What the project needs", { wide: true });
    b.choice("who", { label: "What are you building?", options: Object.entries(WHO).map(([k, v]) => [k, v.name]), value: "spell" });
    b.group("1 · Pick it up"); b.choice("kit", { label: "Sensor", options: [["dry", "dry cap"], ["gel", "gel cap"], ["arm", "forearm muscle"], ["implant", "implant"]], value: "gel" }); b.choice("fs", { label: "Samples per second", options: [[50, "50"], [125, "125"], [250, "250"], [500, "500"]], value: 250 });
    b.group("2 · Clean it up"); b.choice("space", { label: "Compare it with", options: [["ear", "one ear"], ["near", "its neighbors"]], value: "ear" }); b.choice("filt", { label: "Keep", options: [["none", "everything"], ["low", "8–30 Hz"], ["high", "70–110 Hz"]], value: "low" }); b.choice("feat", { label: "Measure its", options: [["volt", "average voltage"], ["pow", "strength"]], value: "pow" });
    b.group("3 · Decide and act"); b.range("win", { label: "Window", min: 0.1, max: 4, step: 0.1, value: 1, unit: "s", color: C.lav }); b.range("hold", { label: "Wait until it’s been sure for", min: 0, max: 1, step: 0.05, value: 0, fmt: (v) => (v ? P.fmt(v, 2) + "\u202fs" : "no wait"), color: C.aqua }); b.choice("cal", { label: "Decoder trained", options: [["now", "just now"], ["old", "yesterday"]], value: "now" });
    const rec = (seed) => { const v = b.v, m = v.kit !== "arm" || WHO[v.who].moves, k = `${v.kit}|${m}|${seed}`; return (bank[k] = bank[k] || M.record(v.kit, m, seed)); };
    const front = (Z, seed) => { const v = b.v, k = `${v.kit}|${v.kit !== "arm" || WHO[v.who].moves}|${seed}|${v.fs}|${v.space}|${v.filt}`; if (fronts.k !== k && fronts.k2 !== k) { fronts.k2 = fronts.k; fronts.v2 = fronts.v; fronts.k = k; fronts.v = M.front(Z, { fs: Number(v.fs), space: v.space, filt: v.filt }); } return fronts.k === k ? fronts.v : fronts.v2; };
    const go = () => {
      const v = b.v, q = { feat: v.feat, win: v.win, hold: v.hold }; S = rec(6); F = front(S, 6); if (v.cal === "old") { const O = rec(11); R = M.back(S, F, q, O, front(O, 11)); } else R = M.back(S, F, q);
      const c = S.cuts.find(([a, , k]) => k === 1 && a / RATE > TRAIN + 20); from = c[0] / RATE - 3; dirty = true;
    };
    const met = () => { const W = WHO[b.v.who], v = b.v; return { ok: [W.right ? [R.right >= W.right, `${pct(W.right)} right`] : [R.slips.length === 0 && R.delay < 9, "not one slip"], [R.delay <= W.delay + 1e-6, `reacts within ${P.fmt(W.delay, W.delay < 1 ? 1 : 0)} s`], [W.kits.includes(v.kit), W.wear]] }; };
    b.onchange((id) => { if (id === "reset") { cur = 6.4; best = 0; last = ""; } const was = R ? R.right : 0; go(); if (id !== "reset" && id !== "preset" && id !== "who" && was >= 0.7 && R.right <= 0.58) b.done("break"); });
    b.loop((dt) => { cur += dt; if (cur > span() + 0.6) cur = 0; });
    const rows = () => { const sm = s.W < 560, H = s.H - 26, a = sm ? [24, 82, 82, 58, 58, 24] : [24, 78, 78, 58, 58, 24], gap = (H - 18 - P.sum(a)) / 5; let y = 26; return a.map((h) => { const o = [y, h]; y += h + gap; return o; }); };
    const paint = () => { // everything that doesn't move
      const { W, H } = s, d = Math.min(2, window.devicePixelRatio || 1); layer.width = W * d; layer.height = H * d; const g = lg; g.setTransform(d, 0, 0, d, 0, 0); g.clearRect(0, 0, W, H);
      const v = b.v, sp = span(), w = wide(), X = (t) => 16 + ((t - from) / sp) * w, r = rows(), lab = (k, t) => P.text(g, t, 16, r[k][0] - 9, { size: 10, c: C.dim }), i0 = Math.round(from / STEP), i1 = Math.round((from + sp) / STEP), small = W < 560;
      const blocks = (k, on, col, line) => { let a = null; for (let i = i0; i <= i1 + 1; i++) { const o = i <= i1 && on(i); if (o && a === null) a = i; if (!o && a !== null) { const x0 = X((a - 1) * STEP), x1 = X((i - 1) * STEP); P.rrect(g, Math.max(16, x0), r[k][0], Math.max(1.5, Math.min(16 + w, x1) - Math.max(16, x0)), r[k][1], 4, col, line); a = null; } } };
      const trace = (k, y, fs, col) => { const [y0, h] = r[k], a = Math.max(0, Math.floor(from * fs)), z = Math.min(y.length - 1, Math.ceil((from + sp) * fs)), q = []; let m = 0; for (let i = a; i <= z; i++) m += y[i]; m /= z - a + 1; for (let i = a; i <= z; i += 3) q.push(Math.abs(y[i] - m)); q.sort((u, t) => u - t); const top = Math.max(0.5, q[Math.floor(q.length * 0.985)] * 1.25), c = y0 + h / 2; g.save(); g.beginPath(); g.rect(16, y0, w, h); g.clip(); g.beginPath(); for (let i = a; i <= z; i++) { const x = X(i / fs), t = c - ((y[i] - m) / top) * (h / 2); i > a ? g.lineTo(x, t) : g.moveTo(x, t); } g.strokeStyle = col; g.lineWidth = 1; g.lineJoin = "round"; g.stroke(); g.restore(); P.text(g, `±${top < 10 ? P.fmt(top, 0) : Math.round(top / 5) * 5} µV`, 16 + w, y0 - 9, { size: 10, c: C.faint, align: "right" }); };
      lab(0, "The person wants to act"); blocks(0, (i) => R.wantAt(i), rgba(C.butter, 0.85)); lab(1, small ? "The raw signal" : `What ${SPOT[v.kit]} picks up, ${v.fs} samples a second`); trace(1, F.raw, F.fs, rgba(C.paper, 0.75)); lab(2, small ? "Cleaned up" : "After comparing and filtering"); trace(2, F.y, F.fs, C.soft);
      const curve = (k, val, lo, hi, col) => { const [y0, h] = r[k]; g.beginPath(); let on = false; for (let i = i0; i <= i1; i++) { const u = val(i); if (u === null) continue; const x = X(i * STEP), y = y0 + h - P.clamp((u - lo) / (hi - lo), 0, 1) * h; on ? g.lineTo(x, y) : g.moveTo(x, y); on = true; } g.strokeStyle = col; g.lineWidth = 1.8; g.lineJoin = "round"; g.stroke(); };
      const u = []; for (let i = i0; i <= i1; i++) if (R.f[i] !== null) u.push(R.f[i]); const lo = Math.min(...u), hi = Math.max(...u), pad = Math.max((hi - lo) * 0.08, 0.05); lab(3, v.feat === "pow" ? "Its strength in the window" : "Its average in the window"); curve(3, (i) => R.f[i], lo - pad, hi + pad, C.lav); P.seg(g, 16, r[3][0] + r[3][1], 16 + w, r[3][0] + r[3][1], C.grid);
      lab(4, small ? "Decoder: acting?" : "The decoder: how likely is it that they’re acting?"); const ym = r[4][0] + r[4][1] / 2; P.seg(g, 16, ym, 16 + w, ym, C.axis, 1, [3, 4]); P.text(g, "50%", 16 + w, r[4][0] - 9, { size: 10, c: C.faint, align: "right" }); curve(4, (i) => R.prob[i], 0, 1, C.paper);
      lab(5, "The device"); P.rrect(g, 16, r[5][0], w, r[5][1], 4, "rgba(240,238,233,.05)"); blocks(5, (i) => R.state[i] && R.wantAt(i), C.aqua); blocks(5, (i) => R.state[i] && !R.wantAt(i), C.coral); blocks(5, (i) => !R.state[i] && R.wantAt(i), rgba(C.coral, 0.16), rgba(C.coral, 0.6));
      dirty = false;
    };
    const device = (g, x, y, on, good) => {
      const c = good ? C.aqua : C.coral, k = b.v.who; g.save(); g.lineCap = "round"; g.lineWidth = 7; g.strokeStyle = c;
      if (k === "hand") { const a = on ? 17 : 34; for (const q of [-1, 1]) { g.beginPath(); g.moveTo(x + q * 12, y - 52); g.lineTo(x + q * a, y - 26); g.lineTo(x + q * (a - 1), y + 8); g.stroke(); } const f = on ? 0 : 40; g.beginPath(); g.moveTo(x - 12, y - 18 + f); g.lineTo(x + 12, y - 18 + f); g.lineTo(x + 9, y + 12 + f); g.lineTo(x - 9, y + 12 + f); g.closePath(); g.fillStyle = C.paper; g.fill(); }
      else if (k === "game") { P.seg(g, x - 46, y + 34, x + 46, y + 34, C.axis, 1.5); P.rrect(g, x - 9, y + 14, 18, 20, 3, "rgba(240,238,233,.22)"); P.dot(g, x, y + (on ? -26 : 0), 12, c); }
      else { P.rrect(g, x - 36, y - 38, 72, 72, 12, on ? c : "rgba(240,238,233,.04)", on ? null : good ? C.axis : c, 1.5); P.text(g, "H", x, y + 1, { size: 40, w: 400, font: "display", align: "center", c: on ? C.deep : C.dim }); }
      g.restore(); P.text(g, { hand: on ? "closed" : "open", game: on ? "jump" : "run", spell: on ? "select" : "wait" }[k], x, y + 66, { align: "center", size: 11, c });
    };
    b.draw(() => {
      if (!R) go(); const { g, W, H } = s, v = b.v, sp = span(); if (dirty || layer.width !== W * Math.min(2, window.devicePixelRatio || 1)) paint(); s.clear();
      const w = wide(), t = Math.min(cur, sp), x = 16 + (t / sp) * w, r = rows(), i = Math.min(R.T, Math.floor((from + t) / STEP + 1e-6));
      g.save(); g.globalAlpha = 0.34; g.drawImage(layer, 0, 0, W, H); g.globalAlpha = 1; g.beginPath(); g.rect(0, 0, x, H); g.rect(16 + w, 0, W, H); g.clip(); g.clearRect(0, 0, x, H); g.drawImage(layer, 0, 0, W, H); g.restore();
      const xw = Math.max(16, x - (v.win / sp) * w); P.rrect(g, xw, r[1][0] - 1, x - xw, r[2][0] + r[2][1] - r[1][0] + 2, 4, rgba(C.lav, 0.13), rgba(C.lav, 0.55)); P.seg(g, x, r[0][0] - 4, x, r[5][0] + r[5][1] + 4, C.paper, 1.2);
      if (R.f[i] !== null) { const hi = r[4][0] + r[4][1] * (1 - R.prob[i]); P.dot(g, x, hi, 4.5, C.paper); }
      if (W >= 560) { const on = R.state[i], good = on === R.wantAt(i); P.text(g, "the device", W - 66, H / 2 - 88, { align: "center", size: 10, c: C.faint }); device(g, W - 66, H / 2 - 10, on, good); }
      P.text(g, "0 s", 16, H - 8, { size: 10, c: C.faint }); P.text(g, `${sp} s`, 16 + w, H - 8, { size: 10, c: C.faint, align: "right" });
      const m = met(), all = m.ok.every(([o]) => o), scalp = v.kit === "dry" || v.kit === "gel", mute = v.kit === "arm" && !WHO[v.who].moves;
      o1.set(pct(R.right), R.right >= 0.8 ? "good" : R.right < 0.6 ? "bad" : ""); o2.set(R.delay < 9 ? P.fmt(R.delay, 2) + " s" : "never", R.delay <= WHO[v.who].delay ? "good" : "bad"); o3.set(R.slips.length.toLocaleString("en-US"), R.slips.length === 0 && R.delay < 9 ? "good" : R.slips.length > 60 ? "bad" : ""); o4.set(`<small>${mute ? "On in a minute, but there’s nothing to pick up" : WEAR[v.kit]}</small>`); o5.set(m.ok.map(([o, l]) => `<span style="display:block;font-size:14.5px;line-height:1.6;color:${o ? C.aqua : C.coral}">${o ? "✓" : "✗"} ${l}</span>`).join("") + `<small>${WHO[v.who].who}</small>`);
      if (all) b.done(v.who);
      b.say(F.empty ? `At ${v.fs} samples per second you can’t see anything above ${P.fmt(v.fs / 2, v.fs % 2 ? 1 : 0)} Hz. The filter is keeping a band that isn’t there.`
        : mute ? "The intention is there, but it never reaches the arm. No muscle activity, no signal."
        : v.feat === "volt" ? "A rhythm swings up as often as down, so its average is always near zero. Everything after this step is guessing."
        : v.fs == 50 && scalp && v.filt !== "none" ? "Sampled 50 times a second, 60 Hz hum turns into a slow 10 Hz wave, right on top of the rhythm you’re after. No later step can take it out."
        : v.filt === "none" && scalp ? "Drifts, blinks and hum are far bigger than the rhythm. Without a filter, the decoder is measuring them."
        : v.filt === "high" && scalp ? "On the scalp this band is mostly muscle. The part you want barely makes it through the skull."
        : all ? { spell: "That’s a speller. It’s slow and it makes mistakes, but it works for someone who has no other way, and it comes off at night.", game: "The best game controller here doesn’t read the brain at all. If a muscle will do, use the muscle.", hand: "Not one slip in four minutes. That took a signal from inside the head, and somebody had to decide that it was worth an operation." }[v.who]
        : v.cal === "old" && R.right < 0.8 ? "Yesterday’s decoder, today’s cap. The electrodes sit a little differently and the person is a little more tired, so the old threshold no longer fits."
        : v.win < 0.5 && v.filt === "low" && v.kit !== "arm" ? `A ${P.fmt(v.win, 1)}-second window holds ${v.win < 0.25 ? "one or two" : "a few"} swings of a 10 Hz rhythm. That’s too little to tell strong from weak.`
        : R.delay > WHO[v.who].delay ? "Careful, and too slow for this. A longer window and more waiting both cost time."
        : R.slips.length && WHO[v.who].slips === 0 ? `It’s right most of the time. For a cup of coffee, most isn’t enough: ${R.slips.length} ${R.slips.length === 1 ? "slip" : "slips"} in four minutes.`
        : !WHO[v.who].kits.includes(v.kit) ? { game: v.kit === "implant" ? "Nobody has brain surgery for a game night." : "It works, but your friends left while you were still filling the cap with gel.", spell: "It would work. But they told you they don’t want surgery.", hand: "" }[v.who]
        : v.kit === "dry" ? "Dry electrodes pick up more hum and shift with every movement. This cap is quick to put on, and it pays for that here."
        : v.fs == 125 && scalp ? "Muscle noise above 62.5 Hz can’t be shown at 125 samples per second, so it folds down into your band. Compare with 250."
        : v.space === "ear" && scalp ? "Whatever the ear electrode picks up lands on every channel. Try comparing it with its neighbors instead." : "The chain works. Now look at what this project still needs.");
    });
  });

  /* ------------------------------------------------------------ 11.2 packets that arrive late (milliseconds; illustrative numbers) */
  M.LINK = { cable: [2, 0.4, 0, 0], radio: [8, 5, 0.02, 50], crowd: [10, 13, 0.07, 110] };
  M.packets = (link, seed = 1, n = 3000, every = 20) => { const [base, jit, p, big] = M.LINK[link], r = P.rng(seed * 31 + 5), sent = [], got = []; let prev = 0; for (let i = 0; i < n; i++) { const t = i * every, d = base - jit * Math.log(1 - r.u()) + (r.u() < p ? big * (0.4 + 0.6 * r.u()) : 0); prev = Math.max(prev, t + d); sent.push(t); got.push(prev); } return { sent, got }; };
  P.sim("late", (b) => {
    let D, k = 40; const s = b.canvas({ h: (w) => (w < 560 ? 300 : 290), label: "Packets of samples sent at even intervals, arriving at uneven ones, and used at even ones again" }); b.legend([[C.aqua, "Arrived in time"], [C.coral, "Too late: a gap in your signal"]]);
    const o1 = b.out("Too late"), o2 = b.out("Delay you pay"), o3 = b.out("Clock error without time stamps");
    b.choice("link", { label: "Between headset and laptop", options: [["cable", "cable"], ["radio", "radio, quiet room"], ["crowd", "radio, crowded room"]], value: "crowd" }); b.range("buf", { label: "Buffer", min: 5, max: 200, step: 5, value: 30, unit: "ms", color: C.butter, hint: "How long you wait before you use a sample" }); b.button("Another second", () => { k = (k + 50) % 2900; }, "is-main");
    const go = () => { D = M.packets(b.v.link); }; go(); b.onchange((id) => { if (id === "reset") k = 40; go(); }); b.reset(() => { k = 40; });
    b.draw(() => {
      const { g, W, H } = s, small = W < 560, m = small ? 24 : 46, x0 = 18, w = W - 36, T0 = k * 20, sp = m * 20, X = (t) => x0 + ((t - T0) / sp) * w, y = [44, H / 2 - 4, H - 48], B = b.v.buf; s.clear();
      const bad = D.got.filter((v, i) => v > D.sent[i] + B).length / D.got.length, lag = D.got.map((v, i) => v - D.sent[i]);
      P.text(g, "Measured, every 20 ms", x0, y[0] - 22, { size: 10.5 }); P.text(g, "Arrives", x0, y[1] - 17, { size: 10.5, halo: C.deep }); P.text(g, `Used, ${B} ms after it was measured`, x0, y[2] + 25, { size: 10.5 }); y.forEach((q) => P.seg(g, x0, q, x0 + w, q, C.grid)); g.save(); g.beginPath(); g.rect(x0 - 4, 0, w + 8, H); g.clip();
      for (let i = Math.max(0, k - 12); i < k + m && i < D.sent.length; i++) { const late = D.got[i] > D.sent[i] + B, c = late ? C.coral : C.aqua; P.seg(g, X(D.sent[i]), y[0], X(D.got[i]), y[1], rgba(c, 0.5), 1.1); if (!late) P.seg(g, X(D.got[i]), y[1], X(D.sent[i] + B), y[2], rgba(c, 0.28), 1.1); P.dot(g, X(D.sent[i]), y[0], 3, C.paper); P.dot(g, X(D.got[i]), y[1], 3, c); const q = X(D.sent[i] + B), u = (w / sp) * 20 - 2; late ? P.rrect(g, q - u / 2, y[2] - 9, u, 18, 2, rgba(C.coral, 0.2), C.coral) : P.rrect(g, q - u / 2, y[2] - 9, u, 18, 2, C.aqua); }
      g.restore(); o1.set(P.fmt(bad * 100, bad < 0.1 ? 1 : 0) + "%", bad < 0.01 ? "good" : bad > 0.05 ? "bad" : ""); o2.set(`${B} ms`); o3.set(`±${P.fmt(P.sd(lag), P.sd(lag) < 2 ? 1 : 0)} ms`);
      if (bad < 0.01) { if (b.v.link === "crowd") b.done("crowd"); if (B <= 10) b.done("cable"); }
      b.say(bad >= 0.01 ? "The missing pieces were measured fine. They just weren’t here when you needed them." : b.v.link === "crowd" ? `Almost nothing is missing now, and everything you do comes ${B} ms later.` : B > 60 ? "No gaps, but you’re waiting for problems this link doesn’t have." : "Quick and complete. A good link needs very little buffer.");
    });
  });
})();
