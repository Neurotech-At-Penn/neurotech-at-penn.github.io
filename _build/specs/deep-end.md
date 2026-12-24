# The Deep End: seven advanced chapters

Written on 2026-12-23. All seven are finished.

## What it is
A second track next to the twelve chapters, for people who finished them or already know the basics. Numbered **D1 to D7** so the
twelve stay a complete, friendly course. Same engine, same page format, same house rules, with these differences:
- Equations are in the main text, not hidden in a "Deep end" section (don't use `data-deep` here).
- 2,000–2,500 words, 3 simulations, each extending one from the twelve. Link back to it.
- `<h2 id="paper">One paper, closely</h2>`: one open-access paper we read in full, with 4–6 things to look for, one of them a weakness.
- `<h2 id="lab">`: where a small public dataset exists, a short Python script in `assets/labs/`, run by us, with the numbers it printed.
  Skip it when the data would be larger than about 100 MB.
- A project idea a club team could finish in a semester.
- "Keep these four", four or five quiz questions, references with notes, new glossary terms.

## Where it lives
| Thing | Place |
|---|---|
| Chapter list | `course/course.json`, key `deep` (`n` is "D1"…, `part` picks the color of the part it extends, `needs` points into the twelve) |
| Pages | `pages/primer/<id>.html`, simulations `assets/js/primer/<id>.js`, art in `plates.js`, checks `tools/validate_d<n>.py` |
| Hub | section "The deep end": a probe going down through seven bands, one contact per chapter. `[[hub:deep]]` |
| Links from the twelve | one sentence at the right spot in each parent chapter, written with `[[ch:id]]` |

## The chapters, in the order to build them
**D1 `colearning` Two learners** (6, 7; action). Person and decoder adapt to each other.
Sims: `rotate` reach with a turned cursor, your own learning curve and after-effect · `chase` two learning rates, batch size, stability map
(one block: factor = (1−b)^K − c·(1−(1−b)^K)/(K·b), stable if below 1 in size) · `offmanifold` readout turned inside or tilted out of the plane the neurons can reach.
Sources: Sadtler 2014, Golub 2018, Oby 2019, Ganguly & Carmena 2009, Orsborn 2014, Dangi 2013, Müller 2017 (two-learners problem), Madduri (game theory), Shadmehr & Mussa-Ivaldi 1994, Smith 2006, Silversmith 2021, Jarosiewicz 2015, Perdikis 2018.

**D2 `speech` Decoding speech** (6, 7; decode). Articulators, phonemes, CTC, language model, word error rate, streaming, inner speech.
Sims: `phones` probabilities over time from noisy cortex · `invent` brain signal against language model, with the brain swapped for noise · `lag` say it now or say it right.
Sources: Bouchard 2013, Chartier 2018, Moses 2021, Willett 2023, Metzger 2023, Card 2024, Littlejohn 2025, Wairagkar 2025, Kunz 2025 (inner speech), Jo 2024 ("Are EEG-to-text models working?").

**D3 `connections` False connections** (3, 5; pickup). Coherence, volume conduction, lagged measures, Granger, common drivers, multiple comparisons, poking.
Sims: `ghostlink` one source, two electrodes · `wiring` guess the wiring from the measures, then stimulate and find out · `hairball` a network made of noise.
Lab: coherence against its lagged part in the PhysioNet resting EEG. Sources: Nolte 2004, Stam 2007, Vinck 2011, Haufe 2013, Bastos & Schoffelen 2016, Palva 2018, Granger 1969, Mehler & Kording (Penn), Power 2012.

**D4 `timing` The right moment** (8, 9; action). Phase, response curves, prediction against filter delay, plasticity by timing.
Sims: `swing` pulses at a phase of a crowd of oscillators · `predict` guess the phase now from a filtered past · `pairing` spike-triggered pulses and delay.
Lab: predicting alpha phase in real EEG. Sources: Cagnan 2017, Holt 2019, Zanos 2018, Zrenner 2018 against Madsen 2019, Ngo 2013 against Henin 2019, Jackson 2006, Nishimura 2013, Chen 2013, Zrenner 2020.

**D5 `states` Hidden states** (2, 6; source). What averages hide, hidden Markov models, linear dynamics.
Sims: `ramp` ramp or jump · `hmm` recover states from spikes · `flow` drag the eigenvalue. Lab: a small Neural Latents Benchmark file, if the size allows.
Sources: Latimer 2015, Zoltowski 2019, Ashwood 2022, Churchland 2012, Shenoy 2013, Vyas 2020, Pandarinath 2018, Linderman 2017, Jones 2007.

**D6 `light` Reading neurons with light** (1, 3; source). Calcium, indicators, deconvolution, photons, neuropil.
Sims: `movie` a field of glowing cells and its photon budget · `unglow` deconvolution · `whoselight` neuropil and false correlations.
Lab: spike inference on a public ground-truth recording. Sources: Chen 2013, Zhang 2023, Friedrich 2017, Pnevmatikakis 2016, Berens 2018, Rupprecht 2021, Denk 1990, Ghosh 2011, Podgorski 2016, Trautmann 2021.

**D7 `chips` Chips in the skull** (4; pickup). Noise costs power, heat, data rate, processing on the chip, telemetry.
Sims: `quiet` amplifier noise against current · `heat` 1,000 channels and a heat budget · `throwaway` what can be dropped before the decoder notices.
Sources: Harrison & Charles 2003, Nason 2020, Even-Chen 2020, Simeral 2021, Jun 2017, Steinmetz 2021, Musk 2019, Stevenson & Kording 2011 (Penn), Kim 2007.

## Definition of done
Same list as in `house-rules.md`, plus: linked from its parent chapter, row in HANDOFF's status board, committed.
