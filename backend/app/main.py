"""WearWise API. Jalankan: `uvicorn app.main:app --reload` dari folder backend/."""

import logging
from contextlib import asynccontextmanager

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import RedirectResponse, Response

from . import errors
from .config import get_settings
from .deps import memory_store
from .routers import basic, body, me, recommend, tryon, wardrobe

logging.basicConfig(level=logging.INFO, format="%(asctime)s %(levelname)s %(name)s: %(message)s")


@asynccontextmanager
async def lifespan(app: FastAPI):
    stop = None
    s = get_settings()
    if s.store == "memory" and s.inline_worker:
        from .worker import start_inline

        stop = start_inline(memory_store())
    elif s.store == "supabase" and s.embedded_worker:
        stop = _start_embedded_worker()
    yield
    if stop:
        stop.set()


def _start_embedded_worker():
    """Worker try-on di dalam server (mis. Hugging Face Spaces). Butuh folder worker/ di root repo."""
    import sys
    from pathlib import Path

    sys.path.insert(0, str(Path(__file__).resolve().parents[2]))
    from worker import sd_lora_tryon

    from . import worker as app_worker
    from .store.supabase import SupabaseStore

    for noisy in ("httpx", "httpcore", "huggingface_hub", "gradio_client"):
        logging.getLogger(noisy).setLevel(logging.WARNING)
    app_worker.run_tryon = sd_lora_tryon.run_tryon
    from .ml_adapter import MODEL_VERSIONS

    MODEL_VERSIONS["tryon"] = "idm-vton+lora" if sd_lora_tryon.diffusion_mode() == "on" else "idm-vton+pose-cpu"
    logging.getLogger("wearwise").info("worker try-on tertanam aktif (diffusion: %s)", sd_lora_tryon.diffusion_mode())
    return app_worker.start_inline(SupabaseStore(service=True))


app = FastAPI(
    title="WearWise API",
    version="0.1.0",
    description="Backend rekomendasi pakaian & virtual try-on. Semua endpoint di bawah /api/v1. "
                "Autentikasi: header `Authorization: Bearer <token Supabase>`. "
                "Galat selalu `{\"error\": {\"code\", \"message\"}}`.",
    lifespan=lifespan,
)
app.add_middleware(
    CORSMiddleware,
    allow_origins=get_settings().cors_list,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)
errors.install(app)

for r in (basic.router, body.router, wardrobe.router, recommend.router, tryon.router, me.router):
    app.include_router(r, prefix="/api/v1")


@app.get("/dev-files/{path:path}", include_in_schema=False)
def dev_file(path: str):
    """Mode memory saja: tampilkan foto yang tersimpan di RAM (pengganti Supabase Storage)."""
    if get_settings().store != "memory":
        raise errors.ApiError("not_found", 404)
    item = memory_store().files.get(path)
    if item is None:
        raise errors.ApiError("not_found", 404)
    data, content_type = item
    return Response(data, media_type=content_type, headers={"Cache-Control": "private, max-age=600"})


@app.get("/", include_in_schema=False)
def root():
    """Alamat utama diarahkan ke dokumentasi interaktif."""
    return RedirectResponse("/docs")
