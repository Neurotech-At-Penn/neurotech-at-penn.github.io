"""validate_d7.py: checks the models of chapter D7 (chips) against separate implementations. Needs the browser service (browserd.py).
quiet: scipy's constants and filters, and spikes counted in noise made here. heat: plain arithmetic. throwaway: a decoder in numpy, and the numbers from the
lab. Also the field of a loop, added up piece by piece, the lab's functions against scikit-learn, and the numbers in the text"""
import sys, json, math, types, pathlib; sys.path.insert(0, __file__.rsplit("/", 1)[0])
import numpy as np
from scipy import constants as K, signal, optimize, integrate
from sklearn.linear_model import Ridge
from sklearn.model_selection import KFold
from b import send

JS = r"""()=>{const P=window.Primer,M=P.models,out={loud:M.LOUD,soft:M.SOFT,bands:M.BANDS};
out.hiss=[];for(const uw of [.1,1,4,16,50])for(const hz of [1000,7200*Math.PI/2])out.hiss.push([uw,hz,M.hiss(uw,hz),M.price(M.hiss(uw,hz),hz)]);
{const w=M.wire(3);out.wire={};for(const k in w.band){const q=w.band[k];out.wire[k]={hum:q.humUv,hz:q.hz,loud:q.loud,soft:q.soft,hear:[.3,1,5,30].map((u)=>[u,M.hear(w,u,k,true)])}}
out.half=M.hear(w,4,'wide').amp/M.hear(w,1,'wide').amp;out.cheap=M.hear(w,5.5,'wide').soft;out.poor=['wide','mid','low'].map((k)=>M.hear(w,.3,k).soft)}
out.budget=[];for(const place of ['brain','skull','chest'])for(const s of ['raw','bit','count','answer'])for(const [n,uw,pj] of [[100,23,2100],[1000,23,2100],[10000,5,8.5]])out.budget.push([{n,uw,pj,send:s,place},M.budget({n,uw,pj,send:s,place})]);
{const w=M.monkey(4);out.monkey={n:w.n,v:w.v.map((q)=>Array.from(q,(x)=>+x.toFixed(6))),s:w.spikes.map((q)=>Array.from(q,(c)=>String.fromCharCode(48+c)).join('')),go:w.go.length};
out.runs=[[1,4,true,96],[1,3,false,96],[1,1,false,96],[2,3,false,33],[4,4,false,96],[6,4,false,96],[1,4,true,8]].map(([wait,bits,fine,keep])=>({wait,bits,fine,keep,r2:M.decode(w,M.send(w,{wait,bits,fine}),{wait,keep}).r2,rate:M.rate({wait,bits,fine})}));
const sum=(y)=>y.reduce((s,q)=>s+q.reduce((a,b)=>a+b,0),0);out.flip={none:sum(M.send(w,{fine:true})),fine:sum(M.send(w,{fine:true,err:.01})),c0:sum(M.send(w,{bits:3})),c1:sum(M.send(w,{bits:3,err:.01}))}}
{const L={};const add=(k,v)=>{(L[k]=L[k]||[]).push(v)};for(const s of [4,1,2,3,5,6,7]){const w=M.monkey(s),go=(k,o,keep)=>add(k,Math.max(0,M.decode(w,M.send(w,o,s),{wait:o.wait||1,keep}).r2));
go('fine',{fine:true});for(const [a,b] of [[1,3],[1,2],[1,1],[2,3],[2,2],[2,1],[4,4],[6,4]])go(a*50+'/'+b,{wait:a,bits:b});for(const e of [1e-4,1e-3,1/300,.01,1/30]){go('fine '+e.toFixed(4),{fine:true,err:e});go('3b '+e.toFixed(4),{bits:3,err:e})}
for(const k of [64,48,32,24,16,8])go('best '+k,{bits:3},k);go('990',{wait:2,bits:3},33);add('spikes',P.mean(w.spikes.map((q)=>q.reduce((a,b)=>a+b,0)/w.n/M.DT)))}out.many={};out.mine={};for(const k in L){out.many[k]=P.mean(L[k]);out.mine[k]=L[k][0]}}
return JSON.stringify(out)}"""
d = send({"url": "primer/chips.html", "w": 900, "h": 700, "timeout": 110000, "boot": False, "js": JS}); assert d["r"] and not d["err"], d["err"]
r = d["r"]; r = json.loads(r if isinstance(r, str) else r[0]); bad = []; rng = np.random.default_rng(1)
def ok(name, cond, info=""): print(("ok   " if cond else "FAIL ") + name, info); bad.extend([] if cond else [name])

# the noise of an amplifier
UT = K.k * 310 / K.e; mine = lambda uw, hz: 1e6 * 4 * np.sqrt(4 * K.k * 310 * UT / (uw * 1e-6) * hz)
ok("noise from power, against scipy's constants", all(abs(h / mine(u, b) - 1) < 1e-6 and abs(p / u - 1) < 1e-9 for u, b, h, p in r["hiss"]))
ok("the classic amplifier: 16 µA, factor 4, 7.2 kHz give about 2.2 µV", abs(mine(16, 7200 * np.pi / 2) - 2.27) < .02, f"{mine(16, 7200 * np.pi / 2):.2f}"); ok("U_T is 27 mV at 37 °C", abs(UT * 1000 - 27) < .5, f"{UT * 1000:.1f}")
ok("four times the power, half the noise", abs(r["half"] - .5) < 1e-9)
# the filters, and spikes counted in noise that is made here
fs = 24414; gaps = []; near = []
for k, (lo, hi) in r["bands"].items():
    q = r["wire"][k]; H, L = signal.butter(1, lo, "high", fs=fs), signal.butter(1, hi, "low", fs=fs); f = np.linspace(1, fs / 2, 200001); g = np.abs(signal.freqz(*H, f, fs=fs)[1] * signal.freqz(*L, f, fs=fs)[1]) ** 4
    ok(f"width of the band {k}", abs(q["hz"] / integrate.trapezoid(g, f) - 1) < .02, f"{q['hz']:.0f} Hz"); both = lambda x: signal.filtfilt(*L, signal.filtfilt(*H, x)); shape = np.array(r["soft"]["w"]) / 100 * r["soft"]["uv"]
    n = 60 * fs; hum = both(signal.fftconvolve(rng.normal(size=n), shape)[:n]); scale = 9 / signal.filtfilt(*signal.butter(1, 10000, "low", fs=fs), signal.filtfilt(*signal.butter(1, 300, "high", fs=fs), signal.fftconvolve(rng.normal(size=n), shape)[:n])).std(); hum *= scale
    at = np.arange(2000, n - 2000, 600); clean = np.zeros(n); [clean.__setitem__(slice(i, i + 44), clean[i:i + 44] + shape) for i in at]; clean = both(clean); white = both(rng.normal(size=n) * np.sqrt(fs / 2)); near.append(abs(-clean.min() / q["soft"] - 1)); near.append(abs(hum.std() / q["hum"] - 1))
    for uw, h in q["hear"]:
        noise = hum + white * mine(uw, 1); cut = -4 * noise.std(); x = clean + noise; low = np.array([x[i + 7] for i in at]); share = (low < cut).mean(); gaps.append((k, uw, share, h["soft"]))
ok("height of the quiet spike and the hum in every band", max(near) < .06, f"off by {100 * max(near):.0f}% at most"); gap = max(abs(a - b) for _, _, a, b in gaps); ok("quiet spikes found, against counting them", gap < .05, f"largest difference {100 * gap:.0f} points: " + ", ".join(f"{k} {u}: {100 * a:.0f}/{100 * b:.0f}" for k, u, a, b in gaps))
ok("5.5 µW find 9 of 10, and with 0.3 µW the middle band wins", r["cheap"] > .895 and r["poor"][1] > 1.8 * r["poor"][0] and r["poor"][1] > 1.8 * r["poor"][2], str(np.round(r["poor"], 2)))
# power and heat
per, lim, each = {"brain": .029, "skull": 1 / 70, "chest": 2 / 378}, {"brain": 1, "skull": 1, "chest": 2}, {"raw": 300000, "bit": 1000, "count": 60, "answer": 0}; e = 0
for q, m in r["budget"]:
    n, bits = q["n"], q["n"] * each[q["send"]] + 320 * (q["send"] == "answer"); mw = n * (q["uw"] + 6.3 * (q["send"] == "answer")) / 1e3 + bits * q["pj"] * 1e-12 * 1e3; T = lambda n: per[q["place"]] * (n * (q["uw"] + 6.3 * (q["send"] == "answer")) / 1e3 + (n * each[q["send"]] + 320 * (q["send"] == "answer")) * q["pj"] * 1e-9)
    e = max(e, abs(m["mw"] / mw - 1), abs(m["warm"] / (mw * per[q["place"]]) - 1)); e = max(e, 0 if T(m["fits"]) <= lim[q["place"]] * (1 + 1e-9) < T(m["fits"] + 1) else 9)
ok("power, warming and the number of electrodes that fit", e < 1e-9, f"{e:.0e}")
# the decoder, written again
w = r["monkey"]; n, V, S = w["n"], np.array(w["v"]), np.array([[ord(c) - 48 for c in q] for q in w["s"]], float)
def sent(wait, bits, fine): return S if fine else np.where((b := (np.arange(n) + 1) // wait - 1) >= 0, np.minimum(S[:, :n // wait * wait].reshape(96, -1, wait).sum(2), 2 ** bits - 1)[:, b], 0) / wait
def decode(Y, wait, keep):
    cut = int(n * .75); shift = math.floor((.125 + .025 - (wait * .05 / 2 + (wait - 1) * .05 / 2)) / .05 + .5); lo, hi = max(0, -shift), min(cut, n - max(0, shift)); v = V[:, lo + shift:hi + shift]; A = np.vstack([v, np.ones(hi - lo)]).T
    h, *_ = np.linalg.lstsq(A, Y[:, lo:hi].T, rcond=None); res = np.maximum(1e-4, ((Y[:, lo:hi].T - A @ h) ** 2).mean(0)); say = (h[:2] ** 2).sum(0) / res; use = np.argsort(-say, kind="stable")[:keep]; z = (h[:2, use] / res[use]) @ (Y[use] - Y[use, lo:hi].mean(1, keepdims=True))
    F = np.vstack([np.pad(z, ((0, 0), (l, 0)))[:, :n] for l in range(10)] + [np.ones((1, n))]).T; G = F[10:cut].T @ F[10:cut]; W = np.linalg.solve(G + np.diag(np.diag(G) * 1e-4 + 1e-9), F[10:cut].T @ V[:, 10:cut].T); e = V[:, cut:].T - F[cut:] @ W; return 1 - (e ** 2).sum() / ((V[:, cut:].T - V[:, cut:].T.mean(0)) ** 2).sum()
two = [(q["r2"], decode(sent(q["wait"], q["bits"], q["fine"]), q["wait"], q["keep"])) for q in r["runs"]]; gap = max(abs(a - b) for a, b in two); ok("the decoder, against numpy", gap < 2e-3, f"{gap:.0e}: " + " ".join(f"{a:.2f}" for a, _ in two))
ok("bits per second", [round(q["rate"], 2) for q in r["runs"]] == [1000, 60, 20, 30, 20, 13.33, 1000]); q = r["flip"]; want = q["none"] + .01 * (50 * 96 * n - 2 * q["none"]); ok("wrong bits, one per millisecond", abs(q["fine"] / want - 1) < .01, f"{q['fine']:.0f}, {want:.0f} expected")
C = np.minimum(S, 7).astype(int); want = sum((np.where(C >> k & 1, .99, .01) * 2 ** k).sum() for k in range(3)); ok("wrong bits in the counts", abs(q["c1"] / want - 1) < .01 and q["c0"] == C.sum(), f"{q['c1']:.0f}, {want:.0f} expected")
LAB = {"fine": .57, "50/3": .57, "50/2": .55, "50/1": .40, "100/3": .55, "100/2": .46, "100/1": .22, "200/4": .46, "300/4": .29, "fine 0.0001": .57, "fine 0.0010": .55, "fine 0.0033": .52, "fine 0.0100": .43, "fine 0.0333": .27, "3b 0.0001": .57, "3b 0.0010": .56, "3b 0.0033": .55, "3b 0.0100": .51, "3b 0.0333": .38, "best 64": .56, "best 48": .55, "best 32": .54, "best 24": .51, "best 16": .47, "best 8": .38, "990": .52}
for who, far in (("mine", .055), ("many", .07)): off = {k: r[who][k] - v for k, v in LAB.items()}; rough = off.pop("100/1"); ok("the monkey in the bench lands within 0.05 of the lab, except for one bit every 100 ms" if who == "mine" else "so do seven others on average, within 0.07", max(map(abs, off.values())) < far and .07 < rough < .15, f"largest {max(off.values(), key=abs):+.3f}, one bit every 100 ms {rough:+.2f}")
s = np.array(w["go"]) / 420; ok("a new target every 1.2 seconds, 8 or 9 spikes per second", abs(1 / s - 1.2) < .06 and 7.4 < r["many"]["spikes"] < 9.4, f"{1 / s:.2f} s, {r['many']['spikes']:.1f}")
# the field of a loop, added up from 2,000 pieces of wire
def field(rad, depth): a = np.linspace(0, 2 * np.pi, 2001)[:-1]; p = np.c_[rad * np.cos(a), rad * np.sin(a), 0 * a]; dl = np.c_[-rad * np.sin(a), rad * np.cos(a), 0 * a] * (a[1] - a[0]); R = np.array([0, 0, -depth]) - p; return abs(np.cross(dl, R)[:, 2] / (R ** 2).sum(1) ** 1.5).sum()
best = [optimize.minimize_scalar(lambda x: -field(x, dd), bounds=(1, 200), method="bounded").x for dd in (10., 20.)]; ok("the best loop: 28 mm across for 10 mm, radius 28 mm for 20 mm, and half the field", np.allclose(best, [14.14, 28.28], atol=.01) and abs(field(best[1], 20) / field(best[0], 10) - .5) < 1e-6, str(np.round(best, 2)))
ok("field of a loop, the formula", abs(field(7, 10) / field(20, 10) - (49 / 149 ** 1.5) / (400 / 500 ** 1.5)) < 1e-9)
# the lab's functions
src = (pathlib.Path(__file__).resolve().parents[2] / "assets/labs/chips.py").read_text().split("\nspikes, names, speed = load")[0]; sys.modules.setdefault("h5py", types.ModuleType("h5py")); lab = {}; sys.argv = sys.argv[:1]; exec(compile(src, "chips.py", "exec"), lab)
x = rng.random((3, 1200)) < .02; ok("the lab's counts", (lab["counts"](x, 100) == [[q[i:i + 100].sum() for i in range(0, 1200, 100)] for q in x]).all()); y = np.arange(1, 7)[None]; ok("the lab's counts arrive late", lab["arrive"](y, 100)[0].tolist() == [0, .5, .5, 1, 1, 1.5, 1.5, 2, 2, 2.5, 2.5, 3] and lab["arrive"](y, 50)[0].tolist() == y[0].tolist())
X = rng.poisson(2, (12, 3003)).astype(float); lab["speed"] = (rng.normal(size=(2, 12)) @ np.roll(X, 2, 1)) * 5 + rng.normal(0, 30, (2, 3003)); F = np.concatenate([np.pad(X, ((0, 0), (l, 0)))[:, :3003] for l in range(10)]).T; Y = lab["speed"].T; G = np.zeros_like(Y)
for a, b in KFold(10).split(F): G[b] = Ridge(alpha=1000).fit(F[a], Y[a]).predict(F[b])
ok("the lab's score, against scikit-learn", abs(lab["score"](X) - (1 - ((Y - G) ** 2).sum() / ((Y - Y.mean(0)) ** 2).sum())) < 1e-6, f"{lab['score'](X):.3f}"); lab["rng"] = np.random.default_rng(3); z = lab["flip"](np.zeros((400, 5000), int), 3, .01); ok("the lab's wrong bits", all(abs((z >> k & 1).mean() - .01) < 3e-4 for k in range(3)))
# the numbers in the text
T = {"46 million bits per second": (192 * 20000 * 12 / 1e6, 46, .2), "34 mW for a degree": (1 / .029, 34, .6), "307 million": (1024 * 300000 / 1e6, 307, .5), "2.1 nJ a bit in 2009": (8 * .09 / 345.6e3 * 1e6, 2.1, .05), "645 mW": (307.2e6 * 2.1e-9 * 1e3, 645, .5), "nearly 20 times": (645 * .029, 19, .5), "23 µW per electrode": (6000 / 256, 23, .5),
     "358 and 244 µW": (550e3 / 1536 + 750e3 / 3072, 602, 1), "64 mW by the equation": (64 * .029, 1.9, .05), "44 mW per square centimeter": (64 / 1.44, 44, .5), "the 2025 radio carries 1,024 electrodes": (1024 * 8475 * 10 / 1e6, 87, 1), "10.1 µV": (math.hypot(9, 4.5), 10.1, .05), "9.3 µV": (math.hypot(9, 2.25), 9.3, .05), "8% less": (100 - 100 * math.hypot(9, 2.25) / math.hypot(9, 4.5), 8, .5),
     "a battery a day": (33.6 * 24 / 3.7, 218, 1), "46 years": (7 * math.log2(100), 46, .6), "91% of the score": (100 * .52 / .57, 91, .5), "46,000 times less": (46.08e6 / 990, 46545, 10), "6.3 µW per electrode for the decoder": (588 / 93, 6.3, .05)}
for k, (a, b, t) in T.items(): ok(f"in the text: {k}", abs(a - b) <= t, f"{a:.4g}")
print("\nall agree" if not bad else f"\n{len(bad)} to look at: {bad}")
