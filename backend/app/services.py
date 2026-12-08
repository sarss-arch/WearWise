"""Logika yang dipakai beberapa router: persetujuan, rekomendasi, pra-render."""

from __future__ import annotations

from datetime import datetime, timezone

from .config import get_settings
from .errors import ApiError
from .ml_adapter import labels, score_outfit
from .store import Row, Store


# ------------------------------------------------------------------ consent
def latest_consent(store: Store, user_id: str) -> Row | None:
    rows = store.select("consents", {"user_id": user_id}, order="created_at", desc=True, limit=1)
    return rows[0] if rows else None


def require_consent(store: Store, user_id: str, *, body: bool = False, face: bool = False) -> Row:
    c = latest_consent(store, user_id)
    if not c or (body and not c["body_photo"]) or (face and not c["face_photo"]):
        raise ApiError("consent_required", 403)
    return c


# ------------------------------------------------------------------ helpers
def get_profile(store: Store, user_id: str) -> Row | None:
    rows = store.select("body_profiles", {"user_id": user_id}, limit=1)
    return rows[0] if rows else None


def get_owned(store: Store, table: str, row_id: str, user_id: str) -> Row:
    rows = store.select(table, {"id": row_id, "user_id": user_id}, limit=1)
    if not rows:
        raise ApiError("not_found", 404)
    return rows[0]


# ------------------------------------------------------------------ rekomendasi
def score_pair(store: Store, user_id: str, profile: Row, top: Row, bottom: Row | None) -> Row:
    """Hitung skor satu pasangan lalu simpan/perbarui di tabel outfits."""
    slot_top = labels.garment_slot(top["category"])
    if bottom is None and slot_top != "one_piece":
        raise ApiError("wrong_category", 422)
    if bottom is not None and (slot_top != "top" or labels.garment_slot(bottom["category"]) != "bottom"):
        raise ApiError("wrong_category", 422)
    res = score_outfit(top, bottom, {"body_shape": profile["body_shape"], "undertone": profile["undertone"]})
    style = top["style"] if bottom is None or top["style"] == bottom["style"] else None
    return store.upsert("outfits", {
        "user_id": user_id,
        "top_id": top["id"],
        "bottom_id": bottom["id"] if bottom else None,
        "score": res["score"],
        "components": res["components"],
        "reasons": res["reasons"],
        "style": style,
        "scorer_version": res.get("scorer_version"),
    }, on_conflict=["user_id", "top_id", "bottom_id"])


def recompute_outfits(store: Store, user_id: str, profile: Row) -> list[Row]:
    """Skor semua kombinasi atasan x bawahan + terusan. Kembalikan terurut skor."""
    clothes = store.select("clothes", {"user_id": user_id})
    tops = [c for c in clothes if labels.garment_slot(c["category"]) == "top"]
    bottoms = [c for c in clothes if labels.garment_slot(c["category"]) == "bottom"]
    singles = [c for c in clothes if labels.garment_slot(c["category"]) == "one_piece"]
    out = [score_pair(store, user_id, profile, t, b) for t in tops for b in bottoms]
    out += [score_pair(store, user_id, profile, s, None) for s in singles]
    return sorted(out, key=lambda r: r["score"], reverse=True)


# ------------------------------------------------------------------ pra-render
def enqueue_prerender(store: Store, user_id: str, profile: Row, outfits: list[Row]) -> int:
    """Masukkan try-on outfit teratas ke antrean (dibatasi per hari). Kembalikan jumlah job baru."""
    s = get_settings()
    consent = latest_consent(store, user_id)
    if not consent or not consent["body_photo"] or not profile.get("body_photo_path"):
        return 0
    existing = store.select("tryon_history", {"user_id": user_id, "trigger": "prerender"})
    today = datetime.now(timezone.utc).date().isoformat()
    used_today = sum(1 for j in existing if str(j["created_at"]).startswith(today))
    have = {j.get("outfit_id") for j in existing if j["status"] != "failed"}
    added = 0
    for o in outfits[: s.prerender_top_n]:
        if used_today + added >= s.prerender_daily_limit:
            break
        if o["id"] in have:
            continue
        store.insert("tryon_history", {
            "user_id": user_id,
            "trigger": "prerender",
            "outfit_id": o["id"],
            "top_id": o["top_id"],
            "bottom_id": o["bottom_id"],
            "person_path": profile["body_photo_path"],
            "category": "outfit",
            "status": "queued",
        })
        added += 1
    return added
