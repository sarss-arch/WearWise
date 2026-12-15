# Persiapan Demo WearWise

## 1. Pesan utama (hafalkan, 20 detik)
> "WearWise membantu kamu **memakai lagi isi lemarimu sendiri**. Foto bajumu, AI kami
> mengenali jenis, gaya, motif dan warnanya; dari foto badan & wajah, AI membaca bentuk
> tubuh dan undertone kulit; lalu sistem skor merekomendasikan padu padan yang cocok
> **beserta alasannya**, dan kamu bisa langsung **mencobanya di foto badanmu sendiri**
> atau lewat kamera secara live."

Tiga kata kunci: **personal** (bentuk tubuh + undertone), **bisa dijelaskan** (skor & alasan),
**berkelanjutan** (pakai yang sudah dimiliki, bukan beli baru).

## 2. Checklist H-1 (malam ini)
- [ ] Deploy selesai (docs/DEPLOY.md) dan URL Vercel bisa dibuka di HP & laptop.
- [ ] Akun demo khusus (mis. demo.wearwise@…): foto badan seluruh badan, latar polos,
      baju terang & pas badan; foto wajah cahaya alami.
- [ ] Lemari demo berisi 4–6 item rapi: 2–3 atasan (kaos/kemeja polos/bergaris),
      2 bawahan (celana pendek/rok + celana panjang). Foto produk latar polos.
- [ ] **Render semua kombinasi yang akan ditunjukkan** (Coba Virtual) → pastikan hasilnya bagus.
      Hasil tersimpan, saat demo tampil instan, tidak tergantung kuota.
- [ ] Siapkan 1 foto pakaian baru (belum diunggah) untuk demo "scan langsung".
- [ ] Rekam **video cadangan** seluruh alur (screen recording) — dipakai jika internet/server bermasalah.
- [ ] Screenshot: hasil try-on terbaik, halaman skor, halaman profil (bentuk tubuh/undertone).

## 3. Pagi hari demo (15 menit sebelum)
1. Buka `https://<username-hf>-wearwise-api.hf.space/api/v1/health` (membangunkan server).
2. Buka situs Vercel, login akun demo, buka Lemari & Coba Virtual sekali (memanaskan cache).
3. Tutup tab lain, matikan notifikasi, zoom browser 100–110%, baterai penuh / charger.
4. Untuk Pratinjau Live: cahaya depan terang, berdiri ±2 m, seluruh badan masuk kamera.

## 4. Alur demo (±6–7 menit)
| Menit | Layar | Yang diucapkan |
|---|---|---|
| 0:00 | Beranda | Masalah: "lemari penuh tapi bingung mau pakai apa"; ±… baju jarang dipakai. |
| 0:40 | Profil | AI membaca **bentuk tubuh** & **undertone** dari foto badan + wajah (model Bryan). |
| 1:30 | Lemari → Unggah Pakaian | Upload foto baju baru → latar hilang, kategori/gaya/motif/warna terisi otomatis (**EfficientNet-B0, akurasi 89,8%, 42 ms di CPU**). |
| 2:45 | Lemari | Semua koleksi, filter gaya/warna. |
| 3:15 | Coba Virtual – Coba Foto | Pilih atasan + bawahan → **skor kecocokan** + rincian (harmoni warna, bentuk tubuh, undertone) + alasan. Tampilkan hasil try-on yang sudah dirender. |
| 4:30 | Rekomendasi Padu Padan AI | Rekomendasi otomatis dari isi lemari, diurutkan skor. |
| 5:15 | Pratinjau Live | Kamera → baju mengikuti gerak badan (pose tracking di browser). |
| 6:00 | Penutup | Personal, bisa dijelaskan, berkelanjutan + rencana pengembangan. |

Tips: jika render baru butuh waktu (30–60 dtk), **lanjut bicara** soal skor/alasan sambil menunggu.

## 5. AI yang dipakai (jawaban "AI-nya mana?")
| Modul (notebook) | Model | Angka yang bisa disebut | Di aplikasi |
|---|---|---|---|
| 1. Digital Wardrobe | **EfficientNet-B0 multi-head** (kategori, gaya, motif, siluet, kerah), ekspor ONNX | Top-1 **89,8%**, Top-3 **99,1%**, Macro-F1 **0,86**, **42 ms**/gambar di CPU; data 58 rb gambar (Fashion Product Images + Fashionpedia) | Scan pakaian di Lemari |
| 7. Benchmark | EfficientNet-B0 vs MobileNetV3-Large (arsitektur 5-head sama) | Dasar pemilihan model (cek angka akhir di notebook 7 Bryan sebelum demo) | — |
| 2. Body & Undertone | Siluet MediaPipe + **XGBoost + SMOTE** (bentuk tubuh FFIT); undertone **CIELAB** + koreksi white-balance | Akurasi bentuk tubuh **69,4%** (test terpisah per orang), estimasi bahu MAE **1,1 cm**; < 2 dtk di CPU; foto kurang jelas → diminta foto ulang (confidence < 0,6) | Profil |
| 4. Recommender v3 | Skor berbobot: bentuk tubuh 30%, undertone 25%, harmoni warna 25%, acara 20% + alasan | Kecocokan **1,00** vs color-only 0,48 vs acak 0,31 (uji internal) | Skor & rekomendasi |
| 3. Virtual Try-On | **IDM-VTON** (diffusion try-on) untuk atasan; pose MediaPipe untuk bawahan; **SD Inpainting + LoRA** hasil latih tim (atasan & bawahan) di mode GPU | IDM ±30–50 dtk/foto | Coba Foto (Render HD) |
| Live | MediaPipe Pose di browser (GPU/WebGL) | ±8 ms/frame | Pratinjau Live |

## 6. Pertanyaan yang mungkin muncul & jawaban
**Q: Apa bedanya dengan Acloset / FASHN / fitur try-on di Shopee?**
A: Masing-masing kuat di satu sisi: Acloset = lemari digital & outfit; FASHN = mesin try-on
(B2B/API); try-on di e-commerce = bantu **membeli** produk toko. WearWise **menggabungkan** lemari
digital + profil tubuh & undertone + skor yang **menjelaskan alasannya** + try-on di foto sendiri,
dengan fokus **memakai ulang** yang sudah dimiliki, berbahasa Indonesia. Kami tidak bersaing di
kualitas mesin try-on murni — kami membangun pengalaman personal di atasnya.

**Q: Modelnya dilatih sendiri atau pakai API?**
A: Klasifikasi pakaian, bentuk tubuh, undertone, dan sistem skor **dilatih/dibangun tim** (angka di
tabel). LoRA try-on juga dilatih tim. Untuk atasan kami memanfaatkan IDM-VTON (model riset terbuka)
karena kualitasnya terbaik untuk pakaian atas — keputusan engineering, bukan menggantikan model kami.

**Q: Kenapa celana/rok kurang realistis dibanding atasan?**
A: Model try-on terbuka yang kuat (IDM-VTON) hanya dilatih untuk atasan. Untuk bawahan kami pakai
pose + penempatan proporsional (dan LoRA bawahan di mode GPU). Ini batasan yang kami sadari; rencana:
model try-on full-body (mis. OOTDiffusion/CatVTON) saat ada GPU produksi.

**Q: Akurasi bentuk tubuh 69% — cukup?**
A: Data publik bentuk tubuh tidak seimbang (mayoritas *rectangle*), jadi kami pakai SMOTE dan
**ambang keyakinan**: jika < 0,6 pengguna diminta foto ulang daripada diberi hasil salah. Skor juga
hanya memberi bobot 30% ke bentuk tubuh. Akan naik dengan data pengguna (dengan izin).

**Q: Privasi foto badan?**
A: Ada halaman **persetujuan** eksplisit; foto disimpan di storage privat (Supabase, akses per pengguna
lewat Row Level Security, link sementara yang kedaluwarsa otomatis); pengguna bisa hapus foto & data. Kunci server
tidak pernah ada di aplikasi. Catatan jujur: pada demo, render atasan diproses di layanan Hugging Face
(IDM-VTON); untuk produksi model akan di-host sendiri.

**Q: Kenapa try-on butuh 30–60 detik?**
A: Itu model diffusion berbasis GPU. Kami pakai **antrean + pra-render** (outfit teratas dirender
duluan) sehingga hasil terlihat instan; Pratinjau Live memberi umpan balik real-time.

**Q: Bagaimana skalanya / biayanya?**
A: Frontend (Vercel) dan backend (Docker) stateless; try-on lewat antrean job sehingga worker GPU bisa
ditambah sesuai beban. Klasifikasi pakaian cukup CPU (42 ms).

**Q: Warna dideteksi bagaimana?**
A: Latar dibuang, warna dominan diambil dari piksel pakaian, lalu dipetakan ke nama warna Indonesia
(termasuk warna pastel) — pengguna tetap bisa koreksi.

**Q: Kalau AI salah tebak kategori?**
A: Pengguna bisa mengoreksi; koreksi dicatat (dataset perbaikan model ke depan). Top-3 akurasi 99%.

**Q: Rencana berikutnya?**
A: Try-on full-body; feedback "suka/tidak" untuk personalisasi bobot skor; integrasi toko (Cek Produk)
untuk menyarankan item yang melengkapi lemari; aplikasi mobile.

## 7. Rencana cadangan
| Masalah saat demo | Tindakan |
|---|---|
| Render lama / gagal | Tunjukkan kombinasi yang sudah dirender; sambil bicara skor. |
| Server tidur / error | Buka URL health, tunggu 1 menit; sementara putar video cadangan. |
| Kamera tidak terdeteksi | Pakai Coba Foto saja; jelaskan Live dengan video cadangan. |
| Internet mati | Video cadangan + screenshot. |
| Pertanyaan yang tidak tahu | "Pertanyaan bagus — itu ada di rencana evaluasi kami, akan kami tindak lanjuti." |
