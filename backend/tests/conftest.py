import io
import os
import sys
from pathlib import Path

import pytest
from PIL import Image, ImageDraw

os.environ["STORE"] = "memory"
os.environ["INLINE_WORKER"] = "false"  # tes menjalankan worker secara manual
# Tes memakai gambar sintetis: paksa jalur ringan (tanpa file model) agar hasil tetap sama
# di laptop yang sudah punya ml/weights/ maupun di CI.
for _var in ("PASIN_WARDROBE_ONNX", "PASIN_BODY_MODEL", "PASIN_POSE_TASK", "PASIN_FACE_TASK"):
    os.environ[_var] = "/nonexistent/" + _var.lower()
sys.path.insert(0, str(Path(__file__).resolve().parents[1]))

from fastapi.testclient import TestClient  # noqa: E402

from app.config import get_settings  # noqa: E402
from app.deps import reset_memory_store  # noqa: E402
from app.main import app  # noqa: E402


@pytest.fixture()
def store():
    get_settings.cache_clear()
    return reset_memory_store()


@pytest.fixture()
def client(store):
    with TestClient(app) as c:
        yield c


def auth(name: str = "alicia") -> dict:
    return {"Authorization": f"Bearer dev-{name}"}


def png(color=(30, 60, 160), size=(400, 600), shape=True) -> bytes:
    img = Image.new("RGB", size, "white")
    if shape:
        ImageDraw.Draw(img).rectangle([size[0] // 5, size[1] // 6, size[0] * 4 // 5, size[1] * 5 // 6], fill=color)
    buf = io.BytesIO()
    img.save(buf, "PNG")
    return buf.getvalue()


def files(**named: bytes) -> dict:
    return {k: (f"{k}.png", v, "image/png") for k, v in named.items()}
