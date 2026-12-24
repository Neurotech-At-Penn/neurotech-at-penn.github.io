# Chapter 8 · Mechatronics · "Making something move."   (id `mechatronics`, part action, coral)
Textbook engineering, easy to validate. Mechatronics is a main topic of the course, so don't skimp.

**Purpose.** Take a decoded command to a safe, useful movement: muscle signal → controller → motor → hand → feedback.

## Outline
1. *Muscles are free amplifiers.* One motor neuron, many muscle fibers. Small units are recruited first (henneman1965). Surface EMG and its uses (deluca1997). ✔ SENIAM reviewed 144 papers and covers 27 muscles (hermens2000, ☐ 20 mm electrode spacing).
2. *From EMG to a command.* Rectify → smooth → threshold with hysteresis, or proportional. ✔ Best controller delay about 100 ms for fast hands, 125 ms for slow ones (farrell2007). ✔ Wristband decoding across people (ctrllabs2025, ☐ headline numbers).
3. *Motors and gears* → **gears**. `V = IR + k_e ω`, `τ = k_t I`, after a gear: `τ_out = Nητ`, `ω_out = ω/N`. Stall current, back-drivability.
4. *Feedback control* → **pid**. `u = K_p e + K_i ∫e dt + K_d de/dt`. Gravity, delay, windup.
5. *Holding an egg* → **grip**. Friction: `F ≥ m(g+a)/2μ`. ✔ The brain uses touch to tailor grip to the object (johansson2009). ✔ Sensory feedback through implants (raspopovic2014, flesher2021: 20.9 → 10.2 s).
6. *Where is my hand?* → **arm**. Two-link kinematics `x = l₁cosθ₁ + l₂cos(θ₁+θ₂)`, elbow-up and elbow-down, workspace.
7. *Prostheses today.* Six commercial hands measured (belter2013). Abandonment over 25 years of studies (biddiss2007, ☐ rates). Targeted reinnervation (kuiken2009). ✔ Bone-anchored arm with sensation used 3–7 years by four people (ortizcatalan2020). ✔ Restored muscle feedback: 7 leg amputees, max walking speed +41%
   (song2024).
8. **Deep end**: the Jacobian, `ẋ = J(θ)θ̇`, and singularities.
- On the bench: emergency stop you can reach, current limit, software limits, soft start, test on a bottle before a person. Trap: "it works when I plug it in" (USB noise and grounding).
## Simulations
**gears** choose a small DC motor and gear ratio 1–300, load on a lever; torque–speed line, operating point, current, heat. Tasks: `lift`, `stall` (find the current when stuck), `fast` (fastest ratio that still lifts). Acceptance: operating point solves the two equations exactly.
**pid** one joint with gravity and inertia; drag the target; gains; delay slider; disturbance button; plot of angle, target, effort. Tasks: `sag` (P only never arrives), `fix` (add I), `calm` (add D), `delay` (40–80 ms of delay breaks your nice tuning). Acceptance: step response equals `scipy.integrate.solve_ivp`.
**grip** squeeze an egg or bottle: EMG-like effort (drag or hold a key) → hand with lag; slip and crush limits; toggle "feel" (a feedback bar or slip reflex). Tasks: `lift` without breaking, `blind`, `reflex` (automatic slip response). Show safe band between slip and crush.
**arm** drag the hand; two-link arm solves inverse kinematics; show reachable ring, both elbow solutions, joint limits; draw-a-shape mode. Tasks: `reach`, `flip`, `edge` (near full stretch joints must race). Acceptance: forward(inverse(p)) = p to 1e-9.
**emg** (optional fifth) raw burst → rectify → envelope → on/off with hysteresis; window length vs delay.
## Glossary to add
emg, motor-unit, envelope, hysteresis, servo, torque, gear-ratio, pid, actuator, degrees-of-freedom, kinematics, prosthesis, proprioception, osseointegration.
