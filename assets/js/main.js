/* =========================================================================
   Neurotech@Penn — site behaviour
   No framework, no build step. Content lives in content.js (window.NTP).
   ========================================================================= */
(function () {
  "use strict";

  document.documentElement.classList.remove("no-js");

  const $ = (s, el = document) => el.querySelector(s);
  const $$ = (s, el = document) => Array.from(el.querySelectorAll(s));
  const NTP = window.NTP || {};
  // "" on top-level pages, "../" on pages one folder down
  const ROOT = ((document.currentScript && document.currentScript.getAttribute("src")) || "").replace(/assets\/js\/main\.js.*$/, "");
  const link = (href) => (/^(https?:|mailto:|#)/.test(href) ? href : ROOT + href);
  const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const C = { ink: "#011f5b", deep: "#000f30", paper: "#f0eee9", aqua: "#85ced1", aquaInk: "#1d6b70", red: "#ff5a4e", penRed: "#990000", butter: "#f3d36b" };

  const esc = (s) => String(s == null ? "" : s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

  // tiny seeded RNG so generated art is stable between visits
  function hash(str) { let h = 2166136261; for (let i = 0; i < str.length; i++) { h ^= str.charCodeAt(i); h = Math.imul(h, 16777619); } return h >>> 0; }
  function rng(seed) { let s = typeof seed === "string" ? hash(seed) : seed >>> 0; return () => { s |= 0; s = (s + 0x6d2b79f5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }

  const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
  const DAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
  const allDay = (s) => !s.includes("T");
  const parseLocal = (s) => { const [d, t = "00:00"] = s.split("T"); const [y, m, dd] = d.split("-").map(Number); const [hh, mm] = t.split(":").map(Number); return new Date(y, m - 1, dd, hh, mm); };
  const fmtTime = (d) => { let h = d.getHours(); const m = d.getMinutes(); const ap = h >= 12 ? "pm" : "am"; h = h % 12 || 12; return m ? `${h}:${String(m).padStart(2, "0")}${ap}` : `${h}${ap}`; };
  const fmtDate = (d) => `${MONTHS[d.getMonth()]} ${d.getDate()}, ${d.getFullYear()}`;

  /* ---------------------------------------------------------------- links */
  function wireLinks() {
    const L = NTP.links || {};
    $$("[data-link]").forEach((a) => {
      const key = a.dataset.link;
      const url = key === "email" ? (L.email ? "mailto:" + L.email : "") : L[key];
      if (url) { a.href = url; if (/^https?:/.test(url)) { a.target = "_blank"; a.rel = "noopener"; } }
      else if (a.hasAttribute("data-hide-empty")) { (a.closest("li") || a).remove(); }
      else a.href = ROOT + (key === "newsletter" ? "newsletter.html" : "join.html#find-us");   // a link in a sentence still has to lead somewhere
    });
    // text that only makes sense while a link is still missing, like "stay tuned"
    $$("[data-until-link]").forEach((el) => { if (L[el.dataset.untilLink]) el.remove(); });
    $$("[data-email-text]").forEach((el) => { if (L.email) el.textContent = L.email; });
    $$("[data-year]").forEach((el) => (el.textContent = new Date().getFullYear()));
  }

  /* --------------------------------------------------------------- header */
  function header() {
    const h = $(".site-header"); if (!h) return;
    const darkTop = document.body.dataset.header === "dark";
    let lastY = window.scrollY;
    const hero = $(".hero, .page-hero--ink, .hub-hero");
    const bar = $(".progress", h);
    const onScroll = () => {
      const y = window.scrollY;
      const heroH = hero ? hero.offsetHeight - 80 : 0;
      h.classList.toggle("scrolled", y > 24);
      if (bar) { const max = document.documentElement.scrollHeight - window.innerHeight; bar.style.transform = `scaleX(${max > 0 ? Math.min(1, y / max) : 0})`; }
      h.classList.toggle("on-dark", darkTop && y < heroH);
      if (!document.body.classList.contains("nav-open")) h.classList.toggle("hide", y > lastY && y > 400);
      lastY = y;
    };
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });

    const toggle = $(".nav-toggle");
    if (toggle) {
      const isOpen = () => document.body.classList.contains("nav-open");
      const menu = (open) => {
        document.body.classList.toggle("nav-open", open);
        toggle.setAttribute("aria-expanded", String(open));
        h.classList.remove("hide");
        $$("main, .site-footer").forEach((el) => { el.inert = open; });   // the page behind the menu can't be reached meanwhile
      };
      toggle.addEventListener("click", () => menu(!isOpen()));
      $$(".nav-links a").forEach((a) => a.addEventListener("click", () => { if (isOpen()) menu(false); }));
      document.addEventListener("keydown", (e) => { if (e.key === "Escape" && isOpen()) { menu(false); toggle.focus(); } });
      window.matchMedia("(min-width: 1001px)").addEventListener("change", (e) => { if (e.matches && isOpen()) menu(false); });
    }
  }

  /* --------------------------------------------------------- reveal / split */
  function splitWords() {
    $$("[data-split]").forEach((el) => {
      el.setAttribute("aria-label", el.textContent.replace(/\s+/g, " ").trim());
      const walk = (node) => {
        Array.from(node.childNodes).forEach((n) => {
          if (n.nodeType === 3) {
            const frag = document.createDocumentFragment();
            n.textContent.split(/(\s+)/).forEach((part) => {
              if (!part) return;
              if (/^\s+$/.test(part)) { frag.appendChild(document.createTextNode(part)); return; }
              const w = document.createElement("span"); w.className = "w"; w.setAttribute("aria-hidden", "true");
              const i = document.createElement("span"); i.textContent = part; w.appendChild(i); frag.appendChild(w);
            });
            node.replaceChild(frag, n);
          } else if (n.nodeType === 1 && !n.classList.contains("w")) walk(n);
        });
      };
      walk(el);
      el.classList.add("split-words");
      $$(".w > span", el).forEach((s, i) => (s.style.transitionDelay = (0.06 * i + 0.1).toFixed(2) + "s"));
    });
  }

  function reveal() {
    const els = $$(".reveal, .reveal-stagger, .split-words, [data-count]");
    if (!("IntersectionObserver" in window) || reduceMotion) { els.forEach((e) => { e.classList.add("in"); if (e.dataset.count) countUp(e, true); }); return; }
    const io = new IntersectionObserver((entries) => {
      entries.forEach((en) => {
        if (!en.isIntersecting) return;
        en.target.classList.add("in");
        if (en.target.dataset.count) countUp(en.target);
        io.unobserve(en.target);
      });
    }, { rootMargin: "0px 0px -8% 0px", threshold: 0.08 });
    els.forEach((e) => io.observe(e));
  }

  function countUp(el, instant) {
    const end = Number(el.dataset.count); const plain = el.dataset.plain === "1";
    const suffix = el.dataset.suffix ? `<sup>${esc(el.dataset.suffix)}</sup>` : "";
    if (instant || plain) { el.innerHTML = end + suffix; return; }
    const t0 = performance.now(), dur = 1400;
    const step = (t) => { const p = Math.min(1, (t - t0) / dur); const e = 1 - Math.pow(1 - p, 4); el.innerHTML = Math.round(end * e) + suffix; if (p < 1) requestAnimationFrame(step); };
    requestAnimationFrame(step);
  }

  /* ------------------------------------------------------------ hero EEG */
  function heroEEG() {
    const canvas = $("canvas#eeg"); if (!canvas) return; // the glossary has a term with the id "eeg"
    const ctx = canvas.getContext("2d");
    const labels = ["Fp1", "Fp2", "F3", "F4", "C3", "C4", "P3", "P4", "O1", "O2"];
    const N = labels.length;
    let W = 0, H = 0, dpr = 1, step = 2, bufLen = 0;
    let bufs = [];
    const mouse = { x: -1e4, y: -1e4, v: 0, lx: 0, ly: 0 };
    const erps = []; // {t0, x}
    const blinks = [];
    let tSig = 0;
    // per-channel character
    const ch = labels.map((l, i) => {
      const occ = l[0] === "O" ? 1 : l[0] === "P" ? 0.6 : 0.25;
      return { alpha: occ, aF: 9.4 + Math.random() * 1.6, bF: 18 + Math.random() * 8, ph: Math.random() * 6.28, n1: 0, n2: 0, front: l.startsWith("Fp") };
    });

    function resize() {
      const r = canvas.getBoundingClientRect();
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      W = r.width; H = r.height;
      canvas.width = W * dpr; canvas.height = H * dpr;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      step = W < 700 ? 2.5 : 2;
      const newLen = Math.ceil(W / step) + 2;
      bufs = ch.map((_, i) => { const old = bufs[i] || []; const b = new Float32Array(newLen); const off = Math.max(0, old.length - newLen); for (let k = 0; k < Math.min(old.length, newLen); k++) b[newLen - Math.min(old.length, newLen) + k] = old[off + k]; return b; });
      bufLen = newLen;
      if (!bufs[0].some((v) => v !== 0)) for (let k = 0; k < bufLen; k++) push();
    }

    const top = () => H * 0.13;
    const bottom = () => H * (W < 820 ? 0.5 : 0.66);
    const laneY = (i) => top() + ((bottom() - top()) * (i + 0.5)) / N;

    const secPerSample = 1 / 160;
    function sample(i) {
      const c = ch[i]; const t = tSig;
      c.n1 += (Math.random() - 0.5) * 0.9 - c.n1 * 0.08;
      c.n2 += (Math.random() - 0.5) * 0.5 - c.n2 * 0.35;
      // alpha waxes and wanes
      const env = 0.55 + 0.45 * Math.sin(t * 0.7 + c.ph);
      let v = c.alpha * env * Math.sin(2 * Math.PI * c.aF * t + c.ph) * 1.0
        + 0.22 * Math.sin(2 * Math.PI * c.bF * t + c.ph * 2)
        + 0.35 * Math.sin(2 * Math.PI * 2.1 * t + c.ph * 3)
        + c.n1 * 0.32 + c.n2 * 0.25;
      // mouse proximity boosts activity in nearby channels
      const dy = (mouse.y - laneY(i)) / (H * 0.09);
      const near = Math.exp(-dy * dy) * (mouse.x > 0 ? 1 : 0);
      v *= 1 + near * 1.6;
      v += near * Math.min(mouse.v, 3) * 0.55 * Math.sin(2 * Math.PI * 32 * t);
      // evoked responses from clicks (P300-like)
      for (const e of erps) {
        const dt = t - e.t0 - i * 0.012;
        if (dt > 0 && dt < 0.8) v += -0.9 * Math.exp(-Math.pow((dt - 0.1) / 0.035, 2)) + 2.2 * Math.exp(-Math.pow((dt - 0.3) / 0.08, 2)) * (0.5 + 0.5 * (i / N));
      }
      // eye blinks on frontal channels
      if (c.front) for (const b of blinks) { const dt = t - b; if (dt > 0 && dt < 0.5) v += 3.4 * Math.exp(-Math.pow((dt - 0.18) / 0.07, 2)); }
      return v;
    }
    function push() {
      tSig += secPerSample;
      for (let i = 0; i < N; i++) { const b = bufs[i]; b.copyWithin(0, 1); b[bufLen - 1] = sample(i); }
    }

    function draw() {
      ctx.clearRect(0, 0, W, H);
      const gap = (bottom() - top()) / N;
      const amp = gap * 0.34;
      const labelX = Math.max(16, (W - Math.min(W, 1240)) / 2 + 2);
      ctx.font = `500 10.5px "IBM Plex Mono", monospace`;
      ctx.textBaseline = "middle";
      // faint time grid
      ctx.strokeStyle = "rgba(240,238,233,0.045)"; ctx.lineWidth = 1;
      const secPx = step / secPerSample;
      const shift = ((tSig / secPerSample) * step) % secPx;
      for (let x = W - shift; x > 0; x -= secPx) { ctx.beginPath(); ctx.moveTo(x, top() - 10); ctx.lineTo(x, bottom()); ctx.stroke(); }
      for (let i = 0; i < N; i++) {
        const y0 = laneY(i);
        const dy = (mouse.y - y0) / (H * 0.09);
        const near = mouse.x > 0 ? Math.exp(-dy * dy) : 0;
        const b = bufs[i];
        ctx.beginPath();
        for (let k = 0; k < bufLen; k++) { const x = k * step; const y = y0 - b[k] * amp; k ? ctx.lineTo(x, y) : ctx.moveTo(x, y); }
        const a = 0.28 + near * 0.6;
        ctx.strokeStyle = `rgba(133,206,209,${a.toFixed(3)})`;
        ctx.lineWidth = 1.15 + near * 0.6;
        ctx.stroke();
        ctx.fillStyle = `rgba(240,238,233,${(0.32 + near * 0.5).toFixed(3)})`;
        ctx.fillText(labels[i], labelX, y0 - gap * 0.32);
      }
      // write head
      const hx = W - 1;
      ctx.fillStyle = C.red;
      for (let i = 0; i < N; i++) { const y = laneY(i) - bufs[i][bufLen - 1] * amp; ctx.beginPath(); ctx.arc(hx - 2, y, 2, 0, 6.29); ctx.fill(); }
    }

    let last = performance.now(), acc = 0, running = true, blinkTimer = 2 + Math.random() * 3;
    function frame(now) {
      if (!running) return;
      const dt = Math.min(0.05, (now - last) / 1000); last = now;
      acc += dt * 0.55; // display speed: 0.55× real time
      mouse.v *= 0.92;
      blinkTimer -= dt; if (blinkTimer < 0) { blinks.push(tSig + 0.05); if (blinks.length > 4) blinks.shift(); blinkTimer = 3 + Math.random() * 5; }
      while (acc > secPerSample) { push(); acc -= secPerSample; }
      while (erps.length && tSig - erps[0].t0 > 1.5) erps.shift();
      draw();
      requestAnimationFrame(frame);
    }

    const hero = canvas.parentElement;
    hero.addEventListener("pointermove", (e) => {
      const r = canvas.getBoundingClientRect();
      const x = e.clientX - r.left, y = e.clientY - r.top;
      mouse.v += Math.hypot(x - mouse.lx, y - mouse.ly) / 40;
      mouse.x = x; mouse.y = y; mouse.lx = x; mouse.ly = y;
    });
    hero.addEventListener("pointerleave", () => { mouse.x = -1e4; mouse.y = -1e4; });
    hero.addEventListener("pointerdown", (e) => { if (e.target.closest("a,button")) return; erps.push({ t0: tSig }); if (erps.length > 5) erps.shift(); });

    // recording clock
    const clock = $("[data-rec-clock]"); const t0 = Date.now();
    if (clock) setInterval(() => { const s = Math.floor((Date.now() - t0) / 1000); clock.textContent = [Math.floor(s / 3600), Math.floor(s / 60) % 60, s % 60].map((n) => String(n).padStart(2, "0")).join(":"); }, 1000);

    resize();
    window.addEventListener("resize", resize);
    if (reduceMotion) { draw(); return; }
    // pause when hero is off-screen
    new IntersectionObserver(([en]) => { const was = running; running = en.isIntersecting; if (running && !was) { last = performance.now(); requestAnimationFrame(frame); } }).observe(canvas);
    requestAnimationFrame(frame);
  }

  /* ------------------------------------------------- generated signal art */
  function drawArt(canvas, type, seed) {
    const r = canvas.getBoundingClientRect();
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const W = Math.max(10, r.width), H = Math.max(10, r.height);
    canvas.width = W * dpr; canvas.height = H * dpr;
    const ctx = canvas.getContext("2d"); ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    const R = rng(seed);
    ctx.fillStyle = C.ink; ctx.fillRect(0, 0, W, H);
    // fine grid
    ctx.strokeStyle = "rgba(240,238,233,0.06)"; ctx.lineWidth = 1;
    const g = Math.max(14, W / 24);
    for (let x = g; x < W; x += g) { ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, H); ctx.stroke(); }
    for (let y = g; y < H; y += g) { ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(W, y); ctx.stroke(); }
    const line = (fn, y0, amp, color, w = 1.4, x0 = 0, x1 = W) => { ctx.beginPath(); for (let x = x0; x <= x1; x += 1.5) { const y = y0 - fn(x / W) * amp; x === x0 ? ctx.moveTo(x, y) : ctx.lineTo(x, y); } ctx.strokeStyle = color; ctx.lineWidth = w; ctx.stroke(); };
    const noise = () => { let a = 0, b = 0; return () => { a += (R() - 0.5) * 0.8 - a * 0.1; b += (R() - 0.5) * 0.6 - b * 0.4; return a * 0.5 + b * 0.4; }; };

    if (type === "ssvep") {
      const cols = 6, rows = 4, pad = W * 0.08, cw = (W - pad * 2) / cols, rh = (H * 0.62) / rows;
      const letters = "ABCDEFGHIJKLMNOPQRSTUVWX";
      ctx.font = `500 ${Math.round(rh * 0.38)}px "IBM Plex Mono", monospace`; ctx.textAlign = "center"; ctx.textBaseline = "middle";
      const hot = Math.floor(R() * 24);
      for (let i = 0; i < 24; i++) {
        const cx = pad + (i % cols) * cw, cy = H * 0.12 + Math.floor(i / cols) * rh;
        const on = i === hot; const lum = 0.08 + R() * 0.14;
        ctx.fillStyle = on ? C.aqua : `rgba(240,238,233,${lum})`;
        ctx.fillRect(cx + 3, cy + 3, cw - 6, rh - 6);
        ctx.fillStyle = on ? C.ink : "rgba(240,238,233,.75)"; ctx.fillText(letters[i], cx + cw / 2, cy + rh / 2 + 1);
      }
      const f = 6 + R() * 6;
      line((t) => Math.sin(t * Math.PI * 2 * f) * 0.8 + Math.sin(t * Math.PI * 4 * f) * 0.2, H * 0.88, H * 0.06, C.aqua, 1.6);
    } else if (type === "eeg" || type === "alpha") {
      const n = type === "eeg" ? 6 : 3;
      for (let i = 0; i < n; i++) {
        const nz = noise(); const f = 8 + R() * 4; const ph = R() * 6;
        const pts = []; for (let k = 0; k <= 400; k++) pts.push(nz());
        line((t) => Math.sin(t * Math.PI * 2 * f + ph) * (0.4 + 0.6 * Math.sin(t * 3 + ph)) + pts[Math.round(t * 400)], H * (0.18 + (i * 0.66) / (n - 1 || 1)), H * (type === "eeg" ? 0.05 : 0.07), i === 1 ? C.aqua : "rgba(133,206,209,.55)", i === 1 ? 1.8 : 1.2);
      }
      if (type === "alpha") {
        // spectrum inset
        const bx = W * 0.58, by = H * 0.18, bw = W * 0.34, bh = H * 0.6;
        ctx.fillStyle = "rgba(0,15,48,.75)"; ctx.fillRect(bx, by, bw, bh);
        const bars = 28;
        for (let i = 0; i < bars; i++) { const fq = (i / bars) * 40; const p = 0.15 + 0.85 * Math.exp(-Math.pow((fq - 10) / 2.2, 2)) + 0.25 * Math.exp(-Math.pow((fq - 20) / 4, 2)) + R() * 0.08; const hh = p * bh * 0.85; ctx.fillStyle = Math.abs(fq - 10) < 3 ? C.aqua : "rgba(240,238,233,.3)"; ctx.fillRect(bx + 8 + i * ((bw - 16) / bars), by + bh - 8 - hh, (bw - 16) / bars - 2, hh); }
        ctx.fillStyle = "rgba(240,238,233,.6)"; ctx.font = `500 10px "IBM Plex Mono", monospace`; ctx.fillText("α 10 Hz", bx + bw * 0.22, by + 16);
      }
    } else if (type === "emg") {
      const nz = noise();
      const bursts = [0.15 + R() * 0.1, 0.45 + R() * 0.1, 0.75 + R() * 0.1];
      const env = (t) => bursts.reduce((a, b) => a + Math.exp(-Math.pow((t - b) / 0.05, 2)), 0.04);
      for (let row = 0; row < 2; row++) {
        const y0 = H * (row ? 0.72 : 0.36);
        ctx.beginPath();
        for (let x = 0; x <= W; x += 1) { const t = x / W; const y = y0 - (R() - 0.5) * 2 * env(t + row * 0.04) * H * 0.2 - nz() * 2; x ? ctx.lineTo(x, y) : ctx.moveTo(x, y); }
        ctx.strokeStyle = row ? "rgba(133,206,209,.55)" : C.aqua; ctx.lineWidth = 1; ctx.stroke();
      }
      line((t) => env(t), H * 0.94, H * 0.25, C.butter, 1.6);
    } else if (type === "spikes") {
      const units = 9;
      for (let u = 0; u < units; u++) {
        const y = H * 0.1 + (u * H * 0.5) / units; const rate = 8 + R() * 30;
        ctx.fillStyle = u === 3 ? C.aqua : "rgba(240,238,233,.55)";
        for (let k = 0; k < rate; k++) ctx.fillRect(R() * W, y, 1.5, H * 0.035);
      }
      // overlaid waveforms
      const cx = W * 0.5, cy = H * 0.8;
      for (let k = 0; k < 18; k++) {
        const j = (R() - 0.5) * 0.15;
        line((t) => { const x = (t - 0.5) * 10; return -Math.exp(-Math.pow(x + 0.3, 2) * 2.5) * (1 + j) + 0.35 * Math.exp(-Math.pow(x - 1.2, 2) * 0.6); }, cy, H * 0.14, k === 0 ? C.aqua : "rgba(133,206,209,.22)", k === 0 ? 1.8 : 1, cx - W * 0.25, cx + W * 0.25);
      }
    } else if (type === "eog") {
      const nz = noise();
      let level = 0; const steps = [];
      for (let i = 0; i < 7; i++) steps.push({ t: (i + 0.5 + (R() - 0.5) * 0.6) / 7, v: (R() - 0.5) * 1.6 });
      line((t) => { let v = 0; for (const s of steps) if (t > s.t) v = s.v; return v + nz() * 0.05; }, H * 0.38, H * 0.14, C.aqua, 1.8);
      line((t) => { let v = 0; for (const s of steps) v += 1.6 * Math.exp(-Math.pow((t - s.t - 0.03) / 0.008, 2)) * (s.v > 0 ? 1 : 0); return v + nz() * 0.05; }, H * 0.76, H * 0.12, "rgba(240,238,233,.6)", 1.3);
      level = steps.length;
      ctx.fillStyle = C.red; ctx.beginPath(); ctx.arc(W * 0.82, H * 0.2, 4, 0, 6.29); ctx.fill();
    } else if (type === "pcb") {
      ctx.strokeStyle = "rgba(133,206,209,.6)"; ctx.lineWidth = 1.6; ctx.lineCap = "round";
      const chip = { x: W * 0.38, y: H * 0.3, w: W * 0.24, h: H * 0.4 };
      for (let i = 0; i < 16; i++) {
        const side = i % 4; let x, y;
        if (side === 0) { x = chip.x + ((i / 16) * chip.w); y = chip.y; } else if (side === 1) { x = chip.x + chip.w; y = chip.y + ((i / 16) * chip.h); } else if (side === 2) { x = chip.x + ((i / 16) * chip.w); y = chip.y + chip.h; } else { x = chip.x; y = chip.y + ((i / 16) * chip.h); }
        const ex = side === 1 ? W - 20 - R() * 40 : side === 3 ? 20 + R() * 40 : x + (R() - 0.5) * W * 0.4;
        const ey = side === 0 ? 18 + R() * 20 : side === 2 ? H - 18 - R() * 20 : y + (R() - 0.5) * H * 0.3;
        ctx.beginPath(); ctx.moveTo(x, y);
        if (side % 2 === 0) { ctx.lineTo(x, (y + ey) / 2); ctx.lineTo(ex, (y + ey) / 2); ctx.lineTo(ex, ey); } else { ctx.lineTo((x + ex) / 2, y); ctx.lineTo((x + ex) / 2, ey); ctx.lineTo(ex, ey); }
        ctx.stroke();
        ctx.fillStyle = C.paper; ctx.beginPath(); ctx.arc(ex, ey, 3, 0, 6.29); ctx.fill();
      }
      ctx.fillStyle = "#06112b"; ctx.fillRect(chip.x, chip.y, chip.w, chip.h);
      ctx.strokeStyle = C.aqua; ctx.lineWidth = 1.5; ctx.strokeRect(chip.x, chip.y, chip.w, chip.h);
      ctx.fillStyle = C.aqua; ctx.font = `500 ${Math.round(chip.h * 0.14)}px "IBM Plex Mono", monospace`; ctx.textAlign = "center"; ctx.textBaseline = "middle";
      ctx.fillText("ADS1299", chip.x + chip.w / 2, chip.y + chip.h / 2);
    } else if (type === "text") {
      const x0 = W * 0.12; let y = H * 0.16; const lh = H * 0.07;
      ctx.fillStyle = C.paper; ctx.fillRect(x0, y, W * 0.4, lh * 0.55); y += lh * 1.4;
      for (let i = 0; i < 8; i++) {
        let x = x0; const lineW = W * (0.62 + R() * 0.14);
        while (x < x0 + lineW) { const w = 10 + R() * 46; const redact = R() < 0.12; ctx.fillStyle = redact ? C.aqua : "rgba(240,238,233,.35)"; ctx.fillRect(x, y, Math.min(w, x0 + lineW - x), lh * (redact ? 0.5 : 0.22)); x += w + 6; }
        y += lh;
      }
      ctx.strokeStyle = C.red; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(W * 0.84, H * 0.7, H * 0.12, 0, 6.29); ctx.stroke();
      ctx.font = `600 ${Math.round(H * 0.05)}px "IBM Plex Mono", monospace`; ctx.fillStyle = C.red; ctx.textAlign = "center"; ctx.textBaseline = "middle"; ctx.fillText("PRIVATE", W * 0.84, H * 0.7);
    }
  }
  function paintArt(root = document) {
    $$("canvas[data-art]", root).forEach((c) => { if (c.getBoundingClientRect().width) drawArt(c, c.dataset.art, c.dataset.seed || c.dataset.art); });
  }
  let artTimer; window.addEventListener("resize", () => { clearTimeout(artTimer); artTimer = setTimeout(() => paintArt(), 150); });

  /* ------------------------------------------------------------- renderers */
  const statusLabel = { open: "Open", planning: "Planning" };
  const tagList = (tags) => `<div class="tags">${(tags || []).map((t) => `<span class="tag">${esc(t)}</span>`).join("")}</div>`;

  // a finished project links to its own page. Its picture is an animated poster, or an image if it has one
  const cover = (p) => (p.image ? `<img src="${esc(link(p.image))}" alt="" loading="lazy">` : `<canvas data-poster="${esc(p.poster)}" aria-hidden="true"></canvas>`);
  function finishedCard(p) {
    return `<article class="card">
      <div class="proj-art"><span class="proj-code">${esc(p.code)}</span>${cover(p)}</div>
      <span class="status status--finished">Finished · ${esc(p.when)}</span>
      <h3><a href="${esc(link(p.page))}">${esc(p.name)}</a></h3>
      <p class="muted">${esc(p.oneLiner)}</p>
      ${tagList(p.tags)}
    </article>`;
  }

  // the big bands on the projects page
  function featureBand(p) {
    return `<section class="feature feature--${esc(p.image ? "image" : p.poster)}" aria-labelledby="feature-${esc(p.id)}">
      <div class="wrap feature-grid">
        <div class="feature-art">${cover(p)}</div>
        <div class="reveal">
          <p class="crumb"><span>${esc(p.code)}</span><span>Finished, ${esc(p.when)}</span></p>
          <h2 id="feature-${esc(p.id)}"><a href="${esc(link(p.page))}">${esc(p.name)}</a></h2>
          <p class="lede">${esc(p.summary || p.oneLiner)}</p>
          ${p.path ? `<ol class="feature-path" aria-label="The path of the signal">${p.path.map((x) => `<li>${esc(x)}</li>`).join("")}</ol>` : ""}
          <div class="btn-row"><a class="btn" href="${esc(link(p.page))}">${esc(p.button || "Have a look")} <span class="arr">→</span></a>${p.repo ? `<a class="btn btn--ghost" href="${esc(p.repo)}" target="_blank" rel="noopener">The code on GitHub</a>` : ""}</div>
        </div>
      </div>
    </section>`;
  }

  // photos and videos on a project's page: the section stays hidden until there are any
  function mediaItem(m) {
    const yt = (m.video || "").match(/(?:youtu\.be\/|[?&]v=|\/shorts\/|\/embed\/|\/live\/)([\w-]{11})/), file = /\.(mp4|webm|mov|m4v)$/i.test(m.video || "");
    const inner = m.src ? `<img src="${esc(link(m.src))}" alt="${esc(m.alt || m.caption || "")}" loading="lazy">`
      : yt ? `<iframe src="https://www.youtube-nocookie.com/embed/${yt[1]}" title="${esc(m.caption || "Video")}" loading="lazy" allow="fullscreen; picture-in-picture" allowfullscreen></iframe>`
      : file ? `<video src="${esc(link(m.video))}" controls preload="metadata" playsinline></video>`
      : `<a class="btn" href="${esc(m.video)}" target="_blank" rel="noopener">Watch the video <span class="arr">→</span></a>`;
    return `<figure${m.video || m.wide ? ' class="wide"' : ""}>${inner}${m.caption ? `<figcaption>${esc(m.caption)}</figcaption>` : ""}</figure>`;
  }

  // an idea opens in a panel on the projects page
  function ideaCard(p) {
    return `<article class="card card--idea" data-status="${esc(p.status)}" data-search="${esc([p.name, p.oneLiner, p.suits, ...p.tags].join(" ").toLowerCase())}">
      <div class="proj-art"><span class="proj-code">${esc(p.code)}</span><canvas data-art="${esc(p.signal)}" data-seed="${esc(p.id)}" aria-hidden="true"></canvas></div>
      <span class="status status--${esc(p.status)}">${statusLabel[p.status] || esc(p.status)}</span>
      <h3><a href="${ROOT}projects.html#${esc(p.id)}" data-idea="${esc(p.id)}">${esc(p.name)}</a></h3>
      <p class="muted">${esc(p.oneLiner)}</p>
      <p class="first-step"><b>First step</b> ${esc(p.first)}</p>
    </article>`;
  }

  function renderProjects() {
    $$("[data-render=finished]").forEach((el) => { el.innerHTML = (NTP.finished || []).map(finishedCard).join(""); });
    $$("[data-render=features]").forEach((el) => { el.innerHTML = (NTP.finished || []).map(featureBand).join(""); });
    // the "your idea" card that is already in the page stays last
    $$("[data-render=ideas]").forEach((el) => { el.insertAdjacentHTML("afterbegin", (NTP.ideas || []).map(ideaCard).join("")); });
    $$("[data-media]").forEach((el) => {
      const p = (NTP.finished || []).find((x) => x.id === el.dataset.media); if (!p || !(p.media || []).length) return;
      el.innerHTML = `<div class="wrap"><div class="section-head"><div><span class="kicker">Pictures</span><h2>It really happened.</h2></div></div><div class="gallery">${p.media.map(mediaItem).join("")}</div></div>`; el.hidden = false;
    });
    paintArt();
  }

  function projectModal() {
    const modal = $("#project-modal"); if (!modal) return;
    const body = $(".modal-body", modal), art = $(".proj-art canvas", modal), code = $(".proj-code", modal);
    let lastFocus = null;
    const open = (id, push = true) => {
      const p = (NTP.ideas || []).find((x) => x.id === id); if (!p) return;
      lastFocus = document.activeElement;
      art.dataset.art = p.signal; art.dataset.seed = p.id; code.textContent = p.code;
      body.innerHTML = `<span class="status status--${p.status}">${statusLabel[p.status]}</span>
        <h2 id="modal-title">${esc(p.name)}</h2>
        <p class="lede" style="max-width:none">${esc(p.oneLiner)}</p>
        <p>${esc(p.description)}</p>
        <dl class="kv kv--2"><div><dt>First step</dt><dd>${esc(p.first)}</dd></div><div><dt>Good for</dt><dd>${esc(p.suits)}</dd></div></dl>
        ${tagList(p.tags)}
        <div class="btn-row"><a class="btn" href="${ROOT}join.html">${p.status === "open" ? "I'd work on this" : "Help plan this"} <span class="arr">→</span></a><button class="btn btn--ghost" data-close>Close</button></div>`;
      modal.classList.add("open"); modal.setAttribute("aria-hidden", "false"); document.body.style.overflow = "hidden";
      requestAnimationFrame(() => { drawArt(art, p.signal, p.id); $(".modal-close", modal).focus(); });
      if (push) history.replaceState(null, "", "#" + p.id);
    };
    const close = () => {
      modal.classList.remove("open"); modal.setAttribute("aria-hidden", "true"); document.body.style.overflow = "";
      history.replaceState(null, "", location.pathname + location.search);
      if (lastFocus) lastFocus.focus();
    };
    document.addEventListener("click", (e) => {
      const a = e.target.closest("[data-idea]");
      if (a) { e.preventDefault(); open(a.dataset.idea); }
      if (e.target.closest("[data-close]") || e.target.classList.contains("modal-backdrop")) close();
    });
    document.addEventListener("keydown", (e) => {
      if (!modal.classList.contains("open")) return;
      if (e.key === "Escape") close();
      if (e.key === "Tab") { const f = $$("a,button", modal); const first = f[0], last = f[f.length - 1]; if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); } else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); } }
    });
    if (location.hash.length > 1) setTimeout(() => open(location.hash.slice(1), false), 300);
    window.addEventListener("hashchange", () => { const id = location.hash.slice(1); if (id && !modal.classList.contains("open")) open(id, false); });
  }

  function filterable(gridSel, opts) {
    const grid = $(gridSel); if (!grid) return;
    const chips = $$(opts.chips); const search = $(opts.search); const empty = $(opts.empty); const count = $(opts.count);
    let active = "all";
    const apply = () => {
      const q = (search && search.value.trim().toLowerCase()) || "";
      let shown = 0;
      $$(opts.item, grid).forEach((it) => {
        const ok = (active === "all" || it.dataset[opts.key] === active) && (!q || it.dataset.search.includes(q));
        it.hidden = !ok; if (ok) shown++;
      });
      if (empty) empty.style.display = shown ? "none" : "block";
      if (count) count.textContent = shown;
      // places left in the last row, for a card that fills it (with three or two in a row)
      grid.style.setProperty("--left3", 3 - (shown % 3)); grid.style.setProperty("--left2", 2 - (shown % 2));
    };
    const pre = new URLSearchParams(location.search).get(opts.param || "_");
    if (pre) { const c = chips.find((x) => x.dataset.filter === pre); if (c) { active = pre; chips.forEach((x) => x.setAttribute("aria-pressed", String(x === c))); } }
    chips.forEach((c) => c.addEventListener("click", () => { active = c.dataset.filter; chips.forEach((x) => x.setAttribute("aria-pressed", String(x === c))); apply(); paintArt(grid); }));
    if (search) search.addEventListener("input", apply);
    apply();
  }

  /* People: one section per group, empty groups stay hidden. Without a photo the
     portrait is a neuron, drawn by assets/js/neurons.js. */
  function personCard(p) {
    const links = [p.linkedin && ["LinkedIn", p.linkedin], p.link].filter(Boolean);
    return `<article class="person">
      ${p.photo ? `<figure class="portrait"><img src="${esc(link(p.photo))}" alt="${esc(p.name)}" loading="lazy"></figure>` : `<figure class="portrait" data-neuron="${esc(p.name)}" data-cell="${esc(p.cell || "")}"></figure>`}
      <span class="role">${esc(p.role)}</span>
      <h3>${esc(p.name)}</h3>
      ${p.about ? `<p class="meta">${esc(p.about)}</p>` : ""}
      ${links.length ? `<div class="links">${links.map(([t, u]) => `<a href="${esc(link(u))}" target="_blank" rel="noopener">${esc(t)}<span class="visually-hidden"> (${esc(p.name)}, opens in a new tab)</span></a>`).join("")}</div>` : ""}
    </article>`;
  }
  function renderPeople() {
    $$("[data-render=people]").forEach((el) => {
      const only = el.dataset.groups ? el.dataset.groups.split(",") : null;
      el.innerHTML = (NTP.peopleGroups || []).filter((g) => !only || only.includes(g.id)).map((g) => {
        const list = (NTP.people || []).filter((p) => p.group === g.id);
        if (!list.length) return "";
        const inv = g.invite ? `<article class="person person--invite">
            <figure class="portrait" data-neuron="${esc(g.invite.title)}" data-cell="progenitor"></figure>
            <span class="role">Open seat</span><h3>${esc(g.invite.title)}</h3><p class="meta">${esc(g.invite.text)}</p>
            <div class="links"><a href="${esc(link(g.invite.link))}">How to join</a></div></article>` : "";
        return `<section class="people${list.length < 3 && !inv ? " people--few" : ""}" id="${esc(g.id)}" aria-labelledby="group-${esc(g.id)}">
          <div class="section-head"><div><span class="kicker">${esc(g.kicker)}</span><h2 id="group-${esc(g.id)}">${esc(g.title)}</h2></div>${g.intro ? `<p class="lede">${esc(g.intro)}</p>` : ""}</div>
          <div class="people-grid">${list.map(personCard).join("")}${inv}</div>
        </section>`;
      }).join("");
    });
  }

  /* People who have given a talk, newest first, collected from the events. */
  function renderSpeakers() {
    $$("[data-render=speakers]").forEach((el) => {
      const now = new Date();
      const past = (NTP.events || []).filter((e) => e.speakers && parseLocal(e.end || e.start) < now).sort((a, b) => parseLocal(b.start) - parseLocal(a.start));
      el.innerHTML = past.map((e) => e.speakers.map(([name, from]) => `<li><span class="sp-name">${esc(name)}</span><span class="sp-from">${esc(from)}</span><span class="sp-topic">${esc(e.title)}</span></li>`).join("")).join("");
    });
  }

  function eventRow(e, past) {
    const d = parseLocal(e.start), end = e.end ? parseLocal(e.end) : null;
    const multi = end && end.toDateString() !== d.toDateString();
    const when = multi ? `${DAYS[d.getDay()]} ${MONTHS[d.getMonth()]} ${d.getDate()} – ${DAYS[end.getDay()]} ${end.getMonth() === d.getMonth() ? "" : MONTHS[end.getMonth()] + " "}${end.getDate()}`
      : `${DAYS[d.getDay()]} · ${allDay(e.start) ? "all day" : fmtTime(d) + (end ? "–" + fmtTime(end) : "")}`;
    // an application form that is or isn't online yet
    const form = !past && e.apply ? (NTP.links || {})[e.apply] : "", blurb = [e.blurb, !past && e.apply && !form && e.soon].filter(Boolean).join(" ");
    const links = [form && ["Apply", form], e.video && ["Watch it", e.video], e.link && [e.linkText || "More", e.link], past && e.issue && ["In the newsletter", "newsletter.html#" + e.issue]].filter(Boolean);
    return `<article class="event">
      <div class="event-date"><span class="m">${MONTHS[d.getMonth()]} ${d.getFullYear()}</span><span class="d">${String(d.getDate()).padStart(2, "0")}</span></div>
      <div>
        <span class="event-type">${esc(e.type)}</span>
        <h3>${esc(e.title)}</h3>
        <div class="event-meta"><span>${when}</span><span>${esc(e.place)}</span>${e.host ? `<span>${esc(e.host)}</span>` : ""}</div>
        ${e.speakers ? `<p class="event-with">With ${e.speakers.map(([n]) => esc(n)).join(" and ")}</p>` : ""}
        ${blurb ? `<p class="muted u-mt-s" style="max-width:60ch">${esc(blurb)}</p>` : ""}
        ${links.length ? `<p class="event-links">${links.map(([t, u]) => `<a href="${esc(link(u))}"${/^https?:/.test(u) ? ' target="_blank" rel="noopener"' : ""}>${esc(t)}<span class="visually-hidden">: ${esc(e.title)}</span></a>`).join("")}</p>` : ""}
      </div>
      <div class="event-actions">${e.poster && past ? `<a class="event-poster" href="${esc(link(e.poster))}" target="_blank" rel="noopener"><img src="${esc(link(e.poster))}" alt="Poster: ${esc(e.title)}" loading="lazy"></a>` : ""}${past ? "" : `<button class="btn-sm" data-ics="${esc(e.id)}" aria-label="Add ${esc(e.title)} to your calendar">+ Calendar</button>`}</div>
    </article>`;
  }

  function renderEvents() {
    const now = new Date();
    // an all-day event lasts until midnight
    const over = (e) => { const s = e.end || e.start, d = parseLocal(s); if (allDay(s)) d.setDate(d.getDate() + 1); return d < now; };
    const all = (NTP.events || []).slice().sort((a, b) => parseLocal(a.start) - parseLocal(b.start));
    const upcoming = all.filter((e) => !over(e));
    const past = all.filter(over).reverse();
    $$("[data-render=events]").forEach((el) => {
      const which = el.dataset.when === "past" ? past : upcoming;
      const list = el.dataset.limit ? which.slice(0, Number(el.dataset.limit)) : which;
      el.innerHTML = list.length ? list.map((e) => eventRow(e, el.dataset.when === "past")).join("") : `<p class="muted" style="padding:24px 0">New dates are on the way. The newsletter and our Discord hear about them first.</p>`;
    });
    $$("[data-next-event]").forEach((el) => { const n = upcoming[0]; if (n) el.textContent = `${n.title} · ${fmtDate(parseLocal(n.start))}`; else (el.parentElement || el).remove(); });
    document.addEventListener("click", (ev) => {
      const b = ev.target.closest("[data-ics]"); if (!b) return;
      const e = all.find((x) => x.id === b.dataset.ics); if (!e) return;
      const whole = allDay(e.start);
      const next = (s) => { const d = parseLocal(s); d.setDate(d.getDate() + 1); return [d.getFullYear(), d.getMonth() + 1, d.getDate()].map((v) => String(v).padStart(2, "0")).join(""); };   // calendars want the day after the last one
      const f = (s) => s.replace(/[-:]/g, "") + "00";
      const icsEsc = (s) => String(s).replace(/[\\,;]/g, (m) => "\\" + m).replace(/\n/g, "\\n");
      const ics = ["BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//Neurotech@Penn//Events//EN", "BEGIN:VEVENT", `UID:${e.id}@neurotechpenn`, `DTSTAMP:${new Date().toISOString().replace(/[-:]/g, "").split(".")[0]}Z`, ...(whole ? [`DTSTART;VALUE=DATE:${e.start.replace(/-/g, "")}`, `DTEND;VALUE=DATE:${next(e.end || e.start)}`] : [`DTSTART;TZID=America/New_York:${f(e.start)}`, `DTEND;TZID=America/New_York:${f(e.end || e.start)}`]), `SUMMARY:${icsEsc(e.title)}${e.host ? "" : " (Neurotech@Penn)"}`, `LOCATION:${icsEsc(e.place)}`, `DESCRIPTION:${icsEsc(e.blurb || "")}`, "END:VEVENT", "END:VCALENDAR"].join("\r\n");
      const url = URL.createObjectURL(new Blob([ics], { type: "text/calendar" }));
      const a = document.createElement("a"); a.href = url; a.download = e.id + ".ics"; document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(url), 1000);
    });
  }

  /* The banner: the words from content.js, with five kinds of signal taking turns between them.
     Every word and every signal has the same gap, also where the loop starts over. */
  function banner() {
    const track = $("[data-banner]"); if (!track || !(NTP.banner || []).length) return;
    const signals = ["M0 7c2-7 4.8-7 6.8 0s4.8 7 6.8 0 4.8-7 6.8 0 4.8 7 6.8 0 4.8-7 6.8 0", "M0 7h10l3-1.500 2.500-5 3 12.500 3-7 2.500 1h10", "M0 7h6l1.500-3 2 7 2-10 2 12 2-12 2 11 2-9 2 6 1.500-2h11",
      "M0 7h7v-5h3v10h3v-5h8v-5h3v10h3v-5h7", "M0 7h8c2 0 2 2 3.500 2s2-8 6-8 4 6 7 6h9.500"];
    const set = NTP.banner.map((w, i) => `<span class="tick">${esc(w)}<svg viewBox="0 0 34 14"><path d="${signals[i % signals.length]}"/></svg></span>`).join("");
    track.innerHTML = `<div class="tick-set">${set}</div>`;
    const wide = track.firstElementChild.getBoundingClientRect().width || 1, times = Math.ceil(Math.max(innerWidth, screen.width) / wide); // one half has to fill the screen
    track.innerHTML = `<div class="tick-set">${set.repeat(times)}</div>`.repeat(2);
    track.style.animationDuration = Math.round((wide * times) / 34) + "s"; // the same speed for any number of words
  }

  function renderStats() {
    $$("[data-render=stats]").forEach((el) => {
      el.innerHTML = (NTP.stats || []).map((s) => `<div class="stat"><div class="stat-num" data-count="${s.value}" data-suffix="${esc(s.suffix || "")}" ${s.plain ? 'data-plain="1"' : ""}>${s.plain ? s.value : 0}</div><p class="stat-label">${esc(s.label)}</p></div>`).join("");
    });
  }

  const THEMES = { interfaces: "Neural interfaces", computation: "Computation & theory", modulation: "Neuromodulation", cognition: "Mind & behavior", disease: "Disease & repair", training: "Training" };
  function renderLabs() {
    $$("[data-render=labs]").forEach((el) => {
      el.innerHTML = (NTP.labs || []).map((l) => `<article class="lab" data-theme="${l.theme}" data-search="${esc((l.name + " " + l.short + " " + l.who + " " + l.text + " " + l.tags.join(" ")).toLowerCase())}">
        <div><span class="lab-kind">${esc(l.kind)} · ${esc(THEMES[l.theme] || l.theme)}</span><h3>${esc(l.name)}</h3><p class="who">${esc(l.who)}</p></div>
        <div><p>${esc(l.text)}</p><div class="tags">${l.tags.map((t) => `<span class="tag">${esc(t)}</span>`).join("")}</div></div>
        <a class="btn-sm" href="${esc(l.url)}" target="_blank" rel="noopener">Visit <span aria-hidden="true">↗</span><span class="visually-hidden"> ${esc(l.name)} website (opens in new tab)</span></a>
      </article>`).join("");
    });
    $$("[data-lab-count]").forEach((el) => (el.textContent = (NTP.labs || []).length));
  }

  /* ------------------------------------------------------- band mixer demo */
  function mixer() {
    const root = $("#mixer"); if (!root) return;
    const canvas = $("canvas", root), ctx = canvas.getContext("2d");
    const bands = [
      { key: "delta", f: 2, color: "#f3d36b" }, { key: "theta", f: 6, color: "#ff8a6b" },
      { key: "alpha", f: 10, color: "#85ced1" }, { key: "beta", f: 20, color: "#c6e8e9" }, { key: "gamma", f: 40, color: "#b9a6ff" }
    ];
    const inputs = bands.map((b) => $(`input[name=${b.key}]`, root));
    const outs = bands.map((b) => $(`output[for=m-${b.key}]`, root));
    const state = $(".scope-state", root);
    const presets = { sleep: [90, 40, 10, 5, 2], relaxed: [20, 25, 85, 20, 5], focused: [15, 20, 25, 80, 30], meditating: [20, 70, 60, 15, 8], blink: null };
    let W, H, dpr, t = 0, noiseOn = true, blinkAt = -10;
    const resize = () => { const r = canvas.getBoundingClientRect(); dpr = Math.min(2, window.devicePixelRatio || 1); W = r.width; H = r.height; canvas.width = W * dpr; canvas.height = H * dpr; ctx.setTransform(dpr, 0, 0, dpr, 0, 0); };
    const describe = (v) => {
      const [d, th, a, b, g] = v; const max = Math.max(...v);
      if (max < 8) return "Flatline. <em>Turn something up.</em>";
      if (d === max && d > 50) return "Looks like <em>deep sleep</em>";
      if (th === max) return "Drowsy, or <em>deep meditation</em>";
      if (a === max) return "Eyes closed, <em>relaxed</em>";
      if (b === max) return "Alert and <em>concentrating</em>";
      return "High gamma: <em>heavy processing</em> (or muscle noise)";
    };
    const update = () => { const v = inputs.map((i) => Number(i.value)); outs.forEach((o, i) => (o.textContent = v[i] + "%")); state.innerHTML = describe(v); };
    inputs.forEach((i) => i.addEventListener("input", () => { $$(".presets button", root).forEach((b) => b.setAttribute("aria-pressed", "false")); update(); }));
    $$(".presets button", root).forEach((btn) => btn.addEventListener("click", () => {
      const p = btn.dataset.preset;
      if (p === "blink") { blinkAt = t; return; }
      if (p === "noise") { noiseOn = !noiseOn; btn.setAttribute("aria-pressed", String(!noiseOn)); btn.textContent = noiseOn ? "Filter noise" : "Add noise back"; return; }
      presets[p].forEach((v, i) => (inputs[i].value = v));
      $$(".presets button[data-preset]", root).forEach((b) => { if (b.dataset.preset !== "noise") b.setAttribute("aria-pressed", String(b === btn)); });
      update();
    }));
    const signal = (tt, v) => {
      let s = 0; bands.forEach((b, i) => { s += (v[i] / 100) * Math.sin(2 * Math.PI * b.f * tt + i * 1.7) * (1 / (1 + i * 0.25)); });
      if (noiseOn) s += 0.12 * Math.sin(2 * Math.PI * 60 * tt) + (Math.random() - 0.5) * 0.12;
      const bd = tt - blinkAt; if (bd > 0 && bd < 0.6) s += 2.2 * Math.exp(-Math.pow((bd - 0.25) / 0.08, 2));
      return s;
    };
    const span = 2; // seconds on screen
    const draw = () => {
      const v = inputs.map((i) => Number(i.value));
      ctx.clearRect(0, 0, W, H);
      ctx.strokeStyle = "rgba(240,238,233,.07)"; ctx.lineWidth = 1;
      for (let s = 0; s <= span * 4; s++) { const x = (s / (span * 4)) * W; ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, H); ctx.stroke(); }
      // components, faint
      const lanes = H * 0.55;
      bands.forEach((b, i) => {
        if (v[i] < 3) return;
        ctx.beginPath();
        for (let x = 0; x <= W; x += 2) { const tt = t - span + (x / W) * span; const y = H * 0.72 + (i - 2) * (H * 0.05) - (v[i] / 100) * Math.sin(2 * Math.PI * b.f * tt + i * 1.7) * H * 0.022; x ? ctx.lineTo(x, y) : ctx.moveTo(x, y); }
        ctx.strokeStyle = b.color; ctx.globalAlpha = 0.45; ctx.lineWidth = 1; ctx.stroke(); ctx.globalAlpha = 1;
      });
      // composite
      ctx.beginPath();
      for (let x = 0; x <= W; x += 1.5) { const tt = t - span + (x / W) * span; const y = H * 0.36 - signal(tt, v) * lanes * 0.2; x ? ctx.lineTo(x, y) : ctx.moveTo(x, y); }
      ctx.strokeStyle = C.paper; ctx.lineWidth = 1.6; ctx.stroke();
    };
    let last = performance.now(), running = false;
    const loop = (now) => { if (!running) return; t += Math.min(0.05, (now - last) / 1000) * 0.6; last = now; draw(); requestAnimationFrame(loop); };
    resize(); update(); draw();
    window.addEventListener("resize", () => { resize(); draw(); });
    if (reduceMotion) return;
    new IntersectionObserver(([en]) => { const was = running; running = en.isIntersecting; if (running && !was) { last = performance.now(); requestAnimationFrame(loop); } }).observe(canvas);
  }

  /* -------------------------------------------------- decorative SVG traces */
  function traces() {
    $$("svg[data-trace]").forEach((svg) => {
      const R = rng(svg.dataset.trace || "t");
      const w = 600, h = 120, mid = h / 2; let d = `M0 ${mid}`;
      for (let x = 0; x <= w; x += 3) {
        const t = x / w;
        let y = mid + Math.sin(t * 60 + R()) * 4 * (0.5 + R()) + (R() - 0.5) * 6;
        y += 20 * Math.exp(-(((t - 0.655) / 0.016) ** 2)) - 50 * Math.exp(-(((t - 0.62) / 0.0105) ** 2));   // one spike, and the dip after it
        d += ` L${x} ${y.toFixed(1)}`;
      }
      svg.setAttribute("viewBox", `0 0 ${w} ${h}`);
      svg.innerHTML = `<path d="${d}" fill="none" stroke="${svg.dataset.color || C.aqua}" stroke-width="${svg.dataset.width || 1.6}" stroke-linejoin="round" stroke-linecap="round" vector-effect="non-scaling-stroke"/>`;
    });
  }

  /* ------------------------------------------------------------ copy button */
  function copyButtons() {
    $$("[data-copy]").forEach((b) => b.addEventListener("click", async () => {
      const src = $(b.dataset.copy); if (!src) return;
      try { await navigator.clipboard.writeText(src.textContent.trim()); b.textContent = "Copied ✓"; }
      catch (e) { const r = document.createRange(); r.selectNodeContents(src); const s = getSelection(); s.removeAllRanges(); s.addRange(r); b.textContent = "Selected — ⌘C"; }
      setTimeout(() => (b.textContent = "Copy"), 2200);
    }));
  }

  /* ------------------------------------------------- modality chart tooltip */
  function modalityChart() {
    const chart = $("#modalities"); if (!chart) return;
    const out = $("#modality-detail");
    const show = (g) => {
      $$(".mod", chart).forEach((x) => x.classList.toggle("active", x === g));
      if (out) out.innerHTML = `<span class="kicker">${esc(g.dataset.kind)}</span><h3 class="u-mt-s">${esc(g.dataset.name)}</h3><p class="muted u-mt-s">${esc(g.dataset.text)}</p>`;
    };
    $$(".mod", chart).forEach((g) => {
      g.setAttribute("role", "button"); g.setAttribute("aria-label", g.dataset.name);
      const b = g.getBBox(), r = document.createElementNS("http://www.w3.org/2000/svg", "rect"); // a bigger area for fingers
      [["x", b.x - 10], ["y", b.y - 12], ["width", b.width + 20], ["height", b.height + 24], ["fill", "transparent"]].forEach(([k, v]) => r.setAttribute(k, v)); g.prepend(r);
      g.addEventListener("mouseenter", () => show(g)); g.addEventListener("focus", () => show(g)); g.addEventListener("click", () => show(g));
    });
    const first = $(".mod", chart); if (first) show(first);
  }

  /* ---------------------------------------------------------------- boot */
  wireLinks();
  header();
  banner();
  renderStats();
  renderProjects();
  renderPeople();
  renderSpeakers();
  renderEvents();
  renderLabs();
  traces();
  splitWords();
  reveal();
  heroEEG();
  mixer();
  projectModal();
  copyButtons();
  modalityChart();
  filterable("#ideas-grid", { chips: "[data-idea-filter]", search: "#idea-search", item: ".card--idea", key: "status", empty: "#ideas-empty" });
  filterable("#labs-list", { chips: "[data-lab-filter]", search: "#lab-search", item: ".lab", key: "theme", empty: "#labs-empty", count: "#labs-shown", param: "theme" });
  // what the other scripts of the site share
  window.NTPSite = { ROOT, C, $, $$, esc, link, rng, hash, reduceMotion, parseLocal, fmtDate, MONTHS, DAYS };
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(() => paintArt());
})();
