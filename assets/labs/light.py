"""How many spikes can you see? Real neurons, filmed and recorded with an electrode at the same time.

The electrode knows every spike. The film shows only the glow. So you can check what light really tells you.

    python3 light.py         GCaMP6s, 2013      7 cells, 10 MB
    python3 light.py 6f      GCaMP6f, 2013     11 cells, 18 MB
    python3 light.py 8f      jGCaMP8f, 2023    36 cells, 43 MB
    python3 light.py 8s      jGCaMP8s, 2023    39 cells, 58 MB

Needs NumPy and SciPy. Recordings: Chen and others 2013 (6s, 6f), Zhang and others 2023 (8f, 8s), as collected
by Rupprecht and others 2021, github.com/HelmchenLabSoftware/Cascade. If you use them, cite these papers.
From the Neurotech Primer, chapter D6."""
import json, os, sys, urllib.request
import numpy as np
from scipy.io import loadmat
from scipy.ndimage import gaussian_filter1d, percentile_filter

SETS = {"6s": ("DS14-GCaMP6s-m-V1", 7), "6f": ("DS09-GCaMP6f-m-V1", 11), "8f": ("DS30-GCaMP8f-m-V1", 36), "8s": ("DS32-GCaMP8s-m-V1", 39)}
VERSION = "8735f5022447d4942e5d466ab0775a4bfca1c7e8"            # the state of the collection on 2025-10-15
BEFORE, AFTER = 0.3, 1.0                                        # seconds around a spike


def download(which):
    folder, n = SETS[which]
    os.makedirs(folder, exist_ok=True)
    if len([f for f in os.listdir(folder) if f.endswith(".mat")]) < n:
        listing = f"https://api.github.com/repos/HelmchenLabSoftware/Cascade/contents/Ground_truth/{folder}?ref={VERSION}"
        for x in json.load(urllib.request.urlopen(listing)):
            path = os.path.join(folder, os.path.basename(x["name"]))
            if path.endswith(".mat") and not os.path.exists(path):
                print("downloading", path)
                urllib.request.urlretrieve(x["download_url"], path + ".part")
                os.rename(path + ".part", path)
    return [os.path.join(folder, f) for f in sorted(os.listdir(folder)) if f.endswith(".mat")]


def load(path):
    """One cell: a list of recordings, each with the times of the pictures, the glow above rest, and the true spikes."""
    out = []
    for x in loadmat(path)["CAttached"].ravel():
        x = x.ravel()[0] if x.dtype == object else x
        t, y, spikes = (np.asarray(x[k][0, 0] if x[k].dtype == object else x[k], float).ravel() for k in ("fluo_time", "fluo_mean", "events_AP"))
        n = min(len(t), len(y))
        ok = np.isfinite(t[:n]) & np.isfinite(y[:n])
        t, y, fps = t[:n][ok], y[:n][ok], 1 / np.median(np.diff(t[:n][ok]))
        rest = percentile_filter(gaussian_filter1d(y, 0.1 * fps), 20, int(20 * fps))    # the level it returns to, over 20 s
        out.append((t, y - rest, np.sort(spikes[np.isfinite(spikes)]) / 1e4, fps))
    return out


def noise(y, fps):
    """How much the glow jitters from picture to picture, for one picture per second (so that cameras can be compared)."""
    return np.median(np.abs(np.diff(y))) / np.sqrt(fps)


def around(t, y, fps, moments):
    """The pieces of the recording around these moments."""
    a, b = int(BEFORE * fps), int(AFTER * fps)
    k = np.searchsorted(t, moments)
    return np.array([y[i - a:i + b] for i in k if i >= a and i + b < len(y)]).reshape(-1, a + b)


def bursts(spikes):
    """Groups of spikes within 0.1 s, with silence before and after: (time of the first, how many)."""
    out = []
    for i in np.flatnonzero(np.diff(np.r_[-9, spikes]) > 1):
        n = np.searchsorted(spikes, spikes[i] + 0.1) - i
        if i + n == len(spikes) or spikes[i + n] - spikes[i] > AFTER:
            out.append((spikes[i], n))
    return np.array(out).reshape(-1, 2)


def silence(t, spikes):
    """Moments with no spike anywhere near."""
    m = np.arange(t[0] + 2, t[-1] - AFTER, 0.5)
    return m[np.searchsorted(spikes, m - BEFORE - 1.5) == np.searchsorted(spikes, m + AFTER)]


def found(yes, no):
    """Share of spikes found if 1 of 100 silent pieces may pass. The other half of the spikes shows what to look for."""
    hits = []
    for half in (0, 1):
        shape = yes[1 - half::2].mean(0)
        shape = shape - shape.mean()
        hits.append(np.mean(yes[half::2] @ shape > np.quantile(no @ shape, 0.99)))
    return np.mean(hits)


def unglow(y, g, price=0.0):
    """The best trace that jumps up at spikes and otherwise fades by the factor g per picture (Friedrich and others 2017)."""
    y = y - price * (1 - g)
    y[-1] -= price * g
    pools = []                                                  # value at the start, weight, first picture, length
    for t, v in enumerate(y):
        pools.append([v, 1.0, t, 1])
        while len(pools) > 1 and pools[-1][0] < pools[-2][0] * g ** pools[-2][3]:       # not a jump up? then it's one glow
            (v2, w2, _, n2), p = pools.pop(), pools[-1]
            f = g ** p[3]
            p[0], p[1], p[3] = (p[1] * p[0] + f * w2 * v2) / (p[1] + f * f * w2), p[1] + f * f * w2, p[3] + n2
        pools[0][0] = max(pools[0][0], 0)
    c = np.concatenate([max(v, 0) * g ** np.arange(n) for v, _, _, n in pools])
    return np.r_[0, np.maximum(c[1:] - g * c[:-1], 0)]


def match(t, s, spikes, step=0.1):
    """Correlation of what a method reports with the true spikes, in steps of 0.1 s."""
    edges = np.arange(t[0], t[-1], step)
    a, b = np.histogram(t, edges, weights=s)[0], np.histogram(spikes, edges)[0]
    return np.corrcoef(a, b)[0, 1] if a.std() > 0 and b.std() > 0 else np.nan


if __name__ == "__main__":
    which = sys.argv[1] if len(sys.argv) > 1 else "6s"
    rng, share, cells = np.random.default_rng(0), (1, 10, 100, 1000), [load(f) for f in download(which)]
    print(f"\nGCaMP{which}: {len(cells)} cells, {sum(t[-1] - t[0] for c in cells for t, *_ in c) / 60:.0f} minutes, {sum(len(s) for c in cells for _, _, s, _ in c):,} true spikes")

    # 1. one spike, 2. the same light for more cells, 3. several spikes at once
    glow, seen, tall = [], [], []
    for cell in cells:
        fps, jitter = cell[0][3], np.median([noise(y, f) for _, y, _, f in cell])
        groups = [np.concatenate([around(t, y, fps, b[b[:, 1] == n, 0]) for t, y, s, _ in cell for b in [bursts(s)]]) for n in range(1, 6)]
        quiet = np.concatenate([around(t, y, fps, silence(t, s)) for t, y, s, _ in cell])
        a, one = int(BEFORE * fps), groups[0]
        if len(one) < 8 or len(quiet) < 40:
            continue
        height = [g.mean(0)[a:] - g[:, :a].mean() if len(g) > 3 else np.full(one.shape[1] - a, np.nan) for g in groups]
        glow.append(np.interp(np.arange(0, 0.95, 0.01), np.arange(len(height[0])) / fps, height[0]))
        tall.append([h.max() / height[0].max() for h in height])
        hide = [jitter * np.sqrt(fps * (n - 1)) for n in share]        # n cells share the light: n times the variance
        seen.append([found(one + h * rng.normal(size=one.shape), quiet + h * rng.normal(size=quiet.shape)) for h in hide])
    mean = np.median(glow, 0)
    top = mean.argmax()
    fade = 0.01 * np.argmax(mean[top:] < mean.max() / 2)
    print(f"\n1. One spike makes a cell {100 * mean.max():.0f}% brighter. {fade:.2f} s after the peak, half of that is gone. ({len(glow)} cells with enough lone spikes)")
    print("\n2. Lone spikes found, with 1 false alarm in 100 silent stretches\n   light shared by   " + "".join(f"{n:>7,}" for n in share) + "  cells")
    print("   found             " + "".join(f"{100 * v:6.0f}%" for v in np.mean(seen, 0)))
    print("\n3. Several spikes within 0.1 s\n   spikes            " + "".join(f"{n:7}" for n in range(1, 6)))
    print("   times the glow    " + "".join(f"{v:7.1f}" if v == v else "      –" for v in [np.nanmedian(c) if np.isfinite(c).sum() > 2 else np.nan for c in np.array(tall).T]))

    # 4. back to spikes
    ways = {"the glow itself": (0, 1), "decay as measured": (1, 1), "three times too short": (1 / 3, 1), "three times too long": (3, 1), "light shared by 100": (1, 100)}
    score = {w: [] for w in ways}
    for cell in cells:
        if sum(len(s) for _, _, s, _ in cell) < 20:
            continue
        jitter = np.median([noise(y, f) for _, y, _, f in cell])
        for w, (times, n) in ways.items():
            now = [(t, y + jitter * np.sqrt(f * (n - 1)) * rng.normal(size=len(y)), s, f) for t, y, s, f in cell[:3]]
            score[w].append(np.nanmean([match(t, unglow(y, 0.5 ** (1 / (f * fade * times))) if times else y, s) for t, y, s, f in now]))
    print("\n4. Back to spikes: correlation with the true ones, in steps of 0.1 s")
    for w, v in score.items():
        print(f"   {w:24}{np.nanmedian(v):.2f}")
