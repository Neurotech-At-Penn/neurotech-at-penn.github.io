#!/usr/bin/env python3
"""Reads every label that a simulation writes on its canvas, at several widths and with every control at both ends, and lists the labels that
are cut at an edge or lie on top of each other. The eye misses these, because it only ever sees a few widths. Needs the browser service.
  python _build/tools/labels.py [chapter …] [-w 390,820,1280] [-sim id]
A finding isn't always a mistake: a label may be covered on purpose, or belong to something that is moving past. Look at it before changing it."""
import pathlib, re, sys, time
sys.path.insert(0, str(pathlib.Path(__file__).resolve().parent)); from b import send
PAGES = pathlib.Path(__file__).resolve().parents[1] / "pages" / "primer"
JS = r"""async()=>{
  const only="@@", C2=CanvasRenderingContext2D.prototype;
  if(!window._rec){ window._rec=new WeakMap(); const fill=C2.fillText, clear=C2.clearRect;
    C2.clearRect=function(x,y,w,h){const T=this.getTransform(),c=this.canvas; if(c&&w*T.a>=c.width-2&&h*T.d>=c.height-2)_rec.set(c,[]); return clear.apply(this,arguments)};
    C2.fillText=function(s,x,y){const L=_rec.get(this.canvas),k=/rgba\(.*?([\d.]+)\)$/.exec(this.fillStyle);
      if(L&&String(s).trim()&&this.globalAlpha*(k?+k[1]:1)>.15){const m=this.measureText(s),T=this.getTransform(),q=[[x-m.actualBoundingBoxLeft,y-m.actualBoundingBoxAscent],[x+m.actualBoundingBoxRight,y-m.actualBoundingBoxAscent],[x-m.actualBoundingBoxLeft,y+m.actualBoundingBoxDescent],[x+m.actualBoundingBoxRight,y+m.actualBoundingBoxDescent]].map(p=>T.transformPoint(new DOMPoint(p[0],p[1])));
        L.push({s:String(s),x0:Math.min(...q.map(p=>p.x)),x1:Math.max(...q.map(p=>p.x)),y0:Math.min(...q.map(p=>p.y)),y1:Math.max(...q.map(p=>p.y))})}
      return fill.apply(this,arguments)} }
  const out={}, note=(key,txt)=>{(out[key]=out[key]||{n:0,txt}).n++}, short=s=>s.replace(/[\d.,]+/g,'#');
  let looks=0;
  for(const f of document.querySelectorAll('figure.bench')){ const b=f._b, id=f.dataset.sim; if(!b||only&&only!==id)continue;
    f.scrollIntoView({block:'center',behavior:'instant'}); await new Promise(r=>setTimeout(r,60));
    const look=state=>{ looks++; try{b._draw&&b._draw()}catch(e){note(id+' error',id+' | '+state+' | '+e)}
      b.stages.forEach((s,i)=>{const d=s.cv.width/s.W,W=s.cv.width,H=s.cv.height,L=(_rec.get(s.cv)||[]).filter(t=>t.x1>0&&t.x0<W&&t.y1>0&&t.y0<H);
        for(const t of L){const o=Math.max(-t.x0,t.x1-W,-t.y0,t.y1-H)/d; if(o>.8)note([id,i,'cut',short(t.s)].join(),`${id} | cut by ${o.toFixed(0)} px | "${t.s}" | ${state}`)}
        for(let a=0;a<L.length;a++)for(let c=a+1;c<L.length;c++){const p=L[a],q=L[c],ox=(Math.min(p.x1,q.x1)-Math.max(p.x0,q.x0))/d,oy=(Math.min(p.y1,q.y1)-Math.max(p.y0,q.y0))/d;
          if(ox>1.5&&oy>1.5&&!(p.s===q.s&&Math.abs(p.x0-q.x0)<2))note([id,i,'on',short(p.s),short(q.s)].join(),`${id} | overlap ${ox.toFixed(0)} x ${oy.toFixed(0)} px | "${p.s}" and "${q.s}" | ${state}`)}});
      for(const e of f.querySelectorAll('dd,dt,output,.bbtn,.seg-row button,.bench-legend li'))if(e.offsetParent&&e.scrollWidth>e.clientWidth+2&&getComputedStyle(e).display!=='inline')note([id,'box',short(e.textContent)].join(),`${id} | sticks out of its box | "${e.textContent.trim()}" | ${state}`)};
    look('start');
    const see=e=>e.offsetParent&&!e.disabled;
    for(const e of [...f.querySelectorAll('input[type=range]')].filter(see)){const was=e.value,n=e.closest('.ctl').querySelector('label').textContent; for(const v of [e.min,(+e.min+ +e.max)/2,e.max]){e.value=v;e.dispatchEvent(new Event('input',{bubbles:true}));look(n+' at '+e.closest('.ctl').querySelector('output').textContent)} e.value=was;e.dispatchEvent(new Event('input',{bubbles:true}))}
    for(const e of [...f.querySelectorAll('.switch')].filter(see)){e.click();look('switch: '+e.textContent);e.click()}
    for(const g of f.querySelectorAll('.seg-ctl')){const was=g.querySelector('[aria-checked=true]');for(const e of [...g.querySelectorAll('button')].filter(see)){e.click();look('option: '+e.textContent)} if(was)was.click()}
    for(const e of [...f.querySelectorAll('.bench-panel .bbtn, .bench-stage .bbtn')].filter(see)){e.click();await new Promise(r=>setTimeout(r,120));look('button: '+e.textContent)}
    b.doReset(); look('after a reset') }
  return {looks,list:Object.values(out).map(o=>`${o.txt}${o.n>1?` (${o.n} times)`:''}`)} }"""

if __name__ == "__main__":
    a = sys.argv[1:]; W = [390, 600, 820, 1024, 1180, 1280, 1366, 1440]; sim = ""
    if "-w" in a: i = a.index("-w"); W = [int(x) for x in a[i + 1].split(",")]; del a[i:i + 2]
    if "-sim" in a: i = a.index("-sim"); sim = a[i + 1]; del a[i:i + 2]
    total = looks = 0; t0 = time.time()
    for ch in a or sorted(p.stem for p in PAGES.glob("*.html") if "data-sim=" in p.read_text()):
        seen = {}
        for w in W:
            r = send({"url": f"primer/{ch}.html", "w": w, "h": 900, "timeout": 150000, "steps": [["wait", 300], ["js", JS.replace("@@", sim)]]}, 200)
            v = next((x for x in r["r"] if isinstance(x, dict) and "list" in x), None)
            if v is None: print("LOOK", ch, w, "no answer", str(r["err"])[:300], flush=True); total += 1; continue
            looks += v["looks"]
            for l in v["list"]: seen.setdefault(re.sub(r"[\d.,]+", "#", re.sub(r" \| [^|]*$", "", l)), [l, []])[1].append(w)
            if r["err"]: print("LOOK", ch, w, str(r["err"])[:300], flush=True)
        for l, ws in seen.values(): print("LOOK", ch, "|", l, "| at", " ".join(map(str, ws)), "px", flush=True)
        total += len(seen); print("ok  " if not seen else "    ", ch, f"{len(seen)} to look at", flush=True)
    print(f"{looks} states read, {total} to look at, {time.time() - t0:.0f} s")
