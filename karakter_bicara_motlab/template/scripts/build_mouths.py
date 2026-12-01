#!/usr/bin/env python3
"""
Generate 6 semi-anime chibi transparent PNG mouth sprites (X, A, B, C, D, O)
matched to the exact skin tone, lip colors, and mouth anchor (486, 456) of the
1024x1024 aligned character poses.

Each sprite is 172x124 RGBA centered at anchor (86, 62) -> maps to (486, 456)
on the 1024x1024 pose canvas.
"""
import json
from pathlib import Path
import numpy as np
from PIL import Image, ImageDraw, ImageFilter

BASE = Path("/home/hatch/workspace/video-projects/motlab-uji/keunikan-angka-dua-v3")
POSES_DIR = BASE / "assets/poses"
MOUTHS_DIR = BASE / "assets/mouths"
MOUTHS_DIR.mkdir(parents=True, exist_ok=True)

ANCHOR_X = 486
ANCHOR_Y = 456
SPRITE_W = 172
SPRITE_H = 124
SS = 4


def sample_skin_patch(pose_img: Image.Image) -> np.ndarray:
    arr = np.array(pose_img.convert("RGB"), dtype=np.float32)

    def sample_box(cx, cy, r=6):
        return arr[cy - r:cy + r + 1, cx - r:cx + r + 1].mean(axis=(0, 1))

    c_left = sample_box(402, 462, 7)
    c_right = sample_box(570, 462, 7)
    c_top = sample_box(486, 424, 4)
    c_bot = sample_box(486, 488, 5)

    yy, xx = np.mgrid[0:SPRITE_H, 0:SPRITE_W].astype(np.float32)
    nx = (xx - SPRITE_W / 2.0) / (SPRITE_W / 2.0)
    ny = (yy - SPRITE_H / 2.0) / (SPRITE_H / 2.0)
    t_y = np.clip((ny + 1.0) * 0.5, 0.0, 1.0)

    patch = np.zeros((SPRITE_H, SPRITE_W, 3), dtype=np.float32)
    for c in range(3):
        h_comp = np.where(nx < 0,
                          c_top[c] * (1.0 + 0.50 * nx) + c_left[c] * (-0.50 * nx),
                          c_top[c] * (1.0 - 0.50 * nx) + c_right[c] * (0.50 * nx))
        v_delta = (c_bot[c] - c_top[c]) * (t_y - 0.36)
        patch[:, :, c] = np.clip(h_comp + v_delta, 0, 255)
    return patch


def make_skin_mask(rx: float, ry: float, cy_off: float = 3.0) -> np.ndarray:
    yy, xx = np.mgrid[0:SPRITE_H, 0:SPRITE_W].astype(np.float32)
    dx = (xx - SPRITE_W / 2.0) / rx
    dy = (yy - (SPRITE_H / 2.0 + cy_off)) / ry
    d = np.sqrt(dx * dx + dy * dy)
    t = np.clip((1.0 - d) / (1.0 - 0.64), 0.0, 1.0)
    alpha = t * t * (3.0 - 2.0 * t)
    # Keep top edge cleanly below the mustache hairs (y >= cy - 19) and above goatee
    top_guard = np.clip((yy - (SPRITE_H / 2.0 - 21.0)) / 9.0, 0.0, 1.0)
    bot_guard = np.clip(((SPRITE_H / 2.0 + 48.0) - yy) / 10.0, 0.0, 1.0)
    return alpha * top_guard * bot_guard


def render_mouth_sprite(viseme: str, skin_rgb: np.ndarray) -> Image.Image:
    W, H = SPRITE_W * SS, SPRITE_H * SS
    cx, cy = W // 2, H // 2

    rx_map = {"X": 78.0, "A": 78.0, "B": 78.0, "C": 78.0, "D": 80.0, "O": 78.0}
    ry_map = {"X": 27.0, "A": 27.0, "B": 31.0, "C": 37.0, "D": 44.0, "O": 37.0}
    cy_map = {"X": 4.0,  "A": 4.0,  "B": 5.0,  "C": 9.0,  "D": 13.0, "O": 8.0}
    skin_a = make_skin_mask(rx_map[viseme], ry_map[viseme], cy_map[viseme])

    base = np.zeros((SPRITE_H, SPRITE_W, 4), dtype=np.uint8)
    base[:, :, :3] = np.clip(skin_rgb, 0, 255).astype(np.uint8)
    base[:, :, 3] = np.clip(skin_a * 255.0, 0, 255).astype(np.uint8)
    base_hi = Image.fromarray(base, mode="RGBA").resize((W, H), Image.BICUBIC)

    layer = Image.new("RGBA", (W, H), (0, 0, 0, 0))
    d = ImageDraw.Draw(layer)

    LIP_UPPER = (212, 126, 122, 232)
    LIP_LOWER = (232, 152, 146, 232)
    LIP_SOFT  = (224, 142, 136, 160)
    LIP_GLOSS = (255, 218, 210, 155)
    LINE_DARK = (96, 44, 44, 240)
    CORNER    = (114, 54, 52, 210)
    CAVITY    = (84, 24, 30, 255)
    CAVITY_DP = (54, 14, 20, 255)
    TEETH     = (252, 248, 243, 250)
    TEETH_SH  = (225, 212, 204, 235)
    TONGUE    = (208, 92, 98, 255)
    TONGUE_HI = (228, 122, 126, 195)
    CHIN_SH   = (185, 126, 102, 100)

    if viseme == "X":
        # Natural closed resting chibi lips (matches reference character's gentle pink lips)
        d.ellipse([cx - 58, cy + 44, cx + 58, cy + 68], fill=CHIN_SH)
        d.ellipse([cx - 138, cy - 36, cx + 138, cy + 46], fill=LIP_SOFT)
        # Upper lip cupid's bow
        d.polygon([
            (cx - 144, cy + 4),
            (cx - 72, cy - 34),
            (cx - 24, cy - 42),
            (cx, cy - 30),
            (cx + 24, cy - 42),
            (cx + 72, cy - 34),
            (cx + 144, cy + 4),
            (cx + 72, cy + 10),
            (cx, cy + 14),
            (cx - 72, cy + 10),
        ], fill=LIP_UPPER)
        # Soft full lower lip
        d.polygon([
            (cx - 128, cy + 6),
            (cx, cy + 14),
            (cx + 128, cy + 6),
            (cx + 88, cy + 40),
            (cx, cy + 48),
            (cx - 88, cy + 40),
        ], fill=LIP_LOWER)
        d.ellipse([cx - 46, cy + 18, cx + 46, cy + 34], fill=LIP_GLOSS)
        seam = [
            (cx - 150, cy + 4),
            (cx - 76, cy + 8),
            (cx, cy + 13),
            (cx + 76, cy + 8),
            (cx + 150, cy + 4),
        ]
        d.line(seam, fill=LINE_DARK, width=8, joint="curve")

    elif viseme == "A":
        # Pressed closed lips (M, B, P): flatter, wider pressed tension
        d.ellipse([cx - 64, cy + 32, cx + 64, cy + 54], fill=CHIN_SH)
        d.ellipse([cx - 154, cy - 28, cx + 154, cy + 30], fill=LIP_SOFT)
        d.polygon([
            (cx - 160, cy + 2),
            (cx - 82, cy - 24),
            (cx - 24, cy - 30),
            (cx, cy - 22),
            (cx + 24, cy - 30),
            (cx + 82, cy - 24),
            (cx + 160, cy + 2),
            (cx + 82, cy + 8),
            (cx, cy + 10),
            (cx - 82, cy + 8),
        ], fill=LIP_UPPER)
        d.polygon([
            (cx - 146, cy + 4),
            (cx, cy + 10),
            (cx + 146, cy + 4),
            (cx + 96, cy + 28),
            (cx, cy + 34),
            (cx - 96, cy + 28),
        ], fill=LIP_LOWER)
        d.ellipse([cx - 46, cy + 12, cx + 46, cy + 22], fill=LIP_GLOSS)
        seam = [
            (cx - 178, cy + 2),
            (cx - 90, cy + 6),
            (cx, cy + 9),
            (cx + 90, cy + 6),
            (cx + 178, cy + 2),
        ]
        d.line(seam, fill=LINE_DARK, width=10, joint="curve")
        d.ellipse([cx - 186, cy - 4, cx - 172, cy + 10], fill=CORNER)
        d.ellipse([cx + 172, cy - 4, cx + 186, cy + 10], fill=CORNER)

    elif viseme == "B":
        # Half-open (I, E, consonants): natural curved narrow opening showing upper teeth
        d.ellipse([cx - 70, cy + 64, cx + 70, cy + 88], fill=CHIN_SH)
        d.ellipse([cx - 174, cy - 42, cx + 174, cy + 66], fill=LIP_SOFT)
        d.polygon([
            (cx - 176, cy + 2),
            (cx - 94, cy - 34),
            (cx - 28, cy - 42),
            (cx, cy - 30),
            (cx + 28, cy - 42),
            (cx + 94, cy - 34),
            (cx + 176, cy + 2),
            (cx + 116, cy - 4),
            (cx, cy - 10),
            (cx - 116, cy - 4),
        ], fill=LIP_UPPER)
        d.polygon([
            (cx - 156, cy + 12),
            (cx, cy + 40),
            (cx + 156, cy + 12),
            (cx + 108, cy + 56),
            (cx, cy + 68),
            (cx - 108, cy + 56),
        ], fill=LIP_LOWER)
        d.ellipse([cx - 52, cy + 42, cx + 52, cy + 56], fill=LIP_GLOSS)

        cav_mask = Image.new("L", (W, H), 0)
        cav_pts = [
            (cx - 152, cy + 2),
            (cx - 106, cy - 10),
            (cx, cy - 12),
            (cx + 106, cy - 10),
            (cx + 152, cy + 2),
            (cx + 126, cy + 30),
            (cx + 68, cy + 42),
            (cx, cy + 44),
            (cx - 68, cy + 42),
            (cx - 126, cy + 30),
        ]
        ImageDraw.Draw(cav_mask).polygon(cav_pts, fill=255)
        cav_mask = cav_mask.filter(ImageFilter.GaussianBlur(radius=5))
        cav_mask = cav_mask.point(lambda p: 255 if p > 120 else 0)

        cav_img = Image.new("RGBA", (W, H), (0, 0, 0, 0))
        cd = ImageDraw.Draw(cav_img)
        cd.rectangle([cx - 165, cy - 25, cx + 165, cy + 55], fill=CAVITY)
        cd.rounded_rectangle([cx - 134, cy - 14, cx + 134, cy + 18], radius=10, fill=TEETH)
        cd.line([(cx - 126, cy + 18), (cx + 126, cy + 18)], fill=TEETH_SH, width=4)
        layer.paste(cav_img, (0, 0), cav_mask)
        d.line(cav_pts + [cav_pts[0]], fill=LINE_DARK, width=8, joint="curve")

    elif viseme == "C":
        # Open mouth (A, open E)
        d.ellipse([cx - 76, cy + 92, cx + 76, cy + 118], fill=CHIN_SH)
        d.ellipse([cx - 168, cy - 46, cx + 168, cy + 98], fill=LIP_SOFT)
        d.polygon([
            (cx - 166, cy - 2),
            (cx - 88, cy - 40),
            (cx - 26, cy - 46),
            (cx, cy - 34),
            (cx + 26, cy - 46),
            (cx + 88, cy - 40),
            (cx + 166, cy - 2),
            (cx + 110, cy - 14),
            (cx, cy - 18),
            (cx - 110, cy - 14),
        ], fill=LIP_UPPER)
        d.ellipse([cx - 146, cy + 44, cx + 146, cy + 102], fill=LIP_LOWER)
        d.ellipse([cx - 50, cy + 72, cx + 50, cy + 88], fill=LIP_GLOSS)

        cav_mask = Image.new("L", (W, H), 0)
        cav_pts = [
            (cx - 148, cy - 8),
            (cx - 110, cy - 20),
            (cx, cy - 22),
            (cx + 110, cy - 20),
            (cx + 148, cy - 8),
            (cx + 136, cy + 44),
            (cx + 84, cy + 74),
            (cx, cy + 82),
            (cx - 84, cy + 74),
            (cx - 136, cy + 44),
        ]
        ImageDraw.Draw(cav_mask).polygon(cav_pts, fill=255)
        cav_mask = cav_mask.filter(ImageFilter.GaussianBlur(radius=6))
        cav_mask = cav_mask.point(lambda p: 255 if p > 120 else 0)

        cav_img = Image.new("RGBA", (W, H), (0, 0, 0, 0))
        cd = ImageDraw.Draw(cav_img)
        cd.rectangle([cx - 170, cy - 40, cx + 170, cy + 100], fill=CAVITY)
        cd.ellipse([cx - 120, cy - 10, cx + 120, cy + 56], fill=CAVITY_DP)
        cd.ellipse([cx - 104, cy + 36, cx + 104, cy + 112], fill=TONGUE)
        cd.ellipse([cx - 60, cy + 46, cx + 60, cy + 78], fill=TONGUE_HI)
        cd.rounded_rectangle([cx - 128, cy - 28, cx + 128, cy + 10], radius=12, fill=TEETH)
        cd.line([(cx - 120, cy + 10), (cx + 120, cy + 10)], fill=TEETH_SH, width=5)

        layer.paste(cav_img, (0, 0), cav_mask)
        d.line(cav_pts + [cav_pts[0]], fill=LINE_DARK, width=9, joint="curve")

    elif viseme == "D":
        # Wide open mouth (emphasized A / surprise)
        d.ellipse([cx - 78, cy + 124, cx + 78, cy + 148], fill=CHIN_SH)
        d.ellipse([cx - 180, cy - 48, cx + 180, cy + 130], fill=LIP_SOFT)
        d.polygon([
            (cx - 176, cy - 6),
            (cx - 94, cy - 44),
            (cx - 28, cy - 50),
            (cx, cy - 38),
            (cx + 28, cy - 50),
            (cx + 94, cy - 44),
            (cx + 176, cy - 6),
            (cx + 116, cy - 18),
            (cx, cy - 22),
            (cx - 116, cy - 18),
        ], fill=LIP_UPPER)
        d.ellipse([cx - 152, cy + 72, cx + 152, cy + 134], fill=LIP_LOWER)
        d.ellipse([cx - 52, cy + 104, cx + 52, cy + 120], fill=LIP_GLOSS)

        cav_mask = Image.new("L", (W, H), 0)
        cav_pts = [
            (cx - 160, cy - 12),
            (cx - 118, cy - 26),
            (cx, cy - 28),
            (cx + 118, cy - 26),
            (cx + 160, cy - 12),
            (cx + 146, cy + 62),
            (cx + 94, cy + 104),
            (cx, cy + 114),
            (cx - 94, cy + 104),
            (cx - 146, cy + 62),
        ]
        ImageDraw.Draw(cav_mask).polygon(cav_pts, fill=255)
        cav_mask = cav_mask.filter(ImageFilter.GaussianBlur(radius=6))
        cav_mask = cav_mask.point(lambda p: 255 if p > 120 else 0)

        cav_img = Image.new("RGBA", (W, H), (0, 0, 0, 0))
        cd = ImageDraw.Draw(cav_img)
        cd.rectangle([cx - 180, cy - 45, cx + 180, cy + 135], fill=CAVITY)
        cd.ellipse([cx - 130, cy - 6, cx + 130, cy + 78], fill=CAVITY_DP)
        cd.ellipse([cx - 114, cy + 56, cx + 114, cy + 140], fill=TONGUE)
        cd.ellipse([cx - 70, cy + 68, cx + 70, cy + 102], fill=TONGUE_HI)
        cd.rounded_rectangle([cx - 140, cy - 34, cx + 140, cy + 10], radius=14, fill=TEETH)
        cd.line([(cx - 132, cy + 10), (cx + 132, cy + 10)], fill=TEETH_SH, width=5)

        layer.paste(cav_img, (0, 0), cav_mask)
        d.line(cav_pts + [cav_pts[0]], fill=LINE_DARK, width=10, joint="curve")

    elif viseme == "O":
        # Rounded puckered O/U/W mouth: clearly legible dark round opening with full pink lip ring
        d.ellipse([cx - 60, cy + 94, cx + 60, cy + 118], fill=CHIN_SH)
        # Outer pink lip cushion
        d.ellipse([cx - 116, cy - 44, cx + 116, cy + 102], fill=LIP_SOFT)
        d.ellipse([cx - 104, cy - 36, cx + 104, cy + 94], fill=LIP_LOWER)
        d.pieslice([cx - 104, cy - 36, cx + 104, cy + 94], start=190, end=350, fill=LIP_UPPER)
        d.ellipse([cx - 40, cy + 66, cx + 40, cy + 82], fill=LIP_GLOSS)
        # Clear dark round/oval O cavity
        o_box = [cx - 72, cy - 18, cx + 72, cy + 68]
        o_mask = Image.new("L", (W, H), 0)
        ImageDraw.Draw(o_mask).ellipse(o_box, fill=255)
        t_img = Image.new("RGBA", (W, H), (0, 0, 0, 0))
        td = ImageDraw.Draw(t_img)
        td.rectangle([cx - 90, cy - 30, cx + 90, cy + 85], fill=CAVITY_DP)
        td.ellipse([cx - 46, cy + 36, cx + 46, cy + 82], fill=(168, 62, 68, 255))
        layer.paste(t_img, (0, 0), o_mask)
        d.ellipse(o_box, outline=LINE_DARK, width=10)

    layer_soft = layer.filter(ImageFilter.GaussianBlur(radius=1.2))
    combined = Image.alpha_composite(base_hi, layer_soft)
    return combined.resize((SPRITE_W, SPRITE_H), Image.LANCZOS)


def main():
    ref_pose = Image.open(POSES_DIR / "pose-bicara.png").convert("RGBA")
    skin_rgb = sample_skin_patch(ref_pose)

    visemes = ["X", "A", "B", "C", "D", "O"]
    sprites = {}
    for v in visemes:
        sp = render_mouth_sprite(v, skin_rgb)
        out_p = MOUTHS_DIR / f"mouth-{v}.png"
        sp.save(out_p, "PNG", optimize=True)
        sprites[v] = sp
        print(f"Saved {out_p.name} ({sp.size})")

    # Sample true peach upper-eyelid / forehead skin tone (x=420..470, y=240..265)
    arr = np.array(ref_pose.convert("RGB"))
    eyelid_rgb = arr[240:265, 420:470].mean(axis=(0, 1)).astype(int).tolist()
    eyelid_hex = "#{:02X}{:02X}{:02X}".format(*eyelid_rgb)

    anchors = {
        "canvas": {"w": 1024, "h": 1024},
        "mouth": {
            "x": ANCHOR_X,
            "y": ANCHOR_Y,
            "spriteW": SPRITE_W,
            "spriteH": SPRITE_H,
        },
        "eyes": {
            "left":  {"cx": 404, "cy": 326, "rx": 58, "ry": 36},
            "right": {"cx": 584, "cy": 330, "rx": 58, "ry": 36},
            "eyelidColor": eyelid_hex,
            "lashColor": "#2A1816",
        },
    }
    with open(POSES_DIR / "anchors.json", "w") as f:
        json.dump(anchors, f, indent=2)
    print(f"Saved anchors.json (eyelidColor={eyelid_hex})")

    x0 = ANCHOR_X - SPRITE_W // 2
    y0 = ANCHOR_Y - SPRITE_H // 2
    poses_to_test = [
        ("pose-bicara", ref_pose),
        ("pose-kaget", Image.open(POSES_DIR / "pose-kaget.png").convert("RGBA")),
        ("pose-senang", Image.open(POSES_DIR / "pose-senang.png").convert("RGBA")),
    ]
    cw, ch = 220, 200
    sheet = Image.new("RGB", (cw * 6, ch * 4 + 32), (250, 246, 239))
    sd = ImageDraw.Draw(sheet)

    yy, xx = np.mgrid[0:ch, 0:cw]
    chk_arr = np.where(((xx // 12) + (yy // 12)) % 2 == 0, 240, 214).astype(np.uint8)
    chk = Image.fromarray(np.repeat(chk_arr[:, :, None], 3, axis=2), mode="RGB")

    for i, v in enumerate(visemes):
        c = chk.copy()
        sp = sprites[v]
        c.paste(sp, ((cw - SPRITE_W) // 2, (ch - SPRITE_H) // 2 + 8), sp)
        sheet.paste(c, (i * cw, 28))
        sd.text((i * cw + 12, 6), f"mouth-{v}.png", fill=(24, 22, 20))

    for row_idx, (pname, pimg) in enumerate(poses_to_test, start=1):
        for i, v in enumerate(visemes):
            comp = pimg.copy()
            comp.alpha_composite(sprites[v], (x0, y0))
            face = comp.crop((306, 250, 666, 578))
            bg = Image.new("RGBA", face.size, (250, 246, 239, 255))
            bg.alpha_composite(face)
            thumb = bg.convert("RGB").resize((cw, ch), Image.LANCZOS)
            sheet.paste(thumb, (i * cw, 28 + row_idx * ch))
            if i == 0:
                sd.text((8, 32 + row_idx * ch), pname, fill=(228, 87, 46))

    sheet.save(BASE / "frames/mouths-check.jpg", quality=92)
    print("Saved frames/mouths-check.jpg")


if __name__ == "__main__":
    main()
