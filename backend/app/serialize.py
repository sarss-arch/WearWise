"""Ubah baris database menjadi response API (tambah signed URL, rapikan field)."""

from __future__ import annotations

from .store import Row, Store


def _url(store: Store, path: str | None) -> str | None:
    return store.signed_url(path) if path else None


def clothing(store: Store, row: Row) -> dict:
    return {
        **{k: row.get(k) for k in (
            "id", "name", "source", "category", "category_top3", "style", "pattern", "silhouette", "neckline",
            "colors", "anchors", "confidence", "corrected", "model_version", "created_at")},
        "image_url": _url(store, row.get("image_path")),
        "image_no_bg_url": _url(store, row.get("image_no_bg_path")),
    }


def body_profile(store: Store, row: Row) -> dict:
    return {
        **{k: row.get(k) for k in (
            "id", "height_cm", "body_shape", "body_conf", "body_probs", "measurements", "undertone",
            "undertone_conf", "skin_lab", "model_versions", "created_at", "updated_at")},
        "body_photo_url": _url(store, row.get("body_photo_path")),
        "face_photo_url": _url(store, row.get("face_photo_path")),
    }


def tryon(store: Store, row: Row) -> dict:
    return {
        "job_id": row["id"],
        **{k: row.get(k) for k in (
            "status", "trigger", "outfit_id", "clothes_id", "top_id", "bottom_id", "model",
            "duration_s", "error", "created_at")},
        "result_url": _url(store, row.get("result_path")) if row.get("status") == "done" else None,
    }
