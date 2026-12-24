/* =========================================================================
   The NeuroHack page: the team's dance game, rebuilt for the browser from
   dance_sim_game.py (same rules, same look, no song), a replay of what the
   decoder really predicted, and how well it read each control.
   ========================================================================= */
(function () {
  "use strict";
  const { $, $$, reduceMotion } = window.NTPSite, A = window.NTPArt, { clamp, mix, box, disc, G, NAMES } = A;
  const TEXT = A.fonts.TEXT;

  /* --------------------------------------------------------------- the game */
  const MOVES = Object.keys(NAMES), BITS = Math.log2(MOVES.length - 1), TRIAL = 60;   // 14 moves, 60 seconds: the challenge's rules
  const KEYS = { 1: "A", 2: "B", 3: "X", 4: "Y", 5: "LB", 6: "RB", w: "L_UP", a: "L_LEFT", d: "L_RIGHT", s: "L_DOWN", x: "L_DOWN", i: "R_UP", j: "R_LEFT", l: "R_RIGHT", k: "R_DOWN", ",": "R_DOWN" };
  const CAPS = { A: "1", B: "2", X: "3", Y: "4", LB: "5", RB: "6", L_UP: "W", L_LEFT: "A", L_RIGHT: "D", L_DOWN: "S", R_UP: "I", R_LEFT: "J", R_RIGHT: "L", R_DOWN: "K" };
  const PAD = ["A", "B", "X", "Y", "LB", "RB"];   // the first six buttons of a standard gamepad
  const LIST = [["Typing with a brain implant", 8.6, "Jude et al., 2026"], ["Handwriting with one", 6.2, "Willett et al., 2021"], ["Moving a cursor with one", 2.4, "Pandarinath et al., 2017"], ["Spelling with an EEG cap", 0.4, "0.1 to 0.4, several studies"]];
  const pick = () => MOVES[Math.floor(Math.random() * MOVES.length)], aim = (dx, dy) => (Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? "RIGHT" : "LEFT") : dy > 0 ? "DOWN" : "UP");

  function game(root) {
    const canvas = $("canvas", root), start = $(".game-start", root), over = $(".game-over", root), stop = $("[data-stop]", root), say = $("[data-say]", root), chips = $$("[data-odds]", root);
    let mode = "demo", odds = 1, queue, seen, wrong, misheard, streak, best, frown, size, goal, flash, flashFor, slide, clock, t = 0, fish, word, wordFor, gone = null, next = 1, spots = null, held = null;
    const reset = () => { queue = [pick(), pick(), pick()]; seen = wrong = misheard = streak = best = 0; frown = false; size = goal = 0.6; flash = null; flashFor = slide = clock = 0; fish = []; word = ""; wordFor = 0; };
    const rate = () => (clock > 0 ? (BITS * Math.max(seen - 2 * wrong, 0)) / clock : 0);   // right − wrong, and right = seen − wrong

    function answer(pressed) {
      let heard = pressed; if (Math.random() >= odds) { do heard = pick(); while (heard === pressed); misheard++; }
      const right = heard === queue[0]; seen++;
      if (right) { streak++; best = Math.max(best, streak); goal = Math.min(1, goal + 0.05); } else { wrong++; streak = 0; goal = Math.max(0.15, goal - 0.1); if (!reduceMotion) for (let i = 0; i < 2; i++) sardine(); }
      frown = !right; flash = right ? G.green : G.red; flashFor = 0.3; slide = 1;
      if (heard !== pressed) { word = `The decoder heard: ${NAMES[heard]}`; wordFor = 1.8; }
      gone = queue.shift(); queue.push(pick());
      if (mode === "play" && say) say.textContent = `${right ? "Right" : "Wrong"}. Next: ${NAMES[queue[0]]}, key ${CAPS[queue[0]]}.`;
    }
    // in the original's own coordinates: the stage is 806 wide and 900 high
    function sardine() {
      const left = Math.random() < 0.5, R = (a, b) => a + (b - a) * Math.random(), x = left ? R(10, 60) : R(746, 796), y = R(160, 420), dx = 393 + R(-40, 40) - x, dy = R(220, 380) - y, d = Math.hypot(dx, dy), v = R(500, 750);
      fish.push({ x, y, vx: (dx / d) * v, vy: (dy / d) * v, age: 0 });
    }
    function drawFish(ctx, s) {
      ctx.save(); ctx.translate(s.x, s.y); ctx.rotate(Math.atan2(s.vy, s.vx)); if (s.vx < 0) ctx.scale(1, -1); ctx.globalAlpha = clamp(1.6 * (1 - s.age / 1.2));
      const oval = (c, x, y, w, h) => { ctx.fillStyle = c; ctx.beginPath(); ctx.ellipse(x, y, w, h, 0, 0, A.TAU); ctx.fill(); };
      ctx.fillStyle = "#5f8796"; ctx.beginPath(); ctx.moveTo(-38, 0); ctx.lineTo(-60, -16); ctx.lineTo(-60, 16); ctx.closePath(); ctx.fill();
      oval("#769eac", 0, 0, 40, 13); oval("#507891", 0, -6.5, 40, 6.5); oval("rgba(210,230,235,.55)", -6, -1, 20, 4.5);
      ctx.strokeStyle = "#b4d2dc"; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(-32, 0); ctx.lineTo(20, 0); ctx.stroke(); disc(ctx, 20, -3, 5, "#0f0f19"); disc(ctx, 22, -5, 2, "#fff");
      ctx.restore();
    }

    const write = (ctx, s, x, y, px, { w = 400, c = G.ink, a = "left" } = {}) => { ctx.font = `${w} ${px}px ${TEXT}`; ctx.fillStyle = c; ctx.textAlign = a; ctx.textBaseline = "middle"; ctx.fillText(s, x, y); };
    function card(ctx, [x, y, w, h], a, first, title) {
      const r = Math.min(18, w * 0.045), head = title ? Math.max(26, h * 0.17) : 0, m = w * 0.045;
      box(ctx, x, y, w, h, r); ctx.fillStyle = first ? "#fdfdfb" : G.panel; ctx.fill(); ctx.lineWidth = first ? Math.max(3, w * 0.009) : 1.5; ctx.strokeStyle = first ? flash || G.glow : G.edge; ctx.stroke();
      if (title) {
        const px = clamp(head * 0.52, 13, 19); write(ctx, NAMES[a], x + m, y + head * 0.62, px, { w: 600 });
        if (fine) { const cw = px * 1.75; box(ctx, x + w - m - cw, y + head * 0.62 - px * 0.82, cw, px * 1.64, px * 0.32); ctx.fillStyle = first ? G.ink : "#fff"; ctx.fill(); ctx.lineWidth = 1.2; ctx.strokeStyle = first ? G.ink : "#b9ad95"; ctx.stroke(); write(ctx, CAPS[a], x + w - m - cw / 2, y + head * 0.64, px * 0.92, { w: 600, c: first ? "#fff" : G.ink, a: "center" }); }
      }
      return A.controller(ctx, x + m, y + head + h * 0.05, w - 2 * m, h - head - h * 0.11, a, { press: 0 });
    }

    const fine = matchMedia("(hover: hover)").matches;
    function draw() {
      const { ctx, W, H } = A.fit(canvas); ctx.clearRect(0, 0, W, H); ctx.fillStyle = G.bg; ctx.fillRect(0, 0, W, H);
      const wide = W >= 640, left = wide ? W * 0.56 : W, low = wide ? 0 : W * 0.63, k = Math.min((H - low) / 900, left / (wide ? 806 : 700)), hot = streak >= 10 && !reduceMotion, party = reduceMotion ? 0.6 : t;
      const cx = wide ? left / 2 - 10 * k : left * 0.4, floor = H - low - (wide ? 110 : 62) * k;
      ctx.save(); ctx.beginPath(); ctx.rect(0, 0, left, H - low); ctx.clip();
      ctx.fillStyle = "#e1d6c0"; ctx.beginPath(); ctx.ellipse(cx, floor + 12 * k, 340 * k, 32 * k, 0, 0, A.TAU); ctx.fill();
      if (hot) A.lasers(ctx, cx, 72 * k, W + H, t, k);
      A.notes(ctx, 0, 150 * k, left, H - low - 200 * k, party, 21 * k);
      A.dancer(ctx, party * (mode === "over" ? 0 : 1), cx, floor, size * k, { frown });
      if (hot) A.discoBall(ctx, cx, 70 * k, 66 * k, t);
      ctx.save(); ctx.translate(cx - 393 * k, floor - 790 * k); ctx.scale(k, k); fish.forEach((s) => drawFish(ctx, s)); ctx.restore();
      if (streak >= 3 && (wide || mode !== "demo")) {
        const p = reduceMotion ? 0 : (Math.sin(t * 6) + 1) / 2, u = wide ? k : k * 1.25, bw = (250 + 14 * p) * u, bh = (96 + 14 * p) * u, x = wide ? left - bw - 28 * u : 14, y = H - low - bh - (wide ? 28 : 16) * u;
        box(ctx, x, y, bw, bh, 16 * u); ctx.fillStyle = `rgb(255,${Math.round(120 + 50 * p)},30)`; ctx.fill(); ctx.lineWidth = 3 * u; ctx.strokeStyle = "#ffe6b4"; ctx.stroke();
        ctx.fillStyle = "#fff"; ctx.beginPath(); for (let i = 0; i < 10; i++) { const a = ((-90 + i * 36) * Math.PI) / 180, r = (i % 2 ? 12.5 : 30 + 5 * p) * u; ctx.lineTo(x + 50 * u + r * Math.cos(a), y + bh / 2 + r * Math.sin(a)); } ctx.closePath(); ctx.fill();
        write(ctx, "Hot streak", x + 168 * u, y + bh * 0.32, Math.max(11, 20 * u), { w: 600, c: "#3a1400", a: "center" }); write(ctx, "×" + streak, x + 168 * u, y + bh * 0.67, Math.max(17, 36 * u), { w: 700, c: "#3a1400", a: "center" });
      }
      ctx.restore();
      // bit rate and clock
      const u = Math.max(k, wide ? 0.62 : 0.5), bx = wide ? 28 * k : 12, by = wide ? 26 * k : 12, bw = 252 * u, bh = 150 * u, secs = Math.ceil(TRIAL - clock);
      box(ctx, bx, by, bw, bh, 16 * u); ctx.fillStyle = "rgba(252,252,250,.94)"; ctx.fill(); ctx.lineWidth = 1.5; ctx.strokeStyle = G.edge; ctx.stroke();
      write(ctx, rate().toFixed(2), bx + 18 * u, by + 40 * u, 46 * u, { w: 700 }); const rw = ctx.measureText(rate().toFixed(2)).width; write(ctx, "bits/sec", bx + 26 * u + rw, by + 47 * u, Math.max(11.5, 19 * u), { w: 500, c: "#5d5648" });
      write(ctx, `${secs} s`, bx + 18 * u, by + 87 * u, Math.max(13, 24 * u), { w: 600, c: secs <= 10 && mode === "play" ? "#b3261e" : "#2f58b8" });
      write(ctx, `${seen - wrong} right, ${wrong} wrong`, bx + 18 * u, by + 122 * u, Math.max(11.5, 19 * u), { c: "#4b4538" });
      if (wordFor > 0) { const px = Math.max(12.5, 21 * k); ctx.font = `600 ${px}px ${TEXT}`; const ww = ctx.measureText(word).width + 24; const wx = wide ? cx - ww / 2 : 12, wy = by + bh + 12; box(ctx, wx, wy, ww, px * 2, 8); ctx.fillStyle = G.ink; ctx.fill(); write(ctx, word, wx + 12, wy + px * 1.05, px, { w: 600, c: "#fff" }); }
      // what to press
      const s = slide * slide; ctx.save();
      if (wide) {
        ctx.fillStyle = "#e3d8c2"; ctx.fillRect(left, 0, 2, H); ctx.beginPath(); ctx.rect(left + 2, 0, W - left, H); ctx.clip();
        const m = 20 * k, gap = 14 * k, w = W - left - 2 * m - 2, h = (H - 2 * m - 2 * gap) / 3;
        if (s > 0 && gone) { ctx.globalAlpha = s; card(ctx, [left + m + 2, m + (s - 1) * (h + gap), w, h], gone, true, true); ctx.globalAlpha = 1; }
        for (let i = 2; i >= 0; i--) { const c = card(ctx, [left + m + 2, m + (i + s) * (h + gap), w, h], queue[i], i === 0, true); if (!i) spots = c; }
      } else {
        const mw = Math.min(128, W * 0.33), mh = mw * 0.6; for (let i = 1; i < 3; i++) card(ctx, [W - mw - 12, 12 + (i - 1 + s) * (mh + 8), mw, mh], queue[i], false, false);
        ctx.fillStyle = "#e9dfca"; ctx.fillRect(0, H - low, W, low); spots = card(ctx, [10, H - low + 8, W - 20, low - 18], queue[0], true, true);
      }
      ctx.restore();
    }

    /* pressing things: keys, mouse and fingers on the lit controller, a real controller */
    const where = (e) => { const r = canvas.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; };
    canvas.addEventListener("pointerdown", (e) => {
      if (mode !== "play" || !spots) return; e.preventDefault(); const [x, y] = where(e), S = spots;
      for (const side of ["L", "R"]) { const [sx, sy] = S.sticks[side], d = Math.hypot(x - sx, y - sy); if (d < S.ring * 1.5) { if (d > S.ring * 0.3) answer(`${side}_${aim(x - sx, y - sy)}`); else { held = { side, x, y }; canvas.setPointerCapture(e.pointerId); } return; } }
      for (const b of ["LB", "RB"]) { const q = S[b]; if (x > q.x - 8 && x < q.x + q.w + 8 && y > q.y - 12 && y < q.y + q.h + 10) return answer(b); }
      const near = Object.entries(S.face).map(([n, p]) => [Math.hypot(x - p[0], y - p[1]), n]).sort((a, b) => a[0] - b[0])[0]; if (near[0] < S.br * 2) answer(near[1]);
    });
    canvas.addEventListener("pointermove", (e) => { if (!held) return; const [x, y] = where(e); if (Math.hypot(x - held.x, y - held.y) > 12) { answer(`${held.side}_${aim(x - held.x, y - held.y)}`); held = null; } });
    ["pointerup", "pointercancel"].forEach((n) => canvas.addEventListener(n, () => (held = null)));
    document.addEventListener("keydown", (e) => {
      if (mode !== "play" || e.ctrlKey || e.metaKey || e.altKey) return;
      if (e.key === "Escape") { idle(); return; }
      const a = KEYS[e.key.toLowerCase()]; if (a) { e.preventDefault(); if (!e.repeat) answer(a); }
    });
    const was = {};
    function pads() {
      for (const p of navigator.getGamepads ? navigator.getGamepads() : []) {
        if (!p) continue; const w = was[p.index] || (was[p.index] = { b: [], s: [true, true] });
        p.buttons.forEach((b, i) => { if (b.pressed && !w.b[i]) { if (i === 9 && mode !== "play") play(); else if (mode === "play" && PAD[i]) answer(PAD[i]); } w.b[i] = b.pressed; });
        [0, 1].forEach((i) => { const x = p.axes[i * 2] || 0, y = p.axes[i * 2 + 1] || 0, m = Math.hypot(x, y); if (m < 0.35) w.s[i] = true; else if (m > 0.6 && w.s[i]) { w.s[i] = false; if (mode === "play") answer(`${"LR"[i]}_${aim(x, y)}`); } });
      }
    }

    function play() { reset(); mode = "play"; start.hidden = true; over.hidden = true; stop.hidden = false; root.classList.add("playing"); if (document.activeElement && root.contains(document.activeElement)) document.activeElement.blur(); root.focus({ preventScroll: true }); if (say) say.textContent = `Go. ${NAMES[queue[0]]}, key ${CAPS[queue[0]]}.`; begin(); }
    function idle() { reset(); mode = "demo"; start.hidden = false; over.hidden = true; stop.hidden = true; root.classList.remove("playing"); if (reduceMotion) pose(); begin(); }
    function finish() {
      mode = "over"; stop.hidden = true; root.classList.remove("playing"); const b = (BITS * Math.max(seen - 2 * wrong, 0)) / TRIAL, rows = [...LIST, ["You, just now", b, `${seen - wrong} right, ${wrong} wrong`, true]].sort((x, y) => y[1] - x[1]), top = Math.max(9, b);
      $("[data-rate]", over).textContent = b.toFixed(2);
      $("[data-sum]", over).textContent = seen ? `${seen - wrong} right, ${wrong} wrong, longest streak ${best}.${misheard ? ` The decoder misheard you ${misheard} time${misheard > 1 ? "s" : ""}.` : ""}` : "You didn't press anything, which is at least a perfect record.";
      $("[data-bars]", over).innerHTML = rows.map(([n, v, src, me]) => `<li${me ? ' class="me"' : ""}><span>${n}</span><b>${src.startsWith("0.1") ? "0.1–0.4" : (me ? "" : "~") + v.toFixed(1)}</b><i style="--v:${(v / top).toFixed(3)}"></i><small>${src}</small></li>`).join("");
      over.hidden = false; $("button", over).focus({ preventScroll: true }); if (say) say.textContent = "";
    }
    function pose() { seen = 31; wrong = 2; clock = 24; streak = 6; size = goal = 0.85; queue = ["L_UP", "X", "R_LEFT"]; }

    let raf = 0, on = false, before = 0;
    function frame(now) {
      raf = 0; if (!on) return; const dt = Math.min(0.05, (now - before) / 1000); before = now; t += dt;
      if (mode !== "over") {
        clock += dt; flashFor -= dt; if (flashFor <= 0) flash = null; wordFor -= dt; slide = Math.max(0, slide - dt / 0.13);
        size = mix(size, goal, 1 - Math.exp(-dt * 7));
        fish.forEach((s) => { s.x += s.vx * dt; s.y += s.vy * dt; s.vy += 300 * dt; s.age += dt; }); fish = fish.filter((s) => s.age < 1.2);
      }
      if (mode === "demo") {   // the game plays itself until somebody takes over
        next -= dt; if (next <= 0) { next = 0.5 + Math.random() * 0.45; answer(Math.random() < 0.94 ? queue[0] : pick()); }
        if (clock >= TRIAL) reset();
      }
      pads();
      if (mode === "play" && clock >= TRIAL) { clock = TRIAL; finish(); }
      draw(); if (mode === "over" || (mode === "demo" && reduceMotion)) return;
      raf = requestAnimationFrame(frame);
    }
    const begin = () => { if (on && !raf) { before = performance.now(); raf = requestAnimationFrame(frame); } };
    $$("[data-play]", root).forEach((b) => b.addEventListener("click", play)); stop.addEventListener("click", idle);
    chips.forEach((c) => c.addEventListener("click", () => { odds = +c.dataset.odds; chips.forEach((x) => x.setAttribute("aria-pressed", String(x === c))); }));
    reset(); if (reduceMotion) pose(); draw();
    new ResizeObserver(() => { if (!raf) draw(); }).observe(canvas);
    new IntersectionObserver(([en]) => { on = en.isIntersecting; begin(); }).observe(canvas);
    if (document.fonts) document.fonts.ready.then(() => { if (!raf) draw(); });
    root.classList.add("ready");
  }

  /* --------------------------------------- what the decoder really predicted */
  const TRUE = "#3f63cf", PRED = "#c2590c", INK = "#011f5b";
  function trace(root) {
    const D = window.NTP_TRACE; if (!D) return;
    const stick = $("[data-stick]", root), lines = $("[data-lines]", root), range = $("input", root), hold = $("[data-hold]", root), n = D.x[0].length, end = (n - 1) / D.hz;
    let t = 1.2, run = !reduceMotion, on = false, raf = 0, before = 0;
    const at = (a, s) => { const i = clamp(s * D.hz, 0, n - 1), j = Math.floor(i); return mix(a[j], a[Math.min(n - 1, j + 1)], i - j) / 100; };
    function drawStick() {
      const { ctx, W, H } = A.fit(stick); ctx.clearRect(0, 0, W, H); const R = Math.min(W, H) * 0.42, cx = W / 2, cy = H / 2;
      disc(ctx, cx, cy, R * 1.09, "#b0a48e"); disc(ctx, cx, cy, R, "#fcf8ee"); ctx.strokeStyle = "rgba(1,31,91,.18)"; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(cx - R, cy); ctx.lineTo(cx + R, cy); ctx.moveTo(cx, cy - R); ctx.lineTo(cx, cy + R); ctx.stroke();
      [[0, TRUE], [1, PRED]].forEach(([k, c]) => {
        for (let q = 18; q >= 1; q--) { const s = t - q * 0.03, s2 = s + 0.03; if (s < 0) continue; ctx.strokeStyle = c; ctx.globalAlpha = 0.5 * (1 - q / 19); ctx.lineWidth = R * 0.075; ctx.lineCap = "round"; ctx.beginPath(); ctx.moveTo(cx + at(D.x[k], s) * R * 0.86, cy - at(D.y[k], s) * R * 0.86); ctx.lineTo(cx + at(D.x[k], s2) * R * 0.86, cy - at(D.y[k], s2) * R * 0.86); ctx.stroke(); }
        ctx.globalAlpha = 1; const x = cx + at(D.x[k], t) * R * 0.86, y = cy - at(D.y[k], t) * R * 0.86; disc(ctx, x, y, R * 0.115, "#fcf8ee"); disc(ctx, x, y, R * 0.09, c);
      });
    }
    function drawLines() {
      const { ctx, W, H } = A.fit(lines); ctx.clearRect(0, 0, W, H); const rows = [["Left stick, sideways", D.x, -1, 1], ["Left stick, up and down", D.y, -1, 1], ["A button", D.a, 0, 1]], h = (H - 24) / 3, X = (i) => (i / (n - 1)) * W;
      rows.forEach(([name, d, lo, hi], r) => {
        const top = r * h + 22, bot = r * h + h - 8, Y = (v) => bot - ((v / 100 - lo) / (hi - lo)) * (bot - top); ctx.strokeStyle = "rgba(1,31,91,.16)"; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(0, Y(0)); ctx.lineTo(W, Y(0)); ctx.stroke();
        d.forEach((a, k) => { ctx.beginPath(); a.forEach((v, i) => (i ? ctx.lineTo(X(i), Y(v)) : ctx.moveTo(X(i), Y(v)))); ctx.strokeStyle = k ? PRED : TRUE; ctx.lineWidth = 2; ctx.lineJoin = "round"; ctx.stroke(); });
        write(ctx, name, 0, r * h + 9); d.forEach((a, k) => { const y = Y(at(a, t) * 100); disc(ctx, X(t * D.hz), y, 6, "#f3ecda"); disc(ctx, X(t * D.hz), y, 4.2, k ? PRED : TRUE); });
      });
      ctx.strokeStyle = INK; ctx.globalAlpha = 0.5; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(X(t * D.hz), 0); ctx.lineTo(X(t * D.hz), H - 20); ctx.stroke(); ctx.globalAlpha = 1;
      for (let q = 0; q <= 16; q += 4) { ctx.textAlign = q === 0 ? "left" : q === 16 ? "right" : "center"; write(ctx, q ? `${q} s` : "0", Math.min(W, X(q * D.hz)), H - 6, "#4a5570", true); } ctx.textAlign = "left";
    }
    const write = (ctx, s, x, y, c = "#0d1a33", keep) => { ctx.font = `500 13px ${TEXT}`; ctx.fillStyle = c; if (!keep) ctx.textAlign = "left"; ctx.textBaseline = "middle"; ctx.fillText(s, x, y); };
    const draw = () => { drawStick(); drawLines(); range.value = Math.round(t * 10) / 10; };
    const frame = (now) => { raf = 0; if (!on || !run) return; t += Math.min(0.05, (now - before) / 1000); before = now; if (t > end) t = 0; draw(); raf = requestAnimationFrame(frame); };
    const go = () => { hold.textContent = run ? "Pause" : "Replay"; if (on && run && !raf) { before = performance.now(); raf = requestAnimationFrame(frame); } };
    const seek = (s) => { run = false; t = clamp(s, 0, end); go(); draw(); };
    hold.addEventListener("click", () => { run = !run; go(); }); range.max = end; range.addEventListener("input", () => seek(+range.value));
    const scrub = (e) => { const r = lines.getBoundingClientRect(); seek(((e.clientX - r.left) / r.width) * end); };
    lines.addEventListener("pointerdown", (e) => { lines.setPointerCapture(e.pointerId); scrub(e); }); lines.addEventListener("pointermove", (e) => { if (lines.hasPointerCapture(e.pointerId)) scrub(e); });
    draw(); go(); new ResizeObserver(() => { if (!raf) draw(); }).observe(root); new IntersectionObserver(([en]) => { on = en.isIntersecting; go(); }).observe(root); if (document.fonts) document.fonts.ready.then(draw);
    const body = $("tbody", root); if (body) { let s = ""; for (let i = 0; i < n; i += 5) s += `<tr><td>${(i / D.hz).toFixed(1)}</td>${[D.x, D.y, D.a].map((d) => `<td>${(d[0][i] / 100).toFixed(2)}</td><td>${(d[1][i] / 100).toFixed(2)}</td>`).join("")}</tr>`; body.innerHTML = s; }
  }

  /* ----------------------------------------------- how well each control was read */
  const SCORES = [["Left stick, sideways", 0.768, 0.3], ["Left stick, up and down", 0.68, 0.353], ["Right stick, sideways", 0.699, 0.351], ["Right stick, up and down", 0.663, 0.276], ["Button 1", 0.58, 0.221], ["Button 2", 0.73, 0.251], ["Button 3", 0.53, 0.13], ["Button 4", 0.574, 0.241], ["Button 5", 0.623, 0.541], ["Button 6", 0.858, 0.252]];
  function scores(root) {
    const svg = $("svg", root), read = $(".score-read", root), rowH = 36, top = 8; let sel = 0;
    const say = () => { const [name, m, h] = SCORES[sel]; read.innerHTML = `<b>${name}</b> <span>easier recordings ${m.toFixed(2)}, hard mode ${h.toFixed(2)}</span>`; $$("g.row", svg).forEach((g, i) => g.classList.toggle("on", i === sel)); };
    function draw() {
      const W = svg.clientWidth; if (!W) return; const H = top + SCORES.length * rowH + 28, small = W < 520, l = small ? 0 : 200, r = 12, X = (v) => l + 8 + v * (W - l - 8 - r), rh = small ? 48 : rowH, HH = small ? top + SCORES.length * rh + 28 : H;
      svg.setAttribute("viewBox", `0 0 ${W} ${HH}`); svg.style.height = HH + "px";
      const ticks = [0, 0.25, 0.5, 0.75, 1].map((v) => `<path class="grid" d="M${X(v).toFixed(1)} ${top}V${HH - 24}"/><text x="${X(v).toFixed(1)}" y="${HH - 6}" text-anchor="${v === 0 ? "start" : v === 1 ? "end" : "middle"}">${v}</text>`).join("");
      svg.innerHTML = ticks + SCORES.map(([name, m, h], i) => { const y = top + i * rh + (small ? 32 : rh / 2); return `<g class="row"><rect x="0" y="${top + i * rh}" width="${W}" height="${rh}"/><text class="name" x="0" y="${small ? top + i * rh + 15 : y + 4.5}">${name}</text><path class="link" d="M${X(h).toFixed(1)} ${y}H${X(m).toFixed(1)}"/><circle class="hard" cx="${X(h).toFixed(1)}" cy="${y}" r="6"/><circle class="medium" cx="${X(m).toFixed(1)}" cy="${y}" r="6.5"/></g>`; }).join("");
      $$("g.row", svg).forEach((g, i) => g.addEventListener("pointerenter", () => { sel = i; say(); })); say();
    }
    svg.addEventListener("keydown", (e) => { const d = { ArrowDown: 1, ArrowUp: -1 }[e.key]; if (!d) return; e.preventDefault(); sel = clamp(sel + d, 0, SCORES.length - 1); say(); });
    const body = $("tbody", root); if (body) body.innerHTML = SCORES.map(([n, m, h]) => `<tr><td>${n}</td><td>${m.toFixed(3)}</td><td>${h.toFixed(3)}</td></tr>`).join("");
    new ResizeObserver(draw).observe(svg); draw();
  }

  const a = $("#game"), b = $("#trace"), c = $("#scores");
  if (a) game(a); if (b) trace(b); if (c) scores(c);
})();
