'use client'

import { useState, useEffect, useMemo } from 'react'
import { useRouter } from 'next/navigation'
import { motion, AnimatePresence } from 'framer-motion'
import {
  Search,
  ChevronUp,
  ChevronDown,
  Heart,
  ArrowLeft,
  LayoutGrid,
  Sparkles,
  Plus,
  ExternalLink,
} from 'lucide-react'
import { AppShell } from '@/components/AppShell'
import { EmptyState, LoadingState } from '@/components/ui/states'
import {
  loadClothes,
  type ClothingItem,
} from '@/lib/mockWardrobe'
import {
  CATEGORY_LABELS,
  STYLE_LABELS,
  PATTERN_LABELS,
  SILHOUETTE_LABELS,
  type Style,
} from '@/lib/labels'

type ViewMode = 'rack' | 'grid'
type StyleFilter = 'all' | Style
type SourceFilter = 'all' | 'wardrobe' | 'ecommerce'
type SortOption = 'newest' | 'oldest' | 'name-asc' | 'favorites'

const COLOR_FILTERS = [
  { name: 'Hitam', hex: '#262629' },
  { name: 'Putih', hex: '#F6F3EE' },
  { name: 'Cream', hex: '#EDE0D2' },
  { name: 'Beige', hex: '#DFCEBC' },
  { name: 'Warm Beige', hex: '#D8C5B0' },
  { name: 'Plum', hex: '#78446F' },
  { name: 'Denim Biru', hex: '#4B6785' },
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

function RackGarmentSvg({ item }: { item: ClothingItem }) {
  const color = item.colors[0]?.hex ?? '#DFCEBC'
  const isBottom =
    item.category === 'celana_panjang' ||
    item.category === 'celana_pendek' ||
    item.category === 'rok'

  if (item.image_no_bg_url || item.image_url) {
    return (
      <img
        src={item.image_no_bg_url ?? item.image_url}
        alt={item.name}
        className="w-full h-full object-contain pt-5"
      />
    )
  }

  return (
    <svg
      viewBox="0 0 180 260"
      preserveAspectRatio="xMidYMin meet"
      fill="none"
      className="w-full h-full select-none drop-shadow-[0_12px_16px_rgba(65,35,60,0.16)]"
    >
      {/* Kait hanger mengait di rel */}
      <path
        d="M90 6 C90 2, 98 2, 98 9 C98 15, 90 16, 90 22 V32"
        stroke="#7D757E"
        strokeWidth="3"
        strokeLinecap="round"
      />
      <path
        d="M90 30 L42 54 C38 56, 40 61, 45 61 H135 C140 61, 142 56, 138 54 L90 30 Z"
        fill="#D6C7D4"
        stroke="#A48FA1"
        strokeWidth="1.5"
      />

      {item.category === 'rok' ? (
        <path
          d="M58 62 H122 L144 206 Q90 216 36 206 L58 62 Z"
          fill={color}
          stroke="rgba(0,0,0,0.14)"
          strokeWidth="1.8"
        />
      ) : isBottom ? (
        <path
          d="M52 62 H128 L136 220 H98 L90 124 L82 220 H44 L52 62 Z"
          fill={color}
          stroke="rgba(0,0,0,0.14)"
          strokeWidth="1.8"
        />
      ) : (
        <path
          d="M58 54 L22 86 L34 176 L54 172 L54 102 L54 198 H126 V102 L126 172 L146 176 L158 86 L122 54 Q90 66 58 54 Z"
          fill={color}
          stroke="rgba(0,0,0,0.14)"
          strokeWidth="1.8"
        />
      )}
    </svg>
  )
}

export default function LemariPage() {
  const router = useRouter()
  const [loading, setLoading] = useState(true)
  const [items, setItems] = useState<ClothingItem[]>([])
  const [viewMode, setViewMode] = useState<ViewMode>('rack')
  const [styleFilter, setStyleFilter] = useState<StyleFilter>('all')
  const [sourceFilter, setSourceFilter] = useState<SourceFilter>('all')
  const [selectedColor, setSelectedColor] = useState<string | null>(null)
  const [showStyleBox, setShowStyleBox] = useState(true)
  const [showColorBox, setShowColorBox] = useState(true)
  const [sortBy, setSortBy] = useState<SortOption>('newest')
  const [search, setSearch] = useState('')
  const [favorites, setFavorites] = useState<string[]>(['cl-1'])
  const [selectedId, setSelectedId] = useState<string | null>(null)
  const [hoveredRackId, setHoveredRackId] = useState<string | null>(null)

  useEffect(() => {
    setItems(loadClothes())
    setLoading(false)
  }, [])

  const filteredItems = useMemo(() => {
    const result = items.filter((item) => {
      if (styleFilter !== 'all' && item.style !== styleFilter) return false
      if (sourceFilter !== 'all' && item.source !== sourceFilter) return false
      if (selectedColor && item.colors[0]?.hex !== selectedColor) return false
      if (
        search.trim() &&
        !item.name.toLowerCase().includes(search.toLowerCase())
      ) {
        return false
      }
      return true
    })

    return [...result].sort((a, b) => {
      if (sortBy === 'newest') return b.created_at.localeCompare(a.created_at)
      if (sortBy === 'oldest') return a.created_at.localeCompare(b.created_at)
      if (sortBy === 'name-asc') return a.name.localeCompare(b.name)
      const aFav = favorites.includes(a.id) ? 1 : 0
      const bFav = favorites.includes(b.id) ? 1 : 0
      return bFav - aFav
    })
  }, [items, styleFilter, sourceFilter, selectedColor, search, sortBy, favorites])

  const selectedItem =
    selectedId !== null
      ? items.find((item) => item.id === selectedId) ?? null
      : null

  const hoveredRackItem =
    filteredItems.find((i) => i.id === hoveredRackId) ?? null

  const toggleFavorite = (id: string) => {
    setFavorites((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]
    )
  }

  const handleGoTryOn = (item: ClothingItem) => {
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
    <AppShell fullBleed>
      {/* HEADER BANNER SATIN UNGU HD */}
      <section className="relative w-full overflow-hidden bg-[#78446F] border-b border-[#E5DDE6]">
        <img
          src="/images/wardrobe-banner.jpg"
          alt="Wardrobe Banner"
          onError={(e) => {
            e.currentTarget.style.display = 'none'
          }}
          className="absolute inset-0 w-full h-full object-cover object-center"
        />
        <div className="absolute inset-0 bg-[#4A2044]/15" />

        <div className="relative z-10 max-w-[1440px] mx-auto px-5 sm:px-8 py-9 sm:py-11 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h1 className="text-4xl sm:text-5xl font-normal text-white tracking-tight drop-shadow-xs">
              My Wardrobe
            </h1>
            <p className="mt-1.5 text-base sm:text-lg text-white/90">
              Organize. Style. ReWear
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            {/* Switcher Rack View <-> Grid View */}
            <div className="inline-flex items-center rounded-full bg-white/20 backdrop-blur-md border border-white/35 p-1">
              <button
                type="button"
                onClick={() => setViewMode('rack')}
                className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full text-xs font-sans transition-colors cursor-pointer ${
                  viewMode === 'rack'
                    ? 'bg-white text-[#5B2E53] font-medium shadow-xs'
                    : 'text-white hover:bg-white/15'
                }`}
              >
                <HangerIcon className="w-3.5 h-3.5" />
                <span>Rack</span>
              </button>
              <button
                type="button"
                onClick={() => setViewMode('grid')}
                className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full text-xs font-sans transition-colors cursor-pointer ${
                  viewMode === 'grid'
                    ? 'bg-white text-[#5B2E53] font-medium shadow-xs'
                    : 'text-white hover:bg-white/15'
                }`}
              >
                <LayoutGrid className="w-3.5 h-3.5" />
                <span>Grid</span>
              </button>
            </div>

            <button
              type="button"
              onClick={() => router.push('/lemari/tambah')}
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-full bg-white hover:bg-[#F5ECF4] text-[#5B2E53] text-sm font-medium shadow-md transition-colors cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              <span>Upload Clothes</span>
            </button>
          </div>
        </div>
      </section>

      {/* KONTEN UTAMA */}
      <div className="max-w-[1440px] w-full mx-auto px-5 sm:px-8 pt-6 pb-14">
        {loading ? (
          <LoadingState title="Memuat lemari pakaianmu..." />
        ) : items.length === 0 ? (
          <EmptyState
            title="Rak masih kosong"
            description="Tambahkan foto pakaian dari lemarimu atau tangkapan layar toko online untuk mulai menyusun outfit."
            actionLabel="Tambah Pakaian Pertama"
            onAction={() => router.push('/lemari/tambah')}
          />
        ) : viewMode === 'rack' ? (
          /* ── MODE 1: RAK GANTUNGAN (GAYA SNUG WRLD SESUAI PRD HAL. 14) ── */
          <div className="space-y-6">
            {/* Filter Cepat Gaya & Sumber */}
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex flex-wrap items-center gap-2">
                {(['all', 'kasual', 'formal', 'sporty'] as StyleFilter[]).map(
                  (st) => (
                    <button
                      key={st}
                      type="button"
                      onClick={() => setStyleFilter(st)}
                      className={`px-4 py-1.5 rounded-full text-xs font-sans border transition-colors cursor-pointer ${
                        styleFilter === st
                          ? 'bg-[#78446F] border-[#78446F] text-white'
                          : 'bg-white border-[#DDD3DE] text-neutral-700 hover:bg-[#F3EBF2]'
                      }`}
                    >
                      {st === 'all' ? 'Semua Gaya' : STYLE_LABELS[st]}
                    </button>
                  )
                )}

                <span className="text-neutral-300 mx-1">|</span>

                {(
                  [
                    { key: 'all', label: 'Semua Sumber' },
                    { key: 'wardrobe', label: 'Lemari Sendiri' },
                    { key: 'ecommerce', label: 'Dari Toko' },
                  ] as const
                ).map((src) => (
                  <button
                    key={src.key}
                    type="button"
                    onClick={() => setSourceFilter(src.key)}
                    className={`px-3.5 py-1.5 rounded-full text-xs font-sans border transition-colors cursor-pointer ${
                      sourceFilter === src.key
                        ? 'bg-[#EFE4EE] border-[#78446F] text-[#5B2E53] font-medium'
                        : 'bg-white border-[#DDD3DE] text-neutral-600 hover:bg-[#F7F3F7]'
                    }`}
                  >
                    {src.label}
                  </button>
                ))}
              </div>

              <div className="flex items-center gap-2 bg-[#ECE8ED] rounded-full px-3.5 py-1.5 w-full sm:w-60">
                <Search className="w-3.5 h-3.5 text-neutral-500 shrink-0" />
                <input
                  type="text"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Cari pakaian..."
                  className="w-full bg-transparent text-xs text-neutral-800 placeholder:text-neutral-500 focus:outline-none"
                />
              </div>
            </div>

            {filteredItems.length === 0 ? (
              <EmptyState
                title="Rak masih kosong untuk filter ini"
                description="Coba reset filter atau tambahkan pakaian baru ke lemarimu."
                actionLabel="Reset Filter"
                onAction={() => {
                  setStyleFilter('all')
                  setSourceFilter('all')
                  setSelectedColor(null)
                  setSearch('')
                }}
              />
            ) : (
              <div className="relative rounded-3xl overflow-hidden bg-gradient-to-b from-[#FAF8FA] via-[#F3EDF4] to-[#EAE0EB] border border-[#E3D7E5] shadow-xs pt-8 pb-8 px-4 sm:px-8">
                <div className="text-center mb-4">
                  <span className="inline-flex items-center gap-1.5 px-3.5 py-1 rounded-full bg-white/80 border border-[#E3D6E4] text-xs text-[#6A4564] font-sans">
                    <Sparkles className="w-3.5 h-3.5 text-[#78446F]" />
                    <span>
                      Arahkan kursor untuk sorot · Klik baju untuk lihat detail
                      &amp; edit atribut
                    </span>
                  </span>
                </div>

                {/* Rak Horizontal */}
                <div className="relative my-6 w-full">
                  <div className="hidden md:block pointer-events-none absolute left-2 top-3.5 bottom-0 w-1.5 rounded-full bg-gradient-to-b from-[#B5AAB7] via-[#D8CFD9] to-transparent" />
                  <div className="hidden md:block pointer-events-none absolute right-2 top-3.5 bottom-0 w-1.5 rounded-full bg-gradient-to-b from-[#B5AAB7] via-[#D8CFD9] to-transparent" />
                  <div className="pointer-events-none absolute left-2 right-2 top-3.5 h-2.5 rounded-full bg-gradient-to-b from-[#CFC6D1] via-[#F5F1F6] to-[#9E91A1] shadow-sm z-10" />

                  <div className="relative z-20 flex items-start justify-start lg:justify-center gap-2 lg:gap-4 overflow-x-auto pt-[11px] pb-6 px-4 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
                    {filteredItems.map((item) => {
                      const isHovered = hoveredRackId === item.id
                      const hasHover = hoveredRackId !== null
                      return (
                        <motion.button
                          key={item.id}
                          type="button"
                          onMouseEnter={() => setHoveredRackId(item.id)}
                          onMouseLeave={() => setHoveredRackId(null)}
                          onClick={() => router.push(`/lemari/${item.id}`)}
                          animate={{
                            scale: isHovered ? 1.12 : hasHover ? 0.94 : 1,
                            y: 0,
                            opacity: hasHover && !isHovered ? 0.65 : 1,
                            rotate: isHovered ? -1.5 : 0,
                          }}
                          transition={{
                            type: 'spring',
                            stiffness: 320,
                            damping: 22,
                          }}
                          className="relative w-28 sm:w-32 lg:w-36 h-48 sm:h-56 shrink-0 flex items-start justify-center cursor-pointer origin-top focus:outline-none"
                        >
                          <RackGarmentSvg item={item} />
                        </motion.button>
                      )
                    })}
                  </div>

                  <div className="mx-auto w-[80%] h-4 rounded-full bg-[#78446F]/10 blur-md" />
                </div>

                <div className="text-center">
                  <p className="text-xl font-normal text-black">
                    {hoveredRackItem
                      ? hoveredRackItem.name
                      : `${filteredItems.length} Pakaian di Rak`}
                  </p>
                  <p className="text-xs text-[#78446F] font-sans mt-0.5">
                    {hoveredRackItem
                      ? `${CATEGORY_LABELS[hoveredRackItem.category]} · ${
                          STYLE_LABELS[hoveredRackItem.style]
                        } · ${hoveredRackItem.colors[0]?.name ?? ''}`
                      : 'Klik salah satu gantungan untuk melihat detail, mengoreksi atribut, atau Try On'}
                  </p>
                </div>
              </div>
            )}
          </div>
        ) : (
          /* ── MODE 2: GRID VIEW PERSIS DESAIN WARDROBE KAMU ── */
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-7 items-start">
            {/* Sidebar Filter */}
            <aside className="lg:col-span-2 lg:pr-5 lg:border-r border-[#E6DFE7]">
              <h2 className="text-xl font-normal text-black mb-5">Filter</h2>

              <div className="pb-5 border-b border-[#EAE3EB]">
                <button
                  type="button"
                  onClick={() => setShowStyleBox(!showStyleBox)}
                  className="w-full flex items-center justify-between text-sm text-black mb-3 cursor-pointer"
                >
                  <span>Gaya</span>
                  {showStyleBox ? (
                    <ChevronUp className="w-4 h-4 text-[#78446F]" />
                  ) : (
                    <ChevronDown className="w-4 h-4 text-[#78446F]" />
                  )}
                </button>

                {showStyleBox && (
                  <div className="space-y-2">
                    {(['all', 'kasual', 'formal', 'sporty'] as StyleFilter[]).map(
                      (st) => {
                        const active = styleFilter === st
                        return (
                          <button
                            key={st}
                            type="button"
                            onClick={() => setStyleFilter(st)}
                            className={`w-full flex items-center gap-2.5 px-3 py-1.5 rounded-full text-xs border transition-colors cursor-pointer ${
                              active
                                ? 'bg-[#EADCE8] border-[#C9AEC5] text-[#4C2446] font-medium'
                                : 'bg-white border-[#DDD4DE] text-neutral-700 hover:bg-[#F5EFF5]'
                            }`}
                          >
                            <span
                              className={`w-3 h-3 rounded-full border flex items-center justify-center ${
                                active ? 'border-[#78446F]' : 'border-[#B9A4B6]'
                              }`}
                            >
                              {active && (
                                <span className="w-1.5 h-1.5 rounded-full bg-[#78446F]" />
                              )}
                            </span>
                            <span>
                              {st === 'all' ? 'All' : STYLE_LABELS[st]}
                            </span>
                          </button>
                        )
                      }
                    )}
                  </div>
                )}
              </div>

              <div className="py-5 border-b border-[#EAE3EB]">
                <button
                  type="button"
                  onClick={() => setShowColorBox(!showColorBox)}
                  className="w-full flex items-center justify-between text-sm text-black mb-3 cursor-pointer"
                >
                  <span>Color</span>
                  {showColorBox ? (
                    <ChevronUp className="w-4 h-4 text-[#78446F]" />
                  ) : (
                    <ChevronDown className="w-4 h-4 text-[#78446F]" />
                  )}
                </button>

                {showColorBox && (
                  <div className="grid grid-cols-5 gap-2">
                    {COLOR_FILTERS.map((c) => {
                      const active = selectedColor === c.hex
                      return (
                        <button
                          key={c.hex}
                          type="button"
                          onClick={() =>
                            setSelectedColor(active ? null : c.hex)
                          }
                          title={c.name}
                          style={{ backgroundColor: c.hex }}
                          className={`w-5 h-5 rounded-full border transition-transform cursor-pointer ${
                            active
                              ? 'ring-2 ring-[#78446F] ring-offset-1 scale-110 border-white'
                              : 'border-black/15 hover:scale-110'
                          }`}
                        />
                      )
                    })}
                  </div>
                )}
              </div>

              <div className="pt-5">
                <label className="block text-sm text-black mb-2">Sort by</label>
                <select
                  value={sortBy}
                  onChange={(e) => setSortBy(e.target.value as SortOption)}
                  className="w-full rounded-full bg-white border border-[#DDD4DE] px-3.5 py-2 text-xs text-neutral-800 focus:outline-none focus:border-[#78446F] cursor-pointer"
                >
                  <option value="newest">Newest First</option>
                  <option value="oldest">Oldest First</option>
                  <option value="name-asc">Name (A - Z)</option>
                  <option value="favorites">Favorites First</option>
                </select>
              </div>
            </aside>

            {/* Grid Pakaian */}
            <section
              className={selectedItem ? 'lg:col-span-7' : 'lg:col-span-10'}
            >
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-5">
                <p className="text-sm text-black">
                  {filteredItems.length}{' '}
                  {filteredItems.length === 1 ? 'Item' : 'Items'}
                </p>

                <div className="flex items-center gap-2 bg-[#ECE8ED] rounded-full px-3.5 py-1.5 w-full sm:w-64">
                  <Search className="w-3.5 h-3.5 text-neutral-500 shrink-0" />
                  <input
                    type="text"
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                    placeholder="Search your clothes..."
                    className="w-full bg-transparent text-xs text-neutral-800 placeholder:text-neutral-500 focus:outline-none"
                  />
                </div>
              </div>

              <div
                className={`grid grid-cols-2 sm:grid-cols-3 gap-x-5 gap-y-6 ${
                  selectedItem ? 'xl:grid-cols-4' : 'lg:grid-cols-4 xl:grid-cols-5'
                }`}
              >
                {filteredItems.map((item) => {
                  const isFav = favorites.includes(item.id)
                  const isSelected = selectedItem?.id === item.id
                  return (
                    <div key={item.id} className="flex flex-col">
                      <div
                        onClick={() => setSelectedId(item.id)}
                        className={`relative aspect-[4/5] rounded-xl bg-[#D9D9D9] overflow-hidden cursor-pointer transition-all border-2 ${
                          isSelected
                            ? 'border-[#78446F] shadow-sm'
                            : 'border-transparent hover:border-[#C9AEC5]'
                        }`}
                      >
                        {item.image_no_bg_url || item.image_url ? (
                          <img
                            src={item.image_no_bg_url ?? item.image_url}
                            alt={item.name}
                            className="w-full h-full object-cover"
                          />
                        ) : (
                          <div className="w-full h-full flex items-center justify-center">
                            <span
                              className="w-12 h-12 rounded-full border border-black/10 shadow-xs"
                              style={{
                                backgroundColor:
                                  item.colors[0]?.hex ?? '#DFCEBC',
                              }}
                            />
                          </div>
                        )}

                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation()
                            toggleFavorite(item.id)
                          }}
                          aria-label="Toggle favorite"
                          className="absolute top-2.5 right-2.5 p-1 rounded-full hover:bg-white/60 transition-colors cursor-pointer"
                        >
                          <Heart
                            className={`w-4 h-4 ${
                              isFav
                                ? 'fill-[#78446F] text-[#78446F]'
                                : 'text-black stroke-[1.6]'
                            }`}
                          />
                        </button>
                      </div>

                      <button
                        type="button"
                        onClick={() => setSelectedId(item.id)}
                        className="mt-2 text-left text-sm text-black hover:text-[#78446F] truncate cursor-pointer"
                      >
                        {item.name}
                      </button>
                    </div>
                  )
                })}
              </div>
            </section>

            {/* Panel Detail Kanan (muncul saat diklik & bisa di-minimize) */}
            <AnimatePresence>
              {selectedItem && (
                <motion.aside
                  key="wardrobe-detail-panel"
                  initial={{ opacity: 0, x: 30 }}
                  animate={{ opacity: 1, x: 0 }}
                  exit={{ opacity: 0, x: 30 }}
                  transition={{ duration: 0.25, ease: 'easeOut' }}
                  className="lg:col-span-3 lg:pl-6 lg:border-l border-[#E6DFE7] lg:sticky lg:top-24"
                >
                  <div className="flex items-center justify-between mb-4">
                    <button
                      type="button"
                      onClick={() => setSelectedId(null)}
                      className="inline-flex items-center gap-1.5 text-sm text-black hover:text-[#78446F] cursor-pointer"
                    >
                      <ArrowLeft className="w-4 h-4 text-[#78446F]" />
                      <span>Back to Wardrobe</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => toggleFavorite(selectedItem.id)}
                      className="p-1 cursor-pointer"
                    >
                      <Heart
                        className={`w-4 h-4 ${
                          favorites.includes(selectedItem.id)
                            ? 'fill-[#78446F] text-[#78446F]'
                            : 'text-black stroke-[1.6]'
                        }`}
                      />
                    </button>
                  </div>

                  <div className="aspect-[4/5] w-full rounded-2xl bg-[#ECE7ED] border border-[#E6DFE7] overflow-hidden flex items-center justify-center mb-4">
                    {selectedItem.image_no_bg_url || selectedItem.image_url ? (
                      <img
                        src={
                          selectedItem.image_no_bg_url ?? selectedItem.image_url
                        }
                        alt={selectedItem.name}
                        className="w-full h-full object-cover"
                      />
                    ) : (
                      <span
                        className="w-20 h-20 rounded-full border border-black/10"
                        style={{
                          backgroundColor:
                            selectedItem.colors[0]?.hex ?? '#DFCEBC',
                        }}
                      />
                    )}
                  </div>

                  <h3 className="text-xl font-normal text-black">
                    {selectedItem.name}
                  </h3>
                  <p className="text-sm text-[#78446F] mt-0.5">
                    {CATEGORY_LABELS[selectedItem.category]} ·{' '}
                    {STYLE_LABELS[selectedItem.style]}
                  </p>

                  <div className="mt-4 flex flex-wrap gap-1.5">
                    <span className="px-3 py-1 rounded-full bg-[#78446F] text-white text-xs">
                      {PATTERN_LABELS[selectedItem.pattern]}
                    </span>
                    <span className="px-3 py-1 rounded-full bg-[#78446F] text-white text-xs">
                      {SILHOUETTE_LABELS[selectedItem.silhouette]}
                    </span>
                  </div>

                  <div className="mt-5 space-y-2">
                    <button
                      type="button"
                      onClick={() => handleGoTryOn(selectedItem)}
                      className="w-full py-2.5 px-5 rounded-full bg-[#78446F] hover:bg-[#64365C] text-white text-sm flex items-center justify-center gap-2 cursor-pointer"
                    >
                      <HangerIcon className="w-4 h-4" />
                      <span>Try On</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => router.push(`/lemari/${selectedItem.id}`)}
                      className="w-full py-2 px-5 rounded-full bg-white hover:bg-[#F3EBF2] border border-[#C9AEC5] text-[#5B2E53] text-xs flex items-center justify-center gap-1.5 cursor-pointer"
                    >
                      <ExternalLink className="w-3.5 h-3.5" />
                      <span>Detail &amp; Koreksi Atribut</span>
                    </button>
                  </div>
                </motion.aside>
              )}
            </AnimatePresence>
          </div>
        )}
      </div>
    </AppShell>
  )
}