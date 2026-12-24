/* The Primer's home page: a head seen from above, with one electrode per chapter.
   The scalp map underneath brightens around chapters you have finished, and around the one you point at. */
(function () {
  "use strict";
  const P = window.Primer, C = P.C, $ = P.$, $$ = P.$$, TAU = Math.PI * 2;
  P.onready(() => {
    const D = JSON.parse($("#course").textContent), map = $(".hub-map"), cv = $("canvas", map), g = cv.getContext("2d"), nodes = $$(".node", map), card = $(".hub-card"), intro = $(".hub-intro");
    const CH = {}; D.chapters.forEach((c) => { CH[c.id] = c; }); const el = {}; nodes.forEach((n) => { el[n.dataset.ch] = n; });
    const pos = (id) => { const st = el[id].style; return [Number(st.getPropertyValue("--x")), Number(st.getPropertyValue("--y"))]; }, col = (id) => D.parts[CH[id].part].color, rgb = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
    const lvl = {}, goal = {}; D.chapters.forEach((c) => { lvl[c.id] = 0; goal[c.id] = 0; });
    let W = 0, R = 0, cx = 0, cy = 0, t = 2, hot = null, route = null, raf = 0, seen = true;
    const done = () => P.store.read().done || {};

    const paint = () => {
      if (!W) return; g.clearRect(0, 0, W, W * 1.02); g.save(); g.translate(cx, cy);
      // ears, nose, scalp
      g.lineWidth = Math.max(2, R * 0.014); g.lineJoin = "round"; g.strokeStyle = "rgba(240,238,233,.55)"; g.fillStyle = "#04153d";
      [-1, 1].forEach((s) => { g.beginPath(); g.ellipse(s * R * 1.07, R * 0.02, R * 0.16, R * 0.23, 0, 0, TAU); g.fill(); g.stroke(); });
      g.beginPath(); g.moveTo(-R * 0.15, -R * 0.985); g.lineTo(0, -R * 1.17); g.lineTo(R * 0.15, -R * 0.985); g.fill(); g.stroke();
      g.beginPath(); g.arc(0, 0, R, 0, TAU); g.fillStyle = "#010c2b"; g.fill(); g.save(); g.clip();
      // topography: a soft bump of the part's color around each active electrode, over slow background activity
      const act = D.chapters.filter((c) => lvl[c.id] > 0.01).map((c) => { const p = pos(c.id); return [p[0], p[1], lvl[c.id], rgb(col(c.id)), c.n]; });
      P.heat(g, -R, -R, 2 * R, 2 * R, 84, (u, v) => {
        const x = u * 2 - 1, y = v * 2 - 1; if (x * x + y * y > 1.04) return null; let r = 9, gg = 40, b = 106, w = 0.5 + 0.22 * Math.sin(x * 2.7 + t * 0.32) * Math.cos(y * 2.3 - t * 0.27) + 0.1 * Math.sin((x - y) * 4.1 - t * 0.4), s = 0, q = [0, 0, 0];
        for (const [ax, ay, l, c, n] of act) { const d2 = (x - ax) ** 2 + (y - ay) ** 2, k = l * Math.exp(-d2 / (n > 9 ? 0.16 : 0.055)) * (0.92 + 0.08 * Math.sin(t * 1.4 + n)); s += k; q[0] += k * c[0]; q[1] += k * c[1]; q[2] += k * c[2]; }
        const m = Math.min(0.9, s); r = r * w + 1; gg = gg * w + 12; b = b * w + 40; if (s > 0.001) { r = r * (1 - m) + (q[0] / s) * m; gg = gg * (1 - m) + (q[1] / s) * m; b = b * (1 - m) + (q[2] / s) * m; } return [r, gg, b, 1];
      });
      // contour rings
      for (let i = 1; i <= 4; i++) { g.beginPath(); g.arc(0, 0, (R * i) / 4.35, 0, TAU); g.strokeStyle = "rgba(240,238,233,.05)"; g.lineWidth = 1; g.stroke(); } g.restore();
      g.beginPath(); g.arc(0, 0, R, 0, TAU); g.strokeStyle = "rgba(240,238,233,.8)"; g.lineWidth = Math.max(2, R * 0.014); g.stroke();
      // the loop, and a signal traveling around it
      const rr = R * 0.67, dim = route || hot ? 0.45 : 1; g.beginPath(); g.arc(0, 0, rr, 0, TAU); g.strokeStyle = `rgba(240,238,233,${0.2 * dim})`; g.lineWidth = 1.4; g.stroke();
      const head = (t * 0.075) % 1, a0 = (-70 * Math.PI) / 180; for (let i = 0; i < 80; i++) { const u = head - i / 300, a = a0 + u * TAU, wob = Math.sin(u * TAU * 34) * R * 0.03 * Math.exp(-i / 30); g.beginPath(); g.arc(Math.cos(a) * (rr + wob), Math.sin(a) * (rr + wob), Math.max(0.6, 2.7 * (1 - i / 88)), 0, TAU); g.fillStyle = `rgba(243,211,107,${(1 - i / 80) * 0.95 * dim})`; g.fill(); }
      const link = (a, b, c, w, dash) => { const p = pos(a), q = pos(b), mx = (p[0] + q[0]) * 0.36 * R, my = (p[1] + q[1]) * 0.36 * R; g.beginPath(); g.moveTo(p[0] * R, p[1] * R); g.quadraticCurveTo(mx, my, q[0] * R, q[1] * R); g.setLineDash(dash || []); g.lineDashOffset = -t * 16; g.strokeStyle = c; g.lineWidth = w; g.stroke(); g.setLineDash([]); };
      if (route && !hot) route.chapters.slice(1).forEach((c, i) => link(route.chapters[i], c, "rgba(240,238,233,.75)", 1.8, [7, 6]));
      if (hot) CH[hot].needs.forEach((n) => link(n, hot, col(n), 2.4, [6, 6]));
      g.restore();
    };
    const step = () => { let moving = false; for (const k in lvl) { const d = goal[k] - lvl[k]; if (Math.abs(d) > 0.004) { lvl[k] += d * (P.calm ? 1 : 0.12); moving = true; } else lvl[k] = goal[k]; } if (!P.calm) t += 1 / 60; paint(); raf = seen && (!P.calm || moving) ? requestAnimationFrame(step) : 0; };
    const go = () => { if (!raf) raf = requestAnimationFrame(step); };

    const refresh = () => {
      const d = done(), inR = (id) => !route || route.chapters.includes(id);
      D.chapters.forEach((c) => { const on = !!d[c.id]; el[c.id].classList.toggle("is-done", on); el[c.id].classList.toggle("is-dim", !!(route && !inR(c.id)) || !!(hot && hot !== c.id && !CH[hot].needs.includes(c.id))); el[c.id].classList.toggle("is-hot", hot === c.id); goal[c.id] = hot === c.id ? 1 : on ? 0.62 : route && inR(c.id) && !hot ? 0.34 : 0; }); go();
      const open = D.chapters.filter((c) => !c.soon), next = (route ? open.filter((c) => route.chapters.includes(c.id)) : open).find((c) => !d[c.id]), any = open.some((c) => d[c.id]), b = $("[data-start]");
      if (next) { b.href = next.id + ".html"; $("span", b).textContent = `${any ? "Continue" : "Start"} with Chapter ${next.n}`; } else { b.href = "../projects.html"; $("span", b).textContent = D.chapters.some((c) => c.soon) ? "You’re all caught up. See the projects" : "You’ve finished them all. Pick a project"; }
    };
    const show = (id) => {
      hot = id; refresh(); const c = CH[id], needs = c.needs.map((n) => CH[n].name); intro.classList.add("is-out"); card.hidden = false; card.dataset.part = c.part;
      card.innerHTML = `<p class="mono">Chapter ${c.n} · ${c.name}</p><h2>${c.title}</h2><p>${c.blurb}</p><p class="mono hub-facts">${c.soon ? "Being written" : `About ${c.mins} min · ${c.sims} simulations`}${needs.length ? ` · Builds on ${needs.join(" and ")}` : ""}${done()[id] ? " · <b>Done</b>" : ""}</p>`;
    };
    const hide = () => { hot = null; card.hidden = true; intro.classList.remove("is-out"); refresh(); };
    const wide = matchMedia("(min-width: 1000px) and (hover: hover)");
    nodes.forEach((n) => { n.addEventListener("pointerenter", (e) => { if (e.pointerType === "mouse" && wide.matches) show(n.dataset.ch); }); n.addEventListener("focus", () => { if (n.matches(":focus-visible")) show(n.dataset.ch); }); n.addEventListener("blur", hide); });
    $(".hub-nodes").addEventListener("pointerleave", () => { if (hot) hide(); }); map.addEventListener("pointerleave", () => { if (hot) hide(); });

    const say = $(".route-say"); $$(".route").forEach((b) => b.addEventListener("click", () => {
      const same = route && route.id === b.dataset.route; route = same ? null : D.routes.find((r) => r.id === b.dataset.route); $$(".route").forEach((x) => x.setAttribute("aria-pressed", String(!!route && x === b)));
      say.innerHTML = route ? "Go in this order: " + route.chapters.map((id) => (CH[id].soon ? `<span title="Being written">${CH[id].n} ${CH[id].name}</span>` : `<a href="${id}.html">${CH[id].n} ${CH[id].name}</a>`)).join(" <i>→</i> ") : ""; refresh();
    }));
    const find = $(".sim-find input"), items = $$(".sim-index li"), none = $(".sim-none"); find.addEventListener("input", () => { const q = find.value.trim().toLowerCase().split(/\s+/); let n = 0; items.forEach((li) => { const ok = q.every((w) => li.dataset.search.includes(w)); li.hidden = !ok; n += ok; }); none.hidden = n > 0; });

    const fit = () => { const r = map.getBoundingClientRect(), d = Math.min(2, devicePixelRatio || 1); W = r.width; R = W * 0.392; cx = W / 2; cy = W * 0.53; cv.width = W * d; cv.height = W * 1.02 * d; g.setTransform(d, 0, 0, d, 0, 0); map.style.setProperty("--r", R + "px"); paint(); };
    new ResizeObserver(fit).observe(map); fit(); new IntersectionObserver(([e]) => { seen = e.isIntersecting; if (seen) go(); }).observe(map); document.addEventListener("primer:progress", refresh); window.addEventListener("pageshow", refresh); refresh();
  });
})();
