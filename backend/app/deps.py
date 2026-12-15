"""Dependency FastAPI: pengguna yang login, store pengguna, dan store admin."""

from __future__ import annotations

import time
import uuid
from dataclasses import dataclass

from fastapi import Depends
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer

from .config import get_settings
from .errors import ApiError
from .store import MemoryStore, Store

_memory = MemoryStore()
_token_cache: dict[str, tuple[str, float]] = {}


def memory_store() -> MemoryStore:
    return _memory


def reset_memory_store() -> MemoryStore:
    """Dipakai tes: mulai dari data kosong."""
    global _memory
    _memory = MemoryStore()
    return _memory


@dataclass
class CurrentUser:
    id: str
    token: str


_bearer = HTTPBearer(auto_error=False, description="Token Supabase (mode memory: bebas, mis. dev-rey)")


def get_user(cred: HTTPAuthorizationCredentials | None = Depends(_bearer)) -> CurrentUser:
    if not cred or not cred.credentials.strip():
        raise ApiError("unauthorized", 401)
    token = cred.credentials.strip()
    s = get_settings()

    if s.store == "memory":
        # Mode dev: token bebas, contoh "Bearer dev-alicia". user_id = uuid5(token).
        return CurrentUser(id=str(uuid.uuid5(uuid.NAMESPACE_URL, token)), token=token)

    cached = _token_cache.get(token)
    if cached and cached[1] > time.time():
        return CurrentUser(id=cached[0], token=token)
    from .store.supabase import verify_token

    uid = verify_token(token)
    if not uid:
        raise ApiError("unauthorized", 401)
    if len(_token_cache) > 1000:  # buang token kedaluwarsa agar memori tidak terus naik
        now = time.time()
        for k in [k for k, (_, exp) in _token_cache.items() if exp < now]:
            _token_cache.pop(k, None)
    _token_cache[token] = (uid, time.time() + 60)
    return CurrentUser(id=uid, token=token)


def get_store(user: CurrentUser = Depends(get_user)) -> Store:
    if get_settings().store == "memory":
        return _memory
    from .store.supabase import SupabaseStore

    return SupabaseStore(token=user.token)


def get_admin_store():
    if get_settings().store == "memory":
        return _memory
    from .store.supabase import SupabaseStore

    return SupabaseStore(service=True)
