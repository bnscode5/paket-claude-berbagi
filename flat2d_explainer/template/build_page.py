#!/usr/bin/env python3
"""Build index.html for the flat-2D manhole-cover sample.
Phrase windows measured from TTS silencedetect pauses (narration timeline).
Captions: reference style — full phrase, keywords highlighted amber.
Beats anchored to measured phrase/word positions. Original code."""
import json, os

BASE = os.path.expanduser("~/workspace/video/flat2d-tutup-got")
KW = "<span class='kw'>%s</span>"

# (start, end, html) — boundaries from measured silences in narration.wav
PHRASES = [
    (0.72,  1.60,  "Pernah perhatikan?"),
    (2.04,  5.20,  "Tutup lubang got di jalan hampir selalu berbentuk " + KW % "lingkaran" + "."),
    (5.60,  7.54,  "Bukan " + KW % "segitiga" + ", bukan " + KW % "persegi" + "."),
    (8.23,  9.56,  "Ini bukan soal gaya."),
    (9.98,  12.71, "Tutup " + KW % "persegi" + " bisa " + KW % "jatuh" + " ke dalam lubangnya sendiri"),
    (13.00, 14.10, "kalau diputar " + KW % "miring" + ","),
    (14.47, 17.42, "karena " + KW % "diagonalnya" + " " + KW % "lebih panjang" + " daripada sisinya."),
    (18.06, 20.74, "Sedangkan " + KW % "lingkaran" + " lebarnya " + KW % "sama ke segala arah" + "."),
    (21.23, 22.61, "Diputar sebesar apa pun,"),
    (22.98, 25.54, "tutupnya " + KW % "tidak akan pernah" + " bisa " + KW % "jatuh" + " ke dalam."),
    (26.25, 26.95, KW % "Bonusnya" + ","),
    (27.33, 30.80, "tutup " + KW % "lingkaran" + " yang berat bisa dipindah dengan cara " + KW % "digelindingkan" + ","),
    (30.99, 31.97, "tidak perlu diangkat."),
    (32.69, 36.05, "Jadi bentuk paling " + KW % "sederhana" + " justru yang paling " + KW % "aman" + "."),
    (36.53, 37.46, "Tulis di " + KW % "komentar" + ","),
    (37.87, 41.26, "benda apa lagi di sekitarmu yang selalu berbentuk " + KW % "lingkaran" + "?"),
]

phrases = [{"start": s, "end": e, "html": h} for (s, e, h) in PHRASES]

beats = {
    "leanPulse": 4.55,   # on the word "lingkaran" (S1)
    "tri":       5.60,   # "Bukan segitiga,"
    "sq":        6.73,   # "bukan persegi."
    "s2chip":    8.30,
    "tilt":      13.02,  # "diputar miring"
    "diag":      14.55,  # "diagonalnya"
    "bars":      15.95,  # "lebih panjang"
    "fall":      16.65,  # payoff, end of S2
    "s3chip":    18.10,
    "check":     25.00,  # "tidak akan pernah ... jatuh" payoff
    "card1":     32.95,  # end card panel
    "card2":     33.90,  # "sederhana"
    "card3":     35.30,  # "paling aman"
}

timings = json.load(open(os.path.join(BASE, "work", "timings.json")))
config = {"total": timings["total"], "phrases": phrases,
          "sentences": timings["sentences"], "beats": beats}

tpl = open(os.path.join(BASE, "work", "page_template.html")).read()
assert "__CONFIG__" in tpl and "__GSAP__" in tpl and "__FONTS__" in tpl
html = tpl.replace("__CONFIG__", json.dumps(config))
html = html.replace("__GSAP__", open(os.path.join(BASE, "work", "gsap.min.js")).read())
html = html.replace("__FONTS__", open(os.path.join(BASE, "work", "fonts-inline.css")).read())
out = os.path.join(BASE, "index.html")
open(out, "w").write(html)
print("wrote", out, "total", config["total"], "phrases", len(phrases))
