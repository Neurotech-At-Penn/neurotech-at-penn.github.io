# Chapter 4 · Electronics · "Catching a microvolt."   (id `electronics`, part pickup, butter)
Circuit math is standard and easy to check. Take care with the safety section.

**Purpose.** Read a front-end schematic, know why each part is there, and find hum.

## Outline
1. *How small is small.* A table of signals: size and bandwidth for spikes, LFP, ECoG, EEG, EMG, ECG (☐ from one source, e.g. the
   ADS1299 data sheet or an open-access review). Decibels: `dB = 20 log₁₀(V/V₀)`. 120 V mains vs 10 µV EEG is 141 dB (arithmetic).
2. *The electrode is a chemical device.* Electrons in the wire, ions in the body. ✔ Models of the interface: platinum, platinum
   black, titanium nitride at 1 cm² and 900 µm² (franks2005). ✔ TiN, Pt and iridium oxide compared (cogan2008). ✔ Dry and non-contact
   electrodes: models and limits (chi2010). `Z(f) = R_s + R_ct / (1 + j2πf R_ct C_dl)` → sim **bode**.
3. *The divider nobody drew.* `V_in = V_s · Z_in / (Z_in + Z_e)`. ✔ With modern amplifiers good EEG is possible at ~40 kΩ without abrading
   the skin (ferree2001). ✔ But high impedance adds low-frequency noise, needing more trials, worse when warm and humid (kappenman2010).
4. *Subtracting the room* → sim **hum**. Differential amps, common mode, CMRR. `V_cm = i_d · Z_gnd`,
   `V_hum ≈ V_cm (1/CMRR + ΔZ_e / Z_in)`. Driven right leg divides the effective ground impedance by `1 + 2R_f/R_a` (winterwebster1983);
   ✔ practical low-cost amplifier design (vanrijn1990). ☐ typical displacement current 0.2–0.5 µA.
5. *Volts to numbers* → sim **adc**. `LSB = 2·V_ref / (gain·2^bits)`, quantization noise `LSB/√12`. Worked example: TI ADS1299
   (☐ open the data sheet: 24 bits, gains 1–24, V_ref 4.5 V, ~1 µVpp noise, CMRR −110 dB, 250 SPS–16 kSPS).
6. *Staying safe.* Batteries, isolation, Bluetooth. ☐ IEC 60601-1 leakage limits, only if an authoritative page is found. Trap call-out:
   a laptop on its charger connects your participant to the wall.
7. *Hardware that lives in the brain.* ✔ Tissue response to electrodes (polikov2005). ✔ 55 Utah arrays, 17 macaques, 2 people, almost
   nine years, over 6,000 recordings (sponheim2021, ☐ get the headline finding). ✔ Stimulation-grade electrodes tracked over 1,500 days
   (hughes2021). Stiffness, scar tissue, connectors.
8. **Deep end**: thermal noise `v_n = √(4kTRΔf)`; 10 kΩ, 310 K, 100 Hz → 0.13 µV rms (arithmetic). Why a lower impedance also means a quieter floor.
## Simulations
**bode** choose electrode (gelled Ag/AgCl disc, dry metal comb, 30 µm platinum tip, same tip with PEDOT-like coating) and area; log–log |Z| and phase;
marker at 10 Hz and 1 kHz; shows signal lost for a chosen amplifier input impedance. Tasks: `coat` (coating raises C, watch 1 kHz), `lost` (find a
combination that loses half the signal), `dry`. Acceptance: matches the formula at 3 frequencies to 0.1%.
**hum** a person, two electrodes and a ground near a wall socket; sliders: impedance of each electrode, amplifier CMRR (60–120 dB), input impedance, driven right leg
on/off, distance to the cable, notch on/off. Trace + spectrum. Tasks: `mismatch` (equal bad electrodes beat one good and one bad), `drl`, `notch`
(a notch hides hum but not saturation: raise the hum until the amplifier clips), `clean` (under 1 µV without the notch). Acceptance: hum amplitude equals the formula.
**adc** a 20 µV rhythm on top of ±200 mV electrode offset; sliders bits (8–24), gain, input range. Tasks: `steps` (make the staircase visible), `clip`
(too much gain clips on the offset), `why24` (enough bits to keep the offset and still resolve 0.1 µV). Acceptance: noise = LSB/√12 ± 5%.
## Glossary to add
impedance, amplifier, cmrr, common-mode, driven-right-leg, adc, lsb, input-impedance, half-cell-potential, ag-agcl, noise-floor, gain, isolation.
