"""What phase is it now? Lab for "The right moment", chapter D4 of the Neurotech Primer (Neurotech@Penn).

A device that wants to push at the right moment has to know where the rhythm is now, and it only has the past. This script
puts itself in that position. It stops a real recording at 400 moments, hides the future, guesses, and then looks.

Data: the EEG Motor Movement/Imagery Dataset by Gerwin Schalk and colleagues, physionet.org/content/eegmmidb, under the
Open Data Commons Attribution License. The script downloads one file per person on the first run (1.3 MB).

    pip install numpy
    python timing.py          person 1, eyes closed
    python timing.py 7        person 7 (there are 109)
    python timing.py 7 C3     another electrode
"""
import pathlib, sys, time, urllib.request
import numpy as np

who = int(sys.argv[1]) if len(sys.argv) > 1 else 1
where = sys.argv[2].upper() if len(sys.argv) > 2 else "OZ"
name, HZ = f"S{who:03d}R02.edf", 160
file = pathlib.Path(__file__).with_name(name)
for attempt in range(5):                                                                 # the server is sometimes busy
    if file.exists(): break
    try: urllib.request.urlretrieve(f"https://physionet.org/files/eegmmidb/1.0.0/{name[:4]}/{name}", file)
    except OSError: time.sleep(3)
else: sys.exit("The download failed five times. Try again in a few minutes.")


# EDF, a file format from 1992: a header in plain text, then one second after the other as 16-bit numbers
def read_edf(path):
    raw = path.read_bytes(); n, seconds = int(raw[252:256]), int(raw[236:244]); head = raw[256:256 * (n + 1)]
    column = lambda start, width: [head[start * n + i * width:][:width].decode("latin1").strip() for i in range(n)]
    lo, hi, dlo, dhi = (np.array(column(s, 8), float)[:64] for s in (104, 112, 120, 128)); size = sum(map(int, column(216, 8)))
    x = np.frombuffer(raw, "<i2", offset=256 * (n + 1))[:seconds * size].reshape(seconds, size)[:, :64 * HZ].reshape(seconds, 64, HZ)
    x = x.transpose(1, 0, 2).reshape(64, -1).astype(float)                               # electrode by time
    return [c.strip(".").upper() for c in column(0, 16)[:64]], (x - dlo[:, None]) * ((hi - lo) / (dhi - dlo))[:, None] + lo[:, None]

def bandpass(low, high, seconds):                                                        # a windowed sinc, the simplest good filter
    n = 2 * round(seconds * HZ / 2); k = np.arange(n + 1) - n / 2; edge = lambda f: 2 * f / HZ * np.sinc(2 * f / HZ * k)
    h = (edge(high) - edge(low)) * np.hamming(n + 1); return h / np.sum(h * np.cos(np.pi * k * (low + high) / HZ))

def both_ways(x, h):                                                                     # forward, then backward, so nothing is delayed
    p = min(3 * len(h), len(x) - 1); x = np.r_[2 * x[0] - x[p:0:-1], x, 2 * x[-1] - x[-2:-p - 2:-1]]
    run = lambda a: np.convolve(np.r_[np.full(len(h) - 1, a[0]), a], h, "valid"); return run(run(x)[::-1])[::-1][p:-p]

def rhythm(x):                                                                           # size and phase as one complex number (Hilbert)
    n = len(x); w = np.zeros(n); w[0] = w[n // 2] = 1; w[1:(n + 1) // 2] = 2; return np.fft.ifft(np.fft.fft(x) * w)

# The device. It gets the last 0.72 seconds, cleans them, throws away the last 64 ms because a filter is wrong at the edge,
# and continues what remains: every new sample is a weighted sum of the last six. The weights come from the same 0.72 seconds.
WINDOW, EDGE, ORDER = round(0.72 * HZ), round(0.064 * HZ), 6
def device(past, h, f, aheads):
    y = both_ways(past - past.mean(), h)[EDGE:-EDGE]; z = y - y.mean(); r = np.correlate(z, z, "full")[len(z) - 1:][:ORDER + 1]
    a = np.linalg.solve(r[abs(np.subtract.outer(range(ORDER), range(ORDER)))], r[1:]); turn = round(HZ / f); out = list(y)
    for _ in range(EDGE + max(aheads) + turn + 1): out.append(np.dot(a, out[:-ORDER - 1:-1]))
    k = np.arange(-turn, turn + 1); look = (1 + np.cos(np.pi * k / (turn + 1))) * np.exp(-2j * np.pi * f * k / HZ)
    at = lambda i: np.dot(out[i - turn:i + turn + 1], look); last = len(y) - 1; return at(last), [at(last + EDGE + a) for a in aheads]

gap = lambda a, b: np.angle(np.exp(1j * (a - b))); deg = 180 / np.pi                       # difference between two angles, across zero
spread = lambda e: deg * np.sqrt(-2 * np.log(abs(np.exp(1j * e).mean())))                  # like a standard deviation, for angles
late = lambda e: deg * np.angle(np.exp(1j * e).mean()); left = lambda e: 100 * np.cos(e).mean()

def try_out(x, f, delays=(0, 20, 50, 100)):                                                # 400 moments of one recording
    h, ahead = bandpass(f - 2, f + 2, 0.19), [round(d * HZ / 1000) for d in delays]; truth = rhythm(both_ways(x - x.mean(), h))
    when = np.linspace(WINDOW + 80, len(x) - 120, 400).astype(int); told = [device(x[i - WINDOW + 1:i + 1], h, f, ahead) for i in when]
    real = np.angle(truth[when[:, None] + ahead]); old = np.angle([[t[0]] * len(ahead) for t in told]); new = np.angle([t[1] for t in told])
    return gap(real, old), gap(real, new), np.abs([t[0] for t in told]), when

if __name__ == "__main__":
    names, eeg = read_edf(file); x = (eeg - eeg.mean(0))[names.index(where)]               # one electrode against the average of all
    s = np.array([x[i:i + 320] for i in range(0, len(x) - 319, 160)]); p = (abs(np.fft.rfft((s - s.mean(1, keepdims=True)) * np.hanning(320))) ** 2).mean(0)
    hz = np.arange(161) / 2; band = np.flatnonzero((hz >= 7.5) & (hz <= 13)); f = hz[band[np.argmax((p * hz)[band])]]
    rest = np.flatnonzero(((hz >= 3) & (hz <= 5.5)) | ((hz >= 17) & (hz <= 30))); slope = np.polyfit(np.log(hz[rest]), np.log(p[rest]), 1)
    height = 10 * np.log10(p[hz == f][0] / np.exp(np.polyval(slope, np.log(f))))
    print(f"Person {who}, eyes closed, electrode {where.replace('Z', 'z')}: a rhythm at {f:.1f} Hz, {height:.0f} dB above the background\n")

    old, new, size, when = try_out(x, f); order = np.argsort(size); weak, strong = order[:100], order[-100:]
    other = np.angle(rhythm(both_ways(x - x.mean(), bandpass(f - 1, f + 1, 0.5)))[when]); mine = np.angle(rhythm(both_ways(x - x.mean(), bandpass(f - 2, f + 2, 0.19)))[when])
    print(f"1. With the future in hand, two good filters still disagree by {spread(gap(mine, other)):.0f}° (strong moments {spread(gap(mine, other)[strong]):.0f}°, weak ones {spread(gap(mine, other)[weak]):.0f}°)\n")
    print("2. Without it, 400 moments\n   delay of the electronics      0 ms   20 ms   50 ms  100 ms")
    row = lambda t, v, u: print(f"   {t:25s}" + "".join(f"{f'{a:.0f}{u}':>8s}" for a in v))
    row("old news: late by", [late(e) % 360 for e in old.T], "°"); row("  what's left of the push", map(left, old.T), "%")
    row("forecast: late by", map(late, new.T), "°"); row("  spread", map(spread, new.T), "°"); row("  what's left of the push", map(left, new.T), "%")
    print(f"\n3. The strongest quarter of the moments, 20 ms: spread {spread(new[strong, 1]):.0f}°, {left(new[strong, 1]):.0f}% left. The weakest: {spread(new[weak, 1]):.0f}°, {left(new[weak, 1]):.0f}% left")

    noise = [try_out(np.fft.irfft(np.fft.rfft(np.random.default_rng(k).normal(size=len(x))) * np.arange(1, len(x) // 2 + 2) ** (slope[0] / 2), len(x)), f)[1] for k in range(5)]
    print(f"\n4. The same on noise with the same background and no rhythm at all, 20 ms: spread {np.mean([spread(e[:, 1]) for e in noise]):.0f}°, {np.mean([left(e[:, 1]) for e in noise]):.0f}% left")
