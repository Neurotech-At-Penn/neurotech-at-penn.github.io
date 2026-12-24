#!/usr/bin/env python3
"""Uses the course the way a reader does: real clicks, taps and keys, then checks what happened. Needs the browser service.
  python _build/tools/interact.py            quiz, progress, pop-ups, contents, simulation controls by keyboard ("interact.py timing": only that chapter's controls)
  python _build/tools/interact.py widths 600 820 1024   every page at these widths: nothing may stick out
  python _build/tools/interact.py nojs       every page without JavaScript: text must be readable"""
import pathlib, re, sys
sys.path.insert(0, str(pathlib.Path(__file__).resolve().parent)); from b import send
SITE = pathlib.Path(__file__).resolve().parents[2]; bad = 0
PAGES = [p.relative_to(SITE).as_posix() for p in [*sorted(SITE.glob("*.html")), *sorted((SITE / "primer").glob("*.html"))]]
def check(name, ok, note=""):
    global bad; bad += not ok; print("ok  " if ok else "LOOK", name, note, flush=True)
def run(url, steps, **k): return send({"url": url, "w": 1280, "h": 900, "raw": True, "steps": [["js", "()=>{document.documentElement.style.scrollBehavior='auto'}"]] + steps, **k}, 200)
def js(code): return ["js", "()=>{const $=q=>document.querySelector(q),$$=q=>[...document.querySelectorAll(q)];" + code + "}"]
STORE = "JSON.parse(localStorage.getItem(Object.keys(localStorage).find(k=>/primer/i.test(k)))||'{}')"

def reader():
    if "-popups" in sys.argv: return popups()
    if only := [f"primer/{a}.html" for a in sys.argv[1:] if (SITE / f"primer/{a}.html").exists()]: return benches(only)
    # quiz: a wrong answer, then every right one, by mouse; is it still there after a reload, and does the map know?
    pick = lambda right: js("$$('.quiz .q').forEach((q,i)=>{if(!%s&&i)return; const l=[...q.querySelectorAll('input')].find(x=>(x.value===q.dataset.a)===%s); l.id='pick'+i+(%s?'r':'w');});return $$('.quiz .q').length" % (("true", "true", "true") if right else ("false", "false", "false")))
    n = len(re.findall(r'class="q"', (SITE / "primer/loop.html").read_text())) or 4
    r = run("primer/loop.html", [js("return {pressed:$('[data-done]').getAttribute('aria-pressed'),tally:$('.quiz-tally').textContent}"), pick(False), ["click", "label:has(#pick0w)"],
        js("const q=$('.quiz .q');return {verdict:q.querySelector('.verdict').textContent,why:q.querySelector('.why').hidden,tally:$('.quiz-tally').textContent}"), pick(True)]
        + [["click", f"label:has(#pick{i}r)"] for i in range(n)] + [js("return {tally:$('.quiz-tally').textContent,why:$$('.quiz .why').every(w=>!w.hidden),pressed:$('[data-done]').getAttribute('aria-pressed')}"), ["reload"], ["wait", 500],
        js("return {tally:$('.quiz-tally').textContent,checked:$$('.quiz input:checked').length,pressed:$('[data-done]').getAttribute('aria-pressed'),store:" + STORE + "}"),
        ["goto", "primer/index.html"], ["wait", 900], js("return {done:$$('.is-done').length,ids:[...new Set($$('.is-done').map(e=>e.dataset.ch||e.textContent.trim().slice(0,30)))]}"),
        ["goto", "primer/loop.html"], ["wait", 500], ["click", "[data-done]"], js("return {pressed:$('[data-done]').getAttribute('aria-pressed'),done:(" + STORE + ".done||{}).loop}")])
    v = [x for x in r["r"] if isinstance(x, dict)]; print("   ", *v, sep="\n    ") if "-v" in sys.argv else None
    if len(v) < 6: return check("quiz and progress", False, str(r["err"])[:600])
    check("quiz starts empty", v[0]["pressed"] == "false" and v[0]["tally"].startswith("0 of"), v[0]["tally"])
    check("a wrong answer says so and hides the explanation", "Not quite" in v[1]["verdict"] and v[1]["why"] and v[1]["tally"].startswith("0 of"), v[1]["verdict"])
    check("all right answers complete the chapter", v[2]["tally"].startswith(f"{n} of {n}") and v[2]["why"] and v[2]["pressed"] == "true", v[2]["tally"])
    check("still there after a reload", v[3]["checked"] == n and v[3]["pressed"] == "true", v[3]["tally"])
    check("the course map marks the chapter", v[4]["done"] >= 1, str(v[4]))
    check("the button takes it back", v[5]["pressed"] == "false" and not v[5]["done"]); check("no errors", not r["err"], str(r["err"])[:300] if r["err"] else "")

    # quiz by keyboard alone
    r = run("primer/loop.html", [["focus", ".quiz .q input"], ["press", "Space"], js("return $('.quiz .q .verdict').textContent"), ["press", "ArrowDown"], js("return $('.quiz .q .verdict').textContent"), ["press", "ArrowDown"], js("return $('.quiz .q .verdict').textContent"),
        js("const e=document.activeElement,s=getComputedStyle(e.closest('label')||e);return {tag:e.tagName,outline:s.outlineStyle+' '+s.outlineWidth+' '+getComputedStyle(e).outlineStyle}")])
    check("quiz works with the arrow keys", any("Right" in str(x) for x in r["r"]) and any("Not quite" in str(x) for x in r["r"]), str([x for x in r["r"] if x])[:200])

    popups()

    # table of contents on a phone
    r = run("primer/signals.html", [["click", ".toc-btn"], js("return {open:$('.toc').classList.contains('open'),exp:$('.toc-btn').getAttribute('aria-expanded'),links:$$('.toc a').filter(a=>a.offsetParent).length}"), ["press", "Escape"], js("return {open:$('.toc').classList.contains('open')}"),
        ["click", ".toc-btn"], ["click", ".toc li:nth-child(4) a"], ["wait", 700], js("const h=$('.toc li:nth-child(4) a').getAttribute('href'),t=document.querySelector(h).getBoundingClientRect().top;return {open:$('.toc').classList.contains('open'),top:Math.round(t),hash:h}")], w=390, h=800)
    v = [x for x in r["r"] if isinstance(x, dict)]
    check("contents open on a phone", v[0]["open"] and v[0]["exp"] == "true" and v[0]["links"] > 4, str(v[0])); check("Escape closes them", not v[1]["open"]); check("a link jumps there and the heading isn't covered", not v[2]["open"] and 40 < v[2]["top"] < 330, str(v[2]))

    # simulation controls by keyboard: every visible slider, switch and option row of every bench, then its reset button
    benches(PAGES)

def benches(pages):
    for page in [p for p in pages if p.startswith("primer/") and 'data-sim="' in (SITE / p).read_text()]:
        for i in re.findall(r'data-sim="([^"]+)"', (SITE / page).read_text()):
            f = f"#sim-{i}"; go = [js(f"$('{f}').scrollIntoView({{block:'start',behavior:'instant'}})"), ["wait", 500]]; st = js(f"return {{v:JSON.stringify($('{f}')._b.v)}}")
            mark = js(f"const f=$('{f}'),see=q=>[...f.querySelectorAll(q)].filter(e=>e.offsetParent&&!e.disabled);const n={{sl:0,sw:0,seg:0}};see('input[type=range]').forEach(e=>{{e.dataset.t='sl'+n.sl++;e.dataset.up=Number(e.value)<(Number(e.min)+Number(e.max))/2?1:''}});see('button.switch').forEach(e=>e.dataset.t='sw'+n.sw++);"
                      "see('.seg-ctl button[aria-checked=true]').forEach(e=>e.closest('.seg-ctl').dataset.t='seg'+n.seg++);return {...n,names:see('input[type=range]').map(e=>e.closest('.ctl').querySelector('label').textContent),up:see('input[type=range]').map(e=>!!e.dataset.up),labels:[...f.querySelectorAll('canvas')].every(c=>c.getAttribute('aria-label'))}")
            r = run(page, go + [mark]); h = next((x for x in r["r"] if isinstance(x, dict)), None)
            if not h: check(f"{page} {i}", False, str(r["err"])[:300]); continue
            steps, names = go + [mark, st], []
            for k, name in enumerate(h["names"]): steps += [["focus", f"{f} [data-t=sl{k}]"], ["press", "ArrowRight" if h["up"][k] else "ArrowLeft"], st]; names.append(name)
            for k in range(h["sw"]): steps += [["focus", f"{f} [data-t=sw{k}]"], ["press", "Space"], st, ["press", "Space"], st]; names += [f"switch {k + 1}", f"switch {k + 1} back"]
            for k in range(h["seg"]): steps += [["focus", f"{f} [data-t=seg{k}] [aria-checked=true]"], ["press", "ArrowRight"], st, ["press", "ArrowLeft"], st]; names += [f"options {k + 1}", f"options {k + 1} back"]
            r = run(page, steps + [["click", f + " .bench-tools .tool:last-child"], ["wait", 250], st]); v = [x["v"] for x in r["r"] if isinstance(x, dict) and "v" in x]
            stuck = [n for n, a, b in zip(names, v, v[1:]) if a == b]; ok = not stuck and v[-1] == v[0] and h["labels"] and not r["err"]
            check(f"{page} {i}", ok, f"{len(h['names'])} sliders, {h['sw']} switches, {h['seg']} option rows" + (f" | stuck: {stuck}" if stuck else "") + ("" if v[-1] == v[0] else f" | reset leaves {v[-1][:160]} instead of {v[0][:160]}") + ("" if h["labels"] else " | canvas without a label") + (f" | {r['err']}" if r["err"] else ""))

def popups():
    # source and glossary pop-ups: mouse, keyboard, touch
    POP = "const p=$('#pop');return {open:!p.hidden,text:p.textContent.slice(0,70),inside:(r=>r.left>=0&&r.right<=innerWidth&&r.top>=0&&r.bottom<=innerHeight)(p.getBoundingClientRect())}"
    r = run("primer/bci.html", [["hover", "a.cite"], js(POP), ["press", "Escape"], js(POP), ["hover", "a.term"], js(POP), ["hover", "h2"], ["wait", 400], js(POP), js("document.documentElement.style.scrollBehavior='';scrollTo(0,0)"), ["wait", 300], ["focus", ".ch-body p a"], ["press", "Tab", 4], ["wait", 900], js("const a=document.activeElement;return {on:a.className,...(()=>{" + POP + "})()}"), ["press", "Escape"], js(POP)])
    v = [x for x in r["r"] if isinstance(x, dict)]
    check("a source opens under the mouse", v[0]["open"] and v[0]["inside"] and len(v[0]["text"]) > 20, v[0]["text"]); check("Escape closes it", not v[1]["open"])
    check("a glossary term opens", v[2]["open"] and v[2]["inside"], v[2]["text"]); check("moving away closes it", not v[3]["open"])
    check("the Tab key opens them too", v[4]["open"] and v[4]["inside"], v[4]["on"] + ": " + v[4]["text"]); check("and Escape closes them", not v[5]["open"])
    r = run("primer/bci.html", [["tap", "a.cite"], js(POP), js("return {y:scrollY,hash:location.hash}"), ["tap", "h2"], ["wait", 300], js(POP), ["tap", "a.term"], js(POP), js("return {path:location.pathname}"), ["wait", 200], ["tap", "a.term"], ["wait", 900], js("return {path:location.pathname+location.hash}")], w=390, h=800, touch=True)
    v = [x for x in r["r"] if isinstance(x, dict)]
    check("on a phone, the first tap opens a source", v[0]["open"] and v[0]["inside"] and not v[1]["hash"], v[0]["text"]); check("a tap elsewhere closes it", not v[2]["open"])
    check("the first tap on a term opens it, the second goes to the glossary", v[3]["open"] and "bci" in v[4]["path"] and "glossary" in v[5]["path"], v[5]["path"])

def widths():
    for w, p in [(w, p) for w in [int(a) for a in sys.argv[2:] if a.isdigit()] or [820] for p in PAGES]:
        r = send({"url": p, "w": w, "h": 1100, "raw": True, "steps": [js("const W=innerWidth;return $$('main *, footer *, header *').filter(e=>{const r=e.getBoundingClientRect();return r.width&&r.right>W+1&&!e.closest('[style*=overflow],.eq,.table-wrap,.tbl,pre,.marquee,svg')&&getComputedStyle(e).position!=='fixed'}).slice(0,3).map(e=>e.tagName+'.'+e.className)")]}, 200)
        check(f"{p} at {w} px", r.get("overflow") == 0 and not r["err"], f"overflow {r.get('overflow')} {r['r'][0] if r['r'] and r['r'][0] else ''} {r['err'] or ''}")

def nojs():
    for p in PAGES:
        r = send({"url": p, "w": 1280, "h": 900, "nojs": True, "steps": [js("const vis=e=>{for(let x=e;x&&x!==document.body;x=x.parentElement){const s=getComputedStyle(x);if(s.opacity<.5||s.visibility==='hidden'||s.display==='none')return false}return true};const t=$$('main h1,main h2,main h3,main p,main li').filter(e=>e.textContent.trim().length>1&&!e.closest('[hidden],dialog,template,.empty'));const h=t.filter(e=>!vis(e));return {all:t.length,hidden:h.length,first:h.slice(0,4).map(e=>e.tagName+'.'+e.className+' '+e.textContent.trim().slice(0,40))}")]}, 200)
        v = next((x for x in r["r"] if isinstance(x, dict)), {"all": 0, "hidden": -1, "first": r["err"]}); check(f"{p} without JavaScript", v["hidden"] == 0, f"{v['hidden']} of {v['all']} texts hidden {v['first'] or ''}")

for m in [a for a in sys.argv[1:] if a in ("widths", "nojs")] or ["reader"]: {"reader": reader, "widths": widths, "nojs": nojs}[m]()
print("all fine" if not bad else f"{bad} to look at")
