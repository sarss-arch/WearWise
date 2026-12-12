"""Format galat tunggal: {"error": {"code": "...", "message": "..."}}.

Daftar code harus sama dengan frontend/lib/errors.ts.
"""

from fastapi import FastAPI, Request
from fastapi.exceptions import RequestValidationError
from fastapi.responses import JSONResponse
from starlette.exceptions import HTTPException as StarletteHTTPException

MESSAGES = {
    "unauthorized": "Sesi berakhir, silakan masuk lagi.",
    "consent_required": "Setujui pemrosesan foto dulu di halaman persetujuan.",
    "profile_required": "Lengkapi profil tubuh dulu untuk melihat skor.",
    "retake_photo": "Foto kurang jelas. Coba lagi dengan cahaya lebih terang dan seluruh badan terlihat.",
    "no_person": "Tidak terdeteksi tepat satu orang di foto.",
    "no_face": "Wajah tidak terdeteksi. Hadapkan wajah ke kamera.",
    "not_clothing": "Gambar ini tidak terlihat seperti pakaian.",
    "file_too_large": "Ukuran file maksimal 10 MB.",
    "unsupported_format": "Gunakan foto JPG, PNG, atau WEBP.",
    "blank_image": "Foto kosong atau polos. Pilih foto asli pakaian/badan (bukan gambar kosong hasil simpan dari web).",
    "invalid_label": "Nilai atribut tidak dikenal.",
    "invalid_request": "Data yang dikirim tidak valid.",
    "invalid_rating": "Nilai harus 1 sampai 5.",
    "not_found": "Data tidak ditemukan.",
    "too_many_jobs": "Masih ada try-on yang diproses. Tunggu sampai selesai.",
    "wrong_category": "Pilih satu atasan dan satu bawahan.",
    "tryon_failed": "Try-on gagal diproses. Coba lagi atau pilih pakaian lain.",
    "internal": "Terjadi kesalahan di server.",
}


class ApiError(Exception):
    def __init__(self, code: str, status: int = 400, message: str | None = None):
        self.code = code
        self.status = status
        self.message = message or MESSAGES.get(code, code)


def _body(code: str, message: str) -> dict:
    return {"error": {"code": code, "message": message}}


def install(app: FastAPI) -> None:
    @app.exception_handler(ApiError)
    async def _api(_: Request, exc: ApiError):
        return JSONResponse(_body(exc.code, exc.message), status_code=exc.status)

    @app.exception_handler(RequestValidationError)
    async def _validation(_: Request, exc: RequestValidationError):
        first = exc.errors()[0] if exc.errors() else {}
        where = ".".join(str(p) for p in first.get("loc", []) if p not in ("body", "query", "path"))
        msg = f"{MESSAGES['invalid_request']} ({where}: {first.get('msg', '')})" if where else MESSAGES["invalid_request"]
        return JSONResponse(_body("invalid_request", msg), status_code=422)

    @app.exception_handler(StarletteHTTPException)
    async def _http(_: Request, exc: StarletteHTTPException):
        code = {401: "unauthorized", 404: "not_found"}.get(exc.status_code, "invalid_request")
        return JSONResponse(_body(code, str(exc.detail)), status_code=exc.status_code)

    @app.exception_handler(Exception)
    async def _any(_: Request, exc: Exception):  # pragma: no cover - log & sembunyikan detail
        import logging
        logging.getLogger("wearwise").exception("unhandled error")
        return JSONResponse(_body("internal", MESSAGES["internal"]), status_code=500)
