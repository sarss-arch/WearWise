"""Tulis ulang docs/openapi.yaml dari kode FastAPI.

Jalankan setiap kali endpoint/skema berubah:  python scripts/export_openapi.py
Frontend membuat tipe TypeScript dari file ini (openapi-typescript).
"""

import os
import sys
from pathlib import Path

import yaml

os.environ.setdefault("STORE", "memory")
os.environ.setdefault("INLINE_WORKER", "false")
ROOT = Path(__file__).resolve().parents[2]
sys.path.insert(0, str(ROOT / "backend"))

from app.main import app  # noqa: E402

out = ROOT / "docs" / "openapi.yaml"
out.write_text(yaml.safe_dump(app.openapi(), sort_keys=False, allow_unicode=True))
print(f"ditulis: {out.relative_to(ROOT)}")
