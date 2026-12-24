"""validate_d5.py: checks the models of chapter D5 (states) against separate implementations. Needs the browser service (browserd.py).
ramp: averages by integration, probabilities with scipy.stats. hmm: every path of a short chain counted one by one, and a log-space version. flow: numpy.linalg. Also the numbers in the text, and the lab's own listen()
"""
import sys, json, itertools, pathlib; sys.path.insert(0, __file__.rsplit("/", 1)[0])
import numpy as np
from scipy import stats, special
from b import send

JS = r"""()=>{const P=window.Primer,M=P.models,R=(a)=>Array.from(a),out={};
out.mean=['ramp','jump','climb'].map((k)=>{const S=M.trials(k,5,{cells:40,n:6000});return P.range(100,(i)=>P.mean(S.map((s)=>(s.a[i]+s.b[i])/(40*M.BIN))))});
out.cmp=['ramp','jump','climb'].flatMap((k)=>[1,6].flatMap((c)=>M.trials(k,9,{cells:c,n:6}).map((s)=>{const x=s.a.map((q,i)=>q+s.b[i]);return {x,c,at:M.find(x,c),vs:M.versus(x,c)}})));
out.step=[1,20].map((c)=>['ramp','climb','jump'].map((k)=>{const S=M.trials(k,53,{cells:c}),by=S.map((s)=>M.find(s.a,s.fa));return [M.share(M.line(S,'a',by)),c>1?M.share(M.line(S,'b',by)):null,S.reduce((q,s)=>q+M.versus(s.a.map((v,i)=>v+s.b[i]),c),0)/Math.LN10]}));
{const tr=M.taste('states',11),h=M.round(M.round(M.start(tr,3,7),tr),tr),q=M.listen(h,tr[0].x);out.hmm={x:R(tr[0].x),L:h.L,A:h.A,p:h.p,g:q.g,ll:q.ll};const N=M.CELLS,T=M.LEN;M.LEN=6;const s=M.listen(h,tr[0].x.slice(0,6*N));out.short={g:s.g,ll:s.ll};M.LEN=T;let k=M.start(tr,4,3),v=[];for(let i=0;i<25;i++){k=M.round(k,tr);v.push(k.score)}out.climb=v;const m=M.round(k,tr);out.next={before:{L:k.L,A:k.A,p:k.p},after:{L:m.L,A:m.A,p:m.p},all:tr.map((d)=>R(d.x)),mu:k.mu}}
out.scan=['states','smooth'].map((w)=>[21,31].map((sd)=>{const tr=M.taste(w,sd),te=M.taste(w,sd+1);let best,v=[];for(let K=1;K<=8;K++){best=null;for(let s=0;s<3;s++){const h=M.settle(M.start(tr,K,100*K+s),tr);if(!best||h.score>best.score)best=h}v.push(M.total(best,te));if(w==='smooth'&&K===6){let u=0,n=0;te.forEach((d)=>M.listen(best,d.x).g.forEach((g)=>{u+=Math.max(...g);n++}));out.sure=u/n}}return v}));
out.rules=[[2,.4],[3.5,.2],[.7,3],[0,10]].map(([f,tau])=>{const A=M.rule(f,tau),Y=M.record(M.paths(A),5,3);return {f,tau,A,roots:M.roots(A),Y,fit:M.fit(Y),froots:M.roots(M.fit(Y)),carry:[.05,.1,.5].map((t)=>M.carry(f,tau,[.6,-.4],t))}});
out.shrink=[2,5,20,100].map((n)=>{const A=M.rule(2,.4),Y=M.paths(A);return [n,P.mean(P.range(200,(s)=>Math.hypot(...M.roots(M.fit(M.record(Y,n,s+1)))[0]))),P.mean(P.range(200,(s)=>M.hz(M.roots(M.fit(M.record(Y,n,s+1)))[0])))]});out.paths=M.paths(M.rule(2,.4));out.noise=M.NOISE;return JSON.stringify(out)}"""
d = send({"url": "primer/states.html", "w": 900, "h": 700, "timeout": 110000, "boot": False, "js": JS}); assert d["r"] and not d["err"], d["err"]
r = d["r"]; r = json.loads(r if isinstance(r, str) else r[0]); bad = []
def ok(name, cond, info=""): print(("ok   " if cond else "FAIL ") + name, info); bad.extend([] if cond else [name])

# three worlds, one average: r0 + (r1 - r0) P(T <= t) for the jump, an integral for the climb
t = (np.arange(100) + .5) / 100; T0 = np.linspace(-.15, .85, 200001); climb = np.array([np.clip((u - T0) / .3, 0, 1).mean() for u in t]); want = 10 + 30 * np.array([t, t, climb]); e = abs(np.array(r["mean"]) - want).max(); ok("averages of the three worlds", e < .75, f"largest difference {e:.2f} spikes/s"); ok("the climb's average is almost the straight line", abs(climb - t).max() < .04, f"{100 * abs(climb - t).max():.1f}% of the climb at most")
# where the jump fits best, and jump against ramp, with full Poisson probabilities
e1 = e2 = 0
for q in r["cmp"]:
    x, c = np.array(q["x"]), q["c"]; L = np.array([stats.poisson.logpmf(x, c * .01 * np.where(np.arange(100) < k, 10, 40)).sum() for k in range(101)]); e1 = max(e1, L.max() - L[q["at"]]); e2 = max(e2, abs(special.logsumexp(L) - np.log(101) - stats.poisson.logpmf(x, c * .01 * (10 + 30 * t)).sum() - q["vs"]))
ok("the best moment for a jump", e1 < 1e-9, f"{e1:.0e}"); ok("jump against ramp", e2 < 1e-8, f"{e2:.0e}")
one, many = r["step"]; ok("one cell gives a full step in every world", all(v[0] > 1 for v in one), ", ".join(f"{100 * v[0]:.0f}%" for v in one)); ok("the other cells: ramp under 15, climb 15 to 35, jump over 85%", many[0][1] < .15 < many[1][1] < .35 and many[2][1] > .85, ", ".join(f"{100 * v[1]:.0f}%" for v in many)); ok("the comparison calls the short climb a jump", one[1][2] > 50 and many[1][2] > 1000, f"10^{one[1][2]:.0f} with one cell")

# hidden Markov model: all 3^6 paths of a short piece, and the whole trial in log space
h = r["hmm"]; L, A, p = np.array(h["L"]), np.array(h["A"]), np.array(h["p"]); x = np.array(h["x"]).reshape(-1, 12); lp = x @ np.log(L).T - L.sum(1)
w = np.zeros((6, 3)); tot = []
for s in itertools.product(range(3), repeat=6):
    v = np.log(p[s[0]]) + sum(np.log(A[a, b]) for a, b in zip(s, s[1:])) + sum(lp[i, k] for i, k in enumerate(s)); tot.append(v)
    for i, k in enumerate(s): w[i, k] += np.exp(v)
e = abs(w / w.sum(1, keepdims=True) - r["short"]["g"]).max(); ok("states of a short piece against all 729 paths", e < 1e-9 and abs(special.logsumexp(tot) - r["short"]["ll"]) < 1e-8, f"{e:.0e}")
def fb(lp, A, p):
    n, K = lp.shape; a = np.zeros((n, K)); b = np.zeros((n, K)); a[0] = np.log(p) + lp[0]
    for i in range(1, n): a[i] = lp[i] + special.logsumexp(a[i - 1][:, None] + np.log(A), axis=0)
    for i in range(n - 2, -1, -1): b[i] = special.logsumexp(np.log(A) + lp[i + 1] + b[i + 1], axis=1)
    return a, b, special.logsumexp(a[-1])
a, b, ll = fb(lp, A, p); e = abs(np.exp(a + b - ll) - h["g"]).max(); ok("a whole trial against a version in log space", e < 1e-9 and abs(ll - h["ll"]) < 1e-7, f"{e:.0e}")
k = r["next"]; B = {q: np.array(k["before"][q]) for q in "LAp"}; G = np.zeros((4, 12)); N = np.zeros(4); X = np.zeros((4, 4)); I = np.zeros(4)
for z in k["all"]:
    z = np.array(z).reshape(-1, 12); lp = z @ np.log(B["L"]).T - B["L"].sum(1); a, b, ll = fb(lp, B["A"], B["p"]); g = np.exp(a + b - ll); G += g.T @ z; N += g.sum(0); I += g[0]; X += sum(np.exp(a[i][:, None] + np.log(B["A"]) + lp[i + 1] + b[i + 1] - ll) for i in range(len(z) - 1))
mu = np.array(k["mu"]); e = max(abs((G + .5 * mu) / (N[:, None] + .5) - k["after"]["L"]).max(), abs((X + .01) / (X + .01).sum(1, keepdims=True) - k["after"]["A"]).max(), abs((I + .01) / (I + .01).sum() - k["after"]["p"]).max()); ok("one round of learning", e < 1e-8, f"{e:.0e}")
v = np.diff(r["climb"]); ok("learning never makes the recording less probable", v.min() > -.3, f"smallest step {v.min():.3f} (the small prior allows a little)")
best = [[1 + int(np.argmax(q)) for q in w] for w in r["scan"]]; ok("new trials vote for four states, and for many where there are none", best[0] == [4, 4] and min(best[1]) >= 6, str(best)); ok("about 90% sure of states that don't exist", .86 < r["sure"] < .94, f"{100 * r['sure']:.0f}%")

# a rule in two dimensions
e = [0, 0, 0, 0]
for q in r["rules"]:
    A = np.array(q["A"]); lam = np.exp((-1 / q["tau"] + 2j * np.pi * q["f"]) * .05); ev = np.linalg.eigvals(A); e[0] = max(e[0], min(abs(ev - lam)), abs(ev - np.array([complex(*z) for z in q["roots"]])[np.argmin(abs(ev[:, None] - np.array([complex(*z) for z in q["roots"]])), 1)]).max())
    Y = np.array(q["Y"]); s = np.linalg.lstsq(Y[:, :-1].reshape(-1, 2), Y[:, 1:].reshape(-1, 2), rcond=None)[0].T; e[1] = max(e[1], abs(s - q["fit"]).max()); fe = np.linalg.eigvals(s); e[2] = max(e[2], max(min(abs(fe - complex(*z))) for z in q["froots"]))
    for t1, c in zip((1, 2, 10), q["carry"]): e[3] = max(e[3], abs(np.linalg.matrix_power(A, t1) @ [.6, -.4] - c).max())
ok("eigenvalues against the formula and numpy", e[0] < 1e-9 and e[2] < 1e-9, f"{e[0]:.0e}, {e[2]:.0e}"); ok("fit against numpy's least squares", e[1] < 1e-9, f"{e[1]:.0e}"); ok("states in between the steps", e[3] < 1e-9, f"{e[3]:.0e}")
Y = np.array(r["paths"])[:, :-1]; S = (Y ** 2).mean(); lam = np.exp(-.05 / .4); info = []
for n, m, hz in r["shrink"]: want = lam * S / (S + r["noise"] ** 2 / n); info.append(f"{n} trials {m:.3f}, formula {want:.3f}, {hz:.2f} turns/s"); ok(f"noise shrinks the fit ({n} trials)", abs(m - want) < .03 and abs(hz - 2) < .12, info[-1])
for tau, want in ((.4, .29), (10, .93)): v = -.05 / np.log(np.exp(-.05 / tau) / 1.05); ok(f"5% noise: {tau} s looks like {want} s", abs(v - want) < .006, f"{v:.3f}")

# the lab's listen(), on random spikes
src = (pathlib.Path(__file__).resolve().parents[2] / "assets/labs/states.py").read_text(); src = src[src.index("def listen"):src.index("def learn")]; ns = {"np": np}; exec(src, ns); rng = np.random.default_rng(1); K = 3; L = rng.uniform(.05, .9, (K, 5)); A = rng.dirichlet(np.ones(K) * 3, K); p = rng.dirichlet(np.ones(K)); X = rng.poisson(.4, (4, 30, 5)).astype(float); g, mv, ll = ns["listen"](X, (L, A, p)); e = 0; M2 = np.zeros((K, K)); tot = 0
for i in range(4): lp = X[i] @ np.log(L).T - L.sum(1); a, b, l1 = fb(lp, A, p); tot += l1; e = max(e, abs(np.exp(a + b - l1) - g[i]).max()); M2 += sum(np.exp(a[j][:, None] + np.log(A) + lp[j + 1] + b[j + 1] - l1) for j in range(29))
ok("the lab's forward and backward", e < 1e-9 and abs(tot - ll) < 1e-8 and abs(M2 - mv).max() < 1e-9, f"{e:.0e}")
print("\nall agree" if not bad else f"\n{len(bad)} disagree: {bad}"); sys.exit(bool(bad))
