# Chapter 6 · Machine learning · "Teaching a decoder."   (id `machine-learning`, part decode, lavender)
**Finished 2026-12-21.** What follows is the plan it was built from.
Task keys in the code: classify `few overfit tune`; leak `magic honest small`; kalman `best turn drop`; manifold `flat noise find`.
Facts read and confirmed today: ConvNets 84.0% vs 82.1% for the classic filter-bank CSP (schirrmeister2017). MOABB: 12 datasets, over 250
people, many validated methods don't generalize to other datasets (jayaram2018). Block design: works in blocks, fails when pictures are
shuffled (li2021), a good opening story. Modern methods beat Wiener and Kalman filters on spiking data (glaser2020). Adaptive classifiers
beat static ones, and shrinkage LDA suits small training sets (lotte2018). Kalman decoding of hand motion was in monkeys, offline (wu2006).
For "decoders age", add and read: degenhart2020=10.1038/s41551-020-0542-9 and perge2013=10.1088/1741-2560/10/3/036004.
Chance: with 45 two-class trials, 29 right (64%) is needed for p < .05 (exact binomial). At Penn: Kording Lab (in content.js), authors of
glaser2020. Use the real EEG run (`_build/results/eegbci.txt`) as "the same mistake on real data".

The most mathematically dense chapter, and the one where readers can learn wrong habits.

**Purpose.** Train a decoder, test it honestly, and read a results table without being fooled.

## Outline
1. *Features and a line* → **classify**. Two features (mu power left and right). LDA `w = Σ⁻¹(μ₁ − μ₀)` (fisher1936); shrinkage when trials are few (blankertz2011); survey of 2007–2017 methods (lotte2018).
2. *Overfitting.* Same sim: training accuracy goes up, test accuracy goes down.
3. *How to fool yourself* → **leak**. ✔ Leakage found in 17 fields, affecting 294 papers; once fixed, complex models did no better than old ones (kapoor2023). ✔ Pure noise can "decode" at up to 70% or more in small samples (combrisson2015).
   ✔ Error bars about ±10% with 100 samples (varoquaux2018). Circular analysis (kriegeskorte2009). ✔ A famous EEG image-decoding result was undone by block design (li2021). Split by session, by person, by time.
4. *Tracking something that moves* → **kalman**. Predict `x̂ = A x`, update `x = x̂ + K(y − C x̂)`, `K = P Cᵀ(C P Cᵀ + Q)⁻¹` (kalman1960; motor cortex: wu2006; designed for closed loop, ✔ halved acquisition time: gilja2012).
5. *Deep networks, honestly.* EEGNet, tested on four paradigms (lawhern2018); ConvNets match, not crush, tuned classics (schirrmeister2017, ☐ exact comparison); pretraining across people (kostas2021); ✔ 175 volunteers, 3 s of MEG, up to 41% of the time the right segment out of
   more than 1,000 (defossez2023). ✔ MOABB compared methods over 12 datasets and 250+ people (jayaram2018). Tutorial for neural data: glaser2020.
6. *The geometry shortcut.* Covariance matrices live on a curved surface; ✔ classifying there raised mean accuracy from 65.1% to 70.2% (barachant2012).
7. *The shape of thought* → **manifold** (**Deep end**): PCA, latent trajectories (cunningham2014, gallego2017), LFADS (pandarinath2018), CEBRA (schneider2023).
8. *Decoders age.* Signals drift; recalibrate; and the user is learning too.
- Call-out "Six questions for any accuracy number": chance level? how many trials and people? split how? tuned on what? online or offline? compared with what simple method?
## Simulations
**classify** scatter of trials from two classes (drag the class centers), choose LDA / k-nearest neighbor / wiggly polynomial, number of training trials; boundary shown with `P.heat`; train vs test accuracy bars. Tasks: `few` (10 trials: see how much the line moves with new samples), `overfit`
(wiggly wins on training, loses on test), `more`. Acceptance: LDA boundary equals scikit-learn's.
**leak** pure noise: n trials × 2,000 features, random labels; pick the "best" 20 features, then cross-validate. Toggle: choose features before the split / inside each fold. Show accuracy distribution over 200 repeats. Tasks: `magic` (over 80% from nothing), `honest`
(back to 50%), `small` (even honest results swing wildly at n = 20). Acceptance: matches a scikit-learn pipeline (leaky ≈ 85–95% at n = 40, honest 50 ± 3%).
**kalman** a hand path and 5–60 noisy tuned neurons; compare raw least squares, smoothed, Kalman. Sliders: trust the model ↔ trust the neurons (Q/W ratio), number of neurons, dropout of a neuron. Show the uncertainty ellipse. Tasks: `best` (find the sweet spot), `drop` (lose a
third of neurons), `turn` (too much smoothness cuts corners). Acceptance: equals a NumPy Kalman filter to 1e-6.
**manifold** 60 simulated neurons whose rates follow a 3-D rotation; drag to orbit the point cloud; slider for dimensions kept; variance-explained bars; color by reach direction. Tasks: `flat` (how many dimensions hold 90%?), `noise`, `find` (rotate until the eight reaches separate). Acceptance: PCA variance equals scikit-learn's.
## Glossary to add
feature, classifier, lda, overfitting, cross-validation, leakage, chance-level, regularization, kalman-filter, pca, covariance, neural-network, transfer-learning, calibration, manifold (exists).
