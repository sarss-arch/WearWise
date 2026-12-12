'use client'

import { useState, useEffect } from 'react'
import { useRouter } from 'next/navigation'
import {
  Trash2,
  Star,
  Clock,
  CheckCircle2,
  AlertCircle,
  Loader2,
  Sparkles,
} from 'lucide-react'
import { AppShell } from '@/components/AppShell'
import { Button, Card } from '@/components/ui/primitives'
import { EmptyState, LoadingState } from '@/components/ui/states'
import { useToast } from '@/components/ui/Toast'
import {
  loadTryonHistory,
  saveTryonHistory,
  type TryonHistoryItem,
} from '@/lib/mockWardrobe'
import type { TryonStatus } from '@/lib/labels'
import { api, isApiConfigured } from '@/lib/api'
import { fetchTryonHistory } from '@/lib/data'
import { getErrorMessage } from '@/lib/errors'

function StatusBadge({ status }: { status: TryonStatus }) {
  if (status === 'done') {
    return (
      <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-[#E8F5EC] text-[#2F855A] text-[11px] font-sans">
        <CheckCircle2 className="w-3 h-3" />
        Selesai
      </span>
    )
  }
  if (status === 'running' || status === 'queued') {
    return (
      <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-[#FEF7E6] text-[#9A6700] text-[11px] font-sans">
        <Loader2 className="w-3 h-3 animate-spin" />
        {status === 'queued' ? 'Dalam antrean' : 'Diproses'}
      </span>
    )
  }
  return (
    <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-[#FDF2F4] text-[#9E3E52] text-[11px] font-sans">
      <AlertCircle className="w-3 h-3" />
      Gagal
    </span>
  )
}

export default function RiwayatPage() {
  const router = useRouter()
  const { showToast } = useToast()

  const [loading, setLoading] = useState(true)
  const [history, setHistory] = useState<TryonHistoryItem[]>([])

  useEffect(() => {
    if (!isApiConfigured) {
      setHistory(loadTryonHistory())
      setLoading(false)
      return
    }
    let stop = false
    const load = () =>
      fetchTryonHistory()
        .then((items) => {
          if (stop) return
          setHistory(items)
          // Muat ulang tiap 5 detik selama masih ada yang antre/diproses
          if (items.some((i) => i.status === 'queued' || i.status === 'running')) {
            setTimeout(load, 5000)
          }
        })
        .catch((err) => showToast(getErrorMessage(err), 'error'))
        .finally(() => setLoading(false))
    load()
    return () => {
      stop = true
    }
  }, [showToast])

  const handleDeleteHistory = async (id: string) => {
    if (isApiConfigured) {
      try {
        await api.deleteTryon(id)
      } catch (err) {
        showToast(getErrorMessage(err), 'error')
        return
      }
    }
    const updated = history.filter((item) => item.id !== id)
    setHistory(updated)
    if (!isApiConfigured) saveTryonHistory(updated)
    showToast('Riwayat try-on dihapus.', 'info')
  }

  const handleRateItem = async (id: string, stars: number) => {
    if (isApiConfigured) {
      try {
        await api.feedback({ tryon_id: id, detail: stars, color: stars, natural: stars })
      } catch (err) {
        showToast(getErrorMessage(err), 'error')
        return
      }
    }
    const updated = history.map((item) =>
      item.id === id
        ? { ...item, rating: { detail: stars, color: stars, natural: stars } }
        : item
    )
    setHistory(updated)
    if (!isApiConfigured) saveTryonHistory(updated)
    showToast(`Penilaian ${stars}/5 tersimpan. Terima kasih!`, 'success')
  }

  return (
    <AppShell>
      <div className="w-full space-y-6">
        {/* Header */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h1 className="text-3xl sm:text-4xl font-normal text-black">
              Riwayat Try-On
            </h1>
            <p className="text-sm text-neutral-600 font-sans mt-0.5">
              Daftar hasil virtual try-on beserta status, durasi render, dan
              penilaianmu ({history.length} item).
            </p>
          </div>

          <Button size="sm" onClick={() => router.push('/tryon')}>
            <Sparkles className="w-4 h-4" />
            Try-On Baru
          </Button>
        </div>

        {/* Daftar Riwayat Try-On (PRD Hal. 16) */}
        {loading ? (
          <LoadingState title="Memuat riwayat try-on..." />
        ) : history.length === 0 ? (
          <EmptyState
            title="Belum Ada Riwayat Try-On"
            description="Coba Render HD di halaman Try-On untuk melihat dan menilai hasil simulasi pakaianmu di sini."
            actionLabel="Buka Halaman Try-On"
            onAction={() => router.push('/tryon')}
          />
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
            {history.map((item) => {
              const avgRating = item.rating
                ? Math.round(
                    (item.rating.detail +
                      item.rating.color +
                      item.rating.natural) /
                      3
                  )
                : 0

              return (
                <Card
                  key={item.id}
                  className="p-4 flex flex-col justify-between gap-4"
                >
                  <div>
                    {/* Thumbnail Hasil Try-On */}
                    <div className="relative aspect-[4/3] rounded-xl bg-[#EFE5EE] overflow-hidden flex items-center justify-center mb-3.5">
                      {item.result_url ? (
                        <img
                          src={item.result_url}
                          alt={item.outfit_name}
                          className="w-full h-full object-cover"
                        />
                      ) : (
                        <div className="flex items-center gap-3">
                          <span
                            className="w-12 h-12 rounded-full border border-black/10 shadow-xs"
                            style={{ backgroundColor: item.top_color }}
                          />
                          {item.bottom_color && (
                            <span
                              className="w-12 h-12 rounded-full border border-black/10 shadow-xs"
                              style={{ backgroundColor: item.bottom_color }}
                            />
                          )}
                        </div>
                      )}

                      <div className="absolute top-2.5 left-2.5">
                        <StatusBadge status={item.status} />
                      </div>

                      <button
                        type="button"
                        onClick={() => handleDeleteHistory(item.id)}
                        title="Hapus riwayat"
                        className="absolute top-2.5 right-2.5 p-1.5 rounded-full bg-white/85 hover:bg-[#FDF2F4] text-neutral-600 hover:text-[#9E3E52] shadow-2xs transition-colors cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>

                    <h2 className="text-lg font-normal text-black leading-snug">
                      {item.outfit_name}
                    </h2>

                    <div className="mt-1.5 flex flex-wrap items-center gap-2 text-[11px] text-neutral-500 font-sans">
                      <span className="inline-flex items-center gap-1">
                        <Clock className="w-3 h-3" />
                        {item.created_at}
                      </span>
                      {item.duration_s && <span>· {item.duration_s} dtk</span>}
                      <span className="px-2 py-0.5 rounded-full bg-[#F3EBF2] text-[#78446F]">
                        {item.trigger === 'prerender'
                          ? 'Pra-render'
                          : 'Render HD'}
                      </span>
                    </div>
                  </div>

                  {/* Penilaian 1-5 Bintang (POST /feedback PRD) */}
                  <div className="pt-3 border-t border-[#EFEAEF] flex items-center justify-between">
                    <span className="text-xs font-sans text-neutral-600">
                      Penilaian hasil:
                    </span>
                    <div className="flex items-center gap-1">
                      {[1, 2, 3, 4, 5].map((star) => (
                        <button
                          key={star}
                          type="button"
                          onClick={() => handleRateItem(item.id, star)}
                          aria-label={`Beri nilai ${star}`}
                          className="cursor-pointer transition-transform hover:scale-110"
                        >
                          <Star
                            className={`w-4 h-4 ${
                              star <= avgRating
                                ? 'fill-[#78446F] text-[#78446F]'
                                : 'text-neutral-300'
                            }`}
                          />
                        </button>
                      ))}
                    </div>
                  </div>
                </Card>
              )
            })}
          </div>
        )}
      </div>
    </AppShell>
  )
}