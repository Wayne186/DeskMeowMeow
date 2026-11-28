#!/usr/bin/env python3
"""Generate a placeholder layered cat (same canvas size for every layer).

The pack format requires every art file to be a full-canvas layer: the
auto-rig derives joints from each layer's alpha bounding box, so layers must
be exported in place.

Run: python3 tools/gen_placeholder.py
"""
from __future__ import annotations

import json
import math
import os
from PIL import Image, ImageDraw

W, H = 420, 440
SS = 3  # supersampling factor for smooth edges

OUT = os.path.join(os.path.dirname(__file__), "..", "packs", "grey", "art")

FUR = (173, 166, 160, 255)
FUR_DARK = (150, 143, 137, 255)
MUZZLE = (239, 231, 220, 255)
INNER_EAR = (231, 185, 180, 255)
NOSE = (217, 140, 140, 255)
EYE = (46, 42, 40, 255)
EYE_SOFT = (96, 88, 84, 255)
PAW = (185, 178, 172, 255)
SHADOW = (0, 0, 0, 26)


def canvas() -> tuple[Image.Image, ImageDraw.ImageDraw]:
    img = Image.new("RGBA", (W * SS, H * SS), (0, 0, 0, 0))
    return img, ImageDraw.Draw(img)


def s(v: float) -> int:
    return int(round(v * SS))


def ellipse(d: ImageDraw.ImageDraw, cx, cy, rx, ry, fill):
    d.ellipse([s(cx - rx), s(cy - ry), s(cx + rx), s(cy + ry)], fill=fill)


def capsule(d: ImageDraw.ImageDraw, p0, p1, width, fill):
    """Thick round-capped line ("capsule")."""
    d.line([s(p0[0]), s(p0[1]), s(p1[0]), s(p1[1])], fill=fill, width=s(width))
    r = width / 2
    ellipse(d, p0[0], p0[1], r, r, fill)
    ellipse(d, p1[0], p1[1], r, r, fill)


def rounded_tri(d: ImageDraw.ImageDraw, pts, fill, r=10, tip_r=3):
    d.polygon([(s(x), s(y)) for x, y in pts], fill=fill)
    for i, (x, y) in enumerate(pts):
        rr = tip_r if i == 1 else r
        ellipse(d, x, y, rr, rr, fill)


def save(img: Image.Image, name: str):
    out = img.resize((W, H), Image.LANCZOS)
    path = os.path.join(OUT, name)
    out.save(path)
    print(f"  {name:22s} {out.size[0]}x{out.size[1]}")


def main() -> None:
    os.makedirs(OUT, exist_ok=True)
    print("generating layers:")

    # ---- shadow -------------------------------------------------------
    img, d = canvas()
    ellipse(d, 210, 414 + 8, 92, 15, (0, 0, 0, 1))  # placeholder above
    img, d = canvas()
    ellipse(d, 210, 414, 92, 14, SHADOW)
    save(img, "shadow.png")

    # ---- tail (3 segments, behind body) -------------------------------
    tail_pts = [((276, 334), (330, 312), 28),
                ((330, 312), (356, 268), 22),
                ((356, 268), (346, 226), 16)]
    for i, (p0, p1, w) in enumerate(tail_pts, start=1):
        img, d = canvas()
        capsule(d, p0, p1, w, FUR)
        # faint ring markings, one per segment, clipped to the capsule
        save(img, f"tail_0{i}.png")

    # ---- body ---------------------------------------------------------
    img, d = canvas()
    ellipse(d, 210, 306, 78, 90, FUR)          # torso
    ellipse(d, 152, 348, 46, 44, FUR)          # left haunch
    ellipse(d, 268, 348, 46, 44, FUR)          # right haunch
    ellipse(d, 210, 268, 62, 52, FUR)          # shoulders / neck base
    ellipse(d, 210, 300, 44, 62, MUZZLE)       # cream chest bib
    save(img, "body.png")

    # ---- paws (in front of body) --------------------------------------
    for name, cx in (("paw_fl", 182), ("paw_fr", 238)):
        img, d = canvas()
        ellipse(d, cx, 372, 24, 19, PAW)
        for k in (-8, 0, 8):                    # toe creases
            d.line([s(cx + k), s(376), s(cx + k), s(383)], fill=(150, 143, 137, 200), width=s(2))
        save(img, f"{name}.png")

    # ---- head ---------------------------------------------------------
    img, d = canvas()
    ellipse(d, 210, 190, 76, 72, FUR)          # skull
    ellipse(d, 152, 212, 40, 34, FUR)          # left cheek
    ellipse(d, 268, 212, 40, 34, FUR)          # right cheek
    ellipse(d, 210, 216, 44, 32, MUZZLE)       # muzzle patch
    d.polygon([(s(202), s(206)), (s(218), s(206)), (s(210), s(215))], fill=NOSE)
    save(img, "head.png")

    # ---- ears ---------------------------------------------------------
    img, d = canvas()
    rounded_tri(d, [(140, 172), (168, 86), (206, 162)], FUR, r=10, tip_r=0)
    rounded_tri(d, [(153, 160), (169, 110), (193, 155)], INNER_EAR, r=5, tip_r=2)
    save(img, "ear_l.png")
    img, d = canvas()
    rounded_tri(d, [(280, 172), (252, 86), (214, 162)], FUR, r=10, tip_r=0)
    rounded_tri(d, [(267, 160), (251, 110), (227, 155)], INNER_EAR, r=5, tip_r=2)
    save(img, "ear_r.png")

    # ---- eyes (open / closed) -----------------------------------------
    for side, cx in (("l", 182), ("r", 238)):
        img, d = canvas()
        ellipse(d, cx, 194, 13, 15, EYE)
        ellipse(d, cx - 4, 188, 4.5, 4.5, (255, 255, 255, 235))
        ellipse(d, cx + 5, 199, 2.2, 2.2, (255, 255, 255, 130))
        save(img, f"eye_{side}_open.png")

        img, d = canvas()
        d.arc([s(cx - 14), s(188), s(cx + 14), s(206)], 200, 340, fill=EYE_SOFT, width=s(4))
        save(img, f"eye_{side}_closed.png")

    # ---- mouth (idle / open) ------------------------------------------
    img, d = canvas()
    d.arc([s(200), s(212), s(210), s(224)], 350, 110, fill=EYE_SOFT, width=s(3))
    d.arc([s(210), s(212), s(220), s(224)], 70, 190, fill=EYE_SOFT, width=s(3))
    save(img, "mouth_idle.png")

    img, d = canvas()
    ellipse(d, 210, 224, 11, 13, (120, 78, 78, 255))
    ellipse(d, 210, 231, 6, 5, (222, 140, 145, 255))
    save(img, "mouth_open.png")

    # ---- manifest -----------------------------------------------------
    manifest = {
        "apiVersion": 1,
        "id": "grey",
        "name": "灰灰（占位猫）",
        "author": "yuandandan",
        "version": "0.1.0",
        "canvas": {"w": W, "h": H},
        "layers": [
            {"name": "shadow", "file": "art/shadow.png", "parent": None, "static": True},
            {"name": "tail_03", "file": "art/tail_03.png", "parent": "tail_02", "z": 1},
            {"name": "tail_02", "file": "art/tail_02.png", "parent": "tail_01", "z": 2},
            {"name": "tail_01", "file": "art/tail_01.png", "parent": "body", "z": 3},
            {"name": "body", "file": "art/body.png", "parent": None, "z": 4},
            {"name": "paw_fl", "file": "art/paw_fl.png", "parent": "body", "z": 5},
            {"name": "paw_fr", "file": "art/paw_fr.png", "parent": "body", "z": 6},
            {"name": "head", "file": "art/head.png", "parent": "body", "z": 7},
            {"name": "ear_l", "file": "art/ear_l.png", "parent": "head", "z": 8},
            {"name": "ear_r", "file": "art/ear_r.png", "parent": "head", "z": 9},
            {"name": "eye_l", "file": "art/eye_l_open.png", "parent": "head", "z": 10},
            {"name": "eye_r", "file": "art/eye_r_open.png", "parent": "head", "z": 11},
            {"name": "mouth", "file": "art/mouth_idle.png", "parent": "head", "z": 12},
        ],
        "slots": {
            "eye_l": {"open": "art/eye_l_open.png", "closed": "art/eye_l_closed.png"},
            "eye_r": {"open": "art/eye_r_open.png", "closed": "art/eye_r_closed.png"},
            "mouth": {"idle": "art/mouth_idle.png", "open": "art/mouth_open.png"},
        },
        "permissions": [],
    }
    with open(os.path.join(OUT, "..", "manifest.json"), "w", encoding="utf-8") as f:
        json.dump(manifest, f, ensure_ascii=False, indent=2)
    print("  manifest.json")


if __name__ == "__main__":
    main()
