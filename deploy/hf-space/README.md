---
title: WearWise API
emoji: 👗
colorFrom: purple
colorTo: pink
sdk: docker
app_port: 7860
pinned: false
---

# WearWise API + AI

Backend FastAPI WearWise beserta model AI (pemindai pakaian EfficientNet-B0,
bentuk tubuh & undertone, skor padu padan, try-on). Dokumentasi: `/docs`.

Secrets yang wajib diisi di Settings → Variables and secrets:
`SUPABASE_URL`, `SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY`, `CORS_ORIGINS`, `HF_TOKEN` (opsional).
