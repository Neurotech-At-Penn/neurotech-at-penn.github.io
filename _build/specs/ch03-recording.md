# Chapter 3 · Recording · "Ways to listen in."   (id `recording`, part pickup, butter)
The head model (`dipole`) needs the most care: a wrong sphere formula still draws a pretty map.

**Purpose.** Pick a recording method for a project, know what physical thing it measures, and recognise junk.
**Legend:** ✔ read in the source · ☐ from memory, check before writing.

## Outline
1. *What the electrode hears.* ✔ Synaptic currents dominate the extracellular signal, not spikes (buzsaki2012). Aligned
   pyramidal cells make dipoles that add up. Equation: potential of a dipole falls as 1/r², `V = p·r̂ / (4πσ r²)`.
2. *Through the skull* → sim **dipole**. ✔ Brain : skull : scalp conductivity about 1 : 1/15 : 1, skull ≈ 0.015 S/m,
   far less extreme than the older 1/80 (oostendorp2000). ✔ 90% of cortical spikes with sources over 10 cm² reached the
   scalp; 10–20 cm² was common (tao2005).
3. *Where electrodes go.* 10–20 system: letters are lobes, odd left, even right, z midline (☐ openstax or oostenveld2001
   full text). ✔ Extended to 345 positions (oostenveld2001). Voltage is always a difference: the reference is half of
   your measurement. Changing it reshapes the map (toggle it in the sim).
4. *Averaging* → sim **erp**. ✔ P300 review (polich2007). ✔ How many trials you need depends on effect size and number of
   participants (boudewyn2018). Noise falls as 1/√N.
5. *Everything that isn't brain* → sim **artifacts**. ✔ Scalp activity above ~20 Hz is mostly muscle, shown by paralysing two
   volunteers (whitham2007). ✔ Artifact-removal review (uriguen2015). ☐ blink size ~100+ µV (find in uriguen2015 full text).
6. *Blood, light and magnets.* ✔ LFP predicts BOLD better than spikes do (logothetis2001); ✔ limits (logothetis2008);
   fNIRS (ferrari2012); wearable MEG with optically pumped sensors (boto2018). ☐ BOLD peaks ~5 s after the event.
7. *Going inside* → table. ✔ Utah array average SNR 6:1 (maynard1997). ✔ Neuropixels: 960 sites, 384 channels, 10 mm shank,
   70×20 µm (jun2017). ✔ 2.0: more than 5,000 sites (steinmetz2021). ✔ In people in surgery: over 200 units at once
   (paulk2022). ✔ Stentrode: up to 190 days in sheep (oxley2016), first human safety study (mitchell2023, ☐ get "4
   people, 12 months, no serious device-related events" from the abstract).
8. *Compare them* → sim **modalities** (or put it first as the overview).
9. **Deep end**: the inverse problem. `v = L j + n`, more sources than sensors, so infinitely many answers; minimum norm
   `ĵ = Lᵀ(LLᵀ + λI)⁻¹ v`. Say plainly why two methods can show different blobs from the same data.
- **Call-out, required:** hair. ✔ EEG hardware and practice exclude people with coarse, curly hair (choy2022); ✔ braiding with
  matched electrodes gave 10× lower impedance than existing systems (etienne2020). Treat as an engineering failure
  with an engineering fix.
- On the bench: a pre-recording checklist (skin prep, impedance, reference, note everything, look at raw data, alpha test).

## Simulations
**dipole** "A dipole in your head". Side slice of a head plus a top-down scalp map (`P.heat`, `P.contour`).
- Model: 4-shell sphere (☐ radii 80, 81, 85, 92 mm: brain, CSF, skull, scalp; conductivities 0.33, 1.0–1.79, 0.0042–0.022,
  0.33 S/m). For a dipole at radius b with radial/tangential moments q_r, q_t:
  `V(θ,φ) = 1/(4πσ_N R²) Σ_n (2n+1)/n · (b/R)^(n−1) · f_n · [n q_r P_n(cosθ) + q_t cosφ P_n¹(cosθ)]`,
  `f_n = n / (n·m22 + (n+1)·m21)`, with `M = 1/(2n+1)^(N−1) · Π_k [[n + (n+1)s_k, (n+1)(s_k−1) r_k^−(2n+1)], [n(s_k−1) r_k^(2n+1), (n+1) + n s_k]]`,
  `s_k = σ_k/σ_(k+1)`, `r_k` = boundary radius / R (zhang1995). 60 terms is plenty for depth ≥ 10 mm.
- **Acceptance:** with equal conductivities it must match the closed-form homogeneous sphere; with 4 shells match
  `mne.make_sphere_model` + `make_forward_solution` within 1% (see `tools/validate_ch3.py` if present).
- Controls: drag the dipole (depth), rotate, patch size in cm² (moment ∝ area), skull conductivity ratio, reference (average, Cz, ear).
- Tasks: `deep` (move a source from 15 to 45 mm deep and see how much is left), `turn` (make a source under one electrode
  that this electrode can't see, by turning it sideways), `skull` (1/80 vs 1/15), `ref` (same source, different reference).

**erp** "Average out the noise". One hidden 5 µV P300 in pink noise of adjustable size; add trials one at a time or fast.
- Show single trials faintly, the running average with a ±SE band, and noise vs N on a small log plot with the 1/√N line.
- Tasks: `see` (first N where the peak clears 3 SE), `half` (how many more trials halve the noise), `jitter` (100 ms latency jitter
  flattens the average though every trial is normal), `blink` (one bad trial ruins the mean; try the median).
- Acceptance: residual noise SD within 10% of σ/√N over 200 seeds.

**artifacts** "Name that artifact". Four channels (Fp1, C3, O1, T7) scroll; a clip contains one of: blink, jaw clench, loose
electrode pop, 60 Hz hum, heartbeat, sweat drift, eyes-closed alpha (real brain!). Pick the answer; explanation follows.
- Tasks: `six` right, `alpha` identified as brain. Topography is the clue (blinks big at Fp1, alpha at O1, muscle at T7).

**modalities** "Pick your instrument". Log–log map of space (µm–cm) against time (ms–min), one bubble per method, filters: outside the
head / portable / single cells. Card per method in `<ul class="cards">` with citations (sejnowski2014 has the classic version).
- Tasks: `wear` (which methods can someone wear on a walk?), `cell` (which see single cells?), `trade`.

## Quiz ideas
Reference electrode placement; why a radial source under an electrode beats a deep one; why averaging can't remove something
time-locked to the stimulus; fMRI speed limit is blood, not the scanner.
## Glossary to add
eeg, ecog, lfp, meg, fmri, fnirs, erp, p300, artifact, reference-electrode, ten-twenty, dipole, montage, epoch, inverse-problem, utah-array.
