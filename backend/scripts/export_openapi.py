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

# Nama status HTTP berbeda antar versi Python (mis. 422 "Unprocessable Entity" di 3.11,
# "Unprocessable Content" di 3.13). Samakan supaya file ini identik di laptop mana pun & CI.
STATUS_TEXT = {
    "200": "Berhasil", "202": "Diterima (masuk antrean)", "401": "Belum login",
    "403": "Tidak diizinkan", "404": "Tidak ditemukan", "409": "Butuh data lain dulu",
    "413": "File terlalu besar", "415": "Format file tidak didukung",
    "422": "Data tidak valid", "429": "Terlalu banyak permintaan",
}

spec = app.openapi()
for ops in spec.get("paths", {}).values():
    for op in ops.values():
        for code, resp in op.get("responses", {}).items():
            if code in STATUS_TEXT:
                resp["description"] = STATUS_TEXT[code]

out = ROOT / "docs" / "openapi.yaml"
out.write_text(yaml.safe_dump(spec, sort_keys=False, allow_unicode=True))
print(f"ditulis: {out.relative_to(ROOT)}")
