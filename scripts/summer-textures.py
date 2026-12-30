"""Erzeugt die Sommerfassungen von Tanne und Bergpanorama aus den vorhandenen Winterbildern."""
from pathlib import Path

import numpy as np
from PIL import Image, ImageFilter

FOLDER = Path(__file__).resolve().parent.parent / "public" / "test"


def smooth(x, a, b):
    t = np.clip((x - a) / (b - a), 0, 1)
    return t * t * (3 - 2 * t)


def pine():
    image = np.asarray(Image.open(FOLDER / "pine.webp").convert("RGBA")).astype(float) / 255
    rgb, alpha = image[..., :3], image[..., 3:]
    light = rgb.mean(axis=2, keepdims=True)
    warm = rgb[..., :1] - rgb[..., 2:3]
    snow = smooth(light, 0.30, 0.52) * (1 - smooth(warm, 0.03, 0.12))
    # Schnee wird zu hellen Nadeln, seine Schattierung bleibt als Struktur erhalten.
    needles = np.array([0.30, 0.43, 0.19]) * (0.35 + 0.75 * light**1.4)
    dark = rgb * np.array([1.0, 1.18, 0.82])
    out = dark * (1 - snow) + needles * snow
    result = np.concatenate([np.clip(out, 0, 1), alpha], axis=2)
    small = Image.fromarray((result * 255).astype("uint8")).resize((444, 888), Image.LANCZOS)
    small.save(FOLDER / "pine-summer.webp", quality=84, method=6)


def alps():
    source = Image.open(FOLDER / "alps.webp").convert("RGB")
    rgb = np.asarray(source).astype(float) / 255
    height, width, _ = rgb.shape
    light = rgb.mean(axis=2)
    # Skyline: von oben gesehen die erste Zeile mit deutlicher Struktur. Wolken sind weich, Felsen nicht.
    grey = np.asarray(source.convert("L").filter(ImageFilter.GaussianBlur(1))).astype(float) / 255
    edges = np.abs(np.diff(grey, axis=0, prepend=grey[:1])) + np.abs(np.diff(grey, axis=1, prepend=grey[:, :1]))
    dense = np.asarray(
        Image.fromarray((np.clip(edges * 8, 0, 1) * 255).astype("uint8")).filter(ImageFilter.BoxBlur(3))
    ) / 255
    start = int(height * 0.22)
    skyline = start + np.argmax(dense[start:] > 0.26, axis=0)
    window = 9
    padded = np.pad(skyline, window, mode="edge")
    skyline = np.array([np.median(padded[i : i + 2 * window + 1]) for i in range(width)])
    rows = np.arange(height)[:, None]
    mountain = smooth(rows - skyline[None, :], -1, 3)[..., None]
    level = (rows / height)[..., None] + 0.05 * (light[..., None] - 0.5)
    green = smooth(level, 0.40, 0.56)
    tone = light[..., None]
    rock = np.array([0.66, 0.65, 0.62]) * (0.30 + 0.85 * tone)
    meadow = np.array([0.36, 0.50, 0.25]) * (0.45 + 0.85 * tone)
    forest = np.array([0.17, 0.27, 0.16]) * (0.55 + 1.0 * tone)
    wooded = smooth(level, 0.60, 0.74)
    land = rock * (1 - green) + (meadow * (1 - wooded) + forest * wooded) * green
    haze = np.array([0.66, 0.77, 0.87])
    land = land * 0.80 + haze * 0.20
    ground = smooth(rows / height, 0.945, 0.955)[..., None] * np.ones_like(tone)
    land = land * (1 - ground) + np.array([0.36, 0.47, 0.24]) * ground
    out = rgb * (1 - mountain) + land * mountain
    Image.fromarray((np.clip(out, 0, 1) * 255).astype("uint8")).save(
        FOLDER / "alps-summer.webp", quality=82, method=6
    )


pine()
alps()
