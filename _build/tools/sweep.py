#!/usr/bin/env python3
"""Every simulation on every chapter page, at two widths, with and without reduced motion. One page at a time, and only when the
computer is quiet (or after waiting ten minutes). Needs the browser service. Writes results/sweep.txt as it goes.
  python _build/tools/sweep.py [max load, default 40] [chapter …] [-quick: only 1440 px] [-add: keep the old results]"""
import os, pathlib, subprocess, sys, time
HERE = pathlib.Path(__file__).resolve().parent; ROOT = HERE.parent; ARGS = [a for a in sys.argv[1:] if a[0] != "-"]; LIMIT = float(ARGS.pop(0)) if ARGS and ARGS[0].replace(".", "").isdigit() else 40
out = ROOT / "results" / "sweep.txt"; out.open("a" if "-add" in sys.argv else "w").write(f"started {time.ctime()}\n")
say = lambda t: out.open("a").write(t + "\n")
pages = sorted(p.stem for p in (ROOT / "pages" / "primer").glob("*.html") if "data-sim=" in p.read_text() and (not ARGS or p.stem in ARGS))
for w, calm in ((1440, 0), (390, 0), (390, 1), (1440, 1))[:1 if "-quick" in sys.argv else 4]:
    for ch in pages:
        t = time.time()
        while os.getloadavg()[0] > LIMIT and time.time() - t < 600: time.sleep(20)
        a = [sys.executable, str(HERE / "b.py"), "sims", ch, "-w", str(w), "-wait", "900", "-noshot"] + (["-calm"] if calm else [])
        try: r = subprocess.run(a, capture_output=True, text=True, timeout=240, cwd=ROOT).stdout.strip()
        except subprocess.TimeoutExpired: r = "TIMED OUT"
        bad = "TIMED OUT" in r or "errors none" not in r or "overflow 0" not in r or '"over": 0' not in r or any('"done": []' not in l for l in r.splitlines() if l.startswith("{"))
        say(f"{'LOOK' if bad else 'ok  '} {ch} {w}px{' reduced motion' if calm else ''} load {os.getloadavg()[0]:.0f}" + ("\n" + r[:3000] if bad else "")); time.sleep(4)
say(f"finished {time.ctime()}")
