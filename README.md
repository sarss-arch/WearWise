# WearWise

Aplikasi rekomendasi pakaian dan virtual try-on (Kelompok 2).

| Folder | Isi | Pemilik |
| --- | --- | --- |
| `backend/` | FastAPI + skema Supabase | Saras |
| `worker/` | Worker try-on untuk mesin GPU | Saras, Bryan |
| `ml/` | Paket AI `pasin_ml` (inferensi) | Bryan |
| `notebooks/` | Notebook pelatihan & evaluasi | Bryan |
| `frontend/` | Next.js | Rey, Alicia |
| `docs/` | `openapi.yaml` (kontrak API), laporan | Saras, Kyoko |

## Aturan repo

- Semua perubahan masuk lewat pull request, minimal 1 reviewer. Jangan push langsung ke `main`.
- Nama branch: `nama/fitur`, contoh `rey/halaman-lemari`.
- Perubahan di `docs/openapi.yaml`, `ml/pasin_ml/labels.py`, atau `backend/supabase/migrations/`
  wajib disetujui Saras.
- Jangan pernah commit: foto peserta, file `.env`, service role key Supabase, token Hugging Face,
  atau file model besar (simpan di Hugging Face Hub / Google Drive).

Cara menjalankan backend: lihat [`backend/README.md`](backend/README.md).
