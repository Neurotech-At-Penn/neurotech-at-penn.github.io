# Chapter 11 · Toolkit · "Your first build."   (id `toolkit`, part ground, pale aqua)
The code must be run for real and its true output shown.

**Purpose.** A first project by the end of the month: tools, data, a working pipeline, and the whole loop in one simulation.

## Outline
1. *The stack.* Table: job → tool → one line. MNE-Python (gramfort2013), ✔ LSL supports 150+ device classes (kothe2025), ✔ PsychoPy (peirce2019), SpikeInterface (buccino2020), MOABB (jayaram2018), BCI2000 (schalk2004), pyRiemann, braindecode (☐ official docs only).
2. *Hardware you'll meet.* Consumer headbands, open boards, research amplifiers. No prices (they date). ☐ specs from manufacturers, labelled as such.
3. *Free data.* PhysioNet (goldberger2000) hosts the 109-person motor imagery set (schalk2004; ☐ dataset page: 64 channels, 160 Hz, 1,500+ recordings). OpenNeuro, DANDI, BNCI Horizon.
4. *Files other people can open.* BIDS (gorgolewski2016), EEG-BIDS (pernet2019), NWB (rubel2022), FAIR (wilkinson2016).
5. *A real pipeline.* `_build/tools/pipeline_eegbci.py`: load → filter 8–30 Hz → epochs → CSP + LDA → cross-validation. Show code (`pre.code`) and the **actual printed output**, including the people it fails on. Explain each line.
6. *Capstone* → **pipeline**.
7. *Reading papers.* Three passes (keshav2007). Then the six questions from Chapter 6.
8. *Your first four weeks* on a project team, linking to `../projects.html` and `../join.html`.
- **Deep end**: real-time: buffers, jitter, timestamps, why 250 Hz × 8 channels is easy and why latency isn't.
## Simulation
**pipeline** "Run the whole loop". Choose at each stage: electrode (dry/wet/implant), sampling, filter, spatial filter, features, classifier, window length, feedback. Score three numbers computed from a real simulated dataset, not a lookup table: accuracy, delay, how annoying it is to wear. Goals by project: speller, game,
prosthetic hand. Tasks: `game` (under 300 ms), `hand` (never drop the cup), `break` (find a choice that ruins everything downstream).
## Glossary to add
lsl, bids, nwb, open-data, real-time, buffer, jitter, epoch (if missing), trigger.
