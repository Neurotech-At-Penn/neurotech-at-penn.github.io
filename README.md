# Neurotech@Penn — website

The website of **Neurotech@Penn**, the University of Pennsylvania's student community for brain–computer interfaces and neurotechnology.

It's a plain static site (HTML, CSS, vanilla JS) with **no dependencies**, so it runs on GitHub Pages as it is. People, projects, events and links can be changed without building anything.

```
index  about  projects  events  newsletter  penn  learn  join  404   (.html)
projects/            one page for each finished project
primer/              the Neurotech Primer, our course
assets/
  js/content.js      ← people, projects, ideas, events, links, numbers, labs: edit this one
  js/newsletters.js  ← every issue of the newsletter
  js/main.js         puts the content on the pages, and runs the hero, filters, modals, calendar export
  js/projects/       the demos and drawings on the project pages
  js/primer/         the Primer's simulations, one file per chapter
  css/style.css      design system: colors, type, components (css/projects.css for the project pages)
  labs/              Python scripts that readers of the deep chapters download
  img/               logo, tab icon, share images, posters, newsletter pictures
favicon.ico          the tab icon again, for browsers that can't read assets/img/favicon.svg
_build/              the text of the pages, and the script that puts them together (not part of the website)
.github/workflows/   the job that saves new newsletters twice a month
```

## Changing people, projects, events and links

Open **`assets/js/content.js`**, change it, save, commit, push. Every section starts with a comment that explains its fields.

Run `git pull` before you start, because the newsletter job commits here too. What you push to `main` is online a minute or two later. To push, you have to be a collaborator: the club's GitHub account adds people under *Settings → Collaborators*. For a small change, the pencil button on GitHub is enough.

| To change… | Edit |
|---|---|
| Board, leads, advisors, alumni | `people` |
| The three finished projects, their photos and videos | `finished` (their pages are in `_build/pages/projects/`) |
| Ideas that need a team | `ideas` (`status` is `open` or `planning`) |
| Events and talks | `events` (they move from upcoming to past by themselves) |
| Discord, Instagram, YouTube, Spotify, club email… | `links` (an empty `""` hides the link everywhere) |
| Numbers on the home page | `stats` |
| Words in the moving banner | `banner` |
| Labs at Penn | `labs` |
| Newsletter issues | `assets/js/newsletters.js`, see below |

The things that come up most:

**Somebody joins the board.** Copy a line in `people` and change it. Only `name`, `role` and `group` are required. Keep `about` between 175 and 200 characters, so that everybody gets the same amount of room.

**You have a photo of somebody.** Put it in `assets/img/team/` (upright, about 800 × 1000 pixels) and add `photo: "assets/img/team/name.jpg"` to their line. Until then the page draws them as a neuron, and `cell` picks which one. Once everybody has a photo, change the `intro` under `peopleGroups`, which still talks about neurons.

**Somebody graduates.** Change their `group` to `"alumni"`.

**You have photos or videos of a project.** Put the photos in `assets/img/projects/` and list them under `media` of that project. The section appears on its page by itself:

```js
media: [{ src: "assets/img/projects/rave-demo.jpg", alt: "Someone in an EEG cap at a laptop", caption: "Demo day" },
        { video: "https://www.youtube.com/watch?v=…", caption: "The whole demo" }]
```

Upload videos to YouTube and link them. GitHub refuses files over 100 MB, and big ones make the site slow.

**A talk is on YouTube.** Add `video: "https://youtu.be/…"` to that event, and it gets a "Watch it" link.

**The NeuroHack application opens.** Paste the form into `links.neurohackApply`. Every "stay tuned" on the site turns into an apply button. Empty it again when the deadline has passed. When the next year has dates, search `_build/pages/`, `_build/partials/` and `content.js` for the old year, change it, and run the build.

**A team finishes a project.** Move it from `ideas` to `finished`, and copy one of the pages in `_build/pages/projects/` for its own page. A photo as `image` is enough. The animated drawings (`poster`) are optional and live in `assets/js/projects/posters.js`.

**The Discord link stops working.** Make an invite that never expires and has no limit on uses, and paste it into `links.discord`. The pages use the new address right away. Run the build when you get to it, so that search engines see it too.

## The newsletter

Every issue is in **`assets/js/newsletters.js`**, newest first. New ones get onto the website by themselves:

1. **Within about half an hour of the email**, the newsletter page shows the issue. A small script in the club's Google account (`_build/newsletter-feed.gs`) hands it over. The script only passes on emails that one of the `SENDERS` sent to the Google Group, and it skips replies and anything with `[private]` in the subject.
2. **On the 1st and the 15th of every month**, GitHub saves new issues and their pictures in this repository, so they stay even when the email is gone. To save them right away, open the *Actions* tab, pick *Save newsletters*, and press *Run workflow*. If a run fails, GitHub emails the person who set the timer up or last switched it on.

Nobody looks an issue over before it goes online. If something in it shouldn't be public, save it with *Run workflow* and then change it in `newsletters.js`. The page always prefers the saved version, as long as you leave `id` and `date` alone. To take a whole issue down, delete the email in the club's mailbox and the block in `newsletters.js`.

To add an issue by hand, copy a block in `newsletters.js`, change it, save.

### Every September

- **The new board writes the newsletter.** Open the script on [script.google.com](https://script.google.com) with the club's account. Put the new writers into `SENDERS`, and the date of the newest saved issue into `AFTER`, which keeps the script fast. Then choose *Deploy → Manage deployments → Edit → New version*. That keeps the address. A *New deployment* gets a new one, and `links.newsletterFeed` in `content.js` has to change with it. The deployment that's running since December 2026 has the ID `AKfycbwVHUqKVgjcn41NYc3pK5vd3Oa8fXI5rQlUqpVZP8Szd6gVbeDiTTTP2c4KCkJL3gonFA`.
- **The timer may be off.** GitHub stops it when nothing has changed here for 60 days, which happens over the summer. Open *Actions → Save newsletters* and press *Enable workflow* if it's there.

### Setting the script up from scratch

Only needed for a different Google account:

1. Sign in to the Google account that sends or receives the newsletter. Use the club's account, not a personal one.
2. Open [script.google.com](https://script.google.com), start a new project, and paste `_build/newsletter-feed.gs` over the sample code.
3. In the project settings, tick *Show "appsscript.json"*, open that file, and paste the text from the very bottom of `newsletter-feed.gs`.
4. Fill in `SENDERS` (the addresses that write the newsletter), save, and run `test` once. It asks for read-only access to that mailbox and lists the issues it finds.
5. *Deploy → New deployment → Web app*, with access for *Anyone*. Paste the address into `links.newsletterFeed` in `content.js`.

## Changing the text of a page, the menu or the footer

The `.html` files are put together from parts, so edit the parts:

1. The text of a page is in `_build/pages/`, and the menu, footer and `<head>` are in `_build/partials/`.
2. Run `python3 _build/build.py` (plain Python 3, no packages needed).
3. Commit both the parts and the rebuilt `.html` files.

A change made directly in one of the `.html` files works too, until the next build overwrites it.

## The Neurotech Primer (`/primer/`)

Twelve chapters for newcomers, and seven for people who want more ("The deep end", D1 to D7), with interactive simulations. The pages are **generated**, so edit the sources and run the build:

| To change… | Edit |
|---|---|
| The text of a chapter | `_build/pages/primer/<chapter>.html` |
| A simulation | `assets/js/primer/<chapter>.js` (loaded as it is, no build needed) |
| A lab script | `assets/labs/<chapter>.py` (same: edit it and run it once on the real data) |
| Chapter titles, order, routes on the course page | `_build/course/course.json` (`chapters` are the twelve, `deep` the other seven) |
| Glossary | `_build/course/glossary.txt` |
| Sources | `_build/course/refs.json`, but add them with the tool below |

Then run `python3 _build/build.py` and commit both the sources and the regenerated pages.

**Writing.** Chapter files are plain HTML with a few shortcuts: `[[c:key]]` cites a source, `[[t:id|text]]` links a glossary term, `[[ch:id]]` links a chapter, `[[paper:key]]` shows the paper that a deep chapter reads closely, `$$…$$` is an equation, and `[[quiz]]` starts a quiz. The list of references at the end of a chapter builds itself. All shortcuts are explained at the top of `_build/primer.py`, and the build stops with a message if something doesn't match.

**Adding a source.** `cd _build && python3 tools/cite.py add smith2024=10.1000/xyz` fetches the details from the DOI. Only cite what you have read, and check that the number in your sentence is really in the paper. `python3 tools/factcheck.py <chapter>` lists the numbers that don't appear in the abstracts of the sources you cited.

**Before you publish a change.** The house rules are in `_build/specs/house-rules.md`, and how the simulations work is in `_build/specs/engine.md`. Every chapter has a script in `_build/tools/` (`validate_ch….py`, `validate_d….py`) that compares its models with separate implementations. `interact.py` clicks and types its way through every simulation, and `devices.py` tries fingers and Safari. The table at the end of `engine.md` lists them all. The FDA, privacy law and market facts in Chapters 0, 7, 9 and 10 go out of date. Check them once a year.

## Preview locally

```
python3 _build/serve.py
```

Then open <http://localhost:8000>. (`python3 -m http.server` works too, but it drops files when a page asks for many at once. If a drawing stays empty there, reload.)

## Design notes

- **Palette:** Penn Blue `#011F5B` (ink), Cloud Dancer `#F0EEE9` (paper, Pantone's 2026 Color of the Year), Aqua Splash `#85CED1` (accent, Pantone's 2027 Color of the Year), and Penn Red `#990000` used sparingly as a "recording" signal color. Use `#1D6B70` for aqua text on light backgrounds (it passes contrast).
- **Type:** Fraunces (display), IBM Plex Sans (text), IBM Plex Mono (labels and data), all from Google Fonts.
- **Motion** respects `prefers-reduced-motion`, and the animated canvases pause when off-screen.
- **Logo:** the club's crest, redrawn as a vector, so it stays sharp at any size. `assets/img/logo.svg` has the full colors (use it for posters and slides), and `assets/img/logo-on-dark.svg` is the see-through version in the footer. The one in the header is `_build/partials/logo-inline.svg`: its lines have the color of the text and the page shows through the shield, so it changes together with the header. It's drawn for exactly 64 × 60 pixels, with a wider ribbon and larger letters than the original, so that the motto can be read at that size.
- **Tab icon:** `assets/img/favicon.svg` and `favicon.ico`, and `assets/img/apple-touch-icon.png` for the home screen of a phone. Run the build after changing one of them. It gives the picture a new address, because browsers keep showing the old icon as long as the address stays the same.
