/* =========================================================================
   The Neurotech Primer — shared engine
   No libraries. Every simulation on the course pages is built on this file:
     1. numbers   random numbers, linear algebra
     2. signals   FFT, spectra, filters
     3. drawing   canvas stage, axes, text
     4. bench     the dark "instrument" panel: controls, readouts, tasks
     5. page      citations, glossary terms, quiz, contents, progress
   A simulation is a function registered with  Primer.sim("id", (b) => { … })
   and mounted on  <figure class="bench" data-sim="id">  when it nears the screen.
   ========================================================================= */
(function () {
  "use strict";

  const $ = (s, el = document) => el.querySelector(s);
  const $$ = (s, el = document) => Array.from(el.querySelectorAll(s));
  const calm = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const P = (window.Primer = { sims: {}, calm });

  P.C = {
    deep: "#000f30", ink: "#011f5b", ink2: "#0b2d6e", paper: "#f0eee9", aqua: "#85ced1", soft: "#c6e8e9",
    red: "#ff5a4e", butter: "#f3d36b", coral: "#ff8a6b", lav: "#b9a6ff",
    grid: "rgba(240,238,233,.08)", axis: "rgba(240,238,233,.3)", dim: "rgba(240,238,233,.62)", faint: "rgba(240,238,233,.38)"
  };
  const C = P.C;

  /* ------------------------------------------------------------ 1 numbers */
  P.clamp = (v, a, b) => Math.min(b, Math.max(a, v));
  P.lerp = (a, b, t) => a + (b - a) * t;
  P.range = (n, f = (i) => i) => Array.from({ length: n }, (_, i) => f(i));
  P.sum = (a) => { let s = 0; for (let i = 0; i < a.length; i++) s += a[i]; return s; };
  P.mean = (a) => (a.length ? P.sum(a) / a.length : 0);
  P.sd = (a) => { const m = P.mean(a); let s = 0; for (let i = 0; i < a.length; i++) s += (a[i] - m) ** 2; return Math.sqrt(s / Math.max(1, a.length - 1)); };
  P.median = (a) => { const s = Array.from(a).sort((x, y) => x - y), m = s.length >> 1; return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2; };

  // seeded generator, so a figure looks the same on every visit
  P.rng = (seed = 1) => {
    let s = seed >>> 0, spare = null;
    const u = () => { s = (s + 0x6d2b79f5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
    const n = () => { if (spare !== null) { const v = spare; spare = null; return v; } let a, b, r; do { a = 2 * u() - 1; b = 2 * u() - 1; r = a * a + b * b; } while (r >= 1 || r === 0); const m = Math.sqrt((-2 * Math.log(r)) / r); spare = b * m; return a * m; };
    const pois = (lam) => { if (lam <= 0) return 0; if (lam > 40) return Math.max(0, Math.round(lam + Math.sqrt(lam) * n())); const L = Math.exp(-lam); let k = 0, p = 1; do { k++; p *= u(); } while (p > L); return k - 1; };
    const shuffle = (a) => { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(u() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
    return { u, n, pois, shuffle };
  };

  // matrices are arrays of rows
  P.mat = (r, c, v = 0) => P.range(r, () => new Array(c).fill(v));
  P.eye = (n) => P.range(n, (i) => P.range(n, (j) => (i === j ? 1 : 0)));
  P.T = (A) => A[0].map((_, j) => A.map((r) => r[j]));
  P.mul = (A, B) => { const n = A.length, m = B[0].length, k = B.length, R = P.mat(n, m); for (let i = 0; i < n; i++) for (let l = 0; l < k; l++) { const a = A[i][l]; if (a) for (let j = 0; j < m; j++) R[i][j] += a * B[l][j]; } return R; };
  P.add = (A, B, s = 1) => A.map((r, i) => r.map((v, j) => v + s * B[i][j]));
  P.inv = (M) => {
    const n = M.length, A = M.map((r, i) => r.concat(P.range(n, (j) => (i === j ? 1 : 0))));
    for (let i = 0; i < n; i++) {
      let p = i; for (let r = i + 1; r < n; r++) if (Math.abs(A[r][i]) > Math.abs(A[p][i])) p = r;
      [A[i], A[p]] = [A[p], A[i]]; const d = A[i][i] || 1e-12;
      for (let j = 0; j < 2 * n; j++) A[i][j] /= d;
      for (let r = 0; r < n; r++) if (r !== i) { const f = A[r][i]; if (f) for (let j = 0; j < 2 * n; j++) A[r][j] -= f * A[i][j]; }
    }
    return A.map((r) => r.slice(n));
  };
  // eigenvalues of a symmetric matrix (cyclic Jacobi), largest first; vectors[k] is the k-th eigenvector
  P.eigSym = (M) => {
    const n = M.length, A = M.map((r) => r.slice()), V = P.eye(n);
    for (let sweep = 0; sweep < 60; sweep++) {
      let off = 0; for (let i = 0; i < n; i++) for (let j = i + 1; j < n; j++) off += A[i][j] ** 2;
      if (off < 1e-20) break;
      for (let p = 0; p < n; p++) for (let q = p + 1; q < n; q++) {
        if (Math.abs(A[p][q]) < 1e-14) continue;
        const th = (A[q][q] - A[p][p]) / (2 * A[p][q]), t = Math.sign(th || 1) / (Math.abs(th) + Math.sqrt(th * th + 1)), c = 1 / Math.sqrt(t * t + 1), s = t * c;
        for (let k = 0; k < n; k++) { const a = A[k][p], b = A[k][q]; A[k][p] = c * a - s * b; A[k][q] = s * a + c * b; }
        for (let k = 0; k < n; k++) { const a = A[p][k], b = A[q][k]; A[p][k] = c * a - s * b; A[q][k] = s * a + c * b; }
        for (let k = 0; k < n; k++) { const a = V[k][p], b = V[k][q]; V[k][p] = c * a - s * b; V[k][q] = s * a + c * b; }
      }
    }
    const idx = P.range(n).sort((a, b) => A[b][b] - A[a][a]);
    return { values: idx.map((i) => A[i][i]), vectors: idx.map((i) => V.map((r) => r[i])) };
  };
  P.cov = (X) => { // rows = observations
    const n = X.length, d = X[0].length, mu = P.range(d, (j) => P.mean(X.map((r) => r[j]))), S = P.mat(d, d);
    for (const r of X) for (let i = 0; i < d; i++) for (let j = 0; j < d; j++) S[i][j] += ((r[i] - mu[i]) * (r[j] - mu[j])) / Math.max(1, n - 1);
    return { mu, S };
  };

  /* ------------------------------------------------------------ 2 signals */
  // in-place radix-2 FFT
  P.fft = (re, im) => {
    const n = re.length;
    for (let i = 1, j = 0; i < n; i++) { let bit = n >> 1; for (; j & bit; bit >>= 1) j ^= bit; j ^= bit; if (i < j) { [re[i], re[j]] = [re[j], re[i]]; [im[i], im[j]] = [im[j], im[i]]; } }
    for (let len = 2; len <= n; len <<= 1) {
      const ang = (-2 * Math.PI) / len, wr = Math.cos(ang), wi = Math.sin(ang), h = len >> 1;
      for (let i = 0; i < n; i += len) {
        let cr = 1, ci = 0;
        for (let k = 0; k < h; k++) {
          const a = i + k, b = a + h, tr = re[b] * cr - im[b] * ci, ti = re[b] * ci + im[b] * cr;
          re[b] = re[a] - tr; im[b] = im[a] - ti; re[a] += tr; im[a] += ti;
          const nr = cr * wr - ci * wi; ci = cr * wi + ci * wr; cr = nr;
        }
      }
    }
  };
  P.hann = (n) => P.range(n, (i) => 0.5 - 0.5 * Math.cos((2 * Math.PI * i) / n));
  // Welch power spectral density, one-sided, units²/Hz (same scaling as scipy.signal.welch)
  P.psd = (x, fs, nseg = 256, overlap = 0.5) => {
    const w = P.hann(nseg), U = P.sum(w.map((v) => v * v)), hop = Math.max(1, Math.round(nseg * (1 - overlap))), half = nseg / 2 + 1, p = new Float64Array(half);
    let k = 0;
    for (let s = 0; s + nseg <= x.length; s += hop, k++) {
      let m = 0; for (let i = 0; i < nseg; i++) m += x[s + i]; m /= nseg;
      const re = new Float64Array(nseg), im = new Float64Array(nseg);
      for (let i = 0; i < nseg; i++) re[i] = (x[s + i] - m) * w[i];
      P.fft(re, im);
      for (let i = 0; i < half; i++) p[i] += ((re[i] * re[i] + im[i] * im[i]) / (fs * U)) * (i === 0 || i === half - 1 ? 1 : 2);
    }
    return { f: P.range(half, (i) => (i * fs) / nseg), p: Array.from(p, (v) => v / Math.max(1, k)) };
  };
  // Butterworth low/high-pass as second-order sections [b0,b1,b2,a1,a2] (bilinear transform, pre-warped)
  P.butter = (type, order, fc, fs) => {
    const K = Math.tan((Math.PI * fc) / fs), out = [];
    for (let k = 0; k < Math.floor(order / 2); k++) {
      const Q = 1 / (2 * Math.cos(order % 2 ? (Math.PI * (k + 1)) / order : (Math.PI * (2 * k + 1)) / (2 * order)));
      const n = 1 / (1 + K / Q + K * K), a1 = 2 * (K * K - 1) * n, a2 = (1 - K / Q + K * K) * n;
      out.push(type === "low" ? [K * K * n, 2 * K * K * n, K * K * n, a1, a2] : [n, -2 * n, n, a1, a2]);
    }
    if (order % 2) { const n = 1 / (1 + K), a1 = (K - 1) * n; out.push(type === "low" ? [K * n, K * n, 0, a1, 0] : [n, -n, 0, a1, 0]); }
    return out;
  };
  P.notch = (f0, Q, fs) => { const w = (2 * Math.PI * f0) / fs, al = Math.sin(w) / (2 * Q), a0 = 1 + al, c = -2 * Math.cos(w); return [[1 / a0, c / a0, 1 / a0, c / a0, (1 - al) / a0]]; };
  P.sosfilt = (sos, x) => {
    let y = Float64Array.from(x);
    for (const [b0, b1, b2, a1, a2] of sos) { let z1 = 0, z2 = 0; for (let i = 0; i < y.length; i++) { const v = y[i], o = b0 * v + z1; z1 = b1 * v - a1 * o + z2; z2 = b2 * v - a2 * o; y[i] = o; } }
    return y;
  };
  // forward + backward: zero phase, only possible offline
  P.filtfilt = (sos, x) => {
    const pad = Math.min(x.length - 1, 400), n = x.length, e = new Float64Array(n + 2 * pad);
    for (let i = 0; i < pad; i++) { e[i] = 2 * x[0] - x[pad - i]; e[n + pad + i] = 2 * x[n - 1] - x[n - 2 - i]; }
    for (let i = 0; i < n; i++) e[pad + i] = x[i];
    const f = P.sosfilt(sos, e).reverse(), b = P.sosfilt(sos, f).reverse();
    return b.slice(pad, pad + n);
  };
  P.gain = (sos, f, fs) => { // magnitude response at f
    const w = (2 * Math.PI * f) / fs; let m = 1;
    for (const [b0, b1, b2, a1, a2] of sos) {
      const c1 = Math.cos(w), s1 = Math.sin(w), c2 = Math.cos(2 * w), s2 = Math.sin(2 * w);
      m *= Math.hypot(b0 + b1 * c1 + b2 * c2, b1 * s1 + b2 * s2) / Math.hypot(1 + a1 * c1 + a2 * c2, a1 * s1 + a2 * s2);
    }
    return m;
  };
  // 1/f-type noise (Paul Kellet's filter), roughly unit variance: a fair stand-in for EEG background
  P.pink = (n, r) => {
    let a = 0, b = 0, c = 0, d = 0, e = 0, f = 0, g = 0; const o = new Float64Array(n);
    for (let i = -400; i < n; i++) { const w = r.n(); a = 0.99886 * a + w * 0.0555179; b = 0.99332 * b + w * 0.0750759; c = 0.969 * c + w * 0.153852; d = 0.8665 * d + w * 0.3104856; e = 0.55 * e + w * 0.5329522; f = -0.7616 * f - w * 0.016898; if (i >= 0) o[i] = (a + b + c + d + e + f + g + w * 0.5362) / 3.3; g = w * 0.115926; }
    return o;
  };

  /* ------------------------------------------------------------ 3 drawing */
  P.fmt = (v, d = 1) => { const s = Math.abs(v).toFixed(d); return (v < 0 && Number(s) !== 0 ? "−" : "") + s; };
  P.sci = (v) => { if (!v) return "0"; const e = Math.floor(Math.log10(Math.abs(v))); return e >= -2 && e <= 3 ? P.fmt(v, e < 0 ? 1 - e : e < 2 ? 1 : 0) : `${P.fmt(v / 10 ** e, 1)}×10${String(e).replace(/[-\d]/g, (c) => "⁻⁰¹²³⁴⁵⁶⁷⁸⁹"["-0123456789".indexOf(c)])}`; };
  const FONT = { mono: '"IBM Plex Mono", ui-monospace, monospace', sans: '"IBM Plex Sans", system-ui, sans-serif', display: '"Fraunces", Georgia, serif' };
  P.text = (g, s, x, y, o = {}) => {
    g.font = `${o.it ? "italic " : ""}${o.w || 500} ${o.size || 11}px ${FONT[o.font || "mono"]}`;
    g.fillStyle = o.c || C.dim; g.textAlign = o.align || "left"; g.textBaseline = o.base || "middle";
    if (o.halo) { g.lineWidth = 4; g.strokeStyle = o.halo; g.lineJoin = "round"; g.strokeText(s, x, y); }
    g.fillText(s, x, y); return g.measureText(s).width;
  };
  P.dot = (g, x, y, r, c, ring) => { g.beginPath(); g.arc(x, y, r, 0, 6.2832); if (c) { g.fillStyle = c; g.fill(); } if (ring) { g.strokeStyle = ring; g.lineWidth = 1.5; g.stroke(); } };
  P.seg = (g, x0, y0, x1, y1, c, w = 1, dash) => { g.beginPath(); if (dash) g.setLineDash(dash); g.moveTo(x0, y0); g.lineTo(x1, y1); g.strokeStyle = c; g.lineWidth = w; g.stroke(); if (dash) g.setLineDash([]); };
  P.arrow = (g, x0, y0, x1, y1, c, w = 1.5, h = 7) => { const a = Math.atan2(y1 - y0, x1 - x0); P.seg(g, x0, y0, x1 - Math.cos(a) * h * 0.7, y1 - Math.sin(a) * h * 0.7, c, w); g.beginPath(); g.moveTo(x1, y1); g.lineTo(x1 - h * Math.cos(a - 0.45), y1 - h * Math.sin(a - 0.45)); g.lineTo(x1 - h * Math.cos(a + 0.45), y1 - h * Math.sin(a + 0.45)); g.closePath(); g.fillStyle = c; g.fill(); };
  P.rrect = (g, x, y, w, h, r, fill, stroke, lw = 1) => { r = Math.max(0, Math.min(r, w / 2, h / 2)); g.beginPath(); g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r); g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath(); if (fill) { g.fillStyle = fill; g.fill(); } if (stroke) { g.strokeStyle = stroke; g.lineWidth = lw; g.stroke(); } };

  // smooth color field: fn(u, v) -> [r, g, b, alpha 0..1] for u, v in 0..1, drawn into the box x, y, w, h
  P.heat = (g, x, y, w, h, n, fn, m = n) => {
    const cv = P._heat || (P._heat = document.createElement("canvas")); cv.width = n; cv.height = m; const q = cv.getContext("2d"), im = q.createImageData(n, m);
    for (let j = 0; j < m; j++) for (let i = 0; i < n; i++) { const c = fn((i + 0.5) / n, (j + 0.5) / m), k = (j * n + i) * 4; if (c) { im.data[k] = c[0]; im.data[k + 1] = c[1]; im.data[k + 2] = c[2]; im.data[k + 3] = c[3] * 255; } }
    q.putImageData(im, 0, 0); g.save(); g.imageSmoothingEnabled = true; g.imageSmoothingQuality = "high"; g.drawImage(cv, x, y, w, h); g.restore();
  };
  // level lines of f(x, y) at the given levels over [x0, x1] × [y0, y1] (marching squares); map turns data into pixels
  P.contour = (g, f, [x0, x1, y0, y1], n, levels, map, style, keep) => {
    const dx = (x1 - x0) / n, dy = (y1 - y0) / n, V = P.range(n + 1, (i) => P.range(n + 1, (j) => f(x0 + i * dx, y0 + j * dy)));
    levels.forEach((L, li) => {
      g.beginPath();
      for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) {
        const x = x0 + i * dx, y = y0 + j * dy; if (keep && !keep(x + dx / 2, y + dy / 2)) continue;
        const a = V[i][j] - L, b = V[i + 1][j] - L, c = V[i + 1][j + 1] - L, d = V[i][j + 1] - L, p = [];
        if (a * b < 0) p.push([x + (dx * a) / (a - b), y]); if (b * c < 0) p.push([x + dx, y + (dy * b) / (b - c)]); if (d * c < 0) p.push([x + (dx * d) / (d - c), y + dy]); if (a * d < 0) p.push([x, y + (dy * a) / (a - d)]);
        for (let k = 0; k + 1 < p.length; k += 2) { const m0 = map(p[k][0], p[k][1]), m1 = map(p[k + 1][0], p[k + 1][1]); g.moveTo(m0[0], m0[1]); g.lineTo(m1[0], m1[1]); }
      }
      const s = style(L, li); g.strokeStyle = s.c; g.lineWidth = s.w; g.stroke();
    });
  };

  // axes: returns mapping functions and helpers. box = [x, y, w, h] of the plotting area itself
  P.axes = (g, o) => {
    const [bx, by, bw, bh] = o.box, [x0, x1] = o.x, [y0, y1] = o.y, lx = o.logx ? Math.log10 : (v) => v, ly = o.logy ? Math.log10 : (v) => v;
    const X = (v) => bx + ((lx(v) - lx(x0)) / (lx(x1) - lx(x0))) * bw, Y = (v) => by + bh - ((ly(v) - ly(y0)) / (ly(y1) - ly(y0))) * bh;
    const iX = (p) => { const t = lx(x0) + ((p - bx) / bw) * (lx(x1) - lx(x0)); return o.logx ? 10 ** t : t; }, iY = (p) => { const t = ly(y0) + ((by + bh - p) / bh) * (ly(y1) - ly(y0)); return o.logy ? 10 ** t : t; };
    const lab = (t, f) => (Array.isArray(t) ? t : [t, f ? f(t) : String(t).replace("-", "−")]);
    g.save(); g.lineWidth = 1;
    (o.yt || []).forEach((t) => { const [v, s] = lab(t, o.fy), y = Math.round(Y(v)) + 0.5; if (o.gridy !== false) P.seg(g, bx, y, bx + bw, y, C.grid); if (s !== "") P.text(g, s, bx - 8, y, { align: "right", size: 10.5, c: C.dim }); });
    (o.xt || []).forEach((t) => { const [v, s] = lab(t, o.fx), x = Math.round(X(v)) + 0.5; if (o.gridx !== false) P.seg(g, x, by, x, by + bh, C.grid); if (s !== "") P.text(g, s, x, by + bh + 13, { align: "center", size: 10.5, c: C.dim }); });
    if (o.frame !== false) { P.seg(g, bx, by + bh + 0.5, bx + bw, by + bh + 0.5, C.axis); if (o.yt) P.seg(g, bx + 0.5, by, bx + 0.5, by + bh, C.axis); }
    if (o.xl) P.text(g, o.xl, bx + bw, by + bh + (o.xt ? 28 : 14), { align: "right", size: 10.5, c: C.faint });
    if (o.yl) P.text(g, o.yl, bx + (o.ylx || 0), by - 11, { size: 10.5, c: C.faint });
    g.restore();
    const path = (xs, ys, s = {}) => {
      if (!xs.length) return; const trace = () => { g.beginPath(); for (let i = 0; i < xs.length; i++) { const px = X(xs[i]), py = Y(ys[i]); i ? g.lineTo(px, py) : g.moveTo(px, py); } };
      g.save(); if (s.clip !== false) { g.beginPath(); g.rect(bx, by - 1, bw, bh + 2); g.clip(); } g.lineJoin = "round";
      if (s.fill) { trace(); g.lineTo(X(xs[xs.length - 1]), Y(s.base ?? y0)); g.lineTo(X(xs[0]), Y(s.base ?? y0)); g.closePath(); g.fillStyle = s.fill; g.fill(); }
      if (s.c) { trace(); g.strokeStyle = s.c; g.lineWidth = s.w || 1.6; g.globalAlpha = s.a ?? 1; if (s.dash) g.setLineDash(s.dash); g.stroke(); }
      g.restore();
    };
    const fn = (f, s = {}) => { const n = s.n || Math.ceil(bw / 2), xs = [], ys = []; for (let i = 0; i <= n; i++) { const v = iX(bx + (i / n) * bw); xs.push(v); ys.push(f(v)); } path(xs, ys, s); };
    return { X, Y, iX, iY, path, fn, bx, by, bw, bh };
  };

  /* -------------------------------------------------------------- 4 bench */
  const KEY = "ntp-primer-v1";
  P.store = {
    read() { try { return JSON.parse(localStorage.getItem(KEY)) || {}; } catch (e) { return {}; } },
    write(o) { try { localStorage.setItem(KEY, JSON.stringify(o)); } catch (e) { /* private mode: progress just isn't kept */ } },
    set(group, id, v) { const o = P.store.read(); (o[group] = o[group] || {})[id] = v; P.store.write(o); document.dispatchEvent(new CustomEvent("primer:progress")); },
    get(group, id) { return (P.store.read()[group] || {})[id]; }
  };
  const chapterId = () => document.body.dataset.chapter || "";
  // link to a chapter from inside a simulation; nothing while that chapter is still being written
  P.chLink = (id, text) => ((document.body.dataset.live || "").split(" ").includes(id) ? `<a class="say-link" href="${id}.html">${text} →</a>` : "");
  const make = (tag, cls, html) => { const e = document.createElement(tag); if (cls) e.className = cls; if (html != null) e.innerHTML = html; return e; };
  let uid = 0;

  class Bench {
    constructor(fig) {
      this.fig = fig; this.id = fig.dataset.sim; this.v = {}; this.ctl = {}; this.stages = []; this._draw = null; this._loop = null; this.playing = !calm; this.visible = false; this.t = 0; this._watch = [];
      this.rig = $(".bench-rig", fig); this.rig.innerHTML = "";
      this.stageCol = make("div", "bench-stage"); this.panel = make("div", "bench-panel"); this.outs = make("dl", "bench-outs");
      this.rig.append(this.stageCol, this.panel);
      this.resetFn = null;
      $$(".try li", fig).forEach((li) => { if (P.store.get("tasks", this.taskKey(li.dataset.task))) li.classList.add("done"); });
    }
    taskKey(k) { return `${chapterId()}/${this.id}/${k}`; }
    layout(kind) { this.rig.classList.toggle("is-stacked", kind === "stack"); return this; }

    /* canvas; h is a number or a function of width */
    canvas(o = {}) {
      const wrap = make("div", "stage"), cv = make("canvas"); cv.setAttribute("role", "img"); cv.setAttribute("aria-label", o.label || "Simulation display"); if (o.focus) cv.tabIndex = 0;
      wrap.append(cv); this.stageCol.append(wrap); const g = cv.getContext("2d");
      const s = { cv, g, W: 0, H: 0, wrap, clear() { g.clearRect(0, 0, s.W, s.H); } };
      s.fit = () => {
        const w = Math.max(240, Math.floor(wrap.clientWidth)), h = Math.round(typeof o.h === "function" ? o.h(w) : o.h || 320), d = Math.min(2, window.devicePixelRatio || 1);
        if (w === s.W && h === s.H) return; s.W = w; s.H = h; cv.width = w * d; cv.height = h * d; cv.style.height = h + "px"; g.setTransform(d, 0, 0, d, 0, 0); if (o.resize) o.resize(s); this.redraw();
      };
      new ResizeObserver(() => s.fit()).observe(wrap);
      const pos = (e) => { const r = cv.getBoundingClientRect(); return [((e.clientX - r.left) / r.width) * s.W, ((e.clientY - r.top) / r.height) * s.H]; };
      if (o.drag) {
        const grab = o.touch === "grab"; cv.style.touchAction = grab ? "pan-y" : o.touch || "pan-y"; cv.classList.add("is-live"); let on = false;
        // "grab": a finger on the handle moves it in any direction, a finger anywhere else scrolls the page
        if (grab) cv.addEventListener("touchstart", (e) => { if (on) e.preventDefault(); }, { passive: false });
        cv.addEventListener("pointerdown", (e) => { const [x, y] = pos(e); if (o.drag(x, y, "down", e) === false) return; on = true; cv.setPointerCapture(e.pointerId); this.redraw(); });
        cv.addEventListener("pointermove", (e) => { const [x, y] = pos(e); if (on) { o.drag(x, y, "move", e); this.redraw(); } else if (o.hover) { o.hover(x, y, e); this.redraw(); } });
        const up = (e) => { if (!on) return; on = false; const [x, y] = pos(e); o.drag(x, y, "up", e); this.redraw(); };
        cv.addEventListener("pointerup", up); cv.addEventListener("pointercancel", up);
        if (o.leave) cv.addEventListener("pointerleave", (e) => { if (!on) { o.leave(e); this.redraw(); } });
      } else if (o.hover) {
        cv.addEventListener("pointermove", (e) => { const [x, y] = pos(e); o.hover(x, y, e); this.redraw(); });
        cv.addEventListener("pointerdown", (e) => { const [x, y] = pos(e); o.hover(x, y, e); this.redraw(); });
        cv.addEventListener("pointerleave", (e) => { if (o.leave) { o.leave(e); this.redraw(); } });
      }
      if (o.keys) { cv.tabIndex = 0; cv.addEventListener("keydown", (e) => { if (o.keys(e) !== false) { e.preventDefault(); this.redraw(); } }); }
      this.stages.push(s); s.fit(); return s;
    }

    group(title) { const g = make("div", "ctl-group"); if (title) g.append(make("p", "ctl-title", title)); this.panel.append(g); this._g = g; return this; }
    get host() { return this._g || this.panel; }

    range(id, o) {
      const n = `c${++uid}`, box = make("div", "ctl"), log = !!o.log, enc = (v) => (log ? Math.log10(v) : v), dec = (p) => (log ? 10 ** p : p);
      const fmt = o.fmt || ((v) => P.fmt(v, o.step >= 1 ? 0 : o.step >= 0.1 ? 1 : 2) + (o.unit ? "\u202f" + o.unit : ""));
      box.innerHTML = `<label for="${n}">${o.label}</label><output for="${n}"></output><input id="${n}" type="range" min="${enc(o.min)}" max="${enc(o.max)}" step="${log ? (enc(o.max) - enc(o.min)) / 200 : o.step || 1}">${o.hint ? `<small>${o.hint}</small>` : ""}`;
      const inp = $("input", box), out = $("output", box); if (o.color) box.style.setProperty("--knob", o.color);
      const c = { el: box, set: (v, quiet) => { inp.value = enc(v); this.v[id] = v; out.textContent = fmt(v); inp.setAttribute("aria-valuetext", fmt(v)); inp.style.setProperty("--p", ((enc(v) - enc(o.min)) / (enc(o.max) - enc(o.min))) * 100 + "%"); if (!quiet) this.changed(id); }, init: o.value };
      let byKey = false; inp.addEventListener("keydown", () => { byKey = true; }); inp.addEventListener("pointerdown", () => { byKey = false; });
      inp.addEventListener("input", () => {
        let p = Number(inp.value), v = dec(p); const was = this.v[id], dir = Math.sign(p - enc(was)), st = Number(inp.step) || 1;
        // one arrow press can be smaller than one rounding step: go on in that direction until the value changes
        if (o.snap) { v = o.snap(v); while (byKey && dir && v === was && p >= enc(o.min) && p <= enc(o.max)) { p += dir * st; v = P.clamp(o.snap(dec(p)), o.min, o.max); } }
        c.set(v); this.clearPreset();
      });
      this.ctl[id] = c; this.host.append(box); c.set(o.value, true); return c;
    }
    toggle(id, o) {
      const b = make("button", "switch", `<i aria-hidden="true"></i><span>${o.label}</span>`); b.type = "button"; b.setAttribute("role", "switch");
      const c = { el: b, set: (v, quiet) => { this.v[id] = !!v; b.setAttribute("aria-checked", String(!!v)); if (!quiet) this.changed(id); }, init: !!o.value };
      b.addEventListener("click", () => { c.set(!this.v[id]); this.clearPreset(); }); if (o.color) b.style.setProperty("--knob", o.color);
      this.ctl[id] = c; this.host.append(b); c.set(!!o.value, true); return c;
    }
    choice(id, o) {
      const box = make("div", "seg-ctl"); box.setAttribute("role", "radiogroup"); box.setAttribute("aria-label", o.label);
      if (o.label && o.showLabel !== false) box.append(make("p", "ctl-title", o.label));
      const row = make("div", "seg-row"); box.append(row);
      const bs = o.options.map(([v, l]) => { const b = make("button", "", l); b.type = "button"; b.setAttribute("role", "radio"); b.dataset.v = v; b.addEventListener("click", () => { c.set(v); this.clearPreset(); }); b.addEventListener("keydown", (e) => { const d = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[e.key]; if (d) { e.preventDefault(); const i = (bs.indexOf(b) + d + bs.length) % bs.length; bs[i].focus(); bs[i].click(); } }); row.append(b); return b; });
      const c = { el: box, set: (v, quiet) => { this.v[id] = v; bs.forEach((b) => { const on = b.dataset.v === String(v); b.setAttribute("aria-checked", String(on)); b.tabIndex = on ? 0 : -1; }); if (!quiet) this.changed(id); }, init: o.value };
      this.ctl[id] = c; this.host.append(box); c.set(o.value, true); return c;
    }
    button(label, fn, cls = "") { const b = make("button", "bbtn " + cls, label); b.type = "button"; b.addEventListener("click", () => { fn(b); this.redraw(); }); (this._row || this.host).append(b); return b; }
    row() { this._row = make("div", "bbtn-row"); this.host.append(this._row); return this; }
    endRow() { this._row = null; return this; }
    presets(list) {
      const r = make("div", "bbtn-row presets-row"); this._presets = list.map((p) => { const b = make("button", "bbtn is-chip", p.label); b.type = "button"; b.setAttribute("aria-pressed", "false"); b.addEventListener("click", () => { Object.entries(p.set || {}).forEach(([k, v]) => this.ctl[k].set(v, true)); this.clearPreset(); b.setAttribute("aria-pressed", "true"); this.changed("preset"); if (p.on) p.on(); this.redraw(); }); r.append(b); return b; });
      this.host.append(r); return this;
    }
    clearPreset() { (this._presets || []).forEach((b) => b.setAttribute("aria-pressed", "false")); }
    out(label, o = {}) { const d = make("div", o.wide ? "is-wide" : ""); d.innerHTML = `<dt>${label}</dt><dd>–</dd>`; const dd = $("dd", d); if (!this.outs.isConnected) this.stageCol.append(this.outs); this.outs.append(d); let last = null; return { el: d, set: (s, tone) => { const k = s + "|" + (tone || ""); if (k === last) return; last = k; dd.innerHTML = s; dd.dataset.tone = tone || ""; } }; }
    legend(items) { const l = make("ul", "bench-legend"); l.innerHTML = items.map(([c, t]) => `<li><i style="background:${c}"></i>${t}</li>`).join(""); this.stageCol.append(l); return l; }
    say(html) { if (!this._say) { this._say = make("p", "bench-say"); this._say.setAttribute("aria-live", "polite"); this.stageCol.append(this._say); } if (this._say.innerHTML !== html) this._say.innerHTML = html; }

    onchange(fn) { this._watch.push(fn); return this; }
    changed(id) { this._watch.forEach((f) => f(id)); this.redraw(); }
    draw(fn) { this._draw = fn; this.redraw(); return this; }
    redraw() { if (!this._draw || this._q) return; this._q = true; requestAnimationFrame(() => { this._q = false; if (this.stages.every((s) => s.W)) this._draw(); }); }
    loop(fn) {
      this._loop = fn; const bar = $(".bench-tools", this.fig), b = make("button", "tool", ""); b.type = "button";
      const paint = () => { b.innerHTML = this.playing ? '<svg viewBox="0 0 12 12" aria-hidden="true"><path d="M2.5 1.5h2.4v9H2.5zM7.1 1.5h2.4v9H7.1z"/></svg><span>Pause</span>' : '<svg viewBox="0 0 12 12" aria-hidden="true"><path d="M2.5 1 10.5 6l-8 5z"/></svg><span>Play</span>'; this.fig.classList.toggle("is-running", this.playing); };
      b.addEventListener("click", () => { this.playing = !this.playing; paint(); this.kick(); }); bar.prepend(b); paint(); this.setPlaying = (p) => { this.playing = p; paint(); this.kick(); }; this.kick(); return this;
    }
    kick() {
      if (!this._loop || this._raf || !this.playing || !this.visible) return; let last = performance.now();
      const step = (now) => { if (!this.playing || !this.visible) { this._raf = 0; return; } const dt = Math.min(0.05, (now - last) / 1000); last = now; this.t += dt; if (this.stages.every((s) => s.W)) { this._loop(dt, this.t); if (this._draw) this._draw(); } this._raf = requestAnimationFrame(step); };
      this._raf = requestAnimationFrame(step);
    }
    skip(sec) { for (let i = 1, n = Math.round(sec * 60); i <= n; i++) { this.t += 1 / 60; this._loop(1 / 60, this.t); if (i % 15 === 0 || i === n) this._draw(); } } // fast-forward, for testing
    reset(fn) { this.resetFn = fn; return this; }
    doReset() { Object.values(this.ctl).forEach((c) => c.set(c.init, true)); this.clearPreset(); if (this.resetFn) this.resetFn(); this.changed("reset"); }
    done(key) {
      const li = $(`.try li[data-task="${key}"]`, this.fig); if (!li || li.classList.contains("done")) return;
      li.classList.add("done", "just"); P.store.set("tasks", this.taskKey(key), 1); const s = make("span", "visually-hidden", " (done)"); li.append(s);
    }
    tasksOpen(key) { const li = $(`.try li[data-task="${key}"]`, this.fig); return li && !li.classList.contains("done"); }
  }

  P.sim = (id, fn) => { P.sims[id] = fn; };
  function mountSims() {
    const figs = $$("figure.bench[data-sim]");
    const boot = (fig) => {
      if (fig._b) return fig._b; const fn = P.sims[fig.dataset.sim]; if (!fn) return null;
      const b = (fig._b = new Bench(fig));
      const r = make("button", "tool", '<svg viewBox="0 0 12 12" aria-hidden="true"><path d="M6 1.6a4.4 4.4 0 1 1-4.2 3.1" fill="none" stroke="currentColor" stroke-width="1.4"/><path d="M1 1.4v3.6h3.6z"/></svg><span>Reset</span>'); r.type = "button"; r.addEventListener("click", () => b.doReset()); $(".bench-tools", fig).append(r);
      try { fn(b); } catch (e) { console.error("simulation failed:", fig.dataset.sim, e); $(".bench-rig", fig).innerHTML = '<p class="bench-fail">This simulation couldn’t start in your browser.</p>'; }
      fig.classList.add("is-mounted"); return b;
    };
    P.boot = (id) => boot(figs.find((f) => f.dataset.sim === id));
    P.bootAll = () => figs.forEach(boot);
    if (!("IntersectionObserver" in window)) { figs.forEach((f) => { const b = boot(f); if (b) { b.visible = true; b.kick(); } }); return; }
    const near = new IntersectionObserver((es) => es.forEach((e) => { if (e.isIntersecting) { boot(e.target); near.unobserve(e.target); } }), { rootMargin: "900px 0px" });
    const seen = new IntersectionObserver((es) => es.forEach((e) => { const b = e.target._b; if (!b) return; b.visible = e.isIntersecting; if (b.visible) { b.redraw(); b.kick(); } }), { rootMargin: "60px 0px" });
    figs.forEach((f) => { near.observe(f); seen.observe(f); });
    // a bench can mount after its visibility event fired; re-check once
    window.addEventListener("scroll", () => figs.forEach((f) => { const b = f._b; if (b && !b.visible) { const r = f.getBoundingClientRect(); if (r.top < innerHeight && r.bottom > 0) { b.visible = true; b.kick(); } } }), { passive: true });
  }

  /* --------------------------------------------------------------- 5 page */
  function popovers() {
    const pop = make("div", "pop"); pop.setAttribute("role", "tooltip"); pop.id = "pop"; pop.hidden = true; document.body.append(pop);
    let terms = {}; const tj = $("#terms"); if (tj) try { terms = JSON.parse(tj.textContent); } catch (e) { /* no terms */ }
    let cur = null, timer, at = 0;
    const content = (a) => {
      if (a.dataset.term) { const t = terms[a.dataset.term]; return t ? `<b>${t.t}</b><p>${t.d}</p>` : ""; }
      return a.getAttribute("href").split(",").map(() => { const li = $(a.getAttribute("href")); if (!li) return ""; const c = li.cloneNode(true); $$(".back, .ref-note", c).forEach((x) => x.remove()); return `<span class="pop-n">${li.dataset.n}</span><p>${c.innerHTML}</p>`; }).join("");
    };
    const place = (a) => {
      const r = a.getBoundingClientRect(), w = Math.min(340, innerWidth - 24); pop.style.width = w + "px"; const ph = pop.offsetHeight; let y = r.top - ph - 10; if (y < 76) y = r.bottom + 10;
      pop.style.left = P.clamp(r.left + r.width / 2 - w / 2, 12, innerWidth - w - 12) + "px"; pop.style.top = y + "px"; at = r.top;
    };
    const show = (a) => {
      clearTimeout(timer); const h = content(a); if (!h) return; cur = a; pop.innerHTML = h; pop.className = "pop" + (a.dataset.term ? " is-term" : ""); pop.hidden = false; a.setAttribute("aria-describedby", "pop");
      place(a); requestAnimationFrame(() => pop.classList.add("in"));
    };
    const hide = (d = 140) => { clearTimeout(timer); timer = setTimeout(() => { pop.classList.remove("in"); pop.hidden = true; if (cur) cur.removeAttribute("aria-describedby"); cur = null; }, d); };
    const sel = "a.cite, a.term";
    document.addEventListener("pointerover", (e) => { if (e.pointerType === "touch") return; const a = e.target.closest(sel); if (a) show(a); else if (e.target.closest(".pop")) clearTimeout(timer); else if (cur) hide(); });
    document.addEventListener("focusin", (e) => { const a = e.target.closest(sel); if (a && a.matches(":focus-visible")) show(a); });
    document.addEventListener("focusout", (e) => { if (e.target.closest(sel)) hide(); });
    document.addEventListener("click", (e) => { const a = e.target.closest(sel); if (a && matchMedia("(hover: none)").matches) { if (cur !== a) { e.preventDefault(); show(a); } else hide(0); } else if (!e.target.closest(".pop")) hide(0); });
    document.addEventListener("keydown", (e) => { if (e.key === "Escape") hide(0); });
    // tabbing to a link below the fold scrolls the page: the note stays with its link then, and closes on any other scroll
    window.addEventListener("scroll", () => { if (!cur || Math.abs(cur.getBoundingClientRect().top - at) < 3) return; if (cur.matches(":focus-visible")) place(cur); else hide(0); }, { passive: true });
  }

  function quiz() {
    const root = $(".quiz"); if (!root) return; const ch = chapterId(), qs = $$(".q", root), saved = P.store.get("quiz", ch) || {}, tally = $(".quiz-tally", root);
    const count = () => { const o = P.store.get("quiz", ch) || {}, right = qs.filter((_, i) => o[i]).length; if (tally) tally.textContent = `${right} of ${qs.length} answered correctly`; if (right === qs.length) complete(true); };
    const settle = (q, i, input, quiet) => {
      const ok = input.value === q.dataset.a; $$("label", q).forEach((l) => l.classList.remove("right", "wrong")); input.closest("label").classList.add(ok ? "right" : "wrong"); q.classList.toggle("is-right", ok); q.classList.toggle("is-wrong", !ok);
      $(".verdict", q).textContent = ok ? "Right." : "Not quite. Have another go."; const why = $(".why", q); if (ok) why.hidden = false;
      if (ok && !quiet) { const o = P.store.get("quiz", ch) || {}; o[i] = 1; P.store.set("quiz", ch, o); count(); }
    };
    qs.forEach((q, i) => { $$("input", q).forEach((inp) => { inp.addEventListener("change", () => settle(q, i, inp)); if (saved[i] && inp.value === q.dataset.a) { inp.checked = true; settle(q, i, inp, true); } }); });
    count();
  }
  function complete(on) { const ch = chapterId(); if (!ch) return; if (on && P.store.get("done", ch)) return; P.store.set("done", ch, on ? 1 : 0); }
  function doneButton() {
    const b = $("[data-done]"); if (!b) return; const ch = chapterId();
    const paint = () => { const d = !!P.store.get("done", ch); b.setAttribute("aria-pressed", String(d)); $("span", b).textContent = d ? "Chapter complete" : "Mark chapter complete"; document.body.classList.toggle("ch-done", d); };
    b.addEventListener("click", () => complete(!P.store.get("done", ch))); document.addEventListener("primer:progress", paint); paint();
  }
  function contents() {
    const nav = $(".toc"); if (!nav) return; const links = $$("a", nav), map = links.map((a) => document.getElementById(a.getAttribute("href").slice(1)));
    const on = () => { let k = 0; map.forEach((el, i) => { if (el && el.getBoundingClientRect().top < innerHeight * 0.34) k = i; }); links.forEach((a, i) => { const c = i === k; a.classList.toggle("on", c); if (c) a.setAttribute("aria-current", "true"); else a.removeAttribute("aria-current"); }); };
    on(); window.addEventListener("scroll", on, { passive: true });
    // on small screens the contents list is a drop-down
    const t = $(".toc-t", nav), b = make("button", "toc-btn", t.textContent); b.type = "button"; b.setAttribute("aria-expanded", "false"); t.after(b);
    const set = (o) => { nav.classList.toggle("open", o); b.setAttribute("aria-expanded", String(o)); };
    b.addEventListener("click", () => set(!nav.classList.contains("open"))); links.forEach((a) => a.addEventListener("click", () => set(false)));
    document.addEventListener("click", (e) => { if (!nav.contains(e.target)) set(false); }); nav.addEventListener("keydown", (e) => { if (e.key === "Escape") { set(false); b.focus(); } });
  }
  function progressMarks() {
    const paint = () => { const o = P.store.read(), d = o.done || {}; $$("[data-ch]").forEach((el) => el.classList.toggle("is-done", !!d[el.dataset.ch])); };
    document.addEventListener("primer:progress", paint); paint();
  }

  P.$ = $; P.$$ = $$; P.make = make;
  const boot = () => { mountSims(); popovers(); quiz(); doneButton(); contents(); progressMarks(); if (P.ready) P.ready.forEach((f) => f()); P.isReady = true; };
  P.onready = (f) => { if (P.isReady) f(); else (P.ready = P.ready || []).push(f); };
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", boot); else setTimeout(boot, 0);
})();
