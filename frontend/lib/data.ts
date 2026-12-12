/**
 * Lapisan data untuk halaman. Jika NEXT_PUBLIC_API_URL diisi, data diambil dari
 * backend FastAPI; jika tidak, memakai data contoh di lib/mockWardrobe.ts.
 * Halaman cukup memanggil fungsi di sini tanpa peduli sumbernya.
 */
import { api, isApiConfigured, type ApiClothing, type ApiTryonJob } from './api'
import { CATEGORY_LABELS } from './labels'
import {
  loadClothes,
  saveClothes,
  loadTryonHistory,
  type ClothingItem,
  type TryonHistoryItem,
} from './mockWardrobe'

export { isApiConfigured }

function titleCase(s: string) {
  return s.replace(/\b\w/g, (c) => c.toUpperCase())
}

export function defaultClothingName(c: Pick<ApiClothing, 'category' | 'colors'>) {
  const color = c.colors[0]?.name
  return titleCase(`${CATEGORY_LABELS[c.category]}${color ? ` ${color}` : ''}`)
}

export function toClothingItem(c: ApiClothing): ClothingItem {
  return {
    id: c.id,
    name: c.name?.trim() || defaultClothingName(c),
    source: c.source,
    category: c.category,
    style: c.style,
    pattern: c.pattern,
    silhouette: c.silhouette,
    neckline: c.neckline ?? null,
    colors: c.colors,
    image_url: c.image_url ?? undefined,
    image_no_bg_url: c.image_no_bg_url ?? c.image_url ?? undefined,
    corrected: c.corrected,
    created_at: c.created_at,
  }
}

// ------------------------------------------------------------------ lemari
export async function fetchClothes(): Promise<ClothingItem[]> {
  if (!isApiConfigured) return loadClothes()
  return (await api.listClothes()).map(toClothingItem)
}

export async function fetchClothing(id: string): Promise<ClothingItem | null> {
  if (!isApiConfigured) return loadClothes().find((c) => c.id === id) ?? null
  try {
    return toClothingItem(await api.getClothing(id))
  } catch (err) {
    if ((err as { code?: string }).code === 'not_found') return null
    throw err
  }
}

export async function updateClothing(item: ClothingItem): Promise<ClothingItem> {
  if (!isApiConfigured) {
    const updated = { ...item, corrected: true }
    saveClothes(loadClothes().map((c) => (c.id === item.id ? updated : c)))
    return updated
  }
  const res = await api.updateClothing(item.id, {
    name: item.name,
    category: item.category,
    style: item.style,
    pattern: item.pattern,
    silhouette: item.silhouette,
    neckline: item.neckline,
    colors: item.colors,
  })
  return toClothingItem(res)
}

export async function deleteClothing(id: string): Promise<void> {
  if (!isApiConfigured) {
    saveClothes(loadClothes().filter((c) => c.id !== id))
    return
  }
  await api.deleteClothing(id)
}

// ------------------------------------------------------------------ riwayat try-on
export async function fetchTryonHistory(): Promise<TryonHistoryItem[]> {
  if (!isApiConfigured) return loadTryonHistory()
  const [jobs, clothes] = await Promise.all([api.listTryon(), api.listClothes()])
  const byId = new Map(clothes.map((c) => [c.id, c]))
  return jobs.map((j) => jobToHistory(j, byId))
}

export function jobToHistory(
  j: ApiTryonJob,
  byId: Map<string, ApiClothing>
): TryonHistoryItem {
  const top = byId.get(j.top_id ?? j.clothes_id ?? '')
  const bottom = j.bottom_id ? byId.get(j.bottom_id) : undefined
  const topName = top ? top.name?.trim() || defaultClothingName(top) : 'Pakaian terhapus'
  const bottomName = bottom ? bottom.name?.trim() || defaultClothingName(bottom) : undefined
  return {
    id: j.job_id,
    outfit_name: bottomName ? `${topName} + ${bottomName}` : topName,
    top_name: topName,
    bottom_name: bottomName,
    top_color: top?.colors[0]?.hex ?? '#262629',
    bottom_color: bottom?.colors[0]?.hex,
    status: j.status,
    trigger: j.trigger,
    created_at: new Date(j.created_at).toLocaleString('id-ID', {
      day: '2-digit',
      month: 'short',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    }),
    duration_s: j.duration_s ?? undefined,
    result_url: j.result_url ?? undefined,
  }
}
