"""Label resmi WearWise (Kontrak bagian 1).

Satu-satunya sumber kebenaran untuk nilai enum. Migrasi database
(backend/supabase/migrations) dan urutan kelas di file ONNX harus sama.
Perubahan di file ini wajib disetujui Saras (integration owner).
"""

CATEGORY = [
    "kaos", "kemeja", "hoodie_sweater", "jaket_outer",
    "celana_panjang", "celana_pendek", "rok",
    "terusan",  # ditambahkan 2026-12: proposal menguji try-on terusan
]
TOP_CATEGORIES = {"kaos", "kemeja", "hoodie_sweater", "jaket_outer"}
BOTTOM_CATEGORIES = {"celana_panjang", "celana_pendek", "rok"}
ONE_PIECE_CATEGORIES = {"terusan"}

STYLE = ["kasual", "formal", "sporty"]
PATTERN = ["polos", "garis", "kotak"]
SILHOUETTE = ["pas_badan", "longgar", "a_line", "lurus", "peplum"]
NECKLINE = ["bulat", "v", "kerah", "sabrina", "turtleneck"]  # None untuk bawahan
BODY_SHAPE = ["hourglass", "pear", "rectangle", "apple", "inverted_triangle"]
UNDERTONE = ["warm", "neutral", "cool"]
TRYON_STATUS = ["queued", "running", "done", "failed"]

RETAKE_THRESHOLD = 0.6        # di bawah ini -> retake = True
NOT_CLOTHING_THRESHOLD = 0.4  # keyakinan kategori di bawah ini -> bukan pakaian


def garment_slot(category: str) -> str:
    """'top', 'bottom', atau 'one_piece' untuk sebuah kategori."""
    if category in TOP_CATEGORIES:
        return "top"
    if category in BOTTOM_CATEGORIES:
        return "bottom"
    if category in ONE_PIECE_CATEGORIES:
        return "one_piece"
    raise ValueError(f"kategori tidak dikenal: {category}")
