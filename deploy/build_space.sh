#!/usr/bin/env bash
# Rakit folder siap-upload untuk Hugging Face Space (Docker).
# Pakai:  bash deploy/build_space.sh   -> hasil di deploy/out/space
set -euo pipefail
ROOT="$(cd "$(dirname "$0")/.." && pwd)"
OUT="$ROOT/deploy/out/space"
rm -rf "$OUT" && mkdir -p "$OUT"

need=(wardrobe_efficientnet_b0_v2.onnx model_card.json body_shape_model.pkl pose_landmarker_heavy.task face_landmarker.task)
for f in "${need[@]}"; do
  [ -f "$ROOT/ml/weights/$f" ] || { echo "GAGAL: ml/weights/$f belum ada (unduh dari Drive Bryan)"; exit 1; }
done

cp "$ROOT/deploy/hf-space/Dockerfile" "$ROOT/deploy/hf-space/README.md" "$OUT/"
rsync -a --exclude '__pycache__' --exclude '.venv' --exclude '.env' --exclude 'tests' --exclude '.pytest_cache' \
  "$ROOT/backend" "$OUT/"
rsync -a --exclude '__pycache__' --exclude '*.egg-info' --exclude 'tests' "$ROOT/ml" "$OUT/"
rsync -a --exclude '__pycache__' "$ROOT/worker" "$OUT/"

# Pengaman: jangan sampai kunci rahasia ikut ter-upload
if grep -rIl "service_role\|SUPABASE_SERVICE_ROLE_KEY=ey" "$OUT" --include='*.env' 2>/dev/null | grep -q .; then
  echo "GAGAL: ada file .env di folder upload"; exit 1
fi
find "$OUT" -name '.env' -o -name '.env.local' | grep -q . && { echo "GAGAL: ada .env"; exit 1; } || true

du -sh "$OUT"
echo "Siap. Upload dengan:"
echo "  hf upload <username-hf>/wearwise-api \"$OUT\" . --repo-type space"
