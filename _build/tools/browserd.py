"""One long-lived headless Chrome that takes jobs over http://127.0.0.1:8794 (so checks don't each launch a browser).
Job (JSON): {"url","w","h","js","wait","shots":[{"sel"|"full"|"clip","out","js","wait","scale"}],"keep":bool,"calm":bool,"touch":bool,"nojs":bool,"raw":bool,"steps":[…]}"""
import json, http.server, pathlib, traceback
from playwright.sync_api import sync_playwright
import tempfile; S=pathlib.Path(tempfile.gettempdir())/"ntp-primer-shots"; S.mkdir(exist_ok=True)
pw=sync_playwright().start(); br=pw.chromium.launch(channel="chrome")
ROOT=pathlib.Path(__file__).resolve().parents[2]; import mimetypes, urllib.parse
def disk(route):   # serve the site straight from disk, no web server involved
    f=ROOT/urllib.parse.unquote(urllib.parse.urlsplit(route.request.url).path).lstrip("/"); f=f/"index.html" if f.is_dir() else f
    if f.is_file() and ROOT in f.resolve().parents: route.fulfill(status=200,body=f.read_bytes(),content_type=mimetypes.guess_type(f.name)[0] or "application/octet-stream")
    else: route.fulfill(status=404,body=b"not found")
def step(pg,s,o):   # real input: ["click",sel] ["tap",sel] ["hover",sel] ["focus",sel] ["press",key,times] ["js",code] ["goto",path] ["reload"] ["size",w,h] ["shot",name] ["wait",ms]
    k,a=s[0],s[1:]
    if k in("click","tap","hover","focus"): getattr(pg.locator(a[0]).first,k)()
    elif k=="press": [pg.keyboard.press(a[0]) for _ in range(a[1] if len(a)>1 else 1)]
    elif k=="js": o["r"].append(pg.evaluate(a[0]))
    elif k=="goto": pg.goto("http://127.0.0.1:8791/"+a[0])
    elif k=="reload": pg.reload()
    elif k=="size": pg.set_viewport_size({"width":a[0],"height":a[1]})
    elif k=="shot": pg.screenshot(path=str(S/a[0]))
    pg.wait_for_timeout(a[0] if k=="wait" else 120)
def job(j):
    o={"err":[],"r":[]}; kw=dict(viewport={"width":j.get("w",1440),"height":j.get("h",1000)},device_scale_factor=j.get("scale",1))
    if j.get("calm"): kw["reduced_motion"]="reduce"
    if j.get("touch"): kw.update(has_touch=True,is_mobile=True)
    if j.get("nojs"): kw["java_script_enabled"]=False   # what a reader without JavaScript sees
    c=br.new_context(**kw); c.route("http://127.0.0.1:8791/**",disk); pg=c.new_page(); pg.set_default_timeout(j.get("timeout",20000))
    pg.on("console",lambda m:o["err"].append(m.text[:500]) if m.type in("error","warning") else None); pg.on("pageerror",lambda e:o["err"].append("PAGEERROR "+str(e)[:500])); pg.on("requestfailed",lambda r:o["err"].append("FAILED "+r.url))
    pg.on("response",lambda r:o["err"].append(f"{r.status} {r.url}") if r.status>=400 else None)
    try:
        u=j["url"]; pg.goto(u if "://" in u else "http://127.0.0.1:8791/"+u); pg.wait_for_timeout(200)
        if not j.get("raw") and not j.get("nojs"): pg.evaluate("()=>{document.querySelectorAll('.reveal,.reveal-stagger,.split-words').forEach(e=>e.classList.add('in')); if(window.Primer&&Primer.bootAll&&%s) Primer.bootAll();}"%("true" if j.get("boot",True) else "false"))
        if j.get("js"): o["r"].append(pg.evaluate(j["js"]))
        pg.wait_for_timeout(j.get("wait",300))
        for s in j.get("steps",[]): step(pg,s,o)
        for s in j.get("shots",[]):
            if s.get("sel"):
                pg.evaluate("(q)=>{const f=document.querySelector(q); window.scrollTo(0,f.getBoundingClientRect().top+scrollY-20); if(f._b){f._b.visible=true;f._b.kick();}}",s["sel"])
                if s.get("js"): o["r"].append(pg.evaluate("([q,c])=>{const f=document.querySelector(q),b=f._b,P=window.Primer; return (new Function('f','b','P',c))(f,b,P);}",[s["sel"],s["js"]]))
                pg.wait_for_timeout(s.get("wait",500))
                if s.get("out"): pg.locator(s["sel"]).first.screenshot(path=str(S/s["out"]))
                if s.get("state",True): o["r"].append(pg.evaluate("(q)=>{const f=document.querySelector(q); return f.matches('.bench')?{sim:f.dataset.sim,done:[...f.querySelectorAll('.try li.done')].map(l=>l.dataset.task),outs:[...f.querySelectorAll('.bench-outs>div')].map(d=>d.innerText.replace(/\\n+/g,': ')),over:f.scrollWidth-f.clientWidth}:null}",s["sel"]))
            else:
                if s.get("js"): o["r"].append(pg.evaluate(s["js"]))
                pg.wait_for_timeout(s.get("wait",200)); pg.screenshot(path=str(S/s["out"]),full_page=bool(s.get("full")))
        o["overflow"]=pg.evaluate("()=>document.documentElement.scrollWidth-innerWidth")
    except Exception as e: o["err"].append("JOB "+str(e)[:600])
    finally: c.close()
    return o
class H(http.server.BaseHTTPRequestHandler):
    def do_POST(self):
        try: r=job(json.loads(self.rfile.read(int(self.headers["Content-Length"]))))
        except Exception: r={"err":[traceback.format_exc()[-600:]]}
        d=json.dumps(r,ensure_ascii=False).encode(); self.send_response(200); self.end_headers(); self.wfile.write(d)
    def log_message(self,*a): pass
print("ready",flush=True); http.server.HTTPServer(("127.0.0.1",8794),H).serve_forever()
