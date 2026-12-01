#!/usr/bin/env python3
"""
Chroma-key (#00FF00), despill, and sub-pixel align all 5 character poses
from assets/poses/raw-pose-*.jpg onto uniform 1024x1024 transparent RGBA PNGs
with identical head/mouth anchor. Skips already-existing PNGs unless forced.
Also generates frames/poses-check.jpg and frames/face-grid.jpg for inspection.
"""
import json
import sys
from pathlib import Path
import numpy as np
from PIL import Image, ImageDraw
from scipy import ndimage

BASE = Path("/home/hatch/workspace/video-projects/motlab-uji/keunikan-angka-dua-v3")
POSES_DIR = BASE / "assets/poses"

NAMES = ["pose-bicara", "pose-tunjuk", "pose-pikir", "pose-kaget", "pose-senang"]


def chroma_key_green(img: Image.Image) -> Image.Image:
    rgb = np.array(img.convert("RGB"), dtype=np.float32)
    r, g, b = rgb[:, :, 0], rgb[:, :, 1], rgb[:, :, 2]

    rb_max = np.maximum(r, b)
    g_excess = g - rb_max

    bg_seed = (g_excess > 45) & (g > 110)
    labeled, _ = ndimage.label(bg_seed)
    border_labels = set()
    border_labels.update(np.unique(labeled[0, :]))
    border_labels.update(np.unique(labeled[-1, :]))
    border_labels.update(np.unique(labeled[:, 0]))
    border_labels.update(np.unique(labeled[:, -1]))
    border_labels.discard(0)

    enclosed_green = (g_excess > 85) & (g > 165) & (r < 95) & (b < 95)
    bg_mask = np.isin(labeled, list(border_labels)) | enclosed_green
    near_bg = ndimage.binary_dilation(bg_mask, iterations=4)

    soft_a = np.clip((62.0 - g_excess) / (62.0 - 8.0), 0.0, 1.0)
    alpha = np.where(near_bg, soft_a, 1.0)
    alpha = np.where((g_excess > 72) & near_bg, 0.0, alpha)
    alpha = np.where(alpha < 0.04, 0.0, alpha)

    edge_zone = ndimage.binary_dilation(alpha < 0.98, iterations=2)
    out_r = r.copy()
    out_g = np.where(edge_zone, np.minimum(g, rb_max), g)
    out_b = b.copy()
    low_a = edge_zone & (alpha < 0.7)
    out_r = np.where(low_a, out_r * 0.85, out_r)
    out_g = np.where(low_a, out_g * 0.85, out_g)
    out_b = np.where(low_a, out_b * 0.85, out_b)

    rgba = np.stack([
        np.clip(out_r, 0, 255).astype(np.uint8),
        np.clip(out_g, 0, 255).astype(np.uint8),
        np.clip(out_b, 0, 255).astype(np.uint8),
        np.clip(alpha * 255.0, 0, 255).astype(np.uint8),
    ], axis=-1)
    return Image.fromarray(rgba, mode="RGBA")


def find_shift_ncc_fast(ref_gray: np.ndarray, tgt_gray: np.ndarray, roi, max_shift=36):
    """Coarse-to-fine NCC alignment (fast: ~0.05s per image)."""
    x0, y0, x1, y1 = roi
    # 4x downsampled coarse search
    r4 = ref_gray[::4, ::4].astype(np.float32)
    t4 = tgt_gray[::4, ::4].astype(np.float32)
    rx0, ry0, rx1, ry1 = x0 // 4, y0 // 4, x1 // 4, y1 // 4
    tpl4 = r4[ry0:ry1, rx0:rx1]
    tpl4 = tpl4 - tpl4.mean()
    tn4 = np.linalg.norm(tpl4) + 1e-6

    best_score, bdx4, bdy4 = -1e9, 0, 0
    ms4 = max_shift // 4
    for dy in range(-ms4, ms4 + 1):
        for dx in range(-ms4, ms4 + 1):
            p = t4[ry0 - dy:ry1 - dy, rx0 - dx:rx1 - dx]
            p = p - p.mean()
            s = float(np.sum(tpl4 * p) / (tn4 * (np.linalg.norm(p) + 1e-6)))
            if s > best_score:
                best_score, bdx4, bdy4 = s, dx, dy

    # 1px fine refinement around coarse optimum
    tpl = ref_gray[y0:y1, x0:x1].astype(np.float32)
    tpl = tpl - tpl.mean()
    tn = np.linalg.norm(tpl) + 1e-6
    best_score, bdx, bdy = -1e9, bdx4 * 4, bdy4 * 4
    for dy in range(bdy4 * 4 - 4, bdy4 * 4 + 5):
        for dx in range(bdx4 * 4 - 4, bdx4 * 4 + 5):
            p = tgt_gray[y0 - dy:y1 - dy, x0 - dx:x1 - dx].astype(np.float32)
            p = p - p.mean()
            s = float(np.sum(tpl * p) / (tn * (np.linalg.norm(p) + 1e-6)))
            if s > best_score:
                best_score, bdx, bdy = s, dx, dy
    return bdx, bdy, best_score


def shift_rgba(img: Image.Image, dx: int, dy: int) -> Image.Image:
    out = Image.new("RGBA", img.size, (0, 0, 0, 0))
    out.paste(img, (dx, dy))
    return out


def make_checker(w, h, sq=16):
    yy, xx = np.mgrid[0:h, 0:w]
    pat = ((xx // sq) + (yy // sq)) % 2
    col = np.where(pat[:, :, None] == 0, 238, 212).astype(np.uint8)
    return Image.fromarray(np.repeat(col, 3, axis=2), mode="RGB")


def main():
    force = "--force" in sys.argv
    raw_imgs = {}
    for name in NAMES:
        im = Image.open(POSES_DIR / f"raw-{name}.jpg").convert("RGB")
        if im.size != (1024, 1024):
            im = im.resize((1024, 1024), Image.LANCZOS)
        raw_imgs[name] = im

    ref_gray = np.array(raw_imgs["pose-bicara"].convert("L"))
    roi = (330, 260, 670, 485)
    aligned = {}
    shifts = {}

    for name in NAMES:
        out_p = POSES_DIR / f"{name}.png"
        if name == "pose-bicara":
            dx, dy, score = 0, 0, 1.0
        else:
            tgt_gray = np.array(raw_imgs[name].convert("L"))
            dx, dy, score = find_shift_ncc_fast(ref_gray, tgt_gray, roi, max_shift=36)
        shifts[name] = (dx, dy, round(score, 4))

        if out_p.exists() and not force:
            aligned[name] = Image.open(out_p).convert("RGBA")
            print(f"Kept existing {name}.png (shift=({dx:+d},{dy:+d}), ncc={score:.4f})")
        else:
            kimg = chroma_key_green(raw_imgs[name])
            if dx != 0 or dy != 0:
                kimg = shift_rgba(kimg, dx, dy)
            kimg.save(out_p, "PNG", optimize=True)
            aligned[name] = kimg
            print(f"Generated {name}.png (shift=({dx:+d},{dy:+d}), ncc={score:.4f})")

    # Save zoomed face grid on pose-bicara for exact mouth & eye landmark measurement
    ref = aligned["pose-bicara"]
    crop = ref.crop((280, 220, 720, 560)).convert("RGB")
    draw = ImageDraw.Draw(crop)
    for x in range(0, 440, 20):
        col = (255, 60, 60) if (280 + x) % 100 == 0 else (180, 180, 255)
        draw.line([(x, 0), (x, 340)], fill=col, width=1)
        if (280 + x) % 40 == 0:
            draw.text((x + 2, 4), str(280 + x), fill=(220, 0, 0))
    for y in range(0, 340, 20):
        col = (255, 60, 60) if (220 + y) % 100 == 0 else (180, 180, 255)
        draw.line([(0, y), (440, y)], fill=col, width=1)
        if (220 + y) % 40 == 0:
            draw.text((4, y + 2), str(220 + y), fill=(220, 0, 0))
    crop.save(BASE / "frames/face-grid.jpg", quality=92)

    # Save 2-row verification sheet (checkerboard + cream #FAF6EF) + aligned face strip
    cell = 340
    sheet = Image.new("RGB", (cell * 5, cell * 2 + 56), (250, 246, 239))
    sd = ImageDraw.Draw(sheet)
    checker = make_checker(cell, cell, 16)
    cream = Image.new("RGB", (cell, cell), (250, 246, 239))
    for i, name in enumerate(NAMES):
        thumb = aligned[name].resize((cell, cell), Image.LANCZOS)
        c1 = checker.copy()
        c1.paste(thumb, (0, 0), thumb)
        sheet.paste(c1, (i * cell, 28))
        c2 = cream.copy()
        c2.paste(thumb, (0, 0), thumb)
        sheet.paste(c2, (i * cell, cell + 56))
        sd.text((i * cell + 10, 6), f"{name} ({shifts[name][0]:+d},{shifts[name][1]:+d})", fill=(24, 22, 20))
    sheet.save(BASE / "frames/poses-check.jpg", quality=92)
    print("Saved frames/poses-check.jpg and frames/face-grid.jpg")


if __name__ == "__main__":
    main()
