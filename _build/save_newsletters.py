#!/usr/bin/env python3
"""
Saves new issues of the newsletter in the website, with their pictures. The
newsletter page shows new issues without this, straight from the club's mail.
This makes the copy that stays, even when the mail or a picture is gone.

GitHub runs it on the 1st and the 15th of every month and commits the result
(.github/workflows/save-newsletters.yml). To run it yourself:

    python3 _build/save_newsletters.py

It reads the address under "newsletterFeed" in assets/js/content.js, adds every
issue that isn't in assets/js/newsletters.js yet, and puts the pictures into
assets/img/newsletter/. Issues that are already in the file stay as they are.
If a picture can't be reached, its issue waits for the next run, and this run
counts as failed, so that somebody hears about it.
"""
import http.client
import io
import json
import pathlib
import re
import sys
import time
import urllib.error
import urllib.request

ROOT = pathlib.Path(__file__).resolve().parent.parent
CONTENT = ROOT / "assets/js/content.js"
STORE = ROOT / "assets/js/newsletters.js"
PICTURES = ROOT / "assets/img/newsletter"
START = "window.NTP_NEWSLETTERS = [\n"

UNREACHABLE = (OSError, http.client.HTTPException)
GONE = (400, 404, 410)  # Canva answers 400 for a picture that doesn't exist


def get(url, limit=12_000_000):
    # Canva's picture server turns away Python's default name
    ask = urllib.request.Request(url, headers={"User-Agent": "newsletter-archive/1.0"})
    for wait in (5, 20, 0):  # servers have bad moments, so this tries three times
        try:
            with urllib.request.urlopen(ask, timeout=60) as r:
                data = r.read(limit + 1)
            if len(data) > limit:
                raise ValueError("too big")
            return data
        except UNREACHABLE as e:
            if not wait or getattr(e, "code", 500) < 500:  # an answer like 404 stays the same
                raise
            time.sleep(wait)


def picture(url):
    """Fetches one picture and returns it with its file ending."""
    data = get(url)
    # the first bytes tell what kind of file it is, because Canva doesn't
    if data.startswith(b"\x89PNG"):
        ext = "png"
    elif data.startswith(b"\xff\xd8\xff"):
        ext = "jpg"
    elif data[:4] == b"RIFF" and data[8:12] == b"WEBP":
        ext = "webp"
    else:
        raise ValueError("not a PNG, JPEG or WebP picture")
    try:  # smaller files, if Pillow is installed
        from PIL import Image, ImageOps
    except ImportError:
        return data, ext
    im = ImageOps.exif_transpose(Image.open(io.BytesIO(data)))
    if im.mode not in ("RGB", "RGBA"):
        im = im.convert("RGBA" if im.mode in ("LA", "PA") or "transparency" in im.info else "RGB")
    im.thumbnail((1400, 1800))
    small = io.BytesIO()
    im.save(small, "WEBP", quality=86, method=6)
    return small.getvalue(), "webp"


def block(issue):
    """One issue, written the way newsletters.js has it, and its pictures."""
    pictures = {}

    def store(m):
        try:
            data, ext = picture(m[2])
        except ValueError as e:
            why = e
        except urllib.error.HTTPError as e:
            if e.code not in GONE:
                raise
            why = e
        else:
            path = PICTURES / f"{issue['id']}-{len(pictures) + 1}.{ext}"
            pictures[path] = data
            return f"![{m[1]}]({path.relative_to(ROOT).as_posix()})"
        print(f"{issue['id']}: left out a picture, {m[2]} ({why})")
        return ""

    body = re.sub(r"!\[([^\]]*)\]\((https://[^)\s]+)\)", store, issue["body"])
    body = re.sub(r"\n{3,}", "\n\n", body).strip()
    body = body.replace("\\", "\\\\").replace("`", "\\`").replace("${", "\\${")  # it sits between backticks
    q = lambda key: json.dumps(str(issue.get(key) or ""), ensure_ascii=False)
    return f"  {{\n    id: {q('id')}, date: {q('date')}, issue: {q('issue')},\n    title: {q('title')},\n    body: `\n{body}\n`\n  }}", pictures


def stored(text):
    """The id, date and title of every issue in newsletters.js."""
    def field(name, head):
        m = re.search(rf'\b{name}:\s*("(?:[^"\\]|\\.)*")', head)
        return json.loads(m[1]) if m else ""

    heads = re.findall(r"\{([^`]*?)body:\s*`", text)
    return [{name: field(name, head) for name in ("id", "date", "title")} for head in heads]


def unknown(issues, have):
    """The issues that aren't stored yet. live() in newsletter.js picks them in the same way."""
    ids, new = {h["id"] for h in have}, []
    for i in issues:
        if not (i.get("body", "").strip() and re.fullmatch(r"[\w-]{4,60}", i.get("id", "")) and re.fullmatch(r"\d{4}-\d\d-\d\d", i.get("date", ""))):
            continue
        if any(h["date"] == i["date"] and (h["id"] == i["id"] or h["title"] == i.get("title", "")) for h in have):
            continue
        if i["id"] in ids:  # two issues can have the same number by mistake
            i = {**i, "id": i["date"]}
        if i["id"] not in ids:
            ids.add(i["id"])
            new.append(i)
    return sorted(new, key=lambda i: i["date"], reverse=True)


def main():
    feed = re.search(r'^\s*newsletterFeed:\s*"([^"]*)"', CONTENT.read_text(encoding="utf-8"), re.M)
    if not feed or not feed[1]:
        sys.exit('There is no address under newsletterFeed in assets/js/content.js. README.md, "The newsletter", says how to get one.')
    try:
        issues = json.loads(get(feed[1]))["issues"]
    except UNREACHABLE as e:
        sys.exit(f"The newsletter feed can't be reached: {e}")
    except (ValueError, KeyError, TypeError):
        sys.exit("The newsletter feed didn't answer with a list of issues. Open its address in a browser to see what Google says instead.")
    text = STORE.read_text(encoding="utf-8")
    if text.count(START) != 1:
        sys.exit(f"{STORE.name} doesn't look the way this script expects, so nothing was changed.")

    saved, blocks, pictures, waiting = [], [], {}, []
    for issue in unknown(issues, stored(text)):
        try:
            written, files = block(issue)
        except UNREACHABLE as e:
            waiting.append(issue["id"])
            print(f"{issue['id']}: waits for the next run, because a picture can't be reached ({e})")
            continue
        saved.append(issue["id"])
        blocks.append(written + ",\n")
        pictures.update(files)

    if saved:
        PICTURES.mkdir(parents=True, exist_ok=True)
        for path, data in pictures.items():
            path.write_bytes(data)
        STORE.write_text(text.replace(START, START + "".join(blocks)), encoding="utf-8")
        print(f"Saved {len(saved)}: " + ", ".join(saved))
    elif not waiting:
        print("Nothing new.")
    if waiting:
        sys.exit(1)


if __name__ == "__main__":
    main()
