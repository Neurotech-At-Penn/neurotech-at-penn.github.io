# Chapter 9 · Stimulation · "Writing back."   (id `stimulation`, part action, coral)

**Abstracts read 2026-12-22. Use these wordings; they replace the ☐ marks below.**
- ranck1975: cathode above 8× threshold may block; most myelinated brain fibers 50–100 µs chronaxie, gray matter often 200–700 µs; a cathode needs less current than an anode for a passing fiber; the voltage gradient along the fiber is what counts.
- cogan2016: Shannon's equation is useful but limited by the original experiments. It leaves out pulse frequency, duty cycle, current density and electrode size, and microelectrodes don't follow it. ☐ 4 nC/phase needs the full text (PMC5386002).
- shannon1992: abstract gives no k. ☐ k still needs a source. merrill2005: a review of charge transfer, reversibility and damage; ☐ read it before stating why balance matters.
- shannonrv1995: "high speech recognition performance was obtained with only three bands of modulated noise".
- wilson2008: the average user talks with relative ease in quiet and has great difficulty in workplace noise; above-average users can score 100% on the hardest tests in quiet.
- deuschl2006: 156 people, six months; better than medication alone for quality of life in 50 of 78 pairs and for motor signs in 55 of 78.
- little2013: 8 people; motor scores improved 66% (unblinded) and 50% (blinded), 29% and 27% better than continuous, with 56% less stimulation time.
- oehrn2024: four men, blinded randomized crossover pilot; the useful marker was stimulation-entrained **gamma**, not beta; better motor symptoms and quality of life than optimized standard stimulation.
- nair2020: 230 of 256 people continued; median 75% fewer seizures at nine years; open label, "Class IV evidence". cole2022: 14 active vs 15 sham, 52.5% vs 11.1% at four weeks.
- rowald2022: three people with complete paralysis stood, walked, cycled and swam within one day of activity-specific stimulation; using it in daily settings took rehabilitation. lorach2023: one person, stable for a year, later walked with crutches with it switched off.
- sahel2021: one blind person (retinitis pigmentosa) located, counted and touched objects with the treated eye and goggles, and could not without the goggles.
- nitsche2000: up to 40%, for several minutes afterwards. huang2017: ten epilepsy patients, 2 mA gives up to 0.8 V/m, "the lower limit of effectiveness in animal studies". voroslakos2018: about 75% lost in soft tissue and skull (rodents, human cadavers); at least 1 mV/mm needed in rats.
- legon2014: 4.9 mm by 18 mm. grossman2017: living mice only. rossi2021: seizure is "theoretically the most serious risk of TMS", and the risk is low with traditional settings. flesher2021: 20.9 to 10.2 s.
- No abstract: wurzman2016 (☐ read PMC6050584 in full before writing the trap box), barker1985, rattay1986. medtronic2025 and nidcd: see HANDOFF section 5.
Medical and safety content. Mistakes here could hurt someone. Extra fact-check pass required.

**Purpose.** Understand how current makes a neuron fire, what keeps it safe, and what each therapy has shown.

## Outline
1. *Making a neuron fire from outside* → **strength**. Activating function ∝ ∂²V/∂x² along the axon (rattay1986). `I_th = I_rh (1 + t_ch/PW)`, `Q = I·PW`. ✔ Most brain fibers have chronaxies of 50–100 µs; a cathode above 8× threshold can block (ranck1975).
2. *Not cooking the tissue* → **shannon**. Charge balance and why (merrill2005). `log(Q/A) = k − log(Q)` (shannon1992, ☐ k ≈ 1.5–2 by geometry). ✔ The equation is limited by the original experiments (cogan2016, ☐ microelectrode 4 nC/phase).
3. *Cochlear implants* → **vocoder**. ✔ "Nearly perfect speech recognition" with very few bands (shannonrv1995, ☐ three bands). ✔ above-average users score 100% on standard sentences in quiet (wilson2008, ☐ wording). ✔ 736,900 devices by Dec 2019 (nidcd).
4. *Deep brain stimulation, and stimulators that listen* → **adbs**. ✔ deuschl2006 (156 people), ✔ little2013 (8 people), oehrn2024 (☐ 4 people, blinded, chronic), ✔ medtronic2025 (company-stated).
5. *Epilepsy and spine.* ✔ Median 75% fewer seizures at nine years, 230 people, open label (nair2020). ✔ Three people with complete paralysis stood and walked with patterned epidural stimulation (rowald2022, ☐ wording); brain-to-spine bridge, one person (lorach2023).
6. *From outside the head.* Table: method, what it does, how deep, state of the evidence. TMS (barker1985; safety: rossi2021; depression ✔ 52.5% vs 11.1%, cole2022). tDCS ✔ up to 40% excitability change lasting minutes (nitsche2000) but ✔ 0.8 V/m at 2 mA, "the lower limit of effectiveness in animal studies" (huang2017) and
   ✔ ~75% of current lost in scalp and skull, at least 1 mV/mm needed to affect spiking (voroslakos2018). Ultrasound ✔ 4.9 × 18 mm focus (legon2014). Temporal interference (grossman2017, mice).
7. *Light.* Channelrhodopsin (boyden2005). ✔ Partial vision in one blind person (sahel2021, ☐ wording).
- **Trap, required:** don't build a brain zapper. Open letter from researchers (wurzman2016, ☐ read full text for their reasons). The club does not stimulate people.
8. **Deep end**: cable equation with an external field; why bends and ends of axons fire first.
## Simulations
**strength** pulse width 20–1000 µs and amplitude; does it fire? plot of the threshold curve with your tries as dots, charge and energy per pulse. Tasks: `rheo`, `chron` (find chronaxie: the width where threshold is twice the rheobase), `cheap` (least charge). Acceptance: threshold of the HH neuron from Ch 1 (`M.HH`) fits the Weiss curve; report fit.
**shannon** electrode diameter 20 µm–5 mm, current, pulse width, phases; dot on the log–log plane against k-lines; balanced/unbalanced pulse toggles a residual-voltage readout. Tasks: `dbs` (typical deep-brain setting sits below the line), `micro` (shrink the electrode, keep the current: cross it), `balance`.
**adbs** simulated beta bursts; continuous / adaptive / random stimulation; threshold slider; readouts: time stimulating, average beta, energy. Tasks: `half` (same beta suppression with half the stimulation), `twitchy` (threshold too low), `late` (slow detector misses bursts).
**vocoder** hear speech through 1–22 channels. Audio must be openly licensed and stored in `assets/audio/` with its license noted, or recorded live from the reader's microphone (never uploaded; say so). **No system text-to-speech voices.** Noise vocoder: band-pass → envelope → modulate band noise. Tasks: `few`
(fewest channels you still understand), `music` (melody needs far more), `shift`. Volume starts low; a Play button, never autoplay.
## Glossary to add
rheobase, chronaxie, charge-density, charge-balance, cochlear-implant, tms, tdcs, focused-ultrasound, optogenetics, epidural-stimulation, adaptive-stimulation, responsive-neurostimulation, sham.
