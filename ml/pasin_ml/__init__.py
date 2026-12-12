"""Paket AI WearWise (pemilik: Bryan).

Backend dan worker HANYA memanggil fungsi yang diekspor di sini.
Modul `wardrobe`, `body`, dan `recommender` sudah memakai implementasi asli,
sedangkan `run_tryon` sementara masih menggunakan `stub.py`.
"""

from . import labels  # noqa: F401
from .body import (  # noqa: F401
    BODY_MODEL_VERSION,
    UNDERTONE_MODEL_VERSION,
    analyze_body,
    analyze_undertone,
)
from .recommender import SCORER_VERSION, score_outfit  # noqa: F401
from .stub import MODEL_VERSIONS as _STUB_VERSIONS, run_tryon  # noqa: F401
from .wardrobe import MODEL_VERSION as WARDROBE_MODEL_VERSION, scan_garment  # noqa: F401

MODEL_VERSIONS = {
    "wardrobe": WARDROBE_MODEL_VERSION,
    "body": BODY_MODEL_VERSION,
    "undertone": UNDERTONE_MODEL_VERSION,
    "scorer": SCORER_VERSION,
    "tryon": _STUB_VERSIONS["tryon"],
}

__all__ = [
    "MODEL_VERSIONS",
    "analyze_body",
    "analyze_undertone",
    "labels",
    "run_tryon",
    "scan_garment",
    "score_outfit",
]
