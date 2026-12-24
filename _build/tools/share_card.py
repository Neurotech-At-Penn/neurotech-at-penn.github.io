#!/usr/bin/env python3
"""Makes assets/img/og-primer.png, the picture shown when someone shares a Primer link. Needs browserd.py running.

Usage (from _build/):  $Q tools/share_card.py
"""
import pathlib, sys, tempfile
from PIL import Image

sys.path[:0] = [".", "tools"]
import primer  # noqa: E402
from b import send  # noqa: E402

ROOT = pathlib.Path(__file__).resolve().parents[2]
b = primer.site_blocks()
card = ROOT / "_build" / "results" / "share-card.html"
card.write_text(f"""<!DOCTYPE html><html lang="en"><head><meta charset="utf-8"><title>Share card</title>
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Fraunces:ital,opsz,wght@0,9..144,300..600;1,9..144,300..600&family=IBM+Plex+Mono:wght@400;500&family=IBM+Plex+Sans:wght@400;500;600&display=block">
<link rel="stylesheet" href="../../assets/css/style.css">
<style>html,body{{margin:0;height:630px;overflow:hidden}}
body{{width:1200px;display:grid;grid-template-columns:1fr 560px;align-items:center;gap:20px;padding:0 44px 0 68px;box-sizing:border-box;color:#f0eee9;background:radial-gradient(90% 120% at 88% 12%,#062a73 0%,#000f30 62%) #000f30}}
h1{{font-size:104px;line-height:.96;letter-spacing:-.03em;margin:22px 0 26px}} h1 em{{color:#85ced1}}
p{{font-size:25px;line-height:1.4;color:rgba(240,238,233,.78);margin:0;max-width:19em}} .mono{{font-size:17px;letter-spacing:.1em;text-transform:uppercase;color:#85ced1}}
.cap-map{{max-width:560px;margin:0}} .cap-map .l{{font-size:15px}} .cap-map .n{{font-size:22px}} .cap-map .dot{{r:23px}} .spark{{display:none}}</style></head>
<body><div><span class="mono">Neurotech@Penn · Free course</span><h1>The Neurotech <em>Primer</em></h1><p>{b['nch']} chapters and {b['nsims']} simulations, from one neuron to a robotic hand.</p></div>{b['map']}</body></html>""")
r = send({"url": "_build/results/share-card.html", "boot": False, "w": 1200, "h": 630, "shots": [{"out": "og-primer.png", "wait": 2500}]})
print(r)
im = Image.open(pathlib.Path(tempfile.gettempdir()) / "ntp-primer-shots" / "og-primer.png").convert("RGB")
assert im.size == (1200, 630), im.size
im.save(ROOT / "assets" / "img" / "og-primer.png", optimize=True)
card.unlink()
print("saved", (ROOT / "assets" / "img" / "og-primer.png").stat().st_size // 1024, "KB")
