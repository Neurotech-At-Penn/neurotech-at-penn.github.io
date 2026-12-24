# Hub, glossary page and finishing work

## Hub page `_build/pages/primer/index.html`, the front door
Status and details in HANDOFF. Idea: the club logo is a head seen from above, so the course map is an EEG cap. Chapter 0 sits at the center (Cz), 1–9 form a ring in signal order (the loop), the ears are 10 People (the reference) and 11 Toolkit (the ground). Finished chapters make the scalp map glow.
Must have: what this is in one sentence; "Start here" button that becomes "Continue with chapter N"; map with hover/focus card (title, blurb, minutes, builds on); routes by role; full chapter list with progress; every simulation as a playable index; how we checked it (method, tools, how to report a mistake); link to glossary.
Unwritten chapters appear as "Being written" and aren't links. Works without JavaScript as a plain list. Shortcuts: `[[hub:nch]] nsims nrefs ntasks nterms hours data chapters sims routes`.

## Glossary page `_build/pages/primer/glossary.html`
`[[glossary:items]] [[glossary:n]] [[glossary:letters]]`; search box that filters as you type; letter jumps; each term links to its chapter; shareable `#id` anchors that highlight. Target ~100–130 terms.

## Finishing tasks (in order)
**All done, 2026-12-23.** Results are in HANDOFF, sections 6 and 8.

| Task | Done when |
|---|---|
| Second fact-check: every sentence with a number, name or date against its source, chapters 0–11 | A line per chapter in HANDOFF with what changed |
| Safety read of Ch 9 and Ch 10 as a skeptical clinician | Same |
| Numeric validation scripts for each chapter (`_build/tools/validate_chN.py`) | All pass, results in HANDOFF |
| QA sweep: 1440, 1024, 820, 390 px; keyboard only; reduced motion; no JavaScript; console clean | Checklist ticked per page |
| Header navigation between 920 and 1,100 px (7 links + button may wrap; breakpoint in `style.css`) | Nothing wraps or overlaps at any width |
| Popovers, quiz clicks, progress saving, "mark complete", reset | Tested by script |
| All links: internal files, anchors, `#ref-n`, external DOIs (a sample) | Script reports zero broken |
| Primer links on Home (a proper section, not a line) and Learn (top of page) | Looks native to those pages |
| `assets/img/og-primer.png` 1200×630 (screenshot of a purpose-made HTML card) | Used by all primer pages |
| README section: how the Primer is built and edited | A student could change a chapter |
| Prune `refs.json` (`cite.py unused`), sitemap, page weight check | No unused refs; each page under ~400 KB without fonts |
| Read all 12 chapters in order as a first-year student | Repetition cut, cross-links right, tone even |
