"""Virtual try-on: antrean ke worker GPU (F10, F11)."""

from typing import Optional

from fastapi import APIRouter, Depends, File, Form, Query, UploadFile

from ..config import get_settings
from ..deps import CurrentUser, get_store, get_user
from ..errors import ApiError
from ..images import encode, new_path, read_image
from ..ml_adapter import labels
from ..schemas import ErrorResponse, Ok, TryonJob
from ..serialize import tryon
from ..services import get_owned, get_profile, require_consent
from ..store import Store

router = APIRouter(prefix="/tryon", tags=["try-on"])


@router.post("", response_model=TryonJob, status_code=202,
             responses={403: {"model": ErrorResponse}, 404: {"model": ErrorResponse},
                        409: {"model": ErrorResponse}, 429: {"model": ErrorResponse}})
async def create_job(
    clothes_id: Optional[str] = Form(None, description="Try-on satu pakaian"),
    outfit_id: Optional[str] = Form(None, description="Try-on outfit (atasan + bawahan)"),
    person_photo: Optional[UploadFile] = File(None, description="Frame webcam dari tombol Render HD; kosong = foto profil"),
    user: CurrentUser = Depends(get_user),
    store: Store = Depends(get_store),
):
    """Masukkan try-on ke antrean. Pantau dengan GET /tryon/{job_id} tiap 3 detik."""
    require_consent(store, user.id, body=True)
    if bool(clothes_id) == bool(outfit_id):
        raise ApiError("invalid_request", 422, "Isi salah satu: clothes_id atau outfit_id.")

    active = [j for j in store.select("tryon_history", {"user_id": user.id, "trigger": "user"})
              if j["status"] in ("queued", "running")]
    if len(active) >= get_settings().max_active_user_jobs:
        raise ApiError("too_many_jobs", 429)

    job = {"user_id": user.id, "trigger": "user", "status": "queued"}
    if outfit_id:
        o = get_owned(store, "outfits", outfit_id, user.id)
        job.update(outfit_id=o["id"], top_id=o["top_id"], bottom_id=o["bottom_id"], category="outfit")
    else:
        c = get_owned(store, "clothes", clothes_id, user.id)
        job.update(clothes_id=c["id"], category=labels.garment_slot(c["category"]))

    if person_photo is not None and person_photo.filename:
        img, _, _ = await read_image(person_photo)
        path = new_path(user.id, "tryon")
        store.upload(path, *encode(img))
        job["person_path"] = path
    else:
        profile = get_profile(store, user.id)
        if not profile or not profile.get("body_photo_path"):
            raise ApiError("profile_required", 409, "Ambil foto badan dulu, atau kirim foto dari kamera.")
        job["person_path"] = profile["body_photo_path"]

    return tryon(store, store.insert("tryon_history", job))


@router.get("", response_model=list[TryonJob])
def list_jobs(
    outfit_id: Optional[str] = None,
    limit: int = Query(30, ge=1, le=100),
    user: CurrentUser = Depends(get_user),
    store: Store = Depends(get_store),
):
    """Riwayat try-on (terbaru dulu). Filter outfit_id dipakai ruang pas."""
    where = {"user_id": user.id, **({"outfit_id": outfit_id} if outfit_id else {})}
    rows = store.select("tryon_history", where, order="created_at", desc=True, limit=limit)
    return [tryon(store, r) for r in rows]


@router.get("/{job_id}", response_model=TryonJob, responses={404: {"model": ErrorResponse}})
def get_job(job_id: str, user: CurrentUser = Depends(get_user), store: Store = Depends(get_store)):
    return tryon(store, get_owned(store, "tryon_history", job_id, user.id))


@router.delete("/{job_id}", response_model=Ok, responses={404: {"model": ErrorResponse}})
def delete_job(job_id: str, user: CurrentUser = Depends(get_user), store: Store = Depends(get_store)):
    job = get_owned(store, "tryon_history", job_id, user.id)
    profile = get_profile(store, user.id)
    keep = {profile.get("body_photo_path")} if profile else set()
    store.remove([p for p in (job.get("result_path"), job.get("person_path")) if p and p not in keep])
    store.delete("tryon_history", {"id": job_id, "user_id": user.id})
    return {"ok": True}
