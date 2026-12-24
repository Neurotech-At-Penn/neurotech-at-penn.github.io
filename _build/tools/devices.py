#!/usr/bin/env python3
"""Phones, Safari and Firefox. Starts its own browser, so it doesn't need the browser service.
  python _build/tools/devices.py touch    finger gestures: on the handle of a simulation they move it, elsewhere they scroll the page
  python _build/tools/devices.py webkit   every page and simulation in Safari's engine, at phone and desktop width; the same with firefox. Once before:
                                          PLAYWRIGHT_BROWSERS_PATH=<some folder> python -m playwright install webkit firefox   (300 MB each; same variable when you run this).
                                          Firefox's test version didn't start on macOS 27 in December 2026; WebKit did."""
import json, mimetypes, pathlib, sys, urllib.parse
from playwright.sync_api import sync_playwright
ROOT = pathlib.Path(__file__).resolve().parents[2]; U = "http://127.0.0.1:8791/"; bad = 0
PAGES = [p.relative_to(ROOT).as_posix() for p in [*sorted(ROOT.glob("*.html")), *sorted((ROOT / "primer").glob("*.html"))]]
def disk(route):        # the site straight from disk, no web server
    f = ROOT / urllib.parse.unquote(urllib.parse.urlsplit(route.request.url).path).lstrip("/"); f = f / "index.html" if f.is_dir() else f
    if f.is_file() and ROOT in f.resolve().parents: route.fulfill(status=200, body=f.read_bytes(), content_type=mimetypes.guess_type(f.name)[0] or "application/octet-stream")
    else: route.fulfill(status=404, body=b"not found")
def check(good, *t):
    global bad; bad += not good; print("ok  " if good else "LOOK", *t, flush=True)

# page, simulation, first do this, where the finger goes down (in the canvas; None: middle of the plot), is that a handle?
TOUCH = [("loop", "closeloop", "b.ctl.who.set('you')", (195, 250), True), ("loop", "closeloop", "", (195, 250), False), ("recording", "dipole", "", (195, 150), True), ("recording", "dipole", "", (195, 318), False),
         ("brain", "popvec", "", (195, 150), True), ("brain", "popvec", "", (195, 520), False), ("stimulation", "strength", "", None, True), ("stimulation", "strength", "", (195, 60), False),
         ("machine-learning", "classify", "", (161, 152), True), ("machine-learning", "classify", "", (330, 40), False), ("mechatronics", "arm", "", (230, 200), True), ("bci", "cortex", "", (195, 220), True), ("neurons", "stdp", "", (195, 200), False),
         ("speech", "phones", "", (195, 640), False), ("speech", "invent", "", (195, 150), False), ("connections", "ghostlink", "", (86, 95), True), ("connections", "ghostlink", "", (195, 200), False), ("timing", "swing", "", (303, 105), True), ("timing", "swing", "", (195, 168), False), ("states", "flow", "", (160, 392), True), ("states", "flow", "", (195, 180), False), ("states", "hmm", "", (195, 150), False), ("light", "whose", "", (133, 153), True), ("light", "whose", "", (230, 230), False), ("light", "unglow", "", (195, 45), False), ("light", "unglow", "", (195, 170), False),
         ("colearning", "rotate", "", (195, 300), True), ("colearning", "rotate", "", (195, 120), False), ("colearning", "chase", "b.ctl.b.set(0.1);b.ctl.c.set(0.8)", (208, 541), True), ("colearning", "chase", "", (195, 100), False), ("colearning", "offmanifold", "", (195, 200), False),
         ("chips", "quiet", "", (195, 150), False), ("chips", "heat", "", (195, 200), False), ("chips", "throwaway", "", (195, 200), False)]
def touch(pw):
    br = pw.chromium.launch(channel="chrome"); c = br.new_context(viewport={"width": 390, "height": 844}, is_mobile=True, has_touch=True); c.route(U + "**", disk)
    for page, sim, js, at, handle in TOUCH:
        q = c.new_page(); cdp = c.new_cdp_session(q); q.goto(U + f"primer/{page}.html"); q.wait_for_timeout(400)
        q.evaluate("(s)=>{document.documentElement.style.scrollBehavior='auto';Primer.bootAll();const v=document.querySelector('#sim-'+s+' canvas');v.scrollIntoView({block:'start'});scrollBy(0,-90);window._pc=0;v.addEventListener('pointercancel',()=>window._pc++)}", sim); q.wait_for_timeout(700)
        if js: q.evaluate("(s)=>{const b=document.querySelector('#sim-'+s)._b;" + js + "}", sim)
        if at is None: at = q.evaluate("(s)=>{const a=document.querySelector('#sim-'+s)._b._ax;return [a.bx+a.bw/2,a.by+40]}", sim)
        r = q.locator(f"#sim-{sim} canvas").first.bounding_box(); x, y = r["x"] + at[0], r["y"] + at[1]; y0 = q.evaluate("scrollY")
        send = lambda kind, yy: cdp.send("Input.dispatchTouchEvent", {"type": kind, "touchPoints": [] if kind == "touchEnd" else [{"x": x, "y": yy}]})
        send("touchStart", y)
        for i in range(1, 13): send("touchMove", y - i * 10); q.wait_for_timeout(16)
        send("touchEnd", 0); q.wait_for_timeout(350); d = q.evaluate("scrollY") - y0
        check(abs(d) < 3 and q.evaluate("_pc") == 0 if handle else d > 40, sim, js, "finger on the handle:" if handle else "finger elsewhere:", f"page scrolled {d:.0f} px"); q.close()
    br.close()

def engine(pw, name):
    br = getattr(pw, name).launch(); print(name, br.version)
    for w, h in ((390, 844), (1280, 900)):
        for p in PAGES:
            c = br.new_context(viewport={"width": w, "height": h}, has_touch=w < 700, **({"is_mobile": w < 700} if name == "webkit" else {})); c.route(U + "**", disk); q = c.new_page(); err = []
            q.on("console", lambda m: err.append(m.text[:300]) if m.type == "error" else None); q.on("pageerror", lambda e: err.append(str(e)[:300])); q.goto(U + p); q.wait_for_timeout(400)
            r = q.evaluate("""async()=>{document.documentElement.style.scrollBehavior='auto';if(window.Primer&&Primer.bootAll)Primer.bootAll();const fs=[...document.querySelectorAll('figure.bench')],bad=[];
              for(const f of fs){f.scrollIntoView({block:'center'});await new Promise(r=>setTimeout(r,350));if(!f.classList.contains('is-mounted')||f.querySelector('.bench-fail'))bad.push(f.dataset.sim);
                for(const c of f.querySelectorAll('canvas')){const d=c.getContext('2d').getImageData(0,0,c.width,c.height).data;let n=0;for(let i=3;i<d.length;i+=388)if(d[i])n++;if(!n)bad.push(f.dataset.sim+' is empty')}}
              return {sims:fs.length,bad,ticked:document.querySelectorAll('.try li.done').length,over:document.documentElement.scrollWidth-innerWidth,eq:[...document.querySelectorAll('.eq')].filter(e=>e.scrollWidth>e.clientWidth+2).length}}""")
            check(not (err or r["bad"] or r["ticked"] or r["over"] > 0 or r["eq"]), f"{p} {w} px, {r['sims']} simulations", json.dumps(r) if r["bad"] or r["ticked"] or r["over"] > 0 or r["eq"] else "", err or ""); c.close()
    br.close()

if __name__ == "__main__":
    only = [m for m in sys.argv[1:] if m not in ("touch", "webkit", "firefox")]                              # e.g. "touch colearning": these chapters only
    TOUCH = [t for t in TOUCH if not only or t[0] in only]
    with sync_playwright() as pw:
        for m in [m for m in sys.argv[1:] if m not in only] or ["touch"]: touch(pw) if m == "touch" else engine(pw, m)
    print("all fine" if not bad else f"{bad} to look at")
