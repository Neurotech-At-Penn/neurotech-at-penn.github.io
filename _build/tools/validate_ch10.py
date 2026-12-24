#!/usr/bin/env python3
"""Chapter 10 against SciPy. Needs the browser service.   python _build/tools/validate_ch10.py"""
import pathlib, sys
import numpy as np
from scipy import stats
sys.path.insert(0, str(pathlib.Path(__file__).resolve().parent))
from b import send
def ask(js):
    r = send({"url": "primer/people.html", "boot": False, "timeout": 60000, "js": "()=>{const P=Primer,M=P.models;" + js + "}"})
    if r["err"]: print("page errors:", r["err"])
    return r["r"][0]
line = lambda good, t: print(("ok   " if good else "FAIL ") + t, flush=True)
R = np.random.default_rng(0); X = [(R.normal(size=n).round(6), R.normal(m, size=n).round(6)) for n, m in ((8, .2), (15, .9), (40, .5), (100, 0), (100, 1.5))]
a = ask("return " + str([[list(map(float, u)), list(map(float, v))] for u, v in X]) + ".map(([a,b])=>{const S=u=>[u.length,P.sum(u),P.sum(u.map(v=>v*v))],q=M.ttest(...S(a),...S(b));return [q.p,q.d]})")
line(max(abs(p / stats.ttest_ind(v, u).pvalue - 1) for (u, v), (p, d) in zip(X, a)) < 1e-6, "t-test p-values equal scipy.stats.ttest_ind for five data sets")
for d, n in ((0, 15), (.5, 65), (.3, 15), (.8, 30)):
    f = np.mean(ask(f"return [1,2,3,4,5,6,7,8].map(s=>M.studies({{d:{d},n:{n},peek:false,many:false,drop:false,seed:s*17}}).filter(q=>q.p<.05).length/1000)")); t = stats.t.ppf(.975, 2 * n - 2); nc = d * np.sqrt(n / 2); w = stats.nct.sf(t, 2 * n - 2, nc) + stats.nct.cdf(-t, 2 * n - 2, nc) if d else .05
    line(abs(f - w) < .015, f"effect {d}, {n} per group: {f:.3f} of 8,000 studies significant, theory {w:.3f}")
def habits(n, N=8000): # peek + three measures, written independently
    c = R.normal(size=(2, N, n, 1)); y = np.sqrt(.5) * (c + R.normal(size=(2, N, n, 3))); hit = np.zeros(N, bool)
    for m in [k for k in range(10, n, 5)] + [n]: hit |= (stats.ttest_ind(y[0, :, :m], y[1, :, :m], axis=1).pvalue < .05).any(1)
    return hit.mean()
f = np.mean(ask("return [1,2,3,4,5,6,7,8].map(s=>M.studies({d:0,n:30,peek:true,many:true,drop:false,seed:s*17}).filter(q=>q.p<.05).length/1000)")); w = habits(30); line(abs(f - w) < .02, f"no effect, peeking and three measures, 30 per group: page {f:.3f}, NumPy {w:.3f}")
