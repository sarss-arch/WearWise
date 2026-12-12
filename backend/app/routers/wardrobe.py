"""Lemari & impor toko online (F5, F6, F7)."""

from typing import Literal, Optional

from fastapi import APIRouter, Depends, File, Form, Query, UploadFile

from ..deps import CurrentUser, get_store, get_user
from ..errors import ApiError
from ..images import encode, new_path, read_image
from ..ml_adapter import labels, scan_garment
from ..schemas import Category, Clothing, ClothingPatch, ErrorResponse, Ok, Style
from ..serialize import clothing
from ..services import get_owned
from ..store import Store

router = APIRouter(tags=["lemari"])


async def _scan_and_save(img, user_id: str, source: str, store: Store, name: Optional[str] = None) -> dict:
    res = scan_garment(img)
    if res["confidence"].get("category", 1) < labels.NOT_CLOTHING_THRESHOLD:
        raise ApiError("not_clothing", 422)
    image_path = new_path(user_id, "clothes")
    store.upload(image_path, *encode(img))
    no_bg_path = None
    if res.get("image_no_bg") is not None:
        no_bg_path = new_path(user_id, "clothes", "png")
        store.upload(no_bg_path, *encode(res["image_no_bg"], "PNG"))
    row = store.insert("clothes", {
        "user_id": user_id,
        "name": (name or "").strip()[:80] or None,
        "source": source,
        "category": res["category"],
        "category_top3": res["category_top3"],
        "style": res["style"],
        "pattern": res["pattern"],
        "silhouette": res["silhouette"],
        "neckline": res["neckline"],
        "colors": res["colors"],
        "anchors": res.get("anchors"),
        "confidence": res.get("confidence", {}),
        "image_path": image_path,
        "image_no_bg_path": no_bg_path,
        "corrected": False,
        "model_version": res.get("model_version"),
    })
    return clothing(store, row)


@router.post("/wardrobe/scan", response_model=Clothing,
             responses={413: {"model": ErrorResponse}, 415: {"model": ErrorResponse}, 422: {"model": ErrorResponse}})
async def scan(
    image: UploadFile = File(..., description="Foto satu pakaian"),
    source: Literal["wardrobe", "ecommerce"] = Form("wardrobe"),
    name: Optional[str] = Form(None, max_length=80, description="Nama pakaian (opsional)"),
    user: CurrentUser = Depends(get_user),
    store: Store = Depends(get_store),
):
    """Unggah foto pakaian -> hapus latar, kategori, atribut, warna. Disimpan ke lemari."""
    img, _, _ = await read_image(image)
    return await _scan_and_save(img, user.id, source, store, name)


@router.post("/product/import", response_model=Clothing,
             responses={413: {"model": ErrorResponse}, 415: {"model": ErrorResponse}, 422: {"model": ErrorResponse}})
async def import_product(
    image: UploadFile = File(..., description="Tangkapan layar toko online"),
    crop_x: Optional[float] = Form(None, ge=0, le=1, description="Kotak potong, pecahan 0-1 dari lebar/tinggi"),
    crop_y: Optional[float] = Form(None, ge=0, le=1),
    crop_w: Optional[float] = Form(None, gt=0, le=1),
    crop_h: Optional[float] = Form(None, gt=0, le=1),
    name: Optional[str] = Form(None, max_length=80, description="Nama pakaian (opsional)"),
    user: CurrentUser = Depends(get_user),
    store: Store = Depends(get_store),
):
    """Tangkapan layar e-commerce; pengguna memilih kotak produk di frontend (crop_*)."""
    img, _, _ = await read_image(image)
    if None not in (crop_x, crop_y, crop_w, crop_h):
        W, H = img.size
        box = (int(crop_x * W), int(crop_y * H), int(min(1, crop_x + crop_w) * W), int(min(1, crop_y + crop_h) * H))
        if box[2] - box[0] < 32 or box[3] - box[1] < 32:
            raise ApiError("invalid_request", 422, "Kotak potong terlalu kecil.")
        img = img.crop(box)
    return await _scan_and_save(img, user.id, "ecommerce", store, name)


@router.get("/wardrobe", response_model=list[Clothing])
def list_wardrobe(
    category: Optional[Category] = None,
    style: Optional[Style] = None,
    source: Optional[Literal["wardrobe", "ecommerce"]] = None,
    user: CurrentUser = Depends(get_user),
    store: Store = Depends(get_store),
):
    where = {"user_id": user.id}
    for k, v in (("category", category), ("style", style), ("source", source)):
        if v:
            where[k] = v
    rows = store.select("clothes", where, order="created_at", desc=True)
    return [clothing(store, r) for r in rows]


@router.get("/wardrobe/{item_id}", response_model=Clothing, responses={404: {"model": ErrorResponse}})
def get_item(item_id: str, user: CurrentUser = Depends(get_user), store: Store = Depends(get_store)):
    return clothing(store, get_owned(store, "clothes", item_id, user.id))


@router.patch("/wardrobe/{item_id}", response_model=Clothing, responses={404: {"model": ErrorResponse}})
def correct_item(item_id: str, patch: ClothingPatch, user: CurrentUser = Depends(get_user),
                 store: Store = Depends(get_store)):
    """Koreksi atribut oleh pengguna. `corrected` jadi true (dipakai Bryan untuk evaluasi)."""
    item = get_owned(store, "clothes", item_id, user.id)
    changes = patch.model_dump(exclude_unset=True)
    category = changes.get("category", item["category"])
    if labels.garment_slot(category) == "bottom":
        changes["neckline"] = None
    old_slot = labels.garment_slot(item["category"])
    attrs_changed = any(k != "name" for k in changes)  # ganti nama saja bukan koreksi AI
    rows = store.update("clothes", {"id": item_id, "user_id": user.id},
                        {**changes, "corrected": item.get("corrected", False) or attrs_changed})
    if labels.garment_slot(category) != old_slot:  # skor lama tidak berlaku lagi
        store.delete("outfits", {"user_id": user.id, "top_id": item_id})
        store.delete("outfits", {"user_id": user.id, "bottom_id": item_id})
    return clothing(store, rows[0])


@router.delete("/wardrobe/{item_id}", response_model=Ok, responses={404: {"model": ErrorResponse}})
def delete_item(item_id: str, user: CurrentUser = Depends(get_user), store: Store = Depends(get_store)):
    item = get_owned(store, "clothes", item_id, user.id)
    store.remove([p for p in (item.get("image_path"), item.get("image_no_bg_path")) if p])
    store.delete("clothes", {"id": item_id, "user_id": user.id})
    return {"ok": True}
