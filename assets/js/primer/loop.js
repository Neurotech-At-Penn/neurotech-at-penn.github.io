/* Chapter 0 — The loop: one signal through eight stages, and what feedback, delay and noise do to a closed loop */
(function () {
  "use strict";
  const P = window.Primer, C = P.C;
  const M = (P.models = P.models || {});

  /* ------------------------------------------------ 0.1 one intention, eight disguises
     A single made-up trial: rest, then imagine moving the right hand from t = 3 s to 7 s. Every
     stage below is computed from the one before it. */
  M.trial = (seed = 36) => {
    const fs = 250, T = 9, n = fs * T, r = P.rng(seed), t = P.range(n, (i) => i / fs), sig = (x) => 1 / (1 + Math.exp(-x));
    const intent = t.map((s) => (s >= 3 && s < 7 ? 1 : 0)), engage = t.map((s) => sig((s - 3.35) / 0.16) * (1 - sig((s - 7.4) / 0.22)));
    // cortical patch: a 11 Hz rhythm that fades while the movement is imagined, on top of background activity
    let ph = 0, w = 0; const bg = P.pink(n, r), slow = P.sosfilt(P.butter("low", 2, 0.7, fs), P.range(n, () => r.n()).concat([])), mu = new Float64Array(n), ctx = new Float64Array(n);
    for (let i = 0; i < n; i++) { w = 0.98 * w + r.n() * 0.12; ph += (2 * Math.PI * (11 + w)) / fs; mu[i] = Math.sin(ph) * (1 - 0.8 * engage[i]) * P.clamp(1 + slow[i] * 3.2, 0.62, 1.45); ctx[i] = 150 * mu[i] + 55 * bg[i]; }
    const other = P.pink(n, r), scalp = ctx.map((v, i) => v * 0.05 + other[i] * 8.5); // µV
    const blink = (s, c) => 95 * Math.exp(-0.5 * ((s - c) / 0.075) ** 2), amp = scalp.map((v, i) => v + 26 * Math.sin(2 * Math.PI * 60 * t[i]) + blink(t[i], 1.55) + blink(t[i], 5.1) + 14 * Math.sin(2 * Math.PI * 0.13 * t[i] + 1) + r.n() * 0.8);
    const lsb = 0.5, adc = amp.map((v) => Math.round(v / lsb) * lsb);
    const filt = P.sosfilt(P.butter("low", 4, 14, fs), P.sosfilt(P.butter("high", 4, 8, fs), P.sosfilt(P.notch(60, 30, fs), adc)));
    const win = fs, pow = new Float64Array(n); let acc = 0; for (let i = 0; i < n; i++) { acc += filt[i] ** 2; if (i >= win) acc -= filt[i - win] ** 2; pow[i] = 10 * Math.log10(acc / Math.min(i + 1, win) + 0.05); }
    const base = P.mean(Array.from(pow.slice(2 * fs - 100, 3 * fs))), feat = pow.map((v) => v - base), prob = feat.map((v) => sig(-(v + 4) / 1.1)); for (let i = 0; i < 1.3 * fs; i++) { feat[i] = NaN; prob[i] = NaN; }
    const cmd = prob.map((p) => (p > 0.5 ? 1 : 0)); let g = 0; const hand = cmd.map((c, i) => (g += (((c || 0) - g) * 4) / fs, g));
    return { fs, n, t, intent, engage, ctx, scalp, amp, adc, filt, feat, prob, cmd, hand };
  };
  P.sim("follow", (b) => {
    b.layout("stack");
    const D = M.trial(), rs = P.rng(17), N = 34, ras = P.range(N, (k) => { const o = [], up = k < 22; for (let i = 0; i < D.n; i++) { const e = D.engage[i], rate = up ? 7 + 17 * e : 16 - 9 * e; if (rs.u() < rate / D.fs) o.push(i / D.fs); } return o; });
    const seen = new Set(), S = [
      { k: "neurons", ch: "neurons", n: "Neurons fire", u: "34 cells, one row each", s: "You imagine closing your right hand. In the left motor cortex, some neurons speed up and others go quiet. Nobody outside your skull can see this yet." },
      { k: "cortex", ch: "brain", n: "Currents add up", u: "local field, µV", s: "Millions of synaptic currents overlap. At rest this patch of cortex hums at about 11 cycles a second. When you engage it, the hum fades. Oddly enough, the thing we’ll detect is a rhythm going <em>missing</em>." },
      { k: "scalp", ch: "recording", n: "Skull blurs it", u: "scalp voltage, µV", s: "Skull and scalp shrink the signal more than tenfold here and mix it with everything else the brain is doing. The hum is still in there, but you can no longer be sure by eye." },
      { k: "amp", ch: "electronics", n: "The room joins in", u: "electrode voltage, µV", s: "The wires pick up 60 Hz hum from the wall, the skin drifts, and two blinks tower over everything. This is what an amplifier really receives." },
      { k: "adc", ch: "electronics", n: "Voltage becomes numbers", u: "0.2 s of samples, µV", s: "The converter measures 250 times a second and rounds each value to the nearest half microvolt. From here on it’s arithmetic." },
      { k: "filt", ch: "signals", n: "Filters clean it up", u: "8–14 Hz only, µV", s: "Keep only the 8–14 Hz band and the hum, the drift and most of the blinks drop out. Now you can see the rhythm fade." },
      { k: "feat", ch: "machine-learning", n: "One number, then a guess", u: "band power, dB from rest", s: "Reduce the wiggle to one number, its power over the last second. A decoder has learned that below the dashed line usually means “imagining a movement”." },
      { k: "act", ch: "mechatronics", n: "The hand closes", u: "command and hand position", s: "The decision drives a motor and the hand closes, a good second after you thought of it. You see it move, and adjust. That last step makes it a loop." }
    ];
    let cur = 0, play = 0;
    const s = b.canvas({ h: (w) => (w < 620 ? 330 : 360), label: "The same nine-second trial shown at the chosen stage of the loop" });
    const go = (i) => { cur = (i + S.length) % S.length; b.ctl.stage.set(S[cur].k, true); mark(); b.redraw(); };
    const mark = () => { const x = S[cur]; seen.add(cur); b.say(`<b>${x.n}.</b> ${x.s} ${P.chLink(x.ch, x.ch === "brain" ? "The brain" : x.ch.replace("-", " ").replace(/^./, (c) => c.toUpperCase()))}`); if (seen.size === S.length) b.done("all"); if (seen.has(2) && cur === 5) b.done("spot"); };
    b.choice("stage", { label: "Where are we listening?", options: S.map((x, i) => [x.k, `${i + 1} ${x.n}`]), value: "neurons" });
    b.onchange((id) => { if (id === "stage" || id === "reset") { cur = Math.max(0, S.findIndex((x) => x.k === b.v.stage)); mark(); } });
    b.row(); b.button("← Back a step", () => go(cur - 1)); b.button("Next step →", () => go(cur + 1), "is-main"); b.endRow(); mark();
    b.loop((dt) => { play = (play + dt * 0.9) % (D.t[D.n - 1] + 1.2); });
    b.draw(() => {
      const { g, W, H } = s, x = S[cur], L = W < 620 ? 44 : 62, R = 20, w = W - L - R, top = 74, h = H - top - 46, now = P.calm || !b.playing ? 9 : play; s.clear();
      // the loop itself, as a strip of eight stations
      const step = (W - 60) / 8, sx = (i) => 30 + step * (i + 0.5); P.seg(g, sx(0), 30, sx(7), 30, "rgba(240,238,233,.22)", 1.5); g.beginPath(); g.moveTo(sx(7), 30); g.bezierCurveTo(sx(7), 4, sx(0), 4, sx(0), 30); g.setLineDash([3, 5]); g.strokeStyle = "rgba(240,238,233,.2)"; g.stroke(); g.setLineDash([]);
      const col = [C.aqua, C.aqua, C.butter, C.butter, C.butter, C.lav, C.lav, C.coral]; S.forEach((_, i) => { P.dot(g, sx(i), 30, i === cur ? 9 : 5.5, i <= cur ? col[i] : C.deep, col[i]); if (i === cur) P.dot(g, sx(i), 30, 3.2, C.deep); });
      const zoom = x.k === "adc", X0 = zoom ? 3.9 : 0, X1 = zoom ? 4.1 : 9, rng = { neurons: [0, N], cortex: [-330, 330], scalp: [-42, 42], amp: [-90, 140], adc: [-70, 60], filt: [-24, 24], feat: [-16, 6], act: [-0.12, 1.35] }[x.k];
      const yt = { neurons: [], cortex: [-200, 0, 200], scalp: [-30, 0, 30], amp: [-50, 0, 50, 100], adc: [-50, 0, 50], filt: [-20, 0, 20], feat: [-15, -10, -5, 0, 5], act: [[0, "open"], [1, "shut"]] }[x.k];
      const a = P.axes(g, { box: [L, top, w, h], x: [X0, X1], y: rng, yt, xt: zoom ? [[3.9, "3.90"], [3.95, "3.95"], [4, "4.00"], [4.05, "4.05"], [4.1, "4.10"]] : W < 620 ? [0, 3, 6, 9] : [0, 1, 2, 3, 4, 5, 6, 7, 8, 9], xl: "seconds", yl: x.u });
      if (!zoom) { P.rrect(g, a.X(3), top, a.X(7) - a.X(3), h, 0, "rgba(255,90,78,.09)"); P.text(g, W < 620 ? "imagining" : "imagining the movement", (a.X(3) + a.X(7)) / 2, top + 13, { align: "center", size: 10.5, c: "rgba(255,160,150,.95)" }); }
      const c = col[cur], seg = (y, t1, o) => { const xs = [], ys = [], i0 = Math.floor(X0 * D.fs), i1 = Math.min(D.n - 1, Math.ceil(Math.min(X1, t1) * D.fs)); for (let i = i0; i <= i1; i++) if (!Number.isNaN(y[i])) { xs.push(D.t[i]); ys.push(y[i]); } a.path(xs, ys, o); },
        line = (y, o = {}) => { const q = Object.assign({ c, w: 1.5 }, o); if (now < 9 && !zoom) seg(y, 9, Object.assign({}, q, { a: 0.26, fill: null })); seg(y, now < X0 ? 9 : now, q); }; // the whole trace faintly, the played part on top
      if (x.k === "neurons") { g.save(); g.beginPath(); g.rect(L, top, w, h); g.clip(); ras.forEach((o, k) => { g.fillStyle = k < 22 ? C.aqua : "rgba(240,238,233,.55)"; for (const q of o) { g.globalAlpha = q < now ? 1 : 0.26; g.fillRect(a.X(q), top + 22 + (k / N) * (h - 26), 1.5, (h - 26) / N - 1.4); } }); g.restore(); }
      else if (x.k === "adc") { seg(D.amp, 9, { c: "rgba(243,211,107,.4)", w: 1.2 }); for (let i = Math.ceil(3.9 * D.fs); i <= 4.1 * D.fs; i++) { P.seg(g, a.X(D.t[i]), a.Y(0), a.X(D.t[i]), a.Y(D.adc[i]), "rgba(243,211,107,.22)"); P.dot(g, a.X(D.t[i]), a.Y(D.adc[i]), 2.8, C.butter); } }
      else if (x.k === "feat") { P.seg(g, L, a.Y(-4), L + w, a.Y(-4), C.coral, 1.3, [6, 5]); P.text(g, "decision line", L + w - 4, a.Y(-4) + 13, { align: "right", size: 10.5, c: C.coral }); line(D.feat, { w: 2.4 }); }
      else if (x.k === "act") { line(D.intent.map((v) => v * 1), { c: "rgba(240,238,233,.4)", w: 1.3, dash: [4, 4] }); line(D.hand, { w: 2.6, fill: "rgba(255,138,107,.16)", base: 0 }); P.text(g, "what you wanted", a.X(3) + 6, a.Y(1.12), { size: 10.5 }); P.text(g, "what the hand did", a.X(4.75), a.Y(0.5), { size: 10.5, c: C.coral }); }
      else line(D[x.k === "cortex" ? "ctx" : x.k]);
      if (!zoom && now < 9) P.seg(g, a.X(now), top, a.X(now), top + h, "rgba(240,238,233,.4)", 1);
    });
  });

  /* ------------------------------------------------ 0.2 close the loop
     target T(t); the user moves an intended position p to cancel the error they can see; the decoder adds
     drift and noise; the pipeline adds a delay d; the output is smoothed with time constant tau. */
  M.Loop = class {
    constructor(seed = 8) { this.r = P.rng(seed); this.dt = 1 / 60; this.restart(); }
    restart() { this.t = 0; this.p = [0, 0]; this.c = [0, 0]; this.b = [0, 0]; this.q = []; this.err = []; }
    target(t) { return [0.6 * Math.sin(t * 0.61) + 0.17 * Math.sin(t * 1.43 + 1), 0.46 * Math.sin(t * 0.83 + 0.6) + 0.15 * Math.sin(t * 1.71)]; }
    step(o) { // o: noise, delay (s), tau (s), feedback, manual ([x, y] or null)
      const { dt, r } = this, T0 = this.target(this.t), T1 = this.target(this.t + dt), k = 3.5; this.t += dt;
      for (let i = 0; i < 2; i++) {
        this.p[i] = o.manual ? o.manual[i] : o.feedback ? P.clamp(this.p[i] + (T1[i] - T0[i]) + k * dt * (T0[i] - this.c[i]), -1.6, 1.6) : T1[i];
        this.b[i] += -this.b[i] * (dt / 7) + r.n() * Math.sqrt(dt) * (0.09 + 0.16 * o.noise);
      }
      this.q.push(this.p.slice()); const n = Math.round(o.delay / dt), src = this.q[Math.max(0, this.q.length - 1 - n)]; if (this.q.length > 120) this.q.shift();
      const a = o.tau > 0 ? 1 - Math.exp(-dt / o.tau) : 1; for (let i = 0; i < 2; i++) { const raw = src[i] + this.b[i] + r.n() * 0.3 * o.noise; this.c[i] += a * (raw - this.c[i]); }
      const e = Math.hypot(T1[0] - this.c[0], T1[1] - this.c[1]); this.err.push(e); if (this.err.length > 720) this.err.shift(); return e;
    }
  };
  P.sim("closeloop", (b) => {
    const L = new M.Loop(); let man = null, acc = 0, trail = [], seenSmooth = {}, settled = 0;
    const s = b.canvas({ h: (w) => (w < 520 ? 430 : 470), label: "A cursor chasing a moving target through a noisy, delayed decoder. Move your pointer here to steer it yourself.", touch: "grab", drag: (x, y, ph) => { if (ph === "down" && b.v.who !== "you") return false; take(x, y); }, hover: (x, y) => { take(x, y); }, leave: () => { if (b.v.who === "auto") man = null; } });
    const F = () => ({ x: 14, y: 70, w: s.W - 28, h: s.H - 70 - 84 }), toField = (x, y) => { const f = F(); return [((x - f.x) / f.w) * 2 - 1, ((y - f.y) / f.h) * 2 - 1]; }, take = (x, y) => { if (b.v.who === "you") man = toField(x, y).map((v) => P.clamp(v, -1.4, 1.4)); };
    b.legend([[C.butter, "Target"], [C.aqua, "Decoded cursor"], [C.red, "Miss distance"]]);
    b.choice("who", { label: "Who’s steering?", options: [["auto", "Autopilot"], ["you", "You"]], value: "auto" });
    b.range("noise", { label: "Decoder noise", min: 0, max: 1, step: 0.05, value: 0.25, fmt: (v) => P.fmt(v * 100, 0) + "%", color: C.coral });
    b.range("delay", { label: "Delay through the system", min: 0, max: 800, step: 20, value: 100, unit: "ms", color: C.butter });
    b.range("tau", { label: "Smoothing", min: 0, max: 600, step: 20, value: 60, unit: "ms", color: C.lav });
    b.toggle("fb", { label: "Let the user see the cursor", value: true, color: C.aqua });
    const oE = b.out("Average miss"), oT = b.out("Time on target"), oS = b.out("Verdict");
    b.onchange(() => { settled = 0; if (b.v.who === "auto") man = null; else if (!man) man = [0, 0]; });
    b.reset(() => { L.restart(); trail = []; seenSmooth = {}; man = null; });
    const tick = () => { const e = L.step({ noise: b.v.noise, delay: b.v.delay / 1000, tau: b.v.tau / 1000, feedback: b.v.fb, manual: b.v.who === "you" ? man : null }); trail.push(L.c.slice()); if (trail.length > 70) trail.shift(); settled++; return e; };
    for (let i = 0; i < 700; i++) tick(); settled = 0;
    b.loop((dt) => { acc += dt; while (acc > L.dt) { acc -= L.dt; tick(); } });
    b.draw(() => {
      const { g, W, H } = s, f = F(), px = (p) => [f.x + ((p[0] + 1) / 2) * f.w, f.y + ((p[1] + 1) / 2) * f.h], n = Math.min(420, Math.max(settled, 60)), rec = L.err.slice(-n), m = P.mean(rec), hit = rec.filter((e) => e < 0.16).length / rec.length; s.clear();
      // pipeline with pulses that take exactly the chosen delay to get through
      const names = W < 520 ? ["brain", "decode", "cursor"] : ["brain", "sensor", "amplifier", "decoder", "cursor"], y = 28, x0 = 44, x1 = W - 44; P.seg(g, x0, y, x1, y, "rgba(240,238,233,.22)", 1.5);
      const D = Math.max(0.05, b.v.delay / 1000 + b.v.tau / 1000); for (let k = 0; k < 14; k++) { const u = ((L.t / D + k / Math.max(1, Math.round(D / 0.12))) % 1), cnt = Math.max(1, Math.round(D / 0.12)); if (k < cnt) P.dot(g, x0 + u * (x1 - x0), y, 3, C.aqua); }
      names.forEach((q, i) => { const x = x0 + (i / (names.length - 1)) * (x1 - x0); P.dot(g, x, y, 6, C.deep, [C.aqua, C.butter, C.butter, C.lav, C.coral][names.length === 3 ? [0, 3, 4][i] : i]); P.text(g, q, x, y + 18, { align: "center", size: 10.5 }); });
      g.save(); g.beginPath(); g.rect(f.x, f.y, f.w, f.h); g.clip(); P.rrect(g, f.x, f.y, f.w, f.h, 10, "rgba(240,238,233,.03)", "rgba(240,238,233,.12)"); for (let i = 1; i < 8; i++) P.seg(g, f.x + (i / 8) * f.w, f.y, f.x + (i / 8) * f.w, f.y + f.h, C.grid); for (let i = 1; i < 4; i++) P.seg(g, f.x, f.y + (i / 4) * f.h, f.x + f.w, f.y + (i / 4) * f.h, C.grid);
      const T = px(L.target(L.t)), c = px(L.c); for (let i = 1; i < trail.length; i++) { const p = px(trail[i - 1]), q = px(trail[i]); P.seg(g, p[0], p[1], q[0], q[1], `rgba(133,206,209,${(i / trail.length) * 0.55})`, 2); }
      P.seg(g, T[0], T[1], c[0], c[1], "rgba(255,90,78,.55)", 1.2, [3, 4]); g.beginPath(); g.arc(T[0], T[1], 21, 0, 7); g.strokeStyle = C.butter; g.lineWidth = 2.5; g.stroke(); P.dot(g, T[0], T[1], 3, C.butter); g.globalAlpha = b.v.fb ? 1 : 0.35; P.dot(g, c[0], c[1], 15, "rgba(133,206,209,.22)"); P.dot(g, c[0], c[1], 7.5, C.aqua); g.globalAlpha = 1; if (!b.v.fb) P.text(g, "cursor hidden from the user", f.x + f.w - 12, f.y + 16, { align: "right", size: 10.5, c: C.coral });
      if (b.v.who === "you") { if (man) { const q = px(man); P.seg(g, q[0] - 7, q[1], q[0] + 7, q[1], C.paper, 1.5); P.seg(g, q[0], q[1] - 7, q[0], q[1] + 7, C.paper, 1.5); } P.text(g, "Move over this area. The cross is where you’re aiming.", f.x + 12, f.y + 16, { size: W < 520 ? 9 : 10.5 }); } g.restore();
      const a = P.axes(g, { box: [f.x, H - 58, f.w, 46], x: [0, 720], y: [0, 1], yl: "Miss distance, last 12 s" }); a.path(L.err.map((_, i) => 720 - L.err.length + i), L.err, { c: C.red, w: 1.4, fill: "rgba(255,90,78,.14)" });
      const osc = b.v.fb && b.v.who === "auto" && b.v.noise <= 0.4 && m > 0.4 && settled > 240; oE.set(P.fmt(m * 50, 0) + "% <small>of the field</small>", m < 0.1 ? "good" : m > 0.35 ? "bad" : ""); oT.set(P.fmt(hit * 100, 0) + "%", hit > 0.8 ? "good" : hit < 0.3 ? "bad" : ""); oS.set(!b.v.fb ? "Drifting" : osc ? "Overcorrecting" : m < 0.1 ? "Locked on" : m < 0.22 ? "Usable" : "Frustrating");
      if (!b.v.fb && m > 0.18 && settled > 300) b.done("drift"); if (osc && b.v.delay >= 300) b.done("osc");
      if (b.v.who === "auto" && b.v.fb && b.v.noise >= 0.8 && b.v.delay <= 200 && settled > 400) { const o = (seenSmooth[b.v.noise] = seenSmooth[b.v.noise] || {}); if (b.v.tau === 0) o.raw = m; else o.best = Math.min(o.best ?? 9, m); if (o.raw && o.best < o.raw * 0.62) b.done("smooth"); }
      if (b.v.who === "you" && settled > 900 && hit > 0.4) b.done("you");
    });
  });
})();
