"""Modul 4: Mesin skor & rekomendasi outfit WearWise v3.

Mengimplementasikan logika `scoring_engine.py` dari
`notebooks/4_Recommender_Scoring_and_Tuning_v3.ipynb` dengan tetap menjaga
kontrak pemanggilan dan struktur `dict` kembalian `stub.py`:
- Mendukung item pakaian dengan format kontrak (`colors: [{"hex", "name", "share"}]`)
  maupun format notebook (`dominant_lab`, `hex_color`).
- Mendukung `bottom=None` (untuk kategori terusan / one-piece).
- Mendukung parameter opsional `occasion` (`kasual`, `formal`, `sporty`, `semua`).
"""

from __future__ import annotations

import hashlib
import random

import numpy as np

from . import labels
from .body import rgb_to_lab

SCORER_VERSION = "wearwise-v3"

BAWAHAN = set(labels.BOTTOM_CATEGORIES)

BODY_RULES = {
    "hourglass": {
        "good_sil": {"pas_badan", "peplum"},
        "good_neck": {"v"},
        "bad_sil": {"longgar", "oversized"},
        "bad_neck": set(),
    },
    "pear": {
        "good_sil": {"a_line"},
        "good_neck": {"sabrina", "kerah"},
        "bad_sil": {"pas_badan"},
        "bad_neck": set(),
    },
    "rectangle": {
        "good_sil": {"peplum"},
        "good_neck": set(),
        "bad_sil": {"lurus"},
        "bad_neck": set(),
    },
    "apple": {
        "good_sil": {"a_line", "lurus"},
        "good_neck": {"v"},
        "bad_sil": {"pas_badan"},
        "bad_neck": set(),
    },
    "inverted_triangle": {
        "good_sil": {"a_line", "longgar", "oversized"},
        "good_neck": {"v"},
        "bad_sil": set(),
        "bad_neck": {"sabrina"},
    },
}

TEMPLATES_HIGH = {
    "body": [
        "Potongan {siluet} pada {kategori} ini membantu proporsi tubuh {bentuk_tubuh} terlihat lebih seimbang.",
        "Siluet {siluet} sangat mendukung karakter bentuk tubuh {bentuk_tubuh} kamu.",
        "Model {kategori} dengan potongan {siluet} cocok menonjolkan proporsi {bentuk_tubuh}.",
        "Garis potongan {siluet} memberi efek visual proporsional untuk tipe tubuh {bentuk_tubuh}.",
    ],
    "undertone": [
        "Warna {warna} pada {kategori} ini serasi dengan undertone {undertone} kamu.",
        "Nuansa {warna} mampu membuat kulit dengan undertone {undertone} tampak lebih cerah.",
        "Pilihan warna {warna} sangat cocok untuk karakter kulit {undertone}.",
        "Tona warna {warna} menyatu natural dengan undertone {undertone} kamu.",
    ],
    "color": [
        "Kombinasi warna {warna} menyatu harmonis dengan pakaian pasangan di lemarimu.",
        "Warna {warna} mudah dipadukan dengan koleksi outfit lain yang kamu miliki.",
        "Perpaduan warna dan motif {pola} outfit ini memberikan tampilan yang seimbang dan rapi.",
        "Kontras warna antar-item pada outfit ini terlihat selaras dan tidak bertabrakan.",
    ],
    "occasion": [
        "Gaya {gaya} pada outfit ini pas untuk acara {occasion}.",
        "Padu padan ini selaras dengan nuansa {occasion} yang kamu pilih.",
    ],
}

TEMPLATES_LOW = {
    "body": [
        "Potongan {siluet} kurang optimal untuk bentuk tubuh {bentuk_tubuh}; pertimbangkan model lain yang lebih seimbang.",
        "Siluet {siluet} cenderung kurang menonjolkan kelebihan proporsi {bentuk_tubuh}.",
    ],
    "undertone": [
        "Warna {warna} kurang menonjolkan undertone {undertone} kamu; coba nuansa yang lebih sesuai.",
        "Tona {warna} berisiko membuat kulit {undertone} tampak sedikit kusam.",
    ],
    "color": [
        "Motif {pola} atau warna {warna} kurang serasi dengan pakaian pasangan; coba padukan dengan item polos netral.",
        "Paduan warna dan motif pada outfit ini terasa kurang menyatu; item netral bisa jadi alternatif aman.",
    ],
    "occasion": [
        "Gaya {gaya} pada item ini kurang sesuai untuk acara {occasion}.",
    ],
}


def _hex_to_cv2_lab(hex_color: str) -> list[float]:
    """Konversi hex `#rrggbb` ke skala CIELAB 8-bit OpenCV ([0..255], netral a=b=128)."""
    h = hex_color.strip().lstrip("#")
    if len(h) != 6:
        return [128.0, 128.0, 128.0]
    rgb = np.array([int(h[0:2], 16), int(h[2:4], 16), int(h[4:6], 16)], dtype=np.float64)
    L, a, b = rgb_to_lab(rgb)
    return [
        float(np.clip(L * 255.0 / 100.0, 0.0, 255.0)),
        float(np.clip(a + 128.0, 0.0, 255.0)),
        float(np.clip(b + 128.0, 0.0, 255.0)),
    ]


def _item_dominant_lab(item: dict) -> list[float]:
    """Ambil nilai dominant_lab skala OpenCV 8-bit dari format notebook maupun kontrak API."""
    if item.get("dominant_lab") is not None:
        return [float(v) for v in item["dominant_lab"]]
    colors = item.get("colors") or []
    if colors and isinstance(colors[0], dict) and colors[0].get("hex"):
        return _hex_to_cv2_lab(str(colors[0]["hex"]))
    if item.get("hex_color"):
        return _hex_to_cv2_lab(str(item["hex_color"]))
    return [128.0, 128.0, 128.0]


def _item_color_label(item: dict) -> str:
    colors = item.get("colors") or []
    if colors and isinstance(colors[0], dict):
        if colors[0].get("name"):
            return str(colors[0]["name"])
        if colors[0].get("hex"):
            return str(colors[0]["hex"])
    if item.get("hex_color"):
        return str(item["hex_color"])
    return "ini"


def _deterministic_seed(top: dict, bottom: dict | None, profile: dict, occasion: str | None) -> int:
    key = "|".join(
        [
            str(profile.get("body_shape", "")),
            str(profile.get("undertone", "")),
            str(top.get("category", "")),
            str(top.get("silhouette", "")),
            str(top.get("pattern", "")),
            _item_color_label(top),
            str(bottom.get("category", "")) if bottom else "none",
            _item_color_label(bottom) if bottom else "none",
            str(occasion or ""),
        ]
    )
    return int(hashlib.sha256(key.encode("utf-8")).hexdigest()[:16], 16)


def score_body_item(body_shape: str, item: dict) -> float:
    rules = BODY_RULES.get(str(body_shape).lower(), {})
    s = 65.0
    sil = str(item.get("silhouette") or "lurus").lower()
    neck = str(item.get("neckline") or "").lower()
    if sil in rules.get("good_sil", set()):
        s += 20.0
    if neck in rules.get("good_neck", set()):
        s += 15.0
    if sil in rules.get("bad_sil", set()):
        s -= 30.0
    if neck in rules.get("bad_neck", set()):
        s -= 20.0
    return float(np.clip(s, 0.0, 100.0))


def score_undertone_item(undertone: str, dom_lab: list[float]) -> float:
    _, a, b = dom_lab
    if abs(a - 128.0) < 10.0 and abs(b - 128.0) < 10.0:
        return 85.0
    u = str(undertone).lower()
    is_warm = (b > 132.0) or (a > 135.0)
    if "warm" in u or "hangat" in u:
        return 92.0 if is_warm else 52.0
    if "cool" in u or "dingin" in u:
        return 92.0 if not is_warm else 52.0
    return 82.0


def score_harmony(top: dict, bottom: dict | None = None) -> float:
    top_lab = _item_dominant_lab(top)
    if bottom is None:
        _, a, b = top_lab
        return 85.0 if (abs(a - 128.0) < 10.0 and abs(b - 128.0) < 10.0) else 78.0
    bot_lab = _item_dominant_lab(bottom)
    dist = float(np.linalg.norm(np.array(top_lab, dtype=np.float64) - np.array(bot_lab, dtype=np.float64)))
    s = 88.0 if (dist < 45.0 or (70.0 <= dist <= 125.0)) else 58.0
    if (
        str(top.get("pattern") or "polos").lower() != "polos"
        and str(bottom.get("pattern") or "polos").lower() != "polos"
    ):
        s -= 20.0
    return float(np.clip(s, 0.0, 100.0))


def score_occasion(top: dict, bottom: dict | None = None, occasion: str = "semua") -> float:
    occ = str(occasion or "semua").lower()
    if occ in {"semua", "all", ""}:
        return 85.0
    st = str(top.get("style") or "kasual").lower()
    sb = str(bottom.get("style") or occ).lower() if bottom else occ
    if st == occ and sb == occ:
        return 95.0
    if st == occ or sb == occ:
        return 75.0
    if {st, sb} & {"sporty"} and occ == "formal":
        return 40.0
    return 55.0


def score_outfit(
    top: dict,
    bottom: dict | None,
    profile: dict,
    occasion: str | None = None,
    weights: tuple[float, ...] | None = None,
    seed: int | None = None,
) -> dict:
    """Skor 0-100 berdasarkan kesesuaian bentuk tubuh, undertone, paduan warna (+ opsional occasion)."""
    rng = random.Random(
        _deterministic_seed(top, bottom, profile, occasion) if seed is None else seed
    )
    bs = str(profile.get("body_shape", "rectangle")).lower()
    ut = str(profile.get("undertone", "neutral")).lower()

    top_lab = _item_dominant_lab(top)
    if bottom is not None:
        bot_lab = _item_dominant_lab(bottom)
        s_body = round((score_body_item(bs, top) + score_body_item(bs, bottom)) / 2.0, 1)
        s_under = round(
            (score_undertone_item(ut, top_lab) + score_undertone_item(ut, bot_lab)) / 2.0, 1
        )
    else:
        s_body = round(score_body_item(bs, top), 1)
        s_under = round(score_undertone_item(ut, top_lab), 1)

    s_col = round(score_harmony(top, bottom), 1)

    use_occasion = occasion is not None and str(occasion).lower() not in {"semua", "all", ""}
    if use_occasion:
        s_occ = round(score_occasion(top, bottom, str(occasion)), 1)
        wb, wu, wc, wo = weights if (weights and len(weights) == 4) else (0.30, 0.25, 0.25, 0.20)
        total = round(wb * s_body + wu * s_under + wc * s_col + wo * s_occ, 1)
        eval_comp = {"body": s_body, "undertone": s_under, "color": s_col, "occasion": s_occ}
    else:
        if weights and len(weights) >= 3:
            w_sum = sum(weights[:3]) or 1.0
            wb, wu, wc = weights[0] / w_sum, weights[1] / w_sum, weights[2] / w_sum
        else:
            # Proporsional terhadap bobot NB4 (0.30, 0.25, 0.25)
            wb, wu, wc = 0.375, 0.3125, 0.3125
        total = round(wb * s_body + wu * s_under + wc * s_col, 1)
        eval_comp = {"body": s_body, "undertone": s_under, "color": s_col}

    # Kontrak API (`stub.py` & `schemas.Components`) memakai tepat 3 komponen: body, undertone, color
    comp = {"body": s_body, "undertone": s_under, "color": s_col}

    best_k = max(eval_comp, key=eval_comp.get)
    fmt = {
        "siluet": (top.get("silhouette") or "lurus").replace("_", " "),
        "kategori": (top.get("category") or "pakaian").replace("_", " "),
        "bentuk_tubuh": bs,
        "warna": _item_color_label(top),
        "undertone": ut,
        "pola": top.get("pattern") or "polos",
        "gaya": top.get("style") or "kasual",
        "occasion": occasion or "semua",
    }
    reasons = [rng.choice(TEMPLATES_HIGH[best_k]).format(**fmt)]
    for k, v in eval_comp.items():
        if v < 55.0:
            reasons.append(rng.choice(TEMPLATES_LOW[k]).format(**fmt))

    return {
        "score": float(np.clip(total, 0.0, 100.0)),
        "components": comp,
        "reasons": reasons,
        "scorer_version": SCORER_VERSION,
    }


def recommend_from_wardrobe(
    items: list[dict], profile: dict, occasion: str | None = None, top_k: int = 5
) -> list[dict]:
    """Ranking kombinasi atasan x bawahan + terusan dari daftar pakaian di lemari."""
    tops = [i for i in items if labels.garment_slot(i["category"]) == "top"]
    bots = [i for i in items if labels.garment_slot(i["category"]) == "bottom"]
    singles = [i for i in items if labels.garment_slot(i["category"]) == "one_piece"]

    ranked: list[dict] = []
    for t in tops:
        for b in bots:
            res = score_outfit(t, b, profile, occasion=occasion)
            ranked.append({"top": t, "bottom": b, **res})
    for s in singles:
        res = score_outfit(s, None, profile, occasion=occasion)
        ranked.append({"top": s, "bottom": None, **res})

    ranked.sort(key=lambda x: x["score"], reverse=True)
    return ranked[:top_k]
