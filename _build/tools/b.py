"""Look at pages and simulations through one shared headless Chrome (start browserd.py first).
Images land in <system temp>/ntp-primer-shots. The site is read from disk, so no web server is needed.

b.py sims <chapter> [ids…] [-w W] [-js id=code] [-wait ms] [-noshot] | b.py page <path> out.png [-w W] [-h H] [-full] [-y px] [-js code] [-scale n] | b.py eval <chapter> 'js body using P, M'"""
import sys, json, urllib.request
def send(j,t=100):
    r=urllib.request.Request("http://127.0.0.1:8794",data=json.dumps(j).encode()); return json.loads(urllib.request.urlopen(r,timeout=t).read())
if __name__=="__main__":
    a=sys.argv[1:]; mode=a.pop(0); pos=[]; o={"w":1440,"h":1000,"wait":500,"js":{},"scale":1}; fl=set(); i=0; code=None
    while i<len(a):
        k=a[i]
        if k in("-w","-h","-wait","-y"): o[k[1:]]=int(a[i+1]); i+=2
        elif k=="-scale": o["scale"]=float(a[i+1]); i+=2
        elif k=="-js" and mode=="sims": s,c=a[i+1].split("=",1); o["js"][s]=c; i+=2
        elif k=="-js": code=a[i+1]; i+=2
        elif k in("-full","-noshot","-calm","-touch"): fl.add(k[1:]); i+=1
        else: pos.append(k); i+=1
    if mode=="sims":
        ch,ids=pos[0],pos[1:]
        if not ids: import re,pathlib; ids=re.findall(r'data-sim="([^"]+)"',(pathlib.Path(__file__).resolve().parents[1]/"pages"/"primer"/f"{ch}.html").read_text())
        pre="m-" if o["w"]<700 else ""
        r=send({"url":f"primer/{ch}.html","w":o["w"],"h":o["h"],"calm":"calm" in fl,"touch":"touch" in fl,"shots":[{"sel":f"#sim-{s}","out":None if "noshot" in fl else f"{pre}{ch}-{s}.png","js":o["js"].get(s),"wait":o["wait"]} for s in ids]})
    elif mode=="page":
        js=(f"()=>{{ {code} }}" if code else None); y=o.get("y"); sh={"out":pos[1],"full":"full" in fl,"wait":o["wait"]}
        if y is not None: sh["js"]=f"()=>window.scrollTo(0,{y})"
        r=send({"url":pos[0],"w":o["w"],"h":o["h"],"scale":o["scale"],"js":js,"calm":"calm" in fl,"touch":"touch" in fl,"shots":[sh]})
    else: r=send({"url":f"primer/{pos[0]}.html","boot":False,"timeout":60000,"js":"()=>{const P=Primer,M=P.models||{};"+pos[1]+"}"})
    for x in r.get("r",[]):
        if x is not None: print(json.dumps(x,ensure_ascii=False)[:3000])
    print("overflow",r.get("overflow"),"errors",r["err"] or "none")
