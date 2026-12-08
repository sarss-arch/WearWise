"""Profil tubuh & undertone (F3, F4)."""

from datetime import datetime, timezone

from fastapi import APIRouter, Depends, File, Form, UploadFile

from ..deps import CurrentUser, get_store, get_user
from ..errors import ApiError
from ..images import encode, new_path, read_image
from ..ml_adapter import analyze_body, analyze_undertone
from ..schemas import BodyProfile, ErrorResponse, Ok
from ..serialize import body_profile
from ..services import get_profile, require_consent
from ..store import Store

router = APIRouter(prefix="/body", tags=["profil"])


def _drop_prerender(store: Store, user_id: str) -> None:
    """Hasil pra-render lama memakai foto lama -> hapus."""
    old = store.select("tryon_history", {"user_id": user_id, "trigger": "prerender"})
    store.remove([j["result_path"] for j in old if j.get("result_path")])
    store.delete("tryon_history", {"user_id": user_id, "trigger": "prerender"})


@router.post("/analyze", response_model=BodyProfile,
             responses={403: {"model": ErrorResponse}, 422: {"model": ErrorResponse}})
async def analyze(
    body_image: UploadFile = File(..., description="Foto seluruh badan"),
    face_image: UploadFile = File(..., description="Foto wajah"),
    height_cm: int = Form(..., ge=120, le=220),
    user: CurrentUser = Depends(get_user),
    store: Store = Depends(get_store),
):
    """Analisis foto tubuh + wajah. Galat `retake_photo` jika keyakinan < 0,6."""
    require_consent(store, user.id, body=True, face=True)
    body_img, _, _ = await read_image(body_image)
    face_img, _, _ = await read_image(face_image)

    b = analyze_body(body_img, height_cm)
    if b.get("error") == "no_person":
        raise ApiError("no_person", 422)
    u = analyze_undertone(face_img)
    if u.get("error") == "no_face":
        raise ApiError("no_face", 422)
    if b["retake"]:
        raise ApiError("retake_photo", 422, "Foto badan kurang jelas. Berdiri tegak, cahaya terang, kepala sampai kaki terlihat.")
    if u["retake"]:
        raise ApiError("retake_photo", 422, "Foto wajah kurang jelas. Hadap kamera di cahaya alami.")

    old = get_profile(store, user.id)
    body_path, face_path = new_path(user.id, "body"), new_path(user.id, "face")
    store.upload(body_path, *encode(body_img))
    store.upload(face_path, *encode(face_img))

    row = store.upsert("body_profiles", {
        "user_id": user.id,
        "height_cm": height_cm,
        "body_shape": b["body_shape"],
        "body_conf": b["confidence"],
        "body_probs": b["probabilities"],
        "measurements": b.get("measurements", {}),
        "undertone": u["undertone"],
        "undertone_conf": u["confidence"],
        "skin_lab": u.get("lab", {}),
        "body_photo_path": body_path,
        "face_photo_path": face_path,
        "model_versions": {"body": b.get("model_version"), "undertone": u.get("model_version")},
        "updated_at": datetime.now(timezone.utc).isoformat(),
    }, on_conflict=["user_id"])

    if old:
        store.remove([p for p in (old.get("body_photo_path"), old.get("face_photo_path")) if p])
        _drop_prerender(store, user.id)
    return body_profile(store, row)


@router.get("/profile", response_model=BodyProfile, responses={404: {"model": ErrorResponse}})
def read_profile(user: CurrentUser = Depends(get_user), store: Store = Depends(get_store)):
    row = get_profile(store, user.id)
    if not row:
        raise ApiError("not_found", 404, "Profil tubuh belum dibuat.")
    return body_profile(store, row)


@router.delete("/profile", response_model=Ok)
def delete_profile(user: CurrentUser = Depends(get_user), store: Store = Depends(get_store)):
    """Hapus profil tubuh + foto tubuh/wajah + hasil pra-render."""
    row = get_profile(store, user.id)
    if row:
        store.remove([p for p in (row.get("body_photo_path"), row.get("face_photo_path")) if p])
        store.delete("body_profiles", {"user_id": user.id})
        _drop_prerender(store, user.id)
    return {"ok": True}
