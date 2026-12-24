# Chapter 10 · People · "Studies, safety, ethics."   (id `people`, part ground, pale aqua)
The law and FDA facts need a second careful pass. Everything legal must be opened and dated.

**Purpose.** Run a fair, useful, permitted study, and think clearly about what neurotech does to people.

## Outline
1. *A person on the other end.* Consent, risk, stopping rules. Belmont Report: respect for persons, beneficence, justice (☐ hhs.gov). Penn's IRB: when a student project counts as human-subjects research (☐ irb.upenn.edu). Rule for the club: ask before recording anyone.
2. *Designing a study you can believe.* Hypothesis first, controls, order effects, blinding, preregistration.
3. *Why so many findings vanish* → **studies**. ✔ Low power also makes "significant" results less likely to be true (button2013, ☐ median power 21%). ✔ Flexibility in analysis dramatically raises false positives (simmons2011, ☐ 60.7%). ✔ Cluster statistics in fMRI software were invalid (eklund2016, ☐ up to 70%).
4. *Whose problem is it?* Co-design. ✔ huggins2011 and anderson2004 asked users; hair and EEG (Ch 3). ☐ a source on co-design in neurotech.
5. *Getting to market* → **fda**. Class I/II/III, 510(k), De Novo, PMA, IDE, general wellness (☐ all from fda.gov). ✔ Utah and ECoG arrays are cleared for up to 30 days; no implanted BCI was approved by the end of 2023 (patrick2024).
6. *Neuroethics* → **ethics**. Four priorities: privacy and consent, agency and identity, augmentation, bias (yuste2017, ☐ exact names). Four rights: cognitive liberty, mental privacy, mental integrity, psychological continuity (ienca2017, ☐). ✔ Recommendations (goering2021). ✔ UNESCO, 194 states, 11 Nov 2025 (unescobrochure).
7. *Neural data and the law* (☐ everything; list in HANDOFF "time-sensitive"). Keep it short, dated, and general.
8. *What happens when a company folds?* Abandoned implants (☐ find a peer-reviewed or news-of-record source, e.g. Nature 2022 on Second Sight).
## Simulations
**studies** "Run a thousand studies". Real effect size d (0–1), people per study, and tempting habits: peek and stop when p < .05, try three outcomes, drop outliers. Histogram of p-values and of the effects that got "published". Tasks: `null` (true effect zero: how many hits?), `peek`, `curse` (small studies exaggerate), `power` (n for
80%). Acceptance: false-positive rate and power equal SciPy (`ttest_ind`, non-central t) within 1.5 points.
**ethics** five real-ish scenarios (employer headbands, a shut-down implant company, brain data as evidence, a decoder trained only on straight hair, a teenager's focus app). Choose, then see what the frameworks would ask. **No score and no right answer**; reflective, short, cited.
**fda** a decision tree the reader clicks through: what does it claim, how risky, does something similar exist? Ends at a likely pathway plus "this is a teaching simplification".
## Glossary to add
irb, informed-consent, statistical-power, p-value, effect-size, preregistration, blinding, fda-pma, de-novo, 510k, ide, neurorights, neural-data, co-design.
