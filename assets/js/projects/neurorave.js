/* =========================================================================
   The NeuroRave page: the project's own signal processing and rules, running
   in the browser on the simulated EEG that the team tested with.
   Ported from main.py, spotify_controller.py and track_pool.py in
   github.com/penn-neurotech/neuro-rave (May 4, 2026) and checked against the
   Python: same input, same numbers.
   ========================================================================= */
(function () {
  "use strict";
  const { $, $$, esc, rng, reduceMotion, MONTHS } = window.NTPSite, A = window.NTPArt;
  const { clamp, mix, MOODS, box, disc } = A;
  const PAPER = "#f0eee9", DEEP = "#000f30";

  /* ---------------------------------------------------- signal processing */
  const FS = 512, N = 512, CH = 32;
  // scipy.signal: iirnotch(60, 30), butter(4, 1–100 Hz) and butter(4, 8–13 Hz) at 512 Hz
  const NOTCH = [[0.9878763249661883, -1.4639361493904373, 0.9878763249661883], [1, -1.4639361493904373, 0.9757526499323765]];
  const WIDE = [[0.04186426265799384, 0, -0.16745705063197536, 0, 0.25118557594796304, 0, -0.16745705063197536, 0, 0.04186426265799384], [1, -4.8442602787264395, 10.119584340876292, -12.223224391839784, 9.639120060192663, -5.143488021942869, 1.76405423564653, -0.3456833972593516, 0.03389746878649089]];
  const ALPHA = [[8.186931516717484e-7, 0, -3.2747726066869936e-6, 0, 4.91215891003049e-6, 0, -3.2747726066869936e-6, 0, 8.186931516717484e-7], [1, -7.77834032073704, 26.531179656677118, -51.83068842987075, 63.42974581075515, -49.79360948649668, 24.486709143664562, -6.8968258280887325, 0.85182950941435]];
  function lfilter([b, a], x) {
    const n = b.length - 1, z = new Float64Array(n + 1), y = new Float64Array(x.length);
    for (let i = 0; i < x.length; i++) { const v = x[i], o = b[0] * v + z[0]; for (let k = 1; k <= n; k++) z[k - 1] = b[k] * v + z[k] - a[k] * o; y[i] = o; }
    return y;
  }
  const alphaPower = (x) => { const y = lfilter(ALPHA, lfilter(WIDE, lfilter(NOTCH, x))); let s = 0; for (const v of y) s += v * v; return s / y.length; };

  /* What one second does to the scores. "power" is the alpha power of each of the 32 channels. */
  function Brain() { this.first = []; this.base = null; this.streak = 0; this.sups = []; this.e = null; this.f = null; this.prev = null; this.votes = []; this.mood = null; }
  Brain.prototype.second = function (power) {
    if (this.first.length < 5) this.first.push(power);
    else if (!this.base) this.base = power.map((_, c) => this.first.reduce((s, p) => s + p[c], 0) / 5);
    let drop = 0;
    if (this.base) { for (let c = 0; c < power.length; c++) drop += clamp((this.base[c] - power[c]) / this.base[c]); drop /= power.length; }
    this.streak = drop > 0.09 ? this.streak + 1 : 0;
    const focus = Math.min(this.streak / 2.5, 1);
    this.sups.push(drop); if (this.sups.length > 15) this.sups.shift();
    let energy = 0.5;
    if (this.sups.length === 15) { const m = this.sups.reduce((a, b) => a + b) / 15; energy = Math.min(Math.sqrt(this.sups.reduce((a, b) => a + (b - m) ** 2, 0) / 15) / 0.025, 1); }
    if (this.e === null) { this.e = energy; this.f = focus; } else { this.e = 0.32 * energy + 0.68 * this.e; this.f = 0.32 * focus + 0.68 * this.f; }
    const rise = this.prev === null ? 0 : this.e - this.prev; this.prev = this.e;
    const says = propose(this.e, this.f, rise);
    this.votes.push(says); if (this.votes.length > 10) this.votes.shift();
    const count = {}; this.votes.forEach((v) => (count[v] = (count[v] || 0) + 1));
    const top = Object.keys(count).sort((a, b) => count[b] - count[a]);
    if (!(top.length > 1 && count[top[0]] === count[top[1]] && this.mood)) this.mood = top.length > 1 && count[top[0]] === count[top[1]] ? says : top[0];
    return { drop, energy: this.e, focus: this.f, rise, says, mood: this.mood };
  };
  function propose(e, f, rise) {
    if (clamp(e + 0.85 * Math.max(0, rise)) >= 0.68) return "hype";
    if (e < 0.33 && f < 0.42) return "calm";
    if (e < 0.43 && f >= 0.52) return "deep_focus";
    if (e >= 0.52 && f < 0.38) return "hype";
    return "focus";
  }
  const target = (e, f) => ({ energy: e, cheer: clamp(0.15 + 0.35 * e + 0.5 * f), tempo: 72 + e * 76 });
  const SONGS = (window.NTP_SONGS || []).map(([id, title, artist, energy, cheer, bpm, sec]) => ({ id, title, artist, energy, cheer, bpm, sec, t: (clamp(bpm, 60, 200) - 60) / 140 }));
  function nearest(e, f, k = 8, skip = []) {
    const g = target(e, f), t = (clamp(g.tempo, 60, 200) - 60) / 140;
    return SONGS.filter((s) => !skip.includes(s.id)).map((s) => [(s.energy - g.energy) ** 2 + (s.cheer - g.cheer) ** 2 + 0.85 * (s.t - t) ** 2, s]).sort((a, b) => a[0] - b[0]).slice(0, k).map((x) => x[1]);
  }

  /* the simulated listener, as in main.py: three states, 32 channels, a bit of noise */
  const noise = (() => { const R = rng("neurorave"); let spare = null; return () => { if (spare !== null) { const s = spare; spare = null; return s; } const u = Math.sqrt(-2 * Math.log(1 - R())), v = A.TAU * R(); spare = u * Math.sin(v); return u * Math.cos(v); }; })();
  const s = Math.sin, W1 = A.TAU, W9 = 9 * A.TAU, W10 = 10 * A.TAU;
  function state(name, t, c) {
    const o = 0.35 * c;
    if (name === "calm") return 1.05 * (1 + 0.03 * s(W1 * 0.05 * t + o)) * s(W10 * t) + 0.3 * s(W9 * t + 0.2) + 0.04 * s(W1 * 18 * t + 0.1);
    if (name === "focus") return 0.72 * (1 + 0.05 * s(W1 * 0.08 * t + o)) * s(W10 * t) + 0.26 * s(W1 * 18 * t + 0.15) + 0.06 * s(W1 * 22 * t + 0.3);
    return (0.35 + 0.18 * s(W1 * 0.32 * t + o)) * s(W10 * t) + 0.62 * s(W1 * 24 * t + 0.1) + 0.4 * s(W1 * 32 * t + 0.25);
  }
  const NOISE = { calm: 0.035, focus: 0.045, hype: 0.07 };
  function second(k, from, to, w, hiss = noise) {
    return Array.from({ length: CH }, (_, c) => {
      const x = new Float32Array(N);
      for (let i = 0; i < N; i++) {
        const t = (k + i / FS) * (1 + 0.015 * c); let v = state(from, t, c) + NOISE[from] * hiss();
        if (to && w > 0) v = (1 - w) * v + w * (state(to, t, c) + NOISE[to] * hiss());
        x[i] = v;
      }
      return x;
    });
  }
  window.NTPRave = { Brain, second, alphaPower, propose, nearest, target };   // for the check against the Python version

  /* ------------------------------------------------------------- live demo */
  const TURN = 30, FADE = 6, KEEP = 120;
  function demo(root) {
    const scope = $("#rave-scope", root), strip = $("#rave-strip", root), disk = $("#rave-disk", root);
    const out = Object.fromEntries($$("[data-out]", root).map((el) => [el.dataset.out, el])), said = $("[data-say]", root);
    const brain = new Brain(), past = [];
    let k = 0, now = "calm", next = null, fade = 0, auto = true, inTurn = 0, song = null, playedAt = 0, seen = null, forced = -99, recent = [], R = rng("shuffle");
    const LANES = [0, 5, 11, 17, 23, 30], SPAN = 5, ring = LANES.map(() => new Float32Array(SPAN * FS));

    function advance() {
      // the listener changes state gradually, over six seconds
      if (auto && !next && inTurn >= TURN - FADE) { next = { calm: "focus", focus: "hype", hype: "calm" }[now]; fade = 0; }
      const w = next ? fade / FADE : 0, data = second(k, now, next, w), r = brain.second(data.map(alphaPower));
      LANES.forEach((c, i) => ring[i].set(data[c], (k % SPAN) * FS));
      past.push({ k, state: next && w >= 0.5 ? next : now, mood: k < 5 ? null : r.mood, focus: r.focus, energy: r.energy, drop: r.drop });
      if (past.length > KEEP) past.shift();
      inTurn++; if (next) { fade++; if (fade >= FADE) { now = next; next = null; inTurn = 0; } }
      if (k >= 5) music(r);
      k++;
      return r;
    }
    function music(r) {
      // a new song when the old one is nearly over, or early if the mood changed and it has had 20 seconds
      let change = !song || k - playedAt >= song.sec * 0.97;
      if (seen === null) seen = r.mood; else if (r.mood !== seen) { seen = r.mood; if (k - playedAt >= 20 && k - forced >= 20) { forced = k; change = true; } }
      if (!change) return;
      const pick = nearest(r.energy, r.focus, 8, recent); song = pick[Math.floor(R() * pick.length)]; playedAt = k;
      recent.push(song.id); if (recent.length > 24) recent.shift();
      past[past.length - 1].song = song;
    }

    let spoken = "";
    function read(r) {
      const m = MOODS[r.mood];
      root.style.setProperty("--mood", m.color);
      out.mood.textContent = m.name; out.focus.textContent = r.focus.toFixed(2); out.energy.textContent = r.energy.toFixed(2);
      out.drop.textContent = Math.round(r.drop * 100) + "%";
      out.focusBar.style.transform = `scaleX(${r.focus})`; out.energyBar.style.transform = `scaleX(${r.energy})`;
      if (song && out.title.textContent !== song.title) { out.title.textContent = song.title; out.title.href = "https://open.spotify.com/track/" + song.id; out.artist.textContent = song.artist; }
      if (song) { const p = k - playedAt, t = (x) => Math.floor(x / 60) + ":" + String(Math.floor(x % 60)).padStart(2, "0"); out.time.textContent = `${t(p)} / ${t(song.sec)}`; out.timeBar.style.transform = `scaleX(${Math.min(1, p / song.sec)})`; }
      const line = `${m.name}, playing ${song ? song.title + " by " + song.artist : "nothing yet"}`;
      if (line !== spoken) { spoken = line; if (said) said.textContent = line; }
    }

    /* EEG, drawn like an oscilloscope: the pen moves, the paper stays */
    function drawScope(at) {
      const { ctx, W, H } = A.fit(scope); ctx.clearRect(0, 0, W, H);
      const left = 34, len = SPAN * FS, pos = ((at * FS) % len) / len, gap = 0.022, lane = H / LANES.length, step = Math.max(1, Math.floor(len / (W * 1.6)));
      ctx.lineJoin = "round"; ctx.font = `500 11px ${A.fonts.MONO}`; ctx.textBaseline = "middle"; ctx.textAlign = "left";
      ctx.strokeStyle = "rgba(240,238,233,.07)"; ctx.lineWidth = 1;
      for (let q = 0; q <= SPAN; q++) { const x = left + ((W - left) * q) / SPAN; ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, H); ctx.stroke(); }
      ring.forEach((buf, i) => {
        const y = lane * (i + 0.5), amp = lane * 0.27;
        for (const [a, b, o] of [[0, pos, 0.92], [Math.min(1, pos + gap), 1, 0.4]]) {
          ctx.beginPath();
          for (let j = Math.floor(a * len); j < b * len; j += step) { const x = left + (j / len) * (W - left), v = y - buf[j] * amp; j === Math.floor(a * len) ? ctx.moveTo(x, v) : ctx.lineTo(x, v); }
          ctx.strokeStyle = `rgba(240,238,233,${o})`; ctx.lineWidth = 1.2; ctx.stroke();
        }
        ctx.fillStyle = "rgba(240,238,233,.62)"; ctx.fillText(String(LANES[i] + 1).padStart(2, "0"), 6, y);
        disc(ctx, left + pos * (W - left), y - buf[Math.min(len - 1, Math.floor(pos * len))] * amp, 2.6, MOODS[brain.mood || "calm"].color);
      });
    }

    /* the last two minutes */
    function drawStrip(part = 0) {
      const { ctx, W, H } = A.fit(strip); ctx.clearRect(0, 0, W, H);
      const wide = W > 620, left = wide ? 128 : 0, right = wide ? 66 : 0, w = (W - left - right) / KEEP, rowH = 24, top = 12, plot = H - (wide ? 86 : 122) - top;
      const X = (i) => left + (i + KEEP - past.length - part) * w, Y = (v) => top + plot * (1 - v);
      ctx.textBaseline = "middle"; ctx.textAlign = "left";
      ctx.strokeStyle = "rgba(240,238,233,.13)"; ctx.lineWidth = 1;
      for (const v of [0, 0.5, 1]) { ctx.beginPath(); ctx.moveTo(left, Y(v)); ctx.lineTo(W - right, Y(v)); ctx.stroke(); }
      ctx.save(); ctx.beginPath(); ctx.rect(left, 0, W - left - right, H); ctx.clip();
      for (const [key, dash] of [["energy", [5, 4]], ["focus", []]]) {
        ctx.beginPath(); past.forEach((p, i) => (i ? ctx.lineTo(X(i + 1), Y(p[key])) : ctx.moveTo(X(i + 1), Y(p[key])))); ctx.setLineDash(dash); ctx.strokeStyle = PAPER; ctx.lineWidth = 2; ctx.lineJoin = "round"; ctx.stroke(); ctx.setLineDash([]);
      }
      const rows = wide ? [top + plot + 20, top + plot + 20 + rowH + 6] : [top + plot + 32, top + plot + 32 + rowH + 24];
      ["state", "mood"].forEach((key, r) => {
        let a = 0;
        for (let i = 1; i <= past.length; i++) if (i === past.length || past[i][key] !== past[a][key]) {
          const name = past[a][key], x0 = Math.max(left, X(a)), x1 = X(i);
          if (name) {
            const m = MOODS[name]; box(ctx, x0 + 1, rows[r], Math.max(1, x1 - x0 - 2), rowH, 4); ctx.fillStyle = m.color; ctx.fill();
            ctx.font = `500 12.5px ${A.fonts.TEXT}`; if (ctx.measureText(m.name).width + 14 < x1 - x0) { ctx.fillStyle = name === "hype" ? "#fff" : DEEP; ctx.fillText(m.name, x0 + 8, rows[r] + rowH / 2 + 0.5); }
          }
          a = i;
        }
      });
      past.forEach((p, i) => { if (!p.song) return; const x = X(i + 0.5), y = rows[1] + rowH + 5; ctx.fillStyle = PAPER; ctx.beginPath(); ctx.moveTo(x - 4.5, y + 7); ctx.lineTo(x + 4.5, y + 7); ctx.lineTo(x, y); ctx.closePath(); ctx.fill(); });
      ctx.restore();
      ctx.fillStyle = "rgba(240,238,233,.74)"; ctx.font = `500 12px ${A.fonts.TEXT}`;
      if (wide) {
        ctx.fillText("Simulated listener", 0, rows[0] + rowH / 2); ctx.fillText("NeuroRave says", 0, rows[1] + rowH / 2); ctx.fillText("Both scores, 0 to 1", 0, Y(0.5));
        const last = past[past.length - 1]; let yf = Y(last.focus), ye = Y(last.energy);
        if (Math.abs(yf - ye) < 16) { const m = (yf + ye) / 2, up = yf <= ye ? -8 : 8; yf = m + up; ye = m - up; }
        ctx.fillStyle = PAPER; ctx.fillText("focus", W - right + 8, clamp(yf, 8, top + plot)); ctx.fillText("energy", W - right + 8, clamp(ye, 8, top + plot));
      } else {
        ctx.fillText("Simulated listener", 0, rows[0] - 10); ctx.fillText("NeuroRave says", 0, rows[1] - 10);
      }
    }
    const G = { calm: [1, 0.12, 0.05], focus: [0.55, 0.42, 0.12], deep_focus: [0.3, 0.3, 0.08], hype: [0.25, 0.5, 0.5] }; let groove = G.calm.slice(), turn = 0;
    function drawDisk(dt) {
      const { ctx, W, H } = A.fit(disk); ctx.clearRect(0, 0, W, H);
      const g = G[brain.mood || "calm"]; groove = groove.map((v, i) => mix(v, g[i], reduceMotion ? 1 : 0.05)); turn += dt * 0.5;
      const R = Math.min(H * 0.38, W * 0.3), cx = W / 2 - R * 0.16, cy = H * 0.54;
      A.record(ctx, cx, cy, R, turn, groove, MOODS[brain.mood || "calm"].color); A.tonearm(ctx, cx, cy, R, 0);
    }

    let last = null;
    const chips = $$("[data-state]", root), speed = 3;
    const press = () => chips.forEach((c) => c.setAttribute("aria-pressed", String(c.dataset.state === (auto ? "auto" : next || now))));
    chips.forEach((c) => c.addEventListener("click", () => {
      auto = c.dataset.state === "auto";
      if (!auto && c.dataset.state !== (next || now)) { if (next && fade >= FADE / 2) now = next; next = c.dataset.state === now ? null : c.dataset.state; fade = 0; }
      if (auto) inTurn = Math.min(inTurn, 6);
      press();
      if (warm && paused) { for (let i = 0; i < 40; i++) last = advance(); read(last); still(); }
    }));
    const hold = $("[data-hold]", root); let paused = reduceMotion, clock = 0, run = false, raf = 0, before = 0, warm = false;
    const still = () => { drawScope(k - 0.02); drawStrip(); drawDisk(0); };
    function frame(t) {
      raf = 0; if (!run || paused) return;
      const dt = Math.min(0.05, (t - before) / 1000); before = t; clock += dt * speed;
      // what's drawn lags one second behind what's computed, so that the pen always has data ahead of it
      while (clock > k) { last = advance(); read(last); }
      drawScope(clock - 1 + 0.98); drawStrip(clock - (k - 1) > 1 ? 1 : clamp(clock - (k - 1)) - 1); drawDisk(dt);
      raf = requestAnimationFrame(frame);
    }
    const go = () => { if (warm && run && !paused && !raf) { before = performance.now(); raf = requestAnimationFrame(frame); } };
    hold.addEventListener("click", () => { paused = !paused; hold.textContent = paused ? "Run" : "Pause"; go(); });
    if (reduceMotion) hold.textContent = "Run";
    press();
    // Two minutes of history first, so that there is something to look at: computed in short
    // slices, and only once the demo is about to come into view.
    const fill = () => {
      const t = performance.now(); while (k < 118 && performance.now() - t < 14) last = advance();
      if (k < 118) { setTimeout(fill, 0); return; }
      warm = true; clock = k; read(last); still(); root.classList.add("ready"); go();
    };
    new ResizeObserver(() => { if (warm && !raf) still(); }).observe(root);
    new IntersectionObserver(([en]) => { run = en.isIntersecting; go(); }, { rootMargin: "80px" }).observe(root);
    const near = new IntersectionObserver(([en]) => { if (en.isIntersecting) { near.disconnect(); fill(); } }, { rootMargin: "900px" }); near.observe(root);
    if (document.fonts) document.fonts.ready.then(() => { if (warm && !raf) still(); });
  }

  /* -------------------------------------------- the rules, and a song list */
  function pad(root) {
    const svg = $("svg", root), list = $(".pad-songs", root), out = Object.fromEntries($$("[data-out]", root).map((el) => [el.dataset.out, el]));
    const fRange = $("#pad-focus", root), eRange = $("#pad-energy", root), rising = $("[data-rising]", root);
    const Q = 500, X = (f) => f * Q, Y = (e) => (1 - e) * Q, area = (mood, d) => `<path d="${d}" fill="${MOODS[mood].color}"/>`;
    const songAt = (o) => (o.cheer - 0.15 - 0.35 * o.energy) / 0.5;   // the focus at which this song would be a perfect match
    let f = 0.7, e = 0.3, lift = 0;
    svg.innerHTML = `<g class="pad-areas"></g><g class="pad-dots">${SONGS.map((o) => { const x = songAt(o); return x >= 0 && x <= 1 ? `<circle cx="${X(x).toFixed(1)}" cy="${Y(o.energy).toFixed(1)}" r="2.6"/>` : ""; }).join("")}</g><g class="pad-names"></g><g class="pad-near"></g><g class="pad-you"><circle r="25" class="halo"/><circle r="11"/></g>`;
    const areas = $(".pad-areas", svg), names = $(".pad-names", svg), near = $(".pad-near", svg), you = $(".pad-you", svg);
    const rect = (x0, e0, x1, e1) => (x1 > x0 && e1 > e0 ? `M${X(x0)} ${Y(e1)}H${X(x1)}V${Y(e0)}H${X(x0)}Z` : "");
    function map() {
      const h = 0.68 - 0.85 * lift, m = Math.min(h, 0.52);
      areas.innerHTML = area("focus", rect(0, 0, 1, 1)) + area("hype", rect(0, h, 1, 1) + (h > 0.52 ? rect(0, 0.52, 0.38, h) : "")) + area("calm", rect(0, 0, 0.42, Math.min(0.33, m))) + area("deep_focus", rect(0.52, 0, 1, Math.min(0.43, h)));
      names.innerHTML = [["hype", 0.05, (1 + h) / 2 - 0.02], ["calm", 0.05, 0.14], ["focus", 0.05, h > 0.52 ? 0.41 : 0.4], ["deep_focus", 0.57, 0.14]].map(([n, x, y]) => `<text class="${n}" x="${X(x)}" y="${Y(y)}">${MOODS[n].name}</text>`).join("");
    }
    let shown = "";
    function draw() {
      const mood = propose(e, f, lift), g = target(e, f), pick = nearest(e, f);
      you.setAttribute("transform", `translate(${X(f)} ${Y(e)})`);
      near.innerHTML = pick.map((o) => { const x = clamp(songAt(o), -0.03, 1.03); return `<path d="M${X(f)} ${Y(e)}L${X(x).toFixed(1)} ${Y(o.energy).toFixed(1)}"/><circle cx="${X(x).toFixed(1)}" cy="${Y(o.energy).toFixed(1)}" r="4.5"/>`; }).join("");
      root.style.setProperty("--mood", MOODS[mood].color);
      out.mood.textContent = MOODS[mood].name; out.tempo.textContent = Math.round(g.tempo); out.cheer.textContent = Math.round(g.cheer * 100) + "%"; out.level.textContent = Math.round(g.energy * 100) + "%";
      out.f.textContent = f.toFixed(2); out.e.textContent = e.toFixed(2);
      const key = pick.map((o) => o.id).join();
      if (key !== shown) { shown = key; list.innerHTML = pick.map((o) => `<li><a href="https://open.spotify.com/track/${esc(o.id)}" target="_blank" rel="noopener"><b>${esc(o.title)}</b> <span>${esc(o.artist)}</span></a><i>${o.bpm} BPM</i></li>`).join(""); }
      if (beat.on) beat.set(g, f);
    }
    const put = (nf, ne) => { f = clamp(nf); e = clamp(ne); fRange.value = Math.round(f * 100); eRange.value = Math.round(e * 100); draw(); };
    const from = (ev) => { const r = svg.getBoundingClientRect(); put((ev.clientX - r.left) / r.width, 1 - (ev.clientY - r.top) / r.height); };
    svg.addEventListener("pointerdown", (ev) => { svg.setPointerCapture(ev.pointerId); from(ev); ev.preventDefault(); });
    svg.addEventListener("pointermove", (ev) => { if (svg.hasPointerCapture(ev.pointerId)) from(ev); });
    fRange.addEventListener("input", () => put(fRange.value / 100, e)); eRange.addEventListener("input", () => put(f, eRange.value / 100));
    rising.addEventListener("click", () => { lift = lift ? 0 : 0.2; rising.setAttribute("aria-pressed", String(!!lift)); map(); draw(); });

    /* A small drum machine, so that you can hear what the numbers mean. Not part of the project: that plays Spotify. */
    const beat = { on: false }, btn = $("[data-beat]", root);
    if (!(window.AudioContext || window.webkitAudioContext)) btn.hidden = true;
    beat.start = () => {
      const ac = beat.ac || (beat.ac = new (window.AudioContext || window.webkitAudioContext)()), master = ac.createGain(), tone = ac.createBiquadFilter(); ac.resume();
      master.gain.value = 0; master.gain.linearRampToValueAtTime(0.16, ac.currentTime + 0.4); tone.type = "lowpass"; tone.connect(master); master.connect(ac.destination);
      const hiss = ac.createBuffer(1, ac.sampleRate * 0.2, ac.sampleRate), d = hiss.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
      const env = (g, t, peak, len) => { g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(peak, t + 0.006); g.gain.exponentialRampToValueAtTime(0.0001, t + len); };
      const osc = (type, hz, t, peak, len, to = tone) => { const o = ac.createOscillator(), g = ac.createGain(); o.type = type; o.frequency.setValueAtTime(hz, t); env(g, t, peak, len); o.connect(g); g.connect(to); o.start(t); o.stop(t + len + 0.02); return o; };
      const kick = (t) => osc("sine", 130, t, 1, 0.22, master).frequency.exponentialRampToValueAtTime(44, t + 0.13);
      const hat = (t, v) => { const b = ac.createBufferSource(), g = ac.createGain(), h = ac.createBiquadFilter(); b.buffer = hiss; h.type = "highpass"; h.frequency.value = 7000; env(g, t, v, 0.05); b.connect(h); h.connect(g); g.connect(master); b.start(t); b.stop(t + 0.08); };
      const clap = (t) => { const b = ac.createBufferSource(), g = ac.createGain(), h = ac.createBiquadFilter(); b.buffer = hiss; h.type = "bandpass"; h.frequency.value = 1700; env(g, t, 0.5, 0.14); b.connect(h); h.connect(g); g.connect(master); b.start(t); b.stop(t + 0.18); };
      let i = 0, t = ac.currentTime + 0.08; const hz = (n) => 220 * 2 ** (n / 12);
      const tick = () => {
        while (t < ac.currentTime + 0.18) {
          const { energy, cheer, tempo } = beat.g, bar = Math.floor(i / 16) % 4, q = i % 16, bright = cheer > 0.55;
          const root = (bright ? [0, -4, 5, -5] : [-3, -7, 0, -5])[bar] - 12, third = bright ? [4, 3, 4, 4][bar] : [3, 4, 3, 3][bar];
          if (q === 0) [0, third, 7, 12].forEach((n, j) => osc("triangle", hz(root + n + 12), t, 0.17, (60 / tempo) * 3.8 + j * 0.02));
          if (energy > 0.15 ? q % (energy > 0.5 ? 4 : 8) === 0 : q === 0 && energy > 0.05) kick(t);
          if (energy > 0.42 && q % 8 === 4) clap(t);
          if (energy > 0.3 && q % (energy > 0.72 ? 1 : 2) === 0) hat(t, q % 4 === 2 ? 0.3 : 0.13);
          if (energy > 0.22 && [0, 3, 6, 10, 12].includes(q) && (energy > 0.55 || q % 6 === 0)) osc("sawtooth", hz(root - 12), t, 0.26, 0.16);
          if (energy > 0.6 && q % 2 === 1) osc("square", hz(root + [0, third, 7, 12][(i * 5) % 4] + 24), t, 0.05, 0.1);
          t += 60 / tempo / 4; i++;
        }
      };
      beat.set = (g, focus) => { beat.g = g; tone.frequency.setTargetAtTime(500 + 3800 * (0.35 * focus + 0.65 * g.energy), ac.currentTime, 0.12); };
      beat.set(target(e, f), f); beat.timer = setInterval(tick, 40); tick();
      beat.stop = () => { clearInterval(beat.timer); master.gain.cancelScheduledValues(ac.currentTime); master.gain.setTargetAtTime(0, ac.currentTime, 0.08); setTimeout(() => master.disconnect(), 500); };
      beat.on = true; btn.setAttribute("aria-pressed", "true"); btn.textContent = "Stop the beat";
    };
    const quiet = () => { if (!beat.on) return; beat.stop(); beat.on = false; btn.setAttribute("aria-pressed", "false"); btn.textContent = "Hear it"; };
    btn.addEventListener("click", () => (beat.on ? quiet() : beat.start()));
    document.addEventListener("visibilitychange", () => { if (document.hidden) quiet(); });
    new IntersectionObserver(([en]) => { if (!en.isIntersecting) quiet(); }).observe(root);
    map(); put(f, e);
  }

  /* --------------------------------------------------- commits, day by day */
  const DAYS = [
    ["02-27", 2, "Initial commit"], ["02-28", 1, "set up repo"], ["03-01", 1, "added Docker"], ["03-02", 2, "figured out basic bridge"], ["03-04", 8, "updated buffers and created robust lslbridge"],
    ["03-11", 4, "create scaffolding for event detection and created disconnection, line noise detectors"], ["03-15", 6, "implemented fifo in ts"], ["03-18", 2, "fixed docker file"], ["03-24", 2, "music api generation"], ["03-25", 6, "Integrate React dashboard into dashboard folder"],
    ["03-26", 15, "Added initial preprocessing code + simulated EEG"], ["03-27", 7, "first demo! yayyy"], ["03-30", 1, "create make file and c versions of lsl bridge and websockets"], ["03-31", 3, "Add neuro features panel to dashboard"], ["04-01", 3, "better documentation"],
    ["04-02", 1, "Spotify track-pool mode, EEG feature pipeline, and playlist config"], ["04-03", 3, "start implementing fifo in cpp"], ["04-04", 2, "implemented cpp Biquad filter and add functionality to fifo"], ["04-05", 2, "add audio writer and synthesizer"], ["04-07", 4, "build music gen code"],
    ["04-08", 4, "Add dashboard-based Spotify setup and robust playback switching."], ["04-09", 4, "Improve Spotify dashboard controls and transition behavior."], ["04-10", 8, "Improved dashboard UI, added real-time charts"], ["04-14", 5, "block processing plan"], ["04-15", 1, "we need to make it look good"],
    ["04-16", 2, "Unify mood pipeline and simplify playback"], ["04-17", 1, "refactor and add fft"], ["04-19", 2, "removed cpp dsp and add it as a submodule"], ["04-22", 4, "Dashboard UI overhaul: Spotify-style player, EEG visuals, mood-reactive bg"], ["05-04", 7, "changed constants for human eeg range"]
  ];
  function commits(root) {
    const svg = $("svg", root), read = $(".commit-read", root), start = Date.UTC(2026, 1, 27), dayOf = (d) => Math.round((Date.UTC(2026, +d.slice(0, 2) - 1, +d.slice(3)) - start) / 864e5);
    const label = (d) => `${MONTHS[+d.slice(0, 2) - 1]} ${+d.slice(3)}`, total = 66; let sel = DAYS.findIndex((d) => d[0] === "03-27"), layout = null;
    const say = () => { const [d, n, m] = DAYS[sel]; read.innerHTML = `<b>${label(d)}</b><span>${n} commit${n > 1 ? "s" : ""}</span><q>${esc(m)}</q>`; $$(".bar", svg).forEach((b, i) => b.classList.toggle("on", i === sel)); };
    function draw() {
      const W = svg.clientWidth, H = svg.clientHeight; if (!W) return; svg.setAttribute("viewBox", `0 0 ${W} ${H}`);
      const l = 26, r = 6, b = 26, t = 10, unit = (W - l - r) / (total + 1), y = (v) => H - b - ((H - b - t) * v) / 15, w = Math.min(14, Math.max(3, unit - 2));
      layout = { l, unit };
      let g = [0, 5, 10, 15].map((v) => `<path class="grid" d="M${l} ${y(v)}H${W - r}"/><text x="0" y="${y(v) + 4}">${v}</text>`).join("");
      ["02-27", "03-09", "03-23", "04-06", "04-20", "05-04"].forEach((d, i, a) => { const x = l + (dayOf(d) + 0.5) * unit; g += `<text x="${x.toFixed(1)}" y="${H - 6}" text-anchor="${i === a.length - 1 ? "end" : i ? "middle" : "start"}"${i % 2 && W < 480 ? ' class="hide"' : ""}>${label(d)}</text>`; });
      svg.innerHTML = g + DAYS.map(([d, n]) => { const x = l + (dayOf(d) + 0.5) * unit, h = H - b - y(n), q = Math.min(4, w / 2, h); return `<path class="bar" d="M${(x - w / 2).toFixed(1)} ${H - b}v${-(h - q).toFixed(1)}q0 ${-q} ${q} ${-q}h${(w - 2 * q).toFixed(1)}q${q} 0 ${q} ${q}v${(h - q).toFixed(1)}z"/>`; }).join("");
      say();
    }
    const find = (ev) => { const x = (ev.clientX - svg.getBoundingClientRect().left - layout.l) / layout.unit - 0.5; let best = 0; DAYS.forEach((d, i) => { if (Math.abs(dayOf(d[0]) - x) < Math.abs(dayOf(DAYS[best][0]) - x)) best = i; }); if (best !== sel) { sel = best; say(); } };
    svg.addEventListener("pointermove", find); svg.addEventListener("pointerdown", find);
    svg.addEventListener("keydown", (ev) => { const go = { ArrowRight: 1, ArrowLeft: -1 }[ev.key]; if (!go) return; ev.preventDefault(); sel = clamp(sel + go, 0, DAYS.length - 1); say(); });
    new ResizeObserver(draw).observe(svg); draw();
    const table = $("tbody", root); if (table) table.innerHTML = DAYS.map(([d, n, m]) => `<tr><td>${label(d)}</td><td>${n}</td><td>${esc(m)}</td></tr>`).join("");
  }

  const a = $("#rave"), b = $("#rave-pad"), c = $("#rave-commits");
  if (a) demo(a); if (b) pad(b); if (c) commits(c);
})();
