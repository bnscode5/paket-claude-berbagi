#!/usr/bin/env python3
"""figures.py — helper gambar berkualitas tinggi untuk PDF.

Import dari skrip lain:
    import sys; sys.path.insert(0, "/path/ke/pdf-muse/scripts")
    from figures import setup_style, save_fig, plot_function, formula_png, PALETTE

Semua gambar disimpan 300 dpi, latar putih/transparan, siap pakai di Markdown:
    ![Keterangan gambar](grafik.png){width=85%}
"""
import matplotlib

matplotlib.use("Agg")
import matplotlib.pyplot as plt
import numpy as np

PALETTE = ["#1E6FD9", "#E4572E", "#17A398", "#F2A541", "#7A4EAB", "#4B5563"]


def setup_style(font="DejaVu Sans"):
    """Panggil sekali di awal. mathtext dibuat mirip LaTeX (cm)."""
    plt.rcParams.update({
        "font.family": font,
        "mathtext.fontset": "cm",
        "axes.spines.top": False,
        "axes.spines.right": False,
        "axes.grid": True,
        "grid.alpha": 0.25,
        "grid.linestyle": "-",
        "axes.prop_cycle": matplotlib.cycler(color=PALETTE),
        "axes.titleweight": "bold",
        "axes.titlesize": 13,
        "axes.labelsize": 11,
        "legend.frameon": False,
        "figure.dpi": 100,
        "savefig.dpi": 300,
        "savefig.bbox": "tight",
        "savefig.facecolor": "white",
    })


def save_fig(fig, path, transparent=False):
    fig.savefig(path, dpi=300, bbox_inches="tight", transparent=transparent, pad_inches=0.08)
    plt.close(fig)
    return path


def plot_function(funcs, xrange, path, labels=None, title=None, xlabel="$x$", ylabel="$y$",
                  size=(6.4, 3.8), points=None):
    """Plot satu/lebih fungsi. funcs = list callable numpy. Label boleh pakai $LaTeX$."""
    setup_style()
    xs = np.linspace(*xrange, 800)
    fig, ax = plt.subplots(figsize=size)
    for i, f in enumerate(funcs if isinstance(funcs, (list, tuple)) else [funcs]):
        ax.plot(xs, f(xs), lw=2.2, label=(labels[i] if labels else None))
    if points:
        ax.scatter(*zip(*points), s=40, zorder=5, color=PALETTE[1])
    ax.axhline(0, color="#374151", lw=0.8)
    ax.axvline(0, color="#374151", lw=0.8)
    ax.set_xlabel(xlabel)
    ax.set_ylabel(ylabel)
    if title:
        ax.set_title(title)
    if labels:
        ax.legend()
    return save_fig(fig, path)


def formula_png(latex, path, fontsize=22, color="#1F2933", pad=0.15):
    """Render satu rumus (tanpa tanda $) jadi PNG transparan. Berguna kalau rumus
    harus ditempel di slide/gambar/jalur reportlab. Untuk PDF utama, pakai LaTeX langsung."""
    plt.rcParams["mathtext.fontset"] = "cm"
    fig = plt.figure(figsize=(0.01, 0.01))
    fig.text(0, 0, f"${latex}$", fontsize=fontsize, color=color)
    fig.savefig(path, dpi=300, bbox_inches="tight", pad_inches=pad, transparent=True)
    plt.close(fig)
    return path


def bar_chart(categories, values, path, title=None, ylabel=None, size=(6.4, 3.6), annotate=True):
    setup_style()
    fig, ax = plt.subplots(figsize=size)
    bars = ax.bar(categories, values, color=PALETTE[0], width=0.6)
    ax.grid(axis="x", visible=False)
    if annotate:
        for b, v in zip(bars, values):
            ax.annotate(f"{v:g}", (b.get_x() + b.get_width() / 2, v), ha="center", va="bottom",
                        xytext=(0, 3), textcoords="offset points", fontsize=9)
    if title:
        ax.set_title(title)
    if ylabel:
        ax.set_ylabel(ylabel)
    return save_fig(fig, path)


if __name__ == "__main__":
    plot_function([np.sin, np.cos], (-2 * np.pi, 2 * np.pi), "demo_fungsi.png",
                  labels=[r"$\sin x$", r"$\cos x$"], title="Fungsi trigonometri")
    formula_png(r"x=\frac{-b\pm\sqrt{b^2-4ac}}{2a}", "demo_rumus.png")
    print("demo_fungsi.png, demo_rumus.png dibuat")
