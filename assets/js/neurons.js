/* =========================================================================
   Neurotech@Penn — neuron portraits
   People without a photo get a neuron. Every drawing is grown from the
   person's name, so it stays the same between visits. The eyes follow the
   cursor, and a hover, a tap or Enter makes the cell fire: branches first,
   then the cell body, then the axon.

   Usage: <figure data-neuron="Full Name" data-cell="purkinje"></figure>
   ========================================================================= */
(function () {
  "use strict";
  const S = window.NTPSite; if (!S) return;
  const { $, $$, esc, rng, hash, reduceMotion } = S;

  /* what the caption says. Sources: Spruston 2008 (pyramidal), Hirano 2018 (Purkinje), Wang et al. 2016
     (chandelier), Causeret et al. 2021 (Cajal–Retzius), Allman et al. 2010 (von Economo) */
  const CELLS = {
    pyramidal: ["Pyramidal cell", "branches above and below"],
    purkinje: ["Purkinje cell", "a flat fan with over 100,000 inputs"],
    basket: ["Basket cell", "wraps its neighbors to keep them quiet"],
    motor: ["Motor neuron", "its axon runs all the way to a muscle"],
    chandelier: ["Chandelier cell", "its endings stand up like candles"],
    bipolar: ["Bipolar cell", "passes on what the light sensors see"],
    economo: ["Von Economo neuron", "found in people, great apes and whales"],
    cajal: ["Cajal–Retzius cell", "gets there first, shows the others the way"],
    granule: ["Granule cell", "tiny, and there are more of them than anything else"],
    starburst: ["Starburst cell", "helps the eye see which way things move"],
    sensory: ["Sensory neuron", "one stem that splits in two"],
    progenitor: ["Progenitor cell", "hasn't decided what to be yet"]
  };
  const RANDOM = ["pyramidal", "purkinje", "basket", "motor", "chandelier", "bipolar", "granule", "starburst", "sensory"];

  // background, cell, accent, spark
  const COLORS = [
    ["#85ced1", "#011f5b", "#990000", "#ffffff"],
    ["#011f5b", "#f0eee9", "#85ced1", "#f3d36b"],
    ["#f3d36b", "#011f5b", "#990000", "#ffffff"],
    ["#ff8a6b", "#000f30", "#f0eee9", "#ffffff"],
    ["#b9a6ff", "#011f5b", "#f0eee9", "#ffffff"],
    ["#1d6b70", "#f0eee9", "#f3d36b", "#f3d36b"],
    ["#c6e8e9", "#011f5b", "#990000", "#ff5a4e"],
    ["#dad5c9", "#011f5b", "#1d6b70", "#ff5a4e"]
  ];

  const f = (v) => v.toFixed(1);
  const rad = (d) => (d * Math.PI) / 180;

  /* One branch that forks and forks again. Lines of the same width are collected in one path. */
  function grow(R, out, x, y, a, len, w, o, d) {
    d = d || 0;
    const steps = o.steps || 2; let path = `M${f(x)} ${f(y)}`;
    for (let i = 0; i < steps; i++) {
      const l = (len / steps) * (0.85 + R() * 0.3);
      const a2 = a + (R() - 0.5) * (o.wob == null ? 0.5 : o.wob) + (o.pull ? o.pull(x, y, a) : 0);
      const mx = x + Math.cos(a) * l * 0.5, my = y + Math.sin(a) * l * 0.5;
      x += Math.cos(a2) * l; y += Math.sin(a2) * l; a = a2;
      path += `Q${f(mx)} ${f(my)} ${f(x)} ${f(y)}`;
    }
    const key = Math.max(1.1, w).toFixed(1); (out.lines[key] = out.lines[key] || []).push(path);
    if (d >= o.depth || (o.stop && o.stop(x, y))) { out.tips.push([x, y, a]); return; }
    const n = R() < (o.single || 0) ? 1 : 2;
    for (let k = 0; k < n; k++) {
      const turn = n === 1 ? (R() - 0.5) * 0.4 : (k ? 1 : -1) * o.spread * (0.65 + R() * 0.7);
      grow(R, out, x, y, a + turn, len * o.shrink * (0.82 + R() * 0.36), w * (o.thin || 0.72), o, d + 1);
    }
  }
  const lines = (out) => Object.entries(out.lines).map(([w, d]) => `<path stroke-width="${w}" d="${d.join("")}"/>`).join("");
  const fresh = () => ({ lines: {}, tips: [] });
  const dot = (x, y, r) => `<circle cx="${f(x)}" cy="${f(y)}" r="${r}"/>`;
  const strand = (pts) => pts.reduce((d, p, i) => { if (!i) return `M${f(p[0])} ${f(p[1])}`; const q = pts[i - 1]; return d + `C${f(q[0])} ${f((q[1] + p[1]) / 2)} ${f(p[0])} ${f((q[1] + p[1]) / 2)} ${f(p[0])} ${f(p[1])}`; }, "");

  /* Every drawing returns: branches, soma, axon (one path, for the spark), ends, extra, eyes [x, y, size], mouth */
  const DRAW = {
    pyramidal(R) {
      const o = fresh();
      const top = 128 + R() * 14, lean = (R() - 0.5) * 22;
      (o.lines["10.0"] = []).push(`M200 262C202 220 ${f(196 + lean)} 180 ${f(200 + lean)} ${f(top)}`);
      [[212, -35, 1], [188, -145, 1], [168, -38, 0.8], [152, -142, 0.8]].forEach(([y, a, s]) => grow(R, o, 200 + lean * (262 - y) / 140, y, rad(a + (R() - 0.5) * 16), 40 * s, 3.6, { depth: 2, spread: 0.45, shrink: 0.8 }));
      [-128, -90, -54].forEach((a) => grow(R, o, 200 + lean, top + 2, rad(a), 44, 5.2, { depth: 3, spread: 0.42, shrink: 0.78 }));
      [[150, 338, 172], [152, 344, 132], [250, 338, 8], [248, 344, 46]].forEach(([x, y, a]) => grow(R, o, x, y, rad(a), 52, 5.4, { depth: 3, spread: 0.42, shrink: 0.76 }));
      const ax = strand([[202, 346], [206, 400], [196, 450], [204, 510]]);
      return { branches: lines(o), soma: "M200 230C213 264 238 304 259 332C266 343 257 352 243 348C222 342 178 342 157 348C143 352 134 343 141 332C162 304 187 264 200 230Z", axon: ax, extra: "", ends: "", eyes: [[185, 314, 12], [215, 314, 12]], mouth: [200, 333, 1] };
    },
    purkinje(R) {
      const o = fresh();
      const up = (x, y, a) => (Math.atan2(Math.sin(rad(-90) - a), Math.cos(rad(-90) - a))) * 0.1;
      const stop = (x, y) => y < 26 || x < 22 || x > 378;
      (o.lines["13.0"] = []).push("M200 372C200 356 201 346 200 330");
      [[-138, 74], [-44, 74], [-104, 66], [-72, 66]].forEach(([a, l]) => grow(R, o, 200, 334, rad(a), l, 9, { depth: 6, spread: 0.44, shrink: 0.83, thin: 0.72, wob: 0.34, pull: up, stop }));
      return { branches: lines(o), soma: "M200 352C214 364 242 374 242 404C242 432 222 446 200 446C178 446 158 432 158 404C158 374 186 364 200 352Z", axon: strand([[200, 444], [204, 474], [200, 512]]), extra: "", ends: "", eyes: [[185, 404, 13], [215, 404, 13]], mouth: [200, 427, 1] };
    },
    basket(R, c) {
      const o = fresh();
      [-165, -128, -88, -50, -14].forEach((a) => grow(R, o, 200 + Math.cos(rad(a)) * 34, 160 + Math.sin(rad(a)) * 28, rad(a), 62, 5, { depth: 2, spread: 0.36, shrink: 0.8 }));
      const nb = [[88, 368, 33], [204, 402, 36], [318, 362, 33]]; let extra = "", ends = "";
      const stems = nb.map(([x, y, r]) => `M200 196C200 ${f(250)} ${f(x)} ${f(y - r - 70)} ${f(x)} ${f(y - r - 16)}`);
      nb.forEach(([x, y, r]) => {
        let weave = "";
        for (let k = 0; k < 5; k++) {
          const a0 = -90 + (k - 2) * 13, side = k % 2 ? 1 : -1, sweep = 150 + R() * 70, rr = r + 7 + R() * 7; let d = `M${f(x)} ${f(y - r - 16)}`;
          for (let j = 0; j <= 10; j++) { const a = rad(a0 + (side * sweep * j) / 10); const px = x + Math.cos(a) * (rr + Math.sin(j) * 2), py = y + Math.sin(a) * (rr + Math.cos(j) * 2); d += `L${f(px)} ${f(py)}`; if (j && j % 3 === 0) ends += dot(px, py, 3.6); }
          weave += d;
        }
        extra += `<g class="sleeper"><circle cx="${x}" cy="${y}" r="${r}" fill="${c[1]}" opacity=".28"/><path d="M${x - 17} ${y - 2}q6 6 12 0M${x + 5} ${y - 2}q6 6 12 0" stroke="${c[1]}" stroke-width="2.6"/></g><path d="${weave}" stroke="${c[2]}" stroke-width="1.7"/>`;
      });
      return { branches: lines(o), soma: "M200 122C224 122 242 140 240 162C238 186 220 200 200 200C180 200 162 186 160 162C158 140 176 122 200 122Z", axon: stems[1], extra: `<path d="${stems[0]}${stems[2]}" stroke="${c[2]}" stroke-width="3.2"/>` + extra, ends, eyes: [[185, 158, 13], [215, 158, 13]], mouth: [200, 181, 0] };
    },
    motor(R, c) {
      const o = fresh();
      [150, 186, 222, 262, 304, 342].forEach((a) => grow(R, o, 138 + Math.cos(rad(a)) * 42, 146 + Math.sin(rad(a)) * 40, rad(a), 60, 8.5, { depth: 3, spread: 0.42, shrink: 0.76, thin: 0.66 }));
      const ax = "M164 182C214 236 96 306 186 354C236 380 262 384 286 414";
      let ends = "", fan = "";
      [[-26, 40], [-6, 46], [16, 44], [36, 32]].forEach(([dx, dy]) => { const x = 286 + dx, y = 414 + dy; fan += `M286 414Q${f(286 + dx * 0.2)} ${f(414 + dy * 0.6)} ${f(x)} ${f(y)}`; ends += dot(x, y, 5.5); });
      let stripes = ""; for (let i = 0; i < 26; i++) stripes += `M${190 + i * 9} 440l-14 74`;
      const extra = `<g><path d="M186 452C240 430 330 432 420 446V520H170C172 492 176 470 186 452Z" fill="#990000" opacity=".9"/><path d="${stripes}" stroke="${c[0]}" stroke-width="1.6" opacity=".45"/></g><path d="${fan}" stroke="${c[1]}" stroke-width="3"/>`;
      return { branches: lines(o), soma: "M138 94C166 90 194 112 192 146C190 184 170 200 140 198C106 196 84 176 86 146C88 114 110 98 138 94Z", axon: ax, extra, ends, sheath: ax, eyes: [[121, 142, 15], [157, 142, 15]], mouth: [139, 171, 1] };
    },
    chandelier(R, c) {
      const o = fresh();
      [-150, -112, -70, -30].forEach((a) => grow(R, o, 200 + Math.cos(rad(a)) * 26, 146 + Math.sin(rad(a)) * 26, rad(a), 48, 4.6, { depth: 2, spread: 0.36, shrink: 0.8 }));
      const arms = [[52, 352], [104, 402], [156, 372], [244, 372], [296, 402], [348, 352], [78, 300], [322, 300]];
      let d = "", ends = "", sticks = "";
      arms.forEach(([x, y], i) => {
        const h = 44 + R() * 16, hub = i > 5 ? 236 : 262;
        d += `M200 ${hub}C200 ${f(hub + 60)} ${x} ${f(y + 46)} ${x} ${y}`; sticks += `M${x} ${y}V${f(y - h)}`;
        for (let k = 0; k < 5; k++) ends += dot(x, y - (h * k) / 4.2, 4.2 - k * 0.25);
      });
      return { branches: lines(o), soma: "M200 112C222 112 236 128 235 148C234 168 218 182 200 182C182 182 166 168 165 148C164 128 178 112 200 112Z", axon: "M200 180C202 210 198 236 200 262C201 300 199 330 200 356V312", extra: `<path d="${d}" stroke="${c[2]}" stroke-width="2.6"/><path d="${sticks}" stroke="${c[2]}" stroke-width="2"/>${[0, 1, 2, 3, 4].map((k) => `<circle cx="200" cy="${f(356 - k * 11)}" r="4" fill="${c[2]}"/>`).join("")}`, ends, eyes: [[187, 146, 12], [213, 146, 12]], mouth: [200, 166, 1] };
    },
    bipolar(R, c) {
      const o = fresh(); (o.lines["9.0"] = []).push("M200 214C201 190 199 176 200 158");
      [-160, -134, -108, -72, -46, -20].forEach((a) => grow(R, o, 200, 160, rad(a), 62, 4.6, { depth: 1, spread: 0.3, shrink: 0.62, pull: (x, y, b) => Math.atan2(Math.sin(rad(-90) - b), Math.cos(rad(-90) - b)) * 0.24 }));
      const hue = [c[2], "#ff5a4e", "#85ced1"]; let cones = "";
      for (let i = 0; i < 7; i++) { const x = 38 + i * 54; cones += `<path d="M${x - 15} 84C${x - 13} 50 ${x - 7} 24 ${x - 5} -4H${x + 5}C${x + 7} 24 ${x + 13} 50 ${x + 15} 84Q${x} 96 ${x - 15} 84Z" fill="${hue[i % 3]}"/>`; }
      let ends = "";
      [[172, 414, 10], [226, 426, 11], [198, 446, 13], [160, 440, 7], [238, 450, 7]].forEach(([x, y, r]) => { ends += dot(x, y, r); });
      return { branches: lines(o), soma: "M200 204C224 212 240 236 240 262C240 292 222 312 200 320C178 312 160 292 160 262C160 236 176 212 200 204Z", axon: "M200 316C196 350 204 380 200 432", extra: cones + `<path d="M200 398L172 414M200 404L226 426M200 420L160 440M200 426L238 450" stroke="${c[2]}" stroke-width="3"/>`, ends, eyes: [[184, 260, 14], [216, 260, 14]], mouth: [200, 286, 2] };
    },
    economo(R, c) {
      const o = fresh(); (o.lines["10.0"] = []).push("M200 128C204 90 194 56 200 -6", "M200 392C196 430 206 466 202 512");
      [[92, -28], [62, -150], [34, -40]].forEach(([y, a]) => grow(R, o, 199, y, rad(a), 52, 3.6, { depth: 2, spread: 0.36, shrink: 0.78 }));
      [[422, 32], [452, 148]].forEach(([y, a]) => grow(R, o, 200, y, rad(a), 50, 3.6, { depth: 2, spread: 0.36, shrink: 0.78 }));
      const ax = "M206 398C240 420 262 440 300 436C340 432 366 452 410 446";
      return { branches: lines(o), soma: "M200 112C208 168 246 208 248 258C246 308 210 346 200 402C190 346 154 308 152 258C154 208 192 168 200 112Z", axon: ax, extra: "", ends: "", eyes: [[183, 252, 15], [217, 252, 15]], mouth: [200, 282, 1] };
    },
    cajal(R, c) {
      const o = fresh();
      (o.lines["9.0"] = []).push("M166 122C220 104 280 128 420 112", "M84 124C60 128 40 118 -10 124");
      for (let x = 206; x < 396; x += 30 + R() * 10) { const y = 116 + Math.sin(x / 40) * 3; grow(R, o, x, y, rad(-90 + (R() - 0.5) * 30), 30, 2.8, { depth: 1, spread: 0.3, shrink: 0.7 }); if (R() > 0.4) grow(R, o, x + 12, y, rad(90 + (R() - 0.5) * 24), 22, 2.2, { depth: 0, spread: 0.3, shrink: 0.7 }); }
      const extra = [`<path d="M-10 34C80 22 160 44 250 30S360 38 410 28V-10H-10Z" fill="${c[1]}" opacity=".16"/>`];
      [[84, 262, 1], [168, 356, 0.92], [252, 236, 1.06], [326, 330, 0.96], [206, 452, 0.86]].forEach(([x, y, s]) => {
        extra.push(`<path d="M${x} 150C${x + 5} 260 ${x - 5} 380 ${x} 512" stroke="${c[1]}" stroke-width="1.6" opacity=".35"/>`,
          `<g class="follower" transform="translate(${x} ${y}) scale(${s})"><path d="M0 -58C4 -36 19 -20 19 0C19 20 5 34 0 60C-5 34 -19 20 -19 0C-19 -20 -4 -36 0 -58Z" fill="${c[2]}"/><circle cx="-7" cy="-6" r="5.6" fill="#fff"/><circle cx="8" cy="-6" r="5.6" fill="#fff"/><circle cx="-6" cy="-8.4" r="2.7" fill="#000f30"/><circle cx="9" cy="-8.4" r="2.7" fill="#000f30"/></g>`);
      });
      return { branches: lines(o), soma: "M78 122C80 94 106 84 130 88C156 92 172 104 184 120C172 138 154 154 128 156C102 158 80 148 78 122Z", axon: "M176 121C230 106 290 128 420 112", extra: extra.join(""), ends: "", eyes: [[112, 118, 13], [143, 118, 13]], mouth: [128, 141, 1] };
    },
    granule(R, c) {
      const o = fresh();
      [28, 72, 118, 158].forEach((a) => { const x0 = 200 + Math.cos(rad(a)) * 30, y0 = 318 + Math.sin(rad(a)) * 30, x = 200 + Math.cos(rad(a)) * (92 + R() * 22), y = 318 + Math.sin(rad(a)) * (92 + R() * 22); (o.lines["5.0"] = o.lines["5.0"] || []).push(`M${f(x0)} ${f(y0)}Q${f((x0 + x) / 2 + 8)} ${f((y0 + y) / 2)} ${f(x)} ${f(y)}`); [-52, -18, 18, 52].forEach((b) => { const q = rad(a + b); (o.lines["3.4"] = o.lines["3.4"] || []).push(`M${f(x)} ${f(y)}q${f(Math.cos(q) * 16)} ${f(Math.sin(q) * 16)} ${f(Math.cos(rad(a + b * 0.3)) * 27)} ${f(Math.sin(rad(a + b * 0.3)) * 27)}`); }); });
      let ends = ""; for (let i = 0; i < 9; i++) ends += dot(16 + i * 46, 82 + Math.sin(i) * 3, 5);
      return { branches: lines(o), soma: "M200 280C222 280 238 297 238 318C238 340 222 356 200 356C178 356 162 340 162 318C162 297 178 280 200 280Z", axon: "M200 282C194 220 208 160 200 82H400", extra: `<path d="M200 82H0" stroke="${c[2]}" stroke-width="3.2"/>`, ends, eyes: [[186, 316, 12], [214, 316, 12]], mouth: [200, 336, 1] };
    },
    starburst(R) {
      const o = fresh();
      for (let i = 0; i < 7; i++) { const a = rad(i * (360 / 7) + R() * 14); grow(R, o, 200 + Math.cos(a) * 30, 240 + Math.sin(a) * 30, a, 62, 5, { depth: 4, spread: 0.32, shrink: 0.78, thin: 0.72, wob: 0.24 }); }
      return { branches: lines(o), soma: "M200 200C224 200 240 218 240 240C240 264 224 280 200 280C176 280 160 264 160 240C160 218 176 200 200 200Z", axon: "", extra: "", ends: o.tips.map(([x, y]) => dot(x, y, 3.4)).join(""), eyes: [[185, 238, 13], [215, 238, 13]], mouth: [200, 260, 1] };
    },
    sensory(R, c) {
      const o = fresh();
      (o.lines["6.0"] = []).push("M200 356C150 372 100 372 60 420");
      [104, 132, 158, 184].forEach((a) => grow(R, o, 62, 418, rad(a), 32, 3.4, { depth: 2, spread: 0.34, shrink: 0.8 }));
      return { branches: lines(o), soma: "M200 78C246 78 278 112 278 154C278 198 244 230 200 230C156 230 122 198 122 154C122 112 154 78 200 78Z", axon: "M200 228C232 262 168 280 200 306C214 320 196 336 200 356C262 372 340 356 412 380", extra: "", ends: "", eyes: [[178, 150, 19], [224, 150, 19]], mouth: [201, 190, 1] };
    },
    progenitor(R, c) {
      const o = fresh();
      (o.lines["9.0"] = []).push("M200 264C198 236 202 222 200 200C200 168 252 166 252 122C252 84 220 66 194 70C166 74 150 96 152 122");
      (o.lines["7.0"] = []).push("M200 384C204 420 196 452 200 500");
      [[-18, 30], [18, 30]].forEach(([dx, dy]) => (o.lines["5.0"] = o.lines["5.0"] || []).push(`M200 470q${dx / 2} ${dy / 2} ${dx * 2} ${dy}`));
      return { branches: lines(o), soma: "M200 254C232 258 254 288 254 324C254 362 230 390 200 392C170 390 146 362 146 324C146 288 168 258 200 254Z", axon: "", extra: "", ends: "", eyes: [[181, 318, 15], [219, 318, 15]], mouth: [200, 350, 2] };
    }
  };

  const MOUTH = [
    (x, y) => `M${x - 8} ${y}H${x + 8}`,
    (x, y) => `M${x - 9} ${y - 2}Q${x} ${y + 7} ${x + 9} ${y - 2}`,
    (x, y) => `M${x - 4} ${y}a4 4.6 0 1 0 8 0a4 4.6 0 1 0 -8 0`
  ];

  let index = 0;
  function draw(el) {
    const name = el.dataset.neuron, type = DRAW[el.dataset.cell] ? el.dataset.cell : RANDOM[hash(name) % RANDOM.length];
    const c = COLORS[index++ % COLORS.length], R = rng(name + type), g = DRAW[type](R, c), [label, fact] = CELLS[type];
    const dark = c[1] === "#f0eee9";
    el.classList.add("portrait--neuron"); el.style.setProperty("--bg", c[0]); el.style.setProperty("--spark", c[3]); el.style.setProperty("--end", c[2]); el.style.setProperty("--fg", c[1]);
    el.innerHTML = `<svg viewBox="0 0 400 500" preserveAspectRatio="xMidYMid slice" role="img" aria-label="${esc(type === "progenitor" ? "Drawing of a " + label.toLowerCase() : name + ", drawn as a " + label)}">
      <g fill="none" stroke-linecap="round" stroke-linejoin="round">
        ${g.axon ? `<path class="n-axon" d="${g.axon}" stroke="${g.sheath ? c[1] : c[2]}" stroke-width="${g.sheath ? 4 : 3.6}"/>` : ""}
        ${g.extra}
        ${g.sheath ? `<path d="${g.sheath}" stroke="${c[2]}" stroke-width="15" stroke-dasharray="30 13" stroke-dashoffset="-16" stroke-linecap="butt"/>` : ""}
        ${g.axon ? `<path class="n-spark" d="${g.axon}" pathLength="100" stroke="${c[3]}" stroke-width="7"/>` : ""}
        <g class="n-branches" stroke="${c[1]}">${g.branches}</g>
      </g>
      <g class="n-ends" fill="${c[2]}">${g.ends}</g>
      <g class="n-soma"><path d="${g.soma}" fill="${c[1]}"/>
        <g class="n-eyes">${g.eyes.map(([x, y, r]) => `<g class="eye"><circle cx="${x}" cy="${y}" r="${r}" fill="${dark ? "#ffffff" : "#ffffff"}"${dark ? ' stroke="#011f5b" stroke-width="2"' : ""}/><circle class="pupil" data-r="${f(r * 0.42)}" cx="${x}" cy="${y}" r="${f(r * 0.5)}" fill="#000f30"/></g>`).join("")}</g>
        <path d="${MOUTH[g.mouth[2]](g.mouth[0], g.mouth[1])}" fill="none" stroke="${dark ? "#011f5b" : "#ffffff"}" stroke-width="2.6" stroke-linecap="round"/>
      </g></svg><figcaption class="cap"><b>${esc(label)}</b> ${esc(fact)}</figcaption>`;
    el.tabIndex = 0;
    let busy = false;
    const fire = () => { if (busy || reduceMotion) return; busy = true; el.classList.add("fire"); setTimeout(() => { el.classList.remove("fire"); busy = false; }, 1700); };
    el.addEventListener("pointerenter", fire); el.addEventListener("click", fire); el.addEventListener("focus", fire);
    el.addEventListener("keydown", (e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); fire(); } });
  }

  /* pupils look at the pointer */
  function look() {
    let px = 0, py = 0, queued = false;
    const move = () => {
      queued = false;
      $$(".portrait--neuron svg").forEach((svg) => {
        const b = svg.getBoundingClientRect(); if (b.bottom < -50 || b.top > innerHeight + 50 || !b.width) return;
        const k = Math.max(b.width / 400, b.height / 500), ox = b.left + (b.width - 400 * k) / 2, oy = b.top + (b.height - 500 * k) / 2;
        $$(".pupil", svg).forEach((p) => {
          const dx = px - (ox + p.cx.baseVal.value * k), dy = py - (oy + p.cy.baseVal.value * k), d = Math.hypot(dx, dy) || 1, r = +p.dataset.r * Math.min(1, d / 80);
          p.setAttribute("transform", `translate(${f((dx / d) * r)} ${f((dy / d) * r)})`);
        });
      });
    };
    const on = (e) => { px = e.clientX; py = e.clientY; if (!queued) { queued = true; requestAnimationFrame(move); } };
    addEventListener("pointermove", on, { passive: true }); addEventListener("pointerdown", on, { passive: true });
  }

  const all = $$("[data-neuron]");
  all.forEach(draw);
  if (all.length && !reduceMotion) {
    look();
    // now and then somebody blinks
    setInterval(() => { if (document.hidden) return; const e = all[Math.floor(Math.random() * all.length)].querySelector(".n-eyes"); if (!e) return; e.classList.add("blink"); setTimeout(() => e.classList.remove("blink"), 170); }, 1300);
  }
  window.NTPNeurons = { draw, CELLS };
})();
