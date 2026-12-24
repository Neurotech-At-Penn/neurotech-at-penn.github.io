"""validate_d4.py: checks the models of chapter D4 (timing) against separate implementations. Needs the browser service (browserd.py).
crowd: scipy's ODE solver, and the pulse rule on an ideal crowd. filters and forecast: scipy.signal and scipy.linalg. learning: spikes drawn here, and Euler steps. Also the numbers in the text, and the lab's own filters
"""
import sys, json, re, pathlib; sys.path.insert(0, __file__.rsplit("/", 1)[0])
import numpy as np
from scipy import signal, linalg, integrate
from b import send

JS = r"""()=>{const P=window.Primer,M=P.models,R=(a)=>Array.from(a),out={},med=(a)=>a.slice().sort((x,y)=>x-y)[a.length>>1];
{const s=M.crowd(5,{noise:0}),th=R(s.th),r=[s.R];while(s.t<3-1e-9){s.step(.005);r.push(s.R)}out.crowd={th,r}}
{const n=20000;out.pulse=[];for(const r of [.2,.5,.8])for(const psi of [0,45,90,135,180]){const s=M.crowd(1,{n}),p=psi*Math.PI/180;for(let i=0;i<n;i++)s.th[i]=p+2*Math.atan((1-r)/(1+r)*Math.tan(Math.PI*((i+.5)/n-.5)));s.look();const a=s.R,b=s.psi;s.pulse(.02);out.pulse.push([r,psi,a,s.R-a,M.wrap(s.psi-b)])}}
const lag=(d)=>(180-d)*Math.PI/180;out.best=['A',240,'B',150,'C',270].filter((v)=>v>1).map((d)=>P.range(12,(i)=>P.mean(P.range(8,(k)=>M.trial(4000+d*20+i*8+k,{phase:30*i,lag:lag(d),e:.1})))));
out.at=P.mean(P.range(40,(k)=>M.trial(300+k,{phase:180,e:.1})));out.clock=P.mean(P.range(40,(k)=>M.trial(900+k,{clock:4.5,e:.1})));
out.luck=P.range(24,(k)=>Math.min(...P.range(12,(i)=>P.mean(P.range(3,(j)=>M.trial(20000+k*36+i*3+j,{e:0,phase:0}))))));out.again=P.range(24,(k)=>P.mean(P.range(9,(j)=>M.trial(60000+k*9+j,{e:0,phase:0}))));
out.fir=[4.5,10,20].map((f)=>{const k=M.kit(f);return {f,order:k.order,win:k.win,edge:k.edge,h:R(k.h)}});
{const w=M.wave(3,4000,{noise:.6}),k=M.kit(10),x=R(w.x.subarray(1000,1180)),y=R(M.both(x,k.h)),z=y.slice(16,164);out.filt={x,y,z,ar:M.ar(z,12),g:P.range(20,(i)=>{const q=M.guess(w.x,1500+97*i,k,5);return [1500+97*i,q.ph,q.old]}),all:R(w.x)}}
out.many=['tremor',4.5,29,'alpha',10,16,'beta',20,6].reduce((o,v,i,a)=>{if(i%3===0){const f=a[i+1],k=M.kit(f),w=M.wave(a[i+2],M.HZ*240,{f,life:3.5/f,noise:.6}),m=M.many(w,k,P.range(31,(j)=>j),0,320),c=m.map((q)=>q.am).sort((x,y)=>x-y)[160],S=(key,j,l=m)=>{const s=M.sum(l.map((q)=>q[key][j]));return [s.mean*57.2958,s.sd*57.2958,s.left]};o[v]={old:[0,5,10,21].map((j)=>S('late',j)),fore:[0,5,10,21].map((j)=>S('miss',j)),strong:[0,5,10].map((j)=>S('miss',j,m.filter((q)=>q.am>c)))}}return o},{});
out.push=[0,5,12,25,50,100,null].map((d)=>{const a=M.push({delay:d}),n=M.night(9,{delay:d,sec:1200});return [d,a.up,a.down,n.up,n.down,M.learn(1,20,a)]});out.fade=1+(1.5-1)*Math.exp(-18/26);return JSON.stringify(out)}"""
d = send({"url": "primer/timing.html", "w": 900, "h": 700, "timeout": 110000, "boot": False, "js": JS}); assert d["r"] and not d["err"], d["err"]
r = d["r"]; r = json.loads(r if isinstance(r, str) else r[0]); bad = []; wrap = lambda a: np.angle(np.exp(1j * np.asarray(a)))
def ok(name, cond, info=""): print(("ok   " if cond else "FAIL ") + name, info); bad.extend([] if cond else [name])

# the crowd without noise, against a high-precision solver
th = np.array(r["crowd"]["th"]); n = len(th); w = 2 * np.pi * (4.5 + .3 * np.tan(np.pi * ((np.arange(n) + .5) / n - .5) * .9))
def f(t, x): z = np.exp(1j * x).mean(); return w + 5.2 * abs(z) * np.sin(np.angle(z) - x)
s = integrate.solve_ivp(f, (0, 3), th, t_eval=np.arange(len(r["crowd"]["r"])) * .005, rtol=1e-9, atol=1e-9); e = abs(np.abs(np.exp(1j * s.y).mean(0)) - r["crowd"]["r"][:s.y.shape[1]]).max()
ok("crowd against scipy's solver", e < .02, f"largest difference in size {e:.4f}")
# one pulse on an ideal crowd: size changes by e/2 (1 - r²) cos psi, timing by -e/2 (r + 1/r) sin psi
e1 = max(abs(dr - .01 * (1 - a * a) * np.cos(np.radians(p))) for _, p, a, dr, _ in r["pulse"]); e2 = max(abs(dp + .01 * (a + 1 / a) * np.sin(np.radians(p))) for _, p, a, _, dp in r["pulse"]); ok("the rule for one pulse", e1 < 4e-4 and e2 < 2e-3, f"off by {e1:.1e} in size, {e2:.1e} in timing, effects up to 1e-2 and 5e-2")
for who, want, v in zip("ABC", (240, 150, 270), r["best"]): z = np.angle(-np.dot(v, np.exp(1j * np.radians(30 * np.arange(12))))); ok(f"person {who}: calmest around {want}°", abs(np.degrees(wrap(z - np.radians(want)))) < 25, f"found {np.degrees(z) % 360:.0f}°")
ok("five seconds at the best phase take about 60% off", -.72 < r["at"] < -.5, f"{100 * r['at']:.0f}%"); ok("a clock at the same pace doesn't calm it", r["clock"] > .1, f"{100 * r['clock']:+.0f}%")
ok("nothing there: best of twelve about -23%, tested again about 0", -.3 < np.mean(r["luck"]) < -.16 and abs(np.mean(r["again"])) < .07, f"{100 * np.mean(r['luck']):.0f}%, {100 * np.mean(r['again']):.0f}%")

# filters and forecast
for k in r["fir"]: h = signal.firwin(k["order"] + 1, [.75 * k["f"], 1.25 * k["f"]], pass_zero=False, window="hamming", fs=250); e = abs(h - k["h"]).max(); ok(f"filter at {k['f']} Hz against firwin", e < 1e-9, f"{e:.0e}")
h = signal.firwin(r["fir"][1]["order"] + 1, [7.5, 12.5], pass_zero=False, window="hamming", fs=250); q = r["filt"]; y = signal.filtfilt(h, 1, q["x"]); e = abs(y - q["y"]).max(); ok("forward and backward against filtfilt", e < 1e-6, f"{e:.0e}")
def yw(z, p): z = np.asarray(z) - np.mean(z); c = np.correlate(z, z, "full")[len(z) - 1:][:p + 1]; return linalg.solve_toeplitz(c[:p], c[1:])
e = abs(yw(q["z"], 12) - q["ar"]).max(); ok("autoregressive weights against solve_toeplitz", e < 1e-6, f"{e:.0e}")
x = np.array(q["all"]); err = []
for i, ph, old in q["g"]:
    y = signal.filtfilt(h, 1, x[i - 179:i + 1] - x[i - 179:i + 1].mean())[16:164]; a = yw(y, 12); o = list(y)
    for _ in range(16 + 5 + 26): o.append(np.dot(a, o[:-13:-1]))
    k = np.arange(-25, 26); g = .5 + .5 * np.cos(np.pi * k / 26); at = lambda c: np.angle(np.sum(np.array(o)[c - 25:c + 26] * g[:len(o[c - 25:c + 26])] * np.exp(-2j * np.pi * 10 * k / 250)[:len(o[c - 25:c + 26])])); err += [wrap(at(147 + 16 + 5) - ph), wrap(at(147) - old)]
ok("whole forecast against numpy and scipy", np.abs(err).max() < 1e-4, f"{np.abs(err).max():.0e} rad"); fmt = lambda v: " ".join(f"{a:.0f}°±{b:.0f}°/{100 * c:.0f}%" for a, b, c in v)
for k, v in r["many"].items(): print("     ", k, "| old news", fmt(v["old"]), "| forecast", fmt(v["fore"]), "| strong", fmt(v["strong"]))
a = r["many"]["alpha"]; ok("alpha, 20 ms: about two thirds left, over 80% in strong moments", .62 < a["fore"][1][2] < .74 and a["strong"][1][2] > .8)
ok("the bell-shaped shortcut for what's left", all(round(100 * np.exp(-np.radians(s) ** 2 / 2)) == v for s, v in ((30, 87), (50, 68), (90, 29))), "30°, 50°, 90° leave 87, 68, 29%")
ok("lag in degrees", [round(360 * f * .025, 1) for f in (4.5, 10, 20)] == [40.5, 90, 180], "25 ms at 4.5, 10, 20 Hz")

# learning from spike times
g = np.random.default_rng(1); W = lambda t: np.where(t > 0, np.exp(-np.abs(t) / 17), np.where(t < 0, -.5 * np.exp(-np.abs(t) / 34), 0)); worst = 0
for d, up, down, u2, d2, w1 in r["push"]:
    t = np.cumsum(4 + g.exponential(1000 / 15 - 4, 15000)); pre = t + 9; post = np.sort((t + d if d is not None else g.uniform(0, t[-1], len(t))) + 1); j = np.searchsorted(post, pre); U = D = 0
    for o in range(-9, 9): k = np.clip(j + o, 0, len(post) - 1); v = W(np.where((j + o >= 0) & (j + o < len(post)), post[k] - pre, 1e9)); U += v[v > 0].sum(); D -= v[v < 0].sum()
    worst = max(worst, abs(U / len(t) - u2), abs(D / len(t) - d2)); x = 1.
    for _ in range(20000): x += .001 * .12 * (up * (2 - x) - down * x)
    ok(f"wait {d} ms: one night", abs(x - w1) < 1e-3 and abs((2 * u2 / (u2 + d2)) - (2 * up / (up + down))) < .08, f"{100 * (w1 - 1):+.0f}%")
ok("drawn spikes against spikes drawn here", worst < .04, f"{worst:.3f}"); ok("half gone after 18 hours", abs(r["fade"] - 1.25) < .002)

# the lab's own tools
src = pathlib.Path(__file__).parents[2].joinpath("assets/labs/timing.py").read_text(); L = {"np": np, "HZ": 160}; exec(src[src.index("def bandpass"):src.index("gap = lambda")], L); x = np.random.default_rng(2).normal(size=9600).cumsum()
h = L["bandpass"](8, 12, .19); e = [abs(h - signal.firwin(len(h), [8, 12], pass_zero=False, window="hamming", fs=160)).max(), abs(L["both_ways"](x, h) - signal.filtfilt(h, 1, x)).max(), abs(L["rhythm"](x) - signal.hilbert(x)).max()]; ok("lab: filter, both ways, Hilbert against scipy", max(e) < 1e-6, " ".join(f"{v:.0e}" for v in e))
t = np.arange(9600) / 160; y = np.cos(2 * np.pi * 10 * t + .7); got = [L["device"](y[i - L["WINDOW"] + 1:i + 1], h, 10., [0, 8]) for i in range(400, 4000, 37)]; e = max(max(abs(wrap(np.angle(p[1][k]) - (2 * np.pi * 10 * t[i + [0, 8][k]] + .7))) for k in (0, 1)) for i, p in zip(range(400, 4000, 37), got)); ok("lab: forecasts a pure wave", e < .25, f"worst {np.degrees(e):.0f}°")
print("\n" + ("all agree" if not bad else "PROBLEMS: " + ", ".join(bad))); sys.exit(bool(bad))
