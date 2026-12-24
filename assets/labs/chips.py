"""How little can you send? 96 electrodes in motor cortex, and a radio that has to stay cool.

A monkey reached for targets for six minutes. This script predicts the speed of the hand from the spikes, and then it throws
things away: names, milliseconds, bits, electrodes. After each step it asks how much of the prediction is left.

    python3 chips.py                      84 MB on the first run, then under a minute
    python3 chips.py indy_20161212_02     another day, 98 MB (47 files are listed at zenodo.org/records/3854034)

Needs NumPy and h5py. Recordings: O'Doherty, Cardoso, Makin and Sabes 2020, Zenodo, CC BY 4.0.
From the Neurotech Primer, chapter D7."""
import os, sys, time, urllib.request
import numpy as np, h5py

DAY = sys.argv[1] if len(sys.argv) > 1 else "indy_20161005_06"
STEP, LAGS, RIDGE, FOLDS = 50, 10, 1000, 10           # predict every 50 ms, from the last half second, tested on ten parts


def load(day):
    """Which electrode crossed its threshold in which millisecond, once with all cells of an electrode together and once cell by cell."""
    name = f"{day}.mat"
    if not os.path.exists(name):
        print("downloading", name)
        urllib.request.urlretrieve(f"https://zenodo.org/records/3854034/files/{name}?download=1", name + ".part")
        os.rename(name + ".part", name)
    with h5py.File(name, "r") as f:
        t, hand, spikes, shapes = f["t"][0], f["cursor_pos"][:], f["spikes"], f["wf"]
        size = [sum(f[r].id.get_storage_size() for r in cells[:].flat) / 1e6 for cells in (shapes, spikes)]
        ms = int((t[-1] - t[0]) * 1000) // 600 * 600
        train = lambda times: np.bincount(np.clip(((times - t[0]) * 1000).astype(int), 0, ms), minlength=ms + 1)[:ms] > 0
        cell = lambda ref: f[ref][0] if f[ref].dtype == float else np.zeros(0)        # empty slots hold two zeros
        slots = [[cell(spikes[k, c]) for k in range(spikes.shape[0])] for c in range(spikes.shape[1])]
    all_cells = np.array([train(np.concatenate(s)) for s in slots])
    by_name = np.array([train(x) for s in slots for x in s if len(x) > 50])
    edges = t[0] + np.arange(ms // STEP + 1) * STEP / 1000
    speed = np.diff([np.interp(edges, t, p) for p in hand], axis=1) / (STEP / 1000)
    print(f"{day}: {len(slots)} electrodes, {ms / 1000:.0f} s, {all_cells.mean() * 1000:.1f} spikes per second and electrode")
    print(f"the file holds {os.path.getsize(name) / 1e6:.0f} MB. {size[0]:.0f} of them are shapes of spikes, {size[1]:.0f} are their times\n")
    return all_cells, by_name, speed


def counts(spikes, wait):
    """Spikes in every interval of so many milliseconds."""
    return spikes.reshape(len(spikes), -1, wait).sum(2)


def arrive(numbers, wait):
    """What the receiver knows every 50 ms. A count can only be sent when its interval is over."""
    last = np.arange(1, numbers.shape[1] * wait // STEP + 1) * STEP // wait - 1
    return np.where(last >= 0, numbers[:, last], 0) * STEP / wait


def score(X, keep=None):
    """R² of the hand's speed. Ridge regression, always tested on a part it has not seen. With keep, only the electrodes that
    mattered most in the other nine parts are used."""
    m, n = len(X), X.shape[1]
    F = np.concatenate([np.pad(X, ((0, 0), (lag, 0)))[:, :n] for lag in range(LAGS)] + [np.ones((1, n))]).T.astype(float)
    Y, guess = speed.T, np.zeros((n, 2))
    FF, FY, small = F.T @ F, F.T @ Y, RIDGE * np.diag(np.r_[np.ones(m * LAGS), 0])
    for part in np.array_split(np.arange(n), FOLDS):
        A, B, use = FF - F[part].T @ F[part] + small, FY - F[part].T @ Y[part], np.arange(m * LAGS + 1)
        W = np.linalg.solve(A, B)
        if keep:
            matters = np.linalg.norm(W[:-1].reshape(LAGS, m, 2).sum(0), axis=1) * np.delete(X, part, 1).std(1)
            use = np.r_[(np.argsort(-matters)[:keep] + m * np.arange(LAGS)[:, None]).ravel(), m * LAGS]
            W = np.linalg.solve(A[np.ix_(use, use)], B[use])
        guess[part] = F[part][:, use] @ W
    return 1 - ((Y - guess) ** 2).sum() / ((Y - Y.mean(0)) ** 2).sum()


def flip(numbers, bits, p):
    """Every bit arrives wrong with probability p."""
    for k in range(bits):
        numbers = numbers ^ ((rng.random(numbers.shape) < p) << k)
    return numbers


spikes, names, speed = load(DAY)
rng, t0, E = np.random.default_rng(1), time.time(), len(spikes)
row = lambda what, bits, r2: print(f"   {what:<44}{bits:>8,.0f}   {bits * E:>10,.0f}   {r2:.2f}")

print("1  what is sent                         bits per second: electrode        total     R²")
print(f"   {'every voltage, in a clinical system':<44}{30000 * 16:>8,}   {30000 * 16 * E:>10,}")
row("a bit per millisecond, and which cell it was", 1000 * len(names) / E, score(arrive(counts(names, 50), 50)))
row("a bit per millisecond", 1000, score(arrive(counts(spikes, 50), 50)))
for wait, bits in ((50, 3), (50, 2), (50, 1), (100, 3), (100, 2), (200, 4), (300, 4)):
    row(f"a count every {wait} ms, up to {2 ** bits - 1}", bits * 1000 / wait, score(arrive(np.minimum(counts(spikes, wait), 2 ** bits - 1), wait)))

print("\n2  bits that arrive wrong        " + "".join(f"{p:>9}" for p in ("none", "1:10,000", "1:1,000", "1:300", "1:100", "1:30")))
chances, three = (0, 1e-4, 1e-3, 1 / 300, 0.01, 1 / 30), np.minimum(counts(spikes, 50), 7)
print("   R² with a bit per millisecond " + "".join(f"{score(arrive(counts(flip(spikes.astype(int), 1, p), 50), 50)):9.2f}" for p in chances))
print("   R² with 3 bits every 50 ms    " + "".join(f"{score(arrive(flip(three, 3, p), 50)):9.2f}" for p in chances))

sizes = [m for m in (96, 64, 48, 32, 24, 16, 8) if m <= E]
print("\n3  electrodes                    " + "".join(f"{m:8}" for m in sizes))
print("   R² with a random choice       " + "".join(f"{np.mean([score(three[rng.permutation(E)[:m]]) for _ in range(5)]):8.2f}" for m in sizes))
print("   R² with the best ones         " + "".join(f"{score(three, m):8.2f}" for m in sizes))

print("\n4  you may send 1,000 bits per second, for all electrodes together")
for wait, bits in ((100, 1), (100, 2), (100, 3), (50, 2), (50, 3)):
    m = min(E, 1000 * wait // (1000 * bits))
    print(f"   {bits} bit{'s' * (bits > 1)} every {wait} ms from the best {m:2d}: R² {score(arrive(np.minimum(counts(spikes, wait), 2 ** bits - 1), wait), m):.2f}")
print(f"\n{time.time() - t0:.0f} seconds of work")
