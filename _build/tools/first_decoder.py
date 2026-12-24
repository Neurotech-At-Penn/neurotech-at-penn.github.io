import mne, numpy as np
from mne.datasets import eegbci
from mne.decoding import CSP
from sklearn.discriminant_analysis import LinearDiscriminantAnalysis
from sklearn.model_selection import LeaveOneGroupOut, cross_val_score
from sklearn.pipeline import make_pipeline

mne.set_log_level("ERROR")

def load(person):
    X, y, run_of = [], [], []
    for run in (4, 8, 12):                               # imagined left or right fist
        file = eegbci.load_data(person, run, update_path=True)[0]  # downloads once
        raw = mne.io.read_raw_edf(file, preload=True)
        raw.set_eeg_reference("average").filter(8, 30)   # keep the mu and beta rhythms
        events, _ = mne.events_from_annotations(raw, event_id=dict(T1=0, T2=1))
        e = mne.Epochs(raw, events, tmin=0.5, tmax=3.5, baseline=None, preload=True)
        X.append(e.get_data()); y.append(e.events[:, 2]); run_of.append(np.full(len(e), run))
    return map(np.concatenate, (X, y, run_of))

for person in (7, 1, 5):
    X, y, run_of = load(person)
    model = make_pipeline(CSP(6, reg="ledoit_wolf", log=True), LinearDiscriminantAnalysis())
    score = cross_val_score(model, X, y, groups=run_of, cv=LeaveOneGroupOut())
    print(f"person {person}: {score.mean():.0%} of {len(y)} trials right")
