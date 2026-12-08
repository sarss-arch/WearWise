"""Paket AI WearWise (pemilik: Bryan).

Backend dan worker HANYA memanggil fungsi yang diekspor di sini.
Saat ini fungsinya masih STUB (hasil contoh yang bentuknya sudah sesuai
kontrak) supaya backend & frontend bisa jalan sebelum model asli siap.
Ganti isi stub.py dengan modul asli (wardrobe.py, body.py, ...) tanpa
mengubah nama fungsi, argumen, dan bentuk hasilnya.
"""

from .stub import (  # noqa: F401
    MODEL_VERSIONS,
    analyze_body,
    analyze_undertone,
    run_tryon,
    scan_garment,
    score_outfit,
)
from . import labels  # noqa: F401
