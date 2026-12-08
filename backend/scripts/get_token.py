"""Ambil access token Supabase untuk mencoba API di /docs (tombol Authorize).

Pakai akun uji yang dibuat di Supabase Dashboard > Authentication > Users.
Kata sandi diketik di terminal (tidak tampil, tidak disimpan).

    cd backend
    .venv/bin/python scripts/get_token.py
"""

import getpass
import sys
from pathlib import Path

import httpx

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
from app.config import get_settings  # noqa: E402

s = get_settings()
if not s.supabase_url or not s.supabase_anon_key:
    sys.exit("Isi SUPABASE_URL dan SUPABASE_ANON_KEY di backend/.env dulu.")

email = input("Email akun uji: ").strip()
password = getpass.getpass("Kata sandi: ")
r = httpx.post(
    f"{s.supabase_url.rstrip('/')}/auth/v1/token",
    params={"grant_type": "password"},
    headers={"apikey": s.supabase_anon_key},
    json={"email": email, "password": password},
    timeout=20,
)
if r.status_code != 200:
    sys.exit(f"Gagal login ({r.status_code}): {r.json().get('error_description') or r.text}")
data = r.json()
print("\nuser_id :", data["user"]["id"])
print("berlaku :", data["expires_in"] // 60, "menit")
print("\nTempel token ini di tombol Authorize pada http://localhost:8000/docs :\n")
print(data["access_token"])
