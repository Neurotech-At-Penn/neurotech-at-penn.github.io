/* =========================================================================
   Flowcharts for the project pages.

   <div class="flow" data-flow>
     <ol class="flow-cols">
       <li class="flow-col" data-zone="In the lab">            zone: where this happens. Leave the value
         <button class="fnode" id="f-cap" data-to="f-bridge"   empty to continue the zone on the left.
                 data-pic="cap"><b>EEG cap</b><small>32 sensors</small></button>
       </li> …
     </ol>
     <div class="flow-notes">
       <article class="flow-note" data-for="f-cap"><h3>…</h3><p>…</p></article> …
     </div>
   </div>

   data-to    the boxes this one feeds, separated by spaces
   data-back  a box this one feeds back to, drawn as a dashed line underneath,
              with data-back-label as its text
   data-pic   a small sketch of what the data looks like at this point (PICS below)
   Without JavaScript the boxes and all the notes are simply there to read.
   ========================================================================= */
(function () {
  "use strict";
  const { $, $$, rng } = window.NTPSite;

  /* ---------------------------------------------- sketches, 120 × 44 units */
  const path = (d, c = "") => `<path d="${d}"${c ? ` class="${c}"` : ""}/>`;
  const wave = (f, { a = 4, b = 116, y = 22, n = 112, c = "" } = {}) => { let d = ""; for (let i = 0; i <= n; i++) { const u = i / n; d += `${i ? "L" : "M"}${(a + (b - a) * u).toFixed(1)} ${(y - f(u)).toFixed(1)}`; } return path(d, c); };
  const rect = (x, y, w, h, c = "", o = 1, r = 2) => `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${r}"${c ? ` class="${c}"` : ""}${o < 1 ? ` opacity="${o.toFixed(2)}"` : ""}/>`;
  const dot = (x, y, r, c = "f") => `<circle cx="${x}" cy="${y}" r="${r}" class="${c}"/>`;
  const S = Math.sin, PI2 = Math.PI * 2, bump = (u, m, w) => Math.exp(-(((u - m) / w) ** 2));
  const rough = (seed, amount) => { const R = rng(seed); let a = 0; return () => { a += (R() - 0.5) * amount - a * 0.3; return a; }; };

  const PICS = {
    cap() {
      const pts = [[0, -11], [-9, -7], [9, -7], [-12, 2], [0, 1], [12, 2], [-7, 11], [7, 11]];
      return path("M56 7 60 1l4 6") + `<circle cx="60" cy="24" r="18"/>` + path("M41 20c-4 0-4 8 0 8M79 20c4 0 4 8 0 8") + pts.map(([x, y]) => dot(60 + x, 24 + y, 2.1, "fa")).join("");
    },
    bytes: () => ["1F", "A0", "03"].map((t, i) => rect(17 + i * 30, 11, 26, 22, i === 0 ? "a" : "", 1, 4) + `<text x="${30 + i * 30}" y="26.4">${t}</text>`).join(""),
    window() { const r = rough("win", 7); return wave((u) => 5 * S(u * PI2 * 9) * (0.6 + 0.4 * S(u * 9)) + r(), { c: "q" }) + rect(44, 3, 34, 38, "a", 1, 3); },
    alpha() { return wave((u) => 13 * S(u * PI2 * 8) * (0.35 + 0.65 * bump(u, 0.52, 0.27)), { c: "a", n: 200 }); },
    drop() { const h = [30, 31, 29, 31, 30, 20, 17, 18, 16, 19, 17]; return h.map((v, i) => rect(7 + i * 9.8, 40 - v, 6.6, v, i < 5 ? "f" : "fa", i < 5 ? 0.35 : 1, 1.4)).join("") + path("M4 9.6H116", "d"); },
    jitter() { const r = rough("jit", 21); return path("M4 13H116M4 31H116", "d") + wave(() => r(), { c: "a", n: 46 }); },
    votes: () => Array.from({ length: 10 }, (_, i) => rect(6.5 + i * 10.9, 17.5, 8.4, 8.4, [2, 5, 6].includes(i) ? "" : "fa", 1, 2)).join(""),
    song: () => path("M20 9.5v25L41 22z", "fa") + path("M54 22H114", "q") + path("M54 22H84", "a") + dot(84, 22, 3.6, "fa"),
    screen() { const r = rough("scr", 3); return rect(31, 4, 58, 36, "", 1, 4) + path("M31 11.5H89", "q") + [18, 25.5, 33].map((y, i) => wave((u) => 1.6 * S(u * PI2 * (5 + i)) + r(), { a: 36, b: 84, y, n: 60, c: i === 1 ? "a" : "q" })).join(""); },
    buzz: () => rect(49, 9, 22, 26, "", 1, 6) + dot(60, 22, 4, "fa") + path("M41 14c-4 5-4 11 0 16M34 10c-6.5 8-6.5 16 0 24M79 14c4 5 4 11 0 16M86 10c6.5 8 6.5 16 0 24", "a"),
    pad: () => rect(26, 9, 68, 30, "", 1, 7) + path("M34 9V5.5h16V9M70 9V5.5h16V9") + `<circle cx="43" cy="21" r="6"/><circle cx="64" cy="29" r="6"/>` + dot(45, 19.5, 2.6, "fa") + [[82, 16], [82, 27], [76.5, 21.5], [87.5, 21.5]].map(([x, y], i) => dot(x, y, 2.3, i === 1 ? "fa" : "f")).join(""),
    raster() { const R = rng("ras"); let s = ""; for (let r = 0; r < 7; r++) { const busy = r === 2 || r === 5; let d = ""; for (let x = 6; x < 115; x += 2.4) if (R() < (busy ? 0.55 : 0.2)) d += `M${x.toFixed(1)} ${4 + r * 5.5}v3.7`; s += path(d, busy ? "a" : "q"); } return s; },
    bins() { const R = rng("bin"); let s = ""; for (let r = 0; r < 3; r++) for (let c = 0; c < 12; c++) s += rect(7 + c * 9, 6 + r * 11, 7, 9, r === 1 ? "fa" : "f", 0.12 + 0.88 * R() * (r === 1 ? 1 : 0.7), 1.5); return s; },
    stack() { let s = ""; for (let i = 5; i >= 0; i--) s += `<rect x="${12 + i * 4}" y="${7 + i * 3}" width="26" height="15" rx="2" class="card"/>`; s += path("M66 22H76M72.5 18.5 76 22 72.5 25.5"); const R = rng("st"); for (let i = 0; i < 9; i++) s += rect(84 + i * 3.5, 8, 2.5, 28, "fa", 0.2 + 0.8 * R(), 0.8); return s; },
    weights() { const R = rng("w"); let s = ""; for (let r = 0; r < 6; r++) for (let c = 0; c < 20; c++) { const v = R(); s += rect(10.5 + c * 5, 5 + r * 6, 3.9, 4.8, v > 0.78 ? "fa" : "f", 0.08 + 0.75 * v * v, 0.8); } return s; },
    stick: () => `<circle cx="60" cy="22" r="17"/>` + path("M60 8V36M46 22H74", "q") + path("M56 27C60 26 65 22 68 14", "a") + dot(68, 14, 3.6, "fa"),
    packets: () => [0, 1, 2].map((i) => rect(22 + i * 24, 14, 17, 15, i === 2 ? "a" : "", 1, 2) + path(`M${22 + i * 24} 16l8.5 6 8.5-6`, i === 2 ? "a" : "")).join("") + path("M97 21.5h12M105 17.5l4 4-4 4") + path("M6 18h9M9 25h6", "q"),
    dancer: () => dot(60, 8, 5, "f") + path("M60 13V26M60 17 50 21 46 13M60 17 71 20 76 12M60 26 53 33 54 41M60 26 67 32 72 40", "k") + path("M92 11v9M92 11l5 1.5M24 18v9M24 18l5 1.5", "a") + dot(90.5, 20.5, 2, "fa") + dot(22.5, 27.5, 2, "fa"),
    ecog() { let s = path("M10 12c12-9 20 5 32-1s22 6 34-1 20 4 34-1M10 27c14-8 24 6 36 0s22 5 32-1 18 5 32 0M10 41c14-7 26 5 38 0s24 4 36-1 16 3 26 0", "q"); for (let r = 0; r < 4; r++) for (let c = 0; c < 7; c++) s += dot(33 + c * 9, 8 + r * 9.5, 2, (r === 1 && c === 3) || (r === 2 && c === 4) ? "fa" : "f"); return s; },
    notch() { let d = ""; for (let i = 0; i <= 110; i++) { const x = 5 + i, dip = [32, 60, 88].some((v) => Math.abs(i - v) < 2); d += `${i ? "L" : "M"}${x} ${(dip ? 37 : 9 + 9 * (1 - Math.exp(-i / 26))).toFixed(1)}`; } return path(d) + [37, 65, 93].map((x) => dot(x, 37, 2, "fa")).join("") + path("M5 41H116", "q"); },
    wavelets() { const R = rng("wv"); let s = ""; for (let r = 0; r < 6; r++) for (let c = 0; c < 18; c++) { const v = bump(c / 17, 0.55, 0.13) * bump(r / 5, 0.25, 0.42) + 0.25 * R(); s += rect(6 + c * 6, 5 + r * 5.9, 5.2, 5.1, v > 0.55 ? "fa" : "f", Math.min(1, 0.08 + v), 0.6); } return s; },
    bands: () => [3, 6, 11, 18, 28, 42].map((f, i) => wave((u) => 2.1 * S(u * PI2 * f * 0.5), { y: 5 + i * 6.9, n: 220, c: i === 5 || i === 4 ? "a" : i % 2 ? "q" : "" })).join(""),
    unet: () => [[12, 30], [25, 22], [38, 14], [51, 10], [64, 10], [77, 14], [90, 22], [103, 30]].map(([x, h], i) => rect(x, 24 - h / 2 + 2, 7, h, i === 3 || i === 4 ? "fa" : "f", i === 3 || i === 4 ? 1 : 0.7, 1.5)).join("") + path("M29 13C40 1 80 1 93 13", "a"),
    lags: () => [0, 1, 2].map((i) => wave((u) => 24 * bump(u, 0.3 + i * 0.19, 0.09), { y: 37, c: i === 2 ? "a" : i ? "" : "q" })).join("") + path("M4 37H116", "q"),
    seeds() { return [0, 1, 2].map((k) => { const r = rough("sd" + k, 2.6); return wave((u) => 15 * bump(u, 0.5, 0.15) + r() - 8, { c: "q", n: 70 }); }).join("") + wave((u) => 15 * bump(u, 0.5, 0.15) - 8, { c: "a" }); },
    shift: () => wave((u) => 24 * bump(u, 0.4, 0.12), { y: 37, c: "q" }) + wave((u) => 24 * bump(u, 0.56, 0.12), { y: 37, c: "a" }) + path("M72 10H58M61.5 6.5 58 10l3.5 3.5"),
    blend: () => path("M16 22H104", "q") + path("M16 22H80", "a") + dot(80, 22, 6, "fa") + dot(16, 22, 2.5, "f") + dot(104, 22, 2.5, "f"),
    fingers: () => [0.18, 0.62, 0.4, 0.45, 0.8].map((m, i) => wave((u) => 5.6 * bump(u, m, 0.05) + 5.6 * bump(u, m + 0.11, 0.05), { y: 8.5 + i * 8, c: i === 1 || i === 4 ? "a" : "" })).join("")
  };
  const sketch = (name) => (PICS[name] ? `<span class="fnode-pic" aria-hidden="true"><svg viewBox="0 0 120 44">${PICS[name]()}</svg></span>` : "");

  /* ------------------------------------------------------------ one chart */
  function build(root) {
    const cols = $(".flow-cols", root), nodes = $$(".fnode", root), notes = $$(".flow-note", root), bay = $(".flow-notes", root);
    if (!cols || !nodes.length) return;
    const byId = Object.fromEntries(nodes.map((n) => [n.id, n])), noteOf = (n) => notes.find((a) => a.dataset.for === n.id);
    const to = (n) => (n.dataset.to || "").split(/\s+/).map((id) => byId[id]).filter(Boolean);

    // how far each box is from the start, so that the pulses run through the chart in order
    const depth = new Map([[nodes[0], 0]]);
    for (let round = 0; round < nodes.length; round++) nodes.forEach((n) => { if (!depth.has(n)) return; to(n).forEach((m) => { if (!depth.has(m) || depth.get(m) < depth.get(n) + 1) depth.set(m, depth.get(n) + 1); }); });
    nodes.forEach((n) => { if (!depth.has(n)) { depth.set(n, 0); const next = to(n)[0]; if (next) depth.set(n, Math.max(0, depth.get(next) - 1)); } });
    const deepest = Math.max(...depth.values()), step = 0.75, cycle = (deepest + 2.4) * step;

    nodes.forEach((n) => { n.insertAdjacentHTML("afterbegin", sketch(n.dataset.pic)); });
    cols.insertAdjacentHTML("beforebegin", `<svg class="flow-wires" aria-hidden="true"></svg>`);
    const svg = $(".flow-wires", root), map = cols.parentElement;
    let open = null, stacked = null;

    function wires() {
      const R = map.getBoundingClientRect(), W = R.width, H = R.height; if (!W) return;
      svg.setAttribute("viewBox", `0 0 ${W} ${H}`); svg.style.height = H + "px";
      const at = (n) => { const r = n.getBoundingClientRect(); return { l: r.left - R.left, r: r.right - R.left, t: r.top - R.top, b: r.bottom - R.top, x: r.left - R.left + r.width / 2, y: r.top - R.top + r.height / 2 }; };
      let s = "";
      const add = (d, from, dest, cls = "") => {
        const on = open && (from === open || dest === open) ? " on" : "";
        s += `<path class="wire${cls}${on}" d="${d}"/>`;
        s += `<path class="pulse${cls}" d="${d}" pathLength="1" style="animation-duration:${cycle}s;animation-delay:${(depth.get(from) * step).toFixed(2)}s"/>`;
      };
      const f = (v) => v.toFixed(1);
      nodes.forEach((n) => {
        const a = at(n);
        to(n).forEach((m) => {
          const b = at(m);
          if (!stacked) { const k = Math.max(14, (b.l - a.r) * 0.5); add(`M${f(a.r)} ${f(a.y)}C${f(a.r + k)} ${f(a.y)} ${f(b.l - k)} ${f(b.y)} ${f(b.l - 1)} ${f(b.y)}`, n, m); return; }
          // on a phone: straight down to the next box, around the side if something is in between
          const between = nodes.some((q) => { if (q === n || q === m) return false; const c = at(q); return c.t > a.b - 2 && c.b < b.t + 2 && c.l < Math.min(a.x, b.x) + 4 && c.r > Math.max(a.x, b.x) - 4; });
          if (between && nodes.some((q) => { const c = at(q); return q !== n && c.r < a.l && c.t < a.y && c.b > a.y; })) {   // a box on the left: go around the right
            const g = a.r + 7, q = 6; add(`M${f(a.r)} ${f(a.y)}H${f(g - q)}Q${f(g)} ${f(a.y)} ${f(g)} ${f(a.y + q)}V${f(b.y - q)}Q${f(g)} ${f(b.y)} ${f(g - q)} ${f(b.y)}H${f(b.r + 1)}`, n, m); return;
          }
          if (!between) { const k = (b.t - a.b) * 0.5; add(`M${f(a.x)} ${f(a.b)}C${f(a.x)} ${f(a.b + k)} ${f(b.x)} ${f(b.t - k)} ${f(b.x)} ${f(b.t - 1)}`, n, m); } else {
            const g = Math.max(2, Math.min(a.l, b.l) - 13), q = 9;
            add(`M${f(a.l)} ${f(a.y)}H${f(g + q)}Q${f(g)} ${f(a.y)} ${f(g)} ${f(a.y + q)}V${f(b.y - q)}Q${f(g)} ${f(b.y)} ${f(g + q)} ${f(b.y)}H${f(b.l - 1)}`, n, m);
          }
        });
        const back = byId[n.dataset.back];
        if (back) {
          const b = at(back), q = 12;
          if (!stacked) {
            const y = Math.max(...nodes.map((x) => at(x).b)) + 30, x0 = a.x;
            const clear = nodes.some((x) => { const c = at(x); return x !== n && c.l < x0 && c.r > x0 && c.t > a.b; }) ? a.r + 16 : null;   // a box is in the way: go around it
            const start = clear ? `M${f(a.r)} ${f(a.y)}H${f(clear - q)}Q${f(clear)} ${f(a.y)} ${f(clear)} ${f(a.y + q)}V${f(y - q)}Q${f(clear)} ${f(y)} ${f(clear - q)} ${f(y)}` : `M${f(x0)} ${f(a.b)}V${f(y - q)}Q${f(x0)} ${f(y)} ${f(x0 - q)} ${f(y)}`;
            add(`${start}H${f(b.x + q)}Q${f(b.x)} ${f(y)} ${f(b.x)} ${f(y - q)}V${f(b.b + 1)}`, n, back, " back");
            const label = $(".flow-back", root); if (label) { label.style.top = y + "px"; label.style.left = (b.x + x0) / 2 + "px"; }
          } else {
            const g = W - 2;
            add(`M${f(a.r)} ${f(a.y)}H${f(g - q)}Q${f(g)} ${f(a.y)} ${f(g)} ${f(a.y - q)}V${f(b.y + q)}Q${f(g)} ${f(b.y)} ${f(g - q)} ${f(b.y)}H${f(b.r + 1)}`, n, back, " back");
          }
        }
      });
      svg.innerHTML = s;
    }

    function show(n, { focus = false } = {}) {
      open = n;
      nodes.forEach((x) => x.setAttribute("aria-expanded", String(x === n)));
      notes.forEach((a) => { a.hidden = !n || a.dataset.for !== n.id; });
      const a = n && noteOf(n);
      if (a) { if (stacked) n.closest(".flow-col").append(a); else if (a.parentElement !== bay) bay.append(a); }
      if (focus && n) n.focus({ preventScroll: false });
      wires();
    }

    const first = nodes.find((n) => n.hasAttribute("data-open")) || nodes[0];
    notes.forEach((a, i) => {
      const n = byId[a.dataset.for], k = nodes.indexOf(n), next = nodes[k + 1];
      a.id = a.id || a.dataset.for + "-note"; n.setAttribute("aria-controls", a.id);
      a.insertAdjacentHTML("afterbegin", `<p class="flow-step">Step ${k + 1} of ${nodes.length}</p>`);
      a.insertAdjacentHTML("beforeend", `<p class="flow-go"><button type="button" class="btn-sm">${next ? `Next: ${$("b", next).textContent}` : "Back to the start"} <span aria-hidden="true">${next ? "→" : "↺"}</span></button></p>`);
      $(".flow-go button", a).addEventListener("click", () => show(next || nodes[0], { focus: true }));
    });
    const loop = nodes.find((n) => n.dataset.back);
    if (loop && loop.dataset.backLabel) cols.insertAdjacentHTML("afterend", `<span class="flow-back" aria-hidden="true">${loop.dataset.backLabel}</span>`);
    nodes.forEach((n) => n.addEventListener("click", () => show(stacked && open === n ? null : n)));

    root.classList.add("ready");
    const layout = () => {
      const now = getComputedStyle(cols).gridAutoFlow.startsWith("row");
      if (now !== stacked) { stacked = now; root.classList.toggle("stacked", stacked); show(stacked ? null : open || first); } else wires();
    };
    new ResizeObserver(layout).observe(map);
    layout();
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(wires);
    // the pulses rest while the chart is out of sight
    new IntersectionObserver(([en]) => root.classList.toggle("running", en.isIntersecting)).observe(map);
  }

  $$("[data-flow]").forEach(build);
})();
