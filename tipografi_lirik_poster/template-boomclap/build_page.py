#!/usr/bin/env python3
"""Build index.html for the Boom Clap (Charli XCX) lyric-typography video.
Model: Tipografi Lirik Poster (poster editorial / Bauhaus-Swiss).
Timings from faster-whisper (small, en) word onsets on the user's TikTok
trend-video audio, matched to the published chorus — see work/timings.json.
Audio: song_trim.wav (song only, TikTok outro jingle cut, fade 12.18-12.48).
Original code, same architecture as our negoro-angin pipeline."""
import json, os

BASE = os.path.expanduser("~/workspace/video/boom-clap")
W = os.path.join(BASE, "work")

timings = json.load(open(os.path.join(W, "timings.json")))

CREAM = "#F2EAD8"; MUSTARD = "#E3A008"

lines = [
    # 1 — This must be love (0.00-1.70) — ruled paper, blue band, LOVE
    {"n": 1, "kind": "band", "start": 0.00, "end": 1.70,
     "kw": "LOVE", "kwT": 1.16, "kwSize": 250,
     "bgWord": "LOVE", "bgMode": "rows",
     "labelL": "this must be >>", "labelLT": 0.05,
     "labelR": "<< love", "labelRT": 1.08,
     "bottom": "THIS MUST BE LOVE"},
    # 2 — Boom clap, the sound of my heart (1.70-4.24) — BOOM card + CLAP outline
    {"n": 2, "kind": "heroes", "start": 1.70, "end": 4.24,
     "kw": "BOOM", "kwT": 1.74, "kw2": "CLAP", "kw2T": 2.62,
     "phrase": "the sound of my heart", "phraseT": 2.94,
     "bgWord": "HEART", "bgMode": "giant", "bgSize": 300, "bgColor": "#F2EAD8", "bgOpacity": 0.07,
     "labelL": "the sound >>", "labelLT": 2.94,
     "labelR": "<< of my heart", "labelRT": 3.55,
     "bottom": "BOOM CLAP, THE SOUND OF MY HEART"},
    # 3 — The beat goes on and on and on and on and (4.24-6.86) — ON stacking
    {"n": 3, "kind": "onstack", "start": 4.24, "end": 6.86,
     "intro": "THE BEAT GOES",
     "ons": [
        {"t": 5.10, "size": 96,  "color": CREAM},
        {"t": 5.46, "and": True},
        {"t": 5.70, "size": 136, "color": CREAM},
        {"t": 5.96, "and": True},
        {"t": 6.16, "size": 182, "color": CREAM},
        {"t": 6.34, "and": True},
        {"t": 6.46, "size": 238, "color": MUSTARD}],
     "bgWord": "GOES ON", "bgMode": "giant", "bgSize": 215, "bgColor": "#F2EAD8", "bgOpacity": 0.06,
     "labelL": "the beat goes >>", "labelLT": 4.30,
     "labelR": "<< on and on", "labelRT": 5.04,
     "bottom": "THE BEAT GOES ON AND ON AND ON AND ON AND", "bottomSize": 17},
    # 4 — Boom clap, you make me feel good (6.86-9.26) — split-colour BOOM + CLAP
    {"n": 4, "kind": "split2", "start": 6.86, "end": 9.26,
     "kw": "BOOM", "kwT": 6.90, "kw2": "CLAP", "kw2T": 7.86,
     "phrase": "you make me feel good", "phraseT": 8.06,
     "bgWord": "FEEL GOOD", "bgMode": "giant2",
     "labelL": "you make me >>", "labelLT": 8.02,
     "labelR": "<< feel good", "labelRT": 8.68,
     "bottom": "BOOM CLAP, YOU MAKE ME FEEL GOOD"},
    # 5 — Come on to me, come on to me now (9.26-12.48) — tilted cards, big stack, NOW aperture
    {"n": 5, "kind": "comenow", "start": 9.26, "end": 12.48,
     "bigT": 10.50, "nowT": 11.78,
     "bgWord": "COME ON", "bgMode": "rows",
     "labelL": "come on >>", "labelLT": 9.30,
     "labelR": "<< to me now", "labelRT": 10.52,
     "bottom": "COME ON TO ME, COME ON TO ME NOW"},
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
