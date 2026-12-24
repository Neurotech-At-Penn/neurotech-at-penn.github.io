#!/usr/bin/env python3
"""Chapters 0, 1 and 2 against SciPy, NumPy and theory. Needs the browser service.   python _build/tools/validate_ch012.py"""
import pathlib, sys
import numpy as np
from scipy.integrate import solve_ivp
sys.path.insert(0, str(pathlib.Path(__file__).resolve().parent))
from b import send
def ask(page, js):
    r = send({"url": f"primer/{page}.html", "boot": False, "timeout": 120000, "js": "()=>{const P=Primer,M=P.models;" + js + "}"}, 200)
    if r["err"]: print("page errors:", r["err"])
    return r["r"][0]
line = lambda good, t: print(("ok   " if good else "FAIL ") + t, flush=True)
rng = np.random.default_rng(1)

# Chapter 0: the closed loop. The difference between two runs with the same noise obeys the noise-free, linear equations exactly.
k, dt = 3.5, 1 / 60
def matrix(n, tau):     # state: p now and n steps back, then the cursor
    a = 1 - np.exp(-dt / tau) if tau else 1.; A = np.zeros((n + 2, n + 2)); A[0, 0], A[0, -1] = 1, -k * dt
    for i in range(1, n + 1): A[i, i - 1] = 1
    A[-1] = a * (A[n] if n else A[0]); A[-1, -1] += 1 - a; return A
grow = lambda n, tau: np.log(np.abs(np.linalg.eigvals(matrix(n, tau))).max()) / dt
for delay, tau in ((.1, .06), (.3, .06), (.5, .06), (.3, .3)):
    n = round(delay / dt)
    js = ask("loop", f"const o={{noise:.25,delay:{delay},tau:{tau},feedback:true}},A=new M.Loop(),B=new M.Loop(),d=[];for(let i=0;i<90;i++){{A.step(o);B.step(o)}}B.p[0]+=1e-6;for(let i=0;i<420;i++){{A.step(o);B.step(o);if(Math.abs(A.p[0])>1.59)break;d.push((B.c[0]-A.c[0])*1e6)}}return d")
    x = np.zeros(n + 2); x[0] = 1; mine = [0.]; A = matrix(n, tau)     # after the first step only the newest position has moved
    for i in range(419): x = A @ x; mine.append(x[-1])
    mine = np.array(mine[:len(js)]); e = np.abs(js - mine).max() / np.abs(mine).max()   # until the aim hits its limit, which no linear theory knows
    line(e < 1e-3 and len(js) > 100, f"loop, {delay * 1000:.0f} ms delay, {tau * 1000:.0f} ms smoothing: follows the linear theory within {e:.0e} for {len(js) * dt:.1f} s; a disturbance {'grows' if grow(n, tau) > 0 else 'fades'} at {abs(grow(n, tau)):.2f} per second")
crit = {tau: next(n for n in range(1, 90) if grow(n, tau) > 0) * dt for tau in (0, .06, .2)}
print("     smallest delay at which the loop swings out of control: " + ", ".join(f"{v * 1000:.0f} ms with {t * 1000:.0f} ms smoothing" for t, v in crit.items()) + f" (continuous theory without smoothing: {np.pi / 2 / k * 1000:.0f} ms)")

# Chapter 1: membrane voltage
RTF = 8.314462618 * 310.15 / 96485.33212 * 1000
got = ask("neurons", "return [M.nernst(5,140),M.nernst(145,10),M.ghk(5,140,145,10,.05),M.ghk(5,140,145,10,6.2)]")
ref = [RTF * np.log(5 / 140), RTF * np.log(145 / 10), RTF * np.log((5 + .05 * 145) / (140 + .05 * 10)), RTF * np.log((5 + 6.2 * 145) / (140 + 6.2 * 10))]
line(np.allclose(got, ref, atol=1e-4), "potassium {:.1f}, sodium {:+.1f}, at rest {:.1f}, peak of a spike {:+.1f} mV".format(*got))

# Hodgkin-Huxley: same equations, written independently, tight tolerances
u = lambda x: np.where(np.abs(x) < 1e-7, 1 - x / 2, x / np.expm1(np.where(np.abs(x) < 1e-7, 1, x)))
R = lambda v: (u(-(v + 40) / 10), 4 * np.exp(-(v + 65) / 18), .07 * np.exp(-(v + 65) / 20), 1 / (1 + np.exp(-(v + 35) / 10)), .1 * u(-(v + 55) / 10), .125 * np.exp(-(v + 65) / 80))
def hh(I, pulse, T=40):
    def f(on):
        def d(t, y):
            v, m, h, n = y; r = R(v); return [on * I - 120 * m ** 3 * h * (v - 50) - 36 * n ** 4 * (v + 77) - .3 * (v + 54.3), r[0] * (1 - m) - r[1] * m, r[2] * (1 - h) - r[3] * h, r[4] * (1 - n) - r[5] * n]
        return d
    r = R(-65.); y = [-65., r[0] / (r[0] + r[1]), r[2] / (r[2] + r[3]), r[4] / (r[4] + r[5])]; out = []; t0 = 0
    for on, t1 in ((1, min(pulse, T)), (0, T)):
        if t1 <= t0: continue
        ts = np.arange(round(t0) + 1, round(t1) + 1.); s = solve_ivp(f(on), (t0, t1), y, method="LSODA", rtol=1e-10, atol=1e-10, t_eval=ts); out += list(s.y[0]); y = s.y[:, -1]; t0 = t1
    return np.array(out)
for I, pulse in ((10, 1), (6.75, 1), (7, 1), (10, 40), (-5, 5)):
    js = np.array(ask("neurons", f"const h=new M.HH(),o=[];for(let i=0;i<800;i++){{h.step(.05,i<{round(pulse / .05)}?{I}:0);if(i%20===19)o.push(h.v)}}return o")); mine = hh(I, pulse); e = np.abs(js - mine).max()
    line(e < .1, f"Hodgkin-Huxley, {I} µA/cm² for {pulse} ms: within {e:.4f} mV, peak on the 1 ms grid {mine.max():.0f} mV")

# integrate and fire, driven by random input: an independent version with its own random numbers
def lif(nE, rE, wE, nI, rI, wI, T=2e5):
    n = int(T / .1); e = rng.poisson(nE * rE * 1e-4, n); i = rng.poisson(nI * rI * 1e-4, n); d = np.exp(-.1 / 20); v, ref, c = 0., 0., 0; drive = (e * wE - i * wI).tolist()
    for x in drive:
        if ref > 1e-9: ref -= .1; v = 0.; continue
        v = v * d + x
        if v >= 15: c += 1; v = 0.; ref = 2.
    return c / T * 1000
for s in ((100, 10, .8, 0, 0, 0), (200, 10, .5, 50, 10, .8), (400, 10, .4, 100, 10, 1.4)):
    js = ask("neurons", "return M.lif({nE:%g,rE:%g,wE:%g,nI:%g,rI:%g,wI:%g},2e5,P.rng(3))" % s); mine = lif(*s)
    line(abs(js - mine) < max(.05 * mine, .3), f"integrate and fire, {s[0]} exciting and {s[3]} inhibiting inputs: {js:.1f} against {mine:.1f} spikes per second")

# Chapter 2: reading a direction from many cells
def pop(pd, T, trials=3600):
    e = [[], []]; grid = np.linspace(0, 2 * np.pi, 1441)[:-1]; G = 20 + 15 * np.cos(grid[:, None] - pd); lG = np.log(G); S = G.sum(1) * T
    for t in np.linspace(0, 2 * np.pi, trials, endpoint=False):
        c = rng.poisson((20 + 15 * np.cos(t - pd)) * T); w = c / T - 20
        for k, a in enumerate((np.arctan2((w * np.sin(pd)).sum(), (w * np.cos(pd)).sum()), grid[np.argmax(lG @ c - S)])): e[k].append((a - t + np.pi) % (2 * np.pi) - np.pi)
    th = np.linspace(0, 2 * np.pi, 72, endpoint=False)[:, None]; J = (T * (15 * np.sin(pd - th)) ** 2 / (20 + 15 * np.cos(th - pd))).sum(1)
    return [*np.degrees(np.sqrt(np.mean(np.square(e), 1))), np.degrees(np.sqrt(np.mean(1 / J)))]
for n, uneven, T in ((12, 0, .2), (40, 0, .3), (200, 1, .2)):
    d = ask("brain", f"const p=new M.Pop({n},{uneven});return {{pd:p.pd,v:p.rms('vector',{T},3600),m:p.rms('ml',{T},3600),l:p.limit({T})}}"); js = np.degrees([d["v"], d["m"], d["l"]]); mine = pop(np.array(d["pd"]), T)
    line(np.all(np.abs(js[:2] / mine[:2] - 1) < .08) and abs(js[2] / mine[2] - 1) < 1e-9, f"{n} cells{' bunched up' if uneven else ''}, {T * 1000:.0f} ms: votes {js[0]:.1f}° ({mine[0]:.1f}°), best fit {js[1]:.1f}° ({mine[1]:.1f}°), limit {js[2]:.1f}° ({mine[2]:.1f}°)")

# oscillators: theory says r = sqrt(1 - 2 gamma / K) above K = 2 gamma and nothing below
for K in (1, 3, 4, 6):
    r = ask("brain", f"const k=new M.Kura(160);let s=0,n=0;for(let i=0;i<40000;i++){{k.step(.0005,{K},1);if(i>10000){{s+=k.R;n++}}}}return s/n"); th = np.sqrt(1 - 2 / K) if K > 2 else 0
    line(abs(r - th) < (.03 if K > 2 else .2), f"oscillators, coupling {K}: synchrony {r:.3f}, theory {th:.3f}" + ("" if K > 2 else " (a small crowd never cancels completely)"))
