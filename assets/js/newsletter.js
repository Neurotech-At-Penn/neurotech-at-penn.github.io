/* =========================================================================
   Neurotech Weekly: the list on the home page and the archive (newsletter.html)
   -------------------------------------------------------------------------
   The issues themselves are in newsletters.js. If content.js has an address
   under newsletterFeed, newer issues are fetched from there while the page
   is open, so nobody has to copy them by hand.
   ========================================================================= */
(function () {
  "use strict";
  const S = window.NTPSite; if (!S) return;
  const { $, $$, link, rng, parseLocal, fmtDate, MONTHS, DAYS, reduceMotion } = S;

  const valid = (i) => i && typeof i.body === "string" && i.body.trim() && /^[\w-]{4,60}$/.test(i.id) && /^\d{4}-\d\d-\d\d$/.test(i.date);
  const sorted = (list) => list.filter(valid).sort((a, b) => (a.date < b.date ? 1 : a.date > b.date ? -1 : 0));
  let issues = sorted(window.NTP_NEWSLETTERS || []);

  const make = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; };
  const titleOf = (i) => i.title || i.issue || "Neurotech Weekly";
  const numberOf = (i) => (String(i.issue || "").match(/issue (\d+)/i) || [])[1] || "";
  const termOf = (i) => { const d = parseLocal(i.date), m = d.getMonth(); return (m < 5 ? "Spring " : m < 7 ? "Summer " : "Fall ") + d.getFullYear(); };
  const shortDate = (i) => { const d = parseLocal(i.date); return `${MONTHS[d.getMonth()]} ${d.getDate()}`; };

  /* ------------------------------------------- simple Markdown -> elements */
  // web addresses, and files of this website; anything else is shown as plain text
  const safe = (u) => (/^https?:\/\//i.test(u) ? u : /^\w[\w./-]*(#[\w-]+)?$/.test(u) && !u.includes("..") ? link(u) : "");

  function inline(parent, text, inLink) {
    const re = /\*\*([\s\S]+?)\*\*|\[([^\]]+)\]\(([^()\s]+)\)|\bhttps?:\/\/[^\s<>)]+[^\s<>).,;:!?]/g;
    let at = 0, m;
    while ((m = re.exec(text))) {
      parent.append(text.slice(at, m.index)); at = re.lastIndex;
      if (m[1] !== undefined) { inline(parent.appendChild(make("strong")), m[1], inLink); continue; }
      const url = safe(m[3] || m[0]), words = m[2] || m[0].replace(/^https?:\/\/(www\.)?/, "");
      if (!url || inLink) { inline(parent, words, true); continue; }
      const a = parent.appendChild(make("a")); a.href = url;
      if (/^https?:/i.test(url)) { a.target = "_blank"; a.rel = "noopener"; }
      inline(a, words, true);
    }
    parent.append(text.slice(at));
  }

  function render(body) {
    const out = document.createDocumentFragment(); let lists = [], para = null;
    for (const raw of body.split(/\r?\n/)) {
      const line = raw.trimEnd(); let m;
      if (!line.trim()) { lists = []; para = null; continue; }
      if ((m = line.match(/^(\s*)[-*•]\s+(.*)/))) {
        para = null;
        const level = Math.min(Math.floor(m[1].length / 2), lists.length);
        lists.length = Math.min(lists.length, level + 1);
        if (!lists[level]) {
          const ul = make("ul"), over = level && lists[level - 1].lastElementChild;
          if (over) over.classList.add("nl-entry");
          (over || out).append(ul); lists[level] = ul;
        }
        inline(lists[level].appendChild(make("li")).appendChild(make("span")), m[2]);
        continue;
      }
      lists = [];
      if ((m = line.match(/^#{1,4}\s+(.*)/))) { para = null; inline(out.appendChild(make("h3")), m[1]); continue; }
      if ((m = line.match(/^!\[([^\]]*)\]\(([^()\s]+)\)$/))) {
        para = null; const src = safe(m[2]); if (!src) continue;
        const fig = make("figure", "nl-pic"), a = make("a"), img = make("img");
        a.href = src; a.target = "_blank"; a.rel = "noopener";
        img.alt = m[1] || "Picture from the newsletter"; img.loading = "lazy"; img.addEventListener("error", () => fig.remove()); img.src = src;
        a.append(img); fig.append(a); out.append(fig); continue;
      }
      if ((m = line.match(/^>\s*(.*)/))) { para = null; inline(out.appendChild(make("p", "note")), m[1]); continue; }
      const text = line.trim().replace(/^\\([-#>])/, "$1");
      if (para) para.append(" "); else { para = make("p", /^\[[^\]]+\]\([^()\s]+\)$/.test(text) ? "nl-more" : ""); out.append(para); }
      inline(para, text);
    }
    return out;
  }
  const plain = (body) => body.replace(/!\[[^\]]*\]\([^)]*\)/g, " ").replace(/\[([^\]]+)\]\([^)]*\)/g, "$1").replace(/\*\*|^#+ |^\s*[-*•>] /gm, "").replace(/\s+/g, " ").trim();

  /* ------------------------------------------------- the list on the home page */
  function rows() {
    $$("[data-render=newsletters]").forEach((el) => {
      const list = issues.slice(0, Number(el.dataset.limit) || issues.length);
      el.replaceChildren(...list.map((i) => {
        const a = make("a", "nl-row"); a.href = link("newsletter.html#" + i.id);
        a.append(make("span", "nl-row-date", shortDate(i)), make("span", "nl-row-title", titleOf(i)), make("span", "nl-row-issue", i.issue || "Extra"));
        return a;
      }));
    });
  }

  /* --------------------------------------------------------------- archive */
  const page = $("#archive"), sheet = page && $(".nl-sheet", page), side = page && $(".nl-list", page);
  const strip = $(".nl-strip"), search = $("#nl-search"), count = $(".nl-count");
  const now = () => issues.find((i) => "#" + i.id === location.hash);
  const phone = matchMedia("(max-width: 859px)"), pageTitle = document.title;
  let shown = null;

  function list() {
    const q = search.value.trim().toLowerCase(); let hits = 0, term = "", ul = null;
    side.replaceChildren();
    issues.forEach((i) => {
      const text = plain(i.body), at = q ? text.toLowerCase().indexOf(q) : -1;
      if (q && at < 0 && !titleOf(i).toLowerCase().includes(q)) return;
      hits++;
      if (termOf(i) !== term) { term = termOf(i); side.append(make("h2", "nl-term", term)); ul = side.appendChild(make("ul")); }
      const a = ul.appendChild(make("li")).appendChild(make("a")); a.href = "#" + i.id;
      if (shown && i.id === shown.id) a.setAttribute("aria-current", "true");
      const no = numberOf(i);
      a.append(make("span", no ? "nl-no" : "nl-no nl-no--extra", no || "extra"), make("span", "nl-title", titleOf(i)), make("span", "nl-date", shortDate(i)));
      if (at >= 0) {
        const s = a.appendChild(make("span", "nl-found")), from = Math.max(0, at - 34);
        s.append((from ? "…" : "") + text.slice(from, at), make("mark", "", text.slice(at, at + q.length)), text.slice(at + q.length, at + q.length + 46) + "…");
      }
    });
    count.textContent = q ? (hits ? `${hits} of ${issues.length} issues` : "No issue mentions that. Yet.") : `${issues.length} issues`;
  }

  function open(i, byHand) {
    if (!i) return;
    shown = i;
    const d = parseLocal(i.date), at = issues.indexOf(i);
    const head = make("header", "nl-head"), mast = make("p", "nl-mast"), crest = make("img");
    crest.src = link("assets/img/crest.webp"); crest.alt = ""; crest.width = 44; crest.height = 54;
    mast.append(crest, make("span", "", "Neurotech Weekly"));
    const meta = make("p", "nl-meta"), when = make("time", "", `${DAYS[d.getDay()]}, ${fmtDate(d)}`); when.dateTime = i.date;
    meta.append(make("span", "", i.issue || "Extra"), when);
    const h = make("h2", "", titleOf(i)); h.tabIndex = -1; h.id = "nl-title";
    head.append(mast, meta, h);
    const body = make("div", "nl-body"); body.append(render(i.body));
    const foot = make("nav", "nl-foot"); foot.setAttribute("aria-label", "More issues");
    [["Older", issues[at + 1]], ["Newer", issues[at - 1]]].forEach(([word, other]) => {
      if (!other) { foot.append(make("span")); return; }
      const a = make("a", word === "Newer" ? "nl-next" : ""); a.href = "#" + other.id; a.append(make("b", "", word), make("span", "", titleOf(other))); foot.append(a);
    });
    const back = make("a", "nl-back", "← All issues"); back.href = "#archive";
    sheet.replaceChildren(back, head, body, foot);
    list(); mark();
    if (byHand) h.focus({ preventScroll: true });
  }

  function go(byHand) {
    const i = now(); page.classList.toggle("is-reading", !!i);
    document.title = i ? `${titleOf(i)} · Neurotech Weekly` : pageTitle;
    if (i) open(i, byHand); else if (!shown) open(issues[0], false);
    const box = page.getBoundingClientRect();
    // back to the top of the issue, unless it is already in view
    if (i && (box.top < 0 || box.top > innerHeight * 0.5 || phone.matches)) scrollTo({ top: scrollY + box.top - 88, behavior: "instant" });
  }

  /* ---------------------- one spike per issue, over the last twelve months */
  let marks = [];
  function drawStrip() {
    if (!strip || !issues.length) return;
    // room above the spikes for the label, below them for the months
    const W = Math.round(strip.clientWidth), roof = W < 720 ? 14 : 58, H = roof + (W < 720 ? 100 : 134), base = H - 40, day = 864e5; if (!W) return;
    const last = parseLocal(issues[0].date).getTime() + 16 * day, first = Math.max(parseLocal(issues[issues.length - 1].date).getTime() - 14 * day, last - 361 * day);
    const x = (t) => ((t - first) / (last - first)) * W;
    const seen = issues.filter((i) => parseLocal(i.date).getTime() > first).map((i) => ({ i, x: x(parseLocal(i.date).getTime()), h: Math.min(1, 0.35 + i.body.length / 5200) * (base - roof) }));
    const w = Math.max(2.1, W / 420), R = rng("weekly");
    const y = (px, some) => some.reduce((v, s) => v - s.h * Math.exp(-(((px - s.x) / w) ** 2)) + s.h * 0.24 * Math.exp(-(((px - s.x - w * 3) / (w * 1.7)) ** 2)), base);
    const NS = "http://www.w3.org/2000/svg", svg = document.createElementNS(NS, "svg");
    const add = (tag, at, to = svg) => { const e = document.createElementNS(NS, tag); for (const k in at) e.setAttribute(k, at[k]); to.append(e); return e; };
    svg.setAttribute("viewBox", `0 0 ${W} ${H}`); svg.setAttribute("width", W); svg.setAttribute("height", H);
    for (let t = new Date(first), k = 0; k < 14; k++) {
      const m = new Date(t.getFullYear(), t.getMonth() + k, 1); if (m.getTime() < first || m.getTime() > last - 6 * day) continue;
      const px = x(m.getTime()); add("line", { x1: px, x2: px, y1: base + 12, y2: base + 18, class: "nl-tick" });
      if (W > 620 || k % 2) add("text", { x: px, y: H - 8, class: "nl-month" }).textContent = MONTHS[m.getMonth()];
    }
    let d = ""; for (let px = 0; px <= W; px += 1) d += `${px ? "L" : "M"}${px} ${(y(px, seen.filter((s) => Math.abs(s.x - px) < w * 9)) + (R() - 0.5) * 1.7).toFixed(1)}`;
    add("path", { d, class: "nl-line" });
    marks = seen.map((s) => {
      const a = add("a", { href: "#" + s.i.id, tabindex: "-1", class: "nl-spike" });
      add("rect", { x: s.x - 12, y: 0, width: 24, height: base + 20, fill: "transparent" }, a);
      let p = ""; for (let px = -w * 2.4; px <= w * 6; px += 0.5) p += `${p ? "L" : "M"}${(s.x + px).toFixed(1)} ${y(s.x + px, [s]).toFixed(1)}`;
      add("path", { d: p }, a); add("circle", { cx: s.x, cy: base - s.h - 7, r: 3.5 }, a);
      a.addEventListener("pointerenter", () => tip(s)); a.addEventListener("pointerleave", () => tip(null));
      return { id: s.i.id, a };
    });
    strip.replaceChildren(svg, make("div", "nl-tip")); mark();
  }
  function tip(s) {
    const t = $(".nl-tip", strip); if (!t) return;
    t.classList.toggle("on", !!s); if (!s) return;
    t.replaceChildren(make("b", "", `${s.i.issue || "Extra"} · ${shortDate(s.i)}`), make("span", "", titleOf(s.i)));
    t.style.left = Math.max(0, Math.min(strip.clientWidth - t.offsetWidth, s.x - t.offsetWidth / 2)) + "px";
  }
  function mark() { marks.forEach((m) => m.a.classList.toggle("on", !!shown && m.id === shown.id)); }

  /* ------------------------------------------------------- new issues, live */
  function live() {
    const feed = ((window.NTP || {}).links || {}).newsletterFeed; if (!feed) return;
    const take = (more) => {
      // two issues can have the same number by mistake, so the date decides; save_newsletters.py picks them in the same way
      const ids = new Set(issues.map((i) => i.id)), fresh = [];
      (more || []).filter(valid).forEach((i) => {
        if (issues.some((o) => o.date === i.date && (o.id === i.id || o.title === i.title))) return;
        const id = ids.has(i.id) ? i.date : i.id;
        if (!ids.has(id)) { ids.add(id); fresh.push({ ...i, id }); }
      });
      if (!fresh.length) return;
      issues = sorted(issues.concat(fresh)); rows();
      if (page) { if (!now()) shown = null; drawStrip(); go(false); }
    };
    try { const old = JSON.parse(sessionStorage.getItem("nl-feed")); if (old && Date.now() - old.t < 6e5) return take(old.issues); } catch (e) { /* private window */ }
    fetch(feed).then((r) => r.json()).then((j) => {
      take(j.issues);
      try { sessionStorage.setItem("nl-feed", JSON.stringify({ t: Date.now(), issues: j.issues })); } catch (e) { /* full or private */ }
    }).catch(() => { /* the stored issues are still there */ });
  }

  /* ------------------------------------------------------------------ boot */
  rows();
  if (page) {
    page.classList.add("ready");
    drawStrip(); go(false);
    search.addEventListener("input", list);
    addEventListener("hashchange", () => { if (location.hash === "#archive") { page.classList.remove("is-reading"); document.title = pageTitle; page.scrollIntoView({ behavior: reduceMotion ? "auto" : "smooth" }); } else go(true); });
    let timer, width = strip ? strip.clientWidth : 0;
    addEventListener("resize", () => { clearTimeout(timer); timer = setTimeout(() => { if (strip && strip.clientWidth !== width) { width = strip.clientWidth; drawStrip(); } }, 120); });
  }
  live();
})();
