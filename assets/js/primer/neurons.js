/* Chapter 1 — Neurons: membrane battery, Hodgkin–Huxley, axon race, synaptic summation, spike timing */
(function () {
  "use strict";
  const P = window.Primer, C = P.C;
  const M = (P.models = P.models || {});

  /* ------------------------------------------------ models (tested against reference code) */
  M.nernst = (out, inn, z = 1, T = 310.15) => ((8.314462 * T) / (z * 96485.332)) * Math.log(out / inn) * 1000; // mV
  M.ghk = (Ko, Ki, Nao, Nai, a, T = 310.15) => ((8.314462 * T) / 96485.332) * Math.log((Ko + a * Nao) / (Ki + a * Nai)) * 1000;

  // Hodgkin & Huxley 1952, squid axon at 6.3 °C, modern sign convention (rest = −65 mV)
  const vtrap = (x, y) => (Math.abs(x / y) < 1e-6 ? y * (1 - x / y / 2) : x / (Math.exp(x / y) - 1));
  M.hhRates = (v) => ({
    am: 0.1 * vtrap(-(v + 40), 10), bm: 4 * Math.exp(-(v + 65) / 18), ah: 0.07 * Math.exp(-(v + 65) / 20), bh: 1 / (Math.exp(-(v + 35) / 10) + 1),
    an: 0.01 * vtrap(-(v + 55), 10), bn: 0.125 * Math.exp(-(v + 65) / 80)
  });
  M.HH = class {
    constructor() { this.gNa = 120; this.gK = 36; this.gL = 0.3; this.ENa = 50; this.EK = -77; this.EL = -54.3; this.C = 1; this.rest(); }
    rest() { this.v = -65; const r = M.hhRates(-65); this.m = r.am / (r.am + r.bm); this.h = r.ah / (r.ah + r.bh); this.n = r.an / (r.an + r.bn); }
    deriv(v, m, h, n, I) { const r = M.hhRates(v); return [(I - this.gNa * m * m * m * h * (v - this.ENa) - this.gK * n * n * n * n * (v - this.EK) - this.gL * (v - this.EL)) / this.C, r.am * (1 - m) - r.bm * m, r.ah * (1 - h) - r.bh * h, r.an * (1 - n) - r.bn * n]; }
    step(dt, I) { // 4th-order Runge–Kutta, dt in ms
      const y = [this.v, this.m, this.h, this.n], k1 = this.deriv(...y, I), k2 = this.deriv(...y.map((a, i) => a + (dt / 2) * k1[i]), I), k3 = this.deriv(...y.map((a, i) => a + (dt / 2) * k2[i]), I), k4 = this.deriv(...y.map((a, i) => a + dt * k3[i]), I);
      [this.v, this.m, this.h, this.n] = y.map((a, i) => a + (dt / 6) * (k1[i] + 2 * k2[i] + 2 * k3[i] + k4[i]));
    }
    get gna() { return this.gNa * this.m ** 3 * this.h; } get gk() { return this.gK * this.n ** 4; }
  };
  M.vMyelin = (d) => 6 * d; // m/s, d = outer fiber diameter in µm (Hursh factor)
  M.vBare = (d) => Math.sqrt(d); // m/s, d in µm: 1 m/s at 1 µm, inside Gasser's 0.7–2.3 m/s for C fibers

  /* ------------------------------------------------------------ 1.1 membrane battery */
  P.sim("ghk", (b) => {
    const r = P.rng(3), Ki = 140, Nai = 10; let ions = [];
    const s = b.canvas({ h: (w) => (w < 520 ? 420 : 430), label: "A patch of cell membrane with potassium and sodium ions on each side, next to a voltmeter", resize: (st) => seed(st) });
    b.group("Outside the cell");
    b.range("Ko", { label: "Potassium outside", min: 1, max: 140, value: 5, log: true, fmt: (v) => P.fmt(v, v < 10 ? 1 : 0) + " mM", color: C.aqua, hint: "Inside stays at 140 mM" });
    b.range("Nao", { label: "Sodium outside", min: 5, max: 200, step: 1, value: 145, unit: "mM", color: C.coral, hint: "Inside stays at 10 mM" });
    b.group("The membrane");
    b.range("a", { label: "Sodium leakiness, relative to potassium", min: 0.001, max: 30, value: 0.05, log: true, fmt: (v) => (v < 1 ? P.fmt(v * 100, v < 0.1 ? 1 : 0) + "%" : P.fmt(v, 1) + "×"), color: C.butter });
    b.presets([{ label: "At rest", set: { Ko: 5, Nao: 145, a: 0.05 } }, { label: "Peak of a spike", set: { Ko: 5, Nao: 145, a: 6.2 } }, { label: "Only K⁺ gets through", set: { Ko: 5, Nao: 145, a: 0.001 } }]);
    const oV = b.out("Membrane voltage"), oK = b.out("Potassium wants"), oN = b.out("Sodium wants");
    let shown = -65, inited = false;
    function seed(st) { ions = []; const w = st.W * (st.W < 520 ? 0.6 : 0.64); for (let i = 0; i < 260; i++) ions.push({ x: 14 + r.u() * (w - 28), u: r.u(), k: i % 2, out: i % 4 < 2, i: Math.floor(i / 4), vx: 0, vy: 0, y: null }); }
    b.loop((dt) => { for (const p of ions) { p.vx = p.vx * 0.94 + r.n() * 1.5; p.vy = p.vy * 0.94 + r.n() * 1.1; p.x += p.vx * dt * 9; p.u += p.vy * dt * 0.06; if (p.u < 0.02 || p.u > 0.98) { p.vy *= -1; p.u = P.clamp(p.u, 0.02, 0.98); } } const t = M.ghk(b.v.Ko, Ki, b.v.Nao, Nai, b.v.a); shown += (t - shown) * Math.min(1, dt * 7); });
    b.draw(() => {
      const { g, W, H } = s, { Ko, Nao, a } = b.v, V = M.ghk(Ko, Ki, Nao, Nai, a), EK = M.nernst(Ko, Ki), EN = M.nernst(Nao, Nai); if (!b.playing || !inited) { shown = V; inited = true; }
      s.clear(); const w = W * (W < 520 ? 0.6 : 0.64), my = H * 0.5, th = 15;
      g.fillStyle = "rgba(133,206,209,.055)"; g.fillRect(0, 0, w, my); g.fillStyle = "rgba(240,238,233,.02)"; g.fillRect(0, my, w, H - my);
      P.text(g, "OUTSIDE", 18, 20, { size: 10.5 }); P.text(g, "INSIDE", 18, H - 18, { size: 10.5 });
      // channels: opening grows with permeability
      const ck = w * 0.32, cn = w * 0.68, wk = 9, wn = P.clamp(2 + 7 * Math.sqrt(a), 2.2, 30);
      const inCh = (x) => Math.abs(x - ck) < wk + 9 || Math.abs(x - cn) < wn + 9;
      for (let x = 7; x < w - 3; x += 9.5) { if (inCh(x)) continue; [[-th, 1], [th, -1]].forEach(([d, q]) => { P.seg(g, x - 1.7, my + d, x - 2.3, my + d + q * 12, "rgba(240,238,233,.28)", 1.1); P.seg(g, x + 1.7, my + d, x + 2.3, my + d + q * 12, "rgba(240,238,233,.28)", 1.1); P.dot(g, x, my + d, 3.6, "rgba(240,238,233,.62)"); }); }
      [[ck, wk, C.aqua, W < 520 ? "K⁺" : "K⁺ channels"], [cn, wn, C.coral, W < 520 ? "Na⁺" : "Na⁺ channels"]].forEach(([x, ww, c, l]) => { [-1, 1].forEach((q) => P.rrect(g, x + q * (ww + 4.5) - 4.5, my - th - 9, 9, th * 2 + 18, 4.5, c)); P.text(g, l, x, my - th - 24, { align: "center", c, size: 11, halo: C.deep }); });
      // ions: dots in proportion to concentration (1 dot ≈ 3 mM)
      for (const p of ions) { const conc = p.k ? (p.out ? Nao : Nai) : p.out ? Ko : Ki; if (p.i >= conc / 3 + 0.7) continue; const y = p.out ? 34 + p.u * (my - th - 82) : my + th + 18 + p.u * (H - my - th - 54), x = 14 + ((((p.x - 14) % (w - 28)) + (w - 28)) % (w - 28)); P.dot(g, x, y, 3.3, p.k ? C.coral : C.aqua); }
      // charge that builds up on each face
      const nq = Math.round(Math.abs(shown) / 9); for (let i = 0; i < nq; i++) { const x = ((i + 0.5) / nq) * w; if (inCh(x)) continue; const pos = shown > 0; P.text(g, pos ? "−" : "+", x, my - th - 9, { align: "center", size: 12, c: C.butter }); P.text(g, pos ? "+" : "−", x, my + th + 10, { align: "center", size: 12, c: C.butter }); }
      // voltmeter
      const bx = w + (W - w) * 0.5, top = 34, bot = H - 26, Y = (v) => bot - ((v + 110) / 200) * (bot - top); P.seg(g, w + 0.5, 0, w + 0.5, H, "rgba(240,238,233,.13)");
      for (let v = -100; v <= 80; v += 20) { P.seg(g, bx - (v === 0 ? 13 : 7), Y(v), bx, Y(v), v === 0 ? C.dim : C.axis); if (v % 40 === 0 || v === -100) P.text(g, String(v).replace("-", "−"), bx - 17, Y(v), { align: "right", size: 10.5 }); }
      P.seg(g, bx, top, bx, bot, C.axis); P.text(g, "mV", bx, top - 16, { align: "center", size: 10.5 });
      P.seg(g, bx, Y(EK), bx, Y(EN), "rgba(243,211,107,.5)", 5);
      [[EK, C.aqua, "K⁺"], [EN, C.coral, "Na⁺"]].forEach(([v, c, l]) => { P.seg(g, bx, Y(v), bx + 15, Y(v), c, 2.5); P.text(g, l, bx + 20, Y(v), { c, size: 12 }); });
      P.seg(g, bx - 24, Y(shown), bx + 24, Y(shown), C.paper, 3); P.dot(g, bx, Y(shown), 7, C.paper); if (W > 560) P.text(g, "Vm", bx + 31, Y(shown), { c: C.paper, size: 13, it: true, font: "display" });
      oV.set(P.fmt(V) + " mV"); oK.set(P.fmt(EK) + " mV"); oN.set((EN > 0 ? "+" : "") + P.fmt(EN) + " mV");
      if (Math.abs(V - EK) < 1 && a < 0.005) b.done("ek"); if (V > 38 && Math.abs(Ko - 5) < 0.3 && Math.abs(Nao - 145) < 2) b.done("flip"); if (V > -40 && a < 0.06 && Ko > 15) b.done("highk");
    });
  });

  /* ------------------------------------------------------------ 1.2 Hodgkin–Huxley */
  P.sim("hh", (b) => {
    const span = 90, dts = 0.05, N = span / dts, SLOW = 26; let hh = new M.HH(), buf, head, tms, pulses, spikes, above, lastPoke, best;
    const init = () => { hh = new M.HH(); buf = { v: new Float32Array(N).fill(-65), na: new Float32Array(N).fill(hh.gna), k: new Float32Array(N).fill(hh.gk), i: new Float32Array(N) }; head = 0; tms = 0; pulses = []; spikes = []; above = false; lastPoke = null; best = { miss: null, hit: null }; };
    init(); if (!P.calm) pulses.push({ t0: 14, a: 10, fired: false, judged: false }); // one poke on arrival, so there is something to see
    const s = b.canvas({ h: (w) => (w < 520 ? 420 : 470), label: "Scrolling oscilloscope traces of membrane voltage, sodium and potassium conductance, and injected current" });
    b.legend([[C.paper, "Voltage"], [C.coral, "Sodium conductance"], [C.aqua, "Potassium conductance"], [C.butter, "Injected current"]]);
    b.group("Poke it");
    b.range("amp", { label: "Poke strength", min: 1, max: 60, step: 0.5, value: 10, unit: "µA/cm²", color: C.butter, hint: "A 1 ms jolt of current" });
    b.row(); b.button("Poke", () => poke(0), "is-main"); b.button("Poke twice", () => { poke(0); poke(b.v.gap, true); }); b.endRow();
    b.range("gap", { label: "Gap between two pokes", min: 3, max: 30, step: 0.5, value: 8, unit: "ms", color: C.butter });
    b.group("Hold it");
    b.range("I", { label: "Steady current", min: 0, max: 40, step: 0.5, value: 0, unit: "µA/cm²", color: C.butter });
    b.group("Drug it");
    b.toggle("ttx", { label: "Block sodium channels (tetrodotoxin)", color: C.coral });
    b.toggle("tea", { label: "Block potassium channels (TEA)", color: C.aqua });
    const oV = b.out("Voltage now"), oR = b.out("Firing rate"), oT = b.out("Last poke");
    const poke = (d, second) => { pulses.push({ t0: tms + 0.5 + d, a: b.v.amp, second: !!second, fired: false, judged: false }); if (b.setPlaying && !b.playing) b.setPlaying(true); };
    b.reset(init);
    const advance = (ms) => {
      hh.gNa = b.v.ttx ? 0 : 120; hh.gK = b.v.tea ? 0 : 36; const n = Math.round(ms / dts);
      for (let q = 0; q < n; q++) {
        let I = b.v.I; for (const p of pulses) if (tms >= p.t0 && tms < p.t0 + 1) I += p.a;
        hh.step(dts / 2, I); hh.step(dts / 2, I); tms += dts; if (!isFinite(hh.v)) hh.rest();
        buf.v[head] = hh.v; buf.na[head] = hh.gna; buf.k[head] = hh.gk; buf.i[head] = I; head = (head + 1) % N;
        if (hh.v > 0 && !above) { above = true; spikes.push(tms); if (spikes.length > 12) spikes.shift(); for (const p of pulses) if (!p.fired && tms - p.t0 > 0 && tms - p.t0 < 9 && !pulses.some((o) => o !== p && o.t0 > p.t0 && o.t0 < tms)) p.fired = true; }
        if (hh.v < -30) above = false;
        for (const p of pulses) if (!p.judged && tms > p.t0 + 9) {
          p.judged = true; lastPoke = p; const quiet = b.v.I === 0 && !b.v.ttx && !b.v.tea;
          if (b.v.ttx && !p.fired && p.a >= 8) b.done("ttx");
          if (quiet && !p.second) { if (p.fired) best.hit = Math.min(best.hit ?? 1e9, p.a); else best.miss = Math.max(best.miss ?? 0, p.a); if (best.hit && best.miss && best.hit - best.miss <= 1 && best.hit > best.miss) b.done("thr"); }
          if (quiet && p.second && !p.fired) { const f = pulses.find((o) => !o.second && Math.abs(p.t0 - o.t0 - b.v.gap) < 0.6); if (f && f.fired) b.done("ref"); }
        }
      }
      pulses = pulses.filter((p) => tms - p.t0 < 40);
    };
    b.loop((dt) => advance(dt * SLOW));
    b.draw(() => {
      const { g, W, H } = s, L = 48, R = 14, w = W - L - R; s.clear(); const y1 = 26, free = H - y1 - 26 - 24 - 24, h1 = free * 0.62, h2 = free * 0.27, h3 = free * 0.11, y2 = y1 + h1 + 26, y3 = y2 + h2 + 24;
      const xs = P.range(N, (i) => i * dts), at = (a) => { const o = new Array(N); for (let i = 0; i < N; i++) o[i] = a[(head + i) % N]; return o; };
      const a1 = P.axes(g, { box: [L, y1, w, h1], x: [0, span], y: [-90, 60], yt: [-80, -40, 0, 40], xt: P.range(9, (i) => [i * 10, ""]), yl: "Voltage, mV" });
      P.seg(g, L, a1.Y(-65), L + w, a1.Y(-65), "rgba(240,238,233,.22)", 1, [3, 5]); P.text(g, "rest", L + 6, a1.Y(-65) + 11, { size: 10, c: C.faint });
      a1.path(xs, at(buf.v), { c: C.paper, w: 2 });
      const vNow = buf.v[(head + N - 1) % N]; P.dot(g, L + w - 1, a1.Y(P.clamp(vNow, -89, 59)), 4, C.red);
      const a2 = P.axes(g, { box: [L, y2, w, h2], x: [0, span], y: [0, 40], yt: [0, 20, 40], yl: "Conductance, mS/cm²" }); a2.path(xs, at(buf.na), { c: C.coral, w: 1.7, fill: "rgba(255,138,107,.12)" }); a2.path(xs, at(buf.k), { c: C.aqua, w: 1.7, fill: "rgba(133,206,209,.12)" });
      const cur = at(buf.i), a3 = P.axes(g, { box: [L, y3, w, h3], x: [0, span], y: [0, 62], yt: [[0, "0"]], yl: "Injected current" }); a3.path(xs, cur, { c: C.butter, w: 1.6 });
      P.text(g, "10 ms", L + w - 4, y3 + h3 + 12, { align: "right", size: 10, c: C.faint }); P.seg(g, L + w - (10 / span) * w - 44, y3 + h3 + 12, L + w - 44, y3 + h3 + 12, C.faint, 2);
      const rec = spikes.filter((t) => tms - t < 60), isi = rec.length > 1 ? (rec[rec.length - 1] - rec[0]) / (rec.length - 1) : 0, rate = isi ? 1000 / isi : 0;
      oV.set(P.fmt(vNow) + " mV"); oR.set(rate && b.v.I > 0 ? P.fmt(rate, 0) + " Hz" : "–"); oT.set(lastPoke ? (lastPoke.fired ? "Spike" : "No spike") + ` <small>${P.fmt(lastPoke.a)} µA/cm²</small>` : "–", lastPoke ? (lastPoke.fired ? "good" : "bad") : "");
      if (rec.length >= 4 && b.v.I > 0) b.done("rep");
    });
  });

  /* ------------------------------------------------------------ 1.3 axon race */
  P.sim("axon", (b) => {
    const s = b.canvas({ h: (w) => (w < 520 ? 420 : 400), label: "Two axons side by side with a spike racing along each, and their widths drawn to scale" }); let t0 = null, el = 0, fin = false;
    b.range("d", { label: "Fiber diameter", min: 0.5, max: 20, value: 10, log: true, fmt: (v) => P.fmt(v, v < 10 ? 1 : 0) + " µm" });
    b.range("len", { label: "Distance to cover", min: 0.1, max: 1, step: 0.05, value: 1, fmt: (v) => (v < 1 ? P.fmt(v * 100, 0) + " cm" : "1 m"), hint: "1 m is roughly the base of your spine to your toes" });
    b.row(); b.button("Send both spikes", () => { t0 = 0; el = 0; fin = false; b.done("race"); if (b.setPlaying && !b.playing) b.setPlaying(true); }, "is-main"); b.endRow();
    const oB = b.out("Bare axon"), oM = b.out("Myelinated"), oE = b.out("Bare width needed to keep up"); b.reset(() => { t0 = null; el = 0; });
    b.onchange((id) => { if (id !== "reset") { t0 = null; el = 0; } });
    b.loop((dt) => { if (t0 !== null && !fin) { el += dt; if (el > b.v.len / M.vBare(b.v.d) + 0.4) fin = true; } });
    b.draw(() => {
      const { g, W, H } = s, { d, len } = b.v, vb = M.vBare(d), vm = M.vMyelin(d), x0 = 24, x1 = W - 24, w = x1 - x0, tb = len / vb, tm = len / vm; s.clear();
      const lane = (y, v, my, name, T) => {
        const c = my ? C.butter : C.aqua, u = t0 === null ? 0 : P.clamp((el * v) / len, 0, 1); P.text(g, name, x0, y - 30, { size: 12, c: C.paper, font: "sans", w: 600 }); P.text(g, `${P.fmt(v, v < 10 ? 1 : 0)} m/s`, x1, y - 30, { size: 12, align: "right", c });
        P.seg(g, x0, y, x1, y, "rgba(133,206,209,.4)", 4); if (my) { const n = Math.round(w / 38), q = w / n; for (let i = 0; i < n; i++) P.rrect(g, x0 + i * q + 3, y - 8, q - 6, 16, 8, "rgba(243,211,107,.24)", "rgba(243,211,107,.75)", 1.2); }
        if (t0 !== null) { const px = x0 + u * w; const gr = g.createLinearGradient(px - 60, 0, px, 0); gr.addColorStop(0, "rgba(255,90,78,0)"); gr.addColorStop(1, "rgba(255,90,78,.9)"); g.fillStyle = gr; g.fillRect(Math.max(x0, px - 60), y - 2.5, Math.min(60, px - x0), 5); P.dot(g, px, y, 13, "rgba(255,90,78,.25)"); P.dot(g, px, y, 6, C.red); if (u >= 1) P.text(g, `${P.fmt(T * 1000, T < 0.1 ? 1 : 0)} ms`, x1, y + 25, { size: 12.5, align: "right", c: C.paper }); }
      };
      lane(64, vb, false, "Bare axon", tb); lane(144, vm, true, "Myelinated axon", tm); P.text(g, t0 === null ? "Runs in real time" : `${P.fmt(Math.min(el, tb) * 1000, 0)} ms elapsed`, x0, 169, { size: 11 });
      // cross-sections to the same scale
      const eq = vm * vm, top = 205, h = H - top - 16, R = Math.min(h / 2 - 8, W * 0.17), k = R / (eq / 2), cy = top + h / 2 + 4, cx = W * 0.62; P.seg(g, 0, top - 8, W, top - 8, "rgba(240,238,233,.13)");
      P.text(g, "SAME SPEED, SAME SCALE", x0, top + 12, { size: 10.5 }); const r1 = Math.max(0.9, (d / 2) * k);
      P.dot(g, W * 0.24, cy, r1, C.butter); P.text(g, "Myelinated", W * 0.24, cy + 24, { align: "center", size: 11.5, c: C.butter }); P.text(g, `${P.fmt(d, d < 10 ? 1 : 0)} µm`, W * 0.24, cy + 40, { align: "center", size: 11 });
      P.dot(g, cx, cy, R, "rgba(133,206,209,.2)", C.aqua); const es = eq >= 1000 ? P.fmt(eq / 1000, 1) + " mm" : P.fmt(eq, 0) + " µm"; P.text(g, "Bare", cx, cy - 9, { align: "center", size: 12, c: C.aqua }); P.text(g, es, cx, cy + 9, { align: "center", size: 12.5, c: C.paper });
      oB.set(`${P.fmt(tb * 1000, 0)} ms`, "warn"); oM.set(`${P.fmt(tm * 1000, tm < 0.1 ? 1 : 0)} ms`, "good"); oE.set(es); if (vm >= 100) b.done("fast"); if (d < 1.2 && len > 0.95 && fin) b.done("slow");
    });
  });

  /* ------------------------------------------------------------ 1.4 adding up inputs */
  // leaky integrate-and-fire neuron driven by Poisson inputs; times in ms, voltages in mV
  M.lif = (o, T, r, on) => { let v = -65, ref = 0, n = 0; const dt = 0.1, k = Math.exp(-dt / 20), pe = (o.nE * o.rE * dt) / 1000, pi = (o.nI * o.rI * dt) / 1000; for (let t = 0; t < T; t += dt) { const e = r.pois(pe), i = r.pois(pi); if (ref > 0) { ref -= dt; v = -65; } else { v = -65 + (v + 65) * k + o.wE * e - o.wI * i; if (v >= -50) { n++; if (on) on(t); v = -65; ref = 2; } } } return (n / T) * 1000; };
  P.sim("lif", (b) => {
    const T = 700, dt = 0.25, N = T / dt, nE = 80, nI = 20, wE = 0.6, wI = 1.2; let r, v, ref, V, Es, Is, out, tms, sm;
    const init = () => { r = P.rng(11); v = -65; ref = 0; V = new Float32Array(N).fill(-65); Es = []; Is = []; out = []; tms = 0; sm = 0; }; init(); let quietSince = 0, hadFire = false, eRef = null;
    const s = b.canvas({ h: 420, label: "Input spikes arriving at a neuron, its membrane voltage climbing toward threshold, and its output spikes" });
    b.legend([[C.aqua, "Excitatory inputs (80)"], [C.coral, "Inhibitory inputs (20)"], [C.paper, "Membrane voltage"], [C.red, "Output spikes"]]);
    b.range("rE", { label: "Excitatory input rate", min: 0, max: 40, step: 0.5, value: 9, unit: "Hz each", color: C.aqua });
    b.range("rI", { label: "Inhibitory input rate", min: 0, max: 60, step: 0.5, value: 0, unit: "Hz each", color: C.coral });
    b.presets([{ label: "Trickle", set: { rE: 9, rI: 0 } }, { label: "Flood", set: { rE: 28, rI: 0 } }, { label: "Tug of war", set: { rE: 34, rI: 52 } }]);
    const oR = b.out("Output rate"), oM = b.out("Average drive"), oC = b.out("Rhythm"); b.reset(() => { init(); advance(T); });
    const advance = (ms) => {
      const n = Math.round(ms / dt), k = Math.exp(-dt / 20);
      for (let q = 0; q < n; q++) { const e = r.pois((nE * b.v.rE * dt) / 1000), i = r.pois((nI * b.v.rI * dt) / 1000); for (let j = 0; j < e; j++) Es.push([tms, r.u()]); for (let j = 0; j < i; j++) Is.push([tms, r.u()]); if (ref > 0) { ref -= dt; v = -65; } else { v = -65 + (v + 65) * k + wE * e - wI * i; if (v >= -50) { out.push(tms); V[Math.floor(tms / dt) % N] = 10; v = -65; ref = 2; tms += dt; continue; } } V[Math.floor(tms / dt) % N] = v; tms += dt; }
      const cut = tms - T; while (Es.length && Es[0][0] < cut) Es.shift(); while (Is.length && Is[0][0] < cut) Is.shift(); while (out.length && out[0] < tms - 4000) out.shift();
    };
    advance(T); b.loop((d) => advance(d * 320));
    b.draw(() => {
      const { g, W, H } = s, L = 48, w = W - L - 14; s.clear(); const X = (t) => L + ((t - tms + T) / T) * w, hE = 74, hI = 26; P.text(g, "INPUTS", L, 16, { size: 10.5, c: C.faint });
      g.fillStyle = C.aqua; g.globalAlpha = 0.75; for (const [t, u] of Es) g.fillRect(X(t), 26 + u * hE, 1.6, 4); g.fillStyle = C.coral; for (const [t, u] of Is) g.fillRect(X(t), 26 + hE + 8 + u * hI, 1.6, 4); g.globalAlpha = 1;
      const a = P.axes(g, { box: [L, 166, w, 178], x: [0, T], y: [-78, 12], yt: [-65, [-50, "−50"], [0, "0"]], yl: "Membrane voltage, mV" }); P.seg(g, L, a.Y(-50), L + w, a.Y(-50), C.butter, 1.2, [5, 5]); P.text(g, "threshold", L + w - 4, a.Y(-50) - 9, { align: "right", size: 10.5, c: C.butter });
      const i0 = Math.floor(tms / dt), xs = [], ys = []; for (let i = 0; i < N; i += 2) { const a1 = V[(i0 + i) % N], a2 = V[(i0 + i + 1) % N]; xs.push(i * dt); ys.push(Math.max(a1, a2)); } a.path(xs, ys, { c: C.paper, w: 1.7 });
      P.text(g, "OUTPUT", L, 366, { size: 10.5, c: C.faint }); for (const t of out) if (t > tms - T) P.seg(g, X(t), 376, X(t), 400, C.red, 2.4); P.seg(g, L, 400.5, L + w, 400.5, C.axis);
      const win = Math.min(3000, Math.max(tms, 1)), rec = out.filter((t) => tms - t < win), rate = (rec.length / win) * 1000; sm = rate; const isi = rec.slice(1).map((t, i) => t - rec[i]), cv = isi.length > 5 ? P.sd(isi) / P.mean(isi) : null, mean = (nE * b.v.rE * wE - nI * b.v.rI * wI) * 0.02;
      oR.set(P.fmt(sm, 1) + " Hz"); oM.set((mean >= 0 ? "+" : "") + P.fmt(mean, 1) + " mV", mean > 15 ? "good" : ""); oC.set(cv === null ? "–" : cv > 0.75 ? "Irregular" : cv > 0.4 ? "Uneven" : "Clockwork");
      if (win > 2500 && rate >= 8 && rate <= 12) { b.done("ten"); } if (rate > 5 && b.v.rI === 0) { hadFire = true; eRef = b.v.rE; } if (hadFire && b.v.rI > 0 && b.v.rE === eRef && rec.length === 0 && tms > 2500) b.done("quiet"); if (cv !== null && cv > 0.75 && b.v.rE > 20 && b.v.rI > 20 && isi.length > 8) b.done("cv");
    });
  });

  /* ------------------------------------------------------------ 1.5 spike timing */
  M.stdp = (dt) => (dt > 0 ? Math.exp(-dt / 20) : dt < 0 ? -0.9 * Math.exp(dt / 20) : 0);
  P.sim("stdp", (b) => {
    let D = 12, w = 1, hist = [1]; const pair = (n) => { for (let i = 0; i < n; i++) { w = P.clamp(w * (1 + 0.012 * M.stdp(D)), 0.25, 3); hist.push(w); if (hist.length > 240) hist.shift(); } if (w > 1.5) b.done("up"); if (w < 0.7) b.done("down"); if (Math.abs(D) >= 60 && n >= 20) b.done("far"); };
    const s = b.canvas({ h: (W) => (W < 520 ? 440 : 400), label: "Curve of synaptic change against the time between the sending and receiving neuron's spikes. Drag to change the timing.", drag: (x) => { const L = 48, ww = s.W - L - 18; D = P.clamp(Math.round(((x - L) / ww) * 160 - 80), -80, 80); if (D === 0) D = 1; }, keys: (e) => { const k = { ArrowLeft: -2, ArrowRight: 2 }[e.key]; if (!k) return false; D = P.clamp(D + k, -80, 80); if (D === 0) D += Math.sign(k); }, touch: "pan-y" });
    b.group("Drag the curve to set the timing, then:"); b.row(); b.button("Pair the spikes 20 times", () => pair(20), "is-main"); b.button("Start over", () => { w = 1; hist = [1]; }); b.endRow();
    const oD = b.out("Timing"), oW = b.out("Synapse strength"); b.reset(() => { D = 12; w = 1; hist = [1]; });
    b.draw(() => {
      const { g, W, H } = s, L = 48, ww = W - L - 18, h = H - 178; s.clear();
      const a = P.axes(g, { box: [L, 30, ww, h], x: [-80, 80], y: [-1.15, 1.15], xt: [-60, -40, -20, 0, 20, 40, 60], yt: [[-1, "weaker"], [0, "0"], [1, "stronger"]].map(([v, l]) => [v, W < 520 && v ? (v > 0 ? "+" : "−") : l === "0" ? "0" : v > 0 ? "+" : "−"]), xl: W < 520 ? "Receiver minus sender, ms" : "Receiver spike time minus sender spike time, ms", yl: "Change per pairing" });
      P.seg(g, a.X(0), 30, a.X(0), 30 + h, C.axis); const xs1 = P.range(80, (i) => -80 + i), xs2 = P.range(80, (i) => 0.01 + i); a.path(xs1.concat([-0.01]), xs1.concat([-0.01]).map(M.stdp), { c: C.coral, w: 2.2, fill: "rgba(255,138,107,.16)", base: 0 }); a.path(xs2, xs2.map(M.stdp), { c: C.aqua, w: 2.2, fill: "rgba(133,206,209,.16)", base: 0 });
      const sm = W < 520, fires = W < 640 ? "" : " fires"; P.text(g, sm ? "sender first" : `sender${fires} first: strengthen`, a.X(sm ? 20 : 24), a.Y(0.78), { c: C.aqua, size: 11.5 }); P.text(g, sm ? "receiver first" : `receiver${fires} first: weaken`, a.X(sm ? -14 : -24), a.Y(-0.78), { c: C.coral, size: 11.5, align: "right" });
      const px = a.X(D), py = a.Y(M.stdp(D)); P.seg(g, px, a.Y(0), px, py, C.paper, 1.2, [3, 4]); P.dot(g, px, py, 14, "rgba(240,238,233,.14)"); P.dot(g, px, py, 6.5, C.paper);
      // spikes and synapse
      const y0 = 30 + h + 88, X = (t) => W * 0.24 + (t / 80) * W * 0.15; [["sender", 0, C.butter, y0], ["receiver", D, C.paper, y0 + 34]].forEach(([l, t, c, y]) => { P.seg(g, L, y, W * 0.45, y, C.axis); P.seg(g, X(t), y, X(t), y - 20, c, 3); P.text(g, l, L, y - 11, { size: 10.5, c }); });
      const sx = W * 0.6, sy = y0 + 8; P.seg(g, sx - 34, sy, sx, sy, C.butter, 3); P.dot(g, sx + 6, sy, 5 + w * 6.5, C.butter); P.rrect(g, sx + 18 + w * 6.5, sy - 24, 9, 48, 4, C.paper);
      const hx = W * 0.72, hw = W - hx - 18, hb = P.axes(g, { box: [hx, y0 - 26, hw, 68], x: [0, Math.max(60, hist.length)], y: [0, 3], yt: [[1, ""]], yl: "Strength" }); hb.path(hist.map((_, i) => i), hist, { c: C.butter, w: 2 });
      oD.set((D > 0 ? "+" : "") + P.fmt(D, 0) + " ms"); oW.set(P.fmt(w * 100, 0) + "%", w > 1.02 ? "good" : w < 0.98 ? "bad" : "");
    });
  });
})();
