#!/usr/bin/env python3
"""Chapter 4 against NumPy. Needs the browser service.   python _build/tools/validate_ch04.py"""
import json, pathlib, sys
import numpy as np
HERE = pathlib.Path(__file__).resolve().parent; sys.path.insert(0, str(HERE))
from b import send
line = lambda good, t: print(("ok   " if good else "FAIL ") + t, flush=True)
def ask(js):
    r = send({"url": "primer/electronics.html", "boot": False, "timeout": 60000, "js": "()=>{const P=Primer,M=P.models;return JSON.stringify((()=>{" + js + "})())}"})
    if r["err"]: print("page errors:", r["err"])
    return json.loads(r["r"][0])
# 1. electrode impedance and the divider, from the formulas on the page
A = np.pi * .0015 ** 2; E = dict(gel=(1e3, 5e3, 1e-7), skin=(1e3, 4e4, 5e-8), dry=(2e3, 5e5, 1e-8), tip=(72 / .006, 2e10, 30e-6 * A), coat=(72 / .006, 5e8, 40 * 30e-6 * A)); F = [.5, 10, 200, 1000, 8000]
z = lambda k, f: E[k][0] + E[k][1] / (1 + 2j * np.pi * f * E[k][1] * E[k][2]); zin = lambda f, m: 1 / (1e-9 + 2j * np.pi * f * (20e-12 + 100e-12 * m))
a = ask(f"return {json.dumps(list(E))}.map(k=>{F}.map(f=>[M.zElec(k,f,1),M.keep(k,f,1,1.5)]))")
e = max(abs(complex(*a[i][j][0]) / z(k, f) - 1) for i, k in enumerate(E) for j, f in enumerate(F)); e2 = max(abs(complex(*a[i][j][1]) / (zin(f, 1.5) / (zin(f, 1.5) + z(k, f))) - 1) for i, k in enumerate(E) for j, f in enumerate(F))
line(max(e, e2) < 1e-9, f"impedance and voltage divider, five electrodes at five frequencies: within {max(e, e2):.0e}")
# 2. the hum circuit, built here from its parts (a list of components between nodes) and solved with NumPy
def hum(z1, z2, zg, cmrr, dist, shield, drl, battery):
    w, cl = 2 * np.pi * 60, .04e-12 / dist * (.108 if shield else 1); C = lambda c: 1j * w * c; zi = 1e-9 + C(20e-12); parts = [("mains", "body", C(3e-12 / dist)), ("body", "earth", C(300e-12)), ("body", "amp", (40 if drl else 1) / zg), ("amp", "earth", C(10e-12) if battery else 1), ("body", "in1", 1 / z1), ("body", "in2", 1 / z2), ("in1", "amp", zi), ("in2", "amp", zi), ("mains", "in1", C(cl)), ("mains", "in2", C(.9 * cl))]
    N, known = ["body", "amp", "in1", "in2"], dict(mains=120, earth=0); G, I = np.zeros((4, 4), complex), np.zeros(4, complex)
    for p, q, y in parts:
        for m, n in ((p, q), (q, p)):
            if m in N:
                G[N.index(m), N.index(m)] += y
                if n in N: G[N.index(m), N.index(n)] -= y
                else: I[N.index(m)] += y * known[n]
    b, am, i1, i2 = np.linalg.solve(G, I); return abs(i1 - i2 + (b - am) / 10 ** (cmrr / 20)) * 2 * 2 ** .5 * 1e6
S = [dict(z1=z1, z2=z2, zg=2e4, cmrr=c, dist=d, shield=s, drl=dr, battery=ba) for z1, z2, c, d, s, dr, ba in ((5e3, 5e4, 110, .5, 0, 0, 1), (5e4, 5e4, 110, .5, 0, 0, 1), (5e3, 5e3, 80, 1, 1, 0, 0), (1e3, 2e5, 60, .2, 1, 1, 0), (2e4, 3e4, 120, 3, 0, 1, 1), (1e5, 1e5, 70, .7, 1, 0, 0))]
a = ask(f"return {json.dumps(S)}.map(q=>{{const r=M.hum(q);return [r.hum,...r.parts]}})"); h = [hum(**q) for q in S]
line(max(abs(x[0] / y - 1) for x, y in zip(a, h)) < 1e-6, "hum circuit, six settings: " + ", ".join(f"{x[0]:.3g}" for x in a) + " µV, equal to NumPy")
line(all(max(x[1:]) * .4 < x[0] < sum(x[1:]) * 1.05 for x in a), "the three bars add up to the hum (largest bar to sum)")
# 3. converter: step from the data sheet formula, rounding noise = step / sqrt(12), clipping
a = ask("return [[12,8,150],[14,12,-80],[16,24,60],[20,12,200],[16,1000,150]].map(([bits,gain,offset])=>{const r=M.adc({bits,gain,offset,n:20000}); return [bits,gain,r.lsb,P.sd(r.y.map((v,i)=>v-r.x[i])),r.clip]})")
line(all(abs(l / (2 * 4.5 / (g * 2 ** b) * 1e6) - 1) < 1e-9 for b, g, l, n, c in a), "converter step equals the data sheet formula")
line(all(abs(n / (l / 12 ** .5) - 1) < .05 for b, g, l, n, c in a[2:4]), "rounding noise is step / sqrt(12): " + ", ".join(f"{n:.3g} vs {l / 12 ** .5:.3g} µV" for b, g, l, n, c in a[2:4])); line(a[4][4] == 1 and a[2][4] == 0, "clips exactly when gain times offset leaves the range")
# 4. numbers in the text
r = json.loads((HERE.parent / "results/eegbci.json").read_text()); f = np.array(r["freqs"]); i = (f >= 7.5) & (f <= 12.5); v = np.median([np.sqrt(np.sum(np.array(p["psd"]["closed"])[i]) * (f[1] - f[0])) for p in r["people"]])
line(17.4 < v < 18.4, f"alpha waves, eyes closed: median {v:.1f} µV rms; outlet / alpha = {120e6 / v:.3g} = {20 * np.log10(120e6 / v):.0f} dB, paper stack {120e6 / v * 1e-4:.0f} m")
n = lambda R, B: (4 * 1.380649e-23 * 310 * R * B) ** .5 * 1e6; line(abs(n(1e4, 100) - .13) < .005 and abs(n(5e5, 100) - .92) < .03 and abs(n(1e6, 5e3) - 9.25) < .1, f"thermal noise: {n(1e4, 100):.2f}, {n(5e5, 100):.2f} and {n(1e6, 5e3):.1f} µV")
