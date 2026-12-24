# Chapter 7 · Brain–computer interfaces · "From intent to action."   (id `bci`, part action, coral)
This is the chapter people will show their friends.

**Purpose.** Explain how each family of BCI works, how fast it is, who it helps, and what still goes wrong.

## Outline
1. *What makes it a BCI.* Active, reactive, passive (zander2011). ✔ Wolpaw's framework; around 2002 the best systems reached 10–25 bits/min (wolpaw2002).
2. *Surprise as a keyboard* → **speller**. P300 (farwell1988, polich2007).
3. *Looking as a keyboard* → **ssvep**. CCA (lin2006). ✔ 40 characters, up to 5.32 bits/s (chen2015). Later TRCA (nakanishi2018, ☐ 325 bits/min).
4. *Imagining as a joystick* → **imagery**. ERD (pfurtscheller1999), CSP (blankertz2008). ✔ Doesn't work at first for an estimated 15–30% of people, though co-adaptive training helped some within 3–6 minutes (vidaurre2010). ✔ "BCI illiteracy" blames the user
   and is a poor concept (thompson2019). Mutual learning at the Cybathlon (perdikis2018).
5. *Inside the skull* → **cortex**. Timeline of implanted results, all ✔ in HANDOFF facts: hochberg2006, simeral2011 (day 1,000: 41 of 96 electrodes still had spikes), collinger2013 (7-dimension arm after 13 weeks, ☐), hochberg2012, pandarinath2017 (typing), willett2021 (90 characters/min), moses2021 (50-word
   vocabulary, 22 h of data), willett2023 (62 wpm), metzger2023 (78 wpm), card2024 (97.5%, 248 h), littlejohn2025 (80 ms steps), wairagkar2025 (instant voice, 256 electrodes).
6. *Keeping score* → **itr**. `B = log₂N + P log₂P + (1−P) log₂[(1−P)/(N−1)]` bits per selection. Trap: it ignores the cost of fixing errors.
7. *What users ask for.* ✔ 61 people with ALS: at least 90% accuracy (84% satisfied), 15–19 letters/min (72%), accidental exits no more than once every 2–4 h (huggins2011). ✔ 681 people with spinal cord injury ranked functions (anderson2004, ☐ hand and arm first for quadriplegia).
8. *Where implants stand in 2026.* ✔ 67 people by end of 2023 (patrick2024). Anything newer about Neuralink, Synchron, Precision, Paradromics must be re-checked on the day, dated, and marked as company-stated (see HANDOFF "time-sensitive").
9. **Deep end**: evidence accumulation. Add log-likelihood ratios until the posterior passes a threshold; why a language model is a prior.
## Simulations
**speller** a 6×6 grid. You think of a letter; rows and columns light up **at 2 per second or slower, low contrast** (never faster than 3 Hz), or press "skip ahead" to run rounds instantly. Each flash yields a noisy EEG epoch; per-letter evidence bars grow; the machine spells. Sliders: size of your P300, noise, rounds.
Tasks: `spell` (type PENN), `few` (one round: how often is it wrong?), `prior` (turn on the language model). Acceptance: accuracy vs rounds equals a NumPy Monte Carlo within 3 points.
**ssvep** **No flicker on screen, ever**: targets show their frequency as a number and a slow (<1 Hz) sweep. Pick where to look; occipital trace, spectrum with harmonics, CCA scores. Sliders: window 0.5–5 s, noise. Tasks: `short` (shortest window that still works), `close` (8.0 vs 8.2 Hz needs longer), `harm`. Acceptance: CCA equals scikit-learn's.
**imagery** choose left/right/rest; two-channel mu power and a topographic map (use the `dipole` head outline), a classifier bar that you can train with 5–40 trials. Tasks: `train`, `swap` (electrodes swapped: what breaks?), `coadapt`.
**cortex** "You are the motor cortex": move the pointer; 60 cosine-tuned neurons fire (raster and sound off by default); a Kalman decoder drives a second cursor to targets. Sliders: neurons, lag, decoder type; "kill half". Score targets/min. Tasks: `ten` targets, `kill`, `lag`. Reuse `M.Pop` ideas and the Chapter 6 Kalman.
**itr** sliders N, accuracy, seconds per selection; landmarks from papers as dots; second dial "correct characters per minute including backspaces". Task: `trap` (high ITR, useless speller). Acceptance: formula; 36 targets, 100% → 5.17 bits.
## Glossary to add
p300 (if not ch 3), ssvep, motor-imagery, erd, itr, calibration, passive-bci, neuroprosthesis, intracortical.
