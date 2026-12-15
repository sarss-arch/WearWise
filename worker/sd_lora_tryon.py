"""Try-on GPU: Stable Diffusion Inpainting + LoRA hasil latih Bryan.

Dipakai oleh `python -m worker.gpu` (Google Colab T4 / GPU lain). Kontrak sama
dengan `pasin_ml.run_tryon(person_path, garments, out_path) -> {"path", "model"}`.

Cara kerja (sederhana, cukup untuk demo):
1. MediaPipe Pose mencari bahu/pinggul/lutut/pergelangan kaki -> mask area
   atasan atau bawahan di foto orang.
2. Foto pakaian (tanpa latar) ditempel kasar ke area itu sebagai gambar awal,
   supaya warna & motif pakaian asli terbawa.
3. SD Inpainting + LoRA (atasan: modul3_vton_tryon_lora, bawahan:
   modul3_lower_vton_lora) merapikan area mask agar menyatu dengan tubuh.
4. Hasil ditempel kembali ke foto asli (wajah & latar tidak berubah).

Batasan: bukan model try-on khusus seperti IDM-VTON, jadi detail pakaian
(logo, tulisan, kerah persis) bisa berubah. Satu outfit +-15-40 detik di T4.
"""

from __future__ import annotations

import logging
import os
from functools import lru_cache
from pathlib import Path

import numpy as np
from PIL import Image, ImageDraw, ImageFilter

log = logging.getLogger("wearwise.sd_lora")

BASE_MODEL = os.environ.get("SD_INPAINT_MODEL", "stable-diffusion-v1-5/stable-diffusion-inpainting")
LORA_DIR = Path(os.environ.get("LORA_DIR", "/content/lora"))
POSE_TASK = os.environ.get("PASIN_POSE_TASK", "/content/lora/pose_landmarker_heavy.task")
STEPS = int(os.environ.get("TRYON_STEPS", "25"))
STRENGTH = float(os.environ.get("TRYON_STRENGTH", "0.45"))  # 0.35 = paling mirip foto pakaian, 0.7 = lebih bebas
GUIDANCE = float(os.environ.get("TRYON_GUIDANCE", "7.0"))
WORK_W = int(os.environ.get("TRYON_W", "512"))
WORK_H = int(os.environ.get("TRYON_H", "768"))
MODEL_NAME = "sd_lora"
# auto = SD + LoRA hanya jika ada GPU (CUDA); 0 = selalu tanpa diffusion (server CPU); 1 = paksa
DIFFUSION = os.environ.get("TRYON_DIFFUSION", "auto")
# idm = atasan lewat IDM-VTON (Hugging Face Space), bawahan SD + LoRA; sd_lora = semua SD + LoRA
ENGINE = os.environ.get("TRYON_ENGINE", "idm")

# adapter -> nama folder di LORA_DIR (salinan folder checkpoints/ di Drive Bryan)
ADAPTERS = {"upper": "modul3_vton_tryon_lora", "lower": "modul3_lower_vton_lora"}

CATEGORY_EN = {
    "kaos": "t-shirt", "kemeja": "shirt", "hoodie_sweater": "sweater",
    "jaket_outer": "jacket", "celana_panjang": "long trousers", "celana_pendek": "shorts",
    "rok": "skirt", "terusan": "dress",
}
PATTERN_EN = {"polos": "plain", "garis": "striped", "kotak": "plaid"}
BOTTOMS = {"celana_panjang", "celana_pendek", "rok"}


# ------------------------------------------------------------------ model
@lru_cache(maxsize=1)
def _pipe():
    import torch
    from diffusers import StableDiffusionInpaintPipeline
    from peft import LoraConfig, set_peft_model_state_dict
    from safetensors.torch import load_file

    device = "cuda" if torch.cuda.is_available() else "cpu"
    dtype = torch.float16 if device == "cuda" else torch.float32
    log.info("memuat %s di %s ...", BASE_MODEL, device)
    # Repo hanya menyediakan bobot fp16 (+-2 GB); di CPU otomatis diubah ke fp32
    pipe = StableDiffusionInpaintPipeline.from_pretrained(
        BASE_MODEL, variant="fp16", torch_dtype=dtype,
        safety_checker=None, requires_safety_checker=False,
    ).to(device)
    pipe.set_progress_bar_config(disable=True)

    loaded = []
    for name, folder in ADAPTERS.items():
        path = LORA_DIR / folder
        if not (path / "adapter_model.safetensors").exists():
            log.warning("LoRA %s tidak ada di %s, dilewati", name, path)
            continue
        cfg = LoraConfig.from_pretrained(str(path))
        pipe.unet.add_adapter(cfg, adapter_name=name)
        state = load_file(str(path / "adapter_model.safetensors"))
        state = {k.removeprefix("base_model.model."): v for k, v in state.items()}
        res = set_peft_model_state_dict(pipe.unet, state, adapter_name=name)
        bad = getattr(res, "unexpected_keys", None) or []
        if bad:
            log.warning("LoRA %s: %d kunci tidak cocok (contoh %s)", name, len(bad), bad[:2])
        loaded.append(name)
    log.info("LoRA aktif: %s", loaded or "tidak ada (pakai model dasar)")
    pipe._wearwise_adapters = loaded  # type: ignore[attr-defined]
    return pipe


def diffusion_mode() -> str:
    if DIFFUSION == "0":
        return "off"
    if DIFFUSION == "1":
        return "on"
    try:
        import torch

        return "on" if torch.cuda.is_available() else "off"
    except ImportError:
        return "off"


def _pipe_or_none():
    """Pipeline SD + LoRA, atau None di server tanpa GPU (bawahan cukup ditempel + dirapikan OpenCV)."""
    return _pipe() if diffusion_mode() == "on" else None


def warmup() -> None:
    """Muat model sebelum worker mulai mengambil job (agar job pertama tidak lambat)."""
    _pipe_or_none()
    _pose()


# ------------------------------------------------------------------ pose & mask
@lru_cache(maxsize=1)
def _pose():
    try:
        from mediapipe.tasks import python as mp_python
        from mediapipe.tasks.python import vision as mp_vision
    except ImportError:
        return None
    if not Path(POSE_TASK).exists():
        log.warning("pose_landmarker tidak ada di %s; pakai proporsi tubuh standar", POSE_TASK)
        return None
    return mp_vision.PoseLandmarker.create_from_options(
        mp_vision.PoseLandmarkerOptions(
            base_options=mp_python.BaseOptions(model_asset_path=POSE_TASK),
            output_segmentation_masks=True,
        )
    )


def _detect(img: Image.Image) -> tuple[dict[str, tuple[float, float]] | None, Image.Image | None]:
    """Titik tubuh penting + siluet orang (mask L) dari MediaPipe Pose."""
    lm = _pose()
    if lm is None:
        return None, None
    import mediapipe as mp

    res = lm.detect(mp.Image(image_format=mp.ImageFormat.SRGB, data=np.ascontiguousarray(np.asarray(img.convert("RGB")))))
    if not res.pose_landmarks:
        return None, None
    p = res.pose_landmarks[0]
    W, H = img.size
    idx = {"sl": 11, "sr": 12, "el": 13, "er": 14, "hl": 23, "hr": 24, "kl": 25, "kr": 26, "al": 27, "ar": 28}
    pts = {k: (p[i].x * W, p[i].y * H) for k, i in idx.items()}
    sil = None
    if res.segmentation_masks:
        arr = res.segmentation_masks[0].numpy_view()
        sil = Image.fromarray((np.squeeze(arr) > 0.5).astype(np.uint8) * 255, "L").resize((W, H))
    return pts, sil


def _landmarks(img: Image.Image) -> dict[str, tuple[float, float]] | None:
    return _detect(img)[0]


def _region(img: Image.Image, slot: str):
    """Mask area pakaian lama + titik tubuh. Kembalikan (mask, kotak area, titik, siluet)."""
    W, H = img.size
    pts, sil = _detect(img)
    if pts is None:  # proporsi standar foto seluruh badan
        pts = {"sl": (0.36 * W, 0.22 * H), "sr": (0.64 * W, 0.22 * H), "el": (0.3 * W, 0.38 * H),
               "er": (0.7 * W, 0.38 * H), "hl": (0.4 * W, 0.52 * H), "hr": (0.6 * W, 0.52 * H),
               "kl": (0.41 * W, 0.72 * H), "kr": (0.59 * W, 0.72 * H), "al": (0.42 * W, 0.92 * H),
               "ar": (0.58 * W, 0.92 * H)}
    sh_w = abs(pts["sl"][0] - pts["sr"][0])
    pad = 0.18 * sh_w
    xs = lambda *k: [pts[i][0] for i in k]  # noqa: E731
    ys = lambda *k: [pts[i][1] for i in k]  # noqa: E731
    if slot == "upper":
        x0, x1 = min(xs("sl", "sr", "el", "er")) - pad, max(xs("sl", "sr", "el", "er")) + pad
        y0, y1 = min(ys("sl", "sr")) - 0.25 * pad, max(ys("hl", "hr")) + 0.6 * pad
    elif slot == "lower":
        x0, x1 = min(xs("hl", "hr", "al", "ar")) - 1.8 * pad, max(xs("hl", "hr", "al", "ar")) + 1.8 * pad
        y0, y1 = min(ys("hl", "hr")) - 0.4 * pad, max(ys("al", "ar")) + 0.2 * pad
    else:  # terusan
        x0, x1 = min(xs("sl", "sr", "el", "er", "kl", "kr")) - pad, max(xs("sl", "sr", "el", "er", "kl", "kr")) + pad
        y0, y1 = min(ys("sl", "sr")) - 0.25 * pad, max(ys("kl", "kr")) + 0.8 * pad
    box = (max(0, int(x0)), max(0, int(y0)), min(W, int(x1)), min(H, int(y1)))
    mask = Image.new("L", (W, H), 0)
    ImageDraw.Draw(mask).rounded_rectangle(box, radius=int(0.15 * sh_w) or 4, fill=255)
    if sil is not None:
        # Hanya area tubuh (diperlebar sedikit untuk lengan baju/celana longgar) agar latar tidak dilukis ulang
        grow = max(3, int(0.12 * sh_w)) | 1  # ukuran filter harus ganjil
        body = sil.filter(ImageFilter.MaxFilter(grow))
        mask = Image.fromarray(np.minimum(np.asarray(mask), np.asarray(body)))
    return mask, box, pts, sil


# ------------------------------------------------------------------ inference
def _prompt(g: dict) -> str:
    color = (g.get("colors") or [{}])[0].get("name") or ""
    pattern = PATTERN_EN.get(g.get("pattern") or "", "")
    item = CATEGORY_EN.get(g["category"], "clothes")
    return f"a person wearing a {color} {pattern} {item}, fashion photo, realistic fabric, natural light".replace("  ", " ")


def _load_garment(path: str) -> Image.Image:
    """Foto pakaian tanpa latar; lubang di dalam pakaian (mis. garis putih) ditutup."""
    cloth = Image.open(path).convert("RGBA")
    alpha = np.asarray(cloth.getchannel("A")) > 127
    try:
        from scipy.ndimage import binary_closing, binary_fill_holes

        alpha = binary_fill_holes(binary_closing(alpha, iterations=3))
    except ImportError:
        pass
    cloth.putalpha(Image.fromarray(alpha.astype(np.uint8) * 255))
    bbox = cloth.getchannel("A").getbbox() or (0, 0, cloth.width, cloth.height)
    return cloth.crop(bbox)


def _placement(cloth: Image.Image, slot: str, pts: dict) -> tuple[int, int, int, int]:
    """Posisi & ukuran pakaian mengikuti tubuh, rasio asli foto pakaian dipertahankan."""
    sh_w = abs(pts["sl"][0] - pts["sr"][0])
    sh_y = (pts["sl"][1] + pts["sr"][1]) / 2
    hip_x = (pts["hl"][0] + pts["hr"][0]) / 2
    hip_y = (pts["hl"][1] + pts["hr"][1]) / 2
    ank_y = (pts["al"][1] + pts["ar"][1]) / 2
    ratio = cloth.height / max(1, cloth.width)
    if slot == "lower":
        top = hip_y - 0.5 * sh_w  # pinggang di atas sendi pinggul
        hip_w = abs(pts["hl"][0] - pts["hr"][0])
        if ratio < 1.1:
            # Celana pendek/rok: lebar mengikuti pinggul (foto flat-lay sedikit lebih lebar dari badan)
            w = max(hip_w * 2.45, sh_w * 1.0)
            h = w * ratio
        else:
            # Celana panjang: panjang dari pinggang sampai mata kaki
            h = (ank_y - top) * 1.04
            w = max(h / ratio, hip_w * 2.45)  # cukup lebar menutup pinggul
        cx = hip_x
    else:
        w = sh_w * 1.6  # lebar baju + lengan pendek
        h = w * ratio
        top = sh_y - 0.22 * sh_w  # garis leher di atas bahu
        cx = (pts["sl"][0] + pts["sr"][0]) / 2
    return int(cx - w / 2), int(top), int(cx + w / 2), int(top + h)


def _paste_garment(base: Image.Image, cloth: Image.Image, place: tuple[int, int, int, int]):
    """Tempel pakaian; kembalikan (gambar, alpha pakaian ukuran penuh)."""
    x0, y0, x1, y1 = place
    cloth = cloth.resize((max(1, x1 - x0), max(1, y1 - y0)), Image.LANCZOS)
    layer = Image.new("RGBA", base.size, (0, 0, 0, 0))
    layer.paste(cloth, (x0, y0), cloth)
    out = base.convert("RGBA")
    out.alpha_composite(layer)
    return out.convert("RGB"), layer.getchannel("A")


def _leftover_old(person: Image.Image, pts: dict, sil, cloth_alpha: Image.Image) -> Image.Image | None:
    """Piksel pakaian bawah lama (warna mirip titik tengah pinggul) yang tidak tertutup celana baru."""
    W, H = person.size
    rgb = np.asarray(person.convert("RGB")).astype(np.int16)
    hx = int((pts["hl"][0] + pts["hr"][0]) / 2)
    hy = int((pts["hl"][1] + pts["hr"][1]) / 2)
    sh_w = abs(pts["sl"][0] - pts["sr"][0])
    r = max(3, int(0.05 * sh_w))
    patch = rgb[max(0, hy - r):hy + r, max(0, hx - r):hx + r].reshape(-1, 3)
    if not len(patch):
        return None
    old = np.median(patch, axis=0)
    border = np.concatenate([rgb[0], rgb[-1], rgb[:, 0], rgb[:, -1]])
    if np.abs(np.median(border, axis=0) - old).sum() < 60:
        return None  # warna pakaian lama mirip latar, tidak perlu dibersihkan
    near = np.abs(rgb - old).sum(axis=2) < 75
    covered = np.asarray(cloth_alpha) > 127
    rows = np.where(covered.any(axis=1))[0]
    if not len(rows):
        return None
    # Mulai sedikit di atas pinggang celana baru (atasan di foto tidak ikut diubah)
    y0 = int(max(hy - 0.7 * sh_w, rows[0] - 0.08 * sh_w))
    y1 = int(max(pts["kl"][1], pts["kr"][1]))
    x0, x1 = int(hx - 1.1 * sh_w), int(hx + 1.1 * sh_w)
    band = np.zeros((H, W), bool)
    band[max(0, y0):min(H, y1), max(0, x0):min(W, x1)] = True
    left = near & band & ~covered
    if sil is not None:
        left &= np.asarray(sil.filter(ImageFilter.MaxFilter(5))) > 127
    if left.sum() < 0.002 * W * H:
        return None
    m = Image.fromarray((left * 255).astype(np.uint8)).filter(ImageFilter.MedianFilter(5))
    return m.filter(ImageFilter.MaxFilter(3))


def _cv_inpaint(img: Image.Image, mask: Image.Image) -> Image.Image:
    try:
        import cv2
    except ImportError:
        return img
    bgr = cv2.cvtColor(np.asarray(img), cv2.COLOR_RGB2BGR)
    out = cv2.inpaint(bgr, np.asarray(mask.filter(ImageFilter.MaxFilter(5))), 9, cv2.INPAINT_TELEA)
    return Image.fromarray(cv2.cvtColor(out, cv2.COLOR_BGR2RGB))


def _one_pass(pipe, person: Image.Image, g: dict, slot: str, seed: int) -> Image.Image:
    _old_mask, _box, pts, sil = _region(person, slot)
    cloth = _load_garment(g["path"])
    init, cloth_alpha = _paste_garment(person, cloth, _placement(cloth, slot, pts))
    # Area yang dirapikan AI = pakaian baru (diperlebar sedikit agar tepinya menyatu)
    grow = max(5, person.width // 60) | 1
    mask = cloth_alpha.point(lambda v: 255 if v > 127 else 0).filter(ImageFilter.MaxFilter(grow))
    left = None
    if slot == "lower":
        left = _leftover_old(person, pts, sil, cloth_alpha)
        if left is not None:
            # Sisa pakaian lama di samping celana baru: isi warna celana baru, lalu ikut dirapikan AI
            arr = np.asarray(cloth.convert("RGB"))[np.asarray(cloth.getchannel("A")) > 127]
            fill = tuple(int(v) for v in np.median(arr, axis=0)) if len(arr) else (128, 128, 128)
            init = init.copy()
            if pipe is None:
                init = _cv_inpaint(init, left)  # tanpa GPU: isi dari sekitarnya (latar/kulit)
            else:
                init.paste(Image.new("RGB", person.size, fill), mask=left)
            mask = Image.fromarray(np.maximum(np.asarray(mask), np.asarray(left.filter(ImageFilter.MaxFilter(grow)))))
    if pipe is None:
        soft = cloth_alpha.filter(ImageFilter.GaussianBlur(1.2))
        if slot == "lower" and left is not None:
            soft = Image.fromarray(np.maximum(np.asarray(soft), np.asarray(left.filter(ImageFilter.GaussianBlur(2)))))
        return Image.composite(init, person, soft)
    import torch

    adapter = "lower" if slot == "lower" else "upper"
    if adapter in getattr(pipe, "_wearwise_adapters", []):
        pipe.unet.set_adapter(adapter)
    gen = torch.Generator(device=pipe.device).manual_seed(seed)
    out = pipe(
        prompt=_prompt(g),
        negative_prompt="deformed, extra limbs, blurry, low quality, text, watermark, naked",
        image=init.resize((WORK_W, WORK_H)),
        mask_image=mask.resize((WORK_W, WORK_H)),
        height=WORK_H, width=WORK_W,
        num_inference_steps=STEPS, strength=STRENGTH, guidance_scale=GUIDANCE,
        generator=gen,
    ).images[0].resize(person.size, Image.LANCZOS)
    # Tempel hanya area mask (tepi dihaluskan) supaya wajah & latar asli tetap utuh
    soft = mask.filter(ImageFilter.GaussianBlur(max(2, person.width // 80)))
    return Image.composite(out, person, soft)


def _try_idm(person: Image.Image, g: dict) -> Image.Image | None:
    """Atasan lewat IDM-VTON; None jika gagal (lalu dipakai SD + LoRA)."""
    try:
        from worker import idm_space

        pts = _region(person, "upper")[2]
        sh_w = abs(pts["sl"][0] - pts["sr"][0])
        neck_y = (pts["sl"][1] + pts["sr"][1]) / 2 - 0.35 * sh_w
        pattern = PATTERN_EN.get(g.get("pattern") or "", "")
        desc = f"{pattern} {CATEGORY_EN.get(g['category'], 'top')}".strip()
        return idm_space.tryon_upper(person, g["path"], desc, neck_y=int(neck_y))
    except Exception as e:  # kuota habis, antrean penuh, Space mati, dll.
        log.warning("IDM-VTON gagal (%s); pakai SD + LoRA", str(e)[:200])
        return None


def run_tryon(person_path: str | Path, garments: list[dict], out_path: str | Path) -> dict:
    pipe = _pipe_or_none()
    person = Image.open(person_path).convert("RGB")
    model = MODEL_NAME if pipe is not None else "stub"
    # Bawahan dulu, lalu atasan (atasan biasanya menutupi pinggang celana)
    order = sorted(garments, key=lambda g: 0 if g["category"] in BOTTOMS else 1)
    for i, g in enumerate(order):
        slot = "lower" if g["category"] in BOTTOMS else ("full" if g["category"] == "terusan" else "upper")
        if slot == "upper" and ENGINE == "idm":
            res = _try_idm(person, g)
            if res is not None:
                person, model = res, "idm_vton"
                continue
        person = _one_pass(pipe, person, g, slot, seed=42 + i)
    person.save(out_path, "JPEG", quality=92)
    return {"path": str(out_path), "model": model}
