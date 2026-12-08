"""GET /health, POST|GET /consent, POST /feedback."""

from fastapi import APIRouter, Depends

from ..config import get_settings
from ..deps import CurrentUser, get_store, get_user
from ..errors import ApiError
from ..ml_adapter import MODEL_VERSIONS
from ..schemas import Consent, ConsentIn, Feedback, FeedbackIn, Health
from ..services import get_owned, latest_consent
from ..store import Store

router = APIRouter()


@router.get("/health", response_model=Health, tags=["sistem"])
def health():
    """Status server + versi model yang sedang dipakai (ditampilkan saat demo)."""
    return {"status": "ok", "store": get_settings().store, "model_versions": MODEL_VERSIONS}


@router.post("/consent", response_model=Consent, tags=["persetujuan"])
def give_consent(body: ConsentIn, user: CurrentUser = Depends(get_user), store: Store = Depends(get_store)):
    """Simpan persetujuan (selalu baris baru, sebagai riwayat)."""
    return store.insert("consents", {"user_id": user.id, **body.model_dump()})


@router.get("/consent", response_model=Consent, tags=["persetujuan"])
def get_consent(user: CurrentUser = Depends(get_user), store: Store = Depends(get_store)):
    """Persetujuan terakhir pengguna."""
    c = latest_consent(store, user.id)
    if not c:
        raise ApiError("not_found", 404, "Belum ada persetujuan.")
    return c


@router.post("/feedback", response_model=Feedback, tags=["feedback"])
def give_feedback(body: FeedbackIn, user: CurrentUser = Depends(get_user), store: Store = Depends(get_store)):
    """Nilai 1-5 hasil try-on dan/atau pilihan outfit (bahan laporan uji responden)."""
    if body.tryon_id:
        get_owned(store, "tryon_history", body.tryon_id, user.id)
    if body.outfit_id:
        get_owned(store, "outfits", body.outfit_id, user.id)
    return store.insert("feedback", {"user_id": user.id, **body.model_dump()})
