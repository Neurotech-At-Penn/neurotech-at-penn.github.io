"""One session in motor cortex. Lab for "Two learners", chapter D1 of the Neurotech Primer (Neurotech@Penn).

A monkey moved a cursor with 86 channels in motor cortex. Then the experimenters scrambled the readout, and the
monkey had to learn it again. This script asks three questions of the recording. It takes a few seconds.

Data: Golub and colleagues, "Learning by neural reassociation", Nature Neuroscience 2018. One session, published at
github.com/mattgolub/bci_learning under a BSD license. The script downloads it on the first run (253 KB).

    pip install numpy scipy
    python colearning.py
"""
import pathlib, urllib.request
import numpy as np
from scipy.io import loadmat

URL = "https://raw.githubusercontent.com/mattgolub/bci_learning/HEAD/exampleData.mat"
file = pathlib.Path(__file__).with_name("golub2018_example.mat")
if not file.exists(): urllib.request.urlretrieve(URL, file)
data = loadmat(file, squeeze_me=True, struct_as_record=False)

old, new = data["expParams"].intuitiveMapping, data["expParams"].perturbedMapping  # the two readouts
before, after = data["beforeLearning"].clouds, data["afterLearning"].clouds        # 50 good trials each, sorted by target
rng = np.random.default_rng(0)


# 1. Where does the cursor head? Every 45 ms, the readout turns 86 spike counts u into a push:  v = B u + b
def heading(activity, readout):
    off, push = [], []
    for u, angle in zip(activity.spikes, activity.angles.astype(float)):
        v = (readout.M2 @ u + readout.m0[:, None]).mean(axis=1)                    # average push for this target
        t = np.radians(angle)
        push.append(v @ [np.cos(t), np.sin(t)])                                    # the part that goes toward it
        off.append((np.degrees(np.arctan2(v[1], v[0])) - angle + 180) % 360 - 180)
    return np.mean(np.abs(off)), np.mean(push)

full = heading(before, old)[1]
print("1. Average over eight targets       heads off by   push toward the target")
for name, activity, readout in [("before, old readout", before, old), ("before, new readout", before, new),
                                ("after practice, new readout", after, new), ("after practice, old readout", after, old)]:
    off, push = heading(activity, readout)
    print(f"   {name:28s}        {off:3.0f}°            {push / full:4.0%}")


# 2. Did the neurons do anything new? For each pattern, find the most similar old one (ten numbers describe a pattern)
Z0, Z1 = np.hstack(list(before.factorActivity)), np.hstack(list(after.factorActivity))
W = np.linalg.inv(np.linalg.cholesky(np.cov(Z0)))                                  # one unit = typical spread of the old patterns

def nearest(reference, test):
    a, b = W @ reference, W @ test
    return np.sqrt(((a[:, :, None] - b[:, None, :]) ** 2).sum(axis=0)).min(axis=0)

share = []
for _ in range(40):                                                                # compare halves, so that both tests are equally hard
    i, half = rng.permutation(Z0.shape[1]), Z0.shape[1] // 2
    usual = nearest(Z0[:, i[:half]], Z0[:, i[half:]])
    share.append(np.mean(nearest(Z0[:, i[:half]], Z1) < np.quantile(usual, 0.95)))
print(f"\n2. {np.mean(share):.0%} of the patterns after learning have an old one nearby (95% would mean: nothing new at all)")


# 3. What could the cursor still do? Send the ten shared patterns through a readout: B L. Its two singular values say how
#    strongly the patterns can push the cursor in its best and in its worst direction.
def reach(pattern_order, neuron_order):
    BL = old.K @ np.eye(10)[pattern_order] @ old.Sigma_z @ old.beta[:, neuron_order] @ old.L
    return np.linalg.svd(BL, compute_uv=False)

same10, same86 = np.arange(10), np.arange(86)
base = reach(same10, same86)
print("\n3. Reach of the cursor              best direction   worst direction")
for name, draw in [("patterns scrambled", lambda: reach(rng.permutation(10), same86)),
                   ("neurons scrambled", lambda: reach(same10, rng.permutation(86)))]:
    r = np.median([draw() for _ in range(1000)], axis=0) / base
    print(f"   {name:28s}       {r[0]:4.0%}             {r[1]:4.0%}")

# Try next:
#  - Let the decoder learn instead. Fit a new readout to `after` with least squares (target directions are in
#    after.cursorToTargetDirection), then ask who would have to do the work tomorrow.
#  - Draw the ten best and the ten worst neuron scrambles. What do the good ones have in common?
#  - The same question with your own recordings: find the shared patterns with sklearn.decomposition.FactorAnalysis.
