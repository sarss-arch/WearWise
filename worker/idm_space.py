"""Try-on atasan lewat IDM-VTON (Hugging Face Space `yisol/IDM-VTON`, sama seperti notebook Bryan).

Hasil IDM-VTON mengikuti lekuk badan jauh lebih baik daripada tempel + inpainting,
tapi Space ini hanya mendukung ATASAN dan ikut sedikit mengubah wajah. Karena itu:
- hanya dipakai untuk atasan (bawahan & terusan tetap SD + LoRA),
- area yang tidak berubah (wajah, latar, bawahan) dikembalikan ke foto asli.

Catatan: foto dikirim ke server Hugging Face. Kuota GPU gratis terbatas; isi HF_TOKEN
(akun Hugging Face gratis) agar kuota lebih besar. Jika gagal/terlalu lama, pemanggil
otomatis kembali ke SD + LoRA.
"""

from __future__ import annotations

import logging
import os
import tempfile

import numpy as np
from PIL import Image, ImageFilter

log = logging.getLogger("wearwise.idm")

SPACE = os.environ.get("IDM_SPACE", "yisol/IDM-VTON")
TIMEOUT_S = int(os.environ.get("IDM_TIMEOUT", "120"))
STEPS = int(os.environ.get("IDM_STEPS", "30"))

_client = None


def _get_client():
    global _client
    if _client is None:
        from gradio_client import Client

        token = os.environ.get("HF_TOKEN") or None
        if not token:  # pakai login `hf auth login` di mesin ini bila ada (kuota akun, bukan anonim)
            try:
                from huggingface_hub import get_token

                token = get_token()
            except Exception:  # noqa: BLE001
                token = None
        _client = Client(SPACE, token=token, verbose=False)
    return _client


def _flatten(path: str, out: str) -> None:
    im = Image.open(path)
    if im.mode in ("RGBA", "LA", "P"):
        rgba = im.convert("RGBA")
        bg = Image.new("RGB", rgba.size, (255, 255, 255))
        bg.paste(rgba, mask=rgba.getchannel("A"))
        im = bg
    im.convert("RGB").save(out, "JPEG", quality=95)


def tryon_upper(person: Image.Image, garment_path: str, description: str, neck_y: int | None = None) -> Image.Image:
    """Pakaikan atasan ke `person`. Raise exception jika Space gagal/timeout."""
    from gradio_client import handle_file

    with tempfile.TemporaryDirectory() as tmp:
        p_path, g_path = f"{tmp}/person.jpg", f"{tmp}/garment.jpg"
        person.save(p_path, "JPEG", quality=95)
        _flatten(garment_path, g_path)
        job = _get_client().submit(
            dict={"background": handle_file(p_path), "layers": [], "composite": None},
            garm_img=handle_file(g_path),
            garment_des=description,
            is_checked=True,
            is_checked_crop=False,
            denoise_steps=STEPS,
            seed=42,
            api_name="/tryon",
        )
        out_path, _mask_path = job.result(timeout=TIMEOUT_S)
        out = Image.open(out_path).convert("RGB").resize(person.size, Image.LANCZOS)

    # Ambil hanya bagian yang benar-benar berubah (baju), sisanya foto asli
    diff = np.abs(np.asarray(out, dtype=np.int16) - np.asarray(person, dtype=np.int16)).max(axis=2)
    mask = Image.fromarray(((diff > 28) * 255).astype(np.uint8), "L")
    k = max(5, person.width // 70) | 1
    mask = mask.filter(ImageFilter.MaxFilter(k)).filter(ImageFilter.MinFilter(k))  # tutup celah kecil
    mask = mask.filter(ImageFilter.MaxFilter(k))
    if neck_y is not None:  # wajah & rambut selalu dari foto asli
        arr = np.asarray(mask).copy()
        arr[: max(0, int(neck_y)), :] = 0
        mask = Image.fromarray(arr)
    mask = mask.filter(ImageFilter.GaussianBlur(max(2, person.width // 120)))
    return Image.composite(out, person, mask)
