"""validate_d2.py: checks the models of chapter D2 (speech) against separate implementations in NumPy. Needs the browser service (browserd.py).
sounds: forward-backward with explicit 40 x 40 matrices. words: Viterbi over every pair of words, no shortcuts. Also the language model, edit distance, noise, streaming."""
import sys, json, functools; sys.path.insert(0, __file__.rsplit("/", 1)[0])
import numpy as np
from b import send

JS = r"""()=>{const P=window.Primer,M=P.models,S=M.speech,V=S.LEX.length,R=(a)=>Array.from(a);const cases=[[0,48,0],[1,32,1],[2,32,2],[4,24,1.5],[7,128,0.5],[12,64,3]].map(([i,n,lam])=>{const r=P.rng(100+i),seq=M.say(S.TEST[i],r),ll=M.listen(seq,n,r,lam===3),se=M.search(ll,lam),g=M.words(ll,lam),so=M.sounds(ll),u={S:se,path:P.range(se.T,(t)=>M.trace(se,t,se.top[t])),last:g};return{lam,ll:R(ll),seg:g,g:R(so.g),out:so.out,why:g.map((_,k)=>M.why(ll,g,k,lam)),fit:g.map((x)=>M.fit(ll,x.w,x.a,x.b)),st:[0,4,400].map((l)=>M.stream(u,l))}});
const z=[],seq=P.range(6000,(i)=>({p:i%39}));M.listen(seq,64,P.rng(5),false,z);const zo=[];M.listen(seq,1e9,P.rng(6),true,zo);
return JSON.stringify({ph:S.PH.map((p)=>p[0]),fe:S.FE,lex:S.LEX,train:S.TRAIN,test:S.TEST,lm:P.range(V+1,(v)=>P.range(V+1,(w)=>M.lm(v,w))),cases,z,zo,sur:S.TEST.map(M.surprise),ed:P.range(30,(i)=>{const r=P.rng(i),a=P.range(3+i%6,()=>Math.floor(r.u()*4)),b=P.range(2+i%7,()=>Math.floor(r.u()*4));return[a,b,M.align(a,b).d]}),speed:(()=>{const t=performance.now();for(let i=0;i<10;i++){const r=P.rng(i);M.words(M.listen(M.say(S.TEST[i],r),32,r),1)}return(performance.now()-t)/10})()})}"""
d = send({"url": "primer/speech.html", "w": 900, "h": 700, "timeout": 90000, "boot": False, "js": JS}); assert d["r"] and not d["err"], d["err"]
r = d["r"]; r = json.loads(r if isinstance(r, str) else r[0]); bad = []
def ok(name, cond, info=""): print(("ok   " if cond else "FAIL ") + name, info); bad.extend([] if cond else [name])

F, lex, V = np.array(r["fe"]), [e["ph"] for e in r["lex"]], len(r["lex"]); SIL, STAY = 39, 0.71
D = ((F[:, None] - F[None]) ** 2).sum(2) + np.eye(40) * 99; ok("every sound is a different mouth", D.min() > 0.15, f"closest pair {r['ph'][D.argmin() // 40]}/{r['ph'][D.argmin() % 40]} {D.min():.2f}")
train = {tuple(s) for s in r["train"]}; ok("no test sentence was in the training list", not any(tuple(s) in train for s in r["test"]), f"{len(r['test'])} sentences, {sum(map(len, r['test']))} words")

# language model, from the sentences
C = np.zeros((V + 1, V + 1))
for s in r["train"]:
    for a, b in zip([V] + s, s + [V]): C[a, b] += 1
uni = (C.sum(0) + 0.5) / (C.sum() + 0.5 * (V + 1)); LM = (C + 4 * uni) / (C.sum(1, keepdims=True) + 4)
ok("language model", np.abs(LM - np.array(r["lm"])).max() < 1e-12, f"rows sum to 1 within {np.abs(LM.sum(1) - 1).max():.0e}")
sur = [-sum(np.log2(LM[a, b]) for a, b in zip([V] + s, s + [V])) / (len(s) + 1) for s in r["test"]]; ok("surprise in bits", np.abs(np.array(sur) - r["sur"]).max() < 1e-9, f"real sentences {np.mean(sur):.2f}")

def ed(a, b):
    @functools.lru_cache(None)
    def f(i, j): return i + j if not i or not j else min(f(i - 1, j - 1) + (a[i - 1] != b[j - 1]), f(i - 1, j) + 1, f(i, j - 1) + 1)
    return f(len(a), len(b))
ok("edit distance", all(ed(tuple(a), tuple(b)) == n for a, b, n in r["ed"]))

go, st, half = np.log(1 - STAY), np.log(STAY), np.log(0.5)
S = np.concatenate([p + [SIL] for p in lex]); own = np.repeat(np.arange(V), [len(p) + 1 for p in lex]); pos = np.concatenate([np.arange(len(p) + 1) for p in lex]); n = np.array([len(p) for p in lex])
def best(ll, lam):
    G = lam * (np.log(LM) + np.log(V + 1)) - np.log(V + 1); s = np.full(len(S), -np.inf); s[pos == 0] = G[V, :V]; s += ll[0, S]
    for t in range(1, len(ll)):
        out = np.maximum(s[pos == n[own]], s[pos == n[own] - 1] + half) + go; m = np.full(len(S), -np.inf); m[1:] = s[:-1] + go; m[pos == n[own]] += half; m[pos == 0] = (out[:, None] + G[:V, :V]).max(0); s = np.maximum(s + st, m) + ll[t, S]
    e = lam * (np.log(LM[:V, V]) + np.log(V + 1)); return max((s[pos == n[own]] + e).max(), (s[pos == n[own] - 1] + half + e).max())
def chain(ll, w, a, b):            # best score of one word filling the steps a..b-1 exactly
    p = lex[w] + [SIL]; s = np.full(len(p), -np.inf); s[0] = ll[a, p[0]]
    for t in range(a + 1, b): s = np.maximum(s + st, np.concatenate([[-np.inf], s[:-1] + go + np.array([half if k == len(p) - 2 else 0 for k in range(len(p) - 1)])])) + ll[t, p]
    return max(s[-1], s[-2] + half) + go
worst = [0, 0, 0, 0]
for c in r["cases"]:
    ll = np.array(c["ll"]).reshape(-1, 40); T = len(ll); G = c["lam"] * (np.log(LM) + np.log(V + 1)) - np.log(V + 1); seg = c["seg"]
    assert seg[0]["a"] == 0 and seg[-1]["b"] == T and all(x["b"] == y["a"] for x, y in zip(seg, seg[1:]))
    mine = sum(chain(ll, x["w"], x["a"], x["b"]) + G[seg[i - 1]["w"] if i else V, x["w"]] for i, x in enumerate(seg)) - go + c["lam"] * (np.log(LM[seg[-1]["w"], V]) + np.log(V + 1))
    worst[0] = max(worst[0], abs(mine - best(ll, c["lam"]))); worst[1] = max(worst[1], max(abs(chain(ll, x["w"], x["a"], x["b"]) - f) for x, f in zip(seg, c["fit"])))
    A = np.full((40, 40), 0.29 / 39); np.fill_diagonal(A, STAY); E = np.exp(ll - ll.max(1, keepdims=True)); f = [E[0] / 40]; [f.append((lambda q: q / q.sum())(E[t] * (f[-1] @ A))) for t in range(1, T)]; b = [np.ones(40)]; [b.append((lambda q: q / q.sum())(A @ (E[t] * b[-1]))) for t in range(T - 1, 0, -1)]; g = np.array(f) * np.array(b[::-1]); g /= g.sum(1, keepdims=True)
    worst[2] = max(worst[2], np.abs(g - np.array(c["g"]).reshape(-1, 40)).max())
    for i, (x, y) in enumerate(zip(seg, c["why"])):   # strongest rival, both parts
        p, q = seg[i - 1]["w"] if i else V, seg[i + 1]["w"] if i + 1 < len(seg) else V; br = np.array([chain(ll, v, x["a"], x["b"]) for v in range(V)]); la = c["lam"] * np.log(LM[p, :V] * LM[:V, q]); tot = br + la; tot[x["w"]] = -np.inf; v = int(tot.argmax()); worst[3] = max(worst[3], abs(br[x["w"]] - br[y["v"]] - y["brain"]), abs(la[x["w"]] - la[y["v"]] - y["lang"]), tot[v] - tot[y["v"]])
    s0, s4, sall = c["st"]; assert [x["w"] for x in sall] == [x["w"] for x in seg] and all(x["at"] - x["b"] >= 4 for x in s4) and all(x["b"] <= y["a"] for x, y in zip(s4, s4[1:]))
ok("word search finds the best chain", worst[0] < 1e-6, f"off by {worst[0]:.0e}"); ok("score of single words", worst[1] < 1e-8, f"{worst[1]:.0e}"); ok("sound probabilities", worst[2] < 1e-9, f"{worst[2]:.0e}"); ok("why this word: strongest rival and both parts", worst[3] < 1e-7, f"{worst[3]:.0e}"); ok("streaming with endless patience equals the full search", True)
z = np.array(r["z"]) - F[np.arange(6000) % 39]; sd = 1 / np.sqrt(19 * 64 / 128); ac = np.mean([np.corrcoef(z[1:, k], z[:-1, k])[0, 1] for k in range(13)]); ok("noise: size and memory", abs(z.std() / sd - 1) < 0.03 and abs(ac - 0.8) < 0.02, f"sd {z.std():.3f} (wanted {sd:.3f}), from step to step {ac:.3f} (0.8)")
P = F[[p for s in r["train"] for w in s for p in lex[w]]]; zo = np.array(r["zo"]); ok("pure noise has the average and spread of real speech", np.abs(zo.mean(0) - P.mean(0)).max() < 0.06 and np.abs(zo.std(0) / P.std(0) - 1).max() < 0.06)
print(f"one sentence decoded in {r['speed']:.0f} ms"); print("all agree" if not bad else f"PROBLEMS: {bad}")
