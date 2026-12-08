"""DELETE /me: hapus akun + semua data + semua file (UU PDP)."""

from fastapi import APIRouter, Depends

from ..deps import CurrentUser, get_admin_store, get_user
from ..schemas import Ok

router = APIRouter(tags=["akun"])

# Urutan: anak dulu, baru induk.
_TABLES = ["feedback", "tryon_history", "outfits", "clothes", "body_profiles", "consents", "profiles"]


@router.delete("/me", response_model=Ok)
def delete_me(user: CurrentUser = Depends(get_user)):
    admin = get_admin_store()
    files = admin.list_files(f"{user.id}/")
    for i in range(0, len(files), 100):
        admin.remove(files[i:i + 100])
    for t in _TABLES:
        admin.delete(t, {"user_id": user.id})
    admin.delete_auth_user(user.id)
    return {"ok": True}
