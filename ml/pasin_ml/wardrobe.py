"""Modul 1: Klasifikasi pakaian 5-kepala menggunakan EfficientNet-B0 ONNX.

Preprocessing, arsitektur output 5 kepala, dan pemetaan urutan kelas mengikuti
`notebooks/1.digitalwardrobecnn.ipynb`. Untuk atribut yang belum diprediksi
model ONNX (`colors`, `anchors`, `image_no_bg`), modul ini menggunakan helper
dari `stub.py` agar tetap sesuai kontrak API WearWise.
"""

from __future__ import annotations

import os
from functools import lru_cache
from pathlib import Path

import numpy as np
import onnxruntime as ort
from PIL import Image

from . import labels, stub

MODEL_VERSION = "efficientnet-b0-v2"

WEIGHTS_PATH = (
    Path(__file__).resolve().parents[1] / "weights" / "wardrobe_efficientnet_b0_v2.onnx"
)
DEFAULT_WEIGHTS_PATH = WEIGHTS_PATH

# Normalisasi ImageNet sesuai `val_tf` pada notebooks/1.digitalwardrobecnn.ipynb
_INPUT_SIZE = (224, 224)
_MEAN = np.array([0.485, 0.456, 0.406], dtype=np.float32).reshape(3, 1, 1)
_STD = np.array([0.229, 0.224, 0.225], dtype=np.float32).reshape(3, 1, 1)

# Urutan kelas 7 kategori pada model ONNX v2 (sama dengan labels.CATEGORY[:7])
_ONNX_CATEGORY_CLASSES = [
    "kaos",
    "kemeja",
    "hoodie_sweater",
    "jaket_outer",
    "celana_panjang",
    "celana_pendek",
    "rok",
]
_STYLE_CLASSES = list(labels.STYLE)
_PATTERN_CLASSES = list(labels.PATTERN)
_SILHOUETTE_CLASSES = list(labels.SILHOUETTE)
_NECKLINE_CLASSES = list(labels.NECKLINE)


def _resolve_weights_path(model_path: str | Path | None = None) -> Path:
    if model_path is not None:
        return Path(model_path)
    env_path = os.environ.get("PASIN_WARDROBE_ONNX")
    if env_path:
        return Path(env_path)
    return WEIGHTS_PATH


@lru_cache(maxsize=2)
def _load_session(resolved_path: str) -> ort.InferenceSession:
    path = Path(resolved_path)
    if not path.exists():
        raise FileNotFoundError(
            f"Model ONNX wardrobe tidak ditemukan di {path}. "
            "Letakkan wardrobe_efficientnet_b0_v2.onnx di ml/weights/ atau atur PASIN_WARDROBE_ONNX."
        )
    return ort.InferenceSession(str(path), providers=["CPUExecutionProvider"])


def _preprocess(image: Image.Image) -> np.ndarray:
    """Resize 224x224 RGB, skala [0, 1], normalisasi ImageNet, bentuk (1, 3, 224, 224)."""
    rgb = image.convert("RGB").resize(_INPUT_SIZE, Image.Resampling.BILINEAR)
    arr = np.asarray(rgb, dtype=np.float32) / 255.0
    chw = np.transpose(arr, (2, 0, 1))
    norm = (chw - _MEAN) / _STD
    return np.expand_dims(norm, axis=0).astype(np.float32)


def _softmax(logits: np.ndarray) -> np.ndarray:
    x = np.asarray(logits, dtype=np.float64).reshape(-1)
    x = x - np.max(x)
    exp = np.exp(x)
    return exp / np.sum(exp)


def scan_garment(image: Image.Image, *, model_path: str | Path | None = None) -> dict:
    """Foto pakaian -> kategori, atribut, warna, gambar tanpa latar, anchors."""
    path = _resolve_weights_path(model_path)
    if not path.exists():
        if os.environ.get("PASIN_REQUIRE_ONNX") == "1":
            raise FileNotFoundError(
                f"Model ONNX wardrobe tidak ditemukan di {path} (PASIN_REQUIRE_ONNX=1). "
                "Letakkan wardrobe_efficientnet_b0_v2.onnx di ml/weights/ atau atur PASIN_WARDROBE_ONNX."
            )
        return stub.scan_garment(image)

    session = _load_session(str(path.resolve()))

    input_name = session.get_inputs()[0].name
    raw_outputs = session.run(None, {input_name: _preprocess(image)})
    output_names = [o.name for o in session.get_outputs()]
    out_map = dict(zip(output_names, raw_outputs))

    cat_logits = out_map.get("category", raw_outputs[0])
    style_logits = out_map.get("style", raw_outputs[1])
    pat_logits = out_map.get("pattern", raw_outputs[2])
    sil_logits = out_map.get("silhouette", raw_outputs[3])
    neck_logits = out_map.get("neckline", raw_outputs[4])

    cat_probs = _softmax(cat_logits)
    style_probs = _softmax(style_logits)
    pat_probs = _softmax(pat_logits)
    sil_probs = _softmax(sil_logits)
    neck_probs = _softmax(neck_logits)

    # Gunakan urutan 7 kelas ONNX v2; jika bobot baru punya 8 kelas, ikuti labels.CATEGORY
    cat_classes = (
        list(labels.CATEGORY)
        if len(cat_probs) == len(labels.CATEGORY)
        else _ONNX_CATEGORY_CLASSES[: len(cat_probs)]
    )

    top3_idx = np.argsort(cat_probs)[-3:][::-1]
    top3 = [
        {"label": cat_classes[int(i)], "prob": round(float(cat_probs[int(i)]), 4)}
        for i in top3_idx
    ]
    category = top3[0]["label"]

    style_idx = int(np.argmax(style_probs))
    pat_idx = int(np.argmax(pat_probs))
    sil_idx = int(np.argmax(sil_probs))
    neck_idx = int(np.argmax(neck_probs))

    style = _STYLE_CLASSES[style_idx]
    pattern = _PATTERN_CLASSES[pat_idx]
    silhouette = _SILHOUETTE_CLASSES[sil_idx]
    neckline = (
        None
        if labels.garment_slot(category) == "bottom"
        else _NECKLINE_CLASSES[neck_idx]
    )

    # Field yang belum diprediksi model ONNX memakai helper dari stub.py
    no_bg = image.convert("RGBA")
    no_bg.putalpha(stub._foreground_mask(image.convert("RGB")))

    return {
        "category": category,
        "category_top3": top3,
        "style": style,
        "pattern": pattern,
        "silhouette": silhouette,
        "neckline": neckline,
        "colors": stub._dominant_colors(image),
        "anchors": stub._anchors(image),
        "confidence": {
            "category": round(float(cat_probs[int(top3_idx[0])]), 4),
            "style": round(float(style_probs[style_idx]), 4),
            "pattern": round(float(pat_probs[pat_idx]), 4),
            "silhouette": round(float(sil_probs[sil_idx]), 4),
            "neckline": round(float(neck_probs[neck_idx]), 4),
        },
        "image_no_bg": no_bg,
        "model_version": MODEL_VERSION,
    }
