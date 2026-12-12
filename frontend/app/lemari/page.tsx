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
  Plus,
  ExternalLink,
} from 'lucide-react'
import { AppShell } from '@/components/AppShell'
import { EmptyState, LoadingState } from '@/components/ui/states'
import { type ClothingItem } from '@/lib/mockWardrobe'
import { fetchClothes } from '@/lib/data'
import { getErrorMessage } from '@/lib/errors'
import {
  CATEGORY_LABELS,
  STYLE_LABELS,
  PATTERN_LABELS,
  SILHOUETTE_LABELS,
  type Style,
} from '@/lib/labels'

type StyleFilter = 'all' | Style
type SourceFilter = 'all' | 'wardrobe' | 'ecommerce'
type SortOption = 'newest' | 'oldest' | 'name-asc' | 'favorites'

const COLOR_FILTERS = [
  { name: 'Cokelat Espresso', hex: '#432C25' },
  { name: 'Cream Gading', hex: '#F3EAD9' },
  { name: 'Oatmeal Cream', hex: '#DDD6C9' },
  { name: 'Biru Garis', hex: '#889FB5' },
  { name: 'Hitam', hex: '#262629' },
  { name: 'Plum', hex: '#78446F' },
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

export default function LemariPage() {
  const router = useRouter()
  const [loading, setLoading] = useState(true)
  const [items, setItems] = useState<ClothingItem[]>([])
  const [styleFilter, setStyleFilter] = useState<StyleFilter>('all')
  const [sourceFilter, setSourceFilter] = useState<SourceFilter>('all')
  const [selectedColor, setSelectedColor] = useState<string | null>(null)
  const [showStyleBox, setShowStyleBox] = useState(true)
  const [showSourceBox, setShowSourceBox] = useState(true)
  const [showColorBox, setShowColorBox] = useState(true)
  const [sortBy, setSortBy] = useState<SortOption>('newest')
  const [search, setSearch] = useState('')
  const [favorites, setFavorites] = useState<string[]>([])
  const [selectedId, setSelectedId] = useState<string | null>(null)

  const [loadError, setLoadError] = useState<string | null>(null)

  useEffect(() => {
    fetchClothes()
      .then(setItems)
      .catch((err) => setLoadError(getErrorMessage(err)))
      .finally(() => setLoading(false))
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

  // Pilihan warna diambil dari warna dominan pakaian yang ada di lemari
  const colorFilters = useMemo(() => {
    const seen = new Map<string, { name: string; hex: string }>()
    for (const item of items) {
      const c = item.colors[0]
      if (c && !seen.has(c.hex) && ![...seen.values()].some((v) => v.name === c.name))
        seen.set(c.hex, { name: c.name, hex: c.hex })
    }
    return seen.size ? [...seen.values()].slice(0, 12) : COLOR_FILTERS
  }, [items])

  const selectedItem =
    selectedId !== null
      ? items.find((item) => item.id === selectedId) ?? null
      : null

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
          alt="Banner Lemari WearWise"
          onError={(e) => {
            e.currentTarget.style.display = 'none'
          }}
          className="absolute inset-0 w-full h-full object-cover object-center"
        />
        <div className="absolute inset-0 bg-[#4A2044]/15" />

        <div className="relative z-10 max-w-[1440px] mx-auto px-5 sm:px-8 py-9 sm:py-11 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h1 className="text-4xl sm:text-5xl font-normal text-white tracking-tight drop-shadow-xs">
              Lemari Saya
            </h1>
            <p className="mt-1.5 text-base sm:text-lg text-white/90">
              Atur. Padukan. Pakai Kembali.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <button
              type="button"
              onClick={() => router.push('/lemari/tambah')}
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-full bg-white hover:bg-[#F5ECF4] text-[#5B2E53] text-sm font-medium shadow-md transition-colors cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              <span>Unggah Pakaian</span>
            </button>
          </div>
        </div>
      </section>

      {/* KONTEN UTAMA (GRID VIEW) */}
      <div className="max-w-[1440px] w-full mx-auto px-5 sm:px-8 pt-6 pb-14">
        {loading ? (
          <LoadingState title="Memuat lemari pakaianmu..." />
        ) : loadError ? (
          <EmptyState
            title="Lemari gagal dimuat"
            description={loadError}
            actionLabel="Coba Lagi"
            onAction={() => window.location.reload()}
          />
        ) : items.length === 0 ? (
          <EmptyState
            title="Lemari masih kosong"
            description="Tambahkan foto pakaian dari lemarimu atau tangkapan layar toko online untuk mulai menyusun padu padan."
            actionLabel="Tambah Pakaian Pertama"
            onAction={() => router.push('/lemari/tambah')}
          />
        ) : (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-7 items-start">
            {/* Sidebar Filter */}
            <aside className="lg:col-span-2 lg:pr-5 lg:border-r border-[#E6DFE7]">
              <h2 className="text-xl font-normal text-black mb-5">Filter</h2>

              {/* Filter Gaya */}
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
                              {st === 'all' ? 'Semua' : STYLE_LABELS[st]}
                            </span>
                          </button>
                        )
                      }
                    )}
                  </div>
                )}
              </div>

              {/* Filter Sumber */}
              <div className="py-5 border-b border-[#EAE3EB]">
                <button
                  type="button"
                  onClick={() => setShowSourceBox(!showSourceBox)}
                  className="w-full flex items-center justify-between text-sm text-black mb-3 cursor-pointer"
                >
                  <span>Sumber</span>
                  {showSourceBox ? (
                    <ChevronUp className="w-4 h-4 text-[#78446F]" />
                  ) : (
                    <ChevronDown className="w-4 h-4 text-[#78446F]" />
                  )}
                </button>

                {showSourceBox && (
                  <div className="space-y-2">
                    {(
                      [
                        { key: 'all', label: 'Semua' },
                        { key: 'wardrobe', label: 'Lemari Sendiri' },
                        { key: 'ecommerce', label: 'Dari Toko' },
                      ] as const
                    ).map((src) => {
                      const active = sourceFilter === src.key
                      return (
                        <button
                          key={src.key}
                          type="button"
                          onClick={() => setSourceFilter(src.key)}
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
                          <span>{src.label}</span>
                        </button>
                      )
                    })}
                  </div>
                )}
              </div>

              {/* Filter Warna */}
              <div className="py-5 border-b border-[#EAE3EB]">
                <button
                  type="button"
                  onClick={() => setShowColorBox(!showColorBox)}
                  className="w-full flex items-center justify-between text-sm text-black mb-3 cursor-pointer"
                >
                  <span>Warna</span>
                  {showColorBox ? (
                    <ChevronUp className="w-4 h-4 text-[#78446F]" />
                  ) : (
                    <ChevronDown className="w-4 h-4 text-[#78446F]" />
                  )}
                </button>

                {showColorBox && (
                  <div className="grid grid-cols-5 gap-2">
                    {colorFilters.map((c) => {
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

              {/* Urutkan */}
              <div className="pt-5">
                <label className="block text-sm text-black mb-2">Urutkan</label>
                <select
                  value={sortBy}
                  onChange={(e) => setSortBy(e.target.value as SortOption)}
                  className="w-full rounded-full bg-white border border-[#DDD4DE] px-3.5 py-2 text-xs text-neutral-800 focus:outline-none focus:border-[#78446F] cursor-pointer"
                >
                  <option value="newest">Terbaru</option>
                  <option value="oldest">Terlama</option>
                  <option value="name-asc">Nama (A - Z)</option>
                  <option value="favorites">Favorit Dulu</option>
                </select>
              </div>
            </aside>

            {/* Grid Pakaian */}
            <section
              className={selectedItem ? 'lg:col-span-7' : 'lg:col-span-10'}
            >
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-5">
                <p className="text-sm text-black">
                  {filteredItems.length} Pakaian
                </p>

                <div className="flex items-center gap-2 bg-[#ECE8ED] rounded-full px-3.5 py-1.5 w-full sm:w-64">
                  <Search className="w-3.5 h-3.5 text-neutral-500 shrink-0" />
                  <input
                    type="text"
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                    placeholder="Cari pakaianmu..."
                    className="w-full bg-transparent text-xs text-neutral-800 placeholder:text-neutral-500 focus:outline-none"
                  />
                </div>
              </div>

              {filteredItems.length === 0 ? (
                <EmptyState
                  title="Tidak ada pakaian yang cocok dengan filter"
                  description="Coba reset filter atau cari dengan kata kunci lain."
                  actionLabel="Reset Filter"
                  onAction={() => {
                    setStyleFilter('all')
                    setSourceFilter('all')
                    setSelectedColor(null)
                    setSearch('')
                  }}
                />
              ) : (
                <div
                  className={`grid grid-cols-2 sm:grid-cols-3 gap-x-5 gap-y-6 ${
                    selectedItem
                      ? 'xl:grid-cols-4'
                      : 'lg:grid-cols-4 xl:grid-cols-5'
                  }`}
                >
                  {filteredItems.map((item) => {
                    const isFav = favorites.includes(item.id)
                    const isSelected = selectedItem?.id === item.id
                    return (
                      <div key={item.id} className="flex flex-col">
                        <div
                          onClick={() => setSelectedId(item.id)}
                          className={`relative aspect-[4/5] rounded-xl bg-[#F3EDF4] overflow-hidden cursor-pointer transition-all border-2 flex items-center justify-center ${
                            isSelected
                              ? 'border-[#78446F] shadow-sm'
                              : 'border-transparent hover:border-[#C9AEC5]'
                          }`}
                        >
                          {item.image_no_bg_url || item.image_url ? (
                            <img
                              src={item.image_no_bg_url ?? item.image_url}
                              alt={item.name}
                              className="w-full h-full object-contain p-3 drop-shadow-sm"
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
                            aria-label="Simpan favorit"
                            className="absolute top-2.5 right-2.5 p-1 rounded-full hover:bg-white/70 transition-colors cursor-pointer"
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
              )}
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
                      <span>Kembali ke Lemari</span>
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

                  <div className="aspect-[4/5] w-full rounded-2xl bg-[#F3EDF4] border border-[#E6DFE7] overflow-hidden flex items-center justify-center mb-4">
                    {selectedItem.image_no_bg_url || selectedItem.image_url ? (
                      <img
                        src={
                          selectedItem.image_no_bg_url ?? selectedItem.image_url
                        }
                        alt={selectedItem.name}
                        className="w-full h-full object-contain p-4 drop-shadow-sm"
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
                      <span>Coba Virtual</span>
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