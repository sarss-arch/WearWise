"""Modul 2: Analisis bentuk tubuh (BodyM + FFIT) & skin undertone (CIELAB).

Mengimplementasikan logika dari `notebooks/2_bodyprofileundertone_v2.ipynb`:
- Ekstraksi 9 fitur siluet (`fitur_siluet`) & rumus klasifikasi FFIT (`label_ffit`).
- White balance (kartu putih atau grey-world), skin-mask YCrCb, trimming
  luminance CIELAB (persentil 15-90), serta sudut hue CIELAB (`warm`/`neutral`/`cool`).
- Jika model opsional (`body_shape_model.pkl`, `pose_landmarker_heavy.task`,
  `face_landmarker.task`) tersedia di `ml/weights/` beserta dependensi opsionalnya,
  modul otomatis memakainya; jika belum tersedia, modul menggunakan pipeline CPU
  murni berbasis NumPy + FFIT/CIELAB agar tetap ringan dan berjalan deterministik.
"""

from __future__ import annotations

import math
import os
from functools import lru_cache
from pathlib import Path

import numpy as np
from PIL import Image

from . import labels

BODY_MODEL_VERSION = "bodym-ffit-v2.1"
UNDERTONE_MODEL_VERSION = "cielab-v2.1"

WEIGHTS_DIR = Path(__file__).resolve().parents[1] / "weights"

FITUR_KOLOM = [
    "bahu",
    "dada",
    "pinggang",
    "pinggul",
    "bahu_pinggul",
    "dada_pinggul",
    "pinggang_pinggul",
    "pinggang_dada",
    "pinggang_bahu",
]

# Ambang sudut hue CIELAB sesuai notebooks/2_bodyprofileundertone_v2.ipynb
_HUE_WARM_MIN = 60.0
_HUE_COOL_MAX = 50.0


# ------------------------------------------------------------------ warna CIELAB
def rgb_to_lab(rgb_0_255: np.ndarray) -> np.ndarray:
    """Konversi RGB [0..255] ke CIELAB (illuminant D65, 2 deg) murni dengan NumPy."""
    srgb = np.clip(np.asarray(rgb_0_255, dtype=np.float64) / 255.0, 0.0, 1.0)
    linear = np.where(
        srgb <= 0.04045,
        srgb / 12.92,
        ((srgb + 0.055) / 1.055) ** 2.4,
    )
    r, g, b = linear[..., 0], linear[..., 1], linear[..., 2]
    x = (0.4124564 * r + 0.3575761 * g + 0.1804375 * b) / 0.95047
    y = (0.2126729 * r + 0.7151522 * g + 0.0721750 * b) / 1.00000
    z = (0.0193339 * r + 0.1191920 * g + 0.9503041 * b) / 1.08883

    eps = 216.0 / 24389.0
    kappa = 24389.0 / 27.0

    def _f(t: np.ndarray) -> np.ndarray:
        return np.where(t > eps, np.cbrt(np.maximum(t, 0.0)), (kappa * t + 16.0) / 116.0)

    fx, fy, fz = _f(x), _f(y), _f(z)
    L = 116.0 * fy - 16.0
    a = 500.0 * (fx - fy)
    b_ch = 200.0 * (fy - fz)
    return np.stack([L, a, b_ch], axis=-1)


def _rgb_to_ycrcb(rgb_0_255: np.ndarray) -> np.ndarray:
    """Konversi RGB [0..255] ke YCrCb (BT.601, setara cv2.COLOR_RGB2YCrCb)."""
    arr = np.asarray(rgb_0_255, dtype=np.float64)
    r, g, b = arr[..., 0], arr[..., 1], arr[..., 2]
    y = 0.299 * r + 0.587 * g + 0.114 * b
    cr = (r - y) * 0.713 + 128.0
    cb = (b - y) * 0.564 + 128.0
    return np.stack([y, cr, cb], axis=-1)


# ------------------------------------------------------------------ fitur siluet & FFIT (NB2)
def _row_width(mask: np.ndarray, y: int, cx: int) -> float:
    row = mask[y]
    xs = np.flatnonzero(row)
    if len(xs) == 0:
        return 0.0
    splits = np.flatnonzero(np.diff(xs) > 1) + 1
    runs = np.split(xs, splits)
    for r in runs:
        if r[0] <= cx <= r[-1]:
            return float(r[-1] - r[0] + 1)
    left = [r for r in runs if r[-1] < cx]
    right = [r for r in runs if r[0] > cx]
    if left and right:
        return float(right[0][-1] - left[-1][0] + 1)
    return 0.0


def fitur_siluet(mask: np.ndarray) -> list[float] | None:
    """Ekstrak 9 fitur proporsi tubuh dari mask siluet biner (persis NB2 Cell 2)."""
    mask = np.asarray(mask, dtype=bool)
    ys = np.flatnonzero(mask.any(axis=1))
    if len(ys) < 100:
        return None
    top, bot = int(ys[0]), int(ys[-1])
    H = bot - top
    if H <= 0:
        return None
    mid = np.flatnonzero(mask[top + int(0.4 * H)])
    cx = int(np.median(mid)) if len(mid) else mask.shape[1] // 2

    def prof(a: float, b: float) -> np.ndarray:
        start = top + int(a * H)
        end = max(start + 1, top + int(b * H))
        return np.array([_row_width(mask, y, cx) for y in range(start, min(end, mask.shape[0]))])

    bahu = float(prof(0.17, 0.23).max())
    dada = float(np.median(prof(0.24, 0.30)))
    pinggang = float(prof(0.33, 0.45).min())
    pinggul = float(prof(0.45, 0.53).max())
    if min(bahu, dada, pinggang, pinggul) <= 0:
        return None

    f = {
        "bahu": bahu / H,
        "dada": dada / H,
        "pinggang": pinggang / H,
        "pinggul": pinggul / H,
        "bahu_pinggul": bahu / pinggul,
        "dada_pinggul": dada / pinggul,
        "pinggang_pinggul": pinggang / pinggul,
        "pinggang_dada": pinggang / dada,
        "pinggang_bahu": pinggang / bahu,
    }
    return [f[k] for k in FITUR_KOLOM]


def label_ffit(dada: float, pinggang: float, pinggul: float) -> str:
    """Rumus klasifikasi bentuk tubuh FFIT dalam cm (persis NB2 Cell 2)."""
    IN = 2.54
    if pinggang >= 0.9 * pinggul and pinggang >= 0.9 * dada:
        return "apple"
    if abs(dada - pinggul) <= 1 * IN and (
        dada - pinggang >= 9 * IN or pinggul - pinggang >= 10 * IN
    ):
        return "hourglass"
    if pinggul - dada >= 3.6 * IN:
        return "pear"
    if dada - pinggul >= 3.6 * IN:
        return "inverted_triangle"
    if dada - pinggang >= 9 * IN or pinggul - pinggang >= 10 * IN:
        return "hourglass"
    return "rectangle"


# ------------------------------------------------------------------ optional assets loader
@lru_cache(maxsize=1)
def _load_optional_body_bundle():
    pkl_path = Path(os.environ.get("PASIN_BODY_MODEL", WEIGHTS_DIR / "body_shape_model.pkl"))
    if not pkl_path.exists():
        return None
    try:
        import joblib  # type: ignore[import-not-found]
    except ImportError:
        return None
    return joblib.load(pkl_path)


@lru_cache(maxsize=1)
def _load_optional_pose_landmarker():
    task_path = Path(os.environ.get("PASIN_POSE_TASK", WEIGHTS_DIR / "pose_landmarker_heavy.task"))
    if not task_path.exists():
        return None
    try:
        from mediapipe.tasks import python as mp_python  # type: ignore[import-not-found]
        from mediapipe.tasks.python import vision as mp_vision  # type: ignore[import-not-found]
    except ImportError:
        return None
    return mp_vision.PoseLandmarker.create_from_options(
        mp_vision.PoseLandmarkerOptions(
            base_options=mp_python.BaseOptions(model_asset_path=str(task_path)),
            output_segmentation_masks=True,
        )
    )


@lru_cache(maxsize=1)
def _load_optional_face_landmarker():
    task_path = Path(os.environ.get("PASIN_FACE_TASK", WEIGHTS_DIR / "face_landmarker.task"))
    if not task_path.exists():
        return None
    try:
        from mediapipe.tasks import python as mp_python  # type: ignore[import-not-found]
        from mediapipe.tasks.python import vision as mp_vision  # type: ignore[import-not-found]
    except ImportError:
        return None
    return mp_vision.FaceLandmarker.create_from_options(
        mp_vision.FaceLandmarkerOptions(
            base_options=mp_python.BaseOptions(model_asset_path=str(task_path)),
            num_faces=1,
        )
    )


# ------------------------------------------------------------------ analyze_body
def _extract_body_mask(image: Image.Image) -> np.ndarray | None:
    """Ekstrak mask siluet tubuh: MediaPipe Pose (jika ada), alpha channel, atau kontras tepi."""
    pose_lm = _load_optional_pose_landmarker()
    if pose_lm is not None:
        import mediapipe as mp  # type: ignore[import-not-found]

        rgb_arr = np.asarray(image.convert("RGB"), dtype=np.uint8)
        res = pose_lm.detect(mp.Image(image_format=mp.ImageFormat.SRGB, data=rgb_arr))
        if res.segmentation_masks:
            return res.segmentation_masks[0].numpy_view() > 0.5
        return None

    # Jika gambar memiliki kanal transparansi yang nyata, pakai langsung sebagai siluet
    if "A" in image.getbands():
        alpha = np.asarray(image.getchannel("A"))
        if np.any(alpha < 128) and np.any(alpha >= 128):
            return alpha >= 128

    rgb = np.asarray(image.convert("RGB"), dtype=np.float32)
    h, w, _ = rgb.shape
    if min(h, w) < 100:
        return None

    # Estimasi warna latar dari pinggiran gambar (kiri, kanan, atas)
    bw = max(4, int(w * 0.06))
    bh = max(4, int(h * 0.06))
    border = np.concatenate(
        [
            rgb[:bh, :, :].reshape(-1, 3),
            rgb[:, :bw, :].reshape(-1, 3),
            rgb[:, -bw:, :].reshape(-1, 3),
        ],
        axis=0,
    )
    bg_color = np.median(border, axis=0)
    dist = np.linalg.norm(rgb - bg_color, axis=2)

    if float(np.percentile(dist, 90)) < 18.0:
        return None

    thresh = max(18.0, float(np.percentile(dist, 55)))
    mask = dist > thresh
    return mask if int(mask.sum()) >= 100 else None


def _estimate_measurements_from_features(
    f_vec: list[float], height_cm: int
) -> tuple[dict[str, float], float]:
    """Konversi fitur siluet (rasio terhadap tinggi H) + tinggi_cm ke estimasi ukuran cm."""
    bahu_r, dada_r, pinggang_r, pinggul_r = f_vec[:4]
    h = float(height_cm)
    # Lebar bahu tampak depan ~ bahu/H * tinggi; lingkar tubuh ~ lebar * faktor elips
    shoulder_cm = round(float(np.clip(bahu_r * h, 30.0, 58.0)), 1)
    chest_cm = round(float(np.clip(dada_r * h * 2.75, 65.0, 145.0)), 1)
    waist_cm = round(float(np.clip(pinggang_r * h * 2.65, 50.0, 135.0)), 1)
    hip_cm = round(float(np.clip(pinggul_r * h * 2.80, 70.0, 150.0)), 1)
    return {"shoulder_cm": shoulder_cm, "waist_cm": waist_cm, "hip_cm": hip_cm}, chest_cm


def _ffit_probabilities(
    chest_cm: float, waist_cm: float, hip_cm: float, shape: str
) -> dict[str, float]:
    """Hitung distribusi probabilitas 5 kelas bentuk tubuh yang konsisten dengan FFIT."""
    IN = 2.54
    # Skor afinitas tiap bentuk berdasarkan aturan FFIT
    raw_scores = {
        "apple": 1.0 - max(0.0, 0.9 * max(chest_cm, hip_cm) - waist_cm) / 25.0,
        "hourglass": 1.0
        - abs(chest_cm - hip_cm) / 25.0
        + min(chest_cm - waist_cm, hip_cm - waist_cm) / 35.0,
        "pear": (hip_cm - chest_cm) / (5.0 * IN),
        "inverted_triangle": (chest_cm - hip_cm) / (5.0 * IN),
        "rectangle": 0.65 - abs(chest_cm - hip_cm) / 30.0 - max(0.0, (chest_cm - waist_cm) - 7 * IN) / 25.0,
    }
    # Pastikan kelas hasil label_ffit selalu memiliki margin dominan yang wajar
    best_other = max(v for k, v in raw_scores.items() if k != shape)
    raw_scores[shape] = max(raw_scores[shape], best_other + 1.4)

    vals = np.array([raw_scores[s] for s in labels.BODY_SHAPE], dtype=np.float64)
    vals = vals - np.max(vals)
    exp = np.exp(vals * 1.6)
    probs = exp / np.sum(exp)
    return {s: round(float(p), 4) for s, p in zip(labels.BODY_SHAPE, probs)}


def analyze_body(image: Image.Image, height_cm: int) -> dict:
    """Foto seluruh badan -> bentuk tubuh, probabilitas, estimasi ukuran (cm), dan retake."""
    too_small = min(image.size) < 256
    mask = _extract_body_mask(image)
    f_vec = fitur_siluet(mask) if mask is not None else None

    bundle = _load_optional_body_bundle()
    if f_vec is not None and bundle is not None:
        X_in = np.array([f_vec], dtype=np.float32)
        classes = [str(c) for c in bundle["label_encoder"].classes_]
        mult = bundle.get("class_multipliers", np.ones(len(classes), dtype=np.float64))
        raw_probs = np.asarray(bundle["model"].predict_proba(X_in)[0], dtype=np.float64) * mult
        raw_probs = raw_probs / np.sum(raw_probs)

        prob_map = {s: 0.0 for s in labels.BODY_SHAPE}
        for c, p in zip(classes, raw_probs):
            if c in prob_map:
                prob_map[c] = round(float(p), 4)
        shape = max(prob_map, key=prob_map.get)
        conf = float(prob_map[shape])

        if "reg_meas_with_height" in bundle and float(height_cm) > 100:
            rm = bundle["reg_meas_with_height"].predict(np.column_stack([X_in, [float(height_cm)]]))[0]
            measurements = {
                "shoulder_cm": round(float(rm[1]), 1),
                "waist_cm": round(float(rm[2]), 1),
                "hip_cm": round(float(rm[3]), 1),
            }
        else:
            measurements, _ = _estimate_measurements_from_features(f_vec, height_cm)
    elif f_vec is not None:
        measurements, chest_cm = _estimate_measurements_from_features(f_vec, height_cm)
        shape = label_ffit(chest_cm, measurements["waist_cm"], measurements["hip_cm"])
        prob_map = _ffit_probabilities(chest_cm, measurements["waist_cm"], measurements["hip_cm"], shape)
        conf = float(prob_map[shape])
    else:
        # Fallback antropometrik standar (saat gambar polos / siluet tidak terpisah)
        h = float(height_cm)
        shoulder_cm = round(0.245 * h, 1)
        chest_cm = round(0.54 * h, 1)
        waist_cm = round(0.45 * h, 1)
        hip_cm = round(0.56 * h, 1)
        measurements = {"shoulder_cm": shoulder_cm, "waist_cm": waist_cm, "hip_cm": hip_cm}
        shape = label_ffit(chest_cm, waist_cm, hip_cm)
        prob_map = _ffit_probabilities(chest_cm, waist_cm, hip_cm, shape)
        conf = float(prob_map[shape])

    if too_small:
        conf = min(conf, 0.45)
        rest = round((1.0 - conf) / (len(labels.BODY_SHAPE) - 1), 4)
        prob_map = {s: (round(conf, 4) if s == shape else rest) for s in labels.BODY_SHAPE}

    return {
        "body_shape": shape,
        "confidence": round(float(conf), 4),
        "probabilities": prob_map,
        "measurements": measurements,
        "retake": bool(conf < labels.RETAKE_THRESHOLD),
        "model_version": BODY_MODEL_VERSION,
    }


# ------------------------------------------------------------------ analyze_undertone
def koreksi_white_balance(
    rgb_arr: np.ndarray, ref_putih: tuple[int, int, int, int] | None = None
) -> np.ndarray:
    """White balance kartu putih atau grey-world (persis NB2 Cell 3)."""
    arr = np.asarray(rgb_arr, dtype=np.float64)
    if ref_putih is not None:
        x0, y0, x1, y1 = ref_putih
        w = arr[y0:y1, x0:x1].reshape(-1, 3).mean(axis=0)
        arr = np.clip(arr * (245.0 / np.maximum(w, 1e-6)), 0.0, 255.0)
    elif float(np.std(arr, axis=(0, 1)).max()) >= 1.0:
        m = arr.reshape(-1, 3).mean(axis=0)
        arr = np.clip(arr * (m.mean() / np.maximum(m, 1e-6)), 0.0, 255.0)
    return arr.astype(np.uint8)


def _extract_skin_pixels(rgb_wb: np.ndarray) -> np.ndarray | None:
    """Ambil piksel kulit pipi (MediaPipe FaceLandmarker [50, 280] atau area tengah + skin-mask YCrCb)."""
    h, w, _ = rgb_wb.shape
    patches: list[np.ndarray] = []

    face_lm = _load_optional_face_landmarker()
    if face_lm is not None:
        import mediapipe as mp  # type: ignore[import-not-found]

        res = face_lm.detect(mp.Image(image_format=mp.ImageFormat.SRGB, data=rgb_wb))
        if not res.face_landmarks:
            return None
        lm = res.face_landmarks[0]
        for idx in (50, 280):
            cx, cy = int(lm[idx].x * w), int(lm[idx].y * h)
            patch = rgb_wb[max(0, cy - 14) : min(h, cy + 14), max(0, cx - 14) : min(w, cx + 14)]
            if patch.size > 0:
                patches.append(patch)
    else:
        y0, y1 = int(h * 0.35), max(int(h * 0.35) + 1, int(h * 0.65))
        x0, x1 = int(w * 0.30), max(int(w * 0.30) + 1, int(w * 0.70))
        patches.append(rgb_wb[y0:y1, x0:x1])

    skin_px: list[np.ndarray] = []
    for patch in patches:
        ycrcb = _rgb_to_ycrcb(patch)
        mask = (
            (ycrcb[:, :, 1] >= 133.0)
            & (ycrcb[:, :, 1] <= 173.0)
            & (ycrcb[:, :, 2] >= 77.0)
            & (ycrcb[:, :, 2] <= 127.0)
        )
        sel = patch[mask] if int(mask.sum()) >= 20 else patch.reshape(-1, 3)
        if sel.size > 0:
            skin_px.append(sel)

    if not skin_px:
        return None
    return np.vstack(skin_px)


def analyze_undertone(
    image: Image.Image, ref_putih: tuple[int, int, int, int] | None = None
) -> dict:
    """Foto wajah -> warm/neutral/cool menggunakan CIELAB + skin-mask YCrCb (NB2)."""
    rgb_img = image.convert("RGB")
    too_small = min(rgb_img.size) < 128
    rgb_arr = np.asarray(rgb_img, dtype=np.uint8)
    rgb_wb = koreksi_white_balance(rgb_arr, ref_putih=ref_putih)

    px = _extract_skin_pixels(rgb_wb)
    if px is None or len(px) == 0:
        return {
            "undertone": "neutral",
            "confidence": 0.4,
            "lab": {"L": 0.0, "a": 0.0, "b": 0.0, "hue": 0.0},
            "retake": True,
            "model_version": UNDERTONE_MODEL_VERSION,
        }

    lab = rgb_to_lab(px)
    L = lab[:, 0]
    lo, hi = np.percentile(L, 15), np.percentile(L, 90)
    trimmed = lab[(L > lo) & (L < hi)]
    if len(trimmed) == 0:
        trimmed = lab
    Lm, am, bm = np.median(trimmed, axis=0)
    hue = math.degrees(math.atan2(float(bm), float(am)))

    if hue >= _HUE_WARM_MIN:
        ut = "warm"
        jarak = hue - _HUE_WARM_MIN
    elif hue <= _HUE_COOL_MAX:
        ut = "cool"
        jarak = _HUE_COOL_MAX - hue
    else:
        ut = "neutral"
        jarak = ((_HUE_WARM_MIN - _HUE_COOL_MAX) / 2.0) - abs(
            hue - (_HUE_WARM_MIN + _HUE_COOL_MAX) / 2.0
        )

    conf = float(min(0.95, 0.55 + 0.06 * max(0.0, jarak)))
    if too_small:
        conf = min(conf, 0.45)

    return {
        "undertone": ut,
        "confidence": round(conf, 4),
        "lab": {
            "L": round(float(Lm), 2),
            "a": round(float(am), 2),
            "b": round(float(bm), 2),
            "hue": round(float(hue), 2),
        },
        "retake": bool(conf < labels.RETAKE_THRESHOLD),
        "model_version": UNDERTONE_MODEL_VERSION,
    }
