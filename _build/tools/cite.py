#!/usr/bin/env python3
"""Find, read and add sources, so nothing in the Primer is cited from memory. Needs only Python 3 (pypdf for PDFs).

  cite.py add key=10.1038/nature11076 key2=10.…   look up DOIs in Crossref + Europe PMC and add them to course/refs.json
  cite.py web key "Author or org" "Title" URL [year]   add a web page or book (only after reading it)
  cite.py abs key|DOI …  [-n 1500]                print abstracts, to check a claim against
  cite.py full PMC3640850 'regex' …  [-w 160] [-m 4]   search an open-access full text, with context
  cite.py text PMC3640850|URL [from] [to]         print the text itself, characters from … to (read a paper before recommending it)
  cite.py page URL 'regex' …  [-w 160] [-m 4]     search a web page or PDF, with context
  cite.py find "TITLE:\\"word\\" AND AUTH:\\"name\\""   search Europe PMC for papers
  cite.py unused                                  refs no page cites (candidates for pruning)
"""
import hashlib, html, json, pathlib, re, sys, tempfile, urllib.parse, urllib.request
HERE = pathlib.Path(__file__).resolve().parent.parent
REFS = HERE / "course" / "refs.json"
CACHE = pathlib.Path(tempfile.gettempdir()) / "ntp-primer-cache"; CACHE.mkdir(exist_ok=True)
UA = "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 Chrome/130 Safari/537.36"
EPMC = "https://www.ebi.ac.uk/europepmc/webservices/rest/"


def raw(url, t=15, ua="citation-check/1.0"):
    f = CACHE / hashlib.md5(url.encode()).hexdigest()
    if f.exists(): return f.read_bytes()
    with urllib.request.urlopen(urllib.request.Request(url, headers={"User-Agent": ua, "Accept": "*/*"}), timeout=t) as r: b = r.read()
    f.write_bytes(b); return b


def js(url): return json.loads(raw(url).decode("utf-8", "replace"))
def clean(s): return re.sub(r"\s+", " ", html.unescape(re.sub(r"<[^>]+>", "", s or ""))).strip()


def lookup(doi):
    m = js("https://api.crossref.org/works/" + urllib.parse.quote(doi, safe="/"))["message"]
    try: r = (js(EPMC + "search?format=json&resultType=core&query=" + urllib.parse.quote(f'DOI:"{doi}"'))["resultList"]["result"] or [{}])[0]
    except Exception: r = {}
    if r.get("doi", "").lower() != doi.lower(): r = {}
    initials = lambda g: "".join(p[0] for p in re.split(r"[ .-]+", g or "") if p)
    au = [f"{a.get('family', '')} {initials(a.get('given'))}".strip() or a.get("name", "") for a in m.get("author", [])]
    ea = [a.get("fullName") or a.get("collectiveName", "") for a in r.get("authorList", {}).get("author", [])]
    if len(ea) > len(au): au = ea
    au = [" ".join([p.title() if p.isupper() and len(p) > 3 else p for p in a.split(" ")[:-1]] + a.split(" ")[-1:]) if " " in a else a for a in au]
    year = next((m[k]["date-parts"][0][0] for k in ("published-print", "published", "issued", "published-online") if (m.get(k) or {}).get("date-parts", [[None]])[0][0]), None)
    t = clean((m.get("title") or [r.get("title", "")])[0])
    if sum(c.isupper() for c in t) > .6 * max(1, sum(c.isalpha() for c in t)): t = t.capitalize()
    j = r.get("journalInfo", {})
    o = dict(authors=au[:4], title=html.escape(t, quote=False), venue=html.escape(clean((m.get("container-title") or [""])[0]), quote=False), year=year,
             volume=m.get("volume") or j.get("volume"), pages=(m.get("page") or m.get("article-number") or r.get("pageInfo") or "").replace("-", "–") or None, doi=doi, pmcid=r.get("pmcid"))
    return {k: v for k, v in o.items() if v}, clean(r.get("abstractText") or m.get("abstract", ""))


def grep(text, rxs, w, m):
    for rx in rxs:
        hits = list(re.finditer(rx, text, re.I)); print(f"-- /{rx}/ {len(hits)} hits"); last = -1; k = 0
        for h in hits:
            if h.start() < last: continue
            print("   …" + text[max(0, h.start() - w):h.end() + w] + "…"); last = h.end() + w; k += 1
            if k >= m: break


def main(a):
    opt = {"-w": 160, "-m": 4, "-n": 1500}
    for k in list(opt):
        if k in a: i = a.index(k); opt[k] = int(a[i + 1]); del a[i:i + 2]
    cmd, a = a[0], a[1:]
    refs = json.loads(REFS.read_text())
    save = lambda: REFS.write_text(json.dumps(refs, ensure_ascii=False, indent=1, sort_keys=True) + "\n")
    if cmd == "add":
        for x in a:
            k, doi = x.split("=", 1)
            if k in refs: print(k, "already there:", refs[k]["title"][:80]); continue
            try: r, _ = lookup(doi)
            except Exception as e: print("NOT ADDED", k, type(e).__name__, e); continue
            refs[k] = r; print("added", k, "|", ", ".join(r.get("authors", [])[:2]), r.get("year"), "|", r.get("title", "")[:110], "|", r.get("venue", ""), r.get("volume", ""), r.get("pages", ""), r.get("pmcid", ""))
        save(); print("Read the line above: is it the paper you meant?")
    elif cmd == "web":
        refs[a[0]] = {k: v for k, v in dict(authors=[a[1]], title=a[2], url=a[3], year=int(a[4]) if len(a) > 4 else None).items() if v}; save(); print(refs[a[0]])
    elif cmd == "abs":
        for k in a:
            doi = refs.get(k, {}).get("doi", k)
            try: r, ab = lookup(doi); print(f"## {k} ({r.get('year')}) {r.get('title')} {r.get('pmcid', '')}\n{(ab or '-- no abstract available --')[:opt['-n']]}\n")
            except Exception as e: print(k, "failed:", e)
    elif cmd in ("full", "text") and a[0].startswith("PMC"):
        t = None
        for u, bio in ((f"https://www.ncbi.nlm.nih.gov/research/bionlp/RESTful/pmcoa.cgi/BioC_json/{a[0]}/unicode", 1), (f"{EPMC}{a[0]}/fullTextXML", 0)):
            try:
                if bio: b = js(u); t = " ".join(p.get("text", "") for d in (b if isinstance(b, list) else [b]) for x in d["documents"] for p in x["passages"] if p["infons"].get("section_type") != "REF")
                else: t = clean(re.sub(r"(?s)<ref-list.*?</ref-list>", " ", raw(u).decode("utf-8", "replace")))
                break
            except Exception as e: print("  ", u.split("/")[2], type(e).__name__)
        t = re.sub(r"\s+", " ", t or "")
        if not t: print("no full text available")
        elif cmd == "text": print(len(t), "characters\n" + t[int(a[1]) if len(a) > 1 else 0:int(a[2]) if len(a) > 2 else 12000])
        else: grep(t, a[1:], opt["-w"], opt["-m"])
    elif cmd in ("page", "text"):
        b = raw(a[0], ua=UA)
        if b[:4] == b"%PDF":
            import io, pypdf; t = " ".join((p.extract_text() or "") for p in pypdf.PdfReader(io.BytesIO(b)).pages)
        else: t = clean(re.sub(r"(?s)<(script|style|noscript)\b.*?</\1>", " ", b.decode("utf-8", "replace")).replace("<", " <"))
        t = re.sub(r"\s+", " ", t); print(len(t), "characters")
        if cmd == "text": print(t[int(a[1]) if len(a) > 1 else 0:int(a[2]) if len(a) > 2 else 12000])
        else: grep(t, a[1:], opt["-w"], opt["-m"]) if a[1:] else print(t[:2000])
    elif cmd == "find":
        d = js(EPMC + "search?format=json&pageSize=10&query=" + urllib.parse.quote(a[0])); print(d["hitCount"], "hits")
        for r in d["resultList"]["result"]: print("  ", r.get("doi"), r.get("pmcid"), r.get("pubYear"), (r.get("authorString") or "")[:40], "|", r.get("title", "")[:110], "|", r.get("journalTitle", ""))
    elif cmd == "unused":
        used = set()
        for f in (HERE / "pages" / "primer").glob("*.html"): used |= {k.strip() for m in re.findall(r"\[\[c:([^\]]+)\]\]", f.read_text()) for k in m.split(",")} | set(re.findall(r"^([a-z0-9]+): ", f.read_text().split("=== more ===")[-1], re.M))
        print(len(refs) - len(used & set(refs)), "unused:", ", ".join(sorted(set(refs) - used)))


if __name__ == "__main__":
    main(sys.argv[1:]) if len(sys.argv) > 1 else print(__doc__)
