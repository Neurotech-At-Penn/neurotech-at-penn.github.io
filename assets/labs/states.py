"""Find the moment a plan becomes a movement, from spikes alone.

A monkey sees a target, waits for a go signal, and reaches. A hidden Markov model with two states
gets the spikes of 142 cells and nothing else. When does it switch, and when does the hand move?

    python3 states.py            100 reaches, 29 MB
    python3 states.py medium     250 reaches, 77 MB
    python3 states.py large      500 reaches, 149 MB

Needs NumPy and h5py. Recordings: M. Churchland and M. Kaufman 2022, DANDI 000138 to 000140, CC BY 4.0.
From the Neurotech Primer, chapter D5."""
import os, sys, time, urllib.request
import numpy as np, h5py

WHICH = sys.argv[1] if len(sys.argv) > 1 else "small"
FILES = {"small": "7821971e-c6a4-4568-8773-1bfa205c13f8", "medium": "7ef450a8-8684-42e2-8598-cd38ca2b2e50", "large": "e67b57b2-e9ad-4d95-b9e3-1262997360dc"}
START, STOP, BIN = -0.3, 0.8, 0.02          # seconds around the go signal, never around the movement: that would give the answer away


def load(which):
    name = f"maze_{which}.nwb"
    if not os.path.exists(name):
        print("downloading", name)
        urllib.request.urlretrieve(f"https://api.dandiarchive.org/api/assets/{FILES[which]}/download/", name + ".part")
        os.rename(name + ".part", name)
    with h5py.File(name, "r") as f:
        go, move = f["intervals/trials/go_cue_time"][:], f["intervals/trials/move_onset_time"][:]
        times, ends = f["units/spike_times"][:], f["units/spike_times_index"][:].astype(int)
    edges = go[:, None] + START + BIN * np.arange(round((STOP - START) / BIN) + 1)
    cells = [np.sort(times[a:b]) for a, b in zip(np.r_[0, ends[:-1]], ends)]
    return np.stack([np.diff(np.searchsorted(c, edges), axis=1) for c in cells], 2).astype(float), move - go


def listen(X, model):
    """Forward and backward through every reach. Returns the probability of each state in each bin."""
    rate, A, first = model
    logp = X @ np.log(rate).T - rate.sum(1)
    top = logp.max(2, keepdims=True)
    p, (n, T, K) = np.exp(logp - top), logp.shape
    a, b, c = np.zeros((n, T, K)), np.ones((n, T, K)), np.zeros((n, T))
    for t in range(T):
        now = (a[:, t - 1] @ A if t else first) * p[:, t]       # where could it be, and does that fit the spikes?
        c[:, t] = now.sum(1)
        a[:, t] = now / c[:, t, None]
    for t in range(T - 2, -1, -1):
        b[:, t] = (p[:, t + 1] * b[:, t + 1]) @ A.T / c[:, t + 1, None]
    moves = A * np.einsum("nti,ntj->ij", a[:, :-1] / c[:, 1:, None], p[:, 1:] * b[:, 1:])
    return a * b, moves, np.log(c).sum() + top.sum()


def learn(X, K, seed=0, rounds=40):
    rng, mean = np.random.default_rng(seed), X.mean((0, 1)) + 1e-3
    model = mean * np.exp(0.2 * rng.standard_normal((K, X.shape[2]))), np.full((K, K), 0.03 / max(K - 1, 1)) + np.eye(K) * (0.97 - 0.03 / max(K - 1, 1)), np.full(K, 1 / K)
    for _ in range(rounds):
        g, moves, score = listen(X, model)
        A, first = moves + 1e-3, g[:, 0].sum(0) + 1e-3
        model = (np.einsum("ntk,ntc->kc", g, X) + 0.5 * mean) / (g.sum((0, 1))[:, None] + 0.5), A / A.sum(1, keepdims=True), first / first.sum()
    return model, score


def switch(X, seed=0, find=slice(None)):
    """The bin in which each reach changes state, by models that learned from the other reaches."""
    t, out, order = START + BIN * (np.arange(X.shape[1]) + 0.5), np.full(len(X), -1), np.random.default_rng(seed).permutation(len(X))
    weight = np.zeros((len(X), X.shape[2]))
    for k in range(5):
        test, train = order[k::5], np.setdiff1d(order, order[k::5])
        model = max((learn(X[train], 2, s) for s in range(2)), key=lambda m: m[1])[0]
        g = listen(X[train], model)[0]
        late = np.argmax(g[:, t > 0.5].mean((0, 1)) - g[:, t < 0.1].mean((0, 1)))
        p = listen(X[test][:, :, find], (model[0][:, find], *model[1:]))[0][:, :, late]
        out[test] = [next((i for i in range(len(t)) if t[i] > 0 and q[i] > 0.5), -1) for q in p]
        weight[test] = np.log(model[0][late] / model[0][1 - late])
    return out, weight


def width(X, halves=6):
    """Half of the cells choose the moment. How long does the change take in the other half?"""
    lines, W = [], round(0.3 / BIN)
    for s in range(halves):
        cells = np.random.default_rng(100 + s).permutation(X.shape[2])
        at, w = switch(X, s, cells[::2])
        lines += [X[i, k - W:k + W][:, cells[1::2]] @ w[i, cells[1::2]] for i, k in enumerate(at) if k >= W and k + W < X.shape[1]]
    y = np.mean(lines, 0)
    y = (y - y[:6].mean()) / (y[-6:].mean() - y[:6].mean())
    up = lambda level: next(i + (level - y[i]) / (y[i + 1] - y[i]) for i in range(5, 2 * W - 1) if y[i] < level <= y[i + 1])
    return 1000 * BIN * (up(0.9) - up(0.1))


X, wait = load(WHICH)
t0, n, rng = time.time(), len(X), np.random.default_rng(5)
match = lambda at, use=True: np.corrcoef(at[(at >= 0) & use], wait[(at >= 0) & use])[0, 1]
print(f"{n} reaches, {X.shape[2]} cells, from {-START} s before to {STOP} s after the go signal")
at = switch(X)[0]
print(f"1  the state switches {1000 * np.median((wait - START - BIN * (at + 0.5))[at >= 0]):.0f} ms before the hand moves (median, found in {np.mean(at >= 0):.0%} of reaches)")
print(f"   switch and movement, reach by reach: r = {match(at):.2f}, without the slowest 5% {match(at, wait <= np.quantile(wait, 0.95)):.2f}")
mixed = np.stack([X[rng.permutation(n), :, c] for c in range(X.shape[2])], 2)
print(f"   with every cell taken from a different reach: r = {match(switch(mixed)[0]):.2f}")
order = rng.permutation(n)
new, old = X[order[: n // 5]], X[order[n // 5:]]
print(f"2  bits per spike on {len(new)} new reaches, better than one state")
for m in (len(old) // 4, len(old) // 2, len(old)):
    flat = old[:m].mean((0, 1)) + 1e-3
    base, sizes = (new @ np.log(flat)).sum() - flat.sum() * new.shape[0] * new.shape[1], [2, 3, 4, 6, 8, 11, 15, 20, 28]
    gain = [(listen(new, learn(old[:m], K, 0, 25)[0])[2] - base) / new.sum() / np.log(2) for K in sizes if K <= m / 2]
    print(f"   learned from {m:3d}: " + "  ".join(f"{K}: {v:.3f}" for K, v in zip(sizes, gain)) + f"   best {sizes[int(np.argmax(gain))]}")
X, at = X[at >= 0], at[at >= 0]
before = np.arange(X.shape[1]) < at[:, None]   # fake reaches with exactly one true jump in each, at the moment found above
fake = rng.poisson(np.where(before[:, :, None], X[before].mean(0), X[~before].mean(0))).astype(float)
print(f"3  the change takes {width(X):.0f} ms. Fake reaches with one true jump: {width(fake):.0f} ms")
print(f"   {time.time() - t0:.0f} seconds of work")
