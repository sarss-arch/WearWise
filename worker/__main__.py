"""Worker try-on untuk mesin GPU.

Jalankan dari root repo:
    pip install -r backend/requirements.txt -e ml
    STORE=supabase SUPABASE_URL=... SUPABASE_ANON_KEY=... SUPABASE_SERVICE_ROLE_KEY=... python -m worker

Worker memakai service role key (bypass RLS) — jangan pernah taruh key ini di frontend.
"""

import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
sys.path[:0] = [str(ROOT / "backend"), str(ROOT / "ml")]

from app.store.supabase import SupabaseStore  # noqa: E402
from app.worker import loop  # noqa: E402

if __name__ == "__main__":
    loop(SupabaseStore(service=True))
