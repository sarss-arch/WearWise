'use client'

import { useState, useEffect } from 'react'
import { useRouter } from 'next/navigation'
import {
  History,
  Bell,
  Trash2,
  Star,
  Clock,
  CheckCircle2,
  AlertCircle,
  Loader2,
  Sparkles,
  Shirt,
  ArrowRight,
  X,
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

type MainTab = 'history' | 'notifications'

interface NotificationItem {
  id: number
  title: string
  message: string
  category: 'Match Alerts' | 'AI Styling' | 'Wardrobe'
  time: string
  unread: boolean
  actionLabel?: string
  actionPath?: string
}

const INITIAL_NOTIFS: NotificationItem[] = [
  {
    id: 1,
    title: '92% Great Match — Cream Knit Cardigan',
    message:
      'Your analyzed product complements your Warm undertone and Pear silhouette.',
    category: 'Match Alerts',
    time: '10 mins ago',
    unread: true,
    actionLabel: 'View Product Check',
    actionPath: '/rekomendasi/cek',
  },
  {
    id: 2,
    title: 'New AI Outfit Recommendations Ready',
    message:
      'We prepared 5 top outfits tailored to your profile in the fitting room.',
    category: 'AI Styling',
    time: '2 hours ago',
    unread: true,
    actionLabel: 'Open Home',
    actionPath: '/rekomendasi',
  },
  {
    id: 3,
    title: 'Wardrobe Updated',
    message:
      'Your clothing attributes are synced and ready for virtual try-on.',
    category: 'Wardrobe',
    time: 'Yesterday',
    unread: false,
    actionLabel: 'Open Wardrobe',
    actionPath: '/lemari',
  },
]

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

  const [tab, setTab] = useState<MainTab>('history')
  const [loading, setLoading] = useState(true)
  const [history, setHistory] = useState<TryonHistoryItem[]>([])
  const [notifications, setNotifications] =
    useState<NotificationItem[]>(INITIAL_NOTIFS)

  useEffect(() => {
    setHistory(loadTryonHistory())
    setLoading(false)
  }, [])

  const handleDeleteHistory = (id: string) => {
    const updated = history.filter((item) => item.id !== id)
    setHistory(updated)
    saveTryonHistory(updated)
    showToast('Riwayat try-on dihapus.', 'info')
  }

  const handleRateItem = (id: string, stars: number) => {
    const updated = history.map((item) =>
      item.id === id
        ? { ...item, rating: { detail: stars, color: stars, natural: stars } }
        : item
    )
    setHistory(updated)
    saveTryonHistory(updated)
    showToast(`Penilaian ${stars}/5 tersimpan. Terima kasih!`, 'success')
  }

  const unreadCount = notifications.filter((n) => n.unread).length

  return (
    <AppShell>
      <div className="space-y-6">
        {/* Header + Tab Switcher */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h1 className="text-3xl sm:text-4xl font-normal text-black">
              {tab === 'history' ? 'Try-On History' : 'Notifications'}
            </h1>
            <p className="text-sm text-neutral-600 font-sans mt-0.5">
              {tab === 'history'
                ? 'Daftar hasil virtual try-on beserta status, durasi render, dan penilaianmu.'
                : 'Pembaruan kecocokan produk dan rekomendasi gaya dari WearWise.'}
            </p>
          </div>

          <div className="inline-flex items-center rounded-full bg-[#EFE4EE] p-1 self-start sm:self-auto">
            <button
              type="button"
              onClick={() => setTab('history')}
              className={`inline-flex items-center gap-1.5 px-4 py-1.5 rounded-full text-xs sm:text-sm font-sans transition-colors cursor-pointer ${
                tab === 'history'
                  ? 'bg-[#78446F] text-white shadow-2xs'
                  : 'text-[#6A4564] hover:text-[#4A2545]'
              }`}
            >
              <History className="w-4 h-4" />
              <span>Try-On History ({history.length})</span>
            </button>

            <button
              type="button"
              onClick={() => setTab('notifications')}
              className={`inline-flex items-center gap-1.5 px-4 py-1.5 rounded-full text-xs sm:text-sm font-sans transition-colors cursor-pointer ${
                tab === 'notifications'
                  ? 'bg-[#78446F] text-white shadow-2xs'
                  : 'text-[#6A4564] hover:text-[#4A2545]'
              }`}
            >
              <Bell className="w-4 h-4" />
              <span>Notifications</span>
              {unreadCount > 0 && (
                <span className="px-1.5 py-0.2 rounded-full bg-white text-[#78446F] text-[10px] font-semibold">
                  {unreadCount}
                </span>
              )}
            </button>
          </div>
        </div>

        {/* TAB 1: TRY-ON HISTORY (PRD HAL. 16) */}
        {tab === 'history' && (
          <>
            {loading ? (
              <LoadingState title="Memuat riwayat try-on..." />
            ) : history.length === 0 ? (
              <EmptyState
                title="Belum Ada Riwayat Try-On"
                description="Coba Render HD di halaman Try On untuk melihat dan menilai hasil simulasi pakaianmu di sini."
                actionLabel="Buka Halaman Try On"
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
          </>
        )}

        {/* TAB 2: NOTIFICATIONS */}
        {tab === 'notifications' && (
          <div className="max-w-3xl space-y-3">
            {notifications.length === 0 ? (
              <EmptyState
                title="Semua notifikasi sudah dibaca"
                description="Tidak ada pemberitahuan baru saat ini."
              />
            ) : (
              notifications.map((n) => (
                <div
                  key={n.id}
                  onClick={() =>
                    setNotifications((prev) =>
                      prev.map((x) =>
                        x.id === n.id ? { ...x, unread: false } : x
                      )
                    )
                  }
                  className={`relative rounded-2xl border p-4 sm:p-5 transition-all cursor-pointer ${
                    n.unread
                      ? 'bg-[#FAF5FA] border-[#D8C1D5]'
                      : 'bg-white border-[#EAE4EB]'
                  }`}
                >
                  <div className="flex items-start gap-3.5 pr-6">
                    <div
                      className={`w-10 h-10 rounded-full flex items-center justify-center shrink-0 ${
                        n.unread
                          ? 'bg-[#78446F] text-white'
                          : 'bg-[#EFE4EE] text-[#78446F]'
                      }`}
                    >
                      {n.category === 'Wardrobe' ? (
                        <Shirt className="w-4 h-4" />
                      ) : (
                        <Sparkles className="w-4 h-4" />
                      )}
                    </div>

                    <div className="flex-1">
                      <h3 className="text-base font-normal text-black">
                        {n.title}
                      </h3>
                      <p className="mt-1 text-xs sm:text-sm text-neutral-600">
                        {n.message}
                      </p>
                      <div className="mt-2.5 flex items-center justify-between gap-2">
                        <span className="text-[11px] font-sans text-neutral-500">
                          {n.category} · {n.time}
                        </span>
                        {n.actionLabel && n.actionPath && (
                          <Button
                            variant="ghost"
                            size="sm"
                            onClick={(e) => {
                              e.stopPropagation()
                              router.push(n.actionPath!)
                            }}
                          >
                            <span>{n.actionLabel}</span>
                            <ArrowRight className="w-3.5 h-3.5" />
                          </Button>
                        )}
                      </div>
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation()
                      setNotifications((prev) =>
                        prev.filter((x) => x.id !== n.id)
                      )
                    }}
                    className="absolute top-4 right-4 p-1 rounded-full text-neutral-400 hover:text-neutral-700 hover:bg-[#EFE6EE] cursor-pointer"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>
              ))
            )}
          </div>
        )}
      </div>
    </AppShell>
  )
}