"""Chapter 1 in more depth: JavaScript and independent Python side by side, to compare by eye (firing curve, recovery, blocked channels, irregular spikes).
The checks with a verdict are in validate_ch012.py. Starts its own browser."""
import numpy as np, pathlib, json, time, functools
T0=time.time(); print=functools.partial(print,flush=True)
from scipy.integrate import solve_ivp
from playwright.sync_api import sync_playwright
R=pathlib.Path(__file__).resolve().parents[2]/"assets/js/primer"
def rates(v):
    vt=lambda x,y: np.where(abs(x/y)<1e-6,y*(1-x/y/2),x/(np.exp(x/y)-1))
    return .1*vt(-(v+40),10),4*np.exp(-(v+65)/18),.07*np.exp(-(v+65)/20),1/(np.exp(-(v+35)/10)+1),.01*vt(-(v+55),10),.125*np.exp(-(v+65)/80)
def hh(I,T,t):
    def f(t,y):
        v,m,h,n=y; am,bm,ah,bh,an,bn=rates(v); return [I(t)-120*m**3*h*(v-50)-36*n**4*(v+77)-.3*(v+54.3),am*(1-m)-bm*m,ah*(1-h)-bh*h,an*(1-n)-bn*n]
    am,bm,ah,bh,an,bn=rates(-65.); return solve_ivp(f,(0,T),[-65,am/(am+bm),ah/(ah+bh),an/(an+bn)],t_eval=t,method="LSODA",rtol=1e-8,atol=1e-9,max_step=.05).y[0]
with sync_playwright() as p:
    b=p.chromium.launch(channel="chrome"); pg=b.new_page(); pg.set_default_timeout(15000); pg.set_content("<body></body>")
    pg.add_script_tag(path=str(R/"core.js")); pg.add_script_tag(path=str(R/"neurons.js"))
    js=lambda c: pg.evaluate("()=>{const P=Primer,M=P.models;"+c+"}")
    run="const run=(I,T)=>{const h=new M.HH(),o=[];for(let i=0;i<Math.round(T/0.025);i++){o.push(h.v);h.step(0.025,I(i*0.025));}return o;};"
    for name,I,ij in (("1 ms, 10 uA",lambda t:10*(2<=t<3),"t=>t>=2-1e-9&&t<3-1e-9?10:0"),("steady 10",lambda t:10.,"t=>10")):
        v=np.array(js(run+f"return run({ij},60);")); t=np.arange(len(v))*.025; r=hh(I,60,t); print(f"HH {name}: max |diff| {np.abs(v-r).max():.3f} mV; peak {v.max():.1f} (ref {r.max():.1f}); min {v.min():.1f}; half-width ~{(v>(v.max()-65)/2).sum()*.025/max(1,sum((v[1:]>0)&(v[:-1]<=0))):.2f} ms")
    print(f'[{time.time()-T0:.0f}s]',"threshold, 1 ms pulse:",js(run+"const o={};for(let a=5;a<9;a+=0.25)o[a]=Math.max(...run(t=>t>=2-1e-9&&t<3-1e-9?a:0,20))>0;return o;"))
    print(f'[{time.time()-T0:.0f}s]',"second spike at gap (amp 10):",js(run+"const o={};for(const g of [4,6,8,10,12,14,16,18,20,25]){const v=run(t=>(t>=2-1e-9&&t<3-1e-9)||(t>=2+g-1e-9&&t<3+g-1e-9)?10:0,60);let k=0;for(let i=1;i<v.length;i++)if(v[i]>0&&v[i-1]<=0)k++;o[g]=k;}return o;"))
    print(f'[{time.time()-T0:.0f}s]',"steady current -> Hz:",js(run+"const o={};for(const a of [3,5,6,6.5,7,8,10,15,20,30,40]){const v=run(t=>a,400),s=[];for(let i=1;i<v.length;i++)if(v[i]>0&&v[i-1]<=0)s.push(i*0.025);o[a]=s.length>3?Math.round(10000/((s[s.length-1]-s[1])/(s.length-2)))/10:s.length+' spikes';}return o;"))
    print(f'[{time.time()-T0:.0f}s]',"TTX max with 60 uA:",js("const h=new M.HH();h.gNa=0;let m=-99;for(let i=0;i<2000;i++){h.step(0.025,i<40?60:0);m=Math.max(m,h.v);}return m;"))
    def lif(rE,rI,T=3000,dt=.1,N=120):   # 120 independent neurons at once instead of one long run
        g=np.random.default_rng(0); n=int(T/dt); k=np.exp(-dt/20); v=np.full(N,-65.); ref=np.zeros(N); last=np.full(N,np.nan); isi=[]; c=0; E=g.poisson(80*rE*dt/1000,(n,N)); I=g.poisson(20*rI*dt/1000,(n,N))
        for j in range(n):
            e=E[j]; i=I[j]; r=ref>0
            v=np.where(r,-65.,-65+(v+65)*k+.6*e-1.2*i); ref=np.where(r,ref-dt,ref); f=(~r)&(v>=-50)
            if f.any(): c+=f.sum(); d=j*dt-last[f]; isi+=list(d[~np.isnan(d)]); last[f]=j*dt; v[f]=-65; ref[f]=2
        return c/N/T*1000,(np.std(isi)/np.mean(isi) if len(isi)>200 else None)
    for rE,rI in ((13,0),(28,0),(28,60),(34,42),(38,40)):
        j=js(f"const o={{nE:80,nI:20,rE:{rE},rI:{rI},wE:0.6,wI:1.2}},s=[];const r=M.lif(o,60000,P.rng(5),t=>s.push(t));const d=s.slice(1).map((t,i)=>t-s[i]);return [r,d.length>5?P.sd(d)/P.mean(d):null];"); r=lif(rE,rI); print(f"LIF E{rE} I{rI}: js {j[0]:.2f} Hz cv {j[1] and round(j[1],2)} | py {r[0]:.2f} Hz cv {r[1] and round(r[1],2)}")
    b.close()
