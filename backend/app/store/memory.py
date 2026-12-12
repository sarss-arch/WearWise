"""Penyimpanan di RAM untuk pengembangan & tes. Data hilang saat server mati.

Meniru perilaku penting Supabase: id & created_at otomatis, unique key,
cascade delete untuk clothes -> outfits, dan antrean try-on.
"""

from __future__ import annotations

import copy
import threading
import uuid
from datetime import datetime, timezone

from .base import Filters, Row

_UNIQUE = {"body_profiles": ["user_id"], "outfits": ["user_id", "top_id", "bottom_id"], "profiles": ["user_id"]}


def _now() -> str:
    return datetime.now(timezone.utc).isoformat()


def _match(row: Row, where: Filters | None) -> bool:
    for k, v in (where or {}).items():
        if isinstance(v, tuple) and v and v[0] == "in":
            if row.get(k) not in v[1]:
                return False
        elif row.get(k) != v:
            return False
    return True


class MemoryStore:
    def __init__(self) -> None:
        self.tables: dict[str, list[Row]] = {}
        self.files: dict[str, tuple[bytes, str]] = {}
        self.deleted_users: list[str] = []
        self._lock = threading.RLock()

    # ------------------------------------------------------------ tabel
    def _t(self, table: str) -> list[Row]:
        return self.tables.setdefault(table, [])

    def select(self, table, where=None, *, order=None, desc=False, limit=None):
        with self._lock:
            rows = [copy.deepcopy(r) for r in self._t(table) if _match(r, where)]
        if order:
            rows.sort(key=lambda r: (r.get(order) is None, r.get(order)), reverse=desc)
        return rows[:limit] if limit else rows

    def insert(self, table, row):
        with self._lock:
            new = {"id": str(uuid.uuid4()), "created_at": _now(), **copy.deepcopy(row)}
            keys = _UNIQUE.get(table)
            if keys and any(all(r.get(k) == new.get(k) for k in keys) for r in self._t(table)):
                raise ValueError(f"duplicate key on {table}{keys}")
            self._t(table).append(new)
            return copy.deepcopy(new)

    def upsert(self, table, row, on_conflict):
        with self._lock:
            for r in self._t(table):
                if all(r.get(k) == row.get(k) for k in on_conflict):
                    r.update(copy.deepcopy(row))
                    return copy.deepcopy(r)
            return self.insert(table, row)

    def update(self, table, where, patch):
        with self._lock:
            out = []
            for r in self._t(table):
                if _match(r, where):
                    r.update(copy.deepcopy(patch))
                    out.append(copy.deepcopy(r))
            return out

    def delete(self, table, where):
        with self._lock:
            keep, gone = [], []
            for r in self._t(table):
                (gone if _match(r, where) else keep).append(r)
            self.tables[table] = keep
            if table == "clothes" and gone:  # ON DELETE CASCADE / SET NULL
                ids = [r["id"] for r in gone]
                self.delete("outfits", {"top_id": ("in", ids)})
                self.delete("outfits", {"bottom_id": ("in", ids)})
            return len(gone)

    # ------------------------------------------------------------ storage
    def upload(self, path, data, content_type):
        with self._lock:
            self.files[path] = (data, content_type)

    def download(self, path):
        return self.files[path][0]

    def signed_url(self, path):
        # Dilayani oleh GET /dev-files/{path} di app/main.py (hanya mode memory)
        from ..config import get_settings

        return f"{get_settings().public_url.rstrip('/')}/dev-files/{path}"

    def remove(self, paths):
        with self._lock:
            for p in paths:
                self.files.pop(p, None)

    def list_files(self, prefix):
        return [p for p in self.files if p.startswith(prefix)]

    # ------------------------------------------------------------ admin
    def delete_auth_user(self, user_id):
        self.deleted_users.append(user_id)

    def claim_tryon_job(self):
        with self._lock:
            queued = [r for r in self._t("tryon_history") if r.get("status") == "queued"]
            if not queued:
                return None
            queued.sort(key=lambda r: (r.get("trigger") == "prerender", r["created_at"]))
            job = queued[0]
            job.update({"status": "running", "started_at": _now()})
            return copy.deepcopy(job)
