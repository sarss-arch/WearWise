"""Worker try-on: ambil job dari tabel tryon_history, jalankan run_tryon(), simpan hasil.

Backend dan worker TIDAK saling memanggil; keduanya hanya bicara lewat tabel.
- Produksi: jalankan `python -m worker` di mesin GPU (RunPod/Vast) dengan service role key.
- Dev (STORE=memory): worker jalan sebagai thread di dalam server.
"""

from __future__ import annotations

import logging
import tempfile
import threading
import time
from datetime import datetime, timedelta, timezone
from pathlib import Path

from .ml_adapter import run_tryon
from .store import AdminStore

log = logging.getLogger("wearwise.worker")
STALE_AFTER = timedelta(minutes=3)


def _now() -> datetime:
    return datetime.now(timezone.utc)


def _garments(store: AdminStore, job: dict) -> list[dict]:
    ids = [job.get("top_id"), job.get("bottom_id")] if job.get("outfit_id") else [job.get("clothes_id")]
    out = []
    for cid in filter(None, ids):
        rows = store.select("clothes", {"id": cid}, limit=1)
        if not rows:
            raise RuntimeError("pakaian untuk job ini sudah dihapus")
        c = rows[0]
        # Pengaman: job hanya boleh memakai pakaian & foto milik pemilik job
        # (baris tabel bisa diubah langsung lewat Data API dengan anon key)
        if c.get("user_id") != job["user_id"]:
            raise RuntimeError("pakaian bukan milik pengguna ini")
        out.append({"path": c.get("image_no_bg_path") or c["image_path"], "category": c["category"],
                    "colors": c.get("colors") or [], "pattern": c.get("pattern"), "name": c.get("name")})
    if not out:
        raise RuntimeError("job tidak berisi pakaian")
    return out


def process(store: AdminStore, job: dict) -> None:
    started = time.time()
    with tempfile.TemporaryDirectory() as tmp:  # semua foto lokal terhapus otomatis
        tmpdir = Path(tmp)
        try:
            prefix = f"{job['user_id']}/"
            garments_meta = _garments(store, job)
            paths = [job.get("person_path") or ""] + [g["path"] for g in garments_meta]
            if any(not p.startswith(prefix) or ".." in p for p in paths):
                raise RuntimeError("foto bukan milik pengguna ini")
            person = tmpdir / "person.jpg"
            person.write_bytes(store.download(job["person_path"]))
            garments = []
            for i, g in enumerate(garments_meta):
                local = tmpdir / f"garment{i}{Path(g['path']).suffix}"
                local.write_bytes(store.download(g["path"]))
                garments.append({**g, "path": str(local)})
            out = tmpdir / "result.jpg"
            res = run_tryon(str(person), garments, str(out))
            result_path = f"{job['user_id']}/tryon/result-{job['id']}.jpg"
            store.upload(result_path, out.read_bytes(), "image/jpeg")
            store.update("tryon_history", {"id": job["id"]}, {
                "status": "done", "result_path": result_path, "model": res.get("model"),
                "duration_s": round(time.time() - started, 2), "finished_at": _now().isoformat(),
            })
            log.info("job %s selesai dalam %.1f dtk", job["id"], time.time() - started)
        except Exception as exc:  # noqa: BLE001
            log.exception("job %s gagal", job["id"])
            store.update("tryon_history", {"id": job["id"]}, {
                "status": "failed", "error": str(exc)[:500], "finished_at": _now().isoformat(),
                "duration_s": round(time.time() - started, 2),
            })


def reap_stale(store: AdminStore) -> int:
    """Job 'running' lebih dari 3 menit dianggap gagal (worker mati di tengah jalan)."""
    n = 0
    for j in store.select("tryon_history", {"status": "running"}):
        started = j.get("started_at")
        if started and datetime.fromisoformat(str(started).replace("Z", "+00:00")) < _now() - STALE_AFTER:
            store.update("tryon_history", {"id": j["id"], "status": "running"},
                         {"status": "failed", "error": "timeout", "finished_at": _now().isoformat()})
            n += 1
    return n


def run_once(store: AdminStore) -> bool:
    """Proses satu job. Kembalikan False jika antrean kosong."""
    job = store.claim_tryon_job()
    if not job:
        return False
    process(store, job)
    return True


def loop(store: AdminStore, poll_s: float = 2.0, stop: threading.Event | None = None) -> None:
    log.info("worker try-on mulai")
    last_reap = 0.0
    while not (stop and stop.is_set()):
        try:
            if time.time() - last_reap > 30:
                reap_stale(store)
                last_reap = time.time()
            if not run_once(store):
                time.sleep(poll_s)
        except Exception:  # noqa: BLE001 - jangan sampai worker mati
            log.exception("kesalahan worker")
            time.sleep(poll_s)


def start_inline(store: AdminStore) -> threading.Event:
    stop = threading.Event()
    threading.Thread(target=loop, args=(store, 1.0, stop), daemon=True, name="tryon-worker").start()
    return stop
