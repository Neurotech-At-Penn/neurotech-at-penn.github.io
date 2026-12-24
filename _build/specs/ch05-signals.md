# Chapter 5 · Signals · "Squiggles into numbers."   (id `signals`, part decode, lavender)
Six simulations with real DSP, used by every project team. Errors here spread.

**Purpose.** Load a recording and choose sampling rate, filters, windows and spatial filters on purpose, not by copy-paste.

## Outline
1. *Sampling* → **alias**. `f_alias = |f − f_s·round(f/f_s)|`. Star example: 60 Hz mains sampled at 50 Hz lands exactly on 10 Hz and looks like alpha.
   The anti-alias filter must be analog, before the converter (shannon1949).
2. *Fourier* → **fourier**. Any signal is a sum of sines; the FFT made it cheap (cooleytukey1965). `Δf = 1/T`. Leakage and windows (harris1978).
3. *Power spectra.* Welch: average many short windows, trade frequency resolution for a steadier estimate (welch1967). Read dB and log axes. Remember the 1/f slope (Ch 2).
4. *Filters* → **filter**. ✔ High-pass at 0.3 Hz and above created fake ERP effects of opposite polarity before the true one (tanner2015). ✔ How to choose and report (widmann2015).
   ✔ Consequences are under-appreciated (decheveigne2019). Causal filters delay; zero-phase filters look into the future, so real-time systems can't use them.
5. *Time and frequency together* → **spectro**. Window length buys frequency and pays in time, `Δt·Δf ≥ 1/4π`.
6. *Many channels* → **ica**. Every electrode hears a mix: `x = A s`. Average reference and Laplacian beat ear reference for mu-rhythm control
   (✔ mcfarland1997 compared ear, CAR, 3 cm and 6 cm Laplacian; ☐ get the ranking: CAR and large Laplacian best). CSP (blankertz2008). ICA (hyvarinen2000), used to remove blinks (jung2000).
7. *Spikes* → **spikes**. Threshold from the median, `σ = median(|x|)/0.6745`, because spikes inflate the SD (quiroga2004, ☐ confirm in full text). Sorting is a clustering
   problem (rey2015). ✔ SpikeInterface runs many sorters side by side (buccino2020).
8. *A pipeline and its order.* ✔ PREP was tested on more than 600 datasets (bigdely2015). Order matters: filter → bad channels → reference → ICA → epochs → reject. Keep the raw data.
9. **Deep end**: convolution as the one idea behind filters, wavelets and convolutional networks.
## Simulations
**alias** a sine (0–130 Hz) and a sampling rate (20–250 Hz); true wave, samples, and the wave the samples imply; folding diagram. Tasks: `fake` (make 60 Hz mains pass for 10 Hz alpha),
`two` (find the lowest rate that gets a 40 Hz tone right), `filter` (switch on the analog low-pass and watch the ghost vanish). Acceptance: matches the formula for 1,000 random pairs.
**fourier** build a signal from three sliders (frequency, size) + noise + drift; its spectrum updates; window: none/Hann; length 0.5–8 s. Tasks: `split` (separate 10 and 11 Hz: needs ≥1 s, ~2 s with Hann),
`leak`, `square` (stack odd harmonics into a square wave). Acceptance: spectrum equals `scipy.signal.periodogram`.
**filter** 10 s of synthetic EEG + drift + hum + blink; choose type, cut-offs, order, causal/zero-phase, notch; shows time trace, magnitude response, impulse response, delay in ms.
Tasks: `clean`, `delay` (causal order 8 costs you how many ms?), `ghost` (high-pass an ERP at 1 Hz and grow a fake early dip), `ring`. Acceptance: response equals `scipy.signal.sosfreqz`.
**spectro** a 20 s recording hiding an alpha burst, a chirp and a brief beta event; window 0.1–2 s; overlap; dB scale. Tasks: `when`, `which`, `both`. Acceptance: equals `scipy.signal.spectrogram`.
**ica** three hidden sources (alpha, blink, muscle or heartbeat) mixed into three channels; show mixtures → FastICA → sources; drag to rotate one 2-D unmixing by hand first, watching kurtosis. Then "remove the blink" and
back-project. Tasks: `turn` (find the independent direction by hand), `blink`, `gauss` (two Gaussian sources can't be separated: the reason ICA needs non-Gaussian signals).
Acceptance: |corr| with the true sources > 0.95; agrees with `sklearn.decomposition.FastICA`.
**spikes** an extracellular trace with 2–3 units; threshold slider; hits, misses, false alarms; then PCA scatter with k-means coloring. Tasks: `sweet` (over 90% found with under 5% false), `sd` (robust vs plain SD when firing is high),
`merge` (two similar units become one). Acceptance: detection counts equal a NumPy copy.
## Glossary to add
sampling-rate, nyquist, aliasing, fourier-transform, spectrum, psd, filter, notch-filter, zero-phase, spectrogram, spatial-filter, car, csp, ica, spike-sorting, epoch (if not in ch 3), convolution, window.
