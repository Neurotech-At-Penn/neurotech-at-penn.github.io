#!/usr/bin/env python3
"""Chapter 3: the layered-sphere head model against an independent solver and MNE, and averaging against theory.
    python _build/tools/validate_ch3.py"""
import pathlib, sys
import numpy as np
from numpy.polynomial import legendre as leg
sys.path.insert(0, str(pathlib.Path(__file__).resolve().parent))
from b import send
ok = lambda name, err, tol: print(f"{'ok  ' if err < tol else 'FAIL'} {name}: {err:.2g}")
def ask(js):
    r = send({"url": "primer/recording.html", "boot": False, "timeout": 60000, "js": "()=>{const P=Primer,M=P.models;" + js + "}"})
    if r["err"]: print("page errors:", r["err"])
    return r["r"][0]
rng = np.random.default_rng(1); E = rng.normal(size=(60, 3)); E[:, 2] = np.abs(E[:, 2]); E /= np.linalg.norm(E, axis=1)[:, None]
R4, S15, S80 = [80, 81, 85, 92], [.33, 1.79, .33 / 15, .33], [.33, 1.79, .33 / 80, .33]
CASES = [([0, 0, 74], [0, 0, 100], R4, S15), ([30, 0, 60], [100, 0, 0], R4, S15), ([-40, 0, 20], [30, 0, 80], R4, S80), ([20, 10, 30], [10, 50, -20], R4, [.33] * 4), ([0, 0, 40], [100, 0, 0], R4, S80)]
page = ask(f"const E={E.tolist()}; return {[[list(map(float, p)), list(map(float, q)), r, s] for p, q, r, s in CASES]}.map(([p,q,r,s])=>{{const V=M.dipole(p,q,M.shells(r,s),r[r.length-1],s[s.length-1]); return E.map(V)}})")
def solve(p, q, r, s, nmax=70):                       # from first principles: match voltage and current at every boundary, one spherical harmonic at a time (µV, mm, nAm)
    p, q = np.array(p, float), np.array(q, float); b = np.linalg.norm(p); u = p / b; qr = q @ u; qt = q - qr * u; N, R = len(r), r[-1]; V = np.zeros(len(E)); c = E @ u
    for n in range(1, nmax + 1):                       # in shell k: V = A_k (x/R)^n + B_k (R/x)^(n+1); B_0 is set by the source
        M = np.zeros((2 * N - 1, 2 * N - 1)); rhs = np.zeros(2 * N - 1); col = lambda k, j: None if (k == 0 and j == 1) else (0 if k == 0 else 2 * k - 1 + j)
        def put(row, k, x, w, der):
            a = (n * (x / R) ** (n - 1), -(n + 1) * (R / x) ** (n + 2)) if der else ((x / R) ** n, (R / x) ** (n + 1))
            for j in (0, 1):
                if col(k, j) is None: rhs[row] -= w * a[j]
                else: M[row, col(k, j)] += w * a[j]
        for k in range(N - 1): put(2 * k, k, r[k], 1, 0); put(2 * k, k + 1, r[k], -1, 0); put(2 * k + 1, k, r[k], s[k], 1); put(2 * k + 1, k + 1, r[k], -s[k + 1], 1)
        put(2 * N - 2, N - 1, R, 1, 1); a = np.linalg.solve(M, rhs); surf = a[-2] + a[-1]
        cn = np.zeros(n + 1); cn[n] = 1; src = (n * qr * leg.legval(c, cn) + (E @ qt) * leg.legval(c, leg.legder(cn))) * b ** (n - 1) / R ** (n + 1)
        V += surf * src / (4 * np.pi * s[0])
    return V * 1000
for (p, q, r, s), v in zip(CASES, page): w = solve(p, q, r, s); ok(f"sphere, dipole at {p}, moment {q}, skull 1/{s[0] / s[2]:.0f} (relative)", np.abs(w - v).max() / np.abs(w).max(), 2e-4)
import mne; mne.set_log_level("ERROR")
info = mne.create_info([f"E{i}" for i in range(len(E))], 1000., "eeg"); info.set_montage(mne.channels.make_dig_montage({f"E{i}": e * .092 for i, e in enumerate(E)}, nasion=[0, .092, 0], lpa=[-.092, 0, 0], rpa=[.092, 0, 0], coord_frame="head"))
for (p, q, r, s), v in zip(CASES[:3], page):
    sph = mne.make_sphere_model((0, 0, 0), .092, info, relative_radii=[x / 92 for x in r], sigmas=s); pos = dict(rr=np.array([p]) / 1000., nn=np.array([[0, 0, 1.]]))
    src = mne.setup_volume_source_space(pos=pos, sphere=sph, sphere_units="m", mindist=0.); fwd = mne.make_forward_solution(info, None, src, sph, eeg=True, meg=False, mindist=0.); G = fwd["sol"]["data"] @ np.array(q) * 1e-9 * 1e6
    v = np.array(v); v = v - v.mean(); G = G - G.mean(); print(f"     MNE {mne.__version__}, dipole at {p}: largest difference {np.abs(G - v).max() / np.abs(v).max():.2%} of the peak, correlation {np.corrcoef(G, v)[0, 1]:.6f}")
res = ask("const o=[]; for(const N of [10,40,160]){const e=[]; for(let s=0;s<60;s++){const r=P.rng(900+s),m=new Float64Array(250); for(let k=0;k<N;k++){const x=M.erpTrial(r,12,0,false); for(let i=0;i<250;i++) m[i]+=x[i]/N;} let v=0; for(let i=0;i<250;i++) v+=(m[i]-M.erpTrue(-200+i*4))**2/250; e.push(v);} o.push([N,Math.sqrt(P.mean(e))]);} return o")
k = res[0][1] * np.sqrt(res[0][0])
for N, v in res: print(f"{'ok  ' if abs(v * np.sqrt(N) / k - 1) < .1 else 'FAIL'} averaging {N} trials leaves {v:.2f} µV; times √N = {v * np.sqrt(N):.1f}")
