"""One minute with closed eyes. Lab for "Linked, or leaking?", chapter D3 of the Neurotech Primer (Neurotech@Penn).

Someone sat still for a minute with 64 electrodes on their head. Which places were talking to each other? This script draws
the network that a hasty paper would draw, and then asks it four uncomfortable questions. It takes a few seconds.

Data: the EEG Motor Movement/Imagery Dataset by Gerwin Schalk and colleagues, physionet.org/content/eegmmidb, under the
Open Data Commons Attribution License. The script downloads one file per person on the first run (1.3 MB).

    pip install numpy
    python connections.py          person 1, eyes closed
    python connections.py 4        person 4 (there are 109)
    python connections.py 4 open   the same person, eyes open
"""
import pathlib, sys, urllib.request
import numpy as np

who = int(sys.argv[1]) if len(sys.argv) > 1 else 1
name = f"S{who:03d}R{1 if 'open' in sys.argv else 2:02d}.edf"
file = pathlib.Path(__file__).with_name(name)
if not file.exists(): urllib.request.urlretrieve(f"https://physionet.org/files/eegmmidb/1.0.0/{name[:4]}/{name}", file)


# EDF, a file format from 1992: a header in plain text, then one second after the other as 16-bit numbers
def read_edf(path):
    raw = path.read_bytes(); n, seconds = int(raw[252:256]), int(raw[236:244]); head = raw[256:256 * (n + 1)]
    column = lambda start, width: [head[start * n + i * width:][:width].decode("latin1").strip() for i in range(n)]
    lo, hi, dlo, dhi = (np.array(column(s, 8), float)[:64] for s in (104, 112, 120, 128)); size = sum(map(int, column(216, 8)))
    x = np.frombuffer(raw, "<i2", offset=256 * (n + 1))[:seconds * size].reshape(seconds, size)[:, :64 * 160].reshape(seconds, 64, 160)
    x = x.transpose(1, 0, 2).reshape(64, -1).astype(float)                               # electrode by time, 160 samples a second
    return [c.strip(".").upper() for c in column(0, 16)[:64]], (x - dlo[:, None]) * ((hi - lo) / (dhi - dlo))[:, None] + lo[:, None]

# Where the electrodes sit, on a round head of 9.2 cm: every row runs along an arc from the midline to the ring at the bottom
def positions():
    at = lambda down, turn: np.array([np.sin(down) * np.sin(turn), np.sin(down) * np.cos(turn), np.cos(down)]); place, deg = {}, np.pi / 180
    def arc(a, b, t): w = np.arccos(a @ b); return (np.sin((1 - t) * w) * a + np.sin(t * w) * b) / np.sin(w)
    rows = "FP 72 18 FP,AF 54 36 AF,F 36 54 F,FC 18 72 FT,C 0 90 T,CP -18 108 TP,P -36 126 P,PO -54 144 PO,O -72 162 O"
    for row, mid, turn, ring in (r.split() for r in rows.split(",")):
        mid, turn = int(mid), int(turn) * deg; place[row + "Z"] = z = at(abs(mid) * deg, 0 if mid >= 0 else np.pi)
        for k, t in {"FP": [(1, 1)], "O": [(1, 1)], "AF": [(3, .5), (7, 1)], "PO": [(3, .5), (7, 1)]}.get(row, [(1, .25), (3, .5), (5, .75), (7, 1)]):
            for number, side in ((k, -1), (k + 1, 1)): place[(ring if t == 1 else row) + str(number)] = arc(z, at(72 * deg, side * turn), t)
    return place | {"IZ": at(90 * deg, np.pi), "T9": at(90 * deg, -90 * deg), "T10": at(90 * deg, 90 * deg)}


names, eeg = read_edf(file); K, pairs = 60, np.triu_indices(64, 1)                       # 60 seconds, 2,016 pairs
xyz = np.array([positions()[n] for n in names]); far = 9.2 * np.arccos(np.clip(xyz @ xyz.T, -1, 1))[pairs]

def waves(x):                                                                            # size and timing of every wave, second by second
    s = x[:, :K * 160].reshape(len(x), K, 160); return np.fft.rfft((s - s.mean(2, keepdims=True)) * np.hanning(160))

def coherency(a, b):                                                                     # one complex number for every pair of electrodes
    return a @ b.conj().T / np.sqrt(np.outer((abs(a) ** 2).sum(1), (abs(b) ** 2).sum(1)))

hz = 8 + np.argmax([(abs(waves(eeg)[:, :, f]) ** 2).mean() * f for f in range(8, 14)])   # this person's alpha rhythm
Z = waves(eeg)[:, :, hz]; C = coherency(Z, Z)[pairs]

# What does luck reach? With K independent seconds, |C| > c happens with probability (1 - c²)^(K-1). Divide by 2,016 to be strict
strict = 0.05 / len(far); line = np.sqrt(1 - strict ** (1 / (K - 1)))
y = np.linspace(0, 1, 5001); tail = 1 - np.cumsum((1 - y ** 2) ** (K - 1.5)) / np.sum((1 - y ** 2) ** (K - 1.5)); line_delayed = y[np.argmax(tail < strict)]

late = [coherency(Z, np.roll(Z, s, 1))[pairs] for s in (7, 13, 21, 29)]                  # the same pairs, one of the two some seconds late: only luck is left
count = lambda v, c: int(np.sum(v > c)); bins = [(0, 4), (4, 8), (8, 12), (12, 99)]
print(f"Person {who}, eyes {'open' if 'open' in sys.argv else 'closed'}, waves at {hz} Hz, 60 seconds, 2,016 pairs of electrodes\n")
print("                                      coherence   delayed part")
print(f"1. Pairs beyond luck (over {line:.2f}, {line_delayed:.2f}) {count(abs(C), line):8d} {count(abs(C.imag), line_delayed):14d}")
print(f"   the same with one of the two late  {np.mean([count(abs(c), line) for c in late]):9.0f} {np.mean([count(abs(c.imag), line_delayed) for c in late]):14.0f}")

print("\n2. Typical value by distance")
for a, b in bins:
    near = (far >= a) & (far < b); print(f"   {f'{a} to {b} cm' if b < 99 else f'over {a} cm':34s} {np.median(abs(C)[near]):9.2f} {np.median(abs(C.imag)[near]):14.2f}")

print("\n3. The best connected electrode, if zero is ...")
for zero, x in (("as recorded", eeg), ("the average", eeg - eeg.mean(0)), ("electrode Cz", eeg - eeg[names.index("CZ")])):
    keep = [i for i in range(64) if x[i].any()]; w = waves(x[keep])[:, :, hz]; c = coherency(w, w); nice = lambda i: names[keep[i]].replace("Z", "z").replace("FP", "Fp")
    print(f"   {zero:34s} {nice(abs(c).sum(1).argmax()):>9s} {nice(abs(c.imag).sum(1).argmax()):>14s}")

A, B = (coherency(h, h)[pairs] for h in (Z[:, :30], Z[:, 30:])); same = lambda a, b: np.corrcoef(abs(a), abs(b))[0, 1]
print(f"\n4. Second half minute like the first?\n   correlation over all pairs         {same(A, B):9.2f} {same(A.imag, B.imag):14.2f}")

# Try next:
#  - Build a head without any links. Take 200 independent random signals, mix them into the 64 electrodes with weights that fall
#    with distance, and send the result through the same four questions. How much of the table is left to explain?
#  - Put electrode 1 of one person next to electrode 2 of another. Any coherence left is a mistake in your code.
#  - Subtract from every electrode the average of its four nearest neighbors. That removes much of the leakage. What stays?
#  - In person 4, a thousand pairs have a delay beyond luck. Map who comes first. One wave that travels, or many links?
