# Handoff: the website and the Neurotech Primer

**Start here.** Everything needed to continue is in this file and `_build/specs/`. How to change people, projects, events, links and the
newsletter is in `README.md`.
Last updated: **2026-12-24**. **Everything is finished: the club pages (section 0), and the course with its twelve chapters and seven advanced ones
(sections 1 to 8).** What people still have to do is in section 9. The website doesn't show `_build/`, but the repository is public and anybody can
read these files, so keep private things out of them.

## 0. The club pages (finished 2026-12-24)
The real projects, people, newsletters and links are in, and no sample content is left. This section is for whoever changes how the pages work.

**Where things are**
- `pages/projects.html`: three bands (`featureBand` in `main.js`), a timeline made from NeuroRave's commit log, and the ideas with filter,
  search and a panel. One page per finished project in `pages/projects/`, all with `assets/css/projects.css`.
- `assets/js/projects/`: `posters.js` (the animated drawings, also used on cards), `flow.js` (the flowcharts: boxes are buttons in the HTML,
  the script draws the wires, sideways on wide screens and downward on phones), and one script per page: `neurorave.js` with
  `neurorave-songs.js`, `dance.js` with `dance-trace.js`, `fingers.js` with `finger-traces.js`.
- `assets/js/neurons.js` draws the portraits of people without a photo, `globe.js` the globe in `partials/neurohack.html` (used as
  `{{neurohack}}` on Home and Events), `newsletter.js` the archive.
- The logo is the club's crest, redrawn from `assets/img/crest.webp`. Its background changes with the page instead of being a block.
  `partials/logo-inline.svg` is the one in the header: see-through, lines in `currentColor`, the
  reds in `--crest-red`, straight lines on whole pixels at 64 x 60 px. The motto has to be readable there, so its ribbon is wider and flatter than
  in the original and its letters are larger. `apple-touch-icon.png` is the same drawing. `logo-on-dark.svg` is in the footer, the full crest is
  also on `og.png`, and `logo.svg` is the full-color master. `favicon.svg` is a drawing of its own on the 16-pixel grid, `favicon.ico` the same
  at 16, 32 and 48 px.
- Photos and videos of a project: `media` in `content.js`. The section on the project's page stays hidden until there are any.
- Links: `wireLinks` in `main.js` fills every `data-link` from `links` in `content.js`, and the build writes them into the HTML as well.
  `data-hide-empty` removes a link without an address, `data-until-link` removes text once there is one ("stay tuned").

**How the newsletter gets here**
- `newsletter-feed.gs` runs in the club's Google account and answers with every issue since `AFTER`. `live()` in `newsletter.js` adds the ones that
  aren't stored yet while the page is open. `save_newsletters.py` stores them for good: `.github/workflows/save-newsletters.yml` runs it on the 1st
  and the 15th, commits, and asks GitHub to publish, because GitHub doesn't publish commits that come from a job.
- An issue counts as stored if its date is there with the same `id` or title. The number alone isn't enough, because two issues can have the same one
  by mistake. `live()` and `unknown()` in `save_newsletters.py` pick in the same way, so change both or neither.
- An issue is stored with its pictures or not at all. If a picture can't be reached, the issue waits, the run fails, and GitHub sends an email. A
  picture that doesn't exist (400, 404 or 410), or that isn't a PNG, JPEG or WebP, is left out.
- Canva's picture server answers 403 to Python's default name. That looks like a deleted picture and isn't: with any other name it sends pictures
  from last spring too.
- GitHub switches the timer off after 60 days without a change in the repository, so probably every summer. The README says how to turn it back on.

**Where the content comes from**
- NeuroRave: the public repository `penn-neurotech/neuro-rave` at commit `ffcc762`. Filters, scores and rules in the demo are the team's own
  functions in JavaScript and give identical results. The 323 songs are a sample of the project's 28,356.
- Dance game: the hackathon team's own code and recordings. The 16 seconds of decoder output and the table of scores are real. Buttons only
  have numbers, because the code and the organizers' sheet disagree on their order. No judged score was found in writing, so none is given.
- Finger predictor: the course report and notebook. The curves were read off the report's plots, and the page says so. The average of 0.62 is
  computed from the report's table (its text says about 0.65).
- People: LinkedIn search results, lab pages, papers and news articles, all read. Everybody should check their own line. All get 175 to
  200 characters, so that nobody feels left out.
- Newsletter: the Google Group. Taken out: meeting links, closed forms, dead Discord invites, other outlets' photos. One wrong product name
  was corrected with a visible note (Fall 2026, issue 1), one dead link replaced (Spring 2026, issue 7).
- Events and posters: the newsletters. The NeuroRave poster shows April 23, the demo was on May 4, and the event says so.

**Left out on purpose:** the finger project's report and notebook, because they're course work; a link to the hackathon team's repository, which isn't
public; names of further team members, who should be asked first; the club's email address (add it under `links.email`); and TikTok. YouTube is for
recordings of talks, Instagram for announcements, posts and reels, and the NeuroRave playlist moves to the club's Spotify account.

**Traps**
- `style.css` has `[hidden] { display: none !important; }`. Without it, cards and rows with a `display` of their own ignore `hidden`, and
  the filters of the ideas and the labs show everything.
- Python's `http.server` drops connections when a page asks for nine files at once, and then a demo stays empty. Preview with
  `python3 _build/serve.py`, which doesn't.
- The menu needs 960 px for its nine items. From 1001 to 1180 px it's set tighter; below that it's the phone menu. Look at 1010 px after
  adding an item: a second line there doesn't show up as overflow.
- Browsers keep a tab icon as long as its address stays the same, so `stamped()` in `build.py` ends the address in a code made from the picture.
  Some previews only ask for `/favicon.ico` and ignore the icon that the page names.
- The header's dark mode (`on-dark`) is in the HTML from the build. When only `main.js` set it, the header started navy on navy.

**Checked on 2026-12-24**, in Chrome's engine: all 12 club pages at twelve widths from 320 to 1920 px and all 21 course pages at 390 and
1400 px (errors, missing files, overflow, alt texts, contrast, heading order, names of buttons, size of touch targets); reduced motion;
without JavaScript; all internal links; the menu, the flowcharts, the mood pad, the game, the finger picker and the ideas by
keyboard. Tried with stand-in content: photos, videos, a person's photo, an open application form, a removed link. The header with the crest: all 33
pages at twelve widths from 320 to 1920 px, with and without JavaScript. On an old low-resolution
screen the motto is blurry, but you can tell that it's three words. The newsletter with the real feed: a new
issue is on the page about a second after it opens, and a feed that's down or answers nonsense changes nothing. The commands of the timed job, on
copies: nothing new, a new issue, a repeated number, a missing and an unreachable picture, a broken feed. **Not checked:** the timed job on GitHub
itself, Safari and Firefox, a real phone, and a real game controller.

## 1. What the course is for
It gets new members up to speed on everything they need to join a project, from the basics to some advanced topics, so that they can contribute with
confidence. It has several pages and a main page that links them: neuroscience, mechatronics, signals and processing, machine learning and related
fields, with detailed explanations and simulations. Everything is verified, the citations are at the bottom of each page, and the course looks like
the rest of the site.

The Deep End (D1 to D7, `specs/deep-end.md`) is for slightly more advanced students.

## 2. Status board
`[x]` done · `[~]` started · `[ ]` not started.

| | Piece | Spec | Notes |
|---|---|---|---|
| [x] | Build pipeline, engine, stylesheet, chapter artwork, sources database | `specs/engine.md` | |
| [x] | Ch 0 The loop | | 2 sims, all tasks completed by script |
| [x] | Ch 1 Neurons | | 5 sims, matches SciPy; the template |
| [x] | Ch 2 The brain | | 3 sims, all tasks completed by script, both models validated |
| [x] | Hub page (course map) | `hub-glossary-finishing.md` | Head map, routes, chapter list, simulation index. Unwritten chapters show as "being written" and switch on by themselves once built |
| [x] | Ch 5 Signals | `ch05-signals.md` | Six simulations, every task completed by script, checked with `tools/validate_ch5.py`. Still worth one calm read-through of the page text |
| [x] | Ch 6 Machine learning | `ch06-machine-learning.md` | Four simulations, every task completed by script, checked with `tools/validate_ch6.py`. Real-data table comes from `results/eegbci.txt` |
| [x] | Ch 3 Recording | `ch03-recording.md` | Four benches (head model, artifacts, real alpha, averaging), every task completed by script, `tools/validate_ch3.py`. The spec's `modalities` map was replaced by text and a table |
| [x] | Ch 7 Brain–computer interfaces | `ch07-bci.md` | Four benches (speller, frequency tagging, cursor, bits vs words), every task completed by script, `tools/validate_ch7.py` all ok, viewed at 1280 and 390 px |
| [x] | Ch 9 Stimulation | `ch09-stimulation.md` | Four benches (fiber and electrode, charge budget, hearing through few channels, adaptive stimulation), every task completed by script, `tools/validate_ch9.py` all ok, viewed at 1280 and 390 px. Uses `assets/audio/harvard-sentences.wav` (license in the README beside it). **Someone should listen to it once**: the audio was checked numerically and by a speech recognizer, not by ear |
| [x] | Ch 4 Electronics | `ch04-electronics.md` | Three benches (electrode impedance, hunt the hum, why 24 bits), every task completed by script, `tools/validate_ch04.py` all ok, viewed at 1280 and 390 px. IEC 60601-1 limits were left out: no authoritative page could be read |
| [x] | Ch 8 Mechatronics | `ch08-mechatronics.md` | Five benches (muscle to command, motor and gears, PID joint, one hand with three objects, two-joint arm), every task completed by script, `tools/validate_ch08.py` all ok, viewed at 1440 and 390 px and with reduced motion |
| [x] | Ch 10 People | `ch10-people.md` | Three benches (a thousand studies, FDA routes, five cases), every task completed by script, `tools/validate_ch10.py` all ok, viewed at 1280 and 390 px. Law and FDA facts were read on the official pages on 2026-12-22 and are dated in the text. Re-read them before each term |
| [x] | Ch 11 Toolkit | `ch11-toolkit.md` | Capstone (`pipeline`: a full simulated recording through sampling, filters, features, decoder and device, for three people) and `late` (packets, buffers). Every task completed by script, `tools/validate_ch11.py` all ok. The code on the page is `tools/first_decoder.py`; the validation fails if the two drift apart |
| [x] | Glossary page | `hub-glossary-finishing.md` | Search, letter jumps, highlights the term a link points to. Fills itself from `glossary.txt` |
| [x] | Deep End: track, hub section, artwork, page format | `deep-end.md` | `course.json` key `deep`, `primer.py` (`DEEP`, `TRACKS`, `[[hub:deep]]`, `[[paper:key]]`), artwork for all seven in `plates.js`, hub section seen at 1440, 820 and 390 px. Chapters without a page show "Being written" |
| [x] | D1 Two learners | `deep-end.md` | Three benches (`rotate`, `chase`, `offmanifold`), every task completed by script and with a real mouse, `tools/validate_d1.py` agrees with NumPy and SciPy, page seen at 1440 and 390 px. Lab `assets/labs/colearning.py` runs on one real session from Golub 2018 (253 KB, downloaded by the script) |
| [x] | D2 Decoding speech | `deep-end.md` | Three benches (`phones`, `invent`, `lag`), all ten tasks completed by script, `tools/validate_d2.py` agrees with separate NumPy versions (word search, sound probabilities, language model, edit distance, noise), touch ok, page seen at 1440 and 390 px. Lab `assets/labs/speech.py` run by us with three seeds (12 s of computing). Pronunciations from CMUdict, license next to the script. `texmath.py` knows `\lVert`, `.lm` colors the language model in equations, `.ctc` is the timing figure. |
| [x] | D3 False connections | `deep-end.md` | Three benches (`ghostlink`, `hairball`, `wiring`), all eleven tasks completed by script, `tools/validate_d3.py` agrees with separate versions, touch ok, page seen at 1440 and 390 px. In `wiring`, a hidden driver leaves exactly the recording of a real arrow (same numbers for the same seed), on purpose. Lab `assets/labs/connections.py` run by us for 20 people (a few seconds each). |
| [x] | D4 The right moment | `deep-end.md` | Three benches (`swing`, `predict`, `pairing`), all twelve tasks completed by script, `tools/validate_d4.py` agrees with SciPy and theory, touch ok, page seen at 1440 and 390 px. In `swing`, person D has no response on purpose. Pulses are stronger than in the study, and the page says so. Lab `assets/labs/timing.py` run by us for 20 people, settings chosen on ten others (S100–S109). PhysioNet sometimes answers 502, so the script tries five times. Builds on `sync` (brain) and `stdp` (neurons). The meta-analysis Stanyer 2022 is retracted: never cite it as evidence, only the notice. Lieb 2026 is a protocol, not a result. |
| [x] | D5 Hidden states | `deep-end.md` | Three benches (`ramp`, `hmm`, `flow`), all eleven tasks completed by script, `tools/validate_d5.py` agrees with NumPy, SciPy and counting every path, touch ok (a tap pushes, a swipe scrolls), page seen at 1440 and 390 px. In `ramp`, the comparison is wrong about world A on purpose: the short climb isn't among its answers. Lab `assets/labs/states.py` run by us on all three public recordings (29, 77 and 149 MB), widths checked on four other random halves each. Jones 2007 and Kemere 2008: read the abstract, and for Jones the start of the full text. |
| [x] | D6 Reading neurons with light | `deep-end.md` | Three benches (`movie`, `unglow`, `whose`), all twelve tasks completed by script, `tools/validate_d6.py` agrees with photons counted one by one, SciPy's NNLS and the lab's own code, touch ok (tap in the spike row adds a spike, a swipe scrolls), page seen at 1440 and 390 px. Lab `assets/labs/light.py` run by us on all four sets (10 to 58 MB, pinned to one commit of the Cascade collection), all three exercises tried out. The semester project was tried once with the recording from D5's lab. Assumed, not sourced: the 60 mW in the light budget, 30,000 cells per square millimeter of film. Read in full: Chen 2013, Zhang 2023, Huang 2021, Demas 2021, Rupprecht 2021, Siegle 2021, Trautmann 2021, Harris 2016, Berens 2018, Friedrich 2017, Ghosh 2011, Kuzum 2014; excerpts: Wilt 2013, Podgorski 2016, Steinmetz 2017, Platisa 2023; abstracts: Denk 1990, Tsien 1998 |
| [x] | D7 Chips in the skull | `deep-end.md` | Three benches (`quiet`, `heat`, `throwaway`), all eleven tasks completed by script, `tools/validate_d7.py` agrees with SciPy, counted spikes, a separate decoder in NumPy, scikit-learn and the field of a loop added up piece by piece, touch ok, page seen at 1440 and 390 px. The simulated monkey was set to day 1 of the lab. Lab `assets/labs/chips.py` run by us on two sessions (84 and 98 MB), all three exercises tried out. The semester project was tried once on three days of the LINK data (DANDI 001201). `heat` uses published °C per milliwatt; a simple formula for a disc in tissue gave seven times too much. Assumed, not sourced: a supply of 1 volt, 10 bits for “every voltage” in `heat` (16 in `throwaway` and the lab, as in clinical systems). Read in full: Simeral 2021, Even-Chen 2020, Nason 2020, An 2022, Harrison 2009, Musk 2019, Jung 2025, Marblestone 2013, Trautmann 2019, Stevenson 2011; excerpts: Khan 2020, Temmar 2025; abstracts: Kim 2007, both Serrano-Amenos, PennBMBI |
| [x] | Finishing: fact-check pass, QA, links from Home/Learn/Join, share image, README | `hub-glossary-finishing.md` | All tasks of the spec done; results in sections 6 and 8 |

## 3. How to continue (10-minute start)
1. Read `specs/house-rules.md` and `specs/engine.md`. Skim one finished chapter: `pages/primer/brain.html` + `assets/js/primer/brain.js`.
2. `python3 _build/build.py` should print "built N pages".
3. Set up the checking tools (`specs/engine.md`, bottom). Start **one** browser service and remember its PID.
4. To change a chapter, edit `pages/primer/<id>.html`, `course/refs.json` (through `tools/cite.py add key=doi`) or `../assets/js/primer/<id>.js`, then build. The README explains the format.
5. Afterward run the chapter's `tools/validate_ch….py` or `validate_d….py` if a model changed, `tools/links.py`, `tools/factcheck.py <id>` if a number changed, and `tools/interact.py`. New chapter: write a spec, sims first, then text, then "Definition of done" in the house rules.

## 4. Ground rules
- `main` is what's on GitHub and on the website. Run `git pull` before you start, because the newsletter job commits there too, and look at the result
  with `python3 _build/serve.py` before you push.
- The repository is public: no private addresses, no ID numbers, no course solutions, nobody's name without asking them.
- No claim without a source that was actually read. No flicker above 3 Hz. No self-stimulation advice.
- Keep the checks light: one browser, and stop only processes you started.

## 5. Facts already verified (read in the paper or its abstract), by source key
Chapter specs hold the facts for their own chapter. These are shared or were expensive to find:
- **hochberg2012** participant S3, 58, brainstem stroke ~15 years earlier, 96-channel 4×4 mm array implanted 5.3 years before; coffee bottle 4 of 6 tries.
- **patrick2024** 21 groups, 67 people with implanted BCIs 1998–2023, none approved for sale; Utah/Neuroport and ECoG arrays cleared for up to 30 days.
- **willett2021** 90 characters/min, 94.1% raw accuracy. **willett2023** 62 words/min, 23.8% word error on 125,000 words, natural speech ~160 wpm; area 6v useful, area 44 "little to no information".
- **metzger2023** 78 words/min median, 25% word error. **card2024** 97.5% over 8.4 months, 125,000 words, ~32 wpm, >248 h, 256 electrodes. **littlejohn2025** speech in 80 ms steps.
- **tang2023** fMRI language decoder needs the person's cooperation to train and to use. **farwell1988** P300 speller. **chapin1999** 4 of 6 rats.
- **nidcd** ~736,900 cochlear implants worldwide, Dec 2019. **medtronic2025** (company-stated) FDA approval of adaptive DBS 24 Feb 2025; 185,000+ people treated since 1987.
- **unescobrochure** global standard adopted 11 Nov 2025 by 194 member states. **eshraghi2012** cochlear history 1957/1961.
- **flesher2021** touch feedback: 20.9 → 10.2 s. **nair2020** median −75% seizures at 9 years, open label. **cole2022** 52.5% vs 11.1%, n = 29.
- **tao2005** 90% of cortical spikes with >10 cm² of source reached the scalp. **whitham2007** scalp activity above 20 Hz mostly muscle.
- **newson2019** common bands: delta <4, theta 4–7.5, alpha 7.5–12.5, beta 12.5–30, gamma 30–40 Hz; definitions vary.

### Time-sensitive or unconfirmed: open a primary source, and date it, before using
- Neuralink: company announced approval for a pivotal trial 25 Nov 2026 (ALS, "20 participants" second-hand; no FDA statement found).
- Precision Neuroscience Layer 7 510(k), up to 30 days. Paradromics Connect-One study. Synchron trials reportedly paused for a redesign.
- Neural-data laws: Colorado HB24-1058 (identification use only), California SB 1223, Montana SB 163, Connecticut SB 1295 (from 1 Jul 2026, central nervous system only). Vermont, Delaware unconfirmed. Start at fpf.org ("neural data Goldilocks problem").
- `li2021` metadata shows early access (vol. PP); find the final volume.

### Sites that refuse automated reading
OECD, unesco.org (use the UK brochure already in refs), NCBI Bookshelf (so Purves is not cited for numbers).

## 6. Numerical checks done
| Chapter | Check | Result |
|---|---|---|
| 1 | Nernst and GHK voltages; Hodgkin–Huxley vs SciPy, five currents, at the page's time step (`validate_ch012.py`) | equal; within 0.05 mV; threshold for 1 ms between 6.75 and 7.0 µA/cm² |
| 1 | Integrate-and-fire vs Python | rates within 2% |
| 0 | Closed loop vs the linear theory of its delay system, four settings (`validate_ch012.py`) | within 1e-9; swings out of control from 450 ms of delay without smoothing, 400 ms with 60 ms, 350 ms with 200 ms. 35 of 59 random trials in the first bench decode cleanly |
| 2 | Kuramoto vs theory r = √(1 − Kc/K) | K = 2.2/3/4/6: 0.322/0.579/0.708/0.817 vs 0.302/0.577/0.707/0.816 |
| 2 | Population vector vs maximum likelihood vs Cramér–Rao | 12 cells, 200 ms: 16.7°, 14.7°, limit 14.2°; bunched 200 cells: 19.4° vs 4.3°, limit 3.9° |

| 5 | Aliasing, spectrum, filters (gain, delay, output), spectrogram | equal to SciPy to 1e-6 or better |
| 5 | FastICA vs scikit-learn; spike detection vs NumPy | same components; identical spike lists |
| 3 | Four-shell sphere vs an independent boundary solver, and vs MNE | within 6e-5, and within 0.2% |
| 3 | Averaging: noise left × √N at 10, 40, 160 trials | constant within 3% |
| 6 | LDA, nearest neighbors, PCA vs scikit-learn; Kalman vs textbook NumPy filter | equal to 1e-7 or better |
| 6 | Leakage on noise vs a scikit-learn pipeline (40 trials, 1,000 features) | leaky 91.5% vs 91.1%, honest 46.9% vs 47.6% (40 studies each) |
| 5 | Window that separates 9 and 10.5 Hz: 1.5 s or longer. Window that separates bursts 0.35 s apart: 0.6 s or shorter | no window does both |
| 7 | Speller accuracy vs 20,000 simulated letters, four settings (`validate_ch7.py`) | within 0.6 points |
| 7 | Canonical correlation vs scikit-learn; cursor decoder vs weighted least squares | within 2e-14; within 5e-11 |
| 7 | Information transfer rate, 36 keys | 5.17 bits at 100%, 1.61 at 50% |
| 9 | Fiber thresholds vs SciPy (stiff solver), four settings (`validate_ch9.py`) | within 1.0% |
| 9 | Vocoder vs SciPy filters, 1 to 22 channels | within 4e-14 |
| 9 | Six spoken sentences vs an offline speech recognizer | order and content match the published list |
| 10 | t-test p-values vs SciPy; share of significant studies vs theory, four settings (`validate_ch10.py`) | equal to 1e-6; within 0.6 points |
| 10 | False positives with peeking and three measures, vs an independent NumPy version | 31.0% vs 30.4% |
| 11 | Whole pipeline vs NumPy, SciPy and scikit-learn, six settings (`validate_ch11.py`) | accuracy, delay and slips identical |
| 11 | `first_decoder.py` run on real PhysioNet data, people 7, 1 and 5 | 98%, 73%, 53%, as in the 30-person run |
| 4 | Electrode impedance, voltage divider, hum circuit (six settings) vs NumPy (`validate_ch04.py`) | equal to 1e-6 or better |
| 4 | Rounding noise vs step/√12; alpha amplitude from the 30-person data (17.6 µV rms) | within 1%; confirmed |
| 8 | Muscle signal to command (five settings), motor and gears (six), PID joint vs SciPy `solve_ivp` (four, with push and delay), 36 grips, inverse kinematics and Jacobian at 1,224 positions (`validate_ch08.py`) | equal to 1e-6 or better |
| D1 | Learning fit vs SciPy least squares; two learners vs 40,000 simulated people and the block formula; reach of a tilted readout vs brute force (`validate_d1.py`) | within one grid step; rms within 0.01°; equal to 1e-6 |
| D1 | Lab on real spikes: cursor heads off by 6°, 38°, 17°, 31° (before, scrambled, practiced, switched back); 90% ranges from resampling 5–10, 33–48, 13–24, 27–36 | differences are larger than the noise |
| D2 | Best chain of words vs a full search over all pairs of words; sound probabilities vs explicit matrices; edit distance, bigram model, noise (`validate_d2.py`) | equal to 1e-12; noise size and memory within 1% |
| D2 | 128 electrodes: sounds wrong over 8 draws of 40 sentences (published: 19.7%) | 18.5%, range 16–22 |
| D2 | Lab: words wrong at 64 electrodes with dictionary, right and wrong language model, seeds 1–3 | 33/30/38, 21/11/22, 27/27/29% |
| D3 | Scalp potential of 40 random sources vs four layers solved as equations; coherency vs `scipy.signal.csd`; Granger vs least squares; lines for luck vs beta function and 200,000 random pairs (`validate_d3.py`) | 1e-5 of the largest value; 1e-15; 5e-15; 5.0% each |
| D3 | Best possible score without a poke in `wiring` (five equally likely cases): one single source, four coin tosses | 60%; a random forest on all measures got 55% |
| D3 | Lab, 20 people: coherent pairs beyond luck; median coherence under 4 and over 12 cm; same for the delayed part; halves of the minute; hub moves with the reference | 52–96% (median 79%); 0.96, 0.47; 0.05, 0.11; r = 0.89 and 0.40; 20 and 19 of 20 |
| D4 | Crowd vs `scipy.integrate.solve_ivp`; one pulse on an ideal crowd vs Δr = ε/2 (1 − r²) cos ψ; filter vs `firwin`; both ways vs `filtfilt`; AR vs `solve_toeplitz`; learning vs spikes drawn in NumPy (`validate_d4.py`) | 0.003; 2e-4 of 1e-2; 6e-17; 7e-16; 2e-14; 0.009 |
| D4 | `swing`: five seconds at the best phase, on a clock; best of twelve phases when the pulses do nothing (70 rounds), tested again | −62%, +29%; −23% (middle 90%: −36 to −9), +2% |
| D4 | `predict`, alpha, 20 ms: what's left on old news, with a forecast, only strong moments | 41%, 68%, 81% |
| D4 | Lab, 20 people, forecast with 20 ms delay: what's left (median, best, two people without alpha), strongest and weakest quarter, pure noise | 68%, 92%, 23% and 32%; 91%, 33%; 30% |
| D5 | Averages of three worlds vs theory; jump against ramp vs `scipy.stats.poisson`; states vs all 729 paths and a log-space version; one round of learning; fit vs `lstsq`; eigenvalues vs `eigvals`; noise shrinking the fit vs S/(S+N) (`validate_d5.py`) | 0.35 spikes/s; 2e-13; 3e-16 and 7e-13; 3e-14; 9e-16; 5e-16; within 0.003 |
| D5 | `ramp`, step in the cells that didn't choose (ramp, short climb, jump; 20 cells) | 4%, 24%, 92%; the choosing cell alone: 124 to 140% in all three |
| D5 | `hmm`: states that new trials vote for, with four true ones and with none; how sure of states that don't exist | 4 and 4; 8 and 7; 89% |
| D5 | Lab, small, medium, large recording: switch before the movement; r; cells from different reaches; width, and width of a true jump | 128, 110, 155 ms; 0.87, 0.87, 0.68; 0.14, 0.02, −0.01; 178 vs 60, 187 vs 85, 108 vs 46 ms |
| D5 | Lab, window cut around the movement, each cell from a different reach (the leak in the last exercise) | r = 0.92, 0.94, 0.96 |
| D6 | Spikes found vs photons counted one by one (12 cases); deconvolution vs `scipy.optimize.nnls`, the optimality conditions and the lab's version; fog vs NumPy; pulse shapes; the lab's bursts, silence, noise, count of found spikes (`validate_d6.py`) | within 6 points; 2e-13, 2e-14, 4e-16; 2e-15; half-times within 0.004 s; within 2 points |
| D6 | Lab, GCaMP6s, 6f, jGCaMP8f, 8s: height of a spike; half gone; lone spikes found when 1, 10, 100, 1,000 cells share the light | 24, 7, 36, 79%; 0.36, 0.18, 0.04, 0.15 s; 98 74 25 4, 80 26 2 1, 72 7 2 1, 97 90 19 2% |
| D6 | Lab, correlation of deconvolved glow with true spikes: decay as measured, three times too short, three times too long | 0.50 0.31 0.62; 0.54 0.44 0.60; 0.73 0.61 0.83; 0.87 0.66 0.92 |
| D6 | Exercises: found at an equal noise of 4%/√Hz (8s, 6s, 8f, 6f); half-time after 1, 2 to 3, 4 to 7 spikes (8s); best factor for the ring (8s, 16 cells) | 80, 40, 14, 2%; 0.16, 0.21, 0.25 s; 0.8 to 0.9 on average, 0 to 1 per cell |
| D6 | Project idea, two-state model of D5 on the monkey's spikes turned into glow (noise 1%/√Hz): switch before the movement from spikes, from GCaMP6s glow, deconvolved, jGCaMP8s deconvolved | 128, 1, 89, 129 ms |
| D7 | Amplifier noise vs `scipy.constants`; bands vs `scipy.signal`; quiet spikes found vs counting them in noise made separately (12 cases); power, warming, electrodes that fit; decoder vs NumPy; wrong bits; lab vs scikit-learn's ridge; best loop vs adding up 2,000 pieces of wire; 19 numbers in the text (`validate_d7.py`) | 1e-6; widths within 2%; within 1 point; 2e-16; 1e-9; within 0.1%; 1e-6; 14.14 and 28.28 mm |
| D7 | The bench's monkey vs day 1 of the lab, 25 settings; seven monkeys on average | within 0.05, and 0.11 for one bit every 100 ms; within 0.04 and 0.10 |
| D7 | Lab, day 1 and day 2: names; a bit per ms; 3, 2, 1 bits every 50 ms; 3 and 2 bits every 100 ms; 4 bits every 200 and 300 ms; 990 bits per second in total | 0.59 0.68; 0.57 0.65; 0.57 0.65, 0.55 0.64, 0.40 0.52; 0.55 0.63, 0.46 0.57; 0.46 0.55, 0.29 0.38; 0.52 0.59 |
| D7 | Lab, wrong bits, none to 1 in 30, day 1: a bit per ms; 3-bit counts. Electrodes 96 to 8: at random; the best | 0.57 0.57 0.55 0.52 0.43 0.27; 0.57 0.57 0.56 0.55 0.51 0.38; 0.57 0.49 0.44 0.39 0.27 0.26 0.13; 0.57 0.56 0.55 0.54 0.51 0.47 0.38 |
| D7 | Exercises: one bit “more than usual” (days 1, 2); every bit three times with 1 in 30 wrong; best of eight other codes for 1,000 bits per second | 0.50, 0.58; 0.40 to 0.54, 0.47 to 0.62; 0.52 |
| D7 | Project idea, band power in 3 bits every 100 ms, fresh scales vs scales from day one: first day, 506 days, 1,148 days later (full: 0.430, 0.413, 0.201) | 0.407; 0.392 vs 0.359; 0.189 vs 0.076 |
| all | Numbers in the text vs the abstracts of their sources (`tools/factcheck.py`), and by hand in the full text where the abstract didn't have them. The seven deep chapters one by one, D1 and D2 once more at the end | 1,064 sentences with numbers (504 in the twelve chapters, 560 in the deep ones). Wrong or unsourced ones were corrected while writing, none is left that we know of |
| all | Simulations: mounted at 1440 and 390 px, with and without reduced motion (`tools/sweep.py`, `results/sweep.txt`) | all 66: no errors, nothing sticks out, no task ticked in advance |
| all | Used like a reader, with real clicks, taps and keys (`tools/interact.py`, `results/interact.txt`): quiz, progress, map, pop-ups, contents, and every slider, switch, option row and reset button of all 66 simulations | all work, by keyboard alone too |
| D1–D7 | All 77 "Try this" tasks solved by script, near misses tried first (`tools/tasks_deep.py`) | every one ticks, none too early |
| all | Labels on the canvases, read by `tools/labels.py` (`results/labels.txt`) at eight widths from 390 to 1440 px with every control at both ends, 6,560 states | eight benches had a label that was cut or lay on another one at some width; all fixed, 0 left |
| all | Pages at 390, 600, 820, 1024 and 1180 px, and without JavaScript | nothing sticks out; all text readable. Lists that JavaScript fills in say so when it is off |
| all | All 29 pages and 66 simulations in Safari's engine (WebKit 26.4) at 390 and 1280 px, and finger gestures at 34 places (`tools/devices.py`, `results/devices.txt`); equations and benches of D1 to D7 looked at in that engine | no errors; a finger on a handle moves it, elsewhere it scrolls |
| all | Links: `tools/links.py`, with `-external` for the outside ones, 2026-12-23 | 0 of 1,627 internal ones broken; all 325 DOIs registered; one site refuses automatic visits (section 9) |
| all | Page weight without fonts, with scripts and styles | 275 to 317 KB for course pages, 82 to 102 KB compressed |

### Real EEG run (for chapters 3, 6 and 11)
`_build/tools/pipeline_eegbci.py` downloads the PhysioNet motor-imagery set for 30 people, decodes imagined left vs right fist, and
writes `_build/results/eegbci.txt` (summary) and `eegbci.json` (per person: `honest`, `leaky`, `shuffled_leaky`, `shuffled_honest`
accuracy, plus eyes-open and eyes-closed spectra at O1/Oz/O2). Use it for: the alpha figure in Ch 3, "the same mistake on real
data" in Ch 6, and the pipeline section in Ch 11. **If `eegbci.txt` is missing, the run was interrupted** (PhysioNet is slow). It saves after every person and resumes: start it again
(`python _build/tools/pipeline_eegbci.py SOME_TEMP_FOLDER 30`, about 10 MB per person, deleted as it goes). Report the numbers it
prints, whatever they are.

**Finished 2026-12-21, final numbers** (also in `_build/results/eegbci.txt`):
```
30 people, MNE 1.8.0
honest   mean 57.7%  median 53.3%  best 100%  worst 42%  at or above 29/45 (64%, p = .036 for one person, exact binomial): 6
leaky    mean 86.1%
shuffled labels, leaky mean 80.2%; honest mean 49.6%
alpha power, eyes closed / open at O1 Oz O2: median 6.01x, grew in 30 of 30
```

## 7. Decisions
- "Follow the signal" around a closed loop is the spine. The hub is a head from above with chapters as electrodes; the ears are the reference (People) and ground (Toolkit).
- Equations are MathML made at build time (no math library). No frameworks, no build step beyond Python 3.
- Hodgkin–Huxley uses the 1952 squid constants, checked against NEURON.
- Citations inside simulations live in the page source (`<ul class="cards">`), so numbering stays automatic.
- Progress is kept in the reader's browser (`localStorage`, key `ntp-primer-v1`), never sent anywhere.

## 8. Log
- 2026-12-24: The newsletter keeps itself up to date. The feed from the club's Google account is connected and tested, and a job on GitHub stores new
  issues with their pictures twice a month. The crest in the header has its motto, and browsers notice a new tab icon.
- 2026-12-24: The club pages got their real content: three project pages with demos made from the teams' code, a new projects page, the board, a
  newsletter archive, events with posters, Global NeuroHack, links to all channels. README rewritten for the next board. The phone menu can be used
  by keyboard now. Everything is in section 0.
- 2026-12-23: The Deep End closed. Whole-site checks run again for all 29 pages (section 6), all 18 validation scripts pass. New: `tools/tasks_deep.py`, which solves every task of D1 to D7, and `tools/labels.py`, because a look at 1280 px found cut labels that the usual 1440 and 390 px had hidden. Also: headings no longer lose the tails of their letters, numbers stay on one line with their units (`tie` in `primer.py`), Home, Learn and the course page count twelve plus seven chapters, a shortcut to The Deep End.
- 2026-12-23: Chapter D7 finished, and with it all seven chapters of The Deep End. Codes must be compared on the same target: when a slow code was scored against its own averaged speed, it looked better than it is, so everything in the lab predicts every 50 ms, and a count is known only when its interval is over.
- 2026-12-23: Chapter D6 finished. Real cells corrected the bench's lesson: with an assumed decay that's too long, deconvolution does better than with the measured one, because the glow fades more slowly after bursts. The text says so. When a model has a slow rise or a bend, check that its half-time still matches the label (it didn't at first).
- 2026-12-23: Chapter D5 finished. Try out every exercise you suggest: the text said that a window cut around the movement gives a better match. It didn't. Cells taken from different reaches gave one, which is the better exercise. A phone's canvas that reacts to a press should react to a tap and let a swipe scroll (`states.js`, `flow`).
- 2026-12-23: Chapter D4 finished. Before writing about a rule or model, search the earlier chapters for it (`grep` the pages and `refs.json` by DOI): the learning rule was already in `neurons`, and its paper was in the list under another key. Check every meta-analysis for a retraction notice. When a page says “chosen to match the study”, let the validation script test it: here it was wrong at first.
- 2026-12-23: Chapter D3 finished. Check models with `jsc` before opening a browser. A task script found that dragging alone didn’t count as touching, so always test tasks the way a reader would do them. Full-page phone pictures repeat after 16,384 px: hide the upper part of the page and take a second one.
- 2026-12-23 02:50: Chapter D2 finished. `states.py` can run several times at once and saves to a full path. Give every phrase of a demo a typical draw (closest to the average curve), not the first one.
- 2026-12-23 01:30: Deep End started. Chapter D1 finished. Trap found: `.band` already exists in `style.css`, so the hub's layers are called `.layer`. `devices.py` can be imported and takes chapter names.
- 2026-12-23 00:50: checked in Safari's engine and with finger gestures (`tools/devices.py`). Fixed: hats and dots sat too high in Safari; on phones, steering the cursor in Chapter 0 scrolled the page, and four tall simulations blocked scrolling.
- 2026-12-23 00:35: final checks done. New: `tools/validate_ch012.py` for Chapters 0 to 2, `tools/interact.py`. Fixed on the way: arrow keys got stuck on sliders that round their values, pop-ups closed when tabbing scrolled the page, `main.js` broke on the glossary page (a term has the id `eeg`), notes under equations had no style, long equations ran out of their box on phones, spacing in equations now follows TeX. 17 unused sources removed from `refs.json`.
- 2026-12-22 14:00: all twelve chapters read in order as a first-year student; American spelling throughout; the story of alpha waves told once (Chapter 3), not twice.
- 2026-12-22 09:40: safety read of Chapters 7, 9 and 10. Added: what flashing light can do and whom to ask (7), the risks of brain surgery next to its benefits (9). Corrected: people with ALS asked for a system that doesn't wake up by accident (10). Links from Home, Learn and Join; share image (`tools/share_card.py`); README; menu button below 1000 px.
- 2026-12-21: pipeline, engine, styles; references verified; Chapter 1 finished.
- 2026-12-21: Chapter 0 finished. Chapter 2 written (18-region atlas, population decoder, oscillators).
- 2026-12-22 09:35: Chapter 8 finished, so all chapters are written. Second fact-check of all numbers done with `tools/factcheck.py`. Matrices got parentheses (`texmath.py`).
- 2026-12-22 09:05: Chapter 4 finished.
- 2026-12-22 08:55: Chapter 11 finished.
- 2026-12-22 08:30: Chapter 10 finished.
- 2026-12-22 08:25: overnight sweep clean (28 of 28 runs), Chapter 3 validation and links ok. Chapter 9 finished.
- 2026-12-22 03:30: Chapter 7 finished. Read the Chapter 9 sources. Left running until about 7:40: `tools/sweep.py`, then `validate_ch3.py` (after its noise was recalibrated) and `links.py`, into `results/sweep.txt`, `results/validate_ch3.txt` and `results/links.txt`. Read those first and fix every line marked LOOK or FAIL. Small leftovers: look once at Chapter 3's page text and benches (last cosmetic edits not viewed); the status note at the top of `specs/ch06-machine-learning.md` is out of date. `tools/sweep.py` runs every simulation at two widths, with and without reduced motion, and writes `results/sweep.txt`.
- 2026-12-22 03:30: Chapter 7 written and validated (speller, frequency tagging, cursor, bits vs words). The spec's `imagery` map was left out: Chapters 3 and 6 already cover it.
- 2026-12-22 03:15: Chapter 3 finished. Started Chapter 7.
- 2026-12-22 03:00: Chapter 6 finished. Added `\binom` to texmath. Started Chapter 3.
- 2026-12-21 22:30: Chapter 6 simulations written in `assets/js/primer/machine-learning.js`, NOT yet run. Page text not started. Nothing on the site links to it yet, so the site is safe to publish as it is.
- 2026-12-21 22:30: Chapter 5 and the glossary page finished. Links to unwritten chapters are now plain text until the page exists. `tools/links.py` checks every internal link.
- 2026-12-21 22:20: hub page finished (checked at 1440, 1040 and 390 px, with progress, routes and reduced motion).
- 2026-12-21 22:00: specs written for all remaining work; checking tools moved into `_build/tools/`.

## 9. What people still have to do
- **Have everybody on the board read their own line** on the team page, and replace the drawn neurons with photos.
- **Add photos and videos** of the three projects (`media` in `assets/js/content.js`), and recordings of talks (`video` of an event).
- **After the first push:** open the *Actions* tab on GitHub, run *Save newsletters* once by hand, and check that it ends well. It should say
  "Nothing new."
- **Every September:** the two steps in the README, under "The newsletter".
- **Listen** to Chapter 9's sound bench once. It was checked by numbers and by a speech recognizer, not by ear.
- **Look at a chapter in Firefox and on a real phone.** The automatic checks ran in Chrome and in Safari's engine on a Mac.
- **Open one link by hand**, because its site refuses automatic visits: openbooks.lib.msu.edu/neuroscience (Chapter 1). The Belmont Report on hhs.gov (Chapter 10) sometimes does the same.
- **Every term:** re-read the laws and FDA rules in Chapter 10 on the official pages. They're dated in the text.
- **Have each deep chapter read once** by somebody who works on its topic. Every number was compared with its source, but no expert has judged what we chose to say and leave out.
- **Watch two or three new members** work through Chapters 0 and 1, and note where they get stuck. No check here can replace that.
