#!/usr/bin/env python3
"""Left fist or right fist? A small, honest motor-imagery decoder on real public EEG.

Data: EEG Motor Movement/Imagery Dataset, PhysioNet (refs: schalk2004, goldberger2000). Open Data Commons Attribution licence.
Also saves eyes-open / eyes-closed spectra from the same people, for the alpha figure.

    python pipeline_eegbci.py DATA_FOLDER [number of people]      -> _build/results/eegbci.json and .txt
"""
import json, pathlib, sys, time
import numpy as np, mne
from mne.datasets import eegbci
from mne.decoding import CSP
from sklearn.discriminant_analysis import LinearDiscriminantAnalysis
from sklearn.model_selection import LeaveOneGroupOut, cross_val_score
from sklearn.pipeline import make_pipeline

DATA, N = pathlib.Path(sys.argv[1]), int(sys.argv[2]) if len(sys.argv) > 2 else 30
OUT = pathlib.Path(__file__).resolve().parent.parent / "results" / "eegbci.json"
mne.set_log_level("ERROR")


used = []


def open_run(person, run):
    f = eegbci.load_data(person, [run], path=str(DATA), update_path=False)[0]
    used.append(pathlib.Path(f))
    raw = mne.io.read_raw_edf(f, preload=True)
    eegbci.standardize(raw)
    raw.set_montage("standard_1005")
    return raw.set_eeg_reference("average")


def trials(person, runs=(4, 8, 12)):                          # imagined left (T1) or right (T2) fist
    X, y, run_of = [], [], []
    for r in runs:
        raw = open_run(person, r).filter(8, 30)                 # mu and beta rhythms
        events, _ = mne.events_from_annotations(raw, event_id=dict(T1=0, T2=1))
        e = mne.Epochs(raw, events, tmin=0.5, tmax=3.5, baseline=None, preload=True)
        X.append(e.get_data(copy=True)); y.append(e.events[:, 2]); run_of.append(np.full(len(e), r))
    return np.concatenate(X), np.concatenate(y), np.concatenate(run_of)


rows, freqs, t0 = [], [], time.time()
if OUT.exists():                                                # pick up where an interrupted run stopped
    old = json.loads(OUT.read_text()); rows, freqs = old["people"], old["freqs"]
have = {r["person"] for r in rows}
for person in range(1, N + 1):
    if person in have:
        continue
    try:
        X, y, run_of = trials(person)
        model = make_pipeline(CSP(n_components=6, reg="ledoit_wolf", log=True), LinearDiscriminantAnalysis())
        honest = cross_val_score(model, X, y, groups=run_of, cv=LeaveOneGroupOut()).mean()
        Z = CSP(n_components=6, reg="ledoit_wolf", log=True).fit_transform(X, y)              # the mistake: CSP has seen every trial
        leaky = cross_val_score(LinearDiscriminantAnalysis(), Z, y, groups=run_of, cv=LeaveOneGroupOut()).mean()
        rng = np.random.default_rng(person)
        ys = np.concatenate([rng.permutation(y[run_of == r]) for r in np.unique(run_of)])     # shuffled labels: there is nothing to find
        Zs = CSP(n_components=6, reg="ledoit_wolf", log=True).fit_transform(X, ys)
        fake = cross_val_score(LinearDiscriminantAnalysis(), Zs, ys, groups=run_of, cv=LeaveOneGroupOut()).mean()
        fake_honest = cross_val_score(model, X, ys, groups=run_of, cv=LeaveOneGroupOut()).mean()
        psd = {}
        for name, r in (("open", 1), ("closed", 2)):
            p = open_run(person, r).compute_psd(fmin=1, fmax=45, n_fft=320, picks=["O1", "Oz", "O2"])
            psd[name] = (p.get_data().mean(0) * 1e12).round(3).tolist(); freqs = p.freqs.tolist()
        rows.append(dict(person=person, trials=len(y), honest=round(float(honest), 3), leaky=round(float(leaky), 3), shuffled_leaky=round(float(fake), 3), shuffled_honest=round(float(fake_honest), 3), psd=psd))
        r = rows[-1]; print(f"person {person:3d}  {len(y)} trials  honest {r['honest']:.0%}  leaky {r['leaky']:.0%}  shuffled labels: leaky {r['shuffled_leaky']:.0%}, honest {r['shuffled_honest']:.0%}   [{time.time() - t0:.0f} s]", flush=True)
        OUT.write_text(json.dumps(dict(freqs=freqs, people=rows)))
    except Exception as e:
        print("person", person, "skipped:", type(e).__name__, e, flush=True)
    finally:                                                    # keep the disk clean: only files this script downloaded
        for f in set(used):
            f.unlink(missing_ok=True)
        used.clear()

h = np.array([r["honest"] for r in rows]); L = np.array([r["leaky"] for r in rows]); S = np.array([r["shuffled_leaky"] for r in rows]); Q = np.array([r["shuffled_honest"] for r in rows])
i = [k for k, f in enumerate(freqs) if 7.5 <= f <= 12.5]; ratio = np.array([np.mean(np.array(r["psd"]["closed"])[i]) / np.mean(np.array(r["psd"]["open"])[i]) for r in rows])
txt = [f"{len(rows)} people, MNE {mne.__version__}", f"honest   mean {h.mean():.1%}  median {np.median(h):.1%}  best {h.max():.0%}  worst {h.min():.0%}  at or above 29/45 (64%, p = .036 for one person, exact binomial): {(h >= 28.5 / 45).sum()}",
       f"leaky    mean {L.mean():.1%}", f"shuffled labels, leaky mean {S.mean():.1%}; honest mean {Q.mean():.1%}", f"alpha power, eyes closed / open at O1 Oz O2: median {np.median(ratio):.2f}x, grew in {(ratio > 1).sum()} of {len(rows)}"]
print("\n".join(txt)); OUT.with_suffix(".txt").write_text("\n".join(txt) + "\n")
