#!/usr/bin/env python3
"""
Stitches the shared <head>, header and footer into every page, and builds the
Primer (the course in /primer/) from its chapter sources.

You only need this if you change the navigation, footer or <head> for ALL
pages at once, or edit the Primer. Day-to-day content (people, projects,
events, links, labs) lives in assets/js/content.js and needs no build.

    python3 _build/build.py

Page bodies live in _build/pages/<name>.html, and the pages about single
projects in _build/pages/projects/<name>.html. The first lines of each body
file are "key: value" settings, ended by a line containing only "---":
title, description, header (light or dark), css and scripts (extra files,
separated by commas), image (the picture shown when the page is shared).
Write links in project pages as {{root}}events.html, because they sit one
folder down.
Primer chapters live in _build/pages/primer/ and may use the shortcuts
described at the top of _build/primer.py (citations, equations, quizzes…).
(GitHub Pages ignores folders starting with "_", so nothing here is served.)
"""
import hashlib
import html
import pathlib
import re
import sys

ROOT = pathlib.Path(__file__).resolve().parent.parent
SRC = ROOT / "_build"
SITE_URL = "https://neurotech-at-penn.github.io"
sys.path.insert(0, str(SRC))
sys.dont_write_bytecode = True

import primer  # noqa: E402  (needs the path above)

NAV = [
    ("index.html", "Home"),
    ("about.html", "About"),
    ("projects.html", "Projects"),
    ("events.html", "Events"),
    ("newsletter.html", "Newsletter"),
    ("penn.html", "Neuro at Penn"),
    ("learn.html", "Learn"),
    ("primer/index.html", "Primer"),
]

LOGO = (SRC / "partials" / "logo-inline.svg").read_text().strip()
HEAD = (SRC / "partials" / "head.html").read_text()
HEADER = (SRC / "partials" / "header.html").read_text()
FOOTER = (SRC / "partials" / "footer.html").read_text()
NEUROHACK = (SRC / "partials" / "neurohack.html").read_text().strip()   # used as {{neurohack}} on Home and Events


def stamped(path: str) -> str:
    """Browsers keep a tab icon for weeks, as long as its address stays the same. So the address
    ends in a short code made from the picture itself: a new picture gets a new address."""
    return f"{path}?v={hashlib.sha256((ROOT / path).read_bytes()).hexdigest()[:8]}"


ICONS = dict(ico=stamped("favicon.ico"), icon=stamped("assets/img/favicon.svg"), touch_icon=stamped("assets/img/apple-touch-icon.png"))


def site_links() -> dict:
    """The addresses under "links" in content.js. The pages fill them in by themselves;
    here they also go into the HTML, for search engines and for visitors without JavaScript."""
    block = re.search(r"\n  links: \{(.*?)\n  \}", (ROOT / "assets/js/content.js").read_text(), re.S)
    links = dict(re.findall(r'^\s+(\w+): "([^"]*)"', block.group(1), re.M)) if block else {}
    if links.get("email"):
        links["email"] = "mailto:" + links["email"]
    return links


def fill_links(page: str, links: dict) -> str:
    put = lambda m: m[1] + (html.escape(links[m[2]], quote=True) if links.get(m[2]) else m[3]) + '"'
    return re.sub(r'(<a\b[^>]*\bdata-link="(\w+)"[^>]*\bhref=")([^"]*)"', put, page)


def nav_html(current: str, root: str) -> str:
    items = []
    for href, label in NAV:
        # a folder belongs to its menu item: primer/… to Primer, projects/… to Projects
        section = href.split("/")[0].replace(".html", "")
        here = href == current or current.startswith(section + "/")
        cur = ' aria-current="page"' if here else ""
        items.append(f'<li><a href="{root}{href}"{cur}>{label}</a></li>')
    cur = ' aria-current="page"' if current == "join.html" else ""
    items.append(f'<li><a class="nav-cta" href="{root}join.html"{cur}>Join us</a></li>')
    return "\n        ".join(items)


LINKS = site_links()


def write_page(path: str, title: str, description: str, body: str, header="light", extra_head="", scripts=(), attrs="", image="og.png"):
    """path is relative to the site root, e.g. "about.html" or "primer/neurons.html"."""
    # lists that main.js fills in say so when JavaScript is off
    body = re.sub(r'(<(?:div|section)[^>]*\bdata-render="[^"]+"[^>]*>)(</(?:div|section)>)', r'\1<noscript><p class="muted">This list needs JavaScript, which is switched off in your browser.</p></noscript>\2', body)
    root = "../" * path.count("/")
    body = body.replace("{{root}}", root)
    clean = path[: -len("index.html")] if path.endswith("index.html") else path
    out = HEAD.format(
        title=html.escape(title, quote=True), description=html.escape(html.unescape(description), quote=True),
        url=f"{SITE_URL}/{clean}", site=SITE_URL, image=image, header_mode=header, extra_head=extra_head, attrs=attrs, root=root, **ICONS,
    )
    # the right colors from the first moment, and also without JavaScript; main.js changes them on scroll
    out += HEADER.replace("{{on_dark}}", " on-dark" if header == "dark" else "").replace("{{logo}}", LOGO).replace("{{nav}}", nav_html(path, root)).replace("{{root}}", root)
    out += body.strip() + "\n"
    tags = "".join(f'\n<script src="{root}{s}"></script>' for s in scripts)
    out += FOOTER.replace("{{root}}", root).replace("{{scripts}}", tags)
    dest = ROOT / path
    dest.parent.mkdir(exist_ok=True)
    dest.write_text(fill_links(out, LINKS))


def build():
    made = []
    blocks = primer.site_blocks()
    for f in sorted((SRC / "pages").glob("*.html")) + sorted((SRC / "pages" / "projects").glob("*.html")):
        name = f.relative_to(SRC / "pages").as_posix()
        root = "../" * name.count("/")
        meta_txt, body = f.read_text().split("\n---\n", 1)
        meta = dict(
            (k.strip(), v.strip())
            for k, v in (line.split(":", 1) for line in meta_txt.strip().splitlines() if ":" in line)
        )
        for k, v in blocks.items():
            body = body.replace("{{primer:" + k + "}}", v)
        body = body.replace("{{neurohack}}", NEUROHACK)
        title = meta.get("title", "Neurotech@Penn")
        listed = lambda key: [x.strip() for x in meta.get(key, "").split(",") if x.strip()]
        css = "\n  ".join(f'<link rel="stylesheet" href="{root}{c}">' for c in listed("css"))
        write_page(
            name, title if name == "index.html" else f"{title} · Neurotech@Penn", meta.get("description", ""), body,
            header=meta.get("header", "light"), extra_head=css + meta.get("extra_head", ""), scripts=listed("scripts"),
            image=meta.get("image", "og.png"),
        )
        made.append(name)

    # /projects/ is a folder now, so send people who type that address to the list
    (ROOT / "projects").mkdir(exist_ok=True)
    (ROOT / "projects" / "index.html").write_text(
        '<!DOCTYPE html>\n<html lang="en">\n<head>\n  <meta charset="utf-8">\n  <title>Projects · Neurotech@Penn</title>\n'
        f'  <meta http-equiv="refresh" content="0; url=../projects.html">\n  <link rel="canonical" href="{SITE_URL}/projects.html">\n'
        '</head>\n<body><p>The list of projects is <a href="../projects.html">here</a>.</p></body>\n</html>\n'
    )

    fonts = "https://fonts.googleapis.com/css2?family=STIX+Two+Math&display=swap"
    extra = f'<link rel="stylesheet" href="{fonts}">\n  <link rel="stylesheet" href="../assets/css/primer.css">'
    for name, pg in primer.pages():
        write_page(
            f"primer/{name}", f"{pg['title']} · Neurotech@Penn", pg["description"], pg["body"], header=pg["header"],
            extra_head=extra, scripts=pg["scripts"], attrs=pg["attrs"], image="og-primer.png",
        )
        made.append(f"primer/{name}")

    # sitemap
    urls = "\n".join(
        f"  <url><loc>{SITE_URL}/{p[:-len('index.html')] if p.endswith('index.html') else p}</loc></url>"
        for p in sorted(made) if p != "404.html"
    )
    (ROOT / "sitemap.xml").write_text(
        '<?xml version="1.0" encoding="UTF-8"?>\n'
        '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n' + urls + "\n</urlset>\n"
    )
    print(f"built {len(made)} pages and sitemap.xml")


if __name__ == "__main__":
    build()
