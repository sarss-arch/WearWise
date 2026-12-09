'use client'

import { useState, useRef, type ChangeEvent, type DragEvent } from 'react'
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

type InputMode = 'screenshot' | 'link'

interface ProductAnalysis {
  name: string
  colorHex: string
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
    name: 'Cream Knit Cardigan',
    colorHex: '#E8DDD2',
    attributes: ['Knit', 'Cream', 'Long Sleeve', 'Plain'],
    score: 92,
    matchLabel: 'Great Match',
    reason:
      "The cream color complements your warm undertone, and the cardigan's silhouette matches your body shape.",
    colorHarmony: 90,
    bodyShape: 80,
    styleCompatibility: 84,
  },
  {
    name: 'Tailored Beige Blazer',
    colorHex: '#DFCEBC',
    attributes: ['Linen', 'Beige', 'Structured', 'Formal'],
    score: 88,
    matchLabel: 'Great Match',
    reason:
      'Clean shoulder lines elongate your frame while the soft beige tone blends effortlessly with your neutral wardrobe.',
    colorHarmony: 89,
    bodyShape: 85,
    styleCompatibility: 90,
  },
  {
    name: 'Soft Lavender Blouse',
    colorHex: '#B998D9',
    attributes: ['Satin', 'Lavender', 'Relaxed Fit', 'Minimal'],
    score: 94,
    matchLabel: 'Excellent Match',
    reason:
      'Muted lavender adds a refined pop of color that pairs seamlessly with your cream and charcoal bottoms.',
    colorHarmony: 95,
    bodyShape: 91,
    styleCompatibility: 93,
  },
]

const WARDROBE_PAIRINGS = [
  { id: 1, name: 'Cream Trousers', color: '#E8DDD2' },
  { id: 2, name: 'Black Leggings', color: '#111111' },
  { id: 3, name: 'Sky Wide Jeans', color: '#8EB1E0' },
  { id: 4, name: 'Beige Midi Skirt', color: '#DFCEBC' },
  { id: 5, name: 'Charcoal Pants', color: '#555555' },
  { id: 6, name: 'Sage Tote Bag', color: '#6F9373' },
]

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

export default function ProductCheckPage() {
  const router = useRouter()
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

  const analysis = SAMPLE_ANALYSES[analysisIndex]

  const processFile = (file: File) => {
    if (!file.type.startsWith('image/')) return
    setUploadedPreview(URL.createObjectURL(file))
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
    setIsAnalyzing(true)
    setSaved(false)
    setTimeout(() => {
      setAnalysisIndex((prev) => (prev + 1) % SAMPLE_ANALYSES.length)
      setIsAnalyzing(false)
    }, 600)
  }

  const scrollPairs = (dir: 'left' | 'right') => {
    pairsScrollRef.current?.scrollBy({
      left: dir === 'left' ? -180 : 180,
      behavior: 'smooth',
    })
  }

  const goTryOn = (item: {
    id: number
    name: string
    color: string
    image?: string
  }) => {
    sessionStorage.setItem('wearwise_tryon_item', JSON.stringify(item))
    router.push('/tryon')
  }

  // Perhitungan SVG Donut Ring
  const radius = 38
  const circumference = 2 * Math.PI * radius
  const strokeDashoffset = circumference - (analysis.score / 100) * circumference

  return (
    <AppShell>
      {/* TOP INPUT BAR: Screenshot / Link + Dropzone + Analyze Button */}
      <section className="bg-white rounded-2xl border border-[#EAE4EB] shadow-xs px-5 py-4 flex flex-col lg:flex-row items-center justify-between gap-4">
        {/* Toggle Screenshot / Link */}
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
            Screenshot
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
            Link
          </button>
        </div>

        {/* Center Dropzone atau Input Link */}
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
                  {uploadedFileName ?? 'Drop screenshot here'}
                </p>
                <p className="text-[11px] text-neutral-600">
                  PNG or JPG, up to 10 MB
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="px-4 py-1.5 rounded-full border border-[#8E6588] bg-white/40 hover:bg-white/80 text-xs text-[#4A2545] shrink-0 transition-colors cursor-pointer"
            >
              Browse Files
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
              placeholder="Paste product URL here (e.g. https://store.com/cardigan)"
              className="w-full bg-transparent text-sm text-neutral-800 placeholder:text-neutral-500 focus:outline-none"
            />
          </div>
        )}

        {/* Tombol Analyze Product */}
        <button
          type="button"
          onClick={handleAnalyze}
          disabled={isAnalyzing}
          className="w-full lg:w-auto px-6 py-2.5 rounded-full bg-[#78446F] hover:bg-[#64365C] disabled:opacity-70 text-white text-sm flex items-center justify-center gap-2 shrink-0 shadow-xs transition-colors cursor-pointer"
        >
          {isAnalyzing ? (
            <>
              <Loader2 className="w-4 h-4 animate-spin" />
              <span>Analyzing...</span>
            </>
          ) : (
            <span>Analyze Product</span>
          )}
        </button>
      </section>

      {/* MAIN 2-COLUMN CONTENT */}
      <div className="mt-6 grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
        {/* KARTU KIRI: Preview Produk + AI Detected Attributes */}
        <section className="lg:col-span-5 bg-white rounded-2xl border border-[#EAE4EB] shadow-xs p-5 flex flex-col justify-between">
          <div>
            <div className="aspect-[4/3.7] w-full rounded-xl bg-[#D9D9D9] overflow-hidden flex items-center justify-center">
              {uploadedPreview ? (
                <img
                  src={uploadedPreview}
                  alt={analysis.name}
                  className="w-full h-full object-cover"
                />
              ) : (
                <div className="flex flex-col items-center gap-2 text-neutral-500">
                  <span
                    className="w-16 h-16 rounded-full border border-black/10 shadow-xs"
                    style={{ backgroundColor: analysis.colorHex }}
                  />
                  <span className="text-xs">Upload a screenshot to preview</span>
                </div>
              )}
            </div>

            <h1 className="mt-4 text-2xl sm:text-[26px] font-normal text-black">
              {analysis.name}
            </h1>
            <p className="mt-1 text-xs text-neutral-700">AI Detected Attributes</p>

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

          <button
            type="button"
            onClick={() =>
              goTryOn({
                id: Date.now(),
                name: analysis.name,
                color: analysis.colorHex,
                image: uploadedPreview ?? undefined,
              })
            }
            className="mt-6 w-full py-2.5 px-6 rounded-full bg-[#78446F] hover:bg-[#64365C] text-white text-base flex items-center justify-center gap-2 shadow-xs transition-colors cursor-pointer"
          >
            <HangerIcon className="w-4 h-4" />
            <span>Try On This Product</span>
          </button>
        </section>

        {/* KARTU KANAN: Product Compatibility + Breakdown + Pairs */}
        <section className="lg:col-span-7 bg-white rounded-2xl border border-[#EAE4EB] shadow-xs p-6 flex flex-col justify-between">
          <div>
            <div className="flex flex-wrap items-center justify-between gap-4">
              <div className="flex items-center gap-5">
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
                    Product Compatibility
                  </h2>
                  <div className="inline-flex items-center gap-1.5 mt-2 px-3 py-0.5 rounded-full bg-[#E8F5EC] text-[#2F855A] text-xs font-sans">
                    <CheckCircle2 className="w-3.5 h-3.5 fill-[#2F855A] text-white" />
                    <span>{analysis.matchLabel}</span>
                  </div>
                </div>
              </div>

              <button
                type="button"
                onClick={() => setSaved(!saved)}
                className={`px-6 py-1.5 rounded-full border text-sm inline-flex items-center gap-1.5 transition-colors cursor-pointer ${
                  saved
                    ? 'bg-[#78446F] border-[#78446F] text-white'
                    : 'bg-white border-[#B99BB5] text-[#5B2E53] hover:bg-[#F4ECF3]'
                }`}
              >
                {saved && <Check className="w-3.5 h-3.5" />}
                <span>{saved ? 'Saved' : 'Save'}</span>
              </button>
            </div>

            <div className="mt-5 rounded-xl bg-[#EFE6EE] px-4 py-3.5">
              <div className="flex items-center gap-1.5 text-sm font-semibold text-black">
                <Lightbulb className="w-4 h-4 text-[#78446F]" />
                <span>Why It Suits You?</span>
              </div>
              <p className="mt-1 text-xs sm:text-sm text-neutral-700 leading-relaxed">
                {analysis.reason}
              </p>
            </div>

            <div className="mt-5">
              <h3 className="text-lg font-normal text-black mb-3">
                Match Breakdown
              </h3>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                {[
                  {
                    label: 'Color Harmony',
                    value: analysis.colorHarmony,
                    icon: <Palette className="w-3.5 h-3.5 text-[#78446F]" />,
                  },
                  {
                    label: 'Body Shape Compatibility',
                    value: analysis.bodyShape,
                    icon: <User className="w-3.5 h-3.5 text-[#78446F]" />,
                  },
                  {
                    label: 'Style Compatibility',
                    value: analysis.styleCompatibility,
                    icon: <HangerIcon className="w-3.5 h-3.5 text-[#78446F]" />,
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

          {/* Pairs With Your Wardrobe */}
          <div className="mt-6">
            <h3 className="text-lg font-normal text-black mb-3">
              Pairs With Your Wardrobe
            </h3>

            <div className="relative flex items-center">
              <button
                type="button"
                onClick={() => scrollPairs('left')}
                aria-label="Scroll left"
                className="absolute -left-3 z-10 w-7 h-7 rounded-full bg-white border border-[#E5DDE6] shadow-xs flex items-center justify-center text-[#78446F] hover:bg-[#F7F3F7] cursor-pointer"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>

              <div
                ref={pairsScrollRef}
                className="flex gap-3 overflow-x-auto px-2 py-1 scroll-smooth [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
              >
                {WARDROBE_PAIRINGS.map((pair) => (
                  <button
                    key={pair.id}
                    type="button"
                    onClick={() =>
                      goTryOn({
                        id: pair.id,
                        name: pair.name,
                        color: pair.color,
                      })
                    }
                    className="w-28 h-32 shrink-0 rounded-xl bg-[#DCDADC] hover:ring-2 hover:ring-[#78446F] p-2.5 flex flex-col items-center justify-end transition-all cursor-pointer"
                  >
                    <span
                      className="w-9 h-9 rounded-full mb-auto mt-3 border border-black/10"
                      style={{ backgroundColor: pair.color }}
                    />
                    <span className="text-[11px] text-neutral-700 text-center leading-tight line-clamp-2">
                      {pair.name}
                    </span>
                  </button>
                ))}
              </div>

              <button
                type="button"
                onClick={() => scrollPairs('right')}
                aria-label="Scroll right"
                className="absolute -right-3 z-10 w-7 h-7 rounded-full bg-white border border-[#E5DDE6] shadow-xs flex items-center justify-center text-[#78446F] hover:bg-[#F7F3F7] cursor-pointer"
              >
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>
          </div>
        </section>
      </div>
    </AppShell>
  )
}