"""
Turns the chapter sources in _build/pages/primer/ into finished course pages.

Chapter sources are ordinary HTML plus a few shortcuts:

    $V = IR$   $$ ... $$        inline / display equations (TeX, see texmath.py). Write \\$ for a dollar sign.
    [[c:hh1952,goldman1943]]    citation. Keys live in course/refs.json; numbering is automatic.
    [[t:impedance]]             glossary term with a pop-up. [[t:impedance|impedances]] changes the text.
    [[sim:hh]]                  link to a simulation, printed as "Sim 1.2" (works across chapters).
    [[ch:signals]]              link to a chapter, printed as "Chapter 5". [[ch:signals|text]] changes the text.
    [[paper:hh1952]]            the full reference as a block, for "One paper, closely".
    <h2 id="x">                 section heading, numbered automatically. Add data-deep for an advanced section.
    <figure class="bench" data-sim="hh" data-title="Poke a neuron"> … </figure>
                                a simulation. Put <p class="intro">, <ol class="try"> and <div class="model"> inside.
    [[quiz]] … [[/quiz]]        ? question / - wrong option / * right option / = explanation

Everything after a line  === refs ===  is "key: one-line note" for the reference list.
Everything after         === more ===  is the "go further" list:  key: note.

The build stops with an error if a page cites a key that isn't in refs.json, uses an unknown
glossary term, or links to a simulation that doesn't exist.
"""
import html
import json
import math
import pathlib
import re

from texmath import tex

HERE = pathlib.Path(__file__).resolve().parent
DATA = HERE / "course"
PAGES = HERE / "pages" / "primer"

COURSE = json.loads((DATA / "course.json").read_text())
REFS = json.loads((DATA / "refs.json").read_text()) if (DATA / "refs.json").exists() else {}
DEEP = COURSE.get("deep", [])                       # the advanced track, D1 to D7
CH = {c["id"]: c for c in COURSE["chapters"] + DEEP}
TRACKS = [[c["id"] for c in COURSE["chapters"]], [c["id"] for c in DEEP]]
ORDER = TRACKS[0] + TRACKS[1]
is_deep = lambda cid: cid in TRACKS[1]

WPM = 238          # average silent reading speed for English non-fiction (Brysbaert 2019)
SIM_MIN = 5        # minutes we allow per simulation


def strip_tags(s):
    return re.sub(r"\s+", " ", html.unescape(re.sub(r"<[^>]+>", " ", s))).strip()


# ---------------------------------------------------------------- glossary
def load_glossary():
    """course/glossary.txt:  id | Term | chapter | definition"""
    out = {}
    f = DATA / "glossary.txt"
    if not f.exists():
        return out
    for n, line in enumerate(f.read_text().splitlines(), 1):
        if not line.strip() or line.startswith("#"):
            continue
        parts = [p.strip() for p in line.split("|", 3)]
        if len(parts) != 4:
            raise SystemExit(f"glossary.txt line {n}: expected 4 fields")
        tid, term, chapter, definition = parts
        if chapter not in CH:
            raise SystemExit(f"glossary.txt line {n}: unknown chapter {chapter}")
        if tid in out:
            raise SystemExit(f"glossary.txt line {n}: duplicate id {tid}")
        out[tid] = {"term": term, "ch": chapter, "def": definition}
    return out


GLOSS = load_glossary()


# --------------------------------------------------------------- references
def ref_html(r):
    """One formatted reference. Metadata comes from refs.json, which is filled from Crossref / Europe PMC."""
    a = r["authors"]
    who = ", ".join(a[:3]) + (", et al." if len(a) > 3 else "")
    who = html.escape(who).rstrip(".") + "." if who else ""
    title = r["title"].rstrip(".")
    bits = [who, f"<cite>{title}{'' if title[-1] in '?!' else '.'}</cite>"]
    if r.get("venue"):
        v = f"<i>{r['venue']}</i>"
        if r.get("volume"):
            v += f" {r['volume']}" + (f":{r['pages']}" if r.get("pages") else "")
        bits.append(v + (f" ({r['year']})." if r.get("year") else "."))
    elif r.get("year"):
        bits.append(f"({r['year']}).")
    links = []
    url = f"https://doi.org/{r['doi']}" if r.get("doi") else r.get("url")
    if url:
        label = f"doi:{r['doi']}" if r.get("doi") else re.sub(r"^https?://(www\.)?", "", url).rstrip("/")
        if len(label) > 58:
            label = label[:55] + "…"
        links.append(f'<a href="{html.escape(url)}" target="_blank" rel="noopener">{html.escape(label)}</a>')
    if r.get("pmcid"):
        links.append(f'<a class="free" href="https://pmc.ncbi.nlm.nih.gov/articles/{r["pmcid"]}/" target="_blank" rel="noopener">Free full text</a>')
    elif r.get("free"):
        links.append(f'<a class="free" href="{html.escape(r["free"])}" target="_blank" rel="noopener">Free full text</a>')
    return " ".join(b for b in bits if b) + " " + " · ".join(links)


# ------------------------------------------------------------------ parsing
def split_source(raw):
    """-> meta, body, {key: note} for refs, [(key, note)] for further reading"""
    meta_txt, body = raw.split("\n---\n", 1)
    meta = dict((k.strip(), v.strip()) for k, v in (l.split(":", 1) for l in meta_txt.strip().splitlines() if ":" in l))
    more, notes = [], {}

    def pairs(txt):
        for line in txt.strip().splitlines():
            if line.strip():
                k, v = line.split(":", 1)
                yield k.strip(), v.strip()

    if "\n=== more ===\n" in body:
        body, m = body.split("\n=== more ===\n", 1)
        more = list(pairs(m))
    if "\n=== refs ===\n" in body:
        body, m = body.split("\n=== refs ===\n", 1)
        notes = dict(pairs(m))
    return meta, body, notes, more


BENCH = re.compile(r'<figure class="bench"([^>]*)>(.*?)</figure>', re.S)


def attr(s, name, default=""):
    m = re.search(rf'{name}="([^"]*)"', s)
    return m.group(1) if m else default


def index_sims():
    """Pass 1: number every simulation in every chapter."""
    sims = []
    for cid in ORDER:
        f = PAGES / f"{cid}.html"
        if not f.exists():
            continue
        _, body, _, _ = split_source(f.read_text())
        for k, m in enumerate(BENCH.finditer(body), 1):
            sid = attr(m.group(1), "data-sim")
            if any(s["id"] == sid for s in sims):
                raise SystemExit(f"{f.name}: simulation id '{sid}' is used twice")
            intro = re.search(r'<p class="intro">(.*?)</p>', m.group(2), re.S)
            tasks = re.findall(r'<li data-task="([^"]+)"', m.group(2))
            sims.append({"id": sid, "ch": cid, "code": f"{CH[cid]['n']}.{k}", "title": attr(m.group(1), "data-title"),
                         "tag": attr(m.group(1), "data-tag"), "intro": intro.group(1) if intro else "", "tasks": tasks})
    return sims


SIMS = index_sims()
SIM = {s["id"]: s for s in SIMS}


# ------------------------------------------------------------------- render
class Page:
    def __init__(self, cid, body, notes, more, name):
        self.cid, self.body, self.notes, self.more, self.name = cid, body, notes, more, name
        self.cites, self.terms, self.toc = [], {}, []

    def fail(self, why):
        raise SystemExit(f"{self.name}: {why}")

    # shortcuts -------------------------------------------------------------
    def cite(self, m):
        out = []
        for key in (k.strip() for k in m.group(1).split(",")):
            if key not in REFS:
                self.fail(f"citation '{key}' is not in refs.json")
            if key not in self.cites:
                self.cites.append(key)
            n = self.cites.index(key) + 1
            out.append(f'<a class="cite" href="#ref-{n}" aria-label="Reference {n}">{n}</a>')
        return '<sup class="cites">' + "".join(out) + "</sup>"

    def term(self, m):
        tid, _, text = m.group(1).partition("|")
        if tid not in GLOSS:
            self.fail(f"glossary term '{tid}' is not in glossary.txt")
        self.terms[tid] = GLOSS[tid]
        t = text or GLOSS[tid]["term"][0].lower() + GLOSS[tid]["term"][1:]
        return f'<a class="term" href="glossary.html#{tid}" data-term="{tid}">{t}</a>'

    def simref(self, m):
        sid, _, text = m.group(1).partition("|")
        if sid not in SIM:
            self.fail(f"simulation '{sid}' does not exist")
        s = SIM[sid]
        page = "" if s["ch"] == self.cid else f"{s['ch']}.html"
        return f'<a class="simref" href="{page}#sim-{sid}">{text or "Sim&nbsp;" + s["code"]}</a>'

    def chref(self, m):
        cid, _, text = m.group(1).partition("|")
        if cid not in CH:
            self.fail(f"chapter '{cid}' does not exist")
        text = text or "Chapter&nbsp;" + str(CH[cid]["n"])
        if cid not in STATS:                # not written yet: no dead links. This turns into a link by itself once the page exists
            return f'<span class="ch-soon" title="This chapter is being written">{text}</span>'
        return f'<a href="{cid}.html">{text}</a>'

    def math(self, s):
        keep = []

        def stash(x):
            keep.append(x)
            return f"\x00{len(keep) - 1}\x00"
        s = re.sub(r"<pre\b.*?</pre>|<code\b.*?</code>|<script\b.*?</script>", lambda m: stash(m.group(0)), s, flags=re.S)
        s = s.replace("\\$", "\x01")
        s = re.sub(r"\$\$(.+?)\$\$", lambda m: stash(tex(html.unescape(m.group(1)), True)), s, flags=re.S)
        # a bracket or comma next to an equation stays on its line
        glue = lambda m: tex(html.unescape(m.group(2))) if not (m.group(1) or m.group(3)) else f'<span class="nb">{m.group(1)}{tex(html.unescape(m.group(2)))}{m.group(3)}</span>'
        s = re.sub(r"([(“‘]*)\$([^$\n]+?)\$([,.;:)?!’”]*)", lambda m: stash(glue(m)), s)
        s = s.replace("\x01", "$")
        for _ in range(2):
            s = re.sub(r"\x00(\d+)\x00", lambda m: keep[int(m.group(1))], s)
        return s

    def paper(self, m):
        if m.group(1) not in REFS:
            self.fail(f"paper '{m.group(1)}' is not in refs.json")
        return f'<p class="paper-ref">{ref_html(REFS[m.group(1)])}</p>'

    def inline(self, s):
        s = self.math(s)
        s = re.sub(r"\[\[paper:([^\]]+)\]\]", self.paper, s)
        s = re.sub(r"\[\[c:([^\]]+)\]\]", self.cite, s)
        s = re.sub(r"\[\[t:([^\]]+)\]\]", self.term, s)
        s = re.sub(r"\[\[sim:([^\]]+)\]\]", self.simref, s)
        s = re.sub(r"\[\[ch:([^\]]+)\]\]", self.chref, s)
        # a citation must never start a line: glue it to the word before it
        return re.sub(r"\s*(<sup class=\"cites\">)", "\u2060\\1", s)

    # blocks ------------------------------------------------------------------
    def bench(self, m):
        a, inner = m.group(1), m.group(2)
        sid = attr(a, "data-sim")
        s = SIM[sid]
        intro = re.search(r'<p class="intro">(.*?)</p>', inner, re.S)
        tasks = re.search(r'<ol class="try">(.*?)</ol>', inner, re.S)
        model = re.search(r'<div class="model">(.*?)</div>\s*$', inner.strip(), re.S)
        out = [f'<figure class="bench" id="sim-{sid}" data-sim="{sid}" aria-labelledby="sim-{sid}-t">',
               '<header class="bench-head"><span class="bench-code"><i></i>Sim ' + s["code"] + "</span>",
               f'<h3 id="sim-{sid}-t">{s["title"]}</h3><div class="bench-tools"></div>']
        if intro:
            out.append(f'<p class="bench-intro">{intro.group(1).strip()}</p>')
        out.append("</header>")
        out.append('<div class="bench-rig"><noscript><p class="bench-fail">This simulation needs JavaScript. The text around it covers the same ideas.</p></noscript></div>')
        cards = re.search(r'<ul class="cards">.*?</ul>', inner, re.S)   # text a simulation shows one piece at a time
        if cards:
            out.append(cards.group(0))
        if tasks:
            out.append(f'<div class="bench-try"><h4>Try this</h4><ol class="try">{tasks.group(1).strip()}</ol></div>')
        if model:
            out.append(f'<details class="bench-model"><summary>What’s in the model, and what’s left out</summary><div>{model.group(1).strip()}</div></details>')
        out.append("</figure>")
        return "\n".join(out)

    def quiz(self, m):
        qs, cur = [], None
        for line in m.group(1).strip().splitlines():
            line = line.strip()
            if not line:
                continue
            mark, text = line[0], line[1:].strip()
            if mark == "?":
                cur = {"q": text, "opts": [], "why": ""}
                qs.append(cur)
            elif mark in "-*":
                cur["opts"].append((text, mark == "*"))
            elif mark == "=":
                cur["why"] = text
            else:
                self.fail(f"quiz: can't read line: {line[:60]}")
        out = ['<section class="quiz" id="check" aria-labelledby="check-t"><header><h2 id="check-t">Check yourself</h2>'
               '<p class="quiz-tally mono" aria-live="polite"></p></header>']
        for i, q in enumerate(qs, 1):
            if sum(o[1] for o in q["opts"]) != 1:
                self.fail(f"quiz question {i} needs exactly one right answer")
            if not q["why"]:
                self.fail(f"quiz question {i} has no explanation")
            good = "abcdef"[[o[1] for o in q["opts"]].index(True)]
            out.append(f'<fieldset class="q" data-a="{good}"><legend><span class="q-n">{i}</span>{q["q"]}</legend>')
            for j, (text, _) in enumerate(q["opts"]):
                v = "abcdef"[j]
                out.append(f'<label><input type="radio" name="q{i}" value="{v}"><span class="q-l">{v.upper()}</span><span>{text}</span></label>')
            out.append(f'<p class="verdict" aria-live="polite"></p><div class="why" hidden>{q["why"]}</div></fieldset>')
        out.append("</section>")
        return "\n".join(out)

    def headings(self, s):
        n = CH[self.cid]["n"] if self.cid in CH else None
        k = 0

        def h2(m):
            nonlocal k
            a, text = m.group(1), m.group(2)
            hid = attr(a, "id")
            if not hid:
                self.fail(f"heading without id: {text}")
            k += 1
            deep = "data-deep" in a
            self.toc.append((hid, strip_tags(text), f"{n}.{k}", deep))
            flag = '<span class="deep-flag">Deep end</span>' if deep else ""
            return f'<h2 id="{hid}"><span class="sec-n">{n}.{k}{flag}</span>{text}</h2>'
        return re.sub(r"<h2(?!\x02)([^>]*)>(.*?)</h2>", h2, s, flags=re.S)

    def reflist(self):
        if not self.cites:
            return ""
        missing = [k for k in self.cites if k not in self.notes]
        if missing:
            self.fail(f"no reference note for: {', '.join(missing)}")
        unused = [k for k in self.notes if k not in self.cites]
        if unused:
            self.fail(f"reference notes never cited in the text: {', '.join(unused)}")
        out = ['<section class="refs" id="references" aria-labelledby="refs-t"><h2 id="refs-t">References</h2>',
               '<p class="refs-lead">Every number on this page comes from one of these. The line under each entry says what we used it for.</p><ol>']
        for i, k in enumerate(self.cites, 1):
            note = self.inline_plain(self.notes[k])
            out.append(f'<li id="ref-{i}" data-n="{i}">{ref_html(REFS[k])}<span class="ref-note">{note}</span></li>')
        out.append("</ol>")
        if self.more:
            out.append('<h3 class="more-t">Go further</h3><ul class="more">')
            for k, note in self.more:
                if k not in REFS:
                    self.fail(f"further reading '{k}' is not in refs.json")
                out.append(f"<li>{ref_html(REFS[k])}<span class=\"ref-note\">{self.inline_plain(note)}</span></li>")
            out.append("</ul>")
        out.append("</section>")
        return "\n".join(out)

    def inline_plain(self, s):
        s = self.math(s)
        s = re.sub(r"\[\[sim:([^\]]+)\]\]", self.simref, s)
        return re.sub(r"\[\[ch:([^\]]+)\]\]", self.chref, s)

    def render(self):
        s = self.body
        s = BENCH.sub(self.bench, s)
        if self.cid in CH:      # number the headings before the quiz and summary headings go in: those stay unnumbered
            s = s.replace('<section class="keep"><h2>', '<section class="keep"><h2\x02>')
            s = self.headings(s).replace("<h2\x02>", "<h2>")
        s = re.sub(r"\[\[quiz\]\](.*?)\[\[/quiz\]\]", self.quiz, s, flags=re.S)
        s = self.inline(s)
        left = re.search(r"\[\[[^\]]*\]\]", s)
        if left:
            self.fail(f"unknown shortcut {left.group(0)}")
        return s


def minutes(body, nsims):
    words = len(strip_tags(re.sub(r"<div class=\"model\">.*?</div>", " ", body, flags=re.S)).split())
    return words, max(5, int(round((words / WPM + nsims * SIM_MIN) / 5.0) * 5))


def chapter_stats():
    out = {}
    for cid in ORDER:
        f = PAGES / f"{cid}.html"
        if not f.exists():
            continue
        _, body, notes, _ = split_source(f.read_text())
        sims = [s for s in SIMS if s["ch"] == cid]
        words, mins = minutes(body, len(sims))
        cites = set(k.strip() for m in re.findall(r"\[\[c:([^\]]+)\]\]", body) for k in m.split(","))
        out[cid] = {"words": words, "mins": mins, "sims": len(sims), "refs": len(cites), "keys": cites}
    return out


STATS = chapter_stats()


def terms_json(page):
    if not page.terms:
        return ""
    d = {k: {"t": v["term"], "d": page.inline_plain(re.sub(r"\[\[t:[^|\]]*\|?([^\]]*)\]\]", r"\1", v["def"]))} for k, v in page.terms.items()}
    return '<script type="application/json" id="terms">' + json.dumps(d, ensure_ascii=False).replace("</", "<\\/") + "</script>"


def plate(cid, cls="plate", size=""):
    return f'<div class="{cls}"{size} aria-hidden="true"><canvas data-plate="{cid}"></canvas></div>'


UNITS = ("µV mV kV V pA nA µA mA A nW µW mW kW W pJ nJ µJ mJ J Hz kHz MHz GHz Ω kΩ MΩ GΩ pF nF µF mF nm µm mm cm m km ns µs ms s min h ng µg mg g kg °C K kB MB GB TB "
         "b/s kb/s Mb/s dB Nm N mmHg mM µm² mm² cm²")
TIE = re.compile(r"(?<=\d) (?=(?:" + "|".join(sorted(map(re.escape, UNITS.split()), key=len, reverse=True)) + r")(?![A-Za-zµ]))")


def tie(s):
    """A number and its unit stay on one line, and so do ranges like 4–8. Only text is touched, never tags, scripts, equations or code."""
    skip, out = 0, []
    for part in re.split(r"(<[^>]+>)", s):
        if part.startswith("<"):
            m = re.match(r"<(/?)(script|style|math|pre|code|textarea)\b", part)
            skip += 0 if not m else -1 if m[1] else 1
        elif not skip:
            part = re.sub(r"(?<=\d)–(?=\d)", "–\u2060", TIE.sub("\u00a0", part))
        out.append(part)
    return "".join(out)


def render_chapter(cid):
    """-> dict(title, description, body, scripts)"""
    c = CH[cid]
    meta, body, notes, more = split_source((PAGES / f"{cid}.html").read_text())
    page = Page(cid, body, notes, more, f"primer/{cid}.html")
    main = page.render()
    refs = page.reflist()
    st = STATS[cid]
    deep = is_deep(cid)
    track = TRACKS[deep]
    i = track.index(cid)
    nxt = next((CH[x] for x in track[i + 1:] if x in STATS), None)
    prv = next((CH[x] for x in reversed(track[:i]) if x in STATS), None)
    needs = " · ".join((f'<a href="{x}.html">{CH[x]["name"]}</a>' if x in STATS else CH[x]["name"]) for x in c["needs"]) or "Nothing. Start here."
    sims = f'<a href="#sim-{next(s["id"] for s in SIMS if s["ch"] == cid)}">{st["sims"]} to play with</a>' if st["sims"] else "None"

    toc = []
    for hid, text, num, flag in page.toc:
        toc.append(f'<li{" class=deep" if flag else ""}><a href="#{hid}"><span>{num}</span>{text}</a></li>')
    toc += ['<li class="toc-x"><a href="#check"><span>✓</span>Check yourself</a></li>', '<li><a href="#references"><span>¶</span>References</a></li>']

    hero = f"""<section class="ch-hero" data-ch="{cid}">
  <div class="wrap ch-hero-grid">
    <div class="ch-hero-text">
      <p class="crumbs"><a href="index.html">The Primer</a><span>/</span>{'<a href="index.html#deep-end">The deep end</a><span>/</span>' if deep else ''}Chapter {c['n']}<span>/</span>{c['name']}</p>
      <h1 data-split>{c['title']}</h1>
      <p class="lede reveal">{meta['lede']}</p>
      <dl class="ch-meta reveal">
        <div><dt>Time</dt><dd>About {st['mins']} min</dd></div>
        <div><dt>Simulations</dt><dd>{sims}</dd></div>
        <div><dt>Builds on</dt><dd>{needs}</dd></div>
        <div><dt>Sources</dt><dd><a href="#references">{st['refs']} cited</a></dd></div>
      </dl>
    </div>
    {plate(cid, "plate plate--hero")}
  </div>
</section>"""

    nav = ['<nav class="ch-next wrap" aria-label="Chapters">']
    nav.append(f'<a class="ch-prev" href="{prv["id"]}.html"><span class="mono">← Chapter {prv["n"]}</span><b>{prv["name"]}</b></a>' if prv
               else f'<a class="ch-prev" href="index.html{"#deep-end" if deep else ""}"><span class="mono">← Back to</span><b>{"The deep end" if deep else "The course map"}</b></a>')
    if nxt:
        nav.append(f'<a class="ch-fwd" href="{nxt["id"]}.html" data-part="{nxt["part"]}">{plate(nxt["id"], "plate plate--next")}<span><span class="mono">Next · Chapter {nxt["n"]}</span><b>{nxt["title"]}</b><small>{nxt["blurb"]}</small></span></a>')
    elif deep:
        nav.append(f'<a class="ch-fwd" href="../projects.html" data-part="ground">{plate("loop", "plate plate--next")}<span><span class="mono">{"That’s the bottom" if all(x in STATS for x in track) else "More is being written"}</span><b>Now build <em>something.</em></b><small>You know enough to argue with the project leads. Go and do that.</small></span></a>')
    else:
        more = any(x in STATS for x in TRACKS[1])
        nav.append(f'<a class="ch-fwd" href="index.html#{"deep-end" if more else "map"}" data-part="ground">{plate("loop", "plate plate--next")}<span><span class="mono">That’s all twelve</span>'
                   + ('<b>Or go <em>deeper.</em></b><small>You can pick a project team now and put this to work. If you want more first, the deep end picks up where these chapters stop.</small>' if more else
                      '<b>Back to <em>the map.</em></b><small>See what you’ve finished, or pick a project team and put it to work.</small>') + '</span></a>')
    nav.append("</nav>")

    done = '<div class="done-row"><button type="button" class="done-btn" data-done aria-pressed="false"><i aria-hidden="true"></i><span>Mark chapter complete</span></button><p class="muted">Progress is saved in this browser only. No account, nothing sent anywhere.</p></div>'
    out = f"""{hero}
<div class="wrap ch-layout">
  <aside class="ch-side"><nav class="toc" aria-label="On this page"><p class="toc-t">On this page</p><ol>{''.join(toc)}</ol></nav></aside>
  <article class="ch-body">
{main}
{done}
{refs}
  </article>
</div>
{chr(10).join(nav)}
{terms_json(page)}
"""
    scripts = ["assets/js/primer/core.js", "assets/js/primer/plates.js"]
    if st["sims"]:
        scripts.append(f"assets/js/primer/{cid}.js")
    return {"title": f"{c['name']} · The Neurotech Primer", "description": meta["description"], "body": tie(out), "scripts": scripts,
            "attrs": f' data-chapter="{cid}" data-part="{c["part"]}" data-live="{" ".join(STATS)}"', "header": "light"}


# ------------------------------------------------------------ hub & glossary
def word(n):
    """A number at the start of a sentence."""
    return "Zero One Two Three Four Five Six Seven Eight Nine Ten Eleven Twelve Thirteen Fourteen Fifteen Sixteen Seventeen Eighteen Nineteen Twenty".split()[n] if n < 21 else str(n)


def hub_blocks():
    """Fragments the course home page can drop in with [[hub:name]]."""
    ready = [c for c in COURSE["chapters"] if c["id"] in STATS]
    keys = set().union(*[st["keys"] for st in STATS.values()]) if STATS else set()
    total_min = sum(STATS[c["id"]]["mins"] for c in ready)
    b = {
        "nch": str(len(ready)), "nsims": str(len(SIMS)), "nrefs": str(len(keys)), "ntasks": str(sum(len(s["tasks"]) for s in SIMS)),
        "nterms": str(len(GLOSS)), "ndeep": str(sum(c["id"] in STATS for c in DEEP)), "hours": str(int(round(total_min / 60.0))),
        "nch_word": word(len(ready)), "ndeep_word": word(sum(c["id"] in STATS for c in DEEP)),
    }
    data = {"chapters": [{"id": c["id"], "n": c["n"], "name": c["name"], "title": c["title"], "blurb": c["blurb"], "part": c["part"], "needs": c["needs"],
                          **({"mins": STATS[c["id"]]["mins"], "sims": STATS[c["id"]]["sims"]} if c["id"] in STATS else {"soon": True})} for c in COURSE["chapters"]],
            "parts": COURSE["parts"], "routes": COURSE["routes"]}
    # the map: one electrode per chapter. 0 sits in the middle, 1-9 run clockwise around the loop, 10 and 11 are the ears
    nodes = []
    for c in COURSE["chapters"]:
        n = c["n"]
        a = math.radians(-70 + 40 * (n - 1))
        x, y = {0: (0, 0), 10: (-1.115, .02), 11: (1.115, .02)}.get(n, (.67 * math.cos(a), .67 * math.sin(a)))
        pos = f'style="--x:{x:.4f};--y:{y:.4f}" data-ch="{c["id"]}" data-part="{c["part"]}"'
        inner = f'<i>{n}</i><span>{c.get("short", c["name"])}</span>'
        nodes.append(f'<li><a class="node" href="{c["id"]}.html" {pos}>{inner}</a></li>' if c["id"] in STATS
                     else f'<li><span class="node is-soon" tabindex="0" {pos}>{inner}<span class="visually-hidden"> (being written)</span></span></li>')
    b["nodes"] = "\n".join(nodes)
    left = len(COURSE["chapters"]) - len(ready)
    b["status"] = "" if not left else f'<p class="hub-status mono"><i></i>{len(ready)} of {len(COURSE["chapters"])} chapters are up. The rest are being written.</p>'
    b["data"] = '<script type="application/json" id="course">' + json.dumps(data, ensure_ascii=False).replace("</", "<\\/") + "</script>"

    rows, part = [], None
    for c in COURSE["chapters"]:
        if c["part"] != part:
            if part:
                rows.append("</div></div>")
            part = c["part"]
            p = COURSE["parts"][part]
            rows.append(f'<div class="part" data-part="{part}"><div class="part-head"><h3>{p["name"]}</h3><p>{p["blurb"]}</p></div><div class="part-list">')
        if c["id"] not in STATS:
            rows.append(f"""<div class="ch-row is-soon">
  <span class="ch-n">{c['n']}</span>
  {plate(c['id'], "plate plate--row")}
  <span class="ch-main"><b>{c['title']}</b><span class="ch-name mono">{c['name']}</span><span class="ch-blurb">{c['blurb']}</span></span>
  <span class="ch-facts"><span class="mono">Being written</span></span>
</div>""")
            continue
        st = STATS[c["id"]]
        sims = "".join(f"<li>{s['title']}</li>" for s in SIMS if s["ch"] == c["id"])
        rows.append(f"""<a class="ch-row" href="{c['id']}.html" data-ch="{c['id']}">
  <span class="ch-n">{c['n']}</span>
  {plate(c['id'], "plate plate--row")}
  <span class="ch-main"><b>{c['title']}</b><span class="ch-name mono">{c['name']}</span><span class="ch-blurb">{c['blurb']}</span></span>
  <span class="ch-facts"><span class="mono">{st['mins']} min</span><ul>{sims}</ul></span>
</a>""")
    if part:
        rows.append("</div></div>")
    b["chapters"] = "\n".join(rows)
    b["deep"] = deep_section()

    b["sims"] = "\n".join(
        f'<li data-part="{CH[s["ch"]]["part"]}" data-search="{html.escape((s["title"] + " " + s["tag"] + " " + CH[s["ch"]]["name"]).lower())}">'
        f'<a href="{s["ch"]}.html#sim-{s["id"]}"><span class="mono">{s["code"]}</span><b>{s["title"]}</b><small>{s["tag"]}</small></a></li>' for s in SIMS)

    routes = []
    for r in COURSE["routes"]:
        chs = [CH[x] for x in r["chapters"]]
        mins = sum(STATS[c["id"]]["mins"] if c["id"] in STATS else 45 for c in chs)      # unwritten chapters: a guess
        t = f"{mins / 60:.1f}".rstrip("0").rstrip(".")
        routes.append(f'<button type="button" class="route" data-route="{r["id"]}" aria-pressed="false"><b>{r["name"]}</b><span>{r["who"]}</span>'
                      f'<small class="mono">{len(chs)} chapters · about {t} h</small></button>')
    b["routes"] = "\n".join(routes)
    return b


def deep_section():
    """The deep end: a probe going down, one contact per chapter. Nothing until the first chapter is ready."""
    if not any(c["id"] in STATS for c in DEEP):
        return ""
    bands = []
    for k, c in enumerate(DEEP):
        ink = " on-ink" if k > 2 else ""
        body = (f'<span class="contact" aria-hidden="true"></span>{plate(c["id"], "plate plate--row")}'
                f'<span class="ch-main"><b>{c["title"]}</b><span class="ch-name mono">{c["n"]} · {c["name"]}</span><span class="ch-blurb">{c["blurb"]}</span></span>')
        if c["id"] in STATS:
            sims = "".join(f"<li>{s['title']}</li>" for s in SIMS if s["ch"] == c["id"])
            after = "After " + " and ".join(CH[x]["name"] for x in c["needs"])
            bands.append(f'<li class="layer{ink}" data-part="{c["part"]}"><a class="wrap layer-in" href="{c["id"]}.html" data-ch="{c["id"]}">{body}'
                         f'<span class="ch-facts"><span class="mono">{STATS[c["id"]]["mins"]} min</span><span class="layer-after">{after}</span><ul>{sims}</ul></span></a></li>')
        else:
            bands.append(f'<li class="layer{ink} is-soon" data-part="{c["part"]}"><div class="wrap layer-in">{body}<span class="ch-facts"><span class="mono">Being written</span></span></div></li>')
    return ('<section class="hub-deep" id="deep-end" aria-labelledby="deep-t">\n<div class="wrap section-head deep-head"><h2 id="deep-t">The deep <em>end.</em></h2>'
            '<p class="lede">For people who’ve finished the twelve, or who already speak the language. More equations and fewer safety rails. Each one comes with a lab in Python, a paper to read closely, and a project big enough for a semester.</p></div>\n'
            '<ol class="shank">\n' + "\n".join(bands) + "\n</ol>\n</section>")


def cap_map(label="Course map"):
    """The course map as a plain SVG with links, for pages outside the Primer (no script needed)."""
    cx, cy, r = 300, 292, 214
    at = lambda x, y: (cx + x * r, cy + y * r)
    x0, y0 = at(.67 * math.cos(math.radians(-70)), .67 * math.sin(math.radians(-70)))
    q = .67 * r
    x1, y1 = 2 * cx - x0, 2 * cy - y0                       # a full circle needs two half arcs
    loop = f"M{x0:.1f} {y0:.1f}A{q:.1f} {q:.1f} 0 0 1 {x1:.1f} {y1:.1f}A{q:.1f} {q:.1f} 0 0 1 {x0:.1f} {y0:.1f}"
    o = [f'<svg class="cap-map" viewBox="0 0 600 526" role="group" aria-label="{label}">',
         '<defs><radialGradient id="cap-fill" cx=".5" cy=".62" r=".62"><stop offset="0" stop-color="#0a338c"/><stop offset="1" stop-color="#03153f"/></radialGradient></defs>',
         f'<g fill="none" stroke="rgba(240,238,233,.5)" stroke-width="2.5"><ellipse cx="{cx - 1.1 * r:.0f}" cy="{cy + 4}" rx="30" ry="50"/><ellipse cx="{cx + 1.1 * r:.0f}" cy="{cy + 4}" rx="30" ry="50"/>'
         f'<path d="M{cx - 32} {cy - r + 6}L{cx} {cy - r - 38}L{cx + 32} {cy - r + 6}" stroke-linejoin="round"/></g>',
         f'<circle cx="{cx}" cy="{cy}" r="{r}" fill="url(#cap-fill)" stroke="rgba(240,238,233,.72)" stroke-width="3"/>',
         f'<g fill="none" stroke="rgba(240,238,233,.09)"><circle cx="{cx}" cy="{cy}" r="{.24 * r:.0f}"/><circle cx="{cx}" cy="{cy}" r="{.46 * r:.0f}"/><circle cx="{cx}" cy="{cy}" r="{.92 * r:.0f}"/></g>',
         f'<path d="{loop}" fill="none" stroke="rgba(240,238,233,.3)" stroke-width="1.5"/><circle class="spark" r="5" fill="#f3d36b"><animateMotion dur="14s" repeatCount="indefinite" path="{loop}"/></circle>']
    for c in COURSE["chapters"]:
        n = c["n"]
        a = math.radians(-70 + 40 * (n - 1))
        x, y = at(*{0: (0, 0), 10: (-1.1, .02), 11: (1.1, .02)}.get(n, (.67 * math.cos(a), .67 * math.sin(a))))
        name = c.get("short", c["name"])
        o.append(f'<a href="primer/{c["id"]}.html" aria-label="Chapter {n}: {c["name"]}" style="--c:{COURSE["parts"][c["part"]]["color"]}"><title>{c["name"]}</title>'
                 f'<circle class="hit" cx="{x:.1f}" cy="{y:.1f}" r="36"/><circle class="dot" cx="{x:.1f}" cy="{y:.1f}" r="21"/><text class="n" x="{x:.1f}" y="{y + 7:.1f}">{n}</text>'
                 f'<text class="l" x="{x:.1f}" y="{y + (70 if n > 9 else 40):.1f}">{name}</text></a>')
    return "\n".join(o) + "</svg>"


def site_blocks():
    """{{primer:name}} in the club's other pages: the map and numbers that stay right by themselves."""
    b = {k: v for k, v in hub_blocks().items() if k in ("nch", "ndeep", "nsims", "nrefs", "nterms", "hours", "nch_word", "ndeep_word")}
    return {**b, "map": cap_map()}


def render_special(name):
    """index.html (course home) and glossary.html"""
    meta, body, notes, more = split_source((PAGES / name).read_text())
    if name == "index.html":
        for k, v in hub_blocks().items():
            body = body.replace(f"[[hub:{k}]]", v)
    if name == "glossary.html":
        items = []
        for tid, g in sorted(GLOSS.items(), key=lambda kv: re.sub(r"[^a-z0-9]", "", kv[1]["term"].lower())):
            c = CH[g["ch"]]
            initial = re.sub(r"[^A-Za-z0-9]", "", g["term"])[0].upper()
            items.append(f'<div class="g-item" id="{tid}" data-l="{initial}" data-part="{c["part"]}" data-search="{html.escape((g["term"] + " " + strip_tags(g["def"])).lower(), quote=True)}">'
                         f'<dt>{g["term"]}</dt><dd>{g["def"]} ' + (f'<a class="g-ch mono" href="{g["ch"]}.html">Ch {c["n"]} · {c["name"]}</a>' if g["ch"] in STATS else f'<span class="g-ch mono is-soon">Ch {c["n"]} · {c["name"]}, being written</span>') + '</dd></div>')
        first = {}                                   # letter -> first term, so the links work without JavaScript too
        for x in items:
            first.setdefault(re.search(r'data-l="(.)"', x).group(1), re.search(r'id="([^"]+)"', x).group(1))
        body = body.replace("[[glossary:items]]", "\n".join(items)).replace("[[glossary:n]]", str(len(items)))
        body = body.replace("[[glossary:letters]]", "".join(f'<a href="#{first[l]}" data-letter="{l}">{l}</a>' for l in sorted(first)))
    page = Page(name, body, notes, more, f"primer/{name}")
    out = page.render() + ("\n" + page.reflist() if page.cites else "") + terms_json(page)
    return {"title": meta["title"], "description": meta["description"], "body": out, "header": meta.get("header", "light"),
            "scripts": ["assets/js/primer/core.js", "assets/js/primer/plates.js"] + [s.strip() for s in meta.get("scripts", "").split(",") if s.strip()],
            "attrs": f' data-primer="{name.split(".")[0]}"'}


def pages():
    """Yield (filename, page dict) for everything under /primer/."""
    for cid in ORDER:
        if (PAGES / f"{cid}.html").exists():
            yield f"{cid}.html", render_chapter(cid)
    for name in ("index.html", "glossary.html"):
        if (PAGES / name).exists():
            yield name, render_special(name)
