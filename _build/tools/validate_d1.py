"""Chapter D1: the three models behind the benches against NumPy and SciPy. Needs the browser service (see HANDOFF, section 3)."""
import sys, json; sys.path.insert(0, __file__.rsplit("/", 1)[0])
import numpy as np
from scipy.optimize import least_squares
from b import send
rng = np.random.default_rng(1)

FIT = []                                                         # 1 · one person's reaches with a known A and B
for A, B in [(0.98, 0.2), (0.95, 0.1), (0.9, 0.4), (1.0, 0.05)]:
    p, tr = 0.0, []
    for n in range(60):
        h = 3 - p + 3 * rng.standard_normal(); e = h + (40 if 8 <= n < 44 else 0); tr.append({"h": h, "e": e}); p = A * p + B * e
    FIT.append((A, B, tr))
CHASE = [(0.12, 1.0, 20, 0), (0.7, 1.0, 1, 0), (0.05, 0.5, 5, 1), (0.02, 0.8, 20, 1), (0.3, 1.5, 5, 0)]  # 2 · b, c, K, start over at night
PLANE = [(40, 0), (120, 0), (0, 60), (0, 90), (35, 50)]          # 3 · turn, tilt
r = send({"url": "primer/colearning.html", "boot": False, "timeout": 60000, "js": """()=>{const M=Primer.models,[F,C,L]=""" + json.dumps([[t for _, _, t in FIT], CHASE, PLANE]) + """;
  return {fit:F.map((t)=>M.fitLearner(t)), chase:C.map(([b,c,K,n])=>{const q=M.chase({b,c,K,night:!!n});return {E:q.E,rms:q.rms,f:M.leftover(b,c,K),l:M.leftover(b,M.landing(b,K),K)}}),
  plane:L.map(([turn,tilt])=>[0,1,2].map((stage)=>Primer.mean(M.offman({turn,tilt,stage}).pat.map((p)=>p.go))))}}"""}); assert not r["err"], r["err"]; page = r["r"][0]

err = []
for (A, B, tr), pg in zip(FIT, page["fit"]):                     # page: grid search. Here: least squares on the same model
    h = np.array([t["h"] for t in tr]); e = np.array([t["e"] for t in tr])
    def res(q):
        p, out = 0.0, []
        for i in range(60): out.append(h[i] - (q[2] - p)); p = q[0] * p + q[1] * e[i]
        return out
    ls = least_squares(res, [0.95, 0.2, 0], bounds=([0.8, 0, -40], [1, 1, 40])).x; err.append((abs(pg["A"] - ls[0]), abs(pg["B"] - ls[1])))
    print(f"fit    true A {A:.2f} B {B:.2f}   page {pg['A']:.2f} {pg['B']:.2f}   SciPy {ls[0]:.3f} {ls[1]:.3f}")
assert max(a for a, _ in err) < 0.011 and max(b for _, b in err) < 0.021; print("       within one grid step")

for (b, c, K, night), q in zip(CHASE, page["chase"]):            # exact recursion against 40,000 simulated people, and the formula for one block
    N, R = 120, 40000; p = np.zeros(R); d = np.zeros(R); S = np.zeros(R); m, sq, se = [], 0.0, []
    for n in range(N):
        if night and n and n % 60 == 0: d[:] = 0; S[:] = 0
        e = 40 - p - d; m.append(e.mean()); se.append(e.std() / R ** .5); o = e + 6 * rng.standard_normal(R); sq += (o ** 2).mean(); p += b * o; S += o
        if (n + 1) % K == 0: d += c * S / K; S[:] = 0
    rms = np.sqrt(sq / N); f = q["E"][K] / q["E"][0]; z = np.abs(np.array(q["E"]) - m).max(); assert z < 5 * max(se) + 1e-9 and abs(q["rms"] - rms) < 0.03 and abs(f - q["f"]) < 1e-9 and abs(q["l"]) < 1e-9
    print(f"chase  b {b:.2f} c {c:.1f} K {K:2d} {'night' if night else '     '} rms {q['rms']:.3f} / {rms:.3f}   mean miss differs by {z:.3f} at most   one block leaves {f:+.4f} / {q['f']:+.4f}")

for (turn, tilt), pg in zip(PLANE, page["plane"]):               # against a brute-force search for the best pattern, in a random plane in 3-D
    f, t = np.radians([turn, tilt]); Q, _ = np.linalg.qr(rng.standard_normal((3, 3))); a1, a2, n = Q.T; c1 = np.cos(f) * a1 + np.sin(f) * a2; c2 = -np.sin(f) * a1 + np.cos(f) * a2; Bm = np.stack([np.cos(t) * c1 + np.sin(t) * n, c2]); L = np.stack([a1, a2], 1); now, day = [], []
    for k in range(8):
        g = np.array([np.cos(k * np.pi / 4), np.sin(k * np.pi / 4)]); z = np.linspace(0, 2 * np.pi, 7201); day.append((g @ Bm @ L @ np.stack([np.cos(z), np.sin(z)])).max()); now.append(g @ Bm @ L @ g)
    assert abs(pg[0] - np.mean(now)) < 1e-6 and abs(pg[1] - np.mean(day)) < 1e-6; print(f"plane  turn {turn:3d} tilt {tilt:2d}   just switched {pg[0]:.3f} / {np.mean(now):.3f}   one day {pg[1]:.3f} / {np.mean(day):.3f}   two weeks {pg[2]:.3f}")
print("all agree")
