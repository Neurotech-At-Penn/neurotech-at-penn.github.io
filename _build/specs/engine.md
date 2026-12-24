# The simulation engine and the checking tools

## Files
| File | What it does |
|---|---|
| `_build/build.py` | Builds everything: `python3 _build/build.py` (no dependencies) |
| `_build/primer.py` | Chapter format, citations, quiz, glossary, hub shortcuts. Format is documented at the top |
| `_build/texmath.py` | TeX to MathML. Unsupported commands stop the build. `\class{na}{…}` coral-ish, `\class{k}{…}` aqua-ish terms |
| `_build/course/course.json` | Chapters, parts, routes |
| `_build/course/refs.json` | All sources. Add with `tools/cite.py add key=doi`, don't type them |
| `_build/course/glossary.txt` | `id \| Term \| chapter \| definition` |
| `assets/js/primer/core.js` | The engine. `plates.js` draws the chapter artwork |
| `assets/js/primer/<id>.js` | One chapter's simulations and models |
| `assets/css/primer.css` | Everything for the course. Never reuse a class name that `style.css` already has (`.tl` bit us) |

A chapter page loads `core.js`, `plates.js` and `<id>.js`. Unwritten chapters are simply skipped by the build.

## Skeleton of a simulation
```js
P.sim("name", (b) => {
  const s = b.canvas({ h: (w) => (w < 560 ? 520 : 400), label: "What a blind reader should know is on screen" });
  b.legend([[C.aqua, "Signal"]]);
  b.range("x", { label: "Plain words", min: 0, max: 10, step: 0.1, value: 3, unit: "Hz", color: C.aqua, hint: "optional" });
  const o = b.out("Readout");
  b.onchange((id) => { /* id is a control id, "preset" or "reset": recompute here */ });
  b.reset(() => { /* put back internal state */ });
  b.loop((dt, t) => { /* only for animation; adds Pause */ });
  b.draw(() => { const { g, W, H } = s; s.clear(); /* … */ o.set("3 Hz", "good"); if (cond) b.done("task"); });
});
```
Put the maths on `P.models` (`M`) so it can be tested without the page.

**Controls** `b.range(id,{min,max,step,value,unit,fmt,log,snap,hint,color})`, `b.toggle(id,{label,value,color})`,
`b.choice(id,{label,options:[[v,label]],value})`, `b.button(label,fn,"is-main")`, `b.row()…b.endRow()`,
`b.presets([{label,set:{},on}])`, `b.group("Title")`. Read values from `b.v.id`, set with `b.ctl.id.set(v, quiet)`.
**Output** `b.out(label,{wide}).set(html,"good|bad|warn")`, `b.say(html)` (a sentence under the stage), `b.legend`.
**Layout** controls sit on the right; `b.layout("stack")` puts them below a full-width stage.
**Canvas options** `drag(x,y,"down|move|up",e)` (return false to ignore), `hover`, `leave`, `keys(e)` (return false if
unused), `resize(stage)`. For fingers: `touch:"grab"` if there is a handle to drag in any direction (return false on "down" beside it, and
the page scrolls as usual), `touch:"none"` if the whole canvas is the handle. Without it, up and down always scrolls.
**Drawing** `P.axes(g,{box:[x,y,w,h],x,y,xt,yt,xl,yl,logx,logy,fx,fy})` returns `{X,Y,iX,iY,path(xs,ys,{c,w,a,dash,fill,base}),fn(f,{…})}`;
`P.text/dot/seg/arrow/rrect`, `P.heat(g,x,y,w,h,n,fn(u,v)→[r,g,b,a])`, `P.contour(...)`, colors in `P.C`.
**Maths** `P.rng(seed)` → `u,n,pois,shuffle`; `mat,eye,T,mul,add,inv,eigSym,cov,mean,sd,median,clamp,lerp,range,sum`.
**Signals** `fft, hann, psd (Welch, same scaling as SciPy), butter(type,order,fc,fs), notch, sosfilt, filtfilt, gain, pink`.
**Cards** a `<ul class="cards"><li data-r="id" data-name="…">` inside a figure keeps cited text in the HTML; see `atlas`.

## Gotchas already paid for
- `resize` runs before `const s` is assigned. Use the stage it hands you.
- The loop only runs while visible. `b.skip(seconds)` fast-forwards for tests.
- Text on a phone: use size 9.5–10.5 and check for collisions; give small screens a taller canvas. The stage is also narrow on a laptop
  (1180 to 1366 px wide pages), where eight benches had cut labels that nobody saw at 1440 and 390 px. `tools/labels.py` finds them.
- `isPointInPath` for hit tests: use a separate context without transforms (see `brain.js`).
- Things computed on every slider move must take under ~15 ms. Pre-compute, or lower the trial count.
- A log slider with `snap` needs nothing special: the arrow keys go on to the next value by themselves.
- An `id` on a page must not clash with one that `main.js` looks for (`eeg` did, in the glossary).
- Seeded randomness (`P.rng(7)`) for figures, so everybody sees the same picture. Try several seeds before trusting one.
- Names on `b` that are taken, so don't store your own things there: button canvas changed choice clearPreset count done doReset draw
  endRow get group kick layout legend loop onchange out presets range read redraw reset row say set skip taskKey tasksOpen toggle write,
  and ctl fig host id outs panel playing resetFn rig stages t v visible.
- Every canvas of a bench needs its own `clear()` in `draw`.
- A canvas that reacts to a press should react to a tap and let a swipe scroll: act on "up", and only if the finger hasn't moved.
- A plot whose last tick sits at the right edge cuts its label. Leave 24 px or leave the label out.
- `--lav` exists only inside benches. On the light pages use `#6a4fc4` or `#8f7be0`.
- The build ties numbers to their units (`tie` in `primer.py`), so "5 µV" never breaks across two lines.

## Testing a model without a browser
macOS has a JavaScript engine for the command line, which is much quicker than a page:
```
J=/System/Library/Frameworks/JavaScriptCore.framework/Versions/Current/Helpers/jsc
$J -e "try{new Function(readFile('assets/js/primer/chips.js'));print('syntax ok')}catch(e){print(e)}"     # always first
$J stub.js model_only.js test.js      # stub.js defines window.Primer with what the model needs: rng, range, mean, clamp, butter…
```
Tune a model there, freeze it, and only then draw.

## Checking tools
Set up once (outside the repo, about 2 minutes):
```
python3 -m venv ~/.ntp-qa && ~/.ntp-qa/bin/pip install playwright pillow numpy scipy scikit-learn mne pypdf
```
Uses the installed Google Chrome. Then keep **one** browser running in the background and send it jobs:
```
~/.ntp-qa/bin/python -u _build/tools/browserd.py &         # note the PID, stop only that PID
~/.ntp-qa/bin/python _build/tools/b.py sims brain           # screenshots + readouts + tasks + errors
~/.ntp-qa/bin/python _build/tools/b.py sims brain -w 390    # phone (files get an m- prefix)
~/.ntp-qa/bin/python _build/tools/b.py sims brain sync -js "sync=b.ctl.K.set(4);b.skip(6);"
~/.ntp-qa/bin/python _build/tools/b.py page primer/brain.html out.png -y 1200
~/.ntp-qa/bin/python _build/tools/b.py eval brain "const k=new M.Kura(160); … return k.R;"
~/.ntp-qa/bin/python _build/tools/states.py brain atlas out.png "b.ctl.view.set('deep')" "…"
```
Images land in `<system temp>/ntp-primer-shots`. Flags: `-calm` reduced motion, `-touch`, `-noshot`, `-scale 2`.
A Chrome screenshot repeats itself below 16,384 px: use `-y` or shoot elements.

### Whole-site checks, in the order that saves time
| Tool | What it checks | Browser service |
|---|---|---|
| `links.py` (`-external`) | internal links and anchors; with the option, every DOI and outside address | no |
| `validate_ch….py`, `validate_d….py` | the models of a chapter against SciPy, NumPy, scikit-learn or MNE | yes |
| `factcheck.py <chapter>` | numbers in the text against the abstracts of their sources; prints what to read by hand | no |
| `interact.py` (`widths 390 820`, `nojs`) | quiz, progress, pop-ups, contents and every simulation control, with real clicks and keys | yes |
| `tasks_deep.py [chapter …]` | D1 to D7: solves all 77 "Try this" tasks; none may tick too early. After any change to those simulations | yes |
| `sweep.py 40` | every simulation at two widths, with and without reduced motion | yes |
| `labels.py [chapter …]` | every label on a canvas, at eight widths, with every control at both ends: is it cut, does it touch another? Run it after any change to a drawing | yes |
| `devices.py touch`, `devices.py webkit` | finger gestures; every page in Safari's engine | no, starts its own |

Sources: `python3 _build/tools/cite.py` prints its own help (add, abs, full, page, find, unused).
