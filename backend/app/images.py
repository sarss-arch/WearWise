"""Validasi & penyimpanan file foto yang diunggah."""

from __future__ import annotations

import io
import uuid

from fastapi import UploadFile
from PIL import Image, ImageOps, ImageStat, UnidentifiedImageError

from .config import get_settings
from .errors import ApiError

_ALLOWED = {"JPEG": "image/jpeg", "PNG": "image/png", "WEBP": "image/webp"}
MAX_SIDE = 2048  # foto lebih besar diperkecil: hemat penyimpanan & waktu AI
Image.MAX_IMAGE_PIXELS = 40_000_000  # tolak "bom dekompresi" (file kecil, piksel raksasa)


async def read_image(upload: UploadFile) -> tuple[Image.Image, bytes, str]:
    """Baca & validasi foto. Kembalikan (gambar PIL, bytes JPEG/PNG, content-type)."""
    data = await upload.read()
    limit = get_settings().max_upload_mb * 1024 * 1024
    if len(data) > limit:
        raise ApiError("file_too_large", 413)
    try:
        img = Image.open(io.BytesIO(data))
        fmt = img.format
        img.load()
    except Image.DecompressionBombError:
        raise ApiError("file_too_large", 413)
    except (UnidentifiedImageError, OSError):
        raise ApiError("unsupported_format", 415)
    if fmt not in _ALLOWED:
        raise ApiError("unsupported_format", 415)
    img = ImageOps.exif_transpose(img)  # foto HP sering terbalik tanpa ini
    if max(img.size) > MAX_SIDE:
        img.thumbnail((MAX_SIDE, MAX_SIDE), Image.LANCZOS)
    if img.mode in ("RGBA", "LA") or (img.mode == "P" and "transparency" in img.info):
        # PNG transparan: tempel di latar terang. Area transparan yang jadi hitam
        # membuat model bentuk tubuh & warna salah baca.
        rgba = img.convert("RGBA")
        flat = Image.new("RGB", rgba.size, (240, 238, 240))
        flat.paste(rgba, mask=rgba.getchannel("A"))
        img = flat
    if max(ImageStat.Stat(img.convert("L")).stddev) < 2:  # satu warna saja = gambar kosong
        raise ApiError("blank_image", 422)
    return img, data, _ALLOWED[fmt]


def encode(img: Image.Image, fmt: str = "JPEG") -> tuple[bytes, str]:
    buf = io.BytesIO()
    if fmt == "PNG":
        img.save(buf, "PNG")
        return buf.getvalue(), "image/png"
    img.convert("RGB").save(buf, "JPEG", quality=90)
    return buf.getvalue(), "image/jpeg"


def new_path(user_id: str, folder: str, ext: str = "jpg") -> str:
    return f"{user_id}/{folder}/{uuid.uuid4().hex}.{ext}"
