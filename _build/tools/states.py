"""states.py chapter sim out.png [-w W] [-cols n] [-sel css] [-wait ms] 'js1' 'js2' … — same sim in several states, one sheet. js sees f (figure), b (bench), P"""
import sys, io; sys.path.insert(0,__file__.rsplit("/",1)[0]); from b import send
from PIL import Image
import tempfile; S=tempfile.gettempdir()+"/ntp-primer-shots/"
a=sys.argv[1:]; o={"-w":1180,"-cols":2,"-wait":200,"-sel":".stage"}; pos=[]; i=0
while i<len(a):
    if a[i] in o: o[a[i]]=a[i+1] if a[i]=="-sel" else int(a[i+1]); i+=2
    else: pos.append(a[i]); i+=1
ch,sim,out,*js=pos; q=f"#sim-{sim} {o['-sel']}".strip()
r=send({"url":f"primer/{ch}.html","w":o["-w"],"shots":[{"sel":f"#sim-{sim}","state":False,"wait":60}]+[x for k,c in enumerate(js) for x in ({"sel":f"#sim-{sim}","js":c,"wait":o["-wait"],"state":True},{"sel":q,"out":f"_st-{sim}{k}.png","wait":30,"state":False})]})
for x in r["r"]:
    if x is not None: print(x)
print("errors:",r["err"] or "none")
ims=[Image.open(S+f"_st-{sim}{k}.png").convert("RGB") for k in range(len(js))]; w=max(m.width for m in ims); h=max(m.height for m in ims); n=o["-cols"]
sh=Image.new("RGB",((w+10)*n,(h+10)*((len(ims)+n-1)//n)),(255,255,255))
for k,m in enumerate(ims): sh.paste(m,((k%n)*(w+10),(k//n)*(h+10)))
sh.save(out if out.startswith("/") else S+out); print(sh.size)
