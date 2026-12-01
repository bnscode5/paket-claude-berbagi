#!/usr/bin/env python3
"""Build index.html for the Negoro Angin kinetic-typography video.
Injects the lyric-scene config (timings measured from the source audio:
phrase boundaries via silencedetect/envelope analysis, cross-checked with
faster-whisper small (jw/id) word onsets — see work/timings.json),
plus inlined GSAP and fonts. Original code, same architecture as our
bangmotion-x11 pipeline.

REDESIGN v3 (28 Nov 2026): poster-editorial / Bauhaus-Swiss visuals after
the @muhaadiaz Threads reference. Audio and timings UNCHANGED — only the
scene design fields changed. Design system: base alternates black #111 /
cream #F2EAD8; accents coral #E8490F, mustard #E3A008, blue #2456C8 (one
per scene). Every scene = one poster: giant keyword centre, giant faded
background word, side labels with >> / << lyric fragments, small bottom
line with the FULL ORIGINAL lyric line (no translation), and the song
label chip "NEGORO ANGIN · DENNY CAKNAN" top-left in every scene."""
import json, os

BASE = os.path.expanduser("~/workspace/video/negoro-angin")
W = os.path.join(BASE, "work")

timings = json.load(open(os.path.join(W, "timings.json")))

lines = [
    # 1 — Isih tak kangeni  (0.00–3.90) — cream card on black, red handles
    {"n": 1, "kind": "card", "start": 0.00, "end": 3.90,
     "kw": "KANGENI", "kwT": 1.25, "kwSize": 148,
     "bgWord": "RINDU", "bgMode": "rows",
     "labelL": "isih tak >>", "labelLT": 0.05,
     "labelR": "<< kangeni", "labelRT": 1.15,
     "bottom": "ISIH TAK KANGENI"},
    # 2 — Isih tak tunggoni  (3.90–7.44) — split bg, split-colour word
    {"n": 2, "kind": "split", "start": 3.90, "end": 7.44,
     "kw": "TUNGGONI", "kwT": 4.95, "kwSize": 142,
     "bgWord": "MENUNGGU", "bgMode": "giant",
     "labelL": "isih tak >>", "labelLT": 3.95,
     "labelR": "<< tunggoni", "labelRT": 4.85,
     "bottom": "ISIH TAK TUNGGONI"},
    # 3 — Isih terus tak tangisi  (7.44–11.62) — outline + coral offset
    {"n": 3, "kind": "outline", "start": 7.44, "end": 11.62,
     "kw": "TANGISI", "kwT": 9.05, "kwSize": 160,
     "bgWord": "TANGIS", "bgMode": "giant",
     "labelL": "isih terus tak >>", "labelLT": 7.49,
     "labelR": "<< tangisi", "labelRT": 8.95,
     "bottom": "ISIH TERUS TAK TANGISI"},
    # 4 — Isih tak kangeni (REPEAT)  (11.62–12.98) — two tilted cards
    {"n": 4, "kind": "cards2", "start": 11.62, "end": 12.98,
     "kw": "KANGENI", "kwT": 12.30, "kwSize": 126,
     "bgWord": "KANGENI", "bgMode": "rows",
     "labelL": "isih tak >>", "labelLT": 11.67,
     "labelR": "<< kangeni", "labelRT": 12.20,
     "bottom": "ISIH TAK KANGENI"},
    # 5 — Isih tak tangisi  (12.98–16.25; echo onset ~14.96) — dim outline
    {"n": 5, "kind": "outline", "dim": True, "start": 12.98, "end": 16.25,
     "kw": "TANGISI", "kwT": 13.90, "kwSize": 152,
     "bgWord": "TANGIS", "bgMode": "giant",
     "echo": {"text": "( isih tak tangisi )", "t": 14.96},
     "labelL": "isih tak >>", "labelLT": 13.03,
     "labelR": "<< tangisi", "labelRT": 13.80,
     "bottom": "ISIH TAK TANGISI"},
    # 6 — Kenangan sing wingi  (16.25–18.22) — ruled paper + black band
    {"n": 6, "kind": "band", "start": 16.25, "end": 18.22,
     "kw": "KENANGAN", "kwT": 16.40, "kwSize": 140,
     "bgWord": "KENANGAN", "bgMode": "rows",
     "labelL": "kenangan >>", "labelLT": 16.40,
     "labelR": "<< sing wingi", "labelRT": 17.25,
     "bottom": "KENANGAN SING WINGI"},
    # 7 — Mabur dhuwur melayang-layang  (18.22–21.90) — stacked, rising
    {"n": 7, "kind": "stack", "start": 18.22, "end": 21.90,
     "kw": "MABUR", "kwT": 18.27, "kw2": "DHUWUR", "kw2T": 19.30,
     "kwSize": 180, "small": "melayang-layang", "smallT": 20.35,
     "bgWord": "TERBANG TINGGI", "bgMode": "giant2",
     "labelL": "mabur >>", "labelLT": 18.27,
     "labelR": "<< dhuwur", "labelRT": 19.30,
     "bottom": "MABUR DHUWUR MELAYANG-LAYANG"},
    # 8 — Terbang di atas awan  (21.95–25.25) — aperture circle
    {"n": 8, "kind": "aperture", "start": 21.95, "end": 25.25,
     "kw": "TERBANG", "kwT": 22.00, "kwSize": 136,
     "bgWord": "AWAN", "bgMode": "giant",
     "labelL": "terbang >>", "labelLT": 22.00,
     "labelR": "<< di atas awan", "labelRT": 22.95,
     "bottom": "TERBANG DI ATAS AWAN"},
    # 9 — Ingin melepas rindu, Sayang  (25.30–30.90) — coral split + SAYANG
    {"n": 9, "kind": "final", "start": 25.30, "end": 30.90,
     "kw": "RINDU", "kwT": 28.30, "kwSize": 225, "sayangT": 29.55,
     "bgWord": "RINDU", "bgMode": "giant",
     "labelL": "ingin melepas >>", "labelLT": 25.35,
     "labelR": "<< rindu, sayang", "labelRT": 28.20,
     "bottom": "INGIN MELEPAS RINDU, SAYANG"},
]

config = {"total": timings["total"], "lines": lines}

tpl = open(os.path.join(W, "page_template.html")).read()
assert "__CONFIG__" in tpl and "__GSAP__" in tpl and "__FONTS__" in tpl
html = tpl.replace("__CONFIG__", json.dumps(config))
html = html.replace("__GSAP__", open(os.path.join(W, "gsap.min.js")).read())
html = html.replace("__FONTS__", open(os.path.join(W, "fonts-inline.css")).read())
out = os.path.join(BASE, "index.html")
open(out, "w").write(html)
print("wrote", out, "total", config["total"], "lines", len(lines),
      "size MB", round(len(html) / 1e6, 2))
