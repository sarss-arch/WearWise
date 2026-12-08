# Backend WearWise (FastAPI + Supabase)

Pemilik: **Saras**. Semua endpoint ada di bawah `/api/v1`. Kontrak lengkapnya ada di
[`docs/openapi.yaml`](../docs/openapi.yaml) (dibuat otomatis dari kode).

## Menjalankan di laptop (tanpa Supabase)

```bash
cd backend
python3 -m venv .venv
.venv/bin/pip install -r requirements-dev.txt -e ../ml
.venv/bin/uvicorn app.main:app --reload
```

Buka http://localhost:8000/docs untuk mencoba semua endpoint.

Mode ini memakai `STORE=memory`: data disimpan di RAM dan hilang saat server dimatikan.
Login cukup dengan header `Authorization: Bearer dev-<nama>`, misalnya `Bearer dev-rey`.
Worker try-on ikut berjalan di dalam server, jadi alur try-on bisa dicoba dari awal sampai akhir.

## Menyambungkan ke Supabase

1. Buat project di [supabase.com](https://supabase.com) (gratis).
2. Buka **SQL Editor**, tempel isi `supabase/migrations/20261207000000_init.sql`, lalu klik **Run**.
   Ini membuat 7 tabel, Row Level Security, fungsi antrean try-on, dan bucket privat `photos`.
3. **Authentication → Providers → Email**: aktifkan login email.
4. Salin `.env.example` menjadi `.env`, lalu isi dari **Project Settings → API**:
   - `STORE=supabase`
   - `SUPABASE_URL`, `SUPABASE_ANON_KEY`
   - `SUPABASE_SERVICE_ROLE_KEY`: rahasia, hanya untuk server & worker
5. Jalankan server seperti di atas, lalu jalankan worker try-on di terminal lain:

```bash
cd ..   # root repo
backend/.venv/bin/python -m worker
```

Untuk mencoba di http://localhost:8000/docs dengan akun Supabase asli, ambil token dengan
`.venv/bin/python scripts/get_token.py`, lalu tempel di tombol **Authorize**.

File `.env` tidak boleh masuk GitHub (sudah diabaikan oleh `.gitignore`).

## Tes

```bash
cd backend
.venv/bin/pytest -q
```

Tes memakai `STORE=memory` dan mengecek alur lengkap: persetujuan, profil, lemari,
rekomendasi, try-on (termasuk worker dan pra-render), feedback, isolasi antar pengguna,
dan `DELETE /me`.

Setiap kali endpoint atau skema berubah, perbarui kontrak:

```bash
.venv/bin/python scripts/export_openapi.py
```

## Struktur

| File | Isi |
| --- | --- |
| `app/main.py` | Aplikasi FastAPI, CORS, pendaftaran router |
| `app/routers/` | Endpoint: `basic` (health, consent, feedback), `body`, `wardrobe`, `recommend`, `tryon`, `me` |
| `app/services.py` | Persetujuan, skor outfit, pra-render try-on |
| `app/worker.py` | Worker try-on: ambil antrean → `run_tryon()` → simpan hasil |
| `app/store/` | `MemoryStore` (dev/tes) dan `SupabaseStore` (REST Supabase) |
| `app/ml_adapter.py` | Satu-satunya pintu ke paket `ml/` milik Bryan |
| `app/errors.py` | Kode galat + pesan Bahasa Indonesia |
| `supabase/migrations/` | Skema database, RLS, storage |

## Catatan keamanan

- Request pengguna memakai token pengguna itu sendiri, sehingga RLS Supabase ikut menjaga
  agar pengguna A tidak bisa membaca data pengguna B.
- Service role key hanya dipakai worker dan `DELETE /me`.
- Foto disimpan di bucket privat `photos/{user_id}/...` dan hanya dibuka lewat signed URL 10 menit.

## Saat model asli dari Bryan siap

Backend tidak perlu diubah. Bryan mengganti isi `ml/pasin_ml/stub.py` (atau menambah modul
baru dan mengekspornya di `ml/pasin_ml/__init__.py`) dengan nama fungsi dan bentuk hasil yang sama.
Versi model otomatis tampil di `GET /api/v1/health`.
