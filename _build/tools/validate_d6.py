"""validate_d6.py: checks the models of chapter D6 (light) against separate implementations. Needs the browser service (browserd.py).
movie: photons counted one by one with numpy. unglow: scipy's nonnegative least squares, the optimality conditions, and the lab's own code. whose: numpy. Also the numbers in the text
"""
import sys, json, importlib.util, pathlib; sys.path.insert(0, __file__.rsplit("/", 1)[0])
import numpy as np
from scipy import optimize, stats
from b import send

JS = r"""()=>{const P=window.Primer,M=P.models,R=(a)=>Array.from(a),out={dyes:M.DYES};
out.light=[[150,60,.2],[1,20,.2],[1000,20,.2],[1000,40,.2],[1000,20,.4]].map((q)=>M.light(...q));out.warm=[[100,1],[250,30000],[450,1e6]].map(([p,n])=>M.warm(p,n));
out.pulse=Object.keys(M.DYES).map((k)=>{const o=M.shape(M.DYES[k]);return {k,area:o.area,y:P.range(40000,(i)=>o.at(i/1e4))}});
out.find=[];for(const k of Object.keys(M.DYES))for(const F of [30,190,1100,6000])out.find.push({k,F,d:M.stands(M.DYES[k],F),p:M.found(M.stands(M.DYES[k],F))});out.known=[2,4].map((v)=>M.found(v));
out.back=[];for(const [k,fr,half,lam,sd] of [['s8',30,.15,.5,.25],['s8',30,.05,0,.25],['s6',30,.36,1.5,.4],['s8',90,.6,.5,.4],['f8',60,.04,.2,.5]]){const d=M.DYES[k],q=P.rng(9),at=[.3,.9,.95,1.6,2.2],y=M.glow(at,d,fr,3).map((v)=>v+sd*q.n()),g=Math.exp(-Math.LN2/(fr*half)),o=M.unglow(y,g,lam),j=M.judge(o.s,at,fr);out.back.push({y:R(y),g,lam,c:R(o.c),s:R(o.s),at,fr,j:{total:j.total,made:j.made,near:R(j.near),missed:j.missed}})}
{const SET=[.5,1.35,1.75,2.55,2.62,2.7,2.78,3.75,4.5,4.95];out.ten=['s8','s6'].map((k)=>{const d=M.DYES[k],sd=Math.sqrt(30/10**3.4)/d.a;return P.mean(P.range(150,(s)=>{const q=P.rng(900+s),y=M.glow(SET,d,30,6).map((v)=>v+sd*Math.sqrt(1+d.a*v)*q.n());return M.judge(M.unglow(y,Math.exp(-Math.LN2/(30*d.half)),.5).s,SET,30).total}))});out.two=['s6','s8'].map((k)=>Math.max(...M.glow([.2,.2],M.DYES[k],1000,3)))}
{const W=M.world(5),at=[[.36,.52],[.5,.45]];out.fog={fog:W.fog.map(R),noise:W.noise.map(R),patch:M.PATCH,at,spikes:{own:W.own,pair:W.pair},runs:[[.7,0,0],[.7,.7,0],[.7,1.2,0],[.7,.7,1],[.3,.5,1]].map(([leak,cut,pair])=>{const o=M.look(W,at,{leak,cut,pair:!!pair});return {leak,cut,pair,own:o.own.map(R),r:o.r,truth:o.truth,alike:o.alike}})}
out.many=[[.7,0],[.7,.7],[.7,1.2],[0,0]].map(([leak,cut])=>[0,1].map((pair)=>P.mean(P.range(40,(s)=>M.look(M.world(s+1),at,{leak,cut,pair}).r))));out.true=[0,1].map((pair)=>P.mean(P.range(40,(s)=>M.look(M.world(s+1),at,{leak:0,cut:0,pair}).truth)))}
return JSON.stringify(out)}"""
d = send({"url": "primer/light.html", "w": 900, "h": 700, "timeout": 110000, "boot": False, "js": JS}); assert d["r"] and not d["err"], d["err"]
r = d["r"]; r = json.loads(r if isinstance(r, str) else r[0]); bad = []; rng = np.random.default_rng(1); D = r["dyes"]
def ok(name, cond, info=""): print(("ok   " if cond else "FAIL ") + name, info); bad.extend([] if cond else [name])

# light and heat
F = r["light"]; ok("150 cells at 60 mW are as noisy as the public data (0.94)", abs(100 / np.sqrt(F[0]) - .94) < .005, f"{100 / np.sqrt(F[0]):.3f}% per root hertz"); ok("shared by 1,000, squared power, two scattering lengths", abs(F[1] / F[2] - 1000) < 1e-6 and abs(F[3] / F[2] - 4) < 1e-9 and abs(F[2] / F[4] - np.e ** 2) < 1e-6, f"depth costs a factor {F[2] / F[4]:.1f} every 0.2 mm")
ok("heat: 1.8 °C at 100 mW, 4.5 at 250, about 1 for the million", np.allclose(r["warm"], [1.8, 4.5, 1.0], atol=.02), str(np.round(r["warm"], 2)))
# one spike: peak, half-time, area
for q in r["pulse"]:
    y = np.array(q["y"]); p = y.argmax(); h = (np.argmax(y[p:] < .5)) / 1e4; a = (y ** 2).sum() / 1e4; ok(f"one spike of {q['k']}", abs(y.max() - 1) < 1e-4 and abs(h - D[q["k"]]["half"]) < .006 and abs(a - q["area"]) < 2e-3, f"half gone after {h:.3f} s, area {a:.4f}")
# spikes found: photons one by one, the best filter, spikes that differ by 20%, 1 false alarm in 100
T = 3.; fr = 200; t = (np.arange(int(T * fr)) + .5) / fr; e = []
for q in r["find"]:
    k = [z for z in r["pulse"] if z["k"] == q["k"]][0]; one = np.interp(t, np.arange(len(k["y"])) / 1e4, k["y"]); n = 6000; lam = q["F"] / fr; a = D[q["k"]]["a"]
    quiet = rng.poisson(lam, (40000, len(t))) @ one; line = np.quantile(quiet, .99); yes = rng.poisson(lam * (1 + a * np.maximum(0, 1 + .2 * rng.normal(size=(n, 1))) * one)) @ one; e.append((q["k"], q["F"], (yes > line).mean(), q["p"]))
gap = max(abs(a - b) for _, _, a, b in e); ok("spikes found, against counted photons", gap < .06, f"largest difference {100 * gap:.0f} points: " + ", ".join(f"{k} {F}: {100 * a:.0f}/{100 * b:.0f}" for k, F, a, b in e))
ok("d' = 4 is found nine times in ten, d' = 2 four times", abs(r["known"][1] - .9) < .015 and abs(r["known"][0] - .4) < .03, str(np.round(r["known"], 2)))
# deconvolution: the exact optimum?
spec = importlib.util.spec_from_file_location("light", pathlib.Path(__file__).resolve().parents[2] / "assets/labs/light.py"); lab = importlib.util.module_from_spec(spec); spec.loader.exec_module(lab); e = [0, 0, 0, 0]
for q in r["back"]:
    y, s, c, g, lam = np.array(q["y"]), np.array(q["s"]), np.array(q["c"]), q["g"], q["lam"]; n = len(y); G = np.tril(g ** np.maximum(np.subtract.outer(np.arange(n), np.arange(n)), 0)); e[0] = max(e[0], abs(G @ s - c).max()); w = G.T @ (G @ s - y) + lam; e[1] = max(e[1], -w.min(), abs(w[s > 0]).max())
    x = optimize.nnls(G, np.linalg.lstsq(G.T, G.T @ y - lam, rcond=None)[0], maxiter=20000)[0]; e[2] = max(e[2], abs(x - s).max()); e[3] = max(e[3], abs(lab.unglow(y.copy(), g, lam)[1:] - s[1:]).max())
    late = max(.06, 2 / q["fr"]) + .5 / q["fr"]; near = np.zeros(len(q["at"])); made = 0
    for i in np.flatnonzero(s):
        u = (i + .5) / q["fr"] - np.array(q["at"]); fit = np.flatnonzero((u >= 0) & (u < late)); early = np.flatnonzero((u < 0) & (u > -1 / q["fr"]))
        if len(fit): near[fit[-1]] += s[i]
        elif len(early): near[early[0]] += s[i]
        else: made += s[i]
    ok(f"reports sorted by hand ({len(y)} pictures)", np.allclose(near, q["j"]["near"]) and abs(made - q["j"]["made"]) < 1e-9 and (near < .35).sum() == q["j"]["missed"], f"{q['j']['total']:.1f} reported, {made:.1f} out of thin air, {q['j']['missed']} missed")
ok("spikes explain the glow", e[0] < 1e-8, f"{e[0]:.0e}"); ok("nothing better exists (optimality conditions)", e[1] < 1e-7, f"{e[1]:.0e}"); ok("against scipy's nonnegative least squares", e[2] < 1e-6, f"{e[2]:.0e}"); ok("against the lab's version", e[3] < 1e-9, f"{e[3]:.0e}")
ok("ten spikes come back as about nine (jGCaMP8s) and 19 (GCaMP6s)", abs(r["ten"][0] - 9) < .5 and abs(r["ten"][1] - 19) < .8, str(np.round(r["ten"], 1))); ok("two spikes at once glow 2.7 and 2 times as much", np.allclose(r["two"], [2.7, 2], atol=.02), str(np.round(r["two"], 2)))
# the fog
z = r["fog"]; fog, noise, pa = np.array(z["fog"]), np.array(z["noise"]), np.array(z["patch"]); w = np.exp(-((np.array(z["at"])[:, None] - pa) ** 2).sum(2) / (2 * .17 ** 2)); w /= np.sqrt((w ** 2).sum(1, keepdims=True)); f = .62 * w @ fog; e = 0
for q in z["runs"]:
    seen = np.array(q["own"]) + q["leak"] * f - q["cut"] * (f + .12 * noise[2:]) + .08 * noise[:2]; e = max(e, abs(np.corrcoef(seen)[0, 1] - q["r"]), abs(np.corrcoef(q["own"])[0, 1] - q["truth"]), abs(np.corrcoef(f)[0, 1] - q["alike"]))
ok("correlations in the fog", e < 1e-9, f"{e:.0e}"); a, p = z["spikes"]["pair"]; both = len(set(a) & set(p)); ok("cells that work together share about two thirds of their spikes", .5 < 2 * both / (len(a) + len(p)) < .82, f"{200 * both / (len(a) + len(p)):.0f}% in this recording")
m = np.array(r["many"]); ok("average of 40 recordings: the leak makes friends, the right amount unmakes them, too much makes new ones", m[0, 0] > .4 and abs(m[1, 0]) < .05 and m[2, 0] > .25, str(np.round(m[:3, 0], 2))); ok("cells that do work together stay related at the right amount", m[1, 1] > .45, f"{m[1, 1]:.2f}, truly {r['true'][1]:.2f}")
# the lab's parts on made-up recordings
s = np.array([5., 7., 7.03, 9.5, 9.52, 9.56, 20., 20.05, 20.5, 40.]); b = lab.bursts(s); ok("the lab's bursts", b.tolist() == [[5., 1.], [7., 2.], [9.5, 3.], [40., 1.]], str(b.tolist()))
tt = np.arange(0, 60, 1 / 30); m = lab.silence(tt, s); ok("the lab's silence", all(not ((s > x - 1.8 + 1e-9) & (s < x + 1 - 1e-9)).any() for x in m) and len(m) > 40, f"{len(m)} moments")
shape = np.where(np.arange(39) < 9, 0, .5 ** ((np.arange(39) - 9) / 30 / .15)); n = 4000; sd = .6; x = lab.found(shape + sd * rng.normal(size=(n, 39)), sd * rng.normal(size=(20000, 39))); u = shape - shape.mean(); want = stats.norm.cdf(np.sqrt((u ** 2).sum()) / sd - 2.3263); ok("the lab's count of found spikes", abs(x - want) < .03, f"{100 * x:.1f}%, formula {100 * want:.1f}%")
y = .02 * rng.normal(size=20000) * np.sqrt(30); ok("the lab's noise", abs(lab.noise(y, 30) / .02 - .954) < .03, f"{lab.noise(y, 30) / .02:.3f} of the true one (0.954 expected)")
print("\nall agree" if not bad else f"\n{len(bad)} to look at: {bad}")
