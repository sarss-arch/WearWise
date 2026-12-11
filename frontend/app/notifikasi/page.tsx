'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import {
  Bell,
  Sparkles,
  Shirt,
  Scan,
  CheckCheck,
  Trash2,
  X,
  ArrowRight,
  CheckCircle2,
} from 'lucide-react'
import { AppShell } from '@/components/AppShell'

type NotifCategory = 'Kecocokan' | 'Gaya AI' | 'Lemari' | 'Sistem'
type FilterTab = 'Semua' | 'Belum Dibaca' | NotifCategory

interface NotificationItem {
  id: number
  title: string
  message: string
  category: NotifCategory
  time: string
  group: 'Hari Ini' | 'Minggu Ini' | 'Sebelumnya'
  unread: boolean
  actionLabel?: string
  actionPath?: string
}

const INITIAL_NOTIFICATIONS: NotificationItem[] = [
  {
    id: 1,
    title: '92% Sangat Cocok — Kardigan Rajut Cream',
    message:
      'Produk yang kamu analisis sangat selaras dengan undertone Warm dan bentuk tubuh Pear.',
    category: 'Kecocokan',
    time: '10 menit lalu',
    group: 'Hari Ini',
    unread: true,
    actionLabel: 'Lihat Cek Produk',
    actionPath: '/rekomendasi/cek',
  },
  {
    id: 2,
    title: 'Rekomendasi Outfit AI Baru Siap Dilihat',
    message:
      'Kami menyiapkan 5 padu padan kasual & formal terbaru dari koleksi lemarimu.',
    category: 'Gaya AI',
    time: '2 jam lalu',
    group: 'Hari Ini',
    unread: true,
    actionLabel: 'Buka Rekomendasi',
    actionPath: '/rekomendasi',
  },
  {
    id: 3,
    title: 'Koleksi Lemari Digital Bertambah',
    message:
      'Pakaian terbarumu berhasil dipindai dan siap dicoba di ruang pas virtual.',
    category: 'Lemari',
    time: '5 jam lalu',
    group: 'Hari Ini',
    unread: true,
    actionLabel: 'Buka Lemari',
    actionPath: '/lemari',
  },
  {
    id: 4,
    title: 'Hasil Render HD Try-On Selesai',
    message:
      'Simulasi Blazer Linen Beige + Celana Krem sudah selesai diproses dan bisa diberi nilai.',
    category: 'Kecocokan',
    time: '2 hari lalu',
    group: 'Minggu Ini',
    unread: false,
    actionLabel: 'Lihat Riwayat',
    actionPath: '/riwayat',
  },
  {
    id: 5,
    title: 'Pengingat Pembaruan Profil Tubuh',
    message:
      'Kamu bisa memperbarui foto tubuh dan wajah kapan saja agar skor kecocokan tetap akurat.',
    category: 'Sistem',
    time: '5 hari lalu',
    group: 'Minggu Ini',
    unread: false,
    actionLabel: 'Buka Profil',
    actionPath: '/profil',
  },
  {
    id: 6,
    title: 'Ringkasan Palet Warna Mingguan',
    message:
      'Cream, hijau sage, dan plum lembut menjadi warna dengan skor kecocokan tertinggi minggu ini.',
    category: 'Gaya AI',
    time: '2 minggu lalu',
    group: 'Sebelumnya',
    unread: false,
  },
]

const FILTER_TABS: FilterTab[] = [
  'Semua',
  'Belum Dibaca',
  'Kecocokan',
  'Gaya AI',
  'Lemari',
]

function CategoryIcon({ category }: { category: NotifCategory }) {
  if (category === 'Kecocokan') return <CheckCircle2 className="w-4 h-4" />
  if (category === 'Gaya AI') return <Sparkles className="w-4 h-4" />
  if (category === 'Lemari') return <Shirt className="w-4 h-4" />
  return <Scan className="w-4 h-4" />
}

function ToggleSwitch({
  checked,
  onChange,
  label,
}: {
  checked: boolean
  onChange: () => void
  label: string
}) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      onClick={onChange}
      className={`relative w-11 h-6 rounded-full transition-colors shrink-0 cursor-pointer ${
        checked ? 'bg-[#78446F]' : 'bg-[#EAE0EA]'
      }`}
    >
      <span
        className={`absolute top-0.5 left-0.5 w-5 h-5 rounded-full bg-white shadow-xs transition-transform ${
          checked ? 'translate-x-5' : 'translate-x-0'
        }`}
      />
    </button>
  )
}

export default function NotifikasiPage() {
  const router = useRouter()
  const [notifications, setNotifications] =
    useState<NotificationItem[]>(INITIAL_NOTIFICATIONS)
  const [activeTab, setActiveTab] = useState<FilterTab>('Semua')

  const [matchAlertPref, setMatchAlertPref] = useState(true)
  const [aiStylingPref, setAiStylingPref] = useState(true)
  const [wardrobePref, setWardrobePref] = useState(true)
  const [emailDigestPref, setEmailDigestPref] = useState(false)

  const unreadCount = notifications.filter((n) => n.unread).length

  const filtered = notifications.filter((item) => {
    if (activeTab === 'Semua') return true
    if (activeTab === 'Belum Dibaca') return item.unread
    return item.category === activeTab
  })

  const groups: ('Hari Ini' | 'Minggu Ini' | 'Sebelumnya')[] = [
    'Hari Ini',
    'Minggu Ini',
    'Sebelumnya',
  ]

  const markAsRead = (id: number) => {
    setNotifications((prev) =>
      prev.map((item) => (item.id === id ? { ...item, unread: false } : item))
    )
  }

  const markAllAsRead = () => {
    setNotifications((prev) => prev.map((item) => ({ ...item, unread: false })))
  }

  const removeNotification = (id: number) => {
    setNotifications((prev) => prev.filter((item) => item.id !== id))
  }

  const clearRead = () => {
    setNotifications((prev) => prev.filter((item) => item.unread))
  }

  return (
    <AppShell>
      <div className="w-full">
        {/* Header Bar */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-6">
          <div className="flex items-center gap-3">
            <h1 className="text-3xl sm:text-4xl font-normal text-black">
              Notifikasi
            </h1>
            {unreadCount > 0 && (
              <span className="px-3 py-0.5 rounded-full bg-[#78446F] text-white text-xs font-sans">
                {unreadCount} belum dibaca
              </span>
            )}
          </div>

          <div className="flex items-center gap-2.5">
            <button
              type="button"
              onClick={markAllAsRead}
              disabled={unreadCount === 0}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-white border border-[#D8C6D6] hover:bg-[#F3EBF2] disabled:opacity-50 text-xs sm:text-sm text-[#5B2E53] transition-colors cursor-pointer"
            >
              <CheckCheck className="w-4 h-4" />
              <span>Tandai semua dibaca</span>
            </button>
            <button
              type="button"
              onClick={clearRead}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-white border border-[#E0D6E0] hover:bg-[#FDF2F4] hover:text-[#9E3E52] hover:border-[#D3A6AE] text-xs sm:text-sm text-neutral-700 transition-colors cursor-pointer"
            >
              <Trash2 className="w-4 h-4" />
              <span>Hapus yang dibaca</span>
            </button>
          </div>
        </div>

        {/* Filter Tabs */}
        <div className="flex items-center gap-2 flex-wrap mb-6">
          {FILTER_TABS.map((tab) => {
            const isActive = activeTab === tab
            return (
              <button
                key={tab}
                type="button"
                onClick={() => setActiveTab(tab)}
                className={`px-4 py-1.5 rounded-full text-xs sm:text-sm border transition-colors cursor-pointer ${
                  isActive
                    ? 'bg-[#78446F] border-[#78446F] text-white shadow-2xs'
                    : 'bg-white border-[#DDD3DE] text-neutral-700 hover:bg-[#F3EBF2]'
                }`}
              >
                {tab}
              </button>
            )
          })}
        </div>

        {/* Konten 2 Kolom */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* KOLOM KIRI: Daftar Notifikasi */}
          <section className="lg:col-span-8 space-y-6">
            {filtered.length === 0 ? (
              <div className="bg-white rounded-2xl border border-[#EAE4EB] shadow-xs p-12 text-center">
                <div className="w-14 h-14 mx-auto rounded-full bg-[#EFE4EE] text-[#78446F] flex items-center justify-center mb-3">
                  <Bell className="w-6 h-6 stroke-[1.5]" />
                </div>
                <p className="text-lg text-black">Semua sudah terbaca</p>
                <p className="text-xs sm:text-sm text-neutral-500 font-sans mt-1">
                  Belum ada notifikasi baru di kategori ini.
                </p>
              </div>
            ) : (
              groups.map((group) => {
                const groupItems = filtered.filter((item) => item.group === group)
                if (groupItems.length === 0) return null

                return (
                  <div key={group}>
                    <h2 className="text-sm font-medium text-[#78446F] font-sans mb-3 px-1">
                      {group}
                    </h2>

                    <div className="space-y-3">
                      {groupItems.map((item) => (
                        <div
                          key={item.id}
                          onClick={() => markAsRead(item.id)}
                          className={`group relative rounded-2xl border p-4 sm:p-5 transition-all cursor-pointer ${
                            item.unread
                              ? 'bg-[#FAF5FA] border-[#D8C1D5] shadow-xs'
                              : 'bg-white border-[#EAE4EB] hover:border-[#D8C6D6]'
                          }`}
                        >
                          <div className="flex items-start gap-3.5">
                            <div
                              className={`w-10 h-10 rounded-full flex items-center justify-center shrink-0 ${
                                item.unread
                                  ? 'bg-[#78446F] text-white'
                                  : 'bg-[#EFE4EE] text-[#78446F]'
                              }`}
                            >
                              <CategoryIcon category={item.category} />
                            </div>

                            <div className="flex-1 min-w-0 pr-6">
                              <div className="flex flex-wrap items-center gap-2">
                                {item.unread && (
                                  <span className="w-2 h-2 rounded-full bg-[#78446F] shrink-0" />
                                )}
                                <h3 className="text-base sm:text-lg font-normal text-black leading-snug">
                                  {item.title}
                                </h3>
                              </div>

                              <p className="mt-1 text-xs sm:text-sm text-neutral-600 font-sans leading-relaxed">
                                {item.message}
                              </p>

                              <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
                                <div className="flex items-center gap-2 text-[11px] font-sans text-neutral-500">
                                  <span className="px-2.5 py-0.5 rounded-full bg-[#EFE6EE] text-[#6D3B65]">
                                    {item.category}
                                  </span>
                                  <span>{item.time}</span>
                                </div>

                                {item.actionLabel && item.actionPath && (
                                  <button
                                    type="button"
                                    onClick={(e) => {
                                      e.stopPropagation()
                                      markAsRead(item.id)
                                      router.push(item.actionPath!)
                                    }}
                                    className="inline-flex items-center gap-1 text-xs font-sans text-[#78446F] hover:underline font-medium cursor-pointer"
                                  >
                                    <span>{item.actionLabel}</span>
                                    <ArrowRight className="w-3.5 h-3.5" />
                                  </button>
                                )}
                              </div>
                            </div>

                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation()
                                removeNotification(item.id)
                              }}
                              aria-label="Hapus notifikasi"
                              className="absolute top-4 right-4 p-1 rounded-full text-neutral-400 hover:text-neutral-700 hover:bg-[#EFE6EE] transition-colors cursor-pointer"
                            >
                              <X className="w-4 h-4" />
                            </button>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                )
              })
            )}
          </section>

          {/* KOLOM KANAN: Pengaturan Notifikasi */}
          <aside className="lg:col-span-4 bg-white rounded-2xl border border-[#EAE4EB] shadow-xs p-5 space-y-5">
            <div>
              <h2 className="text-xl font-normal text-black">
                Pengaturan Notifikasi
              </h2>
              <p className="text-xs font-sans text-neutral-500 mt-1">
                Pilih jenis pemberitahuan yang ingin kamu terima dari WearWise.
              </p>
            </div>

            <div className="space-y-4">
              <div className="flex items-center justify-between gap-3">
                <div>
                  <p className="text-sm text-black">Peringatan Kecocokan</p>
                  <p className="text-xs font-sans text-neutral-500">
                    Hasil cek produk dan selesai Render HD
                  </p>
                </div>
                <ToggleSwitch
                  checked={matchAlertPref}
                  onChange={() => setMatchAlertPref((v) => !v)}
                  label="Peringatan Kecocokan"
                />
              </div>

              <div className="flex items-center justify-between gap-3">
                <div>
                  <p className="text-sm text-black">Rekomendasi Gaya AI</p>
                  <p className="text-xs font-sans text-neutral-500">
                    Ide padu padan baru &amp; ringkasan warna
                  </p>
                </div>
                <ToggleSwitch
                  checked={aiStylingPref}
                  onChange={() => setAiStylingPref((v) => !v)}
                  label="Rekomendasi Gaya AI"
                />
              </div>

              <div className="flex items-center justify-between gap-3">
                <div>
                  <p className="text-sm text-black">Aktivitas Lemari</p>
                  <p className="text-xs font-sans text-neutral-500">
                    Status pemindaian pakaian &amp; koleksi
                  </p>
                </div>
                <ToggleSwitch
                  checked={wardrobePref}
                  onChange={() => setWardrobePref((v) => !v)}
                  label="Aktivitas Lemari"
                />
              </div>

              <div className="pt-3 border-t border-[#EFEAEF] flex items-center justify-between gap-3">
                <div>
                  <p className="text-sm text-black">Ringkasan Email Mingguan</p>
                  <p className="text-xs font-sans text-neutral-500">
                    Tips gaya berkelanjutan tiap pekan
                  </p>
                </div>
                <ToggleSwitch
                  checked={emailDigestPref}
                  onChange={() => setEmailDigestPref((v) => !v)}
                  label="Ringkasan Email Mingguan"
                />
              </div>
            </div>
          </aside>
        </div>
      </div>
    </AppShell>
  )
}