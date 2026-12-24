#!/usr/bin/env python3
"""Chapter 5 against SciPy, NumPy and scikit-learn. One page load; needs the browser service (see specs/engine.md).
    python _build/tools/validate_ch5.py"""
import pathlib, sys
import numpy as np
from scipy import signal as sg
from sklearn.decomposition import FastICA
sys.path.insert(0, str(pathlib.Path(__file__).resolve().parent))
from b import send
ok = lambda name, err, tol: print(f"{'ok  ' if err < tol else 'FAIL'} {name}: largest difference {err:.2g}")
R = np.random.default_rng
f, fs = R(0).integers(1, 131, 1000).tolist(), R(9).integers(20, 251, 1000).tolist()
xs, X, xg = R(1).normal(size=512), R(2).normal(size=12000), R(3).normal(size=2560)
F = [.05, .1, .5, 1, 3, 10, 20, 40, 60, 90]
FILT = [(.5, 40, 2, 1), (1, 30, 4, 0), (.3, 0, 8, 0), (8, 12, 8, 1), (0, 15, 8, 0)]
SPK = [(25, 4, "robust"), (25, 3.3, "robust"), (120, 4, "robust"), (120, 4, "plain")]
jobs = [f"const f={f},s={fs}; return f.map((v,i)=>Math.abs(M.alias(v,s[i])))", f"const x={xs.tolist()}; return ['none','hann'].map(w=>M.spectrum(x,256,w,8192).a)"]
jobs += [f"window.__x=window.__x||{X.tolist()}; const c=M.chain({{hp:{h},lp:{l},order:{o},notch:{n}}},250),F={F}; return [F.map(f=>P.gain(c,f,250)),F.map(f=>Math.hypot(...M.resp(c,f,250))),M.groupDelay(c,10,250),Array.from(P.sosfilt(c,__x)),Array.from(P.filtfilt(c,__x))]" for h, l, o, n in FILT]
jobs += [f"const s=M.stft({xg.tolist()},256,116,12,512); return [s.t,s.p.map(c=>Array.from(c))]",
         "const E=M.scene(),X=M.MIX.map((r,c)=>E.t.map((_,i)=>r[0]*E.src[0][i]+r[1]*E.src[1][i]+r[2]*E.src[2][i]+E.nz[c][i])),I=M.fastica(X); return [X,I.S.map(s=>Array.from(s)),E.src]"]
jobs += [f"const D=M.probe({{rate:{r},alike:0}}),s=M.noiseSD.{e}(D.x),f=M.detect(D.x,{k}*s),c=M.score(f,D.ev); return [Array.from(D.x),s,f,D.ev.map(e=>e.i),c.hit,c.extra]" for r, k, e in SPK]
r = send({"url": "primer/signals.html", "w": 1000, "h": 700, "timeout": 60000, "shots": [{"sel": "#sim-alias", "out": None, "wait": 0, "js": "return (()=>{const M=P.models;" + j + "})()"} for j in jobs]})
if r["err"]: print("page errors:", r["err"])
r = r["r"][::2]; e = []                              # (each job returns its value, then the state of the bench)
for v, s, m in zip(f, fs, r[0]):                      # the peak of a long FFT must sit at the alias
    n = np.arange(20 * s); e.append(abs(np.abs(np.fft.rfft(np.sin(2 * np.pi * v * n / s + .7))).argmax() / 20 - m))
ok("aliasing, 1,000 random pairs (Hz)", max(e), 0.051)
for w, y in zip(("boxcar", "hann"), r[1]):
    p = sg.periodogram(xs, 256, window=w, nfft=8192, detrend=False, scaling="spectrum")[1]; ok(f"spectrum, {w}", np.abs(np.sqrt(2 * p[1:-1]) - np.array(y)[1:-1]).max(), 1e-9)
def notch(f0, Q, fs):                                  # audio-cookbook notch, what the page uses; scipy's iirnotch defines Q slightly differently
    w = 2 * np.pi * f0 / fs; al = np.sin(w) / (2 * Q); return np.array([[1, -2 * np.cos(w), 1, 1 + al, -2 * np.cos(w), 1 - al]]) / (1 + al)
for (h, l, o, n), d in zip(FILT, r[2:7]):
    S = np.vstack(([sg.butter(o, h, "high", fs=250, output="sos")] if h else []) + ([sg.butter(o, l, "low", fs=250, output="sos")] if l else []) + ([notch(60, 30, 250)] if n else []))
    H = np.abs(sg.sosfreqz(S, np.array(F), fs=250)[1]); ph = np.unwrap(np.angle(sg.sosfreqz(S, np.array([9.999, 10.001]), fs=250)[1])); gd = -(ph[1] - ph[0]) / (2 * np.pi * .002)
    m = slice(5000, 7000); zp = sg.sosfiltfilt(S, X, padtype="odd", padlen=400)
    print(f"filter {h}-{l or '…'} Hz, order {o}{', notch' if n else ''}: delay at 10 Hz {gd * 1000:.1f} ms")
    ok("  gain", max(np.abs(H - d[0]).max(), np.abs(H - d[1]).max()), 1e-6); ok("  group delay (s)", abs(gd - d[2]), 1e-5); ok("  output, real time", np.abs(sg.sosfilt(S, X) - d[3]).max(), 1e-6); ok("  output, zero-phase (middle)", np.abs(zp[m] - np.array(d[4])[m]).max(), 0.01)
f_, t_, p_ = sg.spectrogram(xg, 256, window="hann", nperseg=116, noverlap=104, nfft=512, detrend=False)
ok("spectrogram", np.abs(p_.T - np.array(r[7][1])).max() / p_.max(), 1e-6); ok("spectrogram times", np.abs(t_ - r[7][0]).max(), 1e-9)
Xm, S, T = map(np.array, r[8]); K = FastICA(3, fun="logcosh", algorithm="parallel", whiten="unit-variance", random_state=0, max_iter=500, tol=1e-7).fit_transform(Xm.T).T
ok("ICA against scikit-learn (1 − |correlation|)", 1 - np.abs(np.corrcoef(S, K)[:3, 3:]).max(1).min(), 1e-3); print("     each true source against its best component:", np.round(np.abs(np.corrcoef(S, T)[:3, 3:]).max(0), 3), "(alpha, blink, heartbeat)")
for (rate, k, est), d in zip(SPK, r[9:]):
    x = np.array(d[0]); s = np.median(np.abs(x)) / .6745 if est == "robust" else x.std(ddof=1); found = []; i = 1
    while i < len(x) - 24:
        if x[i] < -k * s and x[i - 1] >= -k * s: m = i + int(np.argmin(x[i:i + 14])); found.append(m); i = m + 16
        i += 1
    print(f"{'ok  ' if found == d[2] and abs(s - d[1]) < 1e-9 else 'FAIL'} spikes, {rate}/s, {k} x {est}: noise {s:.2f}, hits {d[4]} of {len(d[3])}, false {d[5]}")
