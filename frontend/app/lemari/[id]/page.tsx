'use client'

import { useState, useEffect, Suspense } from 'react'
import { useParams, useRouter } from 'next/navigation'
import { ArrowLeft, Trash2, Save, Sparkles, ScanSearch } from 'lucide-react'
import { AppShell } from '@/components/AppShell'
import { Button, Card, ColorChip } from '@/components/ui/primitives'
import { EmptyState, LoadingState } from '@/components/ui/states'
import { useToast } from '@/components/ui/Toast'
import { isBottomCategory, type ClothingItem } from '@/lib/mockWardrobe'
import { fetchClothing, updateClothing, deleteClothing } from '@/lib/data'
import { getErrorMessage } from '@/lib/errors'
import {
  CATEGORIES,
  CATEGORY_LABELS,
  STYLES,
  STYLE_LABELS,
  PATTERNS,
  PATTERN_LABELS,
  SILHOUETTES,
  SILHOUETTE_LABELS,
  NECKLINES,
  NECKLINE_LABELS,
  type Category,
  type Style,
  type Pattern,
  type Silhouette,
  type Neckline,
} from '@/lib/labels'

// useParams() hanya tersedia saat runtime -> bungkus Suspense agar build tidak gagal
export default function DetailPakaianPage() {
  return (
    <Suspense fallback={<LoadingState title="Memuat detail pakaian..." />}>
      <DetailPakaianContent />
    </Suspense>
  )
}

function DetailPakaianContent() {
  const params = useParams<{ id: string }>()
  const router = useRouter()
  const { showToast } = useToast()

  const [loading, setLoading] = useState(true)
  const [item, setItem] = useState<ClothingItem | null>(null)
  const [confirmDelete, setConfirmDelete] = useState(false)

  useEffect(() => {
    fetchClothing(params.id)
      .then(setItem)
      .catch((err) => showToast(getErrorMessage(err), 'error'))
      .finally(() => setLoading(false))
  }, [params.id, showToast])

  const handleSaveChanges = async () => {
    if (!item) return
    try {
      setItem(await updateClothing(item))
      showToast('Perubahan atribut pakaian disimpan.', 'success')
    } catch (err) {
      showToast(getErrorMessage(err), 'error')
    }
  }

  const handleDelete = async () => {
    if (!item) return
    try {
      await deleteClothing(item.id)
      showToast('Pakaian dihapus dari lemari.', 'info')
      router.push('/lemari')
    } catch (err) {
      showToast(getErrorMessage(err), 'error')
    }
  }

  const handleTryOn = () => {
    if (!item) return
    sessionStorage.setItem(
      'wearwise_tryon_item',
      JSON.stringify({
        id: item.id,
        name: item.name,
        color: item.colors[0]?.hex ?? '#EDE0D2',
        image: item.image_no_bg_url ?? item.image_url,
      })
    )
    router.push('/tryon')
  }

  return (
    <AppShell>
      <div className="max-w-4xl mx-auto">
        <button
          type="button"
          onClick={() => router.push('/lemari')}
          className="inline-flex items-center gap-1.5 text-sm text-[#78446F] hover:underline mb-5 cursor-pointer"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>Kembali ke Lemari</span>
        </button>

        {loading ? (
          <LoadingState title="Memuat detail pakaian..." />
        ) : !item ? (
          <EmptyState
            title="Pakaian tidak ditemukan"
            description="Item mungkin sudah dihapus dari lemarimu."
            actionLabel="Kembali ke Lemari"
            onAction={() => router.push('/lemari')}
          />
        ) : (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            {/* Kiri: Preview Foto */}
            <Card className="lg:col-span-5 flex flex-col items-center justify-center p-6 min-h-[380px] bg-[#EFE5EE]">
              {item.image_no_bg_url || item.image_url ? (
                <img
                  src={item.image_no_bg_url ?? item.image_url}
                  alt={item.name}
                  className="max-h-80 w-full object-contain rounded-xl"
                />
              ) : (
                <div className="flex flex-col items-center gap-3">
                  <span
                    className="w-28 h-28 rounded-full border border-black/15 shadow-sm"
                    style={{
                      backgroundColor: item.colors[0]?.hex ?? '#DFCEBC',
                    }}
                  />
                  <span className="text-xs text-[#6B4A66] font-sans">
                    Pratinjau Warna Dominan
                  </span>
                </div>
              )}

              <div className="mt-5 flex flex-wrap gap-2 justify-center">
                {item.colors.map((c, i) => (
                  <ColorChip key={`${c.hex}-${i}`} hex={c.hex} name={c.name} />
                ))}
              </div>
            </Card>

            {/* Kanan: Form Koreksi Atribut & Aksi */}
            <Card className="lg:col-span-7 p-6 space-y-4">
              <div>
                <span className="text-xs font-sans px-2.5 py-0.5 rounded-full bg-[#EFE4EE] text-[#78446F]">
                  {item.source === 'ecommerce'
                    ? 'Impor Toko Online'
                    : 'Lemari Pribadi'}
                </span>
                <input
                  type="text"
                  value={item.name}
                  onChange={(e) => setItem({ ...item, name: e.target.value })}
                  className="mt-2 w-full text-2xl font-normal text-black bg-transparent border-b border-transparent focus:border-[#78446F] focus:outline-none pb-1"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <div>
                  <label className="block text-xs font-sans text-neutral-600 mb-1">
                    Kategori
                  </label>
                  <select
                    value={item.category}
                    onChange={(e) => {
                      const nextCat = e.target.value as Category
                      setItem({
                        ...item,
                        category: nextCat,
                        neckline: isBottomCategory(nextCat)
                          ? null
                          : item.neckline ?? 'bulat',
                      })
                    }}
                    className="w-full rounded-xl bg-white border border-[#DDD2DE] px-3 py-2 text-sm font-sans"
                  >
                    {CATEGORIES.map((c) => (
                      <option key={c} value={c}>
                        {CATEGORY_LABELS[c]}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-sans text-neutral-600 mb-1">
                    Gaya
                  </label>
                  <select
                    value={item.style}
                    onChange={(e) =>
                      setItem({ ...item, style: e.target.value as Style })
                    }
                    className="w-full rounded-xl bg-white border border-[#DDD2DE] px-3 py-2 text-sm font-sans"
                  >
                    {STYLES.map((s) => (
                      <option key={s} value={s}>
                        {STYLE_LABELS[s]}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-sans text-neutral-600 mb-1">
                    Pola
                  </label>
                  <select
                    value={item.pattern}
                    onChange={(e) =>
                      setItem({ ...item, pattern: e.target.value as Pattern })
                    }
                    className="w-full rounded-xl bg-white border border-[#DDD2DE] px-3 py-2 text-sm font-sans"
                  >
                    {PATTERNS.map((p) => (
                      <option key={p} value={p}>
                        {PATTERN_LABELS[p]}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-sans text-neutral-600 mb-1">
                    Siluet
                  </label>
                  <select
                    value={item.silhouette}
                    onChange={(e) =>
                      setItem({
                        ...item,
                        silhouette: e.target.value as Silhouette,
                      })
                    }
                    className="w-full rounded-xl bg-white border border-[#DDD2DE] px-3 py-2 text-sm font-sans"
                  >
                    {SILHOUETTES.map((s) => (
                      <option key={s} value={s}>
                        {SILHOUETTE_LABELS[s]}
                      </option>
                    ))}
                  </select>
                </div>

                {!isBottomCategory(item.category) && (
                  <div className="sm:col-span-2">
                    <label className="block text-xs font-sans text-neutral-600 mb-1">
                      Garis Leher
                    </label>
                    <select
                      value={item.neckline ?? 'bulat'}
                      onChange={(e) =>
                        setItem({
                          ...item,
                          neckline: e.target.value as Exclude<Neckline, null>,
                        })
                      }
                      className="w-full rounded-xl bg-white border border-[#DDD2DE] px-3 py-2 text-sm font-sans"
                    >
                      {NECKLINES.map((n) => (
                        <option key={n} value={n}>
                          {NECKLINE_LABELS[n]}
                        </option>
                      ))}
                    </select>
                  </div>
                )}
              </div>

              {/* Tombol Aksi Sesuai PRD */}
              <div className="pt-3 flex flex-wrap gap-2.5">
                <Button onClick={handleTryOn}>
                  <Sparkles className="w-4 h-4" />
                  Coba Pakai
                </Button>
                <Button
                  variant="secondary"
                  onClick={() => router.push('/beranda/cek')}
                >
                  <ScanSearch className="w-4 h-4" />
                  Cek Kecocokan
                </Button>
                <Button variant="outline" onClick={handleSaveChanges}>
                  <Save className="w-4 h-4" />
                  Simpan Perubahan
                </Button>
              </div>

              {/* Hapus dengan konfirmasi */}
              <div className="pt-4 border-t border-[#EFEAEF]">
                {!confirmDelete ? (
                  <Button
                    variant="danger"
                    size="sm"
                    onClick={() => setConfirmDelete(true)}
                  >
                    <Trash2 className="w-4 h-4" />
                    Hapus Pakaian
                  </Button>
                ) : (
                  <div className="flex flex-wrap items-center gap-2.5 rounded-xl bg-[#FDF2F4] border border-[#E7BCC5] p-3 text-xs font-sans">
                    <span className="text-[#8E2F42]">
                      Yakin hapus pakaian ini dari lemari?
                    </span>
                    <Button variant="danger" size="sm" onClick={handleDelete}>
                      Ya, Hapus
                    </Button>
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => setConfirmDelete(false)}
                    >
                      Batal
                    </Button>
                  </div>
                )}
              </div>
            </Card>
          </div>
        )}
      </div>
    </AppShell>
  )
}