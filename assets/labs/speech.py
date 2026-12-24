"""Who wrote that sentence? A simulated brain and a real language model decode a play.

Someone tries to say lines from The Importance of Being Earnest. Electrodes pick up
what their mouth would do, plus noise. A search over the 800 most common words of the
play finds the best sentence, with and without a language model. Then the electrodes
get nothing but noise, and the search still writes sentences.

    pip install numpy
    python speech.py                under a minute, downloads 4 MB once
    python speech.py 7              other sentences and other noise. Do this before you believe a difference

The brain is simulated. The text (Project Gutenberg) and the pronunciations (CMU
Pronouncing Dictionary, Carnegie Mellon University) are real.
"""
import pathlib, re, sys, time, urllib.request
import numpy as np

DATA = pathlib.Path("speech_data"); DATA.mkdir(exist_ok=True)
FILES = {"earnest.txt": "https://www.gutenberg.org/cache/epub/844/pg844.txt",
         "alice.txt": "https://www.gutenberg.org/cache/epub/11/pg11.txt",
         "cmudict.txt": "https://raw.githubusercontent.com/cmusphinx/cmudict/master/cmudict.dict"}
VOCABULARY, TEST_SENTENCES, ELECTRODES, WEIGHTS = 800, 40, (32, 64, 128), (0, 1, 2)

# What the mouth does for each sound. Two sounds that share most entries are easy to confuse.
MOUTH = {
    "lips meet": "P B M F V W",           "lips rounded": "W R SH ZH CH JH AO OW OY AW UH UW",
    "tongue tip": "T D N S Z L TH DH SH ZH CH JH", "tongue back": "K G NG W AA AO OW OY AW AY UH UW",
    "tongue front": "IY IH EY EH AE AY OY Y SH ZH CH JH", "jaw open": "AA AE AO AH AY AW EH EY",
    "air through nose": "M N NG",         "hiss": "F V TH DH S Z SH ZH CH JH HH",
    "blocked": "P B M T D N K G NG CH JH", "tongue curled": "R ER",
    "teeth": "TH DH F V",                 "air past the side": "L",
    "gliding": "Y EY AY OY AW OW",        "short": "IH EH AH UH",
    "voice": "B D G V DH Z ZH JH M N NG L R W Y IY IH EY EH AE AA AO AH AY AW OW OY UH UW ER"}
SOUNDS = sorted({s for group in MOUTH.values() for s in group.split()}) + ["pause"]
SHAPE = np.array([[s in group.split() for group in MOUTH.values()] for s in SOUNDS], float)
PAUSE, STAY = len(SOUNDS) - 1, 0.71      # a sound lasts 3.5 steps of 80 ms on average


def fetch(name):
    if not (DATA / name).exists():
        print("downloading", name)
        ask = urllib.request.Request(FILES[name], headers={"User-Agent": "Mozilla/5.0"})
        (DATA / name).write_bytes(urllib.request.urlopen(ask, timeout=60).read())
    return (DATA / name).read_text(encoding="utf-8", errors="ignore")


def sentences(name):
    text = fetch(name)
    text = text.split("*** START OF")[-1].split("*** END OF")[0].replace("’", "'")
    text = re.sub(r"\[.*?\]", " ", text, flags=re.S)                                       # stage directions
    text = re.sub(r"(?m)^[A-Z][A-Z ]+\.\s*$", "", text).lower()                # who is speaking
    return [re.findall(r"[a-z]+(?:'[a-z]+)?", s) for s in re.split(r"[.!?;:—]|\n\s*\n", text)]


def pronunciations():
    said = {}
    for line in fetch("cmudict.txt").splitlines():
        word, *sounds = line.split("#")[0].split()
        said.setdefault(word, [SOUNDS.index(re.sub(r"\d", "", s)) for s in sounds])
    return said


class LanguageModel:
    """log P(next word | word), mixed with how common the word is. Index V: start or end of a line."""
    def __init__(self, texts, words, k=4):
        V = len(words); index = {w: i for i, w in enumerate(words)}; pairs = np.zeros((V + 1, V + 1))
        for s in texts:
            path = [V] + [index.get(w, -1) for w in s] + [V]
            for a, b in zip(path, path[1:]):
                if a >= 0 and b >= 0: pairs[a, b] += 1
        common = pairs.sum(0) + 0.5; common /= common.sum(); self.V = V
        self.log = np.log((pairs + k * common) / (pairs.sum(1, keepdims=True) + k))
        # For the search: pairs that occur in the text get looked at one by one, all others share a formula
        self.second, self.first = np.nonzero(pairs[:V, :V].T); self.seen = self.log[self.first, self.second]
        self.starts = np.flatnonzero(np.diff(self.second, prepend=-1)); self.common, self.size = np.log(k * common[:V]), np.log(pairs[:V].sum(1) + k)

    def best_entry(self, leave, weight):
        """For every word: the best score of any chain of words that could come before it."""
        enter = (leave - weight * self.size).max() + weight * self.common
        if len(self.seen):
            w = self.second[self.starts]
            enter[w] = np.maximum(enter[w], np.maximum.reduceat(leave[self.first] + weight * self.seen, self.starts))
        return enter


def lingering(rng, shape):
    e = rng.normal(size=shape)
    for t in range(1, len(e)): e[t] = 0.8 * e[t - 1] + 0.6 * e[t]
    return e


def attempt(chains, electrodes, rng, noise_only=False):
    """80 ms steps. Returns the log-likelihood of every sound at every step."""
    path = []
    for i, c in enumerate(chains):
        for s in c: path += [s] * rng.integers(2, 6)
        path += [PAUSE] * (3 if i == len(chains) - 1 else rng.integers(0, 3))
    signal, sd = SHAPE[path], NOISE * np.sqrt(128 / electrodes)
    if noise_only: signal = SHAPE.mean(0) + SHAPE.std(0) * lingering(rng, signal.shape)    # as lively as speech, but no speech
    x = signal + sd * lingering(rng, signal.shape)
    return -((x[:, None] - SHAPE[None]) ** 2).sum(2) / (2 * sd ** 2)


def search(loglik, chains, lm, weight, pauses=True):
    """Viterbi: the best chain of words. A word is a chain of sounds and a pause that may be skipped."""
    states = np.concatenate([c + [PAUSE] for c in chains]) if pauses else np.concatenate(chains)
    length = np.array([len(c) + pauses for c in chains]); last = length.cumsum() - 1; first = last - length + 1
    V, T, choice = len(chains), len(loglik), (weight - 1) * np.log(len(chains))            # weight 0: all words equal
    stay, go, half = np.log(STAY), np.log(1 - STAY), np.log(0.5)
    step = np.full(len(states), go); step[first] = -np.inf
    if pauses: step[last] += half
    back, left, exits = np.zeros((T, len(states)), np.int8), np.zeros((T, V)), np.zeros((T, V), int)
    score = np.full(len(states), -np.inf); score[first] = weight * lm.log[V, :V] + choice; score += loglik[0, states]; back[0, first] = 2
    for t in range(1, T):
        leave, exits[t] = score[last] + go, last
        if pauses:
            early = score[last - 1] + go + half; exits[t] -= early > leave; leave = np.maximum(leave, early)
        left[t] = leave; enter = lm.best_entry(leave, weight) + choice
        move = np.concatenate([[-np.inf], score[:-1]]) + step; score = score + stay
        back[t] = move > score; score = np.maximum(score, move)
        new = enter > score[first]; back[t, first[new]] = 2; score[first] = np.maximum(score[first], enter)
        score += loglik[t, states]; score -= score.max()
    end = score[last] + weight * lm.log[:V, V]; s = last[end.argmax()]
    if pauses:
        early = score[last - 1] + half + weight * lm.log[:V, V]
        if early.max() > end.max(): s = last[early.argmax()] - 1
    words, owner = [], np.repeat(np.arange(V), length)
    for t in range(T - 1, -1, -1):                                                         # walk back along the best path
        if back[t, s] == 1: s -= 1
        elif back[t, s] == 2:
            words.append(owner[s])
            if t: s = exits[t, (left[t] + weight * lm.log[:V, owner[s]]).argmax()]
    return words[::-1]


def mistakes(truth, output):
    d = np.arange(len(output) + 1)
    for i, a in enumerate(truth, 1):
        old, d[0] = d.copy(), i
        for j, b in enumerate(output, 1): d[j] = min(old[j - 1] + (a != b), old[j] + 1, d[j - 1] + 1)
    return d[-1]


NOISE = 0.36         # chosen so that 128 electrodes get about one sound in five wrong
if __name__ == "__main__":
    start = time.time(); rng = np.random.default_rng(int(sys.argv[1]) if len(sys.argv) > 1 else 1); said = pronunciations()
    play = [s for s in sentences("earnest.txt") if s]; count = {}
    for s in play:
        for w in s: count[w] = count.get(w, 0) + 1
    words = sorted((w for w in count if w in said), key=lambda w: (-count[w], w))[:VOCABULARY]; index = {w: i for i, w in enumerate(words)}
    chains = [said[w] for w in words]
    usable = [i for i, s in enumerate(play) if 4 <= len(s) <= 9 and all(w in index for w in s)]
    held = set(rng.choice(usable, TEST_SENTENCES, replace=False)); test = [play[i] for i in sorted(held)]; total = sum(map(len, test))
    train = [s for i, s in enumerate(play) if i not in held and s not in test]
    lm = LanguageModel(train, words); stranger = LanguageModel(sentences("alice.txt"), words)
    print(f"{len(train)} lines to learn from, {TEST_SENTENCES} new sentences to decode ({total} words), {len(words)} words to choose from\n")
    truth = [[index[w] for w in s] for s in test]; speak = lambda n, off=False: [attempt([chains[w] for w in s], n, rng, off) for s in truth]

    def errors(signals, model, weight):
        out = [search(x, chains, model, weight) for x in signals]
        return sum(mistakes(a, b) for a, b in zip(truth, out)) / total, out

    flat = LanguageModel([], SOUNDS); n_sounds = sum(len(chains[w]) for s in truth for w in s)
    print("words wrong          no language model   weight 1   weight 2   weight 1, but learned from Alice in Wonderland")
    for n in ELECTRODES:
        x = speak(n); row = [errors(x, lm, w) for w in WEIGHTS]; other = errors(x, stranger, 1)[0]
        heard = [[p for p in search(y, [[p] for p in range(PAUSE + 1)], flat, 0, pauses=False) if p != PAUSE] for y in x]
        wrong = sum(mistakes([p for w in s for p in chains[w]], h) for s, h in zip(truth, heard)) / n_sounds
        print(f"{n:4d} electrodes{row[0][0]:18.0%}{row[1][0]:15.0%}{row[2][0]:11.0%}{other:11.0%}      ({wrong:.0%} of single sounds wrong)")
        if n == 64: keep = row
    x = speak(64, True); row = [errors(x, lm, w) for w in WEIGHTS]
    print(f"pure noise     {row[0][0]:18.0%}{row[1][0]:15.0%}{row[2][0]:11.0%}\n")
    for i in range(6):
        for name, s in (("tried to say", truth[i]), ("64, dictionary only", keep[0][1][i]), ("64, language model", keep[1][1][i]), ("noise, language model", row[2][1][i])):
            print(f"{name:>22}: {' '.join(words[w] for w in s)}")
        print()
    print(f"{time.time() - start:.0f} seconds")
