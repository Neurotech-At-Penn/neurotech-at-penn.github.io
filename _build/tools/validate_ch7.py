#!/usr/bin/env python3
"""Chapter 7 against NumPy and scikit-learn. Needs the browser service.   python _build/tools/validate_ch7.py"""
import pathlib, sys
import numpy as np
from sklearn.cross_decomposition import CCA
sys.path.insert(0, str(pathlib.Path(__file__).resolve().parent))
from b import send
ok = lambda name, err, tol: print(f"{'ok  ' if err < tol else 'FAIL'} {name}: {err:.2g}")
def ask(js):
    r = send({"url": "primer/bci.html", "boot": False, "timeout": 60000, "js": "()=>{const P=Primer,M=P.models;" + js + "}"})
    if r["err"]: print("page errors:", r["err"])
    return r["r"][0]
R = np.random.default_rng(0); n = 20000
for d, k in ((1, 1), (1, 5), (.6, 10), (2, 2)):          # speller: simulate every flash, add log-likelihood ratios, pick the best cell
    s = R.normal(size=(n, k, 12)); s[:, :, 0] += d; s[:, :, 6] += d; L = (d * s - d * d / 2).sum(1); mc = np.mean((L[:, :6].argmax(1) == 0) & (L[:, 6:].argmax(1) == 0)); f = ask(f"return M.spellAcc({d},{k})")
    print(f"{'ok  ' if abs(mc - f) < .012 else 'FAIL'} speller, d = {d}, {k} rounds: formula {f:.3f}, {n} simulated letters {mc:.3f}")
D = ask("const o=[]; for(const [f,T] of [[10,1],[13,2]]){const X=M.ssvep(P.rng(4),f,T,1.5); o.push({X:X.map(x=>Array.from(x)),r:[8,10,13].map(q=>M.cca(X,q))})} return o")
for q in D:
    X = np.array(q["X"]).T; t = np.arange(len(X)) / 250; e = []
    for f, r in zip((8, 10, 13), q["r"]): Y = np.column_stack([g(2 * np.pi * h * f * t) for h in (1, 2) for g in (np.sin, np.cos)]); a, b = CCA(1, scale=False, max_iter=5000, tol=1e-12).fit_transform(X, Y); e.append(abs(np.corrcoef(a[:, 0], b[:, 0])[0, 1] - r))
    ok(f"canonical correlation, {len(X)} samples", max(e), 1e-4)
c = ask("const K=new M.Cursor(40); const o={th:K.th,b:K.b,m:K.m,D:K.D}; K.kill(1/5); K.fit(i=>!K.dead[i]); o.dead=K.dead; o.D2=K.D; return o")
th, bb, m = map(np.array, (c["th"], c["b"], c["m"])); H = np.column_stack([m * np.cos(th), m * np.sin(th)])
for name, D, keep in (("all neurons", c["D"], np.ones(40, bool)), ("after recalibration", c["D2"], ~np.array(c["dead"]))): W = np.diag(1 / bb[keep]); G = np.linalg.solve(H[keep].T @ W @ H[keep], H[keep].T @ W); ok(f"cursor decoder equals weighted least squares, {name}", np.abs(np.array(D)[keep] - G.T).max(), 1e-6)
ok("information transfer rate, 36 keys at 100%", abs(ask("return M.itr(36,1)") - 5.169925), 1e-6); ok("  36 keys at 50%", abs(ask("return M.itr(36,.5)") - 1.605283), 1e-5)
