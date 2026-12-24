# House rules for the Primer

Read this once before writing anything. `neurons.html`, `loop.html`, `brain.html` and their `.js` files are finished
examples of everything below. When in doubt, copy them.

## Who it is for, and why it exists
New members of Neurotech@Penn: undergrads from any major. After the course they should be able to join a project team
and follow the conversation. So every chapter answers "what do I need to know to be useful on a team?", then goes a
bit further for people who want it (the "Deep end" sections).

## The design brief
Impress people: modeled on the websites of major neurotech clubs, with a bit more personality and nothing generic. Based on
current color trends, clearly part of Penn, consistent across the whole site.

## Look
- Penn Blue `#011f5b`, ink-deep `#000f30`, warm paper `#f0eee9`, aqua `#85ced1` (as text on light: `#1d6b70`), Penn Red
  `#990000`, signal red `#ff5a4e`, butter `#f3d36b`, coral `#ff8a6b`, lavender `#b9a6ff`.
- Fraunces for headings, IBM Plex Sans for text, IBM Plex Mono for data, STIX Two Math for equations.
- Every chapter belongs to a part with its own color (`--part`): start = paper, source = aqua, pickup = butter,
  decode = lavender, action = coral, ground = pale aqua. The name comes from `course.json`; CSS does the rest.
- Light page, dark simulation "benches". One idea per figure. Generous spacing. No card grids of icons, no gradients
  as decoration, no emoji, no stock illustration, no glassmorphism.
- In a bench, a color always means one thing. Use the legend. Label lines directly when there is room.

## Voice
- A sharp older student explaining it to a friend. Specific, short sentences, dry humor now and then.
- **American spelling** (fiber, meter, color, analyze, labeled, traveling).
- Few em dashes. No "delve", "unlock", "revolutionize", "in the realm of", "it's not X, it's Y" as a tic, no
  rhetorical-question headings in a row, no three-adjective lists, no exclamation marks.
- Define a term when it first appears, with `[[t:id|text]]` if it has a glossary entry.
- Say what is uncertain. Give the size of the study (one person, 12 people) whenever a result could be over-read.
- People first: "a person with paralysis", never "sufferers" or "the disabled". They/them unless the paper says.

## Facts
1. Nothing factual goes in from memory. Look it up with `_build/tools/cite.py`, read the sentence, then write.
2. Every number needs a citation, unless it is arithmetic shown on the page or a setting inside a simulation.
3. Write what the source says, not what you wish it said. Company claims are labelled as company claims.
4. Wikipedia, blogs and press coverage are fine for finding a source and never for being one.
5. If it can't be checked, leave it out or write it without the number.
6. Time-sensitive facts (approvals, laws, trials, counts) carry a date in the sentence.

## Safety and care
- Nothing flickers faster than 3 Hz, including in simulations of flicker-based BCIs. Loops can be paused.
- No instructions that would help someone stimulate themselves or another person. Say why not.
- Never tell a reader to connect a person to mains-powered equipment. Battery power and isolation, always.
- No claims that a headset can read thoughts, moods or diagnoses.
- Hair, skin tone, disability and consent are engineering requirements here, not footnotes.

## Anatomy of a chapter (aim for 2,000–2,800 words, 3–5 simulations)
1. `lede` (2 sentences) and `description` (for search engines).
2. `<p class="lead">`: a concrete scene or surprising fact, with a source. Then a short paragraph on what's coming.
3. 5–8 `<h2 id>` sections. Simulations sit right after the paragraph that makes you want them, and the paragraph
   after a simulation says what you should have noticed.
4. One or two `<aside class="side">` margin notes. **Put each one before the paragraph it should sit beside.**
5. Call-outs: `call--bench` ("On the bench", practical advice for the lab), `call--trap` ("Trap: …", a mistake smart
   people make), `call--penn` ("At Penn", labs; names must match `assets/js/content.js`).
6. One `data-deep` section with real math.
7. `<section class="keep">`: "Keep these five" (or four).
8. `[[quiz]]`: 4 questions. Test understanding, not recall. Every wrong option is a real misconception, and the
   explanation teaches something.
9. `=== refs ===`: a one-line human note per source saying what we used it for or its main limitation.

## Every simulation needs
- A real model, named in the drawer, with what it leaves out.
- Something interesting on screen before the reader touches anything.
- 3–4 "Try this" tasks that make the reader *find* the key idea. Each ticks itself off with `b.done("key")`. Check that
  each can be reached, and that it isn't already ticked when the page opens.
- Readouts in plain words with units. Defaults that match a real situation.
- To work at 390 px wide, with a keyboard (sliders and buttons do this for free; canvases need `keys`), with reduced
  motion (`P.calm` starts paused, so draw a useful still frame), and by touch.
- A numerical check against theory, SciPy, scikit-learn or MNE, written down in HANDOFF.md.

## Definition of done for a chapter
- [ ] `python3 _build/build.py` passes
- [ ] No console errors at 1440 and 390 px wide, no sideways scrolling (`b.py sims <chapter>` prints both)
- [ ] You looked at every simulation at both widths, in more than one state
- [ ] Every task was completed by script or by hand; none is pre-ticked
- [ ] Every number re-read against its source; reference list looks right (authors, year, journal)
- [ ] Quiz answers correct and explained; glossary terms added
- [ ] HANDOFF.md status board and log updated
