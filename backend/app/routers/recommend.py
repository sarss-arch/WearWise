"""Rekomendasi outfit & cek kecocokan (F8, F9) + memicu pra-render try-on."""

from typing import Optional

from fastapi import APIRouter, Depends, Query

from ..deps import CurrentUser, get_store, get_user
from ..errors import ApiError
from ..schemas import ErrorResponse, Outfit, ScoreIn, Style
from ..serialize import clothing, tryon
from ..services import enqueue_prerender, get_owned, get_profile, recompute_outfits, score_pair
from ..store import Row, Store

router = APIRouter(prefix="/recommend", tags=["rekomendasi"])


def _need_profile(store: Store, user_id: str) -> Row:
    profile = get_profile(store, user_id)
    if not profile:
        raise ApiError("profile_required", 409)
    return profile


def _expand(store: Store, outfit: Row, items: dict[str, Row], jobs: dict[str, Row]) -> dict:
    job = jobs.get(outfit["id"])
    return {
        "id": outfit["id"],
        "score": outfit["score"],
        "components": outfit["components"],
        "reasons": outfit["reasons"],
        "top": clothing(store, items[outfit["top_id"]]),
        "bottom": clothing(store, items[outfit["bottom_id"]]) if outfit.get("bottom_id") else None,
        "tryon": tryon(store, job) if job else None,
    }


@router.post("/score", response_model=Outfit,
             responses={404: {"model": ErrorResponse}, 409: {"model": ErrorResponse}, 422: {"model": ErrorResponse}})
def score(body: ScoreIn, user: CurrentUser = Depends(get_user), store: Store = Depends(get_store)):
    """Skor satu pasangan pilihan pengguna (atasan + bawahan, atau satu terusan)."""
    profile = _need_profile(store, user.id)
    top = get_owned(store, "clothes", body.top_id, user.id)
    bottom = get_owned(store, "clothes", body.bottom_id, user.id) if body.bottom_id else None
    outfit = score_pair(store, user.id, profile, top, bottom)
    items = {top["id"]: top, **({bottom["id"]: bottom} if bottom else {})}
    return _expand(store, outfit, items, {})


@router.get("/outfits", response_model=list[Outfit], responses={409: {"model": ErrorResponse}})
def outfits(
    limit: int = Query(5, ge=1, le=20),
    style: Optional[Style] = None,
    user: CurrentUser = Depends(get_user),
    store: Store = Depends(get_store),
):
    """Outfit terbaik dari lemari pengguna, terurut skor. Ikut memasukkan
    try-on outfit teratas ke antrean pra-render (ruang pas)."""
    profile = _need_profile(store, user.id)
    ranked = recompute_outfits(store, user.id, profile)
    if style:
        ranked = [o for o in ranked if o.get("style") == style]
    top_n = ranked[:limit]
    enqueue_prerender(store, user.id, profile, top_n)

    items = {c["id"]: c for c in store.select("clothes", {"user_id": user.id})}
    jobs: dict[str, Row] = {}
    for j in store.select("tryon_history", {"user_id": user.id}, order="created_at"):
        # hanya hasil dari foto badan yang sekarang (setelah ganti foto, hasil lama tidak dipakai)
        if j.get("outfit_id") and j["status"] != "failed" and j.get("person_path") == profile.get("body_photo_path"):
            jobs[j["outfit_id"]] = j  # yang terbaru menang
    return [_expand(store, o, items, jobs) for o in top_n]
