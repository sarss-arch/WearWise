'use client'

import { useState, useRef, useEffect } from 'react'
import { useRouter } from 'next/navigation'
import {
  Plus,
  Search,
  ChevronUp,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  RotateCw,
  ZoomIn,
  ZoomOut,
  Bookmark,
  CheckCircle2,
  Palette,
  User,
  Lightbulb,
  X,
  Camera,
  Image as ImageIcon,
  Sparkles,
  Download,
  Star,
} from 'lucide-react'
import { AppShell } from '@/components/AppShell'
import { LiveTryOn } from '@/components/LiveTryOn'
import { LoadingState } from '@/components/ui/states'
import { useToast } from '@/components/ui/Toast'
import { loadTryonHistory, saveTryonHistory } from '@/lib/mockWardrobe'

type StyleFilter = 'All' | 'Kasual' | 'Formal'
type WardrobeTab = 'Atasan' | 'Bawahan'
type StageMode = 'photo' | 'live' | 'rendering' | 'hd-result'

interface WardrobeItem {
  id: number | string
  name: string
  category: WardrobeTab
  style: Exclude<StyleFilter, 'All'>
  color: string
  image?: string
}

interface MatchLook {
  score: number
  label: string
  colorHarmony: number
  bodyShape: number
  styleCompatibility: number
  reason: string
}

const COLOR_SWATCHES = [
  '#111111',
  '#8A8A8A',
  '#F5F5F5',
  '#E5D4C3',
  '#EDE0D2',
  '#DFC3AA',
  '#F2D6BD',
  '#EE9B9E',
  '#B692D6',
  '#8EB1E0',
  '#3D5A80',
  '#6B8E6E',
]

const WARDROBE_ITEMS: WardrobeItem[] = [
  { id: 1, name: 'Cream Cardigan', category: 'Atasan', style: 'Kasual', color: '#EDE0D2' },
  { id: 2, name: 'Black Fitted Tee', category: 'Atasan', style: 'Kasual', color: '#111111' },
  { id: 3, name: 'Ivory Blouse', category: 'Atasan', style: 'Formal', color: '#F5F5F5' },
  { id: 4, name: 'Sage Knit Top', category: 'Atasan', style: 'Kasual', color: '#6B8E6E' },
  { id: 5, name: 'Soft Pink Shirt', category: 'Atasan', style: 'Formal', color: '#EE9B9E' },
  { id: 6, name: 'Lavender Sweater', category: 'Atasan', style: 'Kasual', color: '#B692D6' },
  { id: 7, name: 'Denim Blazer', category: 'Atasan', style: 'Formal', color: '#3D5A80' },
  { id: 8, name: 'Oatmeal Trench', category: 'Atasan', style: 'Formal', color: '#E5D4C3' },
  { id: 9, name: 'Black Leggings', category: 'Bawahan', style: 'Kasual', color: '#111111' },
  { id: 10, name: 'Beige Trousers', category: 'Bawahan', style: 'Formal', color: '#DFC3AA' },
  { id: 11, name: 'Sky Wide Jeans', category: 'Bawahan', style: 'Kasual', color: '#8EB1E0' },
  { id: 12, name: 'Charcoal Skirt', category: 'Bawahan', style: 'Formal', color: '#8A8A8A' },
]

const LOOK_RESULTS: MatchLook[] = [
  {
    score: 92,
    label: 'Excellent Match',
    colorHarmony: 95,
    bodyShape: 90,
    styleCompatibility: 92,
    reason:
      "The cream color complements your warm undertone, and the cardigan's silhouette matches your body shape.",
  },
  {
    score: 88,
    label: 'Great Match',
    colorHarmony: 89,
    bodyShape: 86,
    styleCompatibility: 90,
    reason:
      'Soft neutral tones create an effortless proportion and balance your shoulder-to-waist ratio.',
  },
  {
    score: 95,
    label: 'Excellent Match',
    colorHarmony: 96,
    bodyShape: 94,
    styleCompatibility: 95,
    reason:
      'High-contrast layering highlights your silhouette cleanly while keeping a refined minimalist vibe.',
  },
]

const AI_RECOMMENDATIONS = [
  { id: 1, title: 'Soft Neutral Look', accent: '#E5D4C3', lookIndex: 0 },
  { id: 2, title: 'Minimal Chic', accent: '#D8C7D6', lookIndex: 1 },
  { id: 3, title: 'Smart Casual', accent: '#C6D4E3', lookIndex: 2 },
  { id: 4, title: 'Earth Tone', accent: '#D3D9CE', lookIndex: 0 },
]

function SparkleIcon({ className = 'w-5 h-5' }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="currentColor" className={className}>
      <path d="M12 2L14.4 9.6L22 12L14.4 14.4L12 22L9.6 14.4L2 12L9.6 9.6L12 2Z" />
    </svg>
  )
}

function HangerIcon({ className = 'w-4 h-4' }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
    >
      <path d="M12 6a2 2 0 1 0-2-2" />
      <path d="M12 6v2l8.2 6.2A1.5 1.5 0 0 1 19.3 17H4.7a1.5 1.5 0 0 1-.9-2.8L12 8" />
    </svg>
  )
}

export default function TryOnPage() {
  const router = useRouter()
  const { showToast } = useToast()
  const recScrollRef = useRef<HTMLDivElement>(null)

  const [stageMode, setStageMode] = useState<StageMode>('photo')
  const [styleFilter, setStyleFilter] = useState<StyleFilter>('All')
  const [search, setSearch] = useState('')
  const [showColors, setShowColors] = useState(true)
  const [selectedColor, setSelectedColor] = useState<string | null>(null)
  const [activeTab, setActiveTab] = useState<WardrobeTab>('Atasan')
  const [slots, setSlots] = useState<(WardrobeItem | null)[]>([
    WARDROBE_ITEMS[0],
    null,
    null,
    null,
  ])
  const [zoomed, setZoomed] = useState(false)
  const [saved, setSaved] = useState(false)
  const [lookIndex, setLookIndex] = useState(0)
  const [imgError, setImgError] = useState(false)

  // State Render HD (PRD Hal. 15)
  const [renderSeconds, setRenderSeconds] = useState(0)
  const [renderStatusText, setRenderStatusText] = useState('Dalam antrean...')
  const [hdResultImage, setHdResultImage] = useState<string | null>(null)
  const [comparePos, setComparePos] = useState(50)
  const [ratingDetail, setRatingDetail] = useState(5)
  const [ratingColor, setRatingColor] = useState(5)
  const [ratingNatural, setRatingNatural] = useState(4)
  const [feedbackSent, setFeedbackSent] = useState(false)

  useEffect(() => {
    try {
      const raw = sessionStorage.getItem('wearwise_tryon_item')
      if (!raw) return
      const incoming = JSON.parse(raw) as {
        id: number | string
        name: string
        color: string
        image?: string
      }
      setSlots([
        {
          id: incoming.id,
          name: incoming.name,
          category: 'Atasan',
          style: 'Kasual',
          color: incoming.color,
          image: incoming.image,
        },
        null,
        null,
        null,
      ])
      sessionStorage.removeItem('wearwise_tryon_item')
    } catch {
      // abaikan
    }
  }, [])

  // Penghitung detik selama Render HD
  useEffect(() => {
    if (stageMode !== 'rendering') return
    const interval = setInterval(() => {
      setRenderSeconds((s) => s + 1)
    }, 1000)
    return () => clearInterval(interval)
  }, [stageMode])

  const currentLook = LOOK_RESULTS[lookIndex]
  const activeTop = slots[0] ?? WARDROBE_ITEMS[0]
  const activeBottom = slots[1]

  const filteredItems = WARDROBE_ITEMS.filter((item) => {
    if (item.category !== activeTab) return false
    if (styleFilter !== 'All' && item.style !== styleFilter) return false
    if (selectedColor && item.color !== selectedColor) return false
    if (
      search.trim() &&
      !item.name.toLowerCase().includes(search.toLowerCase())
    ) {
      return false
    }
    return true
  })

  const handleEquipItem = (item: WardrobeItem) => {
    setSlots((prev) => {
      const next = [...prev]
      const targetIndex = item.category === 'Atasan' ? 0 : 1
      next[targetIndex] = item
      return next
    })
    setSaved(false)
  }

  const handleRemoveSlot = (index: number) => {
    setSlots((prev) => {
      const next = [...prev]
      next[index] = null
      return next
    })
  }

  const handleStartRenderHD = (capturedFrame?: string) => {
    setRenderSeconds(0)
    setRenderStatusText('Dalam antrean...')
    setFeedbackSent(false)
    setStageMode('rendering')

    // Simulasi antrean GPU (POST /tryon -> GET /tryon/{job_id} tiap 3 detik)
    setTimeout(() => setRenderStatusText('Diproses oleh worker GPU...'), 1100)
    setTimeout(() => {
      const resultUrl = capturedFrame ?? '/images/tryon-model.jpg'
      setHdResultImage(resultUrl)
      setStageMode('hd-result')

      const outfitName = activeBottom
        ? `${activeTop.name} + ${activeBottom.name}`
        : activeTop.name

      const newHistory = {
        id: `job-${Date.now()}`,
        outfit_name: outfitName,
        top_name: activeTop.name,
        bottom_name: activeBottom?.name,
        top_color: activeTop.color,
        bottom_color: activeBottom?.color,
        status: 'done' as const,
        trigger: 'user' as const,
        created_at: new Date().toLocaleString('id-ID', {
          day: '2-digit',
          month: 'short',
          year: 'numeric',
          hour: '2-digit',
          minute: '2-digit',
        }),
        duration_s: 3,
        result_url: capturedFrame,
      }
      saveTryonHistory([newHistory, ...loadTryonHistory()])
      showToast('Render HD selesai & tersimpan ke Riwayat!', 'success')
    }, 2800)
  }

  const handleSendFeedback = () => {
    setFeedbackSent(true)
    showToast('Penilaian try-on berhasil dikirim. Terima kasih!', 'success')
  }

  const handleReset = () => {
    setSlots([null, null, null, null])
    setZoomed(false)
    setLookIndex(0)
    setSaved(false)
    setStageMode('photo')
  }

  const scrollRecommendations = (dir: 'left' | 'right') => {
    recScrollRef.current?.scrollBy({
      left: dir === 'left' ? -140 : 140,
      behavior: 'smooth',
    })
  }

  const radius = 38
  const circumference = 2 * Math.PI * radius
  const strokeDashoffset =
    circumference - (currentLook.score / 100) * circumference

  return (
    <AppShell>
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-stretch">
        {/* KOLOM KIRI: My Wardrobe (Persis Desain Kamu) */}
        <section className="lg:col-span-3 bg-white rounded-2xl border border-[#EAE4EB] shadow-xs p-4 flex flex-col max-h-[700px]">
          <div className="flex items-center justify-between mb-3">
            <h2 className="text-xl font-normal text-black">My Wardrobe</h2>
            <button
              type="button"
              onClick={() => router.push('/lemari/tambah')}
              title="Add new clothes"
              className="w-7 h-7 rounded-full bg-[#78446F] hover:bg-[#65375D] text-white flex items-center justify-center transition-colors cursor-pointer"
            >
              <Plus className="w-4 h-4" />
            </button>
          </div>

          <div className="flex items-center gap-2 mb-3">
            {(['All', 'Kasual', 'Formal'] as StyleFilter[]).map((filter) => (
              <button
                key={filter}
                type="button"
                onClick={() => setStyleFilter(filter)}
                className={`px-3.5 py-1 rounded-full text-xs border transition-colors cursor-pointer ${
                  styleFilter === filter
                    ? 'bg-[#EADCE8] border-[#C8AEC4] text-[#4A2545] font-medium'
                    : 'bg-white border-[#DFD7E0] text-neutral-700 hover:bg-[#F7F3F7]'
                }`}
              >
                {filter}
              </button>
            ))}
          </div>

          <div className="flex items-center gap-2 bg-[#F1EEF1] rounded-full px-3 py-1.5 mb-3">
            <Search className="w-3.5 h-3.5 text-neutral-500 shrink-0" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search your clothes..."
              className="w-full bg-transparent text-xs text-neutral-800 placeholder:text-neutral-500 focus:outline-none"
            />
          </div>

          <div className="pb-3 mb-3 border-b border-[#EFEAEF]">
            <button
              type="button"
              onClick={() => setShowColors(!showColors)}
              className="w-full flex items-center justify-between text-sm text-black mb-2 cursor-pointer"
            >
              <span>Color</span>
              {showColors ? (
                <ChevronUp className="w-4 h-4 text-[#78446F]" />
              ) : (
                <ChevronDown className="w-4 h-4 text-[#78446F]" />
              )}
            </button>

            {showColors && (
              <div className="grid grid-cols-7 gap-2">
                {COLOR_SWATCHES.map((hex) => {
                  const isSelected = selectedColor === hex
                  return (
                    <button
                      key={hex}
                      type="button"
                      onClick={() => setSelectedColor(isSelected ? null : hex)}
                      style={{ backgroundColor: hex }}
                      title={hex}
                      className={`w-5 h-5 rounded-full border transition-transform cursor-pointer ${
                        isSelected
                          ? 'ring-2 ring-[#78446F] ring-offset-1 scale-110 border-white'
                          : 'border-black/10 hover:scale-110'
                      }`}
                    />
                  )
                })}
              </div>
            )}
          </div>

          <div className="flex items-center gap-2 mb-3">
            {(['Atasan', 'Bawahan'] as WardrobeTab[]).map((tab) => (
              <button
                key={tab}
                type="button"
                onClick={() => setActiveTab(tab)}
                className={`px-3.5 py-1 rounded-lg text-xs transition-colors cursor-pointer ${
                  activeTab === tab
                    ? 'bg-[#94648D] text-white shadow-xs'
                    : 'bg-white border border-[#E5DDE6] text-neutral-700 hover:bg-[#F7F3F7]'
                }`}
              >
                {tab}
              </button>
            ))}
          </div>

          <div className="flex-1 overflow-y-auto pr-1 grid grid-cols-2 gap-3 content-start">
            {filteredItems.length === 0 ? (
              <p className="col-span-2 text-center text-xs text-neutral-400 py-8">
                No clothes found.
              </p>
            ) : (
              filteredItems.map((item) => {
                const isEquipped = slots.some((s) => s?.id === item.id)
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => handleEquipItem(item)}
                    className={`aspect-[4/5] rounded-xl bg-[#DCDADC] hover:bg-[#D2CFD3] p-2.5 flex flex-col items-center justify-between transition-all cursor-pointer border-2 ${
                      isEquipped ? 'border-[#78446F]' : 'border-transparent'
                    }`}
                  >
                    <div
                      className="w-10 h-10 rounded-full mt-3 border border-black/10 shadow-xs"
                      style={{ backgroundColor: item.color }}
                    />
                    <span className="text-[11px] text-neutral-700 text-center leading-tight line-clamp-2">
                      {item.name}
                    </span>
                  </button>
                )
              })
            )}
          </div>
        </section>

        {/* KOLOM TENGAH: Stage Virtual Try-On + Mode Live Camera & Render HD */}
        <section className="lg:col-span-6 flex flex-col">
          {/* Toggle Mode Photo vs Live Camera (PRD Hal. 15) */}
          <div className="mb-3 flex items-center justify-between gap-2">
            <div className="inline-flex items-center rounded-full bg-[#EFE4EE] p-1">
              <button
                type="button"
                onClick={() => setStageMode('photo')}
                className={`inline-flex items-center gap-1.5 px-4 py-1.5 rounded-full text-xs font-sans transition-colors cursor-pointer ${
                  stageMode === 'photo' || stageMode === 'hd-result'
                    ? 'bg-[#78446F] text-white shadow-2xs'
                    : 'text-[#6A4564]'
                }`}
              >
                <ImageIcon className="w-3.5 h-3.5" />
                <span>Photo Try-On</span>
              </button>
              <button
                type="button"
                onClick={() => setStageMode('live')}
                className={`inline-flex items-center gap-1.5 px-4 py-1.5 rounded-full text-xs font-sans transition-colors cursor-pointer ${
                  stageMode === 'live'
                    ? 'bg-[#78446F] text-white shadow-2xs'
                    : 'text-[#6A4564]'
                }`}
              >
                <Camera className="w-3.5 h-3.5" />
                <span>Live Preview (FPS)</span>
              </button>
            </div>

            <button
              type="button"
              onClick={() => handleStartRenderHD()}
              className="inline-flex items-center gap-1.5 px-4 py-1.5 rounded-full bg-black hover:bg-neutral-800 text-white text-xs font-sans shadow-xs transition-colors cursor-pointer"
            >
              <Sparkles className="w-3.5 h-3.5" />
              <span>Render HD</span>
            </button>
          </div>

          <div className="relative flex-1 min-h-[520px] lg:min-h-[560px] rounded-2xl overflow-hidden bg-[#E7E2DF] border border-[#E5DDE6] shadow-xs flex items-center justify-center">
            {stageMode === 'live' ? (
              <LiveTryOn
                activeGarmentName={activeTop.name}
                activeGarmentColor={activeTop.color}
                activeGarmentImage={activeTop.image}
                onRenderHD={(frame) => handleStartRenderHD(frame)}
                onFallbackToPhoto={() => setStageMode('photo')}
              />
            ) : stageMode === 'rendering' ? (
              <div className="w-full h-full flex items-center justify-center bg-[#FAF7FA] p-6">
                <LoadingState
                  variant="generating"
                  title={renderStatusText}
                  subtitle={`Sedang membuat hasil Render HD (${renderSeconds} detik). Mohon tunggu sebentar...`}
                />
              </div>
            ) : stageMode === 'hd-result' ? (
              /* Hasil Render HD: Slider Sebelum/Sesudah + Unduh + Rating 1–5 (PRD Hal. 15) */
              <div className="w-full h-full bg-white p-5 flex flex-col justify-between">
                <div className="flex items-center justify-between mb-3">
                  <span className="px-3 py-1 rounded-full bg-[#E8F5EC] text-[#2F855A] text-xs font-sans font-medium">
                    Render HD Selesai · Geser untuk bandingkan
                  </span>
                  <div className="flex items-center gap-2">
                    {hdResultImage && (
                      <a
                        href={hdResultImage}
                        download="wearwise-tryon-hd.jpg"
                        className="inline-flex items-center gap-1 px-3 py-1 rounded-full bg-[#EFE4EE] text-[#5B2E53] text-xs font-sans"
                      >
                        <Download className="w-3.5 h-3.5" />
                        Unduh
                      </a>
                    )}
                    <button
                      type="button"
                      onClick={() => setStageMode('photo')}
                      className="text-xs font-sans text-[#78446F] hover:underline cursor-pointer"
                    >
                      Tutup
                    </button>
                  </div>
                </div>

                {/* Slider Sebelum / Sesudah */}
                <div className="relative flex-1 min-h-[300px] rounded-xl overflow-hidden bg-[#ECE6EC] border border-[#E5DBE6]">
                  <div className="absolute inset-0 flex items-center justify-center bg-gradient-to-b from-[#EDE8E4] to-[#D4CBC5]">
                    <span className="text-xs font-sans text-neutral-600">
                      Foto Sebelum
                    </span>
                  </div>
                  <div
                    className="absolute inset-y-0 left-0 overflow-hidden bg-gradient-to-b from-[#EFE4EE] to-[#D6BBD3] border-r-2 border-white flex items-center justify-center"
                    style={{ width: `${comparePos}%` }}
                  >
                    {hdResultImage && !imgError ? (
                      <img
                        src={hdResultImage}
                        alt="Hasil HD"
                        onError={() => setImgError(true)}
                        className="w-full h-full object-cover"
                      />
                    ) : (
                      <span className="text-xs font-sans text-[#5B2E53] font-medium px-3">
                        Hasil Render HD ({activeTop.name})
                      </span>
                    )}
                  </div>

                  <input
                    type="range"
                    min={5}
                    max={95}
                    value={comparePos}
                    onChange={(e) => setComparePos(Number(e.target.value))}
                    aria-label="Slider perbandingan sebelum dan sesudah"
                    className="absolute bottom-3 left-1/2 -translate-x-1/2 w-2/3 accent-[#78446F] cursor-pointer"
                  />
                </div>

                {/* Penilaian 1-5 (Detail, Warna, Kealamian - PRD Hal. 15) */}
                <div className="mt-4 rounded-xl bg-[#F6EFF6] border border-[#E5D6E4] p-3.5">
                  <div className="flex items-center justify-between mb-2">
                    <p className="text-xs font-semibold text-[#5B2E53] font-sans">
                      Beri Penilaian Hasil Try-On (1–5)
                    </p>
                    {feedbackSent ? (
                      <span className="text-xs font-sans text-[#2F855A]">
                        Tersimpan ✓
                      </span>
                    ) : (
                      <button
                        type="button"
                        onClick={handleSendFeedback}
                        className="px-3 py-1 rounded-full bg-[#78446F] text-white text-[11px] font-sans cursor-pointer"
                      >
                        Kirim Nilai
                      </button>
                    )}
                  </div>

                  <div className="grid grid-cols-3 gap-2 text-xs font-sans">
                    {[
                      { label: 'Detail', val: ratingDetail, set: setRatingDetail },
                      { label: 'Warna', val: ratingColor, set: setRatingColor },
                      { label: 'Kealamian', val: ratingNatural, set: setRatingNatural },
                    ].map((r) => (
                      <div key={r.label} className="text-center">
                        <p className="text-[11px] text-neutral-600 mb-1">
                          {r.label}
                        </p>
                        <div className="flex justify-center gap-0.5">
                          {[1, 2, 3, 4, 5].map((s) => (
                            <button
                              key={s}
                              type="button"
                              onClick={() => r.set(s)}
                              className="cursor-pointer"
                            >
                              <Star
                                className={`w-3.5 h-3.5 ${
                                  s <= r.val
                                    ? 'fill-[#78446F] text-[#78446F]'
                                    : 'text-neutral-300'
                                }`}
                              />
                            </button>
                          ))}
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            ) : (
              /* MODE PHOTO TRY-ON (PERSIS DESAIN KAMU) */
              <>
                {!imgError ? (
                  <img
                    src="/images/tryon-model.jpg"
                    alt="Try On Model"
                    onError={() => setImgError(true)}
                    className={`w-full h-full object-cover transition-transform duration-300 ${
                      zoomed ? 'scale-115' : 'scale-100'
                    }`}
                  />
                ) : (
                  <div
                    className={`w-full h-full flex flex-col items-center justify-center bg-gradient-to-b from-[#EDE8E4] via-[#DFD8D3] to-[#C8BFB8] text-neutral-600 transition-transform duration-300 ${
                      zoomed ? 'scale-110' : 'scale-100'
                    }`}
                  >
                    <div className="w-28 h-28 rounded-full bg-white/60 flex items-center justify-center mb-3 shadow-xs">
                      <User className="w-12 h-12 text-[#78446F]/60 stroke-[1.5]" />
                    </div>
                    <p className="text-base text-neutral-700">
                      Model Preview Area
                    </p>
                    <p className="text-xs text-neutral-500 mt-1">
                      Add photo at <code>public/images/tryon-model.jpg</code>
                    </p>
                  </div>
                )}

                {/* 4 Slot Outfit Melayang di Kiri */}
                <div className="absolute left-3.5 top-4 bottom-16 w-[84px] sm:w-[96px] rounded-2xl bg-white/95 backdrop-blur-sm shadow-md border border-white/70 flex flex-col divide-y divide-[#EAE4EB] overflow-hidden z-10">
                  {slots.map((slotItem, idx) => (
                    <div
                      key={idx}
                      className="relative flex-1 flex flex-col items-center justify-center p-2 text-center"
                    >
                      {slotItem ? (
                        <>
                          <button
                            type="button"
                            onClick={() => handleRemoveSlot(idx)}
                            title="Remove item"
                            className="absolute top-1.5 right-1.5 w-4 h-4 rounded-full bg-neutral-200 hover:bg-neutral-300 text-neutral-700 flex items-center justify-center cursor-pointer"
                          >
                            <X className="w-2.5 h-2.5" />
                          </button>
                          {slotItem.image ? (
                            <img
                              src={slotItem.image}
                              alt={slotItem.name}
                              className="w-10 h-10 rounded-lg object-cover mb-1"
                            />
                          ) : (
                            <span
                              className="w-7 h-7 rounded-full border border-black/10 mb-1"
                              style={{ backgroundColor: slotItem.color }}
                            />
                          )}
                          <span className="text-[10px] leading-tight text-neutral-700 line-clamp-2">
                            {slotItem.name}
                          </span>
                        </>
                      ) : (
                        <span className="text-[10px] text-neutral-300">
                          {idx === 0 ? 'Top' : idx === 1 ? 'Bottom' : ''}
                        </span>
                      )}
                    </div>
                  ))}
                </div>

                {/* Tombol Reset & Zoom di Kanan Atas */}
                <div className="absolute right-4 top-4 flex flex-col gap-2.5 z-10">
                  <button
                    type="button"
                    onClick={handleReset}
                    title="Reset outfit"
                    className="w-9 h-9 rounded-full bg-black/60 hover:bg-black/80 text-white backdrop-blur-xs flex items-center justify-center transition-colors cursor-pointer"
                  >
                    <RotateCw className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => setZoomed(!zoomed)}
                    title={zoomed ? 'Zoom out' : 'Zoom in'}
                    className="w-9 h-9 rounded-full bg-black/60 hover:bg-black/80 text-white backdrop-blur-xs flex items-center justify-center transition-colors cursor-pointer"
                  >
                    {zoomed ? (
                      <ZoomOut className="w-4 h-4" />
                    ) : (
                      <ZoomIn className="w-4 h-4" />
                    )}
                  </button>
                </div>
              </>
            )}
          </div>

          <div className="mt-4 flex flex-col sm:flex-row items-center gap-3">
            <button
              type="button"
              onClick={() => setSaved(!saved)}
              className={`w-full sm:w-[38%] py-2.5 px-5 rounded-full border text-base flex items-center justify-center gap-2 transition-colors cursor-pointer ${
                saved
                  ? 'bg-[#E5D3E3] border-[#78446F] text-[#5B2E53]'
                  : 'bg-[#F0E9EF] hover:bg-[#E7DBE6] border-[#C9B4C6] text-black'
              }`}
            >
              <Bookmark
                className={`w-4 h-4 ${
                  saved ? 'fill-current text-[#78446F]' : ''
                }`}
              />
              {saved ? 'Saved!' : 'Save Outfit'}
            </button>

            <button
              type="button"
              onClick={() => {
                setLookIndex((prev) => (prev + 1) % LOOK_RESULTS.length)
                setSaved(false)
              }}
              className="w-full sm:flex-1 py-2.5 px-6 rounded-full bg-[#78446F] hover:bg-[#64365C] text-white text-base flex items-center justify-center gap-2.5 shadow-xs transition-colors cursor-pointer"
            >
              <HangerIcon className="w-5 h-5" />
              Try Another Look
            </button>
          </div>
        </section>

        {/* KOLOM KANAN: Match Score & AI Recommendations (Persis Desain Kamu) */}
        <section className="lg:col-span-3 bg-white rounded-2xl border border-[#EAE4EB] shadow-xs p-5 flex flex-col justify-between">
          <div>
            <div className="flex items-start justify-between gap-2 pb-4 border-b border-[#EFEAEF]">
              <div>
                <div className="flex items-center gap-1.5">
                  <SparkleIcon className="w-4 h-4 text-[#78446F]" />
                  <h2 className="text-xl font-normal text-black">Match Score</h2>
                </div>
                <p className="text-5xl sm:text-[54px] font-normal text-black leading-none mt-2.5">
                  {currentLook.score}
                  <span className="text-2xl ml-0.5">%</span>
                </p>
                <div className="inline-flex items-center gap-1.5 mt-3 px-2.5 py-0.5 rounded-full bg-[#E8F5EC] text-[#2F855A] text-xs font-sans">
                  <CheckCircle2 className="w-3.5 h-3.5 fill-[#2F855A] text-white" />
                  <span>{currentLook.label}</span>
                </div>
              </div>

              <div className="relative w-24 h-24 shrink-0 mt-1">
                <svg className="w-full h-full -rotate-90" viewBox="0 0 96 96">
                  <circle
                    cx="48"
                    cy="48"
                    r={radius}
                    fill="none"
                    stroke="#E9DDE8"
                    strokeWidth="10"
                  />
                  <circle
                    cx="48"
                    cy="48"
                    r={radius}
                    fill="none"
                    stroke="#78446F"
                    strokeWidth="10"
                    strokeLinecap="round"
                    strokeDasharray={circumference}
                    strokeDashoffset={strokeDashoffset}
                    className="transition-all duration-500"
                  />
                </svg>
              </div>
            </div>

            <div className="mt-4">
              <h3 className="text-lg font-normal text-black mb-3">
                Match Breakdown
              </h3>

              <div className="space-y-3.5">
                {[
                  {
                    label: 'Color Harmony',
                    value: currentLook.colorHarmony,
                    icon: <Palette className="w-4 h-4" />,
                  },
                  {
                    label: 'Body Shape Compatibility',
                    value: currentLook.bodyShape,
                    icon: <User className="w-4 h-4" />,
                  },
                  {
                    label: 'Style Compatibility',
                    value: currentLook.styleCompatibility,
                    icon: <HangerIcon className="w-4 h-4" />,
                  },
                ].map((metric) => (
                  <div key={metric.label} className="flex items-center gap-3">
                    <div className="w-8 h-8 rounded-full bg-[#EFE6EE] text-[#78446F] flex items-center justify-center shrink-0">
                      {metric.icon}
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center justify-between text-sm mb-1">
                        <span className="text-neutral-900 truncate">
                          {metric.label}
                        </span>
                        <span className="text-xs text-neutral-800 ml-2">
                          {metric.value}%
                        </span>
                      </div>
                      <div className="w-full h-1.5 rounded-full bg-[#EADCE8] overflow-hidden">
                        <div
                          className="h-full rounded-full bg-[#78446F] transition-all duration-500"
                          style={{ width: `${metric.value}%` }}
                        />
                      </div>
                    </div>
                  </div>
                ))}
              </div>

              <div className="mt-4 rounded-xl bg-[#EFE6EE] p-3.5">
                <div className="flex items-center gap-1.5 text-sm font-semibold text-black">
                  <Lightbulb className="w-4 h-4 text-[#78446F]" />
                  <span>Why It Suits You?</span>
                </div>
                <p className="mt-1 text-xs text-neutral-700 leading-relaxed">
                  {currentLook.reason}
                </p>
              </div>
            </div>
          </div>

          <div className="mt-5">
            <div className="flex items-center gap-1.5 mb-3">
              <SparkleIcon className="w-4 h-4 text-[#78446F]" />
              <h3 className="text-lg font-normal text-black">
                AI Outfit Recommendations
              </h3>
            </div>

            <div className="relative flex items-center">
              <button
                type="button"
                onClick={() => scrollRecommendations('left')}
                aria-label="Scroll left"
                className="absolute -left-2 z-10 w-6 h-6 rounded-full bg-white border border-[#E5DDE6] shadow-xs flex items-center justify-center text-[#78446F] hover:bg-[#F7F3F7] cursor-pointer"
              >
                <ChevronLeft className="w-3.5 h-3.5" />
              </button>

              <div
                ref={recScrollRef}
                className="flex gap-2.5 overflow-x-auto px-3 py-1 scroll-smooth [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
              >
                {AI_RECOMMENDATIONS.map((rec) => (
                  <button
                    key={rec.id}
                    type="button"
                    onClick={() => setLookIndex(rec.lookIndex)}
                    className="w-24 h-32 shrink-0 rounded-xl bg-[#DCDADC] hover:ring-2 hover:ring-[#78446F] p-2 flex flex-col items-center justify-end transition-all cursor-pointer"
                  >
                    <span
                      className="w-8 h-8 rounded-full mb-auto mt-4 border border-black/10"
                      style={{ backgroundColor: rec.accent }}
                    />
                    <span className="text-[10px] text-neutral-700 text-center leading-tight">
                      {rec.title}
                    </span>
                  </button>
                ))}
              </div>

              <button
                type="button"
                onClick={() => scrollRecommendations('right')}
                aria-label="Scroll right"
                className="absolute -right-2 z-10 w-6 h-6 rounded-full bg-white border border-[#E5DDE6] shadow-xs flex items-center justify-center text-[#78446F] hover:bg-[#F7F3F7] cursor-pointer"
              >
                <ChevronRight className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        </section>
      </div>
    </AppShell>
  )
}