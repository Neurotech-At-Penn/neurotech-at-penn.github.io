#!/usr/bin/env python3
"""Chapter 8 checks: every model on the page against NumPy and SciPy. Needs browserd.py running.

Usage (from _build/):  $Q tools/validate_ch08.py
"""
import json
import sys

import numpy as np
from scipy.integrate import solve_ivp

sys.path.insert(0, "tools")
from b import send  # noqa: E402

bad = 0


def check(name, ok, note=""):
    global bad
    bad += not ok
    print(("ok   " if ok else "FAIL ") + name + (f"  ({note})" if note else ""))


def js(code):
    r = send({"url": "primer/mechatronics.html", "boot": False, "timeout": 60000, "js": "()=>{const P=Primer,M=P.models;" + code + "}"})
    if r["err"]:
        print("page errors:", r["err"])
    v = r["r"][0]
    return json.loads(v) if isinstance(v, str) else v


# ---- muscle signal to command
SET = [(100, 60, 0), (5, 60, 0), (100, 80, 40), (60, 90, 50), (400, 50, 0)]
d = js("const raw=M.emgRaw(); return JSON.stringify({raw, runs:" + json.dumps(SET) + ".map(([win,on,gap])=>{const r=M.emg({win,on,gap},raw); return {env:Array.from(r.env),st:Array.from(r.st),extra:r.extra,delay:r.missed?null:r.delay}})})")
raw = np.array(d["raw"])
f, p = np.fft.rfftfreq(len(raw), 1e-3), np.abs(np.fft.rfft(raw)) ** 2
check("raw signal lies between 20 and 400 Hz", p[(f > 18) & (f < 410)].sum() / p.sum() > 0.97, f"{100 * p[(f > 18) & (f < 410)].sum() / p.sum():.1f}% of the power")
TRY = [(700, 1900), (2700, 3250), (4000, 5300)]
for (win, on, gap), r in zip(SET, d["runs"]):
    env = np.convolve(np.abs(raw), np.ones(win) / win)[: len(raw)]
    st, k = np.zeros(len(raw), int), 0
    for i, v in enumerate(env):
        k = int(v > on - gap) if k else int(v > on)
        st[i] = k
    sw = [(i, st[i]) for i in range(len(st)) if st[i] != (st[i - 1] if i else 0)]
    lat = []
    for a, b in TRY:
        u = [i - a for i, q in sw if q == 1 and a <= i < b]
        z = [i - b for i, q in sw if q == 0 and b <= i < b + 900]
        lat += [u[0] if u else np.inf, z[-1] if z else np.inf]
    delay = None if np.isinf(lat).any() else float(np.mean(lat))
    same = np.array_equal(st, r["st"]) and np.abs(env - r["env"]).max() < 1e-8 and max(0, len(sw) - 6) == r["extra"] and (delay is None) == (r["delay"] is None) and (delay is None or abs(delay - r["delay"]) < 1e-9)
    check(f"window {win} ms, close above {on}, open {gap} lower", same, f"{r['extra']} unwanted, delay {delay if delay is None else round(delay)} ms")

# ---- motor and gears
runs = [(40, 0.5), (90, 0.5), (175, 0.5), (300, 1.5), (250, 0.1), (400, 1.0)]
o = js("return JSON.stringify({C:M.MOTOR, r:" + json.dumps(runs) + ".map(([N,m])=>M.motor({N,m})), scan:Array.from({length:3910},(_,i)=>M.motor({N:10+i/10,m:.5}).w)})")
V, R, k, eta, L = (o["C"][x] for x in ("V", "R", "k", "eta", "L"))
for (N, m), r in zip(runs, o["r"]):
    I, w = np.linalg.solve([[R, k * N], [N * eta * k, 0]], [V, m * 9.81 * L])
    if w <= 0:
        I, w = V / R, 0.0
    check(f"motor with {N}:1 and {m} kg", abs(I - r["I"]) < 1e-12 and abs(w - r["w"]) < 1e-12 and abs(I * I * R - r["heat"]) < 1e-10, f"{w * 60 / 2 / np.pi:.1f} rpm, {I:.2f} A, {I * I * R:.1f} W of heat")
N = 10 + np.arange(3910) / 10
best = N[int(np.argmax(o["scan"]))]
wm = max(o["scan"]) * best
check("the best ratio runs the motor at half its free speed", abs(wm / (V / k) - 0.5) < 0.002 and abs(best - o["r"][0]["best"]) < 0.11, f"{best:.1f}:1, {wm / (V / k):.3f} of free speed")

# ---- one joint, one controller: the same loop, with the arm integrated by SciPy instead of the page's own steps
SETS = [dict(kp=8, ki=0, kd=0, delay=0), dict(kp=60, ki=0, kd=0, delay=0), dict(kp=20, ki=30, kd=1.2, delay=0, push=True), dict(kp=30, ki=40, kd=1.5, delay=50)]
o = js("return JSON.stringify({J:M.JOINT, r:" + json.dumps(SETS) + ".map((q)=>{const r=M.pid(q); return {deg:r.deg.filter((_,i)=>i%10===0),err:r.err,over:r.over,wob:r.wob}})})")
J, b, mgl, top = (o["J"][x] for x in ("J", "b", "mgl", "max"))
for q, r in zip(SETS, o["r"]):
    th, om, out, I, ref = [0.0], [0.0], [], 0.0, np.radians(60)
    for i in range(5000):
        j = max(0, i - q["delay"])
        e = ref - th[j]
        un = q["kp"] * e + q["ki"] * I - q["kd"] * om[j]
        u = min(top, max(-top, un))
        if u == un or un * e < 0:
            I += e * 1e-3
        t = u + (-4 if q.get("push") and 3000 <= i < 3200 else 0)
        s = solve_ivp(lambda _, y: [y[1], (t - b * y[1] - mgl * np.sin(y[0])) / J], (0, 1e-3), [th[-1], om[-1]], method="DOP853", rtol=1e-10, atol=1e-12)
        th.append(s.y[0, -1])
        om.append(s.y[1, -1])
    deg = np.degrees(th)
    gap = np.abs(deg[::10] - r["deg"]).max()
    # a loop that swings out of control magnifies rounding, so it gets a wider limit
    check("controller " + str(q), gap < (1e-6 if r["wob"] < 5 else 1e-2), f"largest difference {gap:.1e} degrees; ends {r['err']:.2f} off, overshoot {60 * r['over']:.0f} degrees")
check("P alone stops where gravity balances it", abs(8 * np.radians(o["r"][0]["err"]) - mgl * np.sin(np.radians(60 - o["r"][0]["err"]))) < 1e-3, f"{o['r'][0]['err']:.2f} degrees below the target")

# ---- grip
o = js("return JSON.stringify(M.THINGS.map((t)=>[.8,3.5,4,6,12,30].map((squeeze)=>[0,1].map((wet)=>{const r=M.grip({squeeze,wet},t); return {t,squeeze,wet,state:r.state,at:r.at,mu:r.mu,F:Array.from(r.F),acc:Array.from(r.acc),slip:r.slip[r.at-1]}}))).flat(2))")
wrong = []
for r in o:
    F, a, m = np.array(r["F"]), np.array(r["acc"]), r["t"]["m"]
    n = min(r["at"], len(F))
    slides = bool((2 * r["mu"] * F[450:n] < m * (9.81 + a[450:n])).any())
    broken = bool((F[: n + 1] > r["t"]["crush"]).any())
    if slides != (r["slip"] > 0) or broken != (r["state"] == "crushed") or (r["state"] == "dropped" and not slides):
        wrong.append((r["t"]["id"], r["squeeze"], r["wet"], r["state"]))
check("36 grips: slides exactly when 2µF < m(g + a), breaks exactly above its limit", not wrong, str(wrong or "all agree"))
need = js("return JSON.stringify(M.THINGS.map((t)=>[M.need(t.m,.5),M.need(t.m,.3,2.5)]))")
check("least force m(g + a)/2µ", np.allclose(need, [[m * 9.81 / 1.0, m * 12.31 / 0.6] for m in (0.06, 0.25, 0.75)], atol=1e-12), ", ".join(f"{a:.2f} N" for a, _ in need))

# ---- arm
o = js("""const o=[]; for(let x=-54;x<=54;x+=4)for(let y=-54;y<=54;y+=4){const d=Math.hypot(x,y); if(d<4.2||d>55.8)continue; for(const f of [false,true]){const q=M.inv(x,y,f),p=M.fwd(q.a,q.e),J=M.jac(q.a,q.e),v=M.rates(q.a,q.e,3,-7); o.push([x,y,q.a,q.e,p[0],p[1],J[0][0],J[0][1],J[1][0],J[1][1],v[0],v[1],q.out?1:0]);}} return JSON.stringify(o)""")
A = np.array(o)
l1, l2 = 30, 26
fk = lambda a, e: np.array([l1 * np.cos(a) + l2 * np.cos(a + e), l1 * np.sin(a) + l2 * np.sin(a + e)])
check("forward(inverse(p)) = p", max(np.abs(A[:, 4] - A[:, 0]).max(), np.abs(A[:, 5] - A[:, 1]).max(), np.abs(fk(A[:, 2], A[:, 3]).T - A[:, :2]).max()) < 1e-9 and not A[:, 12].any(), f"{len(A)} positions, both elbows")
h = 1e-6
num = np.concatenate([(fk(A[:, 2] + h, A[:, 3]) - fk(A[:, 2] - h, A[:, 3])) / 2 / h, (fk(A[:, 2], A[:, 3] + h) - fk(A[:, 2], A[:, 3] - h)) / 2 / h])
check("Jacobian equals numerical derivatives", np.abs(num - A[:, [6, 8, 7, 9]].T).max() < 1e-6)
check("det J = l1 l2 sin(elbow)", np.abs(A[:, 6] * A[:, 9] - A[:, 7] * A[:, 8] - l1 * l2 * np.sin(A[:, 3])).max() < 1e-9)
check("joint speeds give back the hand speed", max(np.abs(A[:, 6] * A[:, 10] + A[:, 7] * A[:, 11] - 3).max(), np.abs(A[:, 8] * A[:, 10] + A[:, 9] * A[:, 11] + 7).max()) < 1e-6)
print("all ok" if not bad else f"{bad} FAILED")
sys.exit(bool(bad))
