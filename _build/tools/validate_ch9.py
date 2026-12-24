#!/usr/bin/env python3
"""Chapter 9 against SciPy. Needs the browser service.   python _build/tools/validate_ch9.py"""
import pathlib, sys
import numpy as np
from scipy.integrate import solve_ivp
from scipy.signal import butter, sosfilt
sys.path.insert(0, str(pathlib.Path(__file__).resolve().parent))
from b import send
def ask(js):
    r = send({"url": "primer/stimulation.html", "boot": False, "timeout": 60000, "js": "()=>{const P=Primer,M=P.models;" + js + "}"})
    if r["err"]: print("page errors:", r["err"])
    return r["r"][0]
line = lambda good, t: print(("ok   " if good else "FAIL ") + t, flush=True)

# 1. the fiber: same equations, written independently, stiff solver with tight tolerances
N, L, g, PHI = 41, .1, 7e-4 / (4 * .05 * .1 * 2.5e-4), 3 ** 2.07; X = (np.arange(N) - 20) * L
vt = lambda x, y: np.where(np.abs(x / y) < 1e-6, y * (1 - x / y / 2), x / np.expm1(np.where(np.abs(x / y) < 1e-6, 1, x / y)))
rates = lambda v: (.1 * vt(-(v + 40), 10), 4 * np.exp(-(v + 65) / 18), .07 * np.exp(-(v + 65) / 20), 1 / (np.exp(-(v + 35) / 10) + 1), .01 * vt(-(v + 55), 10), .125 * np.exp(-(v + 65) / 80))
def escapes(I, pw, z):
    ve = .3 * I / (4 * np.pi * np.hypot(X, z / 10)); lap = lambda u: np.concatenate([[u[1] - u[0]], u[2:] - 2 * u[1:-1] + u[:-2], [u[-2] - u[-1]]]); F = g * lap(ve)
    a = rates(np.full(N, -65.)); y = np.stack([np.full(N, -65.)] + [a[2 * k] / (a[2 * k] + a[2 * k + 1]) for k in range(3)], 1).ravel()
    def f(on):
        def d(t, y):
            v, m, h, n = y.reshape(N, 4).T; r = rates(v); i = 1200 * m ** 3 * h * (v - 50) + 360 * n ** 4 * (v + 77) + 3 * (v + 54.3)
            return np.stack([-i + g * lap(v) + on * F] + [PHI * (r[2 * k] * (1 - x) - r[2 * k + 1] * x) for k, x in enumerate((m, h, n))], 1).ravel()
        return d
    for on, T in ((1, pw / 1000), (0, 1.1)):
        s = solve_ivp(f(on), (0, T), y, method="LSODA", rtol=1e-6, atol=1e-6, t_eval=np.linspace(0, T, 300), max_step=.02, lband=4, uband=4); y = s.y[:, -1]
        if (s.y[[24, 136]] > 0).any(): return True
    return False
cases = [(100, 1, -1), (500, 1, -1), (30, .5, -1), (100, 1, 1)]
mine = ask("return " + str([list(c) for c in cases]) + ".map(c=>M.threshold(...c))")
for (pw, z, sg), a in zip(cases, mine):
    lo, hi = a / 1.25, a * 1.25
    if escapes(sg * lo, pw, z) or not escapes(sg * hi, pw, z): line(False, f"{pw} µs, {z} mm: threshold not within 25% of {a:.0f} µA"); continue
    for _ in range(6): c = (lo + hi) / 2; lo, hi = (lo, c) if escapes(sg * c, pw, z) else (c, hi)
    line(abs(a / hi - 1) < .03, f"threshold, {pw} µs, {z} mm, {'cathode' if sg < 0 else 'anode'}: page {a:.1f} µA, SciPy {hi:.1f} µA ({100 * (a / hi - 1):+.1f}%)")
w = np.array([20, 30, 45, 70, 100, 150, 220, 330, 500, 700, 1000.]); I = np.array(ask("return [20,30,45,70,100,150,220,330,500,700,1000].map(w=>M.threshold(w,1,-1))")); s, c = np.polyfit(w, w * I, 1)
fit = s * (1 + c / s / w); print(f"     charge is a straight line in pulse width: rheobase {s:.0f} µA, chronaxie {c / s:.0f} µs, R² {1 - ((w * I - s * w - c) ** 2).sum() / ((w * I - (w * I).mean()) ** 2).sum():.4f}, worst current error {100 * np.abs(fit / I - 1).max():.0f}%")

# 2. Shannon's rule
d = ask("return M.dose(2.8,3,60)"); A = np.pi * .14 ** 2; line(abs(d["D"] - .18 / A) < 1e-9 and abs(d["k"] - np.log10(.18 / A * .18)) < 1e-9, f"3 mA, 60 µs, 2.8 mm disk: {d['Q'] * 1000:.0f} nC, {d['D']:.2f} µC/cm², k = {d['k']:.2f}")

# 3. the vocoder, filter for filter
o = ask("const r=P.rng(12),z=P.range(12000,()=>r.n()),x=M.tune(8000).slice(0,12000); return {x:Array.from(x),z,y:[1,3,8,22].map(n=>Array.from(M.vocode(x,8000,n,z)))}")
x, z = np.array(o["x"]), np.array(o["z"]); rms = lambda v: np.sqrt((v ** 2).mean())
for n, y in zip((1, 3, 8, 22), o["y"]):
    e = 100 * 37 ** (np.arange(n + 1) / n); out = 0
    for a, b_ in zip(e, e[1:]):
        bp = np.vstack([butter(4, a, "high", fs=8000, output="sos"), butter(4, b_, "low", fs=8000, output="sos")]); u = sosfilt(bp, x); v = sosfilt(bp, np.maximum(0, sosfilt(butter(2, 50, "low", fs=8000, output="sos"), np.abs(u))) * z); out = out + v * rms(u) / rms(v)
    err = rms(out - np.array(y)) / rms(out); line(err < 1e-6, f"vocoder, {n} channels: difference {err:.1e} of the signal")
