#!/usr/bin/env python3
"""build_pdf.py — Markdown (dengan rumus LaTeX) -> PDF rapi.

Pemakaian:
  python build_pdf.py input.md output.pdf [--title T] [--subtitle S] [--author A]
                      [--date D] [--accent 1E6FD9] [--toc] [--cover]
                      [--cover-image path.png] [--paper a4|letter] [--fontsize 11]
                      [--lang id]

Rumus: $...$ inline, $$...$$ display, \\begin{align}...\\end{align} juga jalan.
Callout: ::: note / tip / warning / danger / rumus (lihat references/).
"""
import argparse
import colorsys
import os
import re
import shutil
import subprocess
import sys
import tempfile

HERE = os.path.dirname(os.path.abspath(__file__))
ASSETS = os.path.join(HERE, "..", "assets")


def lighten(hexcolor: str, amount: float = 0.82) -> str:
    r, g, b = (int(hexcolor[i:i + 2], 16) / 255 for i in (0, 2, 4))
    h, l, s = colorsys.rgb_to_hls(r, g, b)
    l = l + (1 - l) * amount
    r, g, b = colorsys.hls_to_rgb(h, l, s)
    return "%02X%02X%02X" % (round(r * 255), round(g * 255), round(b * 255))


def tex_escape(s: str) -> str:
    rep = {"\\": r"\textbackslash{}", "&": r"\&", "%": r"\%", "$": r"\$", "#": r"\#",
           "_": r"\_", "{": r"\{", "}": r"\}", "~": r"\textasciitilde{}", "^": r"\textasciicircum{}"}
    return "".join(rep.get(c, c) for c in s)


def make_cover(args, tmp) -> str:
    img = ""
    if args.cover_image:
        img = (r"\vspace{1.2cm}\begin{center}\includegraphics[width=0.85\linewidth,height=0.55\textheight,"
               r"keepaspectratio]{%s}\end{center}" % os.path.abspath(args.cover_image))
    sub = (r"{\Large\color{muted} %s\par}\vspace{0.8cm}" % tex_escape(args.subtitle)) if args.subtitle else ""
    body = r"""
\begin{titlepage}
\thispagestyle{empty}
\setlength{\parskip}{0pt}\linespread{1}\raggedright\noindent
\begin{tikzpicture}[remember picture,overlay]
  \fill[accent] (current page.north west) rectangle ([yshift=-0.9cm]current page.north east);
\end{tikzpicture}\par
\vspace*{2.2cm}
{\fontsize{34}{42}\selectfont\bfseries\color{ink} %s\par}
\vspace{0.6cm}
{\color{accent}\rule{3.2cm}{3pt}}\par
\vspace{0.8cm}
%s
%s
\vfill
{\large\color{ink} %s\par}
{\color{muted} %s\par}
\end{titlepage}
""" % (tex_escape(args.title or ""), sub, img, tex_escape(args.author or ""), tex_escape(args.date or ""))
    path = os.path.join(tmp, "cover.tex")
    with open(path, "w", encoding="utf-8") as f:
        f.write(body)
    return path


def main():
    p = argparse.ArgumentParser()
    p.add_argument("input")
    p.add_argument("output")
    p.add_argument("--title")
    p.add_argument("--subtitle")
    p.add_argument("--author")
    p.add_argument("--date")
    p.add_argument("--accent", default="1E6FD9", help="warna aksen hex tanpa #")
    p.add_argument("--toc", action="store_true", help="daftar isi")
    p.add_argument("--cover", action="store_true", help="halaman sampul")
    p.add_argument("--cover-image")
    p.add_argument("--paper", default="a4")
    p.add_argument("--fontsize", default="11")
    p.add_argument("--lang", default="id")
    p.add_argument("--keep-tex", action="store_true", help="simpan file .tex untuk debugging")
    args = p.parse_args()

    for tool in ("pandoc", "xelatex"):
        if not shutil.which(tool):
            sys.exit(f"ERROR: {tool} tidak ditemukan. Pakai jalur fallback reportlab (lihat SKILL.md).")

    accent = args.accent.lstrip("#").upper()
    if not re.fullmatch(r"[0-9A-F]{6}", accent):
        sys.exit("ERROR: --accent harus hex 6 digit, contoh 1E6FD9")

    with tempfile.TemporaryDirectory() as tmp:
        header = open(os.path.join(ASSETS, "header.tex"), encoding="utf-8").read()
        header = header.replace("ACCENTLIGHTHEX", lighten(accent)).replace("ACCENTHEX", accent)
        if args.cover:
            header += "\n\\usepackage{tikz}\n"
        hpath = os.path.join(tmp, "header.tex")
        open(hpath, "w", encoding="utf-8").write(header)

        in_dir = os.path.dirname(os.path.abspath(args.input)) or "."
        cmd = [
            "pandoc", args.input, "-o", args.output,
            "--from", "markdown+tex_math_dollars+raw_tex+fenced_divs+pipe_tables+implicit_figures+yaml_metadata_block+smart",
            "--pdf-engine=xelatex",
            "--include-in-header", hpath,
            "--lua-filter", os.path.join(ASSETS, "callouts.lua"),
            "--resource-path", f"{in_dir}:{os.getcwd()}",
            "-V", f"papersize={args.paper}",
            "-V", f"fontsize={args.fontsize}pt",
            "-V", "geometry:margin=2.4cm",
            "-V", f"lang={args.lang}",
            "--highlight-style=tango",
        ]
        if args.toc:
            cmd += ["--toc", "--toc-depth=2", "-V", "toc-title=Daftar Isi"]
        if args.title and not args.cover:
            cmd += ["-M", f"title={args.title}"]
        if args.subtitle and not args.cover:
            cmd += ["-M", f"subtitle={args.subtitle}"]
        if args.author and not args.cover:
            cmd += ["-M", f"author={args.author}"]
        if args.date and not args.cover:
            cmd += ["-M", f"date={args.date}"]
        if args.cover:
            cmd += ["--include-before-body", make_cover(args, tmp)]
            if args.title:
                cmd += ["-M", f"pagetitle={args.title}"]
        if args.keep_tex:
            tex_cmd = list(cmd)
            tex_cmd[3] = os.path.splitext(args.output)[0] + ".tex"  # argumen setelah "-o"
            tex_cmd.append("--standalone")
            subprocess.run(tex_cmd, capture_output=True)

        env = dict(os.environ)
        # stub lmodern.sty (tidak terpasang di sistem, tapi diminta template default pandoc)
        env["TEXINPUTS"] = os.path.abspath(os.path.join(ASSETS, "texinputs")) + os.pathsep + env.get("TEXINPUTS", "")
        r = subprocess.run(cmd, capture_output=True, text=True, env=env)
        if r.returncode != 0:
            print(r.stderr[-3000:], file=sys.stderr)
            sys.exit("Build gagal. Cek rumus yang tidak seimbang, karakter spesial, atau path gambar.")
        if r.stderr.strip():
            print(r.stderr.strip()[-800:], file=sys.stderr)
    print("OK ->", args.output)


if __name__ == "__main__":
    main()
