# Build dari ROOT repo (butuh folder ml/):
#   docker build -f backend/Dockerfile -t wearwise-api .
#   docker run -p 7860:7860 --env-file backend/.env wearwise-api
# Port 7860 = port bawaan Hugging Face Spaces (Docker).
FROM python:3.11-slim

RUN useradd -m -u 1000 app
WORKDIR /srv

COPY backend/requirements.txt backend/requirements.txt
RUN pip install --no-cache-dir -r backend/requirements.txt

COPY ml ml
RUN pip install --no-cache-dir ./ml

COPY backend backend
WORKDIR /srv/backend
USER app

ENV STORE=supabase PORT=7860
EXPOSE 7860
CMD ["sh", "-c", "uvicorn app.main:app --host 0.0.0.0 --port ${PORT}"]
