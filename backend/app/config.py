"""Pengaturan backend dari variabel lingkungan (.env)."""

from functools import lru_cache
from pathlib import Path
from typing import Literal

from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    # backend/.env selalu dibaca (juga saat worker dijalankan dari root repo); variabel lingkungan menang
    model_config = SettingsConfigDict(
        env_file=(str(Path(__file__).resolve().parents[1] / ".env"), ".env"),
        env_file_encoding="utf-8", extra="ignore",
    )

    # memory = data disimpan di RAM (untuk dev & tes, tanpa Supabase)
    # supabase = memakai project Supabase asli
    store: Literal["memory", "supabase"] = "memory"

    supabase_url: str = ""
    supabase_anon_key: str = ""
    supabase_service_role_key: str = ""  # RAHASIA: hanya di server, jangan ke frontend/GitHub
    storage_bucket: str = "photos"

    inline_worker: bool = True  # hanya berlaku saat STORE=memory
    # STORE=supabase: jalankan worker try-on di dalam server ini (deploy tanpa Colab).
    # Atasan -> IDM-VTON (Hugging Face Space), bawahan -> tempel + pose + perapian (CPU).
    embedded_worker: bool = False
    # Alamat backend ini dari sisi browser; dipakai mode memory untuk link foto /dev-files/...
    public_url: str = "http://localhost:8000"

    cors_origins: str = "http://localhost:3000"
    # Link foto privat berlaku 6 jam (link acak & hanya untuk pemilik). 10 menit terlalu
    # pendek: gambar hilang bila halaman dibiarkan terbuka (mis. saat demo).
    signed_url_ttl_s: int = 6 * 3600

    max_upload_mb: int = 10
    max_active_user_jobs: int = 3
    prerender_top_n: int = 5
    prerender_daily_limit: int = 5

    @property
    def cors_list(self) -> list[str]:
        return [o.strip() for o in self.cors_origins.split(",") if o.strip()]


@lru_cache
def get_settings() -> Settings:
    return Settings()
