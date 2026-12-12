'use client'

import { useState, useRef, useEffect, type ChangeEvent, type DragEvent } from 'react'
import { useRouter } from 'next/navigation'
import {
  Image as ImageIcon,
  Link2,
  CheckCircle2,
  Lightbulb,
  Palette,
  User,
  ChevronLeft,
  ChevronRight,
  Check,
  Loader2,
} from 'lucide-react'
import { AppShell } from '@/components/AppShell'
import { useToast } from '@/components/ui/Toast'
import {
  saveClothes,
  isBottomCategory,
  type ClothingItem,
} from '@/lib/mockWardrobe'
import { ERROR_MESSAGES, getErrorMessage } from '@/lib/errors'
import { api, isApiConfigured, type ApiClothing, type ApiOutfit } from '@/lib/api'
import { fetchClothes, defaultClothingName, toClothingItem } from '@/lib/data'
import {
  CATEGORY_LABELS,
  PATTERN_LABELS,
  SILHOUETTE_LABELS,
  STYLE_LABELS,
} from '@/lib/labels'

const pct = (s: number) => Math.round(s <= 1 ? s * 100 : s)

/** Hasil backend (produk + pasangan terbaik) -> kartu analisis di halaman ini. */
function toAnalysis(product: ApiClothing, best: ApiOutfit, previewUrl: string): ProductAnalysis {
  const score = pct(best.score)
  const partner = best.top.id === product.id ? best.bottom : best.top
  const partnerName = partner ? partner.name?.trim() || defaultClothingName(partner) : null
  return {
    id: 0,
    name: product.name?.trim() || defaultClothingName(product),
    colorHex: product.colors[0]?.hex ?? '#DFCEBC',
    colorName: product.colors[0]?.name ?? '-',
    image: product.image_no_bg_url ?? product.image_url ?? previewUrl,
    attributes: [
      CATEGORY_LABELS[product.category],
      STYLE_LABELS[product.style],
      PATTERN_LABELS[product.pattern],
      SILHOUETTE_LABELS[product.silhouette],
    ],
    score,
    matchLabel: score >= 85 ? 'Sangat Cocok' : score >= 70 ? 'Cocok' : score >= 55 ? 'Cukup Cocok' : 'Kurang Cocok',
    reason:
      best.reasons.join(' ') +
      (partnerName ? ` Paling serasi dipadukan dengan ${partnerName} dari lemarimu.` : ''),
    colorHarmony: pct(best.components.color),
    bodyShape: pct(best.components.body),
    styleCompatibility: pct(best.components.undertone),
  }
}

type InputMode = 'screenshot' | 'link'

interface ProductAnalysis {
  id: number
  name: string
  colorHex: string
  colorName: string
  image: string
  attributes: string[]
  score: number
  matchLabel: string
  reason: string
  colorHarmony: number
  bodyShape: number
  styleCompatibility: number
}

const SAMPLE_ANALYSES: ProductAnalysis[] = [
  {
    id: 4,
    name: 'Gaun Kemeja Garis Biru',
    colorHex: '#889FB5',
    colorName: 'Biru Garis',
    image: '/images/outfits/garment-dress-striped.png',
    attributes: ['Katun', 'Garis Biru', 'Lengan Pendek', 'A-Line'],
    score: 96,
    matchLabel: 'Sangat Cocok',
    reason:
      'Motif garis vertikal memberi kesan lebih jenjang, dan ikat pinggang A-line menonjolkan proporsi tubuh dengan rapi untuk gaya smart-casual.',
    colorHarmony: 95,
    bodyShape: 97,
    styleCompatibility: 96,
  },
  {
    id: 1,
    name: 'Blus Asimetris Espresso',
    colorHex: '#432C25',
    colorName: 'Cokelat Espresso',
    image: '/images/outfits/garment-top-espresso.png',
    attributes: ['Katun Twill', 'Espresso', 'Kerah Asimetris', 'Formal'],
    score: 95,
    matchLabel: 'Sangat Cocok',
    reason:
      'Warna cokelat espresso mempertegas undertone hangat kulitmu dan mudah dipadukan dengan bawahan bernuansa cream atau hitam di lemarimu.',
    colorHarmony: 96,
    bodyShape: 94,
    styleCompatibility: 95,
  },
  {
    id: 2,
    name: 'Jaket Bomber Cream',
    colorHex: '#F3EAD9',
    colorName: 'Cream Gading',
    image: '/images/outfits/garment-outer-bomber.png',
    attributes: ['Katun Lembut', 'Cream', 'Lengan Panjang', 'Kasual'],
    score: 93,
    matchLabel: 'Sangat Cocok',
    reason:
      'Nuansa cream gading membuat wajah tampak lebih cerah dan potongan bomber yang santai menyeimbangkan proporsi bahu hingga pinggul.',
    colorHarmony: 94,
    bodyShape: 91,
    styleCompatibility: 94,
  },
]

const MAX_BYTES = 10 * 1024 * 1024
const ALLOWED_TYPES = ['image/jpeg', 'image/png', 'image/webp']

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

export default function CekProdukPage() {
  const router = useRouter()
  const { showToast } = useToast()
  const fileInputRef = useRef<HTMLInputElement>(null)
  const pairsScrollRef = useRef<HTMLDivElement>(null)

  const [mode, setMode] = useState<InputMode>('screenshot')
  const [productLink, setProductLink] = useState('')
  const [uploadedPreview, setUploadedPreview] = useState<string | null>(null)
  const [uploadedFileName, setUploadedFileName] = useState<string | null>(null)
  const [isDragging, setIsDragging] = useState(false)
  const [isAnalyzing, setIsAnalyzing] = useState(false)
  const [analysisIndex, setAnalysisIndex] = useState(0)
  const [saved, setSaved] = useState(false)
  const [wardrobeItems, setWardrobeItems] = useState<ClothingItem[]>([])
  const [uploadedFile, setUploadedFile] = useState<File | null>(null)
  const [apiAnalysis, setApiAnalysis] = useState<ProductAnalysis | null>(null)
  const [apiProductId, setApiProductId] = useState<string | null>(null)

  useEffect(() => {
    fetchClothes()
      .then(setWardrobeItems)
      .catch(() => setWardrobeItems([]))
  }, [])

  const analysis = apiAnalysis ?? SAMPLE_ANALYSES[analysisIndex]

  /** Mode API: impor produk (AI scan) lalu cari pasangan terbaik di lemari. */
  const analyzeWithApi = async () => {
    if (!uploadedFile) {
      showToast('Unggah tangkapan layar produk dulu (impor dari tautan belum tersedia).', 'error')
      return
    }
    setIsAnalyzing(true)
    setSaved(false)
    try {
      const product = await api.scanClothing(uploadedFile, 'ecommerce')
      setApiProductId(product.id)
      const all = await api.listClothes()
      const slot = product.category === 'terusan' ? 'one' : isBottomCategory(product.category) ? 'bottom' : 'top'
      const partners = all.filter((c) =>
        c.id !== product.id &&
        (slot === 'top' ? isBottomCategory(c.category) : slot === 'bottom' ? !isBottomCategory(c.category) && c.category !== 'terusan' : false)
      )
      let best: ApiOutfit
      if (slot === 'one') {
        best = await api.score(product.id, null)
      } else if (partners.length === 0) {
        showToast(
          slot === 'top'
            ? 'Produk tersimpan. Tambahkan minimal 1 bawahan ke lemari agar bisa dinilai kecocokannya.'
            : 'Produk tersimpan. Tambahkan minimal 1 atasan ke lemari agar bisa dinilai kecocokannya.',
          'info'
        )
        return
      } else {
        const scored = await Promise.all(
          partners.slice(0, 8).map((p) =>
            slot === 'top' ? api.score(product.id, p.id) : api.score(p.id, product.id)
          )
        )
        best = scored.sort((a, b) => b.score - a.score)[0]
      }
      setApiAnalysis(toAnalysis(product, best, uploadedPreview ?? ''))
      setWardrobeItems(all.filter((c) => c.id !== product.id).map(toClothingItem))
      showToast('Analisis kecocokan produk selesai!', 'success')
    } catch (err) {
      showToast(getErrorMessage(err), 'error')
    } finally {
      setIsAnalyzing(false)
    }
  }

  const processFile = (file: File) => {
    if (!ALLOWED_TYPES.includes(file.type)) {
      showToast(ERROR_MESSAGES.unsupported_format, 'error')
      return
    }
    if (file.size > MAX_BYTES) {
      showToast(ERROR_MESSAGES.file_too_large, 'error')
      return
    }
    setUploadedPreview(URL.createObjectURL(file))
    setUploadedFile(file)
    setUploadedFileName(file.name)
    setSaved(false)
  }

  const handleFileChange = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (file) processFile(file)
  }

  const handleDrop = (e: DragEvent<HTMLDivElement>) => {
    e.preventDefault()
    setIsDragging(false)
    const file = e.dataTransfer.files?.[0]
    if (file) processFile(file)
  }

  const handleAnalyze = () => {
    if (isApiConfigured) {
      void analyzeWithApi()
      return
    }
    if (mode === 'link' && productLink.trim()) {
      const trimmed = productLink.trim()
      if (!trimmed.startsWith('http://') && !trimmed.startsWith('https://')) {
        showToast('Tautan produk harus diawali dengan https://', 'error')
        return
      }
    }

    setIsAnalyzing(true)
    setSaved(false)
    setTimeout(() => {
      setAnalysisIndex((prev) => (prev + 1) % SAMPLE_ANALYSES.length)
      setIsAnalyzing(false)
      showToast('Analisis kecocokan produk selesai!', 'success')
    }, 650)
  }

  const handleSaveToWardrobe = async () => {
    if (saved) return
    if (isApiConfigured) {
      if (!apiProductId) {
        showToast('Analisis produk dulu sebelum menyimpan.', 'error')
        return
      }
      // Produk sudah tersimpan saat impor; di sini hanya memberi nama yang rapi
      try {
        await api.updateClothing(apiProductId, { name: analysis.name })
        setSaved(true)
        showToast('Produk disimpan ke Lemari Saya!', 'success')
      } catch (err) {
        showToast(getErrorMessage(err), 'error')
      }
      return
    }
    const newItem: ClothingItem = {
      id: `cl-${Date.now()}`,
      name: analysis.name,
      source: 'ecommerce',
      category: 'kemeja',
      style: 'kasual',
      pattern: 'polos',
      silhouette: 'lurus',
      neckline: 'kerah',
      colors: [{ hex: analysis.colorHex, name: analysis.colorName, share: 0.9 }],
      image_url: uploadedPreview ?? analysis.image,
      image_no_bg_url: uploadedPreview ?? analysis.image,
      corrected: false,
      created_at: new Date().toISOString().slice(0, 10),
    }
    const updated = [newItem, ...wardrobeItems]
    saveClothes(updated)
    setWardrobeItems(updated)
    setSaved(true)
    showToast('Produk disimpan ke Lemari Saya!', 'success')
  }

  const handleGoTryOn = (item: {
    id: number | string
    name: string
    color: string
    image?: string
  }) => {
    sessionStorage.setItem('wearwise_tryon_item', JSON.stringify(item))
    router.push('/tryon')
  }

  const scrollPairs = (dir: 'left' | 'right') => {
    pairsScrollRef.current?.scrollBy({
      left: dir === 'left' ? -180 : 180,
      behavior: 'smooth',
    })
  }

  // Perhitungan SVG Donut Ring
  const radius = 38
  const circumference = 2 * Math.PI * radius
  const strokeDashoffset =
    circumference - (analysis.score / 100) * circumference

  return (
    <AppShell>
      <div className="w-full">
        {/* TOP INPUT BAR: Tangkapan Layar / Tautan + Dropzone + Analisis Produk */}
        <section className="bg-white rounded-2xl border border-[#EAE4EB] shadow-xs px-5 py-4 flex flex-col lg:flex-row items-center justify-between gap-4">
          {/* Toggle Tangkapan Layar / Tautan */}
          <div className="inline-flex items-center rounded-full bg-[#EFE4EE] p-1 shrink-0">
            <button
              type="button"
              onClick={() => setMode('screenshot')}
              className={`px-5 py-1.5 rounded-full text-sm transition-colors cursor-pointer ${
                mode === 'screenshot'
                  ? 'bg-[#78446F] text-white shadow-2xs'
                  : 'text-[#6D4467] hover:text-[#4A2545]'
              }`}
            >
              Tangkapan Layar
            </button>
            <button
              type="button"
              onClick={() => setMode('link')}
              className={`px-5 py-1.5 rounded-full text-sm transition-colors cursor-pointer ${
                mode === 'link'
                  ? 'bg-[#78446F] text-white shadow-2xs'
                  : 'text-[#6D4467] hover:text-[#4A2545]'
              }`}
            >
              Tautan
            </button>
          </div>

          {/* Center Dropzone atau Input Tautan */}
          {mode === 'screenshot' ? (
            <div
              onDragOver={(e) => {
                e.preventDefault()
                setIsDragging(true)
              }}
              onDragLeave={() => setIsDragging(false)}
              onDrop={handleDrop}
              className={`w-full lg:max-w-lg rounded-2xl border border-dashed px-4 py-2.5 flex items-center justify-between gap-3 transition-colors ${
                isDragging
                  ? 'border-[#78446F] bg-[#E8D5E6]'
                  : 'border-[#B693B1] bg-[#EFE5EE]'
              }`}
            >
              <div className="flex items-center gap-3 min-w-0">
                <div className="w-9 h-9 rounded-lg bg-white/60 text-[#78446F] flex items-center justify-center shrink-0">
                  <ImageIcon className="w-5 h-5" />
                </div>
                <div className="min-w-0">
                  <p className="text-sm font-medium text-black truncate">
                    {uploadedFileName ?? 'Seret tangkapan layar ke sini'}
                  </p>
                  <p className="text-[11px] font-sans text-neutral-600">
                    PNG atau JPG, maksimal 10 MB
                  </p>
                </div>
              </div>

              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="px-4 py-1.5 rounded-full border border-[#8E6588] bg-white/40 hover:bg-white/80 text-xs text-[#4A2545] shrink-0 transition-colors cursor-pointer"
              >
                Pilih File
              </button>

              <input
                ref={fileInputRef}
                type="file"
                accept="image/png,image/jpeg,image/webp"
                onChange={handleFileChange}
                className="hidden"
              />
            </div>
          ) : (
            <div className="w-full lg:max-w-lg rounded-2xl border border-dashed border-[#B693B1] bg-[#EFE5EE] px-4 py-3 flex items-center gap-3">
              <Link2 className="w-5 h-5 text-[#78446F] shrink-0" />
              <input
                type="url"
                value={productLink}
                onChange={(e) => setProductLink(e.target.value)}
                placeholder="Tempel tautan produk di sini (mis. https://shopee.co.id/...)"
                className="w-full bg-transparent text-sm text-neutral-800 placeholder:text-neutral-500 focus:outline-none"
              />
            </div>
          )}

          {/* Tombol Analisis Produk */}
          <button
            type="button"
            onClick={handleAnalyze}
            disabled={isAnalyzing}
            className="w-full lg:w-auto px-6 py-2.5 rounded-full bg-[#78446F] hover:bg-[#64365C] disabled:opacity-70 text-white text-sm flex items-center justify-center gap-2 shrink-0 shadow-xs transition-colors cursor-pointer"
          >
            {isAnalyzing ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin" />
                <span>Menganalisis...</span>
              </>
            ) : (
              <span>Analisis Produk</span>
            )}
          </button>
        </section>

        {/* MAIN 2-COLUMN CONTENT */}
        <div className="mt-6 grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
          {/* KARTU KIRI: Pratinjau Produk + Atribut Terdeteksi AI */}
          <section className="lg:col-span-5 bg-white rounded-2xl border border-[#EAE4EB] shadow-xs p-5 flex flex-col justify-between">
            <div>
              {/* Kotak Pratinjau Produk */}
              <div className="aspect-[4/3.7] w-full rounded-xl bg-[#F3EDF4] overflow-hidden flex items-center justify-center p-4">
                <img
                  src={uploadedPreview ?? analysis.image}
                  alt={analysis.name}
                  className="w-full h-full object-contain drop-shadow-sm"
                />
              </div>

              {/* Nama Produk & Atribut Terdeteksi AI */}
              <h1 className="mt-4 text-2xl sm:text-[26px] font-normal text-black">
                {analysis.name}
              </h1>
              <p className="mt-1 text-xs font-sans text-neutral-700">
                Atribut Terdeteksi AI
              </p>

              <div className="mt-2.5 flex flex-wrap gap-2">
                {analysis.attributes.map((attr, idx) => (
                  <span
                    key={attr}
                    className={`px-4 py-1 rounded-full text-xs border ${
                      idx === 0
                        ? 'bg-[#EFE4EE] border-[#D8C2D5] text-[#4A2545]'
                        : 'bg-white border-[#DDD4DE] text-neutral-800'
                    }`}
                  >
                    {attr}
                  </span>
                ))}
              </div>
            </div>

            {/* Tombol Coba Produk Ini */}
            <button
              type="button"
              onClick={() =>
                handleGoTryOn({
                  id: apiProductId ?? analysis.id,
                  name: analysis.name,
                  color: analysis.colorHex,
                  image: uploadedPreview ?? analysis.image,
                })
              }
              className="mt-6 w-full py-2.5 px-6 rounded-full bg-[#78446F] hover:bg-[#64365C] text-white text-base flex items-center justify-center gap-2 shadow-xs transition-colors cursor-pointer"
            >
              <HangerIcon className="w-4 h-4" />
              <span>Coba Produk Ini</span>
            </button>
          </section>

          {/* KARTU KANAN: Kecocokan Produk + Rincian + Cocok dengan Lemarimu */}
          <section className="lg:col-span-7 bg-white rounded-2xl border border-[#EAE4EB] shadow-xs p-6 flex flex-col justify-between">
            <div>
              {/* Header Kecocokan + Donut + Simpan */}
              <div className="flex flex-wrap items-center justify-between gap-4">
                <div className="flex items-center gap-5">
                  {/* Donut Chart dengan angka di dalam */}
                  <div className="relative w-24 h-24 shrink-0 flex items-center justify-center">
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
                    <span className="absolute text-2xl font-normal text-black">
                      {analysis.score}
                      <span className="text-sm">%</span>
                    </span>
                  </div>

                  <div>
                    <h2 className="text-2xl sm:text-[26px] font-normal text-black leading-tight">
                      Kecocokan Produk
                    </h2>
                    <div className="inline-flex items-center gap-1.5 mt-2 px-3 py-0.5 rounded-full bg-[#E8F5EC] text-[#2F855A] text-xs font-sans">
                      <CheckCircle2 className="w-3.5 h-3.5 fill-[#2F855A] text-white" />
                      <span>{analysis.matchLabel}</span>
                    </div>
                  </div>
                </div>

                {/* Tombol Simpan */}
                <button
                  type="button"
                  onClick={handleSaveToWardrobe}
                  className={`px-6 py-1.5 rounded-full border text-sm inline-flex items-center gap-1.5 transition-colors cursor-pointer ${
                    saved
                      ? 'bg-[#78446F] border-[#78446F] text-white'
                      : 'bg-white border-[#B99BB5] text-[#5B2E53] hover:bg-[#F4ECF3]'
                  }`}
                >
                  {saved && <Check className="w-3.5 h-3.5" />}
                  <span>{saved ? 'Tersimpan' : 'Simpan'}</span>
                </button>
              </div>

              {/* Kenapa Cocok Untukmu? */}
              <div className="mt-5 rounded-xl bg-[#EFE6EE] px-4 py-3.5">
                <div className="flex items-center gap-1.5 text-sm font-semibold text-black">
                  <Lightbulb className="w-4 h-4 text-[#78446F]" />
                  <span>Kenapa Cocok Untukmu?</span>
                </div>
                <p className="mt-1 text-xs sm:text-sm text-neutral-700 leading-relaxed">
                  {analysis.reason}
                </p>
              </div>

              {/* Rincian Kecocokan (3 Kartu Sejajar) */}
              <div className="mt-5">
                <h3 className="text-lg font-normal text-black mb-3">
                  Rincian Kecocokan
                </h3>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  {[
                    {
                      label: 'Harmoni Warna',
                      value: analysis.colorHarmony,
                      icon: <Palette className="w-3.5 h-3.5 text-[#78446F]" />,
                    },
                    {
                      label: 'Bentuk Tubuh',
                      value: analysis.bodyShape,
                      icon: <User className="w-3.5 h-3.5 text-[#78446F]" />,
                    },
                    {
                      label: isApiConfigured ? 'Undertone Kulit' : 'Keserasian Gaya',
                      value: analysis.styleCompatibility,
                      icon: (
                        <HangerIcon className="w-3.5 h-3.5 text-[#78446F]" />
                      ),
                    },
                  ].map((metric) => (
                    <div
                      key={metric.label}
                      className="rounded-xl border border-[#C9AEC5] bg-white p-3.5 flex flex-col justify-between"
                    >
                      <div className="flex items-center gap-1.5 text-xs text-[#6A4564]">
                        {metric.icon}
                        <span className="truncate">{metric.label}</span>
                      </div>
                      <p className="text-2xl font-normal text-black mt-2 mb-2.5">
                        {metric.value}%
                      </p>
                      <div className="w-full h-1.5 rounded-full bg-[#EADCE8] overflow-hidden">
                        <div
                          className="h-full rounded-full bg-[#78446F] transition-all duration-500"
                          style={{ width: `${metric.value}%` }}
                        />
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>

            {/* Cocok dengan Lemarimu */}
            <div className="mt-6">
              <h3 className="text-lg font-normal text-black mb-3">
                Cocok dengan Lemarimu
              </h3>

              <div className="relative flex items-center">
                <button
                  type="button"
                  onClick={() => scrollPairs('left')}
                  aria-label="Geser kiri"
                  className="absolute -left-3 z-10 w-7 h-7 rounded-full bg-white border border-[#E5DDE6] shadow-xs flex items-center justify-center text-[#78446F] hover:bg-[#F7F3F7] cursor-pointer"
                >
                  <ChevronLeft className="w-4 h-4" />
                </button>

                <div
                  ref={pairsScrollRef}
                  className="flex gap-3 overflow-x-auto px-2 py-1 scroll-smooth [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
                >
                  {wardrobeItems.map((pair) => (
                    <button
                      key={pair.id}
                      type="button"
                      onClick={() =>
                        handleGoTryOn({
                          id: pair.id,
                          name: pair.name,
                          color: pair.colors[0]?.hex ?? '#DFCEBC',
                          image: pair.image_no_bg_url ?? pair.image_url,
                        })
                      }
                      className="w-28 h-32 shrink-0 rounded-xl bg-[#F3EDF4] hover:ring-2 hover:ring-[#78446F] p-2 flex flex-col items-center justify-between transition-all cursor-pointer"
                    >
                      <div className="flex-1 w-full flex items-center justify-center overflow-hidden">
                        {pair.image_no_bg_url || pair.image_url ? (
                          <img
                            src={pair.image_no_bg_url ?? pair.image_url}
                            alt={pair.name}
                            className="w-full h-full object-contain"
                          />
                        ) : (
                          <span
                            className="w-9 h-9 rounded-full border border-black/10"
                            style={{
                              backgroundColor: pair.colors[0]?.hex ?? '#DFCEBC',
                            }}
                          />
                        )}
                      </div>
                      <span className="mt-1 text-[11px] text-neutral-800 text-center leading-tight line-clamp-2">
                        {pair.name}
                      </span>
                    </button>
                  ))}
                </div>

                <button
                  type="button"
                  onClick={() => scrollPairs('right')}
                  aria-label="Geser kanan"
                  className="absolute -right-3 z-10 w-7 h-7 rounded-full bg-white border border-[#E5DDE6] shadow-xs flex items-center justify-center text-[#78446F] hover:bg-[#F7F3F7] cursor-pointer"
                >
                  <ChevronRight className="w-4 h-4" />
                </button>
              </div>
            </div>
          </section>
        </div>
      </div>
    </AppShell>
  )
}