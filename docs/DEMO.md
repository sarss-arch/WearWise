# Panduan Demo WearWise (Frontend + Backend + AI)

Panduan ini untuk menjalankan WearWise lengkap di laptop dan merekam video presentasi.
Ikuti tahap 1 → 7 berurutan. Perkiraan waktu total: ±1,5 jam (sekali saja), berikutnya cukup Tahap 5.

```
Browser (Next.js, localhost:3000)
   │  login Supabase → token
   ▼
Backend FastAPI (localhost:8000) ── model AI di laptop (CPU):
   │                                  • scan pakaian  : EfficientNet-B0 (ONNX)
   │                                  • bentuk tubuh  : BodyM + FFIT (MediaPipe + XGBoost)
   │                                  • undertone     : CIELAB
   │                                  • skor outfit   : recommender Bryan
   ▼
Supabase (database + foto privat + antrean try-on)
   ▲
   │  ambil job try-on, simpan hasil
Worker GPU di Google Colab T4 ── SD Inpainting + LoRA Bryan (atasan & bawahan)
```

---

## Tahap 1 — Simpan kode ke GitHub (sekali)

Jalankan di Terminal, satu per satu:

```bash
cd ~/WearWise && git switch -c saras/demo-integration
```
```bash
git add backend docs frontend/.gitignore frontend/.env.example frontend/app frontend/lib ml/pasin_ml ml/pyproject.toml notebooks/colab_gpu_worker.ipynb worker
```
```bash
git commit -m "feat: sambungkan frontend ke backend, model AI asli, dan worker try-on GPU Colab"
```
```bash
git push -u origin saras/demo-integration
```

Buka GitHub → **Compare & pull request** → minta Alicia (frontend) dan Bryan (AI) review → merge.
Selama belum di-merge, di notebook Colab isi `BRANCH = "saras/demo-integration"`.

## Tahap 2 — Supabase (sekali)

1. **Jalankan SQL**: Supabase → **SQL Editor** → **New query** → buka file
   `backend/supabase/migrations/20261207000000_init.sql` di laptop, salin **seluruh isinya**, tempel → **Run**.
   Harus muncul `Success. No rows returned`.
2. **Cek hasil**: **Table Editor** → ada 7 tabel (`profiles`, `consents`, `body_profiles`, `clothes`,
   `outfits`, `tryon_history`, `feedback`). **Storage** → ada bucket `photos` (Private).
3. **Matikan konfirmasi email** (agar daftar akun langsung bisa dipakai saat demo):
   **Authentication → Sign In / Providers → Email** → matikan **Confirm email** → Save.
4. **Ambil kunci**: **Project Settings → API** (atau **API Keys**). Catat:
   - Project URL → `https://xxxx.supabase.co`
   - `anon` / publishable key → boleh untuk frontend
   - `service_role` / secret key → **RAHASIA**, hanya untuk backend & Colab

## Tahap 3 — Isi file pengaturan di laptop (sekali)

**`backend/.env`** (buat file baru, isi):
```
STORE=supabase
SUPABASE_URL=https://xxxx.supabase.co
SUPABASE_ANON_KEY=isi-anon-key
SUPABASE_SERVICE_ROLE_KEY=isi-service-role-key
CORS_ORIGINS=http://localhost:3000
```

**`frontend/.env.local`** (buat file baru, isi):
```
NEXT_PUBLIC_API_URL=http://localhost:8000
NEXT_PUBLIC_SUPABASE_URL=https://xxxx.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=isi-anon-key
```

Kedua file ini otomatis diabaikan Git (tidak ikut ter-upload).

**Model AI** sudah ada di `ml/weights/` (diunduh dari Drive `checkpoints/`): 
`wardrobe_efficientnet_b0_v2.onnx`, `body_shape_model.pkl`, `pose_landmarker_heavy.task`, `face_landmarker.task`.
Jika pindah laptop, unduh ulang ke folder yang sama.

**Library AI** (sekali, ±3 menit):
```bash
cd ~/WearWise/backend && .venv/bin/pip install -e "../ml[full]"
```
```bash
cd ~/WearWise/frontend && npm install
```

## Tahap 4 — Worker GPU di Google Colab (setiap mau demo/rekam)

1. Buka https://colab.research.google.com → **Upload** → pilih `notebooks/colab_gpu_worker.ipynb`.
2. **Runtime → Change runtime type → T4 GPU → Save**.
3. Jalankan sel 1 sampai 6 berurutan (ikuti petunjuk di tiap sel).
   - Sel 2 minta **GitHub token**: GitHub → Settings → Developer settings → Fine-grained tokens →
     Generate → Repository access: hanya `WearWise` → Permissions: Contents **Read-only**.
   - Sel 5 minta kunci Supabase (dari Tahap 2).
4. Tunggu tulisan **"siap. Menunggu job try-on dari Supabase..."** di sel 6. Biarkan tab Colab terbuka.

## Tahap 5 — Nyalakan website (setiap mau demo/rekam)

Buka **2 Terminal**:

Terminal 1 — backend:
```bash
cd ~/WearWise/backend && .venv/bin/uvicorn app.main:app --port 8000
```
Tunggu `Application startup complete`.

Terminal 2 — frontend:
```bash
cd ~/WearWise/frontend && npm run dev
```
Buka http://localhost:3000 di Chrome.

## Tahap 6 — Gladi bersih (sebelum rekam, ±15 menit)

Siapkan di HP/laptop: 1 foto seluruh badan (berdiri tegak, latar polos, terang), 1 foto wajah (dekat,
cahaya alami), dan 3-4 foto pakaian (dibentangkan di latar polos: 2 atasan, 2 bawahan).

| # | Halaman | Yang dilakukan | Hasil yang benar |
|---|---------|----------------|------------------|
| 1 | Daftar | Buat akun demo | Pindah ke Persetujuan |
| 2 | Persetujuan | Centang 2 kotak wajib → Lanjut | Pindah ke Foto Profil |
| 3 | Foto Profil | Tinggi badan → foto badan → foto wajah → Kirim & Analisis | Profil: bentuk tubuh + undertone + % keyakinan |
| 4 | Lemari → Unggah Pakaian | Unggah 1 foto pakaian | Muncul 3 tebakan kategori, atribut, warna. Koreksi bila salah → Simpan |
| 5 | Ulangi no. 4 | Sampai ada ≥2 atasan & ≥2 bawahan | Lemari berisi 4 pakaian |
| 6 | Beranda | Lihat kartu rekomendasi | Nama outfit + "% Cocok" |
| 7 | Coba Virtual | Pilih atasan + bawahan | Skor & alasan muncul di kanan |
| 8 | Coba Virtual | Klik **Render HD** | "Dalam antrean GPU" → hasil try-on (±20-60 dtk) |
| 9 | Coba Virtual | Beri bintang → Kirim | Toast "berhasil dikirim" |
| 10 | Cek Produk | Unggah screenshot produk toko online → Analisis | Skor kecocokan + pasangan terbaik dari lemari |
| 11 | Riwayat | Buka | Daftar try-on + status |
| 12 | Pengaturan | (Jangan klik Hapus Akun saat rekam kecuali memang mau didemokan) | — |

Cek Supabase **Table Editor** setelah gladi: data masuk ke tabel = backend & database bekerja.

## Tahap 7 — Merekam video

- Rekam layar: **QuickTime → File → New Screen Recording** (Mac) atau OBS.
- Zoom browser 90-100%, tutup tab lain, matikan notifikasi.
- Tampilkan sekilas tab Colab saat Render HD berjalan (bukti model berjalan di GPU) dan tabel Supabase
  (bukti data tersimpan).

### Skrip video (±6-7 menit)

| Menit | Layar | Narasi singkat (silakan disesuaikan) |
|-------|-------|--------------------------------------|
| 0:00-0:40 | Landing page | Masalah: sulit tahu pakaian cocok dengan bentuk tubuh & warna kulit; belanja online sering salah pilih. WearWise = lemari digital + ruang pas virtual. |
| 0:40-1:00 | Daftar → Persetujuan | Data foto diproses sesuai UU PDP; pengguna wajib setuju dulu, bisa dihapus kapan saja. |
| 1:00-2:00 | Foto Profil → Profil | AI menganalisis bentuk tubuh (MediaPipe Pose + model BodyM/FFIT) dan undertone kulit (CIELAB). Tunjukkan % keyakinan & ukuran tubuh. |
| 2:00-3:00 | Lemari → Unggah Pakaian | Model EfficientNet-B0 (ONNX, akurasi validasi 90%) menebak kategori, gaya, motif, siluet, warna. Tunjukkan koreksi atribut. |
| 3:00-3:40 | Beranda | Rekomendasi outfit dari lemari sendiri, diurutkan skor kecocokan. |
| 3:40-5:00 | Coba Virtual | Pilih atasan + bawahan → skor & alasan. Klik Render HD → tampilkan tab Colab (GPU T4 memproses) → hasil + geser before/after → beri penilaian. |
| 5:00-5:40 | Cek Produk | Screenshot produk toko online → skor + pasangan terbaik dari lemari. |
| 5:40-6:10 | Riwayat + Supabase | Riwayat try-on; tunjukkan tabel Supabase (data aman per pengguna, RLS). |
| 6:10-7:00 | Slide penutup | Arsitektur (diagram di atas), pembagian tugas tim, batasan & rencana pengembangan. |

### Rencana cadangan (kalau ada yang gagal saat rekam)

| Masalah | Jalan keluar |
|---------|--------------|
| Colab putus / kuota GPU habis | Di Terminal 3: `cd ~/WearWise && backend/.venv/bin/python -m worker` → try-on memakai versi sederhana (tempel). Sebut di video sebagai "mode cadangan". |
| Supabase bermasalah | `backend/.env`: `STORE=memory`; `frontend/.env.local`: kosongkan dua baris SUPABASE → restart kedua terminal. Data tersimpan di RAM (hilang bila server mati), try-on memakai versi sederhana. |
| Foto badan ditolak ("Foto kurang jelas") | Ambil ulang: seluruh badan terlihat, cahaya terang, latar polos, berdiri tegak. Ini fitur (cek kualitas), boleh ditunjukkan. |
| Atribut pakaian salah | Koreksi di form → ini fitur koreksi AI (data `corrected` dipakai evaluasi). |

## Batasan yang sebaiknya disampaikan jujur di presentasi

- Try-on memakai **SD Inpainting + LoRA** hasil latih tim (bukan IDM-VTON penuh), sehingga bentuk umum &
  warna pakaian mengikuti, tetapi detail kecil (logo, tulisan, kerah persis) bisa berubah.
- Model try-on butuh GPU; untuk demo dijalankan di Colab T4 (gratis, ada batas waktu pemakaian).
- Pemindaian warna masih berbasis kuantisasi warna sederhana; latar foto yang ramai dapat memengaruhi warna.
- Halaman Notifikasi masih contoh tampilan (belum tersambung ke server).
