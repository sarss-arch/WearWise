"""Worker try-on GPU (Google Colab T4): SD Inpainting + LoRA Bryan.

Jalankan dari root repo (lihat notebooks/colab_gpu_worker.ipynb):
    STORE=supabase SUPABASE_URL=... SUPABASE_ANON_KEY=... SUPABASE_SERVICE_ROLE_KEY=... \
    LORA_DIR=/content/lora python -m worker.gpu

Sama seperti `python -m worker`, hanya fungsi try-on-nya diganti ke versi GPU.
"""

import logging
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
sys.path[:0] = [str(ROOT / "backend"), str(ROOT / "ml")]

from app import worker as app_worker  # noqa: E402
from app.store.supabase import SupabaseStore  # noqa: E402

from worker import sd_lora_tryon  # noqa: E402

log = logging.getLogger("wearwise.gpu")

if __name__ == "__main__":
    logging.basicConfig(level=logging.INFO, format="%(asctime)s %(levelname)s %(name)s: %(message)s")
    # Sembunyikan log tiap request HTTP (polling Supabase & unduhan model) agar log job mudah dibaca
    for noisy in ("httpx", "httpcore", "huggingface_hub", "gradio_client"):
        logging.getLogger(noisy).setLevel(logging.WARNING)
    log.info("memanaskan model GPU (sekali di awal, 1-3 menit)...")
    sd_lora_tryon.warmup()
    app_worker.run_tryon = sd_lora_tryon.run_tryon  # ganti stub -> GPU
    log.info("siap. Menunggu job try-on dari Supabase... (hentikan dengan tombol Stop)")
    app_worker.loop(SupabaseStore(service=True))
