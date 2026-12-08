"""Satu-satunya tempat backend menyentuh paket ml/ milik Bryan.

Jika paket belum di-install (`pip install -e ../ml`), folder ml/ di repo
ditambahkan ke sys.path supaya tetap bisa diimpor.
"""

import sys
from pathlib import Path

try:
    import pasin_ml  # noqa: F401
except ImportError:  # pragma: no cover
    sys.path.insert(0, str(Path(__file__).resolve().parents[2] / "ml"))

from pasin_ml import (  # noqa: E402,F401
    MODEL_VERSIONS,
    analyze_body,
    analyze_undertone,
    labels,
    run_tryon,
    scan_garment,
    score_outfit,
)
