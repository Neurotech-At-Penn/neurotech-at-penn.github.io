#!/usr/bin/env python3
"""Second look at the numbers: lists every sentence whose numbers don't appear in the abstracts of the sources cited for it.

A listed sentence isn't wrong. The number may come from the full text, a web page or a calculation. It means: check it by hand.
Usage (from _build/):  python3 tools/factcheck.py [chapter …] [-all]      Abstracts are kept in the system's temp folder.
"""
import html, json, pathlib, re, sys, tempfile, urllib.parse, urllib.request

REFS = json.load(open("course/refs.json"))
CACHE = pathlib.Path(tempfile.gettempdir()) / "ntp-abstracts.json"
WORDS = dict(zip("two three four five six seven eight nine ten eleven twelve thirteen fourteen fifteen sixteen seventeen eighteen nineteen twenty thirty forty fifty sixty seventy eighty ninety".split(), [2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16, 17, 18, 19, 20, 30, 40, 50, 60, 70, 80, 90]))


def abstracts():
    have = json.loads(CACHE.read_text()) if CACHE.exists() else {}
    todo = [(k, v["doi"].lower()) for k, v in REFS.items() if v.get("doi") and k not in have]
    for i in range(0, len(todo), 20):
        part = todo[i:i + 20]
        q = " OR ".join(f'DOI:"{d}"' for _, d in part)
        u = "https://www.ebi.ac.uk/europepmc/webservices/rest/search?resultType=core&format=json&pageSize=100&query=" + urllib.parse.quote(q)
        try:
            res = json.load(urllib.request.urlopen(u, timeout=40))["resultList"]["result"]
        except Exception as e:
            print("could not load", [k for k, _ in part], type(e).__name__); continue
        by = {}
        for r in res:
            if r.get("doi"):
                by[r["doi"].lower()] = max(by.get(r["doi"].lower(), ""), f"{r.get('title', '')} {r.get('abstractText', '')}", key=len)
        for k, d in part:
            have[k] = html.unescape(re.sub(r"</?[a-zA-Z][^>]*>", " ", by.get(d, "")))
    CACHE.write_text(json.dumps(have))
    return have


def numbers(t):
    t = re.sub(r"(?<=\d)[,\u202f\u2009 ](?=\d{3}\b)", "", t.replace("·", "."))
    out = {str(float(x)) for x in re.findall(r"\d+(?:\.\d+)?", t)}
    return out | {str(float(WORDS[w])) for w in re.findall(r"[a-z]+", t.lower()) if w in WORDS}


def sentences(page):
    src = pathlib.Path(f"pages/primer/{page}.html").read_text().split("=== refs ===")[0]
    src = re.sub(r"<(pre|figure|script)\b.*?</\1>", " ", src, flags=re.S)
    src = re.sub(r"\$\$.*?\$\$|\$[^$\n]+\$", " ", src, flags=re.S)
    src = re.sub(r"\[\[(?:t|ch|g):[^\]|]*\|([^\]]*)\]\]", r"\1", src)
    src = re.sub(r"\[\[c:([^\]]+)\]\]", r"⟦\1⟧", src)
    src = re.sub(r"\[\[[^\]]*\]\]", " ", src)
    for block in re.split(r"</(?:p|li|h2|h3|td|th|summary|figcaption)>|<br>", src):
        t = html.unescape(re.sub(r"<[^>]+>", "", block))
        t = re.sub(r"\s+", " ", t).strip()
        t = re.sub(r"([.,;:?!”)]+)((?:⟦[^⟧]*⟧)+)", r"\2\1", t)
        near = re.findall(r"⟦([^⟧]*)⟧", t)
        for s in re.split(r"(?<=[.?!”])\s+(?=[A-Z“\d⟦])", t):
            yield s, [k for c in re.findall(r"⟦([^⟧]*)⟧", s) for k in c.split(",")], [k for c in near for k in c.split(",")]


if __name__ == "__main__":
    every = "-all" in sys.argv
    pages = [a for a in sys.argv[1:] if a[0] != "-"] or [p.stem for p in sorted(pathlib.Path("pages/primer").glob("*.html")) if p.stem not in ("index", "glossary")]
    ab = abstracts()
    for page in pages:
        n = shown = 0
        for s, own, near in sentences(page):
            nums = numbers(re.sub(r"⟦[^⟧]*⟧", "", s))
            if not nums:
                continue
            n += 1
            keys = own or near
            text = " ".join(ab.get(k.strip(), "") + " " + str(REFS.get(k.strip(), {}).get("year", "")) for k in keys)
            miss = sorted(nums - numbers(text), key=float)
            if not keys and any(re.search(r"\d", w) for w in s.split()):
                shown += 1
                print(f"{page}: {s}\n    no source in this paragraph")
            if keys and (miss or every) and any(re.search(r"\d", w) for w in s.split()):
                shown += 1
                tag = "" if own else " (source from elsewhere in the paragraph)"
                print(f"{page}: {s}\n    not in abstract: {', '.join(m[:-2] if m.endswith('.0') else m for m in miss)}{tag}")
        print(f"== {page}: {n} sentences with numbers, {shown} to check\n")
