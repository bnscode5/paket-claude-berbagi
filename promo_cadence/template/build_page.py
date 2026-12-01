#!/usr/bin/env python3
"""Build index.html for the ProdukAnda promo v2 (Cadence style).
Beats anchored to measured narration timings (work/timings.json):
S1 0.50-5.66 · S2 6.01-12.49 · S3 12.84-19.28 · S4 19.63-29.49 ·
S5 29.84-33.85 · S6 34.20-39.36 · total 40.46."""
import json, os

BASE = os.path.expanduser("~/workspace/video/promo-produkanda-v2")

beats = {
    # scene cuts (mid-gap between sentences)
    "cut2": 5.84, "cut3": 12.67, "cut4": 19.46, "cut5": 29.67, "cut6": 34.03,
    # S1 landing — speech 0.50-5.66; pause after "ProdukAnda," ends 2.58
    "icon": 0.55, "h1": 0.72, "h2": 1.45, "pill1": 2.65, "phone1": 3.05,
    # S2 admin phone — speech 6.01-12.49; "ribet." ends 8.27;
    # Presensi 8.80-9.49, jurnal ~9.70, nilai ~10.6 (measured pauses)
    "s2title": 5.95, "s2pill": 6.30, "phone2": 6.10,
    "chk1": 8.85, "chk2": 9.75, "chk3": 10.70, "badge": 8.85,
    "guru": 11.00, "badgeOut": 12.30,
    # S3 strikethrough — speech 12.84-19.28; items end 15.51 / 17.26 / 19.28
    "s3title": 12.75, "s3pill": 12.95,
    "card1": 13.05, "card2": 13.30, "card3": 13.55,
    "strike1": 15.05, "strike2": 16.85, "strike3": 18.75,
    "rot1": 13.80, "rot2": 15.95, "rot3": 17.70,
    # S4 AI — speech 19.63-29.49; segments: CP/ATP ..23.82, RPP 24.28-24.87,
    # materi 25.37-25.87, soal 26.11-26.56, modul 26.80-28.13,
    # pause ..28.68, "Tinggal pakai" 28.68-29.49
    "s4title": 19.55, "phone4": 19.70, "sheet4": 19.90,
    "fp1": 23.10, "fp2": 24.35, "fp3": 25.45, "fp4": 26.20, "fp5": 27.30,
    "modulSlide": 27.60, "tinggal": 28.72,
    # S5 resolve — speech 29.84-33.85; pause 31.50-31.80; "satu dasbor" ~33.1
    "ap1": 29.95, "ap2": 30.18, "ap3": 30.41, "ap4": 30.64, "ap5": 30.87,
    "s5bottom": 30.30, "rapi": 31.90, "shrink": 32.85, "dasbor": 33.10,
    # S6 closing — speech 34.20-39.36; pauses end 35.17 / 36.86
    "s6card": 34.10, "s6mark": 34.35, "terima": 35.30,
    "cc1": 35.60, "cc2": 36.00, "cc3": 36.40,
    "btn": 36.95, "s6bottom": 37.30, "cursorIn": 37.70, "click": 38.85,
}

timings = json.load(open(os.path.join(BASE, "work", "timings.json")))
config = {"total": timings["total"], "beats": beats}

tpl = open(os.path.join(BASE, "work", "page_template.html")).read()
assert "__CONFIG__" in tpl and "__GSAP__" in tpl and "__FONTS__" in tpl
html = tpl.replace("__CONFIG__", json.dumps(config))
html = html.replace("__GSAP__", open(os.path.join(BASE, "work", "gsap.min.js")).read())
html = html.replace("__FONTS__", open(os.path.join(BASE, "work", "fonts-inline.css")).read())
out = os.path.join(BASE, "index.html")
open(out, "w").write(html)
print("wrote", out, "total", config["total"])
