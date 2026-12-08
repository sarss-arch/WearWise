"""Penyimpanan memakai Supabase lewat REST (PostgREST + Storage + Auth Admin).

- `SupabaseStore(token=<JWT pengguna>)`: semua query berjalan sebagai
  pengguna itu, jadi Row Level Security ikut melindungi data.
- `SupabaseStore(service=True)`: memakai service role (bypass RLS). Hanya
  untuk worker, pra-render, dan DELETE /me.
"""

from __future__ import annotations

from urllib.parse import quote

import httpx

from ..config import get_settings
from .base import Filters, Row

_client = httpx.Client(timeout=30)


def _fmt(v) -> str:
    if v is None:
        return "is.null"
    if isinstance(v, bool):
        return f"eq.{str(v).lower()}"
    if isinstance(v, tuple) and v and v[0] == "in":
        return "in.(" + ",".join(f'"{x}"' for x in v[1]) + ")"
    return f"eq.{v}"


class SupabaseError(RuntimeError):
    pass


class SupabaseStore:
    def __init__(self, token: str | None = None, *, service: bool = False) -> None:
        s = get_settings()
        if not s.supabase_url or not s.supabase_anon_key:
            raise SupabaseError("SUPABASE_URL / SUPABASE_ANON_KEY belum diisi di .env")
        if service and not s.supabase_service_role_key:
            raise SupabaseError("SUPABASE_SERVICE_ROLE_KEY belum diisi di .env")
        self.url = s.supabase_url.rstrip("/")
        self.bucket = s.storage_bucket
        self.ttl = s.signed_url_ttl_s
        key = s.supabase_service_role_key if service else s.supabase_anon_key
        bearer = s.supabase_service_role_key if service else (token or s.supabase_anon_key)
        self.h = {"apikey": key, "Authorization": f"Bearer {bearer}"}

    # ------------------------------------------------------------ helpers
    def _req(self, method: str, path: str, **kw) -> httpx.Response:
        headers = {**self.h, **kw.pop("headers", {})}
        r = _client.request(method, f"{self.url}{path}", headers=headers, **kw)
        if r.status_code >= 400:
            raise SupabaseError(f"{method} {path} -> {r.status_code}: {r.text[:300]}")
        return r

    @staticmethod
    def _params(where: Filters | None) -> dict[str, str]:
        return {k: _fmt(v) for k, v in (where or {}).items()}

    # ------------------------------------------------------------ tabel
    def select(self, table, where=None, *, order=None, desc=False, limit=None):
        params = {"select": "*", **self._params(where)}
        if order:
            params["order"] = f"{order}.{'desc' if desc else 'asc'}"
        if limit:
            params["limit"] = str(limit)
        return self._req("GET", f"/rest/v1/{table}", params=params).json()

    def insert(self, table, row):
        r = self._req("POST", f"/rest/v1/{table}", json=row, headers={"Prefer": "return=representation"})
        return r.json()[0]

    def upsert(self, table, row, on_conflict):
        r = self._req("POST", f"/rest/v1/{table}", json=row,
                      params={"on_conflict": ",".join(on_conflict)},
                      headers={"Prefer": "resolution=merge-duplicates,return=representation"})
        return r.json()[0]

    def update(self, table, where, patch):
        r = self._req("PATCH", f"/rest/v1/{table}", params=self._params(where), json=patch,
                      headers={"Prefer": "return=representation"})
        return r.json()

    def delete(self, table, where):
        r = self._req("DELETE", f"/rest/v1/{table}", params=self._params(where),
                      headers={"Prefer": "return=representation"})
        return len(r.json())

    # ------------------------------------------------------------ storage
    def upload(self, path, data, content_type):
        self._req("POST", f"/storage/v1/object/{self.bucket}/{quote(path)}", content=data,
                  headers={"Content-Type": content_type, "x-upsert": "true"})

    def download(self, path):
        return self._req("GET", f"/storage/v1/object/{self.bucket}/{quote(path)}").content

    def signed_url(self, path):
        r = self._req("POST", f"/storage/v1/object/sign/{self.bucket}/{quote(path)}", json={"expiresIn": self.ttl})
        return f"{self.url}/storage/v1{r.json()['signedURL']}"

    def remove(self, paths):
        if paths:
            self._req("DELETE", f"/storage/v1/object/{self.bucket}", json={"prefixes": paths})

    def list_files(self, prefix):
        out: list[str] = []
        prefix = prefix.rstrip("/")
        items = self._req("POST", f"/storage/v1/object/list/{self.bucket}",
                          json={"prefix": prefix, "limit": 1000}).json()
        for it in items:
            full = f"{prefix}/{it['name']}"
            if it.get("id") is None:  # folder -> telusuri
                out += self.list_files(full)
            else:
                out.append(full)
        return out

    # ------------------------------------------------------------ admin (service role)
    def delete_auth_user(self, user_id):
        self._req("DELETE", f"/auth/v1/admin/users/{user_id}")

    def claim_tryon_job(self):
        rows = self._req("POST", "/rest/v1/rpc/claim_tryon_job", json={}).json()
        return rows[0] if rows else None


def verify_token(token: str) -> str | None:
    """Kembalikan user_id jika token Supabase valid."""
    s = get_settings()
    r = _client.get(f"{s.supabase_url.rstrip('/')}/auth/v1/user",
                    headers={"apikey": s.supabase_anon_key, "Authorization": f"Bearer {token}"})
    if r.status_code != 200:
        return None
    return r.json().get("id")
