# Deploy WearWise

## Cara yang dipakai untuk demo: Vercel + backend di laptop (gratis)

```
Browser ──► Vercel (frontend) ──► https://<domain>.ngrok-free.app ──► laptop: backend + AI Bryan + worker try-on
                                                                        └──► Supabase (login, data, foto)
```
Hugging Face Space Docker sekarang butuh PRO, dan layanan gratis 512 MB tidak cukup
(backend + model ±550 MB), jadi backend jalan di laptop dan dibuka ke internet lewat ngrok.

### Sekali saja
1. Daftar di https://dashboard.ngrok.com/signup (gratis).
2. **Your Authtoken** → salin, lalu di Terminal: `ngrok config add-authtoken <token>`
3. **Domains** → *Create Domain* (1 domain statis gratis), mis. `nama-acak.ngrok-free.app`.
4. Buat file `deploy/.demo.env` berisi satu baris: `NGROK_DOMAIN=nama-acak.ngrok-free.app`
5. Vercel (lihat bagian B di bawah) dengan `NEXT_PUBLIC_API_URL=https://nama-acak.ngrok-free.app`.
6. `backend/.env` → `CORS_ORIGINS=http://localhost:3000,https://<alamat-vercel>.vercel.app`

### Setiap demo
```bash
cd ~/Documents/WearWise && bash deploy/start_demo.sh
```
Biarkan jendela Terminal itu terbuka. Laptop jangan sleep (colok charger;
System Settings → Lock Screen → jangan matikan layar saat dicolok). Hentikan dengan Ctrl+C.
Cek: buka `https://nama-acak.ngrok-free.app/api/v1/health`.

---

## Alternatif berbayar: Hugging Face Space (PRO)

```
Browser ──► Vercel (frontend Next.js)
              │  NEXT_PUBLIC_API_URL
              ▼
        Hugging Face Space "wearwise-api" (Docker, CPU gratis)
          • FastAPI backend
          • AI Bryan: pemindai pakaian EfficientNet-B0 (ONNX), bentuk tubuh (XGBoost),
            undertone (CIELAB), skor padu padan v3, pose MediaPipe
          • Worker try-on tertanam: atasan → IDM-VTON, bawahan → pose + tempel + perapian
              │
              ▼
        Supabase (login, database, foto)

Opsional: Colab GPU (notebooks/colab_gpu_worker.ipynb) = SD Inpainting + LoRA Bryan
untuk bawahan yang lebih halus. Kalau Colab jalan, set EMBEDDED_WORKER=false di Space.
```

Urutan: **A. Hugging Face Space → B. Vercel → C. sambungkan (CORS & Supabase) → D. uji.**
Semua perintah dijalankan dari Terminal Mac, di folder repo.

---

## A. Backend + AI di Hugging Face Spaces

### A1. Buat Space (sekali)
1. Buka https://huggingface.co/new-space
2. **Space name**: `wearwise-api` · **SDK**: **Docker** → *Blank* · **Hardware**: *CPU basic (free)* · **Public** (perlu publik supaya Vercel bisa memanggilnya; isi Space tidak berisi rahasia).
3. Klik **Create Space**.

### A2. Isi rahasia (Settings → Variables and secrets → *New secret*)
| Nama | Nilai |
|---|---|
| `SUPABASE_URL` | `https://wsfmitsvbrqyjpnuksgk.supabase.co` |
| `SUPABASE_ANON_KEY` | anon key (sama dengan backend/.env) |
| `SUPABASE_SERVICE_ROLE_KEY` | service_role key (**secret**, jangan pernah ke frontend/GitHub) |
| `HF_TOKEN` | token *Read* Hugging Face (kuota IDM-VTON lebih besar) |
| `CORS_ORIGINS` | sementara `http://localhost:3000` (diganti di langkah C) |
| `PRERENDER_DAILY_LIMIT` | `2` (hemat kuota IDM-VTON) |

### A3. Rakit & upload kode + bobot model
```bash
cd ~/Documents/WearWise && bash deploy/build_space.sh
```
```bash
pip install -U "huggingface_hub[cli]" && hf auth login
```
(tempel token HF dengan izin **Write** saat diminta; jangan ke chat/screenshot)
```bash
hf upload <username-hf>/wearwise-api deploy/out/space . --repo-type space
```
Space akan *build* otomatis (±5–10 menit; lihat tab **Logs**). Selesai jika log berisi
`worker try-on tertanam aktif` dan status **Running**.

Cek: buka `https://<username-hf>-wearwise-api.hf.space/api/v1/health` → `"status":"ok"`,
`"wardrobe":"efficientnet-b0-v2"`, `"tryon":"idm-vton+pose-cpu"`.

> Setiap ada perubahan backend/ml/worker: ulangi **A3** (build_space + hf upload).

## B. Frontend di Vercel
1. https://vercel.com/new → **Import** repo GitHub `WearWise` (izinkan akses repo private).
2. **Root Directory**: `frontend` · Framework: Next.js (otomatis).
3. **Environment Variables**:
   - `NEXT_PUBLIC_API_URL` = `https://<username-hf>-wearwise-api.hf.space`
   - `NEXT_PUBLIC_SUPABASE_URL` = `https://wsfmitsvbrqyjpnuksgk.supabase.co`
   - `NEXT_PUBLIC_SUPABASE_ANON_KEY` = anon key (**bukan** service key)
4. **Deploy**. Catat alamatnya, mis. `https://wearwise-xxx.vercel.app`.
5. Branch: Settings → Git → *Production Branch* = `saras/demo-integration` (atau merge ke `main`).

## C. Sambungkan
1. Space → Settings → secret `CORS_ORIGINS` = `https://wearwise-xxx.vercel.app,http://localhost:3000` → Space restart otomatis.
2. Supabase → Authentication → URL Configuration → **Site URL** = alamat Vercel; tambahkan juga di **Redirect URLs**.

## D. Uji (urut, ±10 menit)
1. Buka alamat Vercel → **Daftar** akun baru → Persetujuan → Foto badan + wajah.
2. Lemari → Unggah Pakaian (1 atasan, 1 bawahan) → nama/kategori/warna terisi otomatis.
3. Coba Virtual → pilih atasan + bawahan → tunggu ±30–60 dtk → foto berganti.
4. Pratinjau Live → izinkan kamera → baju mengikuti badan.

## Catatan penting
- **Space gratis tidur** setelah ±48 jam tanpa akses. Buka URL health 5 menit sebelum demo.
- **Kuota IDM-VTON** (GPU gratis Hugging Face) terbatas per hari. Render semua kombinasi
  demo **sehari sebelumnya**; hasil tersimpan dan tampil instan. Jika kuota habis, atasan
  jatuh ke mode tempel (kurang bagus) – itulah alasan pra-render.
- Foto untuk atasan dikirim ke Space publik `yisol/IDM-VTON` (Hugging Face). Sebutkan di demo
  bila ditanya privasi (lihat DEMO_PREP.md).
