"""Bentuk data request & response. Menjadi docs/openapi.yaml (sumber tipe frontend)."""

from __future__ import annotations

from datetime import datetime
from typing import Literal, Optional

from pydantic import BaseModel, Field, model_validator

from .ml_adapter import labels

Category = Literal[tuple(labels.CATEGORY)]  # type: ignore[valid-type]
Style = Literal[tuple(labels.STYLE)]  # type: ignore[valid-type]
Pattern = Literal[tuple(labels.PATTERN)]  # type: ignore[valid-type]
Silhouette = Literal[tuple(labels.SILHOUETTE)]  # type: ignore[valid-type]
Neckline = Literal[tuple(labels.NECKLINE)]  # type: ignore[valid-type]
BodyShape = Literal[tuple(labels.BODY_SHAPE)]  # type: ignore[valid-type]
Undertone = Literal[tuple(labels.UNDERTONE)]  # type: ignore[valid-type]
TryonStatus = Literal[tuple(labels.TRYON_STATUS)]  # type: ignore[valid-type]


class Ok(BaseModel):
    ok: bool = True


class ErrorBody(BaseModel):
    code: str
    message: str


class ErrorResponse(BaseModel):
    error: ErrorBody


class Health(BaseModel):
    status: Literal["ok"]
    store: Literal["memory", "supabase"]
    model_versions: dict[str, str]


# ------------------------------------------------------------------ consent
class ConsentIn(BaseModel):
    body_photo: bool
    face_photo: bool
    research: bool = False


class Consent(ConsentIn):
    id: str
    created_at: datetime


# ------------------------------------------------------------------ body
class BodyProfile(BaseModel):
    id: str
    height_cm: int
    body_shape: BodyShape
    body_conf: float
    body_probs: dict[str, float]
    measurements: dict[str, float]
    undertone: Undertone
    undertone_conf: float
    skin_lab: dict
    body_photo_url: Optional[str] = None
    face_photo_url: Optional[str] = None
    model_versions: dict[str, str]
    created_at: datetime
    updated_at: Optional[datetime] = None


# ------------------------------------------------------------------ clothes
class ColorInfo(BaseModel):
    hex: str
    name: str
    share: float


class Top3(BaseModel):
    label: Category
    prob: float


class Clothing(BaseModel):
    id: str
    name: Optional[str] = Field(None, description="Nama bebas dari pengguna, mis. 'Kemeja Putih Kantor'")
    source: Literal["wardrobe", "ecommerce"]
    category: Category
    category_top3: list[Top3]
    style: Style
    pattern: Pattern
    silhouette: Silhouette
    neckline: Optional[Neckline] = None
    colors: list[ColorInfo]
    anchors: Optional[dict[str, list[int]]] = Field(None, description="Titik (x,y) di image_no_bg untuk preview live")
    image_url: Optional[str] = None
    image_no_bg_url: Optional[str] = None
    confidence: dict[str, float]
    corrected: bool
    model_version: Optional[str] = None
    created_at: datetime


class ClothingPatch(BaseModel):
    name: Optional[str] = Field(None, max_length=80)
    category: Optional[Category] = None
    style: Optional[Style] = None
    pattern: Optional[Pattern] = None
    silhouette: Optional[Silhouette] = None
    neckline: Optional[Neckline] = None
    colors: Optional[list[ColorInfo]] = None

    @model_validator(mode="after")
    def _not_empty(self):
        if not self.model_dump(exclude_unset=True):
            raise ValueError("minimal satu atribut diubah")
        return self


# ------------------------------------------------------------------ recommend
class Components(BaseModel):
    body: float
    undertone: float
    color: float


class ScoreIn(BaseModel):
    top_id: str
    bottom_id: Optional[str] = Field(None, description="Kosongkan jika top_id adalah terusan")


class Outfit(BaseModel):
    id: Optional[str] = None
    score: float
    components: Components
    reasons: list[str]
    top: Clothing
    bottom: Optional[Clothing] = None
    tryon: Optional["TryonJob"] = Field(None, description="Hasil pra-render, jika ada")


# ------------------------------------------------------------------ try-on
class TryonJob(BaseModel):
    job_id: str
    status: TryonStatus
    trigger: Literal["user", "prerender"]
    outfit_id: Optional[str] = None
    clothes_id: Optional[str] = None
    top_id: Optional[str] = None
    bottom_id: Optional[str] = None
    result_url: Optional[str] = None
    model: Optional[str] = None
    duration_s: Optional[float] = None
    error: Optional[str] = None
    created_at: datetime


Outfit.model_rebuild()


# ------------------------------------------------------------------ feedback
class FeedbackIn(BaseModel):
    tryon_id: Optional[str] = None
    outfit_id: Optional[str] = None
    detail: Optional[int] = Field(None, ge=1, le=5)
    color: Optional[int] = Field(None, ge=1, le=5)
    natural: Optional[int] = Field(None, ge=1, le=5)
    chosen: Optional[bool] = None
    comment: Optional[str] = Field(None, max_length=1000)

    @model_validator(mode="after")
    def _target(self):
        if not (self.tryon_id or self.outfit_id):
            raise ValueError("isi tryon_id atau outfit_id")
        return self


class Feedback(FeedbackIn):
    id: str
    created_at: datetime
