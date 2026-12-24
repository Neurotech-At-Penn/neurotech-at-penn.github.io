#!/usr/bin/env python3
"""Chapter 11 against NumPy, SciPy and scikit-learn. Needs the browser service.   python _build/tools/validate_ch11.py"""
import html, json, pathlib, re, sys
import numpy as np
from scipy import signal
from sklearn.discriminant_analysis import LinearDiscriminantAnalysis
HERE = pathlib.Path(__file__).resolve().parent
sys.path.insert(0, str(HERE))
from b import send
line = lambda good, t: print(("ok   " if good else "FAIL ") + t, flush=True)
SET = [("gel", dict(fs=250, space="ear", filt="low", feat="pow", win=1, hold=0)), ("gel", dict(fs=250, space="near", filt="low", feat="pow", win=3, hold=.25)), ("gel", dict(fs=50, space="near", filt="low", feat="pow", win=2, hold=0)),
       ("dry", dict(fs=125, space="near", filt="none", feat="pow", win=1.5, hold=.1)), ("implant", dict(fs=250, space="near", filt="high", feat="pow", win=.5, hold=.1)), ("implant", dict(fs=500, space="ear", filt="high", feat="volt", win=.4, hold=0))]
half = lambda x: int(np.floor(x + .5))


def mine(X, cuts, q):                                          # written from the description on the page, not from the script
    fs, y = q["fs"], X[:, ::500 // q["fs"]]
    y = y[0] - y[1:].mean(0) if q["space"] == "near" else y[0]
    if q["filt"] != "none":
        lo, hi = (8, 30) if q["filt"] == "low" else (70, 110)
        y = signal.sosfilt(signal.butter(4, lo, "high", fs=fs, output="sos"), y)
        if hi < .95 * fs / 2: y = signal.sosfilt(signal.butter(4, hi, "low", fs=fs, output="sos"), y)
    want = np.zeros(X.shape[1], int); [want.__setitem__(slice(a, b), s) for a, b, s in cuts]
    L, T = half(q["win"] * fs), int(X.shape[1] / 500 / .05); now = np.array([want[min(len(want) - 1, max(0, half(i * .05 * 500) - 1))] for i in range(T + 1)]); f = np.full(T + 1, np.nan)
    for i in range(T + 1):
        e = min(len(y), half(i * .05 * fs))
        if e >= L: w = y[e - L:e]; f[i] = w.mean() if q["feat"] == "volt" else np.log10(max(1e-4, w.var()))
    clean = np.zeros(T + 1, bool)
    for a, b, s in cuts: clean[int(np.ceil((a / 500 + q["win"] + .6) / .05)):int(np.floor(b / 500 / .05)) + 1] = True
    clean &= ~np.isnan(f); tr = clean & (np.arange(T + 1) < 2400); te = clean & (np.arange(T + 1) > 2400)
    lda = LinearDiscriminantAnalysis(priors=[.5, .5]).fit(f[tr, None], now[tr]); d = np.where(np.isnan(f), 0, lda.predict(np.nan_to_num(f)[:, None])); right = np.mean([(d[te & (now == k)] == k).mean() for k in (0, 1)])
    state, st, run, need = np.zeros(T + 1, int), 0, 0, half(q["hold"] / .05)
    for i in range(1, T + 1):
        run = run + 1 if d[i] != st else 0
        if run > need: st, run = d[i], 0
        state[i] = st
    t = np.arange(2402, T + 1); slips = sum(state[i] != state[i - 1] and state[i] != now[i] for i in t); ch = [i for i in t if now[i] != now[i - 1]]; late = []
    for k, i in enumerate(ch):
        if state[i] == now[i]: continue
        j = np.nonzero(state[i:(ch[k + 1] if k + 1 < len(ch) else T + 1)] == now[i])[0]
        if len(j): late.append((j[0] + 1) * .05)
        elif k + 1 < len(ch): late.append(np.inf)
    return right, sorted(late)[len(late) // 2] if late else np.inf, slips


js = "()=>{const M=Primer.models,out=[],bank={}; for(const [k,q] of " + json.dumps(SET) + "){const S=bank[k]=bank[k]||M.record(k,true,6,220),R=M.back(S,M.front(S,q),q); out.push([R.right,R.delay,R.slips.length]);} return JSON.stringify({out,data:Object.fromEntries(Object.entries(bank).map(([k,S])=>[k,{cuts:S.cuts,X:S.X.map(x=>Array.from(x,v=>+v.toFixed(4)))}]))})}"
r = send({"url": "primer/toolkit.html", "boot": False, "timeout": 90000, "js": js}); print(*(["page errors:", r["err"]] if r["err"] else []), end="")
got = json.loads(r["r"][0]); D = {k: (np.array(v["X"]), v["cuts"]) for k, v in got["data"].items()}
for (k, q), a in zip(SET, got["out"]):
    b = mine(*D[k], q); a[1] = np.inf if a[1] is None else a[1]
    line(abs(a[0] - b[0]) < .004 and (a[1] == b[1] or abs(a[1] - b[1]) < .051) and abs(a[2] - b[2]) <= max(1, .02 * b[2]), f"{k:8}{q['fs']:4} Hz {q['space']:5}{q['filt']:5}{q['feat']:5}{q['win']} s: page {a[0]:.3f}, {a[1]:.2f} s, {a[2]} slips | SciPy + scikit-learn {b[0]:.3f}, {b[1]:.2f} s, {b[2]}")
page = (HERE.parent / "pages/primer/toolkit.html").read_text(); shown = html.unescape(re.sub(r"<[^>]+>", "", re.search(r'<pre class="code"><code>(.*?)</code></pre>', page, re.S)[1]))
line(shown.strip() == (HERE / "first_decoder.py").read_text().strip(), "the code on the page is tools/first_decoder.py, unchanged")
res = {p["person"]: p["honest"] for p in json.loads((HERE.parent / "results/eegbci.json").read_text())["people"]}
line(all(f"person {n}: {res[n]:.0%} of 45 trials right" in page for n in (7, 1, 5)), "its printed output agrees with the 30-person run")
