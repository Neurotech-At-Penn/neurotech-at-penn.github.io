/* =========================================================================
   The Neurotech Primer — chapter plates
   One drawing per chapter, made inside the club's logo: a head seen from above.
   Drawn in code (no image files). They move gently in the chapter opening and
   on hover elsewhere; with "reduce motion" switched on they stay still.
   ========================================================================= */
(function () {
  "use strict";
  const P = window.Primer, C = P.C, TAU = Math.PI * 2;
  const cache = {};
  const once = (k, f) => cache[k] || (cache[k] = f());
  const mix = (a, b, t) => a + (b - a) * t;

  // every plate draws in head units: center (0,0), radius 1, y down. px(n) = n screen pixels
  const line = (g, pts, c, w) => { g.beginPath(); pts.forEach((p, i) => (i ? g.lineTo(p[0], p[1]) : g.moveTo(p[0], p[1]))); g.strokeStyle = c; g.lineWidth = w; g.stroke(); };
  const dot = (g, x, y, r, c) => { g.beginPath(); g.arc(x, y, r, 0, TAU); g.fillStyle = c; g.fill(); };

  const ART = {
    loop(g, t, px, col) {
      const R = 0.56, n = 4, a0 = -Math.PI / 2;
      for (let k = 0; k < 5; k++) { g.beginPath(); g.arc(0, 0, R + (k - 2) * 0.055, 0, TAU); g.strokeStyle = `rgba(133,206,209,${0.1 + (k === 2 ? 0.35 : 0)})`; g.lineWidth = px(k === 2 ? 1.6 : 1); g.stroke(); }
      const head = (t * 0.16) % 1;
      for (let i = 0; i < 90; i++) { const u = head - i / 260, a = a0 + u * TAU, w = Math.sin(u * TAU * 22) * 0.05 * Math.exp(-i / 34); dot(g, Math.cos(a) * (R + w), Math.sin(a) * (R + w), px(2.6) * (1 - i / 100), `rgba(133,206,209,${1 - i / 90})`); }
      for (let k = 0; k < n; k++) { const a = a0 + (k / n) * TAU, x = Math.cos(a) * R, y = Math.sin(a) * R; dot(g, x, y, 0.095, C.deep); g.beginPath(); g.arc(x, y, 0.095, 0, TAU); g.strokeStyle = [C.aqua, C.butter, C.lav, C.coral][k]; g.lineWidth = px(2.2); g.stroke(); dot(g, x, y, 0.034, [C.aqua, C.butter, C.lav, C.coral][k]); }
      dot(g, 0, 0, 0.07, C.red);
    },
    neurons(g, t, px) {
      const tree = once("tree", () => {
        const r = P.rng(41), segs = [];
        const grow = (x, y, a, len, w, d, root) => { let cx = x, cy = y, ca = a; const n = 5; for (let i = 0; i < n; i++) { ca += (r.u() - 0.5) * 0.42; const nx = cx + (Math.cos(ca) * len) / n, ny = cy + (Math.sin(ca) * len) / n; if (Math.hypot(nx, ny) > 0.93) return; segs.push([cx, cy, nx, ny, w * (1 - (i / n) * 0.25), d + i / n, root]); cx = nx; cy = ny; } if (d < 5) { const k = r.u() < 0.24 ? 1 : 2; for (let i = 0; i < k; i++) grow(cx, cy, ca + (k === 1 ? 0 : i ? 0.46 : -0.46) + (r.u() - 0.5) * 0.36, len * (0.74 + r.u() * 0.2), w * 0.72, d + 1, root); } };
        [-2.75, -2.2, -1.62, -1.05, -0.45, 2.75].forEach((a, i) => grow(Math.cos(a) * 0.075, -0.1 + Math.sin(a) * 0.075, a, 0.27, 0.036, 0, i)); return segs;
      });
      const beat = (t * 0.45) % 1;
      g.lineCap = "round";
      for (const [x0, y0, x1, y1, w, d] of tree) { const near = Math.exp(-(((1 - beat * 1.9) * 5.5 - d) ** 2) * 2.2), k = Math.max(near, 0.72 - d * 0.07); line(g, [[x0, y0], [x1, y1]], `rgb(${Math.round(mix(14, 133, k) + near * 100)},${Math.round(mix(52, 206, k) + near * 30)},${Math.round(mix(110, 209, k) + near * 24)})`, Math.max(px(0.9), w * 1.25)); }
      const ax = (u) => [0.03 + Math.sin(u * 3.1) * 0.06, -0.02 + u * 0.72]; for (let i = 0; i < 8; i++) { const a = ax(i / 8 + 0.02), b = ax((i + 0.78) / 8); line(g, [a, b], "rgba(240,238,233,.82)", 0.044); line(g, [a, b], C.ink, 0.013); }
      line(g, P.range(20, (i) => ax(i / 19)), C.aqua, px(1.2));
      const e = ax(1); [-0.62, -0.2, 0.24, 0.66].forEach((a) => { const q = [e[0] + Math.sin(a) * 0.19, e[1] + Math.cos(a) * 0.15]; line(g, [e, q], C.aqua, px(1.4)); dot(g, q[0], q[1], 0.021, C.aqua); });
      if (beat > 0.5) { const u = (beat - 0.5) * 2, p = ax(u); dot(g, p[0], p[1], 0.062, "rgba(255,90,78,.28)"); dot(g, p[0], p[1], 0.031, C.red); }
      dot(g, 0, -0.1, 0.115, C.aqua); dot(g, 0, -0.1, 0.042, C.ink);
    },
    brain(g, t, px) {
      // folds: level lines of a warped field, mirrored with small differences between the hemispheres
      const f = (x, y, s) => { const u = x + 0.13 * Math.sin(5.1 * y + s) + 0.06 * Math.sin(11 * x - 3 * y), v = y + 0.12 * Math.sin(5.7 * x - s * 0.7) + 0.05 * Math.sin(9.2 * y + 2 * x); return Math.sin(12.5 * u + 3.6 * v + s) + Math.sin(-5.2 * u + 12.1 * v + 0.6 * s) + 0.7 * Math.sin(8.4 * u + 9.3 * v - s); };
      const w = Math.sin(t * 0.3) * 0.25, edge = (x) => 0.9 * Math.sqrt(Math.max(0, 1 - (x / 0.78) ** 2)), rim = (s) => P.range(61, (i) => { const x = 0.05 + (i / 60) * 0.73; return [x * s, -edge(x)]; }).concat(P.range(61, (i) => { const x = 0.05 + ((60 - i) / 60) * 0.73; return [x * s, edge(x)]; }));
      [1, -1].forEach((s) => {
        const r = rim(s); g.beginPath(); r.forEach((p, i) => (i ? g.lineTo(p[0], p[1]) : g.moveTo(p[0], p[1]))); g.closePath(); g.fillStyle = "rgba(133,206,209,.1)"; g.fill(); g.strokeStyle = C.aqua; g.lineWidth = px(1.8); g.stroke();
        P.contour(g, (x, y) => f(x, y, (s > 0 ? 0.4 : 1.1) + w), [0.05, 0.79, -0.9, 0.9], 66, [0], (x, y) => [x * s, y], () => ({ c: C.aqua, w: px(1.6) }), (x, y) => Math.abs(y) < edge(x) - 0.015);
      });
      const q = 0.5 + 0.5 * Math.sin(t * 1.4); dot(g, 0.4, -0.12, 0.1 + q * 0.06, "rgba(255,90,78,.26)"); dot(g, 0.4, -0.12, 0.05, C.red);
    },
    recording(g, t, px) {
      const a = Math.sin(t * 0.5) * 0.5 + 0.6, sx = 0.3 * Math.cos(a), sy = 0.26 * Math.sin(a) - 0.12, V = (x, y) => { const dx = x - sx, dy = y - sy, r2 = dx * dx + dy * dy + 0.1; return ((dx * Math.cos(a) + dy * Math.sin(a)) / r2) * 0.62; };
      P.heat(g, -1, -1, 2, 2, 48, (u, v) => { const z = P.clamp(V(u * 2 - 1, v * 2 - 1), -1, 1); return z > 0 ? [255, 138, 107, z * 0.78] : [133, 206, 209, -z * 0.82]; });
      const M = 60, d = 2 / M; for (let L = -0.9; L < 0.95; L += 0.18) { g.beginPath(); for (let i = 0; i < M; i++) for (let j = 0; j < M; j++) { const x = -1 + i * d, y = -1 + j * d; if (x * x + y * y > 0.98) continue; const A = V(x, y) - L, B = V(x + d, y) - L, c = V(x + d, y + d) - L, D = V(x, y + d) - L, p = []; if (A * B < 0) p.push([x + (d * A) / (A - B), y]); if (B * c < 0) p.push([x + d, y + (d * B) / (B - c)]); if (D * c < 0) p.push([x + (d * D) / (D - c), y + d]); if (A * D < 0) p.push([x, y + (d * A) / (A - D)]); if (p.length >= 2) { g.moveTo(p[0][0], p[0][1]); g.lineTo(p[1][0], p[1][1]); } } g.strokeStyle = "rgba(240,238,233,.28)"; g.lineWidth = px(0.9); g.stroke(); }
      [[0, 0], [0, -0.4], [0, 0.4], [-0.4, 0], [0.4, 0], [-0.8, 0], [0.8, 0], [-0.25, -0.76], [0.25, -0.76], [-0.25, 0.76], [0.25, 0.76], [-0.33, -0.4], [0.33, -0.4], [-0.33, 0.4], [0.33, 0.4], [-0.65, -0.47], [0.65, -0.47], [-0.65, 0.47], [0.65, 0.47]].forEach(([x, y]) => { dot(g, x, y, 0.036, C.paper); dot(g, x, y, 0.017, C.ink); });
    },
    electronics(g, t, px) {
      const w = once("pcb", () => { const r = P.rng(12), o = []; for (let i = 0; i < 28; i++) { const side = i % 4, k = Math.floor(i / 4) - 3, s = k * 0.075, len = 0.13 + r.u() * 0.12 + Math.abs(k) * 0.045, ext = 0.86 - Math.abs(k) * 0.02 - r.u() * 0.1, fan = k * 0.17; o.push(P.range(4, (j) => [[s, -0.29], [s, -0.29 - len], [fan, -0.29 - len - Math.abs(fan - s)], [fan, -Math.sqrt(Math.max(0.05, ext * ext - fan * fan))]][j]).map(([x, y]) => [[x, y], [-y, x], [-x, -y], [y, -x]][side])); } return o; });
      g.lineJoin = "round"; w.forEach((p, i) => { line(g, p, "rgba(133,206,209,.5)", px(1.5)); const e = p[3]; dot(g, e[0], e[1], 0.031, i % 5 === 2 ? C.butter : C.paper); dot(g, e[0], e[1], 0.013, C.ink); const u = (t * 0.32 + i * 0.137) % 1; if (i % 3 === 0) { const seg = Math.min(2, Math.floor((1 - u) * 3)), v = (1 - u) * 3 - seg, a = p[seg], b = p[seg + 1]; dot(g, mix(a[0], b[0], v), mix(a[1], b[1], v), 0.02, C.butter); } });
      P.rrect(g, -0.29, -0.29, 0.58, 0.58, 0.03, "#030d26", C.butter, px(1.8)); dot(g, -0.22, -0.22, 0.022, C.butter);
      line(g, P.range(60, (i) => { const u = i / 59; return [-0.2 + u * 0.4, 0.02 - 0.085 * Math.sin(u * TAU * 3 + t * 2.4) * Math.sin(u * Math.PI)]; }), C.butter, px(1.7));
    },
    signals(g, t, px) {
      const parts = [[1, 0.2], [2.6, 0.13], [6.2, 0.08], [11, 0.045]], ph = t * 0.9, wv = (k, u) => Math.sin(u * TAU * parts[k][0] + ph * (0.5 + k * 0.35));
      parts.forEach(([, a], k) => { const y = -0.47 + k * 0.2, lim = Math.sqrt(1 - y * y) * 0.95; line(g, P.range(160, (i) => { const x = -lim + (i / 159) * 2 * lim; return [x, y + wv(k, x / 1.9) * a * 0.55]; }), ["rgba(185,166,255,.95)", "rgba(185,166,255,.72)", "rgba(185,166,255,.55)", "rgba(185,166,255,.42)"][k], px(1.4)); });
      const y0 = 0.5, lim = Math.sqrt(1 - y0 * y0) * 0.95; line(g, [[-lim, 0.3], [lim, 0.3]], "rgba(240,238,233,.2)", px(1));
      const sum = P.range(220, (i) => { const x = -lim + (i / 219) * 2 * lim; let v = 0; parts.forEach(([, a], k) => (v += wv(k, x / 1.9) * a)); return [x, y0 + v * 0.6]; }); line(g, sum, C.paper, px(2.3));
      for (let i = 8; i < 220; i += 16) dot(g, sum[i][0], sum[i][1], 0.019, C.lav);
    },
    "machine-learning"(g, t, px) {
      const d = once("cloud", () => { const r = P.rng(5), o = []; for (let i = 0; i < 58; i++) { const k = i % 2; o.push([(k ? 0.31 : -0.31) + r.n() * 0.2, (k ? -0.17 : 0.2) + r.n() * 0.2, k]); } return o.filter(([x, y]) => x * x + y * y < 0.82); });
      const w = Math.sin(t * 0.55) * 0.12, F = (x, y) => (x * (0.95 + w) - y * (0.62 - w) + 0.16 * Math.sin(3 * y + t * 0.5) - 0.02) * 2.3;
      P.heat(g, -1, -1, 2, 2, 48, (u, v) => { const z = Math.tanh(F(u * 2 - 1, v * 2 - 1)); return z > 0 ? [255, 138, 107, 0.05 + z * 0.3] : [133, 206, 209, 0.05 - z * 0.32]; });
      const M = 64, q = 2 / M; [-0.75, -0.38, 0, 0.38, 0.75].forEach((L) => { g.beginPath(); for (let i = 0; i < M; i++) for (let j = 0; j < M; j++) { const x = -1 + i * q, y = -1 + j * q; if (x * x + y * y > 0.98) continue; const T = (X, Y) => Math.tanh(F(X, Y)) - L, A = T(x, y), B = T(x + q, y), c = T(x + q, y + q), D = T(x, y + q), p = []; if (A * B < 0) p.push([x + (q * A) / (A - B), y]); if (B * c < 0) p.push([x + q, y + (q * B) / (B - c)]); if (D * c < 0) p.push([x + (q * D) / (D - c), y + q]); if (A * D < 0) p.push([x, y + (q * A) / (A - D)]); if (p.length >= 2) { g.moveTo(p[0][0], p[0][1]); g.lineTo(p[1][0], p[1][1]); } } g.strokeStyle = L ? "rgba(240,238,233,.22)" : C.lav; g.lineWidth = px(L ? 1 : 2.4); g.stroke(); });
      d.forEach(([x, y, k]) => dot(g, x, y, 0.036, k ? C.coral : C.aqua));
    },
    bci(g, t, px, col, R) {
      const L = "ABCDEFGHIJKLMNOPQRSTUVWXYZ1234567890", s = 0.235, step = Math.floor(t * 1.25) % 12, tr = 2, tc = 3, hold = step < 6 ? [step, -1] : [-1, step - 6];
      g.textAlign = "center"; g.textBaseline = "middle";
      for (let r = 0; r < 6; r++) for (let c = 0; c < 6; c++) { const x = (c - 2.5) * s, y = (r - 2.5) * s; if (Math.hypot(x, y) > 0.8) continue; const lit = hold[0] === r || hold[1] === c, me = r === tr && c === tc; if (me) { dot(g, x, y, 0.108, C.coral); } else if (lit) P.rrect(g, x - 0.095, y - 0.095, 0.19, 0.19, 0.03, "rgba(240,238,233,.16)"); g.save(); g.translate(x, y); g.scale(1 / R, 1 / R); g.font = `500 ${Math.max(7, R * 0.112)}px "IBM Plex Mono", monospace`; g.fillStyle = me ? C.deep : lit ? C.paper : "rgba(240,238,233,.48)"; g.fillText(L[r * 6 + c], 0, R * 0.006); g.restore(); }
    },
    mechatronics(g, t, px) {
      const L1 = 0.62, L2 = 0.5, O = [-0.3, 0.62], tip = (u) => [0.24 + 0.36 * Math.cos(u * TAU), -0.2 + 0.3 * Math.sin(u * TAU * 2) * 0.9], ik = ([x, y]) => { const dx = x - O[0], dy = O[1] - y, D = P.clamp((dx * dx + dy * dy - L1 * L1 - L2 * L2) / (2 * L1 * L2), -1, 1), b = -Math.acos(D), a = Math.atan2(dy, dx) - Math.atan2(L2 * Math.sin(b), L1 + L2 * Math.cos(b)); return [[O[0] + L1 * Math.cos(a), O[1] - L1 * Math.sin(a)], [x, y]]; };
      line(g, P.range(121, (i) => tip(i / 120)), "rgba(255,138,107,.5)", px(1.3)); g.lineCap = "round"; const u0 = (t * 0.075) % 1, n = 15;
      for (let k = n; k >= 0; k--) { const p = tip(u0 - k * 0.028), [e, h] = ik(p), a = k ? 0.09 + 0.26 * (1 - k / n) : 1, c = k ? `rgba(240,238,233,${a})` : C.paper; line(g, [O, e], c, k ? px(1.5) : 0.058); line(g, [e, h], c, k ? px(1.3) : 0.044); if (!k) { [[O, 0.062], [e, 0.05]].forEach(([q, r]) => { dot(g, q[0], q[1], r, C.ink); g.beginPath(); g.arc(q[0], q[1], r, 0, TAU); g.strokeStyle = C.coral; g.lineWidth = px(2); g.stroke(); }); dot(g, h[0], h[1], 0.04, C.coral); } else dot(g, h[0], h[1], 0.012, `rgba(255,138,107,${a + 0.2})`); }
      line(g, [[-0.52, 0.72], [-0.08, 0.72]], "rgba(240,238,233,.6)", px(2));
    },
    stimulation(g, t, px) {
      const x0 = 0.08, tipY = 0.1; for (let k = 1; k < 12; k++) { const u = ((k + t * 1.1) % 12) / 12, r = 0.05 + u * 0.88; g.beginPath(); g.ellipse(x0, tipY, r, r * 0.86, 0, 0, TAU); g.strokeStyle = `rgba(255,138,107,${0.62 * (1 - u) ** 1.35})`; g.lineWidth = px(1.7); g.stroke(); }
      line(g, [[x0, -1.02], [x0, tipY - 0.18]], "rgba(240,238,233,.88)", 0.062); [[-0.12, C.paper], [0, C.red], [0.12, C.paper], [0.24, C.paper]].forEach(([d, c]) => line(g, [[x0, tipY + d - 0.036], [x0, tipY + d + 0.036]], c, 0.072));
      const y1 = 0.7, lim = 0.58, pts = [[-lim, y1]]; for (let k = 0; k < 6; k++) { const x = -lim + 0.08 + k * 0.19; pts.push([x, y1], [x, y1 + 0.085], [x + 0.03, y1 + 0.085], [x + 0.03, y1 - 0.085], [x + 0.06, y1 - 0.085], [x + 0.06, y1]); } pts.push([lim, y1]); line(g, pts, C.coral, px(1.7));
    },
    people(g, t, px) {
      const m = once("crowd", () => { const r = P.rng(23), o = []; for (let j = -8; j <= 8; j++) for (let i = -9; i <= 9; i++) { const x = (i + (j & 1) * 0.5) * 0.108, y = j * 0.108; if (x * x + y * y < 0.84) o.push([x, y, r.u(), r.u() * TAU]); } return o; });
      m.forEach(([x, y, k, ph]) => { const on = k < 0.2, s = 0.85 + 0.15 * Math.sin(t * 1.1 + ph), c = on ? C.soft : "rgba(240,238,233,.34)"; dot(g, x, y - 0.019, 0.0165 * (on ? 1.1 : 1), c); g.beginPath(); g.ellipse(x, y + 0.026, 0.03 * (on ? s : 0.92), 0.0215, 0, Math.PI, TAU); g.fillStyle = c; g.fill(); });
    },
    toolkit(g, t, px) {
      const L = once("code", () => { const r = P.rng(31), K = [C.lav, C.paper, C.aqua, C.butter, C.coral]; return P.range(13, (i) => { const ind = [0, 0, 1, 1, 2, 2, 1, 0, 0, 1, 2, 1, 0][i], n = 2 + Math.floor(r.u() * 3); return { ind, bits: P.range(n, (k) => [0.07 + r.u() * 0.2, k ? K[Math.floor(r.u() * 5)] : K[i % 4 === 0 ? 0 : 1 + (i % 3)]]) }; }); });
      const shown = ((t * 3.2) % 22) + 3; L.forEach((l, i) => { if (i > shown) return; const y = -0.66 + i * 0.108, lim = Math.sqrt(1 - y * y) - 0.09; let x = -0.52 + l.ind * 0.1; l.bits.forEach(([w, c]) => { const e = Math.min(x + w, lim); if (e > x + 0.02) { g.globalAlpha = 0.86; P.rrect(g, x, y - 0.022, e - x, 0.044, 0.02, c); g.globalAlpha = 1; } x += w + 0.035; }); if (i === Math.floor(shown) || (shown > 12 && i === 12)) P.rrect(g, Math.min(x, lim) + 0.005, y - 0.036, 0.034, 0.072, 0.004, Math.sin(t * 6) > 0 ? C.red : "transparent"); });
    },

    /* the deep end */
    colearning(g, t, px) { // two learners circling the same point, each half correcting for the other
      const spiral = (a0, c, dir) => { const pts = P.range(150, (i) => { const u = i / 149, r = 0.86 * (1 - u) ** 1.15 + 0.03, a = a0 + dir * u * 9.2; return [Math.cos(a) * r, Math.sin(a) * r]; }); line(g, pts, c, px(1.9)); for (let k = 0; k < 9; k++) { const q = pts[Math.min(149, 9 + k * 17)]; dot(g, q[0], q[1], 0.032 - k * 0.0018, c); } const u = (t * 0.14) % 1, m = pts[Math.min(149, Math.floor(u * 150))]; dot(g, m[0], m[1], 0.075, "rgba(240,238,233,.2)"); dot(g, m[0], m[1], 0.044, C.paper); };
      [0.24, 0.46, 0.68].forEach((r) => { g.beginPath(); g.arc(0, 0, r, 0, TAU); g.strokeStyle = "rgba(240,238,233,.1)"; g.lineWidth = px(1); g.stroke(); });
      spiral(-2.2, C.aqua, 1); spiral(0.95, C.coral, 1); dot(g, 0, 0, 0.068, C.butter); dot(g, 0, 0, 0.028, C.ink);
    },
    speech(g, t, px, col, R) { // probabilities over time, and the path a decoder takes through them
      const n = 13, m = 9, s = 0.128, path = [6, 6, 2, 2, 2, 5, 5, 7, 7, 3, 3, 1, 4], now = (t * 1.6) % (n + 3), r = once("sp", () => { const q = P.rng(8); return P.range(n, () => P.range(m, () => q.u())); });
      for (let i = 0; i < n; i++) for (let j = 0; j < m; j++) { const x = (i - (n - 1) / 2) * s, y = -0.12 + (j - (m - 1) / 2) * s; if (Math.hypot(x, y) > 0.9) continue; const on = path[i] === j, seen = i <= now, a = on ? 1 : 0.08 + 0.3 * r[i][j] ** 3; P.rrect(g, x - s * 0.43, y - s * 0.43, s * 0.86, s * 0.86, 0.018, on ? (seen ? C.lav : "rgba(185,166,255,.34)") : `rgba(185,166,255,${a})`); }
      line(g, path.map((j, i) => [(i - (n - 1) / 2) * s, -0.12 + (j - (m - 1) / 2) * s]).filter((q, i) => i <= now && Math.hypot(q[0], q[1]) < 0.9), C.butter, px(2));
      g.textAlign = "center"; g.textBaseline = "middle"; ["h", "ə", "l", "oʊ"].forEach((c, i) => { g.save(); g.translate(-0.36 + i * 0.24, 0.68); g.scale(1 / R, 1 / R); g.font = `500 ${Math.max(8, R * 0.15)}px "IBM Plex Sans", sans-serif`; g.fillStyle = now > 2 + i * 3 ? C.paper : "rgba(240,238,233,.3)"; g.fillText(c, 0, 0); g.restore(); });
    },
    connections(g, t, px) { // many apparent links, one real one
      const N = once("net", () => { const r = P.rng(17), o = []; while (o.length < 15) { const a = r.u() * TAU, d = 0.2 + 0.66 * Math.sqrt(r.u()), q = [Math.cos(a) * d, Math.sin(a) * d]; if (o.every((z) => Math.hypot(z[0] - q[0], z[1] - q[1]) > 0.27)) o.push(q); } return o; });
      const bend = (a, b, k) => P.range(18, (i) => { const u = i / 17, w = Math.sin(u * Math.PI) * k; return [mix(a[0], b[0], u) - (a[1] - b[1]) * w, mix(a[1], b[1], u) + (a[0] - b[0]) * w]; });
      N.forEach((a, i) => N.forEach((b, j) => { const d = Math.hypot(a[0] - b[0], a[1] - b[1]); if (j > i && d < 0.66) { g.setLineDash([0.03, 0.028]); line(g, bend(a, b, 0.12), `rgba(133,206,209,${0.52 - d * 0.42 + 0.1 * Math.sin(t * 0.9 + i + j)})`, px(1.2)); g.setLineDash([]); } }));
      const A = N.reduce((q, z) => (z[0] < q[0] ? z : q)), B = N.reduce((q, z) => (z[0] - z[1] * 0.4 > q[0] - q[1] * 0.4 ? z : q)), w = bend(A, B, -0.2); line(g, w, C.butter, px(3)); const u = (t * 0.32) % 1, m = w[Math.floor(u * 17.99)]; dot(g, m[0], m[1], 0.036, C.paper);
      N.forEach((q) => { const on = q === A || q === B; dot(g, q[0], q[1], on ? 0.074 : 0.05, C.deep); dot(g, q[0], q[1], on ? 0.056 : 0.036, on ? C.butter : C.paper); });
    },
    timing(g, t, px) { // pulses that land in the troughs of a wave, and shrink it
      const k = 5.6, ph = t * 0.9, env = (x) => mix(0.44, 0.07, P.clamp((x + 0.75) / 1.5, 0, 1) ** 1.2), y = (x) => -0.06 - env(x) * Math.sin(x * k * 1.9 - ph), pts = P.range(220, (i) => { const x = -0.99 + (i / 219) * 1.98; return [x, y(x)]; });
      [-0.5, 0.38].forEach((v) => line(g, [[-1, v], [1, v]], "rgba(240,238,233,.12)", px(1))); line(g, pts, C.aqua, px(3)); const w = TAU / (k * 1.9);
      for (let n = -8; n < 9; n++) { const x = (ph + 4.712 + n * TAU) / (k * 1.9); if (Math.abs(x) > 0.9) continue; const q = y(x), a = P.clamp(1 - Math.abs(x) * 0.35, 0, 1); line(g, [[x, 0.93], [x, q + 0.1]], `rgba(255,138,107,${a})`, px(3.4)); g.beginPath(); g.moveTo(x, q + 0.055); g.lineTo(x - 0.036, q + 0.135); g.lineTo(x + 0.036, q + 0.135); g.closePath(); g.fillStyle = C.coral; g.fill(); dot(g, x, q, 0.03, C.paper); }
    },
    states(g, t, px) { // a flow field with three resting places, and one trajectory finding its way
      const F = [[-0.4, -0.3, C.aqua], [0.46, -0.16, C.butter], [-0.04, 0.5, C.coral]], v = (x, y) => { let a = 0, b = 0, s = 0; F.forEach(([fx, fy]) => { const dx = fx - x, dy = fy - y, w = Math.exp(-(dx * dx + dy * dy) / 0.11) + 0.02 / (dx * dx + dy * dy + 0.12); a += w * (dx - dy * 1.15); b += w * (dy + dx * 1.15); s += w; }); return [a / s, b / s]; };
      for (let i = -9; i <= 9; i++) for (let j = -9; j <= 9; j++) { const x = (i + (j & 1) * 0.5) * 0.108, y = j * 0.108; if (x * x + y * y > 0.84) continue; const [a, b] = v(x, y), n = Math.hypot(a, b) || 1, L = 0.028 + 0.05 * Math.min(1, n), c = F.reduce((q, f) => (Math.hypot(f[0] - x, f[1] - y) < Math.hypot(q[0] - x, q[1] - y) ? f : q)); g.globalAlpha = 0.5; line(g, [[x - (a / n) * L * 0.5, y - (b / n) * L * 0.5], [x + (a / n) * L * 0.5, y + (b / n) * L * 0.5]], c[2], px(1.5)); g.globalAlpha = 1; }
      const run = once("run", () => { const r = P.rng(4), o = []; let x = 0.1, y = -0.8; for (let i = 0; i < 900; i++) { const [a, b] = v(x, y); x += a * 0.03 + r.n() * 0.014; y += b * 0.03 + r.n() * 0.014; if (i % 300 === 299) { x += [0.55, -0.4, -0.2][Math.floor(i / 300)]; y += [0.1, 0.45, -0.6][Math.floor(i / 300)]; } o.push([x, y]); } return o; });
      const h = Math.floor((t * 60) % 900), tail = run.slice(Math.max(0, h - 90), h + 1); if (tail.length > 1) line(g, tail, C.paper, px(2)); F.forEach(([x, y, c]) => { dot(g, x, y, 0.07, C.deep); dot(g, x, y, 0.05, c); }); const e = run[h]; dot(g, e[0], e[1], 0.04, C.paper);
    },
    light(g, t, px) { // a field of view: donut-shaped cells that flare and fade
      const cells = once("cells", () => { const r = P.rng(29), o = []; let k = 0; while (o.length < 46 && k++ < 6000) { const a = r.u() * TAU, d = 0.94 * Math.sqrt(r.u()), x = Math.cos(a) * d, y = Math.sin(a) * d; if (o.every((z) => Math.hypot(z.x - x, z.y - y) > 0.188)) o.push({ x, y, R: 0.066 + r.u() * 0.022, p: 3 + r.u() * 6, o: r.u() * 9, e: 0.86 + r.u() * 0.28, a: r.u() * 3 }); } return o; });
      const haze = once("haze", () => { const r = P.rng(3); return P.range(130, () => { const a = r.u() * TAU, d = Math.sqrt(r.u()), b = r.u() * TAU, l = 0.04 + r.u() * 0.1, x = Math.cos(a) * d, y = Math.sin(a) * d; return [[x, y], [x + Math.cos(b) * l, y + Math.sin(b) * l]]; }); }); haze.forEach((q) => line(g, q, "rgba(133,206,209,.13)", px(1.2)));
      cells.forEach((c) => { const u = (t + c.o) % c.p, f = u < 0.12 ? u / 0.12 : Math.exp(-(u - 0.12) / 0.75), b = 0.2 + 0.8 * f; if (f > 0.12) { g.beginPath(); g.ellipse(c.x, c.y, c.R * 1.55, c.R * 1.55 * c.e, c.a, 0, TAU); g.fillStyle = `rgba(198,232,233,${f * 0.24})`; g.fill(); } g.beginPath(); g.ellipse(c.x, c.y, c.R * 0.8, c.R * 0.8 * c.e, c.a, 0, TAU); g.strokeStyle = `rgba(${Math.round(mix(133, 240, f))},${Math.round(mix(206, 250, f))},${Math.round(mix(209, 226, f))},${b})`; g.lineWidth = c.R * 0.62; g.stroke(); });
    },
    chips(g, t, px) { // a die with its pads, a coil around it, and the heat it makes
      P.heat(g, -1, -1, 2, 2, 40, (u, v) => { const x = Math.abs(u * 2 - 1), y = Math.abs(v * 2 - 1), d = Math.hypot(Math.max(0, x - 0.4), Math.max(0, y - 0.4)); return [255, 138, 107, 0.34 * Math.exp(-d / 0.2) * (0.86 + 0.14 * Math.sin(t * 1.3))]; });
      line(g, P.range(420, (i) => { const u = i / 419, a = u * TAU * 3.5 - 0.8, r = 0.7 + u * 0.19, q = 5, k = (Math.abs(Math.cos(a)) ** q + Math.abs(Math.sin(a)) ** q) ** (-1 / q); return [Math.cos(a) * r * k * 0.93, Math.sin(a) * r * k * 0.93]; }), C.butter, px(1.7));
      P.rrect(g, -0.47, -0.47, 0.94, 0.94, 0.05, "#030d26", "rgba(240,238,233,.72)", px(1.6)); const n = 11, s = 0.076, k = Math.floor(t * 9);
      for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) { const x = (i - (n - 1) / 2) * s, y = (j - (n - 1) / 2) * s, h = (i * 73 + j * 151 + Math.floor((k + i * 7 + j * 3) / 9) * 37) % 23, on = h < 2; P.rrect(g, x - 0.022, y - 0.022, 0.044, 0.044, 0.008, on ? C.butter : "rgba(133,206,209,.5)"); }
    }
  };

  function paint(cv, id, t) {
    const S = cv.clientWidth; if (!S || !ART[id]) return; const d = Math.min(2, window.devicePixelRatio || 1);
    if (cv.width !== Math.round(S * d)) { cv.width = Math.round(S * d); cv.height = Math.round(S * d); }
    const g = cv.getContext("2d"), R = S * 0.44, cy = S * 0.545, onDark = !!cv.closest(".ch-fwd, .on-ink"), ring = onDark ? "rgba(240,238,233,.75)" : C.ink, lw = Math.max(1.6, S * 0.0135), k = S < 130 ? 1.15 : S / 420 + 0.35;
    g.setTransform(d, 0, 0, d, 0, 0); g.clearRect(0, 0, S, S);
    // nose, as in the logo and in every EEG montage diagram
    g.beginPath(); g.moveTo(S / 2 - R * 0.17, cy - R * 0.985); g.lineTo(S / 2, cy - R * 1.17); g.lineTo(S / 2 + R * 0.17, cy - R * 0.985); g.strokeStyle = ring; g.lineWidth = lw; g.lineJoin = "round"; g.lineCap = "round"; g.stroke();
    g.beginPath(); g.arc(S / 2, cy, R, 0, TAU); const gr = g.createRadialGradient(S / 2 + R * 0.4, cy - R * 0.6, R * 0.1, S / 2, cy, R * 1.1); gr.addColorStop(0, "#0a3180"); gr.addColorStop(0.75, C.deep); g.fillStyle = gr; g.fill();
    g.save(); g.clip(); g.translate(S / 2, cy); g.scale(R, R); ART[id](g, t, (n) => (n * k) / R, C, R); g.restore();
    g.beginPath(); g.arc(S / 2, cy, R, 0, TAU); g.strokeStyle = ring; g.lineWidth = lw; g.stroke();
  }
  P.paintPlate = paint; P.plateArt = ART;

  P.onready(() => {
    P.$$("canvas[data-plate]").forEach((cv, i) => {
      const id = cv.dataset.plate, hero = !!cv.closest(".plate--hero"), rest = 2.3; let t = rest, raf = 0, seen = false, over = false, last = 0;
      const still = () => paint(cv, id, t); still(); new ResizeObserver(still).observe(cv);
      if (document.fonts && document.fonts.ready) document.fonts.ready.then(still);
      if (P.calm) return;
      const step = (now) => { const dt = Math.min(0.05, (now - last) / 1000); last = now; t += dt; paint(cv, id, t); raf = seen && (hero || over) ? requestAnimationFrame(step) : 0; };
      const go = () => { if (!raf) { last = performance.now(); raf = requestAnimationFrame(step); } };
      new IntersectionObserver(([e]) => { seen = e.isIntersecting; if (seen && hero) go(); }).observe(cv);
      const area = cv.closest("a") || cv; area.addEventListener("pointerenter", () => { over = true; go(); }); area.addEventListener("pointerleave", () => { over = false; }); area.addEventListener("focusin", () => { over = true; go(); }); area.addEventListener("focusout", () => { over = false; });
    });
  });
})();
