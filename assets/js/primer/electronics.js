/* Chapter 4 — Electronics: electrodes that eat your signal, hum with an address, and numbers with steps */
(function () {
  "use strict";
  const P = window.Primer, C = P.C, TAU = Math.PI * 2;
  const M = (P.models = P.models || {});
  const rgba = (hex, a) => { const n = parseInt(hex.slice(1), 16); return `rgba(${n >> 16},${(n >> 8) & 255},${n & 255},${a})`; };
  // complex numbers as [re, im]
  const add = (a, b) => [a[0] + b[0], a[1] + b[1]], sub = (a, b) => [a[0] - b[0], a[1] - b[1]], mul = (a, b) => [a[0] * b[0] - a[1] * b[1], a[0] * b[1] + a[1] * b[0]], div = (a, b) => { const d = b[0] * b[0] + b[1] * b[1]; return [(a[0] * b[0] + a[1] * b[1]) / d, (a[1] * b[0] - a[0] * b[1]) / d]; }, abs = (a) => Math.hypot(a[0], a[1]), one = [1, 0];
  const ohm = (z) => (z >= 1e9 ? `${P.fmt(z / 1e9, z < 1e10 ? 1 : 0)} GΩ` : z >= 1e6 ? `${P.fmt(z / 1e6, z < 1e7 ? 1 : 0)} MΩ` : z >= 1e3 ? `${P.fmt(z / 1e3, z < 1e4 ? 1 : 0)} kΩ` : `${P.fmt(z, 0)} Ω`);
  const volt = (uv) => (uv >= 1e3 ? `${P.fmt(uv / 1e3, uv < 1e4 ? 1 : 0)} mV` : uv >= 0.0995 ? `${P.fmt(uv, uv < 9.95 ? 1 : 0)} µV` : uv >= 0.000995 ? `${P.fmt(uv * 1e3, uv < 0.00995 ? 1 : 0)} nV` : "under 1 nV");

  /* ------------------------------------------------------------ 4.1 what the electrode does to the signal */
  // solution resistance, charge transfer resistance, double-layer capacitance. Skin contacts: round numbers for the whole contact.
  // Metal tip: a 30 µm disc in salt water (72 Ω·cm), 30 µF/cm²; the coating multiplies its working surface by 40.
  const A30 = Math.PI * 0.0015 ** 2;
  M.ELEC = { gel: { rs: 1e3, rct: 5e3, c: 1e-7, f: 10 }, skin: { rs: 1e3, rct: 4e4, c: 5e-8, f: 10 }, dry: { rs: 2e3, rct: 5e5, c: 1e-8, f: 10 }, tip: { rs: 72 / (4 * 0.0015), rct: 2e10, c: 30e-6 * A30, f: 1000 }, coat: { rs: 72 / (4 * 0.0015), rct: 5e8, c: 40 * 30e-6 * A30, f: 1000 } };
  M.zElec = (kind, f, size = 1) => { const e = M.ELEC[kind], rs = e.rs / Math.sqrt(size), r = e.rct / size, c = e.c * size; return add([rs, 0], div([r, 0], [1, TAU * f * r * c])); };
  M.zIn = (f, meters) => div(one, [1e-9, TAU * f * (20e-12 + 100e-12 * meters)]); // ADS1299: 1000 MΩ, 20 pF; a cable adds about 100 pF per meter
  M.keep = (kind, f, size, meters) => { const zi = M.zIn(f, meters); return div(zi, add(zi, M.zElec(kind, f, size))); };
  const wave = { spike: P.range(1024, (i) => { const t = (i - 380) / 40; return -80 * Math.exp(-0.5 * ((t - 0.35) / 0.11) ** 2) + 26 * Math.exp(-0.5 * ((t - 0.85) / 0.26) ** 2); }), eeg: P.range(1024, (i) => { const t = i / 512; return 14 * Math.sin(TAU * 10 * t) * (0.75 + 0.25 * Math.sin(TAU * 1 * t)) + 5 * Math.sin(TAU * 3 * t + 1) + 3 * Math.sin(TAU * 21 * t); }) };
  M.after = (x, fs, H) => { const n = x.length, re = Array.from(x), im = new Array(n).fill(0); P.fft(re, im); for (let k = 0; k <= n / 2; k++) { const h = H(Math.max(0.05, (k * fs) / n)), z = mul([re[k], im[k]], h); re[k] = z[0]; im[k] = z[1]; if (k && k < n / 2) { re[n - k] = z[0]; im[n - k] = -z[1]; } } for (let k = 0; k < n; k++) im[k] = -im[k]; P.fft(re, im); return re.map((v) => v / n); };
  P.sim("bode", (b) => {
    const s = b.canvas({ h: (w) => (w < 560 ? 560 : 380), label: "Impedance of the electrode against frequency, next to the impedance of the amplifier input, and the signal before and after" }); b.legend([[C.butter, "Electrode"], [C.lav, "Amplifier input, with cable"], [C.dim, "Signal in the body"], [C.aqua, "Signal the amplifier gets"]]);
    const o1 = b.out("Electrode impedance"), o2 = b.out("Amplifier input"), o3 = b.out("Signal that arrives");
    b.choice("kind", { label: "Electrode", options: [["gel", "gel on scrubbed skin"], ["skin", "gel on untouched skin"], ["dry", "dry pins"], ["tip", "metal tip in the brain"], ["coat", "the same tip, coated"]], value: "skin" });
    b.range("size", { label: "Area", min: 0.1, max: 10, step: 0.1, log: true, value: 1, fmt: (v) => `${P.fmt(v, v < 9.95 ? 1 : 0)} × usual`, color: C.butter }); b.range("m", { label: "Cable to the amplifier", min: 0, max: 3, step: 0.1, value: 1, unit: "m", color: C.lav }); let bare = 0;
    b.reset(() => { bare = 0; });
    b.draw(() => {
      const { g, W, H } = s, v = b.v, small = W < 560, e = M.ELEC[v.kind], f0 = e.f, w = small ? W - 74 : W * 0.5 - 40, h = small ? H * 0.5 - 40 : H - 84; s.clear();
      const ax = P.axes(g, { box: [56, 30, w, h], x: [0.1, 1e4], y: [100, 1e11], logx: true, logy: true, xt: [[1, "1 Hz"], [10, "10"], [100, "100"], [1000, "1 kHz"], [1e4, small ? "" : "10 kHz"]], yt: [[1e3, "1 kΩ"], [1e5, "100 kΩ"], [1e7, "10 MΩ"], [1e9, "1 GΩ"]], yl: "impedance" });
      ax.fn((f) => abs(M.zIn(f, v.m)), { c: C.lav, w: 2 }); ax.fn((f) => abs(M.zElec(v.kind, f, v.size)), { c: C.butter, w: 2.4 }); const ze = abs(M.zElec(v.kind, f0, v.size)), zi = abs(M.zIn(f0, v.m)), x = ax.X(f0); P.seg(g, x, 30, x, 30 + h, rgba(C.paper, 0.35), 1, [3, 4]); P.dot(g, x, ax.Y(ze), 5, C.butter); P.dot(g, x, ax.Y(zi), 5, C.lav); P.text(g, f0 === 10 ? "alpha waves" : "spikes", x + 6, 38, { size: 10, c: C.dim });
      const sp = f0 === 1000, X = sp ? wave.spike : wave.eeg, fs = sp ? 40000 : 512, Y = M.after(X, fs, (f) => M.keep(v.kind, f, v.size, v.m)), x0 = small ? 26 : W * 0.5 + 50, y0 = small ? H * 0.5 + 30 : 30, bw = small ? W - 44 : W * 0.5 - 70, bh = small ? H * 0.5 - 72 : h, top = sp ? 95 : 26, i0 = sp ? 320 : 128, i1 = sp ? 500 : 640;
      const a2 = P.axes(g, { box: [x0, y0, bw, bh], x: [0, ((i1 - i0) / fs) * 1000], y: [-top, top], xt: sp ? [0, 2, 4] : [0, 500, 1000], yt: [], gridy: false, xl: "ms", yl: sp ? "a spike" : "alpha waves" }), xs = P.range(i1 - i0, (i) => (i / fs) * 1000), cut = (u) => Array.from({ length: i1 - i0 }, (_, i) => u[i + i0]); a2.path(xs, cut(X), { c: C.dim, w: 1.6 }); a2.path(xs, cut(Y), { c: C.aqua, w: 2.2 });
      P.seg(g, x0 + bw - 8, y0 + 12, x0 + bw - 8, y0 + 12 + (bh / (2 * top)) * (sp ? 50 : 20), C.paper, 2); P.text(g, sp ? "50 µV" : "20 µV", x0 + bw - 14, y0 + 12 + (bh / (4 * top)) * (sp ? 50 : 20), { align: "right", size: 10 });
      const kept = (Math.max(...cut(Y)) - Math.min(...cut(Y))) / (Math.max(...cut(X)) - Math.min(...cut(X))), z1k = abs(M.zElec(v.kind, 1000, v.size)); if (v.kind === "tip") bare = Math.max(bare, z1k); o1.set(`${ohm(ze)} <small>at ${sp ? "1 kHz" : "10 Hz"}</small>`); o2.set(ohm(zi)); o3.set(P.fmt(kept * 100, kept > 0.995 && kept < 0.9999 ? 1 : 0) + "%", kept > 0.95 ? "good" : kept < 0.6 ? "bad" : "");
      if (v.kind === "coat" && bare && z1k < bare / 10) b.done("coat"); if (kept <= 0.5) b.done("lost"); if (v.kind !== "tip" && sp && v.m >= 2 && kept >= 0.9) b.done("save");
      b.say(kept <= 0.6 ? "The electrode and the cable split the signal between them. The part that’s lost never comes back, whatever amplifier you buy." : v.kind === "tip" ? "A tip this small has a huge impedance. It only works with the amplifier right next to it." : v.kind === "coat" ? "The coating is rough, so the same tip has much more surface. That’s all it takes." : v.kind === "dry" ? "Half a megohm, and nearly the whole wave still arrives. The price of dry electrodes is paid elsewhere, as you’ll see next." : v.kind === "gel" ? "Scrubbing the skin lowers the impedance. Compare how much more signal that gets you." : "The amplifier’s impedance is thousands of times higher, so almost nothing is lost.");
    });
  });

  /* ------------------------------------------------------------ 4.2 hum: a circuit with a person in it, solved at 60 Hz */
  const solve = (A, y) => { const n = y.length; A = A.map((r) => r.slice()); y = y.slice(); for (let i = 0; i < n; i++) { let p = i; for (let j = i + 1; j < n; j++) if (abs(A[j][i]) > abs(A[p][i])) p = j; [A[i], A[p]] = [A[p], A[i]]; [y[i], y[p]] = [y[p], y[i]]; for (let j = i + 1; j < n; j++) { const q = div(A[j][i], A[i][i]); for (let k = i; k < n; k++) A[j][k] = sub(A[j][k], mul(q, A[i][k])); y[j] = sub(y[j], mul(q, y[i])); } } const x = new Array(n); for (let i = n - 1; i >= 0; i--) { let t = y[i]; for (let k = i + 1; k < n; k++) t = sub(t, mul(A[i][k], x[k])); x[i] = div(t, A[i][i]); } return x; };
  // nodes: body, amplifier common, input 1, input 2. Returns peak-to-peak microvolts and where they come from
  M.hum = ({ z1, z2, zg, cmrr, dist, shield, drl, battery }) => {
    const w = TAU * 60, V = 120, c1 = 3e-12 / dist, cl = (0.04e-12 / dist) * (shield ? 0.108 : 1), cl2 = 0.9 * cl, Y = (c) => [0, w * c], yin = add([1e-9, 0], Y(20e-12)), y1 = [1 / z1, 0], y2 = [1 / z2, 0], g = drl ? 39 : 0, yg = [(1 + g) / zg, 0], yi = battery ? Y(10e-12) : [1, 0], z = [0, 0], neg = (a) => [-a[0], -a[1]], sum = (...a) => a.reduce(add, z);
    const A = [[sum(Y(c1), Y(300e-12), yg, y1, y2), neg(yg), neg(y1), neg(y2)], [neg(yg), sum(yg, yi, yin, yin), neg(yin), neg(yin)], [neg(y1), neg(yin), sum(y1, yin, Y(cl)), z], [neg(y2), neg(yin), z, sum(y2, yin, Y(cl2))]];
    const [vb, va, v1, v2] = solve(A, [mul([V, 0], Y(c1)), z, mul([V, 0], Y(cl)), mul([V, 0], Y(cl2))]), cm = sub(vb, va), pp = 2 * Math.SQRT2 * 1e6, via = (q) => div(one, add([1 / q, 0], yin));
    const share = (q) => div(one, add(one, mul([q, 0], yin))), il = mul([V, 0], Y(cl)), il2 = mul([V, 0], Y(cl2));
    return { hum: abs(add(sub(v1, v2), div(cm, [10 ** (cmrr / 20), 0]))) * pp, cm: abs(cm) * pp, parts: [abs(cm) * pp / 10 ** (cmrr / 20), abs(mul(cm, sub(share(z1), share(z2)))) * pp, abs(sub(mul(il, via(z1)), mul(il2, via(z2)))) * pp] };
  };
  P.sim("hum", (b) => {
    const s = b.canvas({ h: (w) => (w < 560 ? 540 : 400), label: "A person with two recording electrodes and a ground near a mains cable, the recorded trace, and three bars showing how the hum gets in" }); b.legend([[C.aqua, "Brain signal"], [C.coral, "What you record"], [C.butter, "Mains"]]);
    const o1 = b.out("Hum"), o2 = b.out("Voltage on the whole body"), o3 = b.out("Biggest way in"), kz = (v) => (v >= 1e6 ? P.fmt(v / 1e6, 1) + "\u202fMΩ" : P.fmt(v / 1e3, 0) + "\u202fkΩ");
    b.range("z1", { label: "Electrode 1", min: 1e3, max: 2e5, log: true, value: 5e3, fmt: kz, color: C.aqua, snap: (v) => Math.round(v / 1e3) * 1e3 }); b.range("z2", { label: "Electrode 2", min: 1e3, max: 2e5, log: true, value: 5e4, fmt: kz, color: C.aqua, snap: (v) => Math.round(v / 1e3) * 1e3 }); b.range("dist", { label: "Distance to the mains cable", min: 0.2, max: 4, step: 0.1, value: 0.5, unit: "m", color: C.butter }); b.range("cmrr", { label: "Amplifier’s CMRR", min: 60, max: 120, step: 5, value: 110, unit: "dB", color: C.lav });
    b.toggle("shield", { label: "Shielded electrode cables", value: false, color: C.lav }); b.toggle("battery", { label: "Running on battery, nothing plugged in", value: true, color: C.lav }); b.toggle("drl", { label: "Driven ground", value: false, color: C.lav }); b.toggle("notch", { label: "60 Hz notch filter", value: false, color: C.dim });
    const all = () => ({ ...b.v, zg: 2e4 });
    b.draw(() => {
      const { g, W, H } = s, v = b.v, small = W < 560, R = M.hum(all()), seen = v.notch ? R.hum * 0.01 : R.hum; s.clear();
      // the scene
      const sw = small ? W : W * 0.4, sh = small ? 230 : H, hx = sw * 0.56, hy = sh * 0.46, r = Math.min(sw * 0.2, sh * 0.27), mx = P.clamp(hx - r - 14 - (v.dist / 4) * (hx - r - 44), 26, hx - r - 14);
      for (let i = 0; i < 5; i++) { const y = hy - r * 0.8 + i * r * 0.42, a = P.clamp(0.75 / v.dist, 0.06, 0.6); P.seg(g, mx + 6, y, hx - r * 0.98, hy + (y - hy) * 0.7, rgba(C.butter, a), 1, [3, 4]); } P.rrect(g, mx - 4, 18, 8, sh - 36, 4, C.butter); P.text(g, "120 V", mx, sh - 8, { align: "center", size: 10, c: C.butter });
      g.beginPath(); g.moveTo(hx - 9, hy - r + 3); g.lineTo(hx, hy - r - 11); g.lineTo(hx + 9, hy - r + 3); g.fillStyle = rgba(C.paper, 0.5); g.fill(); P.dot(g, hx, hy, r, rgba(C.paper, 0.1), rgba(C.paper, 0.5)); const bx = hx + r + 34, by = hy, el = [[hx - r * 0.45, hy - r * 0.2, v.z1, "1"], [hx + r * 0.4, hy - r * 0.2, v.z2, "2"], [hx, hy + r * 0.55, 2e4, "g"]];
      el.forEach(([x, y, z, n]) => { g.beginPath(); g.moveTo(x, y); g.quadraticCurveTo(hx + r * 0.9, y - 6, bx - 14, by + (n === "1" ? -10 : n === "2" ? 0 : 10)); g.strokeStyle = v.shield && n !== "g" ? C.lav : rgba(C.paper, 0.5); g.lineWidth = v.shield && n !== "g" ? 3 : 1.4; g.stroke(); const q = P.clamp(Math.log10(z / 1e3) / 2.3, 0, 1); P.dot(g, x, y, 8, n === "g" ? C.dim : `rgb(${Math.round(P.lerp(133, 255, q))},${Math.round(P.lerp(206, 138, q))},${Math.round(P.lerp(209, 107, q))})`); P.text(g, n, x, y + 0.5, { align: "center", size: 10, c: C.deep, w: 600 }); });
      P.rrect(g, bx - 14, by - 22, 34, 44, 6, C.ink2, rgba(C.paper, 0.4)); P.text(g, "amp", bx + 3, by, { align: "center", size: 10 }); if (!v.battery) { g.beginPath(); g.moveTo(bx + 3, by + 22); g.bezierCurveTo(bx + 3, sh - 20, mx + 60, sh + 8, mx + 4, sh - 26); g.strokeStyle = C.red; g.lineWidth = 2; g.stroke(); P.text(g, "charger", bx + 3, by + 38, { align: "center", size: 10, c: C.red }); }
      // the trace: half a second
      const x0 = small ? 16 : sw + 34, tw = W - x0 - 20, y0 = small ? sh + 26 : 36, th = small ? 110 : 150, n = Math.min(900, Math.round(tw * 2)), top = Math.max(30, Math.min(2000, (seen / 2 + 14) * 1.25)); P.text(g, "half a second", x0, y0 - 12, { size: 10, c: C.faint }); P.text(g, `±${top < 100 ? Math.round(top) : Math.round(top / 10) * 10} µV`, x0 + tw, y0 - 12, { size: 10, c: C.faint, align: "right" }); const eeg = (t) => 10 * Math.sin(TAU * 10 * t) + 3 * Math.sin(TAU * 4 * t + 1), Yy = (u) => y0 + th / 2 - (P.clamp(u, -top, top) / top) * (th / 2);
      const draw = (f, c, w) => { g.beginPath(); for (let i = 0; i <= n; i++) { const t = (0.5 * i) / n, X = x0 + (tw * i) / n; i ? g.lineTo(X, Yy(f(t))) : g.moveTo(X, Yy(f(t))); } g.strokeStyle = c; g.lineWidth = w; g.stroke(); }; draw((t) => eeg(t) + (seen / 2) * Math.sin(TAU * 60 * t + 0.4), C.coral, 1.3); draw(eeg, C.aqua, 2);
      // where it gets in
      const bars = [["Leftover from the amplifier", R.parts[0]], ["Unequal electrodes", R.parts[1]], ["Caught by the cables", R.parts[2]]], yb = y0 + th + (small ? 42 : 48), lg = (u) => P.clamp((Math.log10(Math.max(u, 1e-3)) + 3) / 7, 0, 1); P.text(g, "How it gets in (each step right: 10 times more)", x0, yb - 16, { size: 10, c: C.faint }); const big = Math.max(...R.parts);
      for (let k = 0; k <= 7; k++) P.seg(g, x0 + (tw * k) / 7, yb - 4, x0 + (tw * k) / 7, yb + 106, C.grid); bars.forEach(([l, u], i) => { const y = yb + i * 37; P.text(g, l, x0, y + 5, { size: 10.5 }); P.text(g, volt(u), x0 + tw, y + 5, { size: 10.5, align: "right", c: u === big ? C.coral : C.dim }); P.rrect(g, x0, y + 13, tw, 8, 4, "rgba(240,238,233,.06)"); P.rrect(g, x0, y + 13, Math.max(4, tw * lg(u)), 8, 4, u === big ? C.coral : rgba(C.coral, 0.45)); });
      o1.set(volt(R.hum), R.hum < 1 ? "good" : R.hum > 20 ? "bad" : ""); o2.set(volt(R.cm)); o3.set(`<small>${bars[R.parts.indexOf(big)][0]}</small>`);
      if (v.z1 >= 5e4 && v.z2 >= 5e4 && R.hum < M.hum({ ...all(), z1: 5e3 }).hum / 3) b.done("equal"); if (!v.battery && v.drl && M.hum({ ...all(), drl: false }).hum > 5 * R.hum) b.done("drl"); if (R.hum < 1 && !v.notch) b.done("clean");
      b.say(!v.battery ? "The charger gives mains current a path through the person. That’s a hum problem, and a safety problem first. With a real person: never." : v.notch ? "The notch hides the hum on the screen. Look at the bars: it’s still getting in." : R.hum < 1 ? "Clean, and without a filter. Every bit of that hum had a way in, and you closed it." : big === R.parts[2] ? "The cables pick up a tiny current, and it flows through your electrodes. The more alike the two are, the more of it cancels. Shielding stops it at the source." : big === R.parts[1] ? "The whole body carries the hum, and unequal electrodes pass on unequal parts of it." : "What’s left is the amplifier’s own limit.");
    });
  });

  /* ------------------------------------------------------------ 4.3 volts to numbers */
  M.adc = ({ bits, gain, offset, vref = 4.5, n = 500, fs = 500, seed = 4 }) => {
    const r = P.rng(seed), full = (vref / gain) * 1e6, lsb = (2 * full) / 2 ** bits, x = [], y = []; let clip = 0; // microvolts
    for (let i = 0; i < n; i++) { const t = i / fs, u = offset * 1e3 + 10 * Math.sin(TAU * 10 * t) + 2.5 * Math.sin(TAU * 3 * t + 2) + 0.4 * r.n(), q = Math.round(u / lsb), m = 2 ** (bits - 1), c = P.clamp(q, -m, m - 1); if (c !== q) clip++; x.push(u); y.push(c * lsb); }
    return { x, y, lsb, full, clip: clip / n, noise: lsb / Math.sqrt(12) };
  };
  P.sim("adc", (b) => {
    const s = b.canvas({ h: (w) => (w < 560 ? 400 : 380), label: "One second of a small brain wave on top of a large constant voltage, before and after conversion to numbers" }); b.legend([[C.dim, "Real voltage"], [C.aqua, "The numbers you store"], [C.butter, "Range of the converter"]]);
    const o1 = b.out("Smallest step"), o2 = b.out("Range"), o3 = b.out("Rounding noise"), GA = [1, 2, 4, 6, 8, 12, 24, 50, 100, 200, 500, 1000];
    b.range("bits", { label: "Bits", min: 8, max: 24, step: 1, value: 18, color: C.aqua }); b.range("g", { label: "Gain", min: 0, max: GA.length - 1, step: 1, value: 5, fmt: (v) => "× " + GA[v], color: C.butter }); b.range("offset", { label: "Offset of the electrode", min: -300, max: 300, step: 10, value: 150, unit: "mV", color: C.lav });
    b.draw(() => {
      const { g, W, H } = s, v = b.v, R = M.adc({ bits: v.bits, gain: GA[v.g], offset: v.offset }); s.clear(); const small = W < 560, gx = 20, gw = small ? 64 : 110, y0 = 34, h = H - 84, yy = (mv) => y0 + h / 2 - (P.clamp(mv, -400, 400) / 400) * (h / 2);
      // left: the whole range in millivolts
      P.text(g, "whole range", gx, y0 - 16, { size: 10, c: C.faint }); P.rrect(g, gx, y0, gw, h, 5, "rgba(240,238,233,.04)"); const t = yy(R.full / 1e3), bt = yy(-R.full / 1e3); P.rrect(g, gx, t, gw, Math.max(1.5, bt - t), 5, rgba(C.butter, 0.18), C.butter); P.seg(g, gx, yy(0), gx + gw, yy(0), C.axis, 1, [2, 4]); P.seg(g, gx, yy(v.offset), gx + gw, yy(v.offset), R.clip ? C.coral : C.aqua, 2); P.text(g, "you’re here", gx + gw / 2, yy(v.offset) - 9, { size: 10, align: "center", c: R.clip ? C.coral : C.aqua }); P.text(g, "±400 mV", gx, y0 + h + 14, { size: 10, c: C.faint });
      // right: zoomed in a few thousand times
      const x0 = gx + gw + (small ? 46 : 74), w = W - x0 - 18, a = P.axes(g, { box: [x0, y0, w, h], x: [0, 1], y: [-22, 22], xt: [[0, "0"], [0.5, "0.5"], [1, "1 s"]], yt: [-20, -10, 0, 10, 20], yl: "zoomed in, µV around the offset" }), m = v.offset * 1e3, ts = R.x.map((_, i) => i / 500); P.seg(g, gx + gw + 2, yy(v.offset), x0 - 26, y0 + 4, C.grid); P.seg(g, gx + gw + 2, yy(v.offset), x0 - 26, y0 + h - 4, C.grid);
      a.path(ts, R.x.map((u) => u - m), { c: C.dim, w: 1.2 }); if (R.clip < 0.5) { const xs = [], ys = []; R.y.forEach((u, i) => { xs.push(ts[i], ts[i] + 0.002); ys.push(u - m, u - m); }); a.path(xs, ys, { c: C.aqua, w: 1.9 }); } else P.text(g, "stuck at the end of the range", x0 + w / 2, y0 + h / 2, { align: "center", size: 13, c: C.coral, halo: C.deep });
      o1.set(volt(R.lsb), R.lsb < 0.1 ? "good" : R.lsb > 4 ? "bad" : ""); o2.set(`±${R.full >= 1e6 ? P.fmt(R.full / 1e6, 1) + " V" : P.fmt(R.full / 1e3, R.full < 1e4 ? 1 : 0) + " mV"}`, R.clip ? "bad" : ""); o3.set(volt(R.noise));
      if (R.lsb >= 4 && !R.clip) b.done("steps"); if (R.clip > 0.5) b.done("clip"); if (Math.abs(v.offset) >= 200 && R.lsb < 0.1 && !R.clip) b.done("why24");
      b.say(R.clip ? "Too much gain. The offset alone fills the range, and the brain wave is gone for good." : R.lsb > 4 ? "The wave is only a few steps high. What falls between two steps is lost." : R.lsb >= 0.1 ? "Better. But each step is still bigger than a good amplifier’s own noise." : Math.abs(v.offset) >= 200 ? "Large offset, tiny steps, nothing clipped. That’s what 24 bits are for." : "The steps are too fine to see. Now make the offset larger, and see whether it still fits.");
    });
  });
})();
