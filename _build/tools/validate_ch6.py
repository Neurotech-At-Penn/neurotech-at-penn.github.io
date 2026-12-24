#!/usr/bin/env python3
"""Chapter 6 against NumPy, SciPy and scikit-learn. Needs the browser service (see specs/engine.md).
    python _build/tools/validate_ch6.py"""
import pathlib, sys
import numpy as np
from scipy.stats import norm
from sklearn.decomposition import PCA
from sklearn.discriminant_analysis import LinearDiscriminantAnalysis
from sklearn.feature_selection import SelectKBest, f_classif
from sklearn.model_selection import KFold, cross_val_score
from sklearn.neighbors import KNeighborsClassifier, NearestCentroid
from sklearn.pipeline import make_pipeline
sys.path.insert(0, str(pathlib.Path(__file__).resolve().parent))
from b import send
ok = lambda name, err, tol: print(f"{'ok  ' if err < tol else 'FAIL'} {name}: {err:.2g}")
def ask(js):
    r = send({"url": "primer/machine-learning.html", "boot": False, "timeout": 60000, "js": "()=>{const P=Primer,M=P.models;" + js + "}"})
    if r["err"]: print("page errors:", r["err"])
    return r["r"][0]
mu = "[[-.55,.55],[.55,-.55]]"
a = ask(f"const t=M.trials(80,{mu},P.rng(5)),l=M.lda(t),g=[]; for(let i=-4;i<=4;i+=.5) for(let j=-4;j<=4;j+=.5) g.push([i,j]); return {{X:t.X,y:t.y,w:l.w,b:l.b,g,k:[1,7,21].map(k=>{{const m=M.knn(t,k); return g.map(v=>m.f(v[0],v[1])>0?1:0)}}),phi:[-3,-1,0,.5,2.2].map(M.phi),big:M.acc(M.lda(M.trials(40000,{mu},P.rng(8))).f,M.trials(40000,{mu},P.rng(9)))}}")
X, y, g = np.array(a["X"]), np.array(a["y"]), np.array(a["g"])
L = LinearDiscriminantAnalysis(solver="lsqr").fit(X, y); w, b = np.array(a["w"]), a["b"]
c = np.linalg.norm(w) / np.linalg.norm(L.coef_[0])      # scikit-learn divides the covariance by n, the page by n - 2, so only the scale differs
ok("LDA boundary, direction and offset", max(np.abs(w - c * L.coef_[0]).max(), abs(b - c * L.intercept_[0])), 1e-8)
for k, p in zip((1, 7, 21), a["k"]): ok(f"nearest neighbors, k = {k}: share of the map that differs", np.mean(KNeighborsClassifier(k).fit(X, y).predict(g) != np.array(p)), 0.005)
ok("normal distribution function", np.abs(norm.cdf([-3, -1, 0, .5, 2.2]) - a["phi"]).max(), 1e-6)
d = np.array([1.1, -1.1]); best = norm.cdf(np.sqrt(d @ np.linalg.inv([[1, .5], [.5, 1]]) @ d) / 2); print(f"     best possible {best:.4f}, LDA with 40,000 trials {a['big']:.4f}"); ok("LDA reaches the best possible", abs(best - a["big"]), 0.006)
R = np.random.default_rng(0)
for n, F in ((40, 1000), (100, 500)):
    m = ask(f"const r=P.rng(11),o=[[],[]]; for(let i=0;i<40;i++) [true,false].forEach((l,k)=>o[k].push(M.fakeStudy(r,{n},{F},l))); return o")
    sk = [[], []]
    for _ in range(40):
        Z, t = R.normal(size=(n, F)), R.permutation(np.arange(n) % 2); cv = KFold(5, shuffle=True, random_state=0); nc = NearestCentroid(); pick = SelectKBest(f_classif, k=10)
        sk[0].append(cross_val_score(nc, pick.fit_transform(Z, t), t, cv=cv).mean()); sk[1].append(cross_val_score(make_pipeline(pick, nc), Z, t, cv=cv).mean())
    for name, p, q in zip(("leaky", "honest"), m, sk): print(f"{'ok  ' if abs(np.mean(p) - np.mean(q)) < 0.03 else 'FAIL'} {n} trials, {F} features, {name}: page {np.mean(p):.1%}, scikit-learn {np.mean(q):.1%}")
k = ask("const o=[]; for(const [N,nz,q] of [[24,1,1e-7],[24,1,.03],[10,2,10],[60,.3,100]]){const D=M.cells(N,nz),K=M.kalman(D,q); o.push({C:D.C,Y:D.Y,X:D.X,nz,q,x:K.x,cov:K.cov,raw:M.raw(D)})} return {o,pq:M.KF.pq,dt:M.KF.dt}")
for D in k["o"]:
    C, Y, q = np.array(D["C"]), np.array(D["Y"]), D["q"]; A = np.eye(4); A[0, 2] = A[1, 3] = k["dt"]; W = np.diag([k["pq"] * q] * 2 + [q] * 2); S = np.eye(len(C)) * D["nz"] ** 2
    x, V, out, cov = np.array(D["X"][0]), np.eye(4) * .01, [], []
    for t, v in enumerate(Y):                             # textbook gain form, not the information form the page uses
        if t: x, V = A @ x, A @ V @ A.T + W
        K = V @ C.T @ np.linalg.inv(C @ V @ C.T + S); x = x + K @ (v - C @ x); V = (np.eye(4) - K @ C) @ V; out.append(x); cov.append([V[0, 0], V[0, 1], V[1, 1]])
    ok(f"Kalman filter, {len(C)} neurons, noise {D['nz']}, q = {q}", max(np.abs(np.array(out) - D["x"]).max(), np.abs(np.array(cov) - D["cov"]).max()), 1e-6); ok("  raw least squares", np.abs(np.linalg.lstsq(C, Y.T, rcond=None)[0].T - np.array(D["raw"])).max(), 1e-5)
m = ask("const D=M.population({trials:60}),Q=M.pca(D.rows); return {X:D.rows,v:Q.values.slice(0,12),t:P.sum(Q.values),z:D.rows.map(x=>[0,1,2].map(k=>Q.score(x,k)))}")
p = PCA().fit(np.array(m["X"])); Z = p.transform(np.array(m["X"]))[:, :3]
ok("PCA, share of variance", np.abs(p.explained_variance_ratio_[:12] - np.array(m["v"]) / m["t"]).max(), 1e-9); ok("PCA, scores (up to sign)", np.abs(np.abs(Z) - np.abs(np.array(m["z"]))).max(), 1e-6)
