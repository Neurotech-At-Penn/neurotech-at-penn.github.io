#!/usr/bin/env python3
"""Check every internal link and anchor on the built site. No network. Exit code 1 if anything is broken.
  links.py -external   ask the DOI registry about every source, and open every outside address once (a few minutes)"""
import html, json, pathlib, re, sys, time, urllib.error, urllib.parse, urllib.request
ROOT = pathlib.Path(__file__).resolve().parents[2]
pages = [p for p in ROOT.rglob("*.html") if not any(x.startswith(("_", ".")) for x in p.relative_to(ROOT).parts)]
ids = {p: set(re.findall(r'\bid="([^"]+)"', p.read_text())) for p in pages}
dyn = {"index.html", "projects.html", "events.html", "penn.html", "about.html"}      # these add anchors from content.js
bad, n = [], 0
for p in pages:
    for u in set(re.findall(r'(?:href|src)="([^"]+)"', p.read_text())):
        u = html.unescape(u)
        if re.match(r"(https?:|mailto:|data:|tel:|//)", u): continue
        n += 1; path, _, frag = u.partition("#"); path = urllib.parse.unquote(path.split("?")[0])
        t = p if not path else (ROOT / path.lstrip("/") if path.startswith("/") else p.parent / path).resolve()
        if t.is_dir(): t = t / "index.html"
        if not t.exists(): bad.append(f"{p.relative_to(ROOT)}: {u} (no such file)")
        elif frag and t in ids and frag not in ids[t] and t.name not in dyn: bad.append(f"{p.relative_to(ROOT)}: {u} (no such anchor)")
print(f"{len(pages)} pages, {n} internal links, {len(bad)} broken"); print("\n".join(sorted(bad)))
if "-external" in sys.argv:
    def get(u, t=20):
        r = urllib.request.Request(u, headers={"User-Agent": "Mozilla/5.0 (link check)"}); return urllib.request.urlopen(r, timeout=t)
    refs = json.loads((ROOT / "_build/course/refs.json").read_text()); dois = {k: v["doi"] for k, v in refs.items() if v.get("doi")}; miss = []
    for k, d in dois.items():
        try: ok = json.load(get("https://doi.org/api/handles/" + urllib.parse.quote(d)))["responseCode"] == 1
        except urllib.error.HTTPError as e: ok = e.code not in (400, 404)
        except Exception as e: ok = False; k += f" ({e})"
        if not ok: miss.append(f"  {k}: {d}")
        time.sleep(.1)
    print(f"{len(dois)} DOIs, {len(miss)} not in the registry", *miss, sep="\n")
    urls = {}
    for p in pages:
        for u in re.findall(r'href="(https?://[^"]+)"', p.read_text()):
            u = html.unescape(u).split("#")[0]
            if "doi.org/" not in u and "neurotech-at-penn.github.io" not in u: urls.setdefault(u, p.relative_to(ROOT))
    for u, p in sorted(urls.items()):
        try: code = get(u).status
        except urllib.error.HTTPError as e: code = e.code
        except Exception as e: code = str(e)[:80]
        if code != 200: print(f"  {code}  {u}  (on {p})" + ("  refuses automatic visits, open it by hand" if code in (401, 403, 405, 406, 429, 999) else ""))
        time.sleep(.2)
    print(f"{len(urls)} outside addresses opened")
sys.exit(bool(bad))
