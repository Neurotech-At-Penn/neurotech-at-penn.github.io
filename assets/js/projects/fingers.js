/* =========================================================================
   The finger predictor page: every score as a finger you can pick, a replay of
   what the glove measured and what the models said, and how far into the
   signal each layer of the network can see. Scores: from the team's report.
   ========================================================================= */
(function () {
  "use strict";
  const { $, $$, reduceMotion } = window.NTPSite, A = window.NTPArt, { clamp, mix, disc, box } = A, TEXT = A.fonts.TEXT;
  const INK = "#011f5b", BOTH = "#c93f28", RIDGE = "#2b5fc0", PAPER = "#f7f5f1";
  const NAMES = ["thumb", "index", "middle", "ring", "little"], cap = (s) => s[0].toUpperCase() + s.slice(1);
  // for each finger: both models together, the network alone, the ridge model alone (r on the validation recording)
  const PEOPLE = [
    { electrodes: 62, r: [[0.779, 0.781, 0.472], [0.828, 0.826, 0.526], [0.542, 0.529, 0.242], [0.61, 0.612, 0.353], [0.434, 0.414, 0.25]] },
    { electrodes: 48, r: [[0.585, 0.561, 0.498], [0.553, 0.542, 0.396], [0.468, 0.447, 0.312], [0.495, 0.488, 0.346], [0.431, 0.4, 0.314]] },
    { electrodes: 64, r: [[0.778, 0.778, 0.534], [0.78, 0.78, 0.508], [0.529, 0.529, 0.433], [0.754, 0.754, 0.545], [0.781, 0.781, 0.55]] },
  ];
  const two = (v) => (Math.round(v * 100 + 1e-6) / 100).toFixed(2);   // 0.585 is 0.59, as in the report
  const mean = (p, k) => p.r.reduce((s, x, i) => (i === 3 ? s : s + x[k]), 0) / 4;   // the ring finger isn't scored

  /* ------------------------------------------------ three hands, fifteen scores */
  function hands(root, pick) {
    const row = $("[data-hands]", root), read = $(".hands-read", root), chips = $$("[data-person]", root), BASE = 262, FULL = 236;
    row.innerHTML = PEOPLE.map((p, i) => `
      <div class="handfig" data-p="${i}"><svg viewBox="0 0 300 374" role="group" aria-label="Person ${i + 1}">
        <defs><pattern id="hatch${i}" width="8" height="8" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><rect width="8" height="8" fill="#ecbfb4"/><rect width="3.4" height="8" fill="${BOTH}"/></pattern></defs>
        <path class="perfect" d="M8 ${BASE - FULL}H292"/>${i ? "" : `<text class="perfect-t" x="8" y="${BASE - FULL - 8}">1 = perfect match</text>`}
        ${p.r.map((v, f) => { const x = 23 + f * 52, h = v[0] * FULL, y = BASE - h; return `<g class="fing" data-f="${f}" role="button" tabindex="-1" aria-pressed="false" aria-label="Person ${i + 1}, ${NAMES[f]} finger: ${two(v[0])} with both models, ${two(v[2])} with the ridge model alone${f === 3 ? ". Not scored" : ""}">
          <rect class="hit" x="${x - 3}" y="0" width="52" height="${BASE}"/><path class="body" d="M${x} ${BASE + 14}V${(y + 23).toFixed(1)}a23 23 0 0 1 46 0V${BASE + 14}Z" fill="${f === 3 ? `url(#hatch${i})` : BOTH}"/>
          <rect class="band" x="${x - 3.5}" y="${(BASE - v[2] * FULL - 5.5).toFixed(1)}" width="53" height="11" rx="5.5"/><text class="val" x="${x + 23}" y="${(y - 9).toFixed(1)}">${two(v[0])}</text></g>`; }).join("")}
        <path d="M108 344h84v30h-84z" fill="${INK}"/><path class="palm" d="M23 ${BASE}H277V304C277 338 254 354 226 354H74C46 354 23 338 23 304Z"/>
        ${NAMES.map((n, f) => `<text class="name" x="${46 + f * 52}" y="${BASE + 25}">${cap(n)}</text>`).join("")}
      </svg><p><b>Person ${i + 1}</b> ${p.electrodes} electrodes, average ${two(mean(p, 0))}</p></div>`).join("");
    let P = 0, F = 1; const all = $$(".fing", row), at = (p, f) => all[p * 5 + f];
    function choose(p, f, focus) {
      P = p; F = f; const v = PEOPLE[p].r[f];
      all.forEach((g) => { g.setAttribute("aria-pressed", "false"); g.setAttribute("tabindex", "-1"); }); const g = at(p, f); g.setAttribute("aria-pressed", "true"); g.setAttribute("tabindex", "0"); if (focus) g.focus();
      root.dataset.person = p; chips.forEach((c) => c.setAttribute("aria-pressed", String(+c.dataset.person === p)));
      read.innerHTML = `<b>Person ${p + 1}, ${NAMES[f]}${f ? " finger" : ""}</b> <span>both models <strong>${two(v[0])}</strong></span> <span>network alone <strong>${two(v[1])}</strong></span> <span>ridge model alone <strong>${two(v[2])}</strong></span>`;
      pick(p, f);
    }
    row.addEventListener("click", (e) => { const g = e.target.closest(".fing"); if (g) choose(+g.closest(".handfig").dataset.p, +g.dataset.f); });
    row.addEventListener("keydown", (e) => {
      if (e.key === "Enter" || e.key === " ") { const g = e.target.closest(".fing"); if (g) { e.preventDefault(); g.dispatchEvent(new MouseEvent("click", { bubbles: true })); } return; }
      const d = { ArrowRight: 1, ArrowLeft: -1, ArrowDown: 5, ArrowUp: -5 }[e.key]; if (!d) return; e.preventDefault(); const n = clamp(P * 5 + F + d, 0, 14); choose(Math.floor(n / 5), n % 5, true);
    });
    chips.forEach((c) => c.addEventListener("click", () => choose(+c.dataset.person, F)));
    const body = $("[data-scores] tbody", root); if (body) body.innerHTML = PEOPLE.map((p, i) => p.r.map((v, f) => `<tr><td>Person ${i + 1}, ${NAMES[f]}${f === 3 ? " (not scored)" : ""}</td>${v.map((x) => `<td>${x.toFixed(3)}</td>`).join("")}</tr>`).join("")).join("");
    choose(0, 1);
  }

  /* --------------------------------------------- the glove and the guess, replayed */
  function replay(root) {
    const D = window.NTP_FINGERS, pair = $("[data-pair]", root), plot = $("[data-plot]", root), range = $("input[type=range]", root), hold = $("[data-hold]", root), none = $("[data-none]", root), solo = $("[data-solo]", root), stage = $(".replay-stage", root);
    const END = 299 / D.hz; let T = null, f = 1, t = 0.6, on = false, run = !reduceMotion, raf = 0, before = 0, ridge = false, lo = 0, hi = 1;
    const at = (a, s) => { const i = clamp(s * D.hz, 0, 299), j = Math.floor(i); return mix(a[j], a[Math.min(299, j + 1)], i - j) / 50; };
    const rest = (a) => [...a].sort((x, y) => x - y)[60] / 50;   // where a curve sits most of the time
    function show(p, finger) {
      f = finger; T = D.traces[`${p + 1}-${NAMES[f]}`] || null; none.hidden = !!T; stage.classList.toggle("off", !T); if (!T) return;
      const every = [...T.glove, ...T.both, ...T.ridge]; lo = Math.min(...every) / 50; hi = Math.max(...every) / 50; t = reduceMotion ? 6 : 0.6; draw(); go();
    }
    function drawPair() {
      const { ctx, W, H } = A.fit(pair); ctx.clearRect(0, 0, W, H); const span = Math.max(...T.glove) / 50 - rest(T.glove), s = Math.min(W / 2 / 206, H / 300), y = H - 66 * s;
      [["glove", INK, "#dfe3ea"], ["both", BOTH, PAPER]].forEach(([k, c, fill], i) => { const flex = [0.04, 0.04, 0.04, 0.04, 0.04]; flex[f] = clamp((at(T[k], t) - rest(T[k])) / span, 0.02, 1); A.hand(ctx, W * (i ? 0.75 : 0.25) + 17 * s, y, s, flex, { hot: f, hotFill: c, fill }); });
    }
    function drawPlot() {
      const { ctx, W, H } = A.fit(plot); ctx.clearRect(0, 0, W, H); const top = 24, bot = H - 26, X = (s) => (s / END) * W, Y = (v) => bot - ((v - lo) / (hi - lo)) * (bot - top), line = (a) => { ctx.beginPath(); a.forEach((v, i) => ctx.lineTo(X(i / D.hz), Y(v / 50))); };
      ctx.lineJoin = "round"; line(T.glove); ctx.lineTo(W, bot); ctx.lineTo(0, bot); ctx.closePath(); ctx.fillStyle = "rgba(1,31,91,.13)"; ctx.fill(); line(T.glove); ctx.strokeStyle = INK; ctx.lineWidth = 1.5; ctx.stroke();
      if (ridge) { line(T.ridge); ctx.strokeStyle = RIDGE; ctx.lineWidth = 2; ctx.stroke(); }
      line(T.both); ctx.strokeStyle = BOTH; ctx.lineWidth = 2.5; ctx.stroke();
      ctx.strokeStyle = "rgba(1,31,91,.55)"; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(X(t), 16); ctx.lineTo(X(t), bot); ctx.stroke();
      [["glove", INK], ...(ridge ? [["ridge", RIDGE]] : []), ["both", BOTH]].forEach(([k, c]) => { const y = Y(at(T[k], t)); disc(ctx, X(t), y, 6.5, PAPER); disc(ctx, X(t), y, 4.5, c); });
      ctx.font = `400 13px ${TEXT}`; ctx.fillStyle = "#4a5570"; ctx.textBaseline = "middle"; ctx.textAlign = "left"; ctx.fillText("more bent ↑", 0, 8);
      for (let q = 0; q <= 12; q += W < 460 ? 4 : 2) { ctx.textAlign = q ? (q === 12 ? "right" : "center") : "left"; ctx.fillText(q ? `${q} s` : "0", Math.min(W, X(q)), H - 9); }
    }
    const draw = () => { if (!T || !plot.clientWidth) return; drawPair(); drawPlot(); range.value = Math.round(t * 100) / 100; };
    const frame = (now) => { raf = 0; if (!on || !run || !T) return; t += Math.min(0.05, (now - before) / 1000); before = now; if (t > END) t = 0; draw(); raf = requestAnimationFrame(frame); };
    function go() { hold.textContent = run ? "Pause" : "Play"; if (on && run && T && !raf) { before = performance.now(); raf = requestAnimationFrame(frame); } }
    const seek = (s) => { run = false; t = clamp(s, 0, END); go(); draw(); };
    range.max = END; range.addEventListener("input", () => seek(+range.value)); hold.addEventListener("click", () => { run = !run; go(); });
    solo.addEventListener("click", () => { ridge = !ridge; solo.setAttribute("aria-pressed", String(ridge)); draw(); });
    const scrub = (e) => { const r = plot.getBoundingClientRect(); seek(((e.clientX - r.left) / r.width) * END); };
    plot.addEventListener("pointerdown", (e) => { plot.setPointerCapture(e.pointerId); scrub(e); }); plot.addEventListener("pointermove", (e) => { if (plot.hasPointerCapture(e.pointerId)) scrub(e); });
    new ResizeObserver(() => { if (!raf) draw(); }).observe(root); new IntersectionObserver(([en]) => { on = en.isIntersecting; go(); }).observe(root); if (document.fonts) document.fonts.ready.then(draw);
    return show;
  }

  /* ------------------------------------- how much of the signal one number has seen */
  // one row per step of the network, in hundredths of a second: how coarse it is, the gaps in its filters, whether it halves or doubles
  const N = 448, STEPS = [
    { q: 1, name: "The signal", say: "Every column is one hundredth of a second, and holds 36 to 40 frequencies for every electrode." },
    { q: 1, b: 1, name: "Look around", say: "A small filter looks at the columns next door, then a second one does it again." },
    { q: 2, dn: 1, name: "Halve", say: "Two columns become one. A little detail goes, a little overview comes." },
    { q: 2, b: 2, name: "Look around, gap&nbsp;2", say: "The same small filter, but it skips every other column. That's about half a tap." },
    { q: 4, dn: 1, name: "Halve", say: "Only 25 columns a second are left, exactly as many as the glove recorded." },
    { q: 4, b: 4, name: "Look around, gap&nbsp;4", say: "Nearly a second. That's two whole taps." },
    { q: 4, b: 8, name: "Look around, gap&nbsp;8", say: "Five taps, or about as long as one word stayed on the screen." },
    { q: 4, b: 16, name: "Look around, gap&nbsp;16", lead: "One number here reaches 4.8 seconds.", say: "That's the bottom of the U, and more than the whole window." },
    { q: 2, up: 1, b: 2, name: "Double", lead: "Now back up.", say: "Twice as many numbers, and a shortcut brings along what this level knew on the way down. That keeps the timing sharp." },
    { q: 1, up: 1, b: 1, name: "Double", lead: "Full detail again.", say: "Out come five fingers, 100 times a second, with the whole window behind them." },
  ];
  function spans(k) {   // from one number in row k back up to the signal: the first and last column it depends on
    const c = Math.round(N / 2 / STEPS[k].q), s = []; let lo = c, hi = c;
    for (let j = k; j >= 0; j--) { s[j] = [lo, hi]; const q = STEPS[j]; if (q.b) { lo -= 2 * q.b; hi += 2 * q.b; } if (q.dn) { lo = 2 * lo - 1; hi = 2 * hi + 2; } if (q.up) { lo = Math.ceil((lo - 2) / 2); hi = Math.floor((hi + 1) / 2); } }
    return s;
  }
  function reach(root) {
    const list = $("ol", root), canvas = $("canvas", root), read = $(".reach-read", root), again = $("[data-again]", root), taps = window.NTP_FINGERS.traces["1-index"].glove.slice(35, 35 + 113);
    list.innerHTML = STEPS.map((s, i) => `<li><button type="button" aria-pressed="false" data-i="${i}"><b>${s.name}</b><small>${100 / s.q} a second</small></button></li>`).join("");
    const btn = $$("button", list); let k = 0, grow = 1, raf = 0, timer = 0, on = false, touched = reduceMotion, before = 0;
    const width = (i) => { const s = spans(i)[0]; return (s[1] - s[0] + 1) * 10; }, words = (ms) => (ms < 1000 ? `${ms} milliseconds` : `${(ms / 1000).toFixed(1)} seconds`);
    function set(i) { k = i; btn.forEach((b, j) => b.setAttribute("aria-pressed", String(j === i))); read.innerHTML = `<b>${STEPS[i].lead || `One number here has seen ${words(width(i))}.`}</b> ${STEPS[i].say}`; grow = reduceMotion ? 1 : 0; before = performance.now(); if (!raf) raf = requestAnimationFrame(paint); }
    function draw() {
      const { ctx, W, H } = A.fit(canvas); if (!W) return; ctx.clearRect(0, 0, W, H);
      const head = btn[0].parentNode.offsetTop - canvas.offsetTop, rowH = btn[0].parentNode.offsetHeight, side = W < 420 ? 22 : 92, w = W - side, X = (c) => clamp(c / N) * w, bar = rowH * 0.56, top = (j) => head + j * rowH + (rowH - bar) / 2, s = spans(k), e = 1 - Math.pow(1 - grow, 3);
      // the finger, on the same time axis
      const lo = Math.min(...taps), hi = Math.max(...taps); ctx.beginPath(); taps.forEach((v, i) => ctx.lineTo(X(i * 4), head - 12 - ((v - lo) / (hi - lo)) * (head - 40))); ctx.strokeStyle = "#85ced1"; ctx.lineWidth = 2; ctx.lineJoin = "round"; ctx.stroke();
      ctx.font = `400 13px ${TEXT}`; ctx.fillStyle = "rgba(240,238,233,.8)"; ctx.textAlign = "left"; ctx.textBaseline = "middle"; ctx.fillText(W < 420 ? "an index finger, 4.5 seconds" : "what an index finger did in these 4.5 seconds", 0, 9);
      const span = (j) => { const q = STEPS[j].q, a = s[j][0] * q, b = (s[j][1] + 1) * q, m = (a + b) / 2, g = j === k ? 1 : e; return [X(m + (a - m) * g), Math.max(X(m + (b - m) * g), X(m + (a - m) * g) + 2)]; };
      STEPS.forEach((q, j) => {
        const y = top(j), past = j > k; ctx.fillStyle = past ? "rgba(240,238,233,.07)" : "rgba(240,238,233,.17)"; ctx.fillRect(0, y, w, bar);
        if (!past) {
          if (j) { const [a, b] = span(j), [c, d] = span(j - 1), y0 = top(j - 1) + bar; ctx.fillStyle = "rgba(255,90,78,.28)"; ctx.beginPath(); ctx.moveTo(c, y0); ctx.lineTo(d, y0); ctx.lineTo(b, y); ctx.lineTo(a, y); ctx.fill(); }
          const [a, b] = span(j); ctx.fillStyle = "#ff5a4e"; ctx.fillRect(a, y, b - a, bar);
        }
        const step = (q.q / N) * w; if (step > 1.9) { ctx.fillStyle = "#000f30"; ctx.globalAlpha = 0.75; for (let c = 1; c < N / q.q; c++) ctx.fillRect(c * step - 0.5, y, step > 5 ? 1.2 : 0.7, bar); ctx.globalAlpha = 1; }
      });
      // the shortcuts from the way down to the way up
      [[1, 9, 0.8], [3, 8, 0.42]].forEach(([a, b, d]) => { const lit = k >= b, x = w + side * d, ya = top(a) + bar / 2, yb = top(b) + bar / 2; ctx.strokeStyle = ctx.fillStyle = lit ? "#ff8a80" : "rgba(240,238,233,.38)"; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.moveTo(w + 4, ya); ctx.lineTo(x - 6, ya); ctx.quadraticCurveTo(x, ya, x, ya + 6); ctx.lineTo(x, yb - 6); ctx.quadraticCurveTo(x, yb, x - 6, yb); ctx.lineTo(w + 8, yb); ctx.stroke(); ctx.beginPath(); ctx.moveTo(w + 3, yb); ctx.lineTo(w + 11, yb - 4.5); ctx.lineTo(w + 11, yb + 4.5); ctx.fill(); });
      if (side > 60) { ctx.save(); ctx.translate(w + side * 0.8 + 11, (top(1) + top(9) + bar) / 2); ctx.rotate(Math.PI / 2); ctx.textAlign = "center"; ctx.fillStyle = "rgba(240,238,233,.72)"; ctx.fillText("shortcuts", 0, 0); ctx.restore(); }
    }
    const paint = (now) => { raf = 0; grow = Math.min(1, grow + (now - before) / 520); before = now; draw(); if (grow < 1) raf = requestAnimationFrame(paint); };
    // walks through the steps once, until somebody takes over
    const walk = () => { clearTimeout(timer); if (touched || !on) return; timer = setTimeout(() => { if (k < 9) { set(k + 1); walk(); } else { touched = true; label(); } }, k ? 1700 : 900); };
    const label = () => (again.textContent = touched ? "Play it again" : "Stop");
    list.addEventListener("click", (e) => { const b = e.target.closest("button"); if (!b) return; touched = true; clearTimeout(timer); label(); set(+b.dataset.i); });
    list.addEventListener("keydown", (e) => { const d = { ArrowDown: 1, ArrowUp: -1 }[e.key]; if (!d) return; e.preventDefault(); const i = clamp(k + d, 0, 9); btn[i].focus(); btn[i].click(); });
    again.addEventListener("click", () => { touched = !touched; if (!touched) set(0); label(); walk(); });
    set(reduceMotion ? 7 : 0); label(); new ResizeObserver(() => { if (!raf) draw(); }).observe(canvas); new IntersectionObserver(([en]) => { on = en.isIntersecting; walk(); }, { threshold: 0.35 }).observe(root); if (document.fonts) document.fonts.ready.then(draw);
  }

  window.NTPReach = { spans, STEPS };
  const a = $("#hands"), b = $("#reach"); if (a && window.NTP_FINGERS) hands(a, replay($("#replay", a))); if (b && window.NTP_FINGERS) reach(b);
})();
