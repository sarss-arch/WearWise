export const ERROR_MESSAGES: Record<string, string> = {
  retake_photo:
    'Foto kurang jelas. Coba lagi dengan cahaya lebih terang dan seluruh badan terlihat.',
  no_person: 'Tidak terdeteksi tepat satu orang di foto.',
  multiple_people: 'Tidak terdeteksi tepat satu orang di foto.',
  no_face: 'Wajah tidak terdeteksi. Hadapkan wajah ke kamera.',
  not_clothing: 'Gambar ini tidak terlihat seperti pakaian.',
  file_too_large: 'Gunakan JPG/PNG maksimal 10 MB.',
  unsupported_format: 'Gunakan JPG/PNG maksimal 10 MB.',
  blank_image: 'Foto kosong atau polos. Pilih foto asli pakaian/badan (bukan gambar kosong hasil simpan dari web).',
  consent_required: 'Setujui pemrosesan foto dulu di halaman persetujuan.',
  profile_required: 'Lengkapi profil tubuh dulu untuk melihat skor.',
  tryon_failed: 'Try-on gagal diproses. Coba lagi atau pilih pakaian lain.',
  tryon_timeout: 'Try-on gagal diproses. Coba lagi atau pilih pakaian lain.',
  unauthorized: 'Sesi berakhir, silakan masuk lagi.',
  invalid_label: 'Atribut pakaian tidak sesuai daftar yang diizinkan.',
  not_found: 'Data yang dicari tidak ditemukan.',
  too_many_jobs:
    'Maksimal 3 proses try-on berjalan bersamaan. Tunggu salah satu selesai dulu ya.',
  invalid_rating: 'Nilai penilaian harus antara 1 sampai 5.',
  invalid_request: 'Data yang dikirim belum lengkap atau tidak sesuai.',
  wrong_category: 'Kategori pakaian tidak cocok untuk slot ini.',
  network: 'Tidak bisa terhubung ke server WearWise. Pastikan backend menyala.',
}

export interface ApiErrorShape {
  error?: {
    code?: string
    message?: string
  }
}

/**
 * Mengubah kode galat backend (`{"error": {"code": "...", "message": "..."}}`)
 * atau string kode galat menjadi pesan ramah pengguna dalam Bahasa Indonesia.
 */
export function getErrorMessage(err: unknown): string {
  if (typeof err === 'string') {
    return ERROR_MESSAGES[err] ?? err
  }

  // ApiError dari lib/api.ts membawa properti `code`
  if (err && typeof err === 'object' && 'code' in err) {
    const code = String((err as { code: unknown }).code)
    if (ERROR_MESSAGES[code]) return ERROR_MESSAGES[code]
  }

  if (err && typeof err === 'object') {
    const apiErr = err as ApiErrorShape
    const code = apiErr.error?.code
    if (code && ERROR_MESSAGES[code]) {
      return ERROR_MESSAGES[code]
    }
    if (apiErr.error?.message) {
      return apiErr.error.message
    }
  }

  if (err instanceof Error) {
    return ERROR_MESSAGES[err.message] ?? err.message
  }

  return 'Terjadi kesalahan. Silakan coba beberapa saat lagi.'
}