"""Unit & contract tests untuk paket `pasin_ml` (Modul 1, 2, 4)."""

from __future__ import annotations

import numpy as np
import pytest
from PIL import Image, ImageDraw

import pasin_ml
from pasin_ml import (
    MODEL_VERSIONS,
    analyze_body,
    analyze_undertone,
    labels,
    run_tryon,
    scan_garment,
    score_outfit,
    stub,
)
from pasin_ml.body import fitur_siluet, label_ffit
from pasin_ml.recommender import recommend_from_wardrobe


def _solid(color=(120, 80, 160), size=(400, 400)) -> Image.Image:
    return Image.new("RGB", size, color)


def _draw_silhouette(
    shoulder_w: int,
    chest_w: int,
    waist_w: int,
    hip_w: int,
    size: tuple[int, int] = (400, 600),
) -> Image.Image:
    """Gambar siluet tubuh di atas latar putih untuk menguji ekstraksi fitur NB2."""
    w, h = size
    img = Image.new("RGB", (w, h), (255, 255, 255))
    draw = ImageDraw.Draw(img)
    cx = w // 2
    top, bot = 50, 550
    H = bot - top

    # Kepala
    draw.ellipse((cx - 28, top, cx + 28, top + int(0.14 * H)), fill=(40, 40, 60))

    # Profil lebar tiap segmen tinggi tubuh (bahu -> dada -> pinggang -> pinggul -> kaki)
    bands = [
        (0.15, 0.23, shoulder_w),
        (0.23, 0.31, chest_w),
        (0.31, 0.45, waist_w),
        (0.45, 0.56, hip_w),
        (0.56, 1.00, max(40, int(hip_w * 0.65))),
    ]
    for a, b, bw in bands:
        y0, y1 = top + int(a * H), top + int(b * H)
        draw.rectangle((cx - bw // 2, y0, cx + bw // 2, y1), fill=(40, 40, 60))
    return img


def test_exports_and_model_versions():
    assert set(MODEL_VERSIONS) == {"wardrobe", "body", "undertone", "scorer", "tryon"}
    assert MODEL_VERSIONS["tryon"] == stub.MODEL_VERSIONS["tryon"]
    assert MODEL_VERSIONS["wardrobe"] != stub.MODEL_VERSIONS["wardrobe"]
    assert MODEL_VERSIONS["body"] != stub.MODEL_VERSIONS["body"]
    assert MODEL_VERSIONS["undertone"] != stub.MODEL_VERSIONS["undertone"]
    assert MODEL_VERSIONS["scorer"] != stub.MODEL_VERSIONS["scorer"]
    assert run_tryon is stub.run_tryon
    assert pasin_ml.labels is labels


def test_scan_garment_contract_and_onnx_inference():
    # Gambar t-shirt sintetis di latar putih
    img = Image.new("RGB", (320, 320), (255, 255, 255))
    draw = ImageDraw.Draw(img)
    draw.rectangle((90, 70, 230, 260), fill=(30, 60, 150))
    draw.rectangle((45, 70, 95, 145), fill=(30, 60, 150))
    draw.rectangle((225, 70, 275, 145), fill=(30, 60, 150))

    stub_out = stub.scan_garment(img)
    real_out = scan_garment(img)

    # Kontrak key harus identik persis dengan stub.py
    assert set(real_out.keys()) == set(stub_out.keys())
    assert real_out["category"] in labels.CATEGORY
    assert len(real_out["category_top3"]) == 3
    probs = [item["prob"] for item in real_out["category_top3"]]
    assert probs == sorted(probs, reverse=True)
    for item in real_out["category_top3"]:
        assert item["label"] in labels.CATEGORY
        assert 0.0 <= item["prob"] <= 1.0

    assert real_out["style"] in labels.STYLE
    assert real_out["pattern"] in labels.PATTERN
    assert real_out["silhouette"] in labels.SILHOUETTE
    if labels.garment_slot(real_out["category"]) == "bottom":
        assert real_out["neckline"] is None
    else:
        assert real_out["neckline"] in labels.NECKLINE

    assert real_out["colors"] and all(
        set(c) == {"hex", "name", "share"} for c in real_out["colors"]
    )
    assert set(real_out["anchors"]) == {"shoulder_l", "shoulder_r", "waist_l", "waist_r"}
    assert all(isinstance(v, list) and len(v) == 2 for v in real_out["anchors"].values())
    assert set(real_out["confidence"]) == {"category", "style", "pattern", "silhouette", "neckline"}
    assert all(0.0 <= float(v) <= 1.0 for v in real_out["confidence"].values())
    assert isinstance(real_out["image_no_bg"], Image.Image)
    assert real_out["image_no_bg"].mode == "RGBA"
    assert real_out["model_version"] == MODEL_VERSIONS["wardrobe"] == "efficientnet-b0-v2"


def test_scan_garment_missing_onnx_fallback_and_strict_mode(tmp_path, monkeypatch):
    img = _solid((60, 90, 180), size=(256, 256))
    missing = tmp_path / "does_not_exist.onnx"

    # 1. Tanpa PASIN_REQUIRE_ONNX=1 -> fallback otomatis ke stub.scan_garment
    monkeypatch.delenv("PASIN_REQUIRE_ONNX", raising=False)
    monkeypatch.setenv("PASIN_WARDROBE_ONNX", str(missing))

    fallback_out = scan_garment(img)
    stub_out = stub.scan_garment(img)

    assert set(fallback_out.keys()) == set(stub_out.keys())
    assert fallback_out["model_version"] == stub.MODEL_VERSIONS["wardrobe"]
    assert fallback_out["category"] == stub_out["category"]
    assert fallback_out["category_top3"] == stub_out["category_top3"]
    assert fallback_out["style"] == stub_out["style"]
    assert fallback_out["pattern"] == stub_out["pattern"]
    assert fallback_out["silhouette"] == stub_out["silhouette"]
    assert fallback_out["neckline"] == stub_out["neckline"]

    # 2. Dengan PASIN_REQUIRE_ONNX=1 -> tetap melempar FileNotFoundError
    monkeypatch.setenv("PASIN_REQUIRE_ONNX", "1")
    with pytest.raises(FileNotFoundError):
        scan_garment(img)


def test_analyze_body_contract_and_ffit_shapes():
    # 1. Kontrak terhadap stub pada gambar ukuran standar
    solid_body = _solid((120, 80, 160), size=(600, 1000))
    stub_out = stub.analyze_body(solid_body, 165)
    real_out = analyze_body(solid_body, 165)

    assert set(real_out.keys()) == set(stub_out.keys())
    assert real_out["body_shape"] in labels.BODY_SHAPE
    assert set(real_out["probabilities"]) == set(labels.BODY_SHAPE)
    assert pytest.approx(sum(real_out["probabilities"].values()), abs=0.02) == 1.0
    assert set(real_out["measurements"]) == {"shoulder_cm", "waist_cm", "hip_cm"}
    assert all(isinstance(v, float) and v > 0 for v in real_out["measurements"].values())
    assert real_out["retake"] is False
    assert real_out["model_version"] == MODEL_VERSIONS["body"]

    # 2. Foto terlalu kecil -> retake=True
    small_out = analyze_body(_solid(size=(100, 150)), 165)
    assert small_out["retake"] is True
    assert small_out["confidence"] < labels.RETAKE_THRESHOLD

    # 3. Verifikasi rumus FFIT NB2 pada beberapa proporsi siluet nyata
    assert label_ffit(92.0, 66.0, 93.0) == "hourglass"
    assert label_ffit(84.0, 70.0, 98.0) == "pear"
    assert label_ffit(100.0, 76.0, 86.0) == "inverted_triangle"
    assert label_ffit(92.0, 88.0, 92.0) == "apple"
    assert label_ffit(90.0, 76.0, 91.0) == "rectangle"

    pear_img = _draw_silhouette(shoulder_w=85, chest_w=82, waist_w=72, hip_w=125)
    pear_res = analyze_body(pear_img, 165)
    assert pear_res["body_shape"] == "pear"
    assert pear_res["retake"] is False

    inv_img = _draw_silhouette(shoulder_w=132, chest_w=124, waist_w=82, hip_w=88)
    inv_res = analyze_body(inv_img, 170)
    assert inv_res["body_shape"] == "inverted_triangle"

    # Cek fitur_siluet menghasilkan tepat 9 fitur
    mask = np.asarray(pear_img.convert("L")) < 200
    feats = fitur_siluet(mask)
    assert feats is not None and len(feats) == 9


def test_analyze_undertone_contract_and_cielab_logic():
    # Gambar standar (sama dengan pola backend test_api.py)
    face_img = _solid((200, 150, 120), size=(400, 400))
    stub_out = stub.analyze_undertone(face_img)
    real_out = analyze_undertone(face_img)

    assert set(real_out.keys()) == set(stub_out.keys())
    assert real_out["undertone"] in labels.UNDERTONE
    assert isinstance(real_out["lab"], dict)
    assert {"L", "a", "b", "hue"}.issubset(real_out["lab"].keys())
    assert 0.0 <= real_out["confidence"] <= 1.0
    assert real_out["retake"] is False
    assert real_out["model_version"] == MODEL_VERSIONS["undertone"]

    # Warna kulit bernuansa kuning hangat -> warm (hue >= 60)
    warm_res = analyze_undertone(_solid((220, 185, 125), size=(300, 300)))
    assert warm_res["undertone"] == "warm"

    # Warna kulit bernuansa pink dingin -> cool (hue <= 50)
    cool_res = analyze_undertone(_solid((220, 165, 165), size=(300, 300)))
    assert cool_res["undertone"] == "cool"

    # Foto terlalu kecil -> retake=True
    small_face = analyze_undertone(_solid((220, 185, 125), size=(64, 64)))
    assert small_face["retake"] is True
    assert small_face["confidence"] < labels.RETAKE_THRESHOLD


def test_score_outfit_contract_and_v3_logic():
    profile = {"body_shape": "hourglass", "undertone": "warm"}
    top = {
        "category": "kemeja",
        "style": "formal",
        "silhouette": "pas_badan",
        "neckline": "v",
        "pattern": "polos",
        "colors": [{"hex": "#d48b5c", "name": "cokelat", "share": 0.8}],
    }
    bottom = {
        "category": "celana_panjang",
        "style": "formal",
        "silhouette": "lurus",
        "neckline": None,
        "pattern": "polos",
        "colors": [{"hex": "#3a3a3d", "name": "hitam", "share": 0.9}],
    }

    stub_out = stub.score_outfit(top, bottom, profile)
    real_out = score_outfit(top, bottom, profile)

    assert set(real_out.keys()) == set(stub_out.keys())
    assert set(real_out["components"].keys()) == {"body", "undertone", "color"}
    assert 0.0 <= real_out["score"] <= 100.0
    assert isinstance(real_out["reasons"], list) and len(real_out["reasons"]) >= 1
    assert real_out["scorer_version"] == MODEL_VERSIONS["scorer"]

    # Deterministik untuk input identik
    assert real_out == score_outfit(top, bottom, profile)

    # Terusan (bottom=None)
    dress = {
        "category": "terusan",
        "style": "formal",
        "silhouette": "pas_badan",
        "neckline": "v",
        "pattern": "polos",
        "colors": [{"hex": "#d48b5c", "name": "cokelat", "share": 0.85}],
    }
    dress_out = score_outfit(dress, None, profile)
    assert set(dress_out["components"].keys()) == {"body", "undertone", "color"}
    assert 0.0 <= dress_out["score"] <= 100.0

    # Dukungan format NB4 (dominant_lab + occasion)
    nb4_top = {
        "category": "kemeja",
        "style": "formal",
        "silhouette": "pas_badan",
        "neckline": "v",
        "pattern": "polos",
        "dominant_lab": [170, 138, 155],
        "hex_color": "#d48b5c",
    }
    nb4_bot = {
        "category": "celana_panjang",
        "style": "formal",
        "silhouette": "lurus",
        "neckline": None,
        "pattern": "polos",
        "dominant_lab": [60, 128, 125],
        "hex_color": "#3a3a3d",
    }
    occ_match = score_outfit(nb4_top, nb4_bot, profile, occasion="formal", seed=42)
    occ_mismatch = score_outfit(nb4_top, nb4_bot, profile, occasion="sporty", seed=42)
    assert occ_match["score"] > occ_mismatch["score"]
    assert set(occ_match["components"].keys()) == {"body", "undertone", "color"}

    # recommend_from_wardrobe
    recs = recommend_from_wardrobe([top, bottom, dress], profile, top_k=5)
    assert len(recs) == 2
    assert recs[0]["score"] >= recs[1]["score"]
