# WearWise API + AI (Hugging Face Spaces, Docker, CPU gratis).
# Folder ini dirakit oleh deploy/build_space.sh -> berisi backend/, ml/ (+ weights), worker/.
FROM python:3.11-slim

# libGL & glib dibutuhkan OpenCV/MediaPipe
RUN apt-get update && apt-get install -y --no-install-recommends libgl1 libglib2.0-0 \
    && rm -rf /var/lib/apt/lists/*

RUN useradd -m -u 1000 app
WORKDIR /srv

COPY backend/requirements.txt backend/requirements.txt
RUN pip install --no-cache-dir -r backend/requirements.txt \
    && pip install --no-cache-dir "gradio_client>=1.3,<3" "scipy>=1.11"

COPY ml ml
RUN pip install --no-cache-dir "./ml[full]"

COPY backend backend
COPY worker worker
RUN chown -R app /srv
WORKDIR /srv/backend
USER app

# Model AI Bryan (wajib ada; build gagal di awal request bila hilang)
ENV STORE=supabase PORT=7860 \
    EMBEDDED_WORKER=true TRYON_ENGINE=idm TRYON_DIFFUSION=0 \
    PASIN_REQUIRE_ONNX=1 \
    PASIN_POSE_TASK=/srv/ml/weights/pose_landmarker_heavy.task \
    HF_HUB_DISABLE_XET=1 OMP_NUM_THREADS=2
EXPOSE 7860
CMD ["sh", "-c", "uvicorn app.main:app --host 0.0.0.0 --port ${PORT}"]
