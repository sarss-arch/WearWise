"""Implementasi STUB untuk fungsi kontrak ml/ (Kontrak bagian 3).

Hasilnya deterministik (foto yang sama -> hasil yang sama) dan bentuknya
persis seperti kontrak, tapi BUKAN hasil model AI. Bagian warna dominan dan
anchors sudah memakai perhitungan sederhana yang nyata.
"""

from __future__ import annotations

import colorsys
import hashlib
from pathlib import Path

from PIL import Image, ImageChops, ImageDraw, ImageFilter, ImageOps

from . import labels

MODEL_VERSIONS = {
    "wardrobe": "stub-0.1",
    "body": "stub-0.1",
    "undertone": "stub-0.1",
    "scorer": "stub-0.1",
    "tryon": "stub-0.1",
}

# Nama warna Indonesia untuk tampilan (hex referensi -> nama).
_COLOR_NAMES = {
    "#000000": "hitam", "#ffffff": "putih", "#808080": "abu-abu", "#c0c0c0": "abu muda",
    "#000080": "navy", "#1e40af": "biru", "#60a5fa": "biru muda", "#dc2626": "merah",
    "#7f1d1d": "marun", "#f472b6": "pink", "#f97316": "oranye", "#facc15": "kuning",
    "#16a34a": "hijau", "#3f6212": "hijau army", "#14b8a6": "tosca", "#7c3aed": "ungu",
    "#a16207": "cokelat", "#d6c3a5": "krem", "#f5f5dc": "beige",
    # nada umum pakaian (denim, dongker, abu tua) agar biru gelap tidak terbaca hijau army
    "#3b5b7d": "biru denim", "#1f2a44": "biru dongker", "#6b7f99": "biru keabuan",
    "#4b5563": "abu tua", "#5c4033": "cokelat tua",
    "#b0c4de": "biru muda", "#a7c7e7": "biru muda", "#cbd3e3": "biru muda",  # biru pastel
    "#c8d8c0": "hijau mint", "#b5c4a8": "hijau sage",  # hijau pastel
}
_NEUTRALS = ["#000000", "#ffffff", "#808080", "#c0c0c0", "#4b5563"]


def _seed(image: Image.Image, salt: str) -> int:
    small = image.convert("RGB").resize((32, 32))
    return int(hashlib.sha256(small.tobytes() + salt.encode()).hexdigest(), 16)


def _pick(options: list[str], seed: int) -> str:
    return options[seed % len(options)]


def _hex(rgb: tuple[int, int, int]) -> str:
    return "#{:02x}{:02x}{:02x}".format(*rgb)


def _color_name(rgb: tuple[int, int, int]) -> str:
    def dist(h: str) -> float:
        # "redmean": jarak RGB berbobot yang lebih mirip persepsi mata
        r, g, b = int(h[1:3], 16), int(h[3:5], 16), int(h[5:7], 16)
        rm = (r + rgb[0]) / 2
        dr, dg, db = r - rgb[0], g - rgb[1], b - rgb[2]
        return (2 + rm / 256) * dr * dr + 4 * dg * dg + (2 + (255 - rm) / 256) * db * db
    hi, lo = max(rgb), min(rgb)
    saturation = (hi - lo) / hi if hi else 0.0
    # Warna hampir netral (abu/hitam/putih) jangan dipaksa jadi biru/hijau
    pool = _NEUTRALS if saturation < 0.065 else _COLOR_NAMES
    return _COLOR_NAMES[min(pool, key=dist)]


def _foreground_mask(image: Image.Image, tol: int = 10) -> Image.Image:
    """Mask pakaian (255) vs latar (0).

    Latar = piksel yang warnanya mirip tepi foto DAN tersambung ke tepi foto
    (flood fill). Jadi bagian pakaian berwarna putih/krem di tengah foto tidak
    ikut terhapus seperti cara lama (ambang terang saja).
    """
    image = image.convert("RGB")
    W, H = image.size
    scale = min(1.0, 512 / max(W, H))
    small = image.resize((max(1, int(W * scale)), max(1, int(H * scale)))) if scale < 1 else image
    w, h = small.size
    # Warna latar = median piksel tepi
    border = [small.getpixel((x, y)) for x in range(0, w, 2) for y in (0, h - 1)]
    border += [small.getpixel((x, y)) for y in range(0, h, 2) for x in (0, w - 1)]
    bg = tuple(sorted(c[i] for c in border)[len(border) // 2] for i in range(3))
    r, g, b = ImageChops.difference(small, Image.new("RGB", small.size, bg)).split()
    diff = ImageChops.lighter(ImageChops.lighter(r, g), b)
    cand = diff.point(lambda v: 255 if v < tol else 0)  # mirip latar
    framed = Image.new("L", (w + 2, h + 2), 255)
    framed.paste(cand, (1, 1))
    ImageDraw.floodfill(framed, (0, 0), 128)  # isi latar yang tersambung ke tepi
    mask = framed.crop((1, 1, w + 1, h + 1)).point(lambda v: 0 if v == 128 else 255)
    mask = mask.filter(ImageFilter.MedianFilter(3))
    share = sum(1 for v in mask.getdata() if v) / (w * h)
    if not 0.03 < share < 0.97:  # latar ramai/tidak jelas: kembali ke cara lama
        mask = ImageOps.grayscale(small).point(lambda v: 255 if v < 235 else 0)
    return mask.resize((W, H)) if scale < 1 else mask


def _dominant_colors(image: Image.Image, k: int = 3) -> list[dict]:
    rgb = image.convert("RGB").resize((96, 96))
    mask = _foreground_mask(rgb)
    pixels = [p for p, m in zip(rgb.getdata(), mask.getdata()) if m] or list(rgb.getdata())
    sample = Image.new("RGB", (len(pixels), 1))
    sample.putdata(pixels)
    quant = sample.quantize(colors=k, method=Image.Quantize.MEDIANCUT)
    palette = quant.getpalette()[: k * 3]
    counts = sorted(quant.getcolors(), reverse=True)
    total = sum(c for c, _ in counts) or 1
    out = []
    for count, idx in counts[:k]:
        color = tuple(palette[idx * 3: idx * 3 + 3])
        out.append({"hex": _hex(color), "name": _color_name(color), "share": round(count / total, 3)})
    return out


def _anchors(image: Image.Image) -> dict:
    """Titik bahu & pinggang (x, y dalam piksel) dari bounding box pakaian."""
    box = _foreground_mask(image.convert("RGB")).getbbox() or (0, 0, image.width, image.height)
    x0, y0, x1, y1 = box
    w, h = x1 - x0, y1 - y0
    return {
        "shoulder_l": [x0 + int(0.15 * w), y0 + int(0.08 * h)],
        "shoulder_r": [x0 + int(0.85 * w), y0 + int(0.08 * h)],
        "waist_l": [x0 + int(0.2 * w), y0 + int(0.75 * h)],
        "waist_r": [x0 + int(0.8 * w), y0 + int(0.75 * h)],
    }


# ---------------------------------------------------------------- scan_garment
def scan_garment(image: Image.Image) -> dict:
    """Foto pakaian -> kategori, atribut, warna, gambar tanpa latar, anchors."""
    seed = _seed(image, "garment")
    order = sorted(labels.CATEGORY, key=lambda c: hashlib.md5(f"{seed}{c}".encode()).hexdigest())
    category = order[0]
    probs = [0.82, 0.11, 0.04]
    top3 = [{"label": c, "prob": p} for c, p in zip(order[:3], probs)]
    neckline = None if labels.garment_slot(category) == "bottom" else _pick(labels.NECKLINE, seed >> 8)
    no_bg = image.convert("RGBA")
    no_bg.putalpha(_foreground_mask(image.convert("RGB")))
    return {
        "category": category,
        "category_top3": top3,
        "style": _pick(labels.STYLE, seed >> 4),
        "pattern": _pick(labels.PATTERN, seed >> 12),
        "silhouette": _pick(labels.SILHOUETTE, seed >> 16),
        "neckline": neckline,
        "colors": _dominant_colors(image),
        "anchors": _anchors(image),
        "confidence": {"category": probs[0], "style": 0.7, "pattern": 0.7, "silhouette": 0.6, "neckline": 0.6},
        "image_no_bg": no_bg,
        "model_version": MODEL_VERSIONS["wardrobe"],
    }


# ---------------------------------------------------------------- analyze_body
def analyze_body(image: Image.Image, height_cm: int) -> dict:
    """Foto seluruh badan -> bentuk tubuh. retake=True jika foto kurang layak."""
    too_small = min(image.size) < 256
    seed = _seed(image, f"body{height_cm}")
    shape = _pick(labels.BODY_SHAPE, seed)
    conf = 0.45 if too_small else 0.78
    rest = (1 - conf) / (len(labels.BODY_SHAPE) - 1)
    probs = {s: round(conf if s == shape else rest, 3) for s in labels.BODY_SHAPE}
    return {
        "body_shape": shape,
        "confidence": conf,
        "probabilities": probs,
        "measurements": {"shoulder_cm": 40.0, "waist_cm": 72.0, "hip_cm": 95.0},
        "retake": conf < labels.RETAKE_THRESHOLD,
        "model_version": MODEL_VERSIONS["body"],
    }


# ---------------------------------------------------------------- analyze_undertone
def analyze_undertone(image: Image.Image) -> dict:
    """Foto wajah -> warm/neutral/cool dari rata-rata warna area tengah."""
    rgb = image.convert("RGB")
    w, h = rgb.size
    center = rgb.crop((int(w * 0.3), int(h * 0.35), int(w * 0.7), int(h * 0.65))).resize((1, 1))
    r, g, b = center.getpixel((0, 0))
    hue = colorsys.rgb_to_hsv(r / 255, g / 255, b / 255)[0] * 360
    undertone = "warm" if 15 <= hue <= 45 else ("cool" if hue < 10 or hue > 330 else "neutral")
    conf = 0.45 if min(rgb.size) < 128 else 0.7
    return {
        "undertone": undertone,
        "confidence": conf,
        "lab": {"r": r, "g": g, "b": b, "hue": round(hue, 1)},
        "retake": conf < labels.RETAKE_THRESHOLD,
        "model_version": MODEL_VERSIONS["undertone"],
    }


# ---------------------------------------------------------------- score_outfit
_BODY_GOOD = {
    "hourglass": {"silhouette": {"pas_badan"}, "neckline": {"v"}},
    "pear": {"silhouette": {"a_line"}, "neckline": {"kerah", "sabrina"}},
    "rectangle": {"silhouette": {"peplum", "pas_badan"}, "neckline": {"v", "bulat"}},
    "apple": {"silhouette": {"a_line", "lurus"}, "neckline": {"v"}},
    "inverted_triangle": {"silhouette": {"a_line", "longgar"}, "neckline": {"v"}},
}
_BODY_BAD = {
    "hourglass": {"longgar"}, "pear": {"pas_badan"}, "rectangle": {"lurus"},
    "apple": {"pas_badan"}, "inverted_triangle": {"peplum"},
}


def _hue(hex_color: str) -> tuple[float, float, float]:
    r, g, b = (int(hex_color[i:i + 2], 16) / 255 for i in (1, 3, 5))
    return colorsys.rgb_to_hsv(r, g, b)


def score_outfit(top: dict, bottom: dict | None, profile: dict) -> dict:
    """Skor 0-100 = rata-rata (tubuh, undertone, warna) + alasan."""
    items = [top] + ([bottom] if bottom else [])
    shape = profile["body_shape"]

    body = 70.0
    for it in items:
        if it.get("silhouette") in _BODY_GOOD[shape]["silhouette"]:
            body += 12
        if it.get("silhouette") in _BODY_BAD[shape]:
            body -= 20
        if it.get("neckline") in _BODY_GOOD[shape]["neckline"]:
            body += 8
    body = max(0.0, min(100.0, body))

    main_colors = [it["colors"][0]["hex"] for it in items if it.get("colors")]
    warm_hits = sum(1 for c in main_colors if (h := _hue(c))[1] > 0.2 and (h[0] * 360 < 70 or h[0] * 360 > 330))
    cool_hits = sum(1 for c in main_colors if (h := _hue(c))[1] > 0.2 and 170 < h[0] * 360 < 300)
    neutral = len(main_colors) - warm_hits - cool_hits
    tone = profile["undertone"]
    match = {"warm": warm_hits, "cool": cool_hits, "neutral": neutral}[tone]
    clash = {"warm": cool_hits, "cool": warm_hits, "neutral": 0}[tone]
    undertone = max(0.0, min(100.0, 70 + 15 * match - 20 * clash + 5 * neutral))

    color = 80.0
    if len(main_colors) == 2:
        (h1, s1, _), (h2, s2, _) = _hue(main_colors[0]), _hue(main_colors[1])
        diff = abs(h1 - h2) * 360
        diff = min(diff, 360 - diff)
        if s1 < 0.15 or s2 < 0.15:
            color = 85.0          # salah satu netral -> aman
        elif diff < 30 or 150 < diff < 210:
            color = 90.0          # analog / komplementer
        else:
            color = 55.0
        if top.get("pattern") != "polos" and bottom and bottom.get("pattern") != "polos":
            color -= 25

    comps = {"body": round(body), "undertone": round(undertone), "color": round(color)}
    score = round(sum(comps.values()) / 3, 1)
    names = {"body": "bentuk tubuh", "undertone": "undertone", "color": "paduan warna"}
    best = max(comps, key=comps.get)
    reasons = [f"Kekuatan utama outfit ini ada di {names[best]} ({comps[best]})."]
    for k, v in comps.items():
        if v < 50:
            reasons.append(f"Catatan: nilai {names[k]} rendah ({v}); coba ganti salah satu item.")
    return {"score": score, "components": comps, "reasons": reasons, "scorer_version": MODEL_VERSIONS["scorer"]}


# ---------------------------------------------------------------- run_tryon
def run_tryon(person_path: str | Path, garments: list[dict], out_path: str | Path) -> dict:
    """Stub try-on: tempel gambar pakaian di atas foto orang. Hanya untuk worker."""
    person = Image.open(person_path).convert("RGBA")
    W, H = person.size
    for g in garments:
        cloth = Image.open(g["path"]).convert("RGBA")
        slot = labels.garment_slot(g["category"])
        box_h = int(H * (0.55 if slot == "one_piece" else 0.32))
        cloth.thumbnail((int(W * 0.5), box_h))
        top = int(H * (0.55 if slot == "bottom" else 0.22))
        person.alpha_composite(cloth, ((W - cloth.width) // 2, top))
    person.convert("RGB").save(out_path, "JPEG", quality=90)
    return {"path": str(out_path), "model": "stub"}
