"""validate_d3.py: checks the models of chapter D3 (connections) against separate implementations. Needs the browser service (browserd.py).
head: the four layers solved as a system of equations. coherency: scipy.signal.csd. luck: beta function and simulation. Granger: least squares. Also: a hidden driver and an arrow record the same thing."""
import sys, json, re, pathlib; sys.path.insert(0, __file__.rsplit("/", 1)[0])
import numpy as np
from scipy import signal, special
from b import send

JS = r"""()=>{const P=window.Primer,M=P.models,R=(a)=>Array.from(a),r=P.rng(4),out={};
out.head=P.range(40,()=>{const u=M.at(r.u()*120,r.u()*360),e=M.at(r.u()*110,r.u()*360),q=[r.n(),r.n(),r.n()];return {u,e,q,v:M.spread(72)(u,q,e)}});
out.cap=M.CAP;out.luck=[20,30,60,300].map((K)=>[K,M.luckLine(.05,K),M.luckLagLine(.05,K),M.luckLine(.05/2016,K),M.luckLagLine(.05/2016,K)]);
out.brains=[['ab',3,false],['ba',4,false],['c',5,false],['c',6,true],['leak',7,false],['leak',8,true]].map(([k,s,flip])=>{const [x,y]=M.brain(k,s,{flip}).run();return {k,x:R(x),y:R(y),ev:M.evidence(x,y)}});
out.twin=P.range(8,(s)=>{const a=M.brain('ab',s).run(),c=M.brain('c',s).run(),b=M.brain('ba',s).run(),d=M.brain('c',s,{flip:true}).run();return Math.max(...[0,1].flatMap((i)=>[a[i].reduce((m,v,j)=>Math.max(m,Math.abs(v-c[i][j])),0),b[i].reduce((m,v,j)=>Math.max(m,Math.abs(v-d[i][j])),0)]))});
const avg=(u)=>P.range(60,(j)=>P.mean(P.range(60,(i)=>u[i*100+10+j]))),pk=(v)=>Math.max(...v.map(Math.abs));
out.poke=['ab','c'].map((k)=>P.range(30,(s)=>{const [x,y]=M.brain(k,s).run((i)=>i%100===20?'a':null);return pk(avg(y))/pk(avg(x))}));
out.pair=[['one',-25,-5,0,false],['one',-52,52,0,true],['two',-20,20,0,false],['link',-52,52,25,false],['link',-52,52,50,false],['link',-40,60,10,true]].map(([kind,thA,thB,tau,ref])=>{const m=M.pair({thA,thB,kind,tau,ref}),q=M.seconds(m,M.draws(40000,9));return [m.re,m.im,...q.est]});
out.net=[['noise',600],['leak',300],['links',600]].map(([k,K])=>{const w=M.net(k,K);return {k,K,coh:w.map((v)=>v[0]),lag:w.map((v)=>v[1]),right:M.right}});out.pairs=M.PAIRS;out.true=M.TRUE;
return JSON.stringify(out)}"""
d = send({"url": "primer/connections.html", "w": 900, "h": 700, "timeout": 90000, "boot": False, "js": JS}); assert d["r"] and not d["err"], d["err"]
r = d["r"]; r = json.loads(r if isinstance(r, str) else r[0]); bad = []
def ok(name, cond, info=""): print(("ok   " if cond else "FAIL ") + name, info); bad.extend([] if cond else [name])

# four layers: in each, V = sum over n of (a r^n + b r^-(n+1)) P_n. Unknown a and b follow from: V and current continuous at every border, no current through the scalp
rad, sig, r0, N = np.array([80, 81, 85, 92.]), np.array([.33, 1.79, .33 / 15, .33]), 72., 70
def layer(n):                                       # scalp value of the n-th term for a source term b = 1 in the brain, lengths in units of the head
    a = rad / rad[3]; A, y = np.zeros((7, 7)), np.zeros(7)          # unknowns: a1, a2 b2, a3 b3, a4 b4
    for j in range(3):
        x, s1, s2 = a[j], sig[j], sig[j + 1]; ia, ib = (0, None) if j == 0 else (2 * j - 1, 2 * j); oa, ob = 2 * j + 1, 2 * j + 2
        for row, f1, f2, k1, k2 in ((2 * j, x ** n, x ** -(n + 1.), 1, 1), (2 * j + 1, n * x ** (n - 1), -(n + 1) * x ** -(n + 2.), s1, s2)):
            A[row, ia] = k1 * f1; A[row, oa], A[row, ob] = -k2 * f1, -k2 * f2
            if ib is None: y[row] = -k1 * f2
            else: A[row, ib] = k1 * f2
    A[6, 5], A[6, 6] = n, -(n + 1); c = 1 / np.abs(A).max(0); s = np.linalg.solve(A * c, y) * c; return s[5] + s[6]
F = [layer(n) for n in range(1, N + 1)]; err = 0; top = 0
for c in r["head"]:
    u, e, q = (np.array(c[k]) for k in ("u", "e", "q")); x = u @ e; qr = q @ u; qt = q - qr * u; t = e - x * u; n = np.arange(1, N + 1)
    P, dP = special.eval_legendre(n, x), n / (1 - x * x) * (special.eval_legendre(n - 1, x) - x * special.eval_legendre(n, x))
    v = 1000 / (4 * np.pi * .33 * rad[3] ** 2) * np.sum(np.array(F) * (r0 / rad[3]) ** (n - 1) * (qr * n * P + (qt @ t) * dP)); err = max(err, abs(v - c["v"])); top = max(top, abs(v))
ok("potential of a source on the scalp", err < 2e-3 * top, f"worst {err / top:.1e} of the largest value")

lab = pathlib.Path(__file__).parents[2].joinpath("assets/labs/connections.py").read_text(); g = {"np": np}; exec(re.search(r"def positions\(\):.*?\n\n", lab, re.S).group(0), g); L = g["positions"]()
ok("64 electrode positions, same in bench and lab", len(r["cap"]) == 64 == len(L) and max(np.abs(np.array(v) - L[k.upper()]).max() for k, v in r["cap"].items()) < 1e-9)

rng = np.random.default_rng(0); e1 = e2 = 0
for K, c, y, c2, y2 in r["luck"]:
    e1 = max(e1, abs((1 - c * c) ** (K - 1) - .05), abs((1 - c2 * c2) ** (K - 1) * 2016 - .05)); e2 = max(e2, abs(special.betainc(K - .5, .5, 1 - y * y) - .05), abs(special.betainc(K - .5, .5, 1 - y2 * y2) * 2016 - .05))
ok("lines for luck", e1 < 1e-9 and e2 < 2e-4, f"coherence {e1:.0e}, delayed part {e2:.0e}")
K = 30; X, Y = (rng.normal(size=(200000, K)) + 1j * rng.normal(size=(200000, K)) for _ in range(2)); C = (X * Y.conj()).sum(1) / np.sqrt((abs(X) ** 2).sum(1) * (abs(Y) ** 2).sum(1)); c, y = r["luck"][1][1:3]
ok("same, by counting", abs(np.mean(abs(C) > c) - .05) < .002 and abs(np.mean(abs(C.imag) > y) - .05) < .002, f"{np.mean(abs(C) > c):.4f} {np.mean(abs(C.imag) > y):.4f} of 200,000 random pairs")

w1 = w2 = 0
for b in r["brains"]:
    x, y, ev = np.array(b["x"]), np.array(b["y"]), b["ev"]; win = .5 - .5 * np.cos(2 * np.pi * (np.arange(100) + .5) / 100); kw = dict(fs=100, window=win, nperseg=100, noverlap=0, detrend=False)
    f, S = signal.csd(y, x, **kw); C = S[10] / np.sqrt(signal.welch(x, **kw)[1][10] * signal.welch(y, **kw)[1][10]); w1 = max(w1, abs(abs(C) - ev["coh"]), abs(C.imag - ev["im"]))   # scipy conjugates the first input
    def gc(x, y, p=8):
        lag = lambda v: np.column_stack([v[p - k:len(v) - k] for k in range(1, p + 1)]); res = lambda A: np.sum((y[p:] - A @ np.linalg.lstsq(A, y[p:], rcond=None)[0]) ** 2); return np.log(res(lag(y)) / res(np.hstack([lag(y), lag(x)])))
    w2 = max(w2, *(abs(a - ev[k]) for a, k in ((gc(x, y), "xy"), (gc(y, x), "yx"), (gc(x[::-1], y[::-1]), "bxy"), (gc(y[::-1], x[::-1]), "byx"))))
ok("coherency against scipy.signal.csd", w1 < 1e-9, f"{w1:.0e}"); ok("Granger against least squares", w2 < 1e-6, f"{w2:.0e}")
ok("a hidden driver records exactly what an arrow records", max(r["twin"]) == 0); a, c = r["poke"]; ok("a poke tells them apart", min(a) > .6 and max(c) < .3, f"answer of B: {min(a):.2f} or more with an arrow, {max(c):.2f} or less without")
e = np.abs(np.array([[p[0] - p[2], p[1] - p[3]] for p in r["pair"]])).max(); ok("expected coherency of the first bench, against 40,000 seconds", e < .015, f"off by {e:.3f}")
n, l, k = r["net"]; line = r["luck"][3][3]
ok("network of noise", abs(np.mean(np.array(n["coh"]) > np.sqrt(1 - .05 ** (1 / 599))) - .05) < .015); ok("network of a brain without links", np.sum(np.array(l["coh"]) > line) == 1126 and np.sum(np.array(l["lag"]) > r["luck"][3][4]) == 0, "1,126 coherent pairs in the text, no delayed ones")
print("all agree" if not bad else f"PROBLEMS: {bad}")
