/**
 * Klien API WearWise (FastAPI, prefix /api/v1).
 *
 * - Aktif jika NEXT_PUBLIC_API_URL diisi di .env.local. Jika kosong, halaman
 *   tetap memakai data contoh (mock) seperti sebelumnya.
 * - Token: sesi Supabase (jika kunci Supabase diisi), atau token dev
 *   `dev-<nama>` untuk backend mode memory (tanpa Supabase).
 * - Galat backend `{"error":{"code","message"}}` dilempar sebagai ApiError,
 *   lalu diterjemahkan oleh getErrorMessage() di lib/errors.ts.
 */
import { supabase, isSupabaseConfigured } from './supabase'
import type {
  Category,
  Style,
  Pattern,
  Silhouette,
  Neckline,
  BodyShape,
  Undertone,
  TryonStatus,
} from './labels'

const API_URL = (process.env.NEXT_PUBLIC_API_URL ?? '').replace(/\/+$/, '')

export const isApiConfigured = Boolean(API_URL)

// ------------------------------------------------------------------ tipe (sama dengan docs/openapi.yaml)
export interface ApiColor {
  hex: string
  name: string
  share: number
}

export interface ApiClothing {
  id: string
  name?: string | null
  source: 'wardrobe' | 'ecommerce'
  category: Category
  category_top3: { label: Category; prob: number }[]
  style: Style
  pattern: Pattern
  silhouette: Silhouette
  neckline: Neckline
  colors: ApiColor[]
  anchors?: Record<string, number[]> | null
  image_url?: string | null
  image_no_bg_url?: string | null
  confidence: Record<string, number>
  corrected: boolean
  model_version?: string | null
  created_at: string
}

export interface ApiBodyProfile {
  id: string
  height_cm: number
  body_shape: BodyShape
  body_conf: number
  body_probs: Record<string, number>
  measurements: Record<string, number>
  undertone: Undertone
  undertone_conf: number
  skin_lab: Record<string, number>
  body_photo_url?: string | null
  face_photo_url?: string | null
  model_versions: Record<string, string>
  created_at: string
  updated_at?: string | null
}

export interface ApiTryonJob {
  job_id: string
  status: TryonStatus
  trigger: 'user' | 'prerender'
  outfit_id?: string | null
  clothes_id?: string | null
  top_id?: string | null
  bottom_id?: string | null
  result_url?: string | null
  model?: string | null
  duration_s?: number | null
  error?: string | null
  created_at: string
}

export interface ApiOutfit {
  id?: string | null
  score: number
  components: { body: number; undertone: number; color: number }
  reasons: string[]
  top: ApiClothing
  bottom?: ApiClothing | null
  tryon?: ApiTryonJob | null
}

export interface ApiConsent {
  id: string
  body_photo: boolean
  face_photo: boolean
  research: boolean
  created_at: string
}

export class ApiError extends Error {
  code: string
  status: number
  constructor(code: string, message: string, status: number) {
    super(message)
    this.code = code
    this.status = status
  }
}

// ------------------------------------------------------------------ token & request
const DEV_USER_KEY = 'wearwise_user'

async function getToken(): Promise<string | null> {
  if (isSupabaseConfigured && supabase) {
    const { data } = await supabase.auth.getSession()
    return data.session?.access_token ?? null
  }
  // Backend mode memory: token dev-<nama> (lihat backend/README.md)
  try {
    const raw = localStorage.getItem(DEV_USER_KEY)
    if (!raw) return null
    const user = JSON.parse(raw) as { email?: string }
    const name = (user.email ?? 'demo').toLowerCase().replace(/[^a-z0-9]/g, '')
    return `dev-${name || 'demo'}`
  } catch {
    return null
  }
}

async function request<T>(
  path: string,
  init: RequestInit & { json?: unknown } = {}
): Promise<T> {
  if (!isApiConfigured) {
    throw new ApiError('not_configured', 'NEXT_PUBLIC_API_URL belum diisi.', 0)
  }
  const headers = new Headers(init.headers)
  const token = await getToken()
  if (token) headers.set('Authorization', `Bearer ${token}`)
  // Backend lewat ngrok (gratis): lewati halaman peringatan ngrok agar respons tetap JSON
  headers.set('ngrok-skip-browser-warning', '1')
  let body = init.body
  if (init.json !== undefined) {
    headers.set('Content-Type', 'application/json')
    body = JSON.stringify(init.json)
  }

  let res: Response
  try {
    res = await fetch(`${API_URL}/api/v1${path}`, { ...init, headers, body })
  } catch {
    throw new ApiError(
      'network',
      'Tidak bisa terhubung ke server WearWise. Pastikan backend menyala.',
      0
    )
  }

  if (!res.ok) {
    let code = 'unknown'
    let message = `Galat ${res.status}`
    try {
      const data = (await res.json()) as { error?: { code?: string; message?: string } }
      code = data.error?.code ?? code
      message = data.error?.message ?? message
    } catch {
      // bukan JSON
    }
    throw new ApiError(code, message, res.status)
  }
  return (await res.json()) as T
}

function form(fields: Record<string, string | Blob | undefined | null>): FormData {
  const fd = new FormData()
  for (const [k, v] of Object.entries(fields)) {
    if (v === undefined || v === null || v === '') continue
    fd.append(k, v)
  }
  return fd
}

// ------------------------------------------------------------------ endpoint
export const api = {
  health: () =>
    request<{ status: string; store: string; model_versions: Record<string, string> }>(
      '/health'
    ),

  // Persetujuan
  giveConsent: (body: { body_photo: boolean; face_photo: boolean; research: boolean }) =>
    request<ApiConsent>('/consent', { method: 'POST', json: body }),
  getConsent: () => request<ApiConsent>('/consent'),

  // Profil tubuh
  analyzeBody: (bodyImage: Blob, faceImage: Blob, heightCm: number) =>
    request<ApiBodyProfile>('/body/analyze', {
      method: 'POST',
      body: form({
        body_image: bodyImage,
        face_image: faceImage,
        height_cm: String(heightCm),
      }),
    }),
  getProfile: () => request<ApiBodyProfile>('/body/profile'),
  deleteProfile: () => request<{ ok: boolean }>('/body/profile', { method: 'DELETE' }),

  // Lemari
  scanClothing: (image: Blob, source: 'wardrobe' | 'ecommerce', name?: string) =>
    request<ApiClothing>(source === 'ecommerce' ? '/product/import' : '/wardrobe/scan', {
      method: 'POST',
      body: form({ image, source: source === 'wardrobe' ? source : undefined, name }),
    }),
  listClothes: () => request<ApiClothing[]>('/wardrobe'),
  getClothing: (id: string) => request<ApiClothing>(`/wardrobe/${id}`),
  updateClothing: (
    id: string,
    patch: Partial<
      Pick<ApiClothing, 'name' | 'category' | 'style' | 'pattern' | 'silhouette' | 'neckline' | 'colors'>
    >
  ) => request<ApiClothing>(`/wardrobe/${id}`, { method: 'PATCH', json: patch }),
  deleteClothing: (id: string) =>
    request<{ ok: boolean }>(`/wardrobe/${id}`, { method: 'DELETE' }),

  // Rekomendasi
  score: (topId: string, bottomId?: string | null) =>
    request<ApiOutfit>('/recommend/score', {
      method: 'POST',
      json: { top_id: topId, bottom_id: bottomId ?? null },
    }),
  outfits: (limit = 5, style?: Style) =>
    request<ApiOutfit[]>(`/recommend/outfits?limit=${limit}${style ? `&style=${style}` : ''}`),

  // Try-on
  createTryon: (target: { clothesId?: string; outfitId?: string }, personPhoto?: Blob) =>
    request<ApiTryonJob>('/tryon', {
      method: 'POST',
      body: form({
        clothes_id: target.clothesId,
        outfit_id: target.outfitId,
        person_photo: personPhoto,
      }),
    }),
  getTryon: (jobId: string) => request<ApiTryonJob>(`/tryon/${jobId}`),
  listTryon: () => request<ApiTryonJob[]>('/tryon?limit=50'),
  deleteTryon: (jobId: string) =>
    request<{ ok: boolean }>(`/tryon/${jobId}`, { method: 'DELETE' }),

  // Feedback
  feedback: (body: {
    tryon_id?: string
    outfit_id?: string
    detail?: number
    color?: number
    natural?: number
    chosen?: boolean
    comment?: string
  }) => request<{ id: string }>('/feedback', { method: 'POST', json: body }),

  // Akun
  deleteMe: () => request<{ ok: boolean }>('/me', { method: 'DELETE' }),
}

/** Tunggu job try-on sampai selesai/gagal (polling tiap 3 detik, maks ~6 menit). */
export async function waitForTryon(
  jobId: string,
  onUpdate?: (job: ApiTryonJob) => void,
  { intervalMs = 3000, timeoutMs = 6 * 60 * 1000 } = {}
): Promise<ApiTryonJob> {
  const start = Date.now()
  for (;;) {
    const job = await api.getTryon(jobId)
    onUpdate?.(job)
    if (job.status === 'done' || job.status === 'failed') return job
    if (Date.now() - start > timeoutMs) {
      throw new ApiError('tryon_timeout', 'Try-on terlalu lama.', 408)
    }
    await new Promise((r) => setTimeout(r, intervalMs))
  }
}

/** Ubah data URL (frame kamera) menjadi Blob untuk diunggah. */
export async function dataUrlToBlob(dataUrl: string): Promise<Blob> {
  const res = await fetch(dataUrl)
  return res.blob()
}
