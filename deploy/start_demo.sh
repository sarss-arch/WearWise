#!/usr/bin/env bash
# Jalankan backend + AI WearWise di laptop dan buka ke internet lewat ngrok (gratis).
# Pakai:  bash deploy/start_demo.sh            (hentikan dengan Ctrl+C)
# Sekali saja sebelumnya: buat file deploy/.demo.env berisi  NGROK_DOMAIN=nama-kamu.ngrok-free.app
set -euo pipefail
ROOT="$(cd "$(dirname "$0")/.." && pwd)"
[ -f "$ROOT/deploy/.demo.env" ] && source "$ROOT/deploy/.demo.env"
: "${NGROK_DOMAIN:?Isi NGROK_DOMAIN di deploy/.demo.env (lihat docs/DEPLOY.md)}"

cd "$ROOT/backend"
# Library untuk memanggil IDM-VTON (try-on atasan); pasang otomatis bila belum ada
.venv/bin/python -c "import gradio_client, huggingface_hub" 2>/dev/null || .venv/bin/pip install -q "gradio_client==2.7.2" huggingface_hub
export STORE=supabase EMBEDDED_WORKER=true TRYON_ENGINE=idm TRYON_DIFFUSION=0
export PASIN_REQUIRE_ONNX=1 PASIN_POSE_TASK="$ROOT/ml/weights/pose_landmarker_heavy.task" HF_HUB_DISABLE_XET=1

# Jika port 8000 masih dipakai backend lama, hentikan dulu
if lsof -ti tcp:8000 >/dev/null 2>&1; then
  echo "Port 8000 dipakai proses lain. Tutup terminal backend lama dulu (Ctrl+C), lalu jalankan ulang."; exit 1
fi

echo "▶ Menyalakan backend + AI (port 8000)..."
.venv/bin/uvicorn app.main:app --host 127.0.0.1 --port 8000 > "$ROOT/deploy/backend.log" 2>&1 &
BACK=$!
trap 'echo; echo "Mematikan..."; kill $BACK 2>/dev/null; exit 0' INT TERM EXIT

for i in $(seq 1 60); do
  curl -sf http://127.0.0.1:8000/api/v1/health >/dev/null && break
  kill -0 $BACK 2>/dev/null || { echo "Backend gagal menyala. Lihat deploy/backend.log"; tail -20 "$ROOT/deploy/backend.log"; exit 1; }
  sleep 1
done
echo "✔ Backend siap. Log: deploy/backend.log"
grep -q "IDM-VTON gagal" "$ROOT/deploy/backend.log" 2>/dev/null || true
echo "▶ Membuka https://$NGROK_DOMAIN  (biarkan jendela ini terbuka selama demo)"
ngrok http --url="$NGROK_DOMAIN" 8000 --log=stdout --log-level=warn
