'use client'

import { useState, useEffect, useCallback, useMemo } from 'react'
import { useRouter } from 'next/navigation'
import { motion, AnimatePresence, type PanInfo } from 'framer-motion'
import {
  ChevronLeft,
  ChevronRight,
  Heart,
  Sparkles,
  Shirt,
  Shuffle,
} from 'lucide-react'
import { OUTFITS, type Category, type Outfit as ShowcaseOutfit } from '@/data/outfits'
import { api, isApiConfigured, type ApiOutfit } from '@/lib/api'
import { defaultClothingName } from '@/lib/data'
import { isBottomCategory } from '@/lib/mockWardrobe'

/** Skor backend 0-100 (stub lama 0-1) -> persen bulat. */
const pct = (s: number) => Math.round(s <= 1 ? s * 100 : s)

/** Ubah outfit rekomendasi backend menjadi kartu showroom Beranda. */
function toShowcase(o: ApiOutfit, idx: number): ShowcaseOutfit {
  const topName = o.top.name?.trim() || defaultClothingName(o.top)
  const bottomName = o.bottom ? o.bottom.name?.trim() || defaultClothingName(o.bottom) : ''
  const cat = o.top.category
  return {
    id: idx + 1,
    name: bottomName ? `${topName} + ${bottomName}` : topName,
    category:
      cat === 'terusan'
        ? 'Dresses'
        : cat === 'jaket_outer'
          ? 'Outerwear'
          : isBottomCategory(cat)
            ? 'Bottoms'
            : 'Tops',
    styleTag: o.top.style === 'formal' ? 'Formal' : o.top.style === 'sporty' ? 'Sporty' : 'Kasual',
    matchScore: pct(o.score),
    garmentType: cat === 'terusan' ? 'dress' : cat === 'jaket_outer' ? 'jacket' : 'shirt',
    // Satu warna per nama (dipakai sebagai key di daftar warna)
    colors: [...o.top.colors, ...(o.bottom?.colors ?? [])]
      .filter((c, i, all) => all.findIndex((x) => x.name === c.name) === i)
      .slice(0, 4)
      .map((c) => ({ name: c.name, hex: c.hex })),
    garmentImage: o.top.image_no_bg_url ?? o.top.image_url ?? undefined,
    // Hasil pra-render try-on (ruang pas) jika sudah selesai
    modelImage:
      (o.tryon?.status === 'done' ? o.tryon.result_url : null) ??
      o.top.image_no_bg_url ??
      o.top.image_url ??
      undefined,
  }
}
import GarmentPreview from '@/components/GarmentPreview'
import { AppShell } from '@/components/AppShell'

const CATEGORY_LABELS: Record<Category, string> = {
  All: 'Semua',
  Tops: 'Atasan',
  Outerwear: 'Luaran',
  Bottoms: 'Bawahan',
  Dresses: 'Gaun',
}

export default function BerandaPage() {
  const router = useRouter()
  const [isFemale, setIsFemale] = useState(true)
  const [category, setCategory] = useState<Category>('All')
  const [activeIndex, setActiveIndex] = useState(0)
  const [direction, setDirection] = useState(1)
  const [selectedColorIndex, setSelectedColorIndex] = useState(0)
  const [savedIds, setSavedIds] = useState<number[]>([])
  // Mode API: rekomendasi pribadi dari GET /recommend/outfits
  const [apiOutfits, setApiOutfits] = useState<ApiOutfit[] | null>(null)
  const [apiNotice, setApiNotice] = useState<string | null>(null)

  useEffect(() => {
    if (!isApiConfigured) return
    api
      .outfits(10)
      .then((list) => {
        setApiOutfits(list)
        if (list.length === 0)
          setApiNotice('Tambahkan minimal 1 atasan dan 1 bawahan ke lemari untuk melihat rekomendasi pribadimu. Sementara ini contoh dari WearWise.')
      })
      .catch((err) => {
        const code = (err as { code?: string }).code
        setApiNotice(
          code === 'profile_required'
            ? 'Lengkapi profil tubuh dulu agar rekomendasi disesuaikan denganmu. Sementara ini contoh dari WearWise.'
            : 'Rekomendasi pribadi belum bisa dimuat. Sementara ini contoh dari WearWise.'
        )
      })
  }, [])

  useEffect(() => {
    try {
      const raw = localStorage.getItem('wearwise_onboarding')
      if (raw) {
        const parsed = JSON.parse(raw) as { gender?: string }
        setIsFemale(parsed.gender !== 'Cowok')
      }
    } catch {
      // pakai default true
    }
  }, [])

  const categories: Category[] = useMemo(
    () =>
      isFemale
        ? ['All', 'Tops', 'Outerwear', 'Bottoms', 'Dresses']
        : ['All', 'Tops', 'Outerwear', 'Bottoms'],
    [isFemale]
  )

  const sourceOutfits = useMemo(
    () => (apiOutfits && apiOutfits.length ? apiOutfits.map(toShowcase) : OUTFITS),
    [apiOutfits]
  )

  const availableOutfits = useMemo(
    () =>
      isFemale
        ? sourceOutfits
        : sourceOutfits.filter((item) => item.category !== 'Dresses'),
    [isFemale, sourceOutfits]
  )

  const filteredOutfits = useMemo(
    () =>
      category === 'All'
        ? availableOutfits
        : availableOutfits.filter((item) => item.category === category).length
          ? availableOutfits.filter((item) => item.category === category)
          : availableOutfits,
    [availableOutfits, category]
  )

  const count = filteredOutfits.length
  const safeIndex = activeIndex % count
  const activeOutfit = filteredOutfits[safeIndex]
  const activeColor =
    activeOutfit.colors[selectedColorIndex] ?? activeOutfit.colors[0]

  const prevIndex = (safeIndex - 1 + count) % count
  const nextIndex = (safeIndex + 1) % count
  const nextSecondIndex = (safeIndex + 2) % count

  const prevOutfit = filteredOutfits[prevIndex]
  const nextOutfit = filteredOutfits[nextIndex]
  const nextSecondOutfit = filteredOutfits[nextSecondIndex]

  const handleNext = useCallback(() => {
    if (count <= 1) return
    setDirection(1)
    setActiveIndex((prev) => (prev + 1) % count)
    setSelectedColorIndex(0)
  }, [count])

  const handlePrev = useCallback(() => {
    if (count <= 1) return
    setDirection(-1)
    setActiveIndex((prev) => (prev - 1 + count) % count)
    setSelectedColorIndex(0)
  }, [count])

  const handleShuffle = () => {
    if (count <= 1) return
    let randomIdx = Math.floor(Math.random() * count)
    if (randomIdx === safeIndex) randomIdx = (safeIndex + 1) % count
    setDirection(1)
    setActiveIndex(randomIdx)
    setSelectedColorIndex(0)
  }

  const handleCategoryChange = (newCat: Category) => {
    setCategory(newCat)
    setActiveIndex(0)
    setSelectedColorIndex(0)
  }

  const handleDragEnd = (
    _event: MouseEvent | TouchEvent | PointerEvent,
    info: PanInfo
  ) => {
    if (info.offset.x < -50) handleNext()
    else if (info.offset.x > 50) handlePrev()
  }

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'ArrowRight') handleNext()
      if (e.key === 'ArrowLeft') handlePrev()
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [handleNext, handlePrev])

  const toggleSave = () => {
    setSavedIds((prev) =>
      prev.includes(activeOutfit.id)
        ? prev.filter((id) => id !== activeOutfit.id)
        : [...prev, activeOutfit.id]
    )
  }

  const handleGoTryOn = () => {
    const apiOutfit =
      apiOutfits && apiOutfits.length ? apiOutfits[activeOutfit.id - 1] : undefined
    if (apiOutfit) {
      // Kirim id pakaian asli ke halaman Coba Virtual
      sessionStorage.setItem(
        'wearwise_tryon_item',
        JSON.stringify({
          id: apiOutfit.top.id,
          bottom_id: apiOutfit.bottom?.id ?? null,
          name: activeOutfit.name,
          color: activeColor.hex,
        })
      )
      router.push('/tryon')
      return
    }
    sessionStorage.setItem(
      'wearwise_tryon_item',
      JSON.stringify({
        id: activeOutfit.id,
        name: activeOutfit.name,
        color: activeColor.hex,
        image: activeOutfit.garmentImage,
      })
    )
    router.push('/tryon')
  }

  const isSaved = savedIds.includes(activeOutfit.id)

  return (
    <AppShell fullBleed>
      <div className="relative w-full min-h-[calc(100vh-72px)] lg:h-[calc(100vh-72px)] overflow-hidden flex flex-col justify-between py-4 px-3 sm:px-8 pb-20 md:pb-5 select-none">
        {/* Background Foto Walk-In Closet */}
        <img
          src="/images/bg-home-closet.jpg"
          alt="Latar Lemari WearWise"
          className="pointer-events-none absolute inset-0 w-full h-full object-cover object-center"
        />

        {/* Overlay Lembut */}
        <div className="pointer-events-none absolute inset-0 bg-gradient-to-b from-[#2A1727]/20 via-white/15 to-[#EFE7EF]/55 backdrop-blur-[1px]" />

        {apiNotice && (
          <div className="relative z-20 mx-auto mb-2 max-w-xl rounded-full bg-white/90 border border-[#E5D6E4] px-4 py-1.5 text-center text-xs font-sans text-[#5B2E53] shadow-xs">
            {apiNotice}
          </div>
        )}

        {/* Pil Kategori Atas */}
        <div className="relative z-20 flex justify-center shrink-0">
          <div className="flex items-center gap-1 flex-wrap justify-center rounded-full bg-white/85 backdrop-blur-md border border-white/90 p-1 shadow-sm">
            {categories.map((cat) => {
              const isActive = category === cat
              return (
                <button
                  key={cat}
                  type="button"
                  onClick={() => handleCategoryChange(cat)}
                  className={`relative px-3.5 sm:px-5 py-1.5 rounded-full text-xs sm:text-sm tracking-wide transition-colors cursor-pointer ${
                    isActive
                      ? 'text-white font-medium'
                      : 'text-[#6A4564] hover:text-[#4A2545]'
                  }`}
                >
                  {isActive && (
                    <motion.span
                      layoutId="activeCategoryPill"
                      transition={{
                        type: 'spring',
                        stiffness: 400,
                        damping: 32,
                      }}
                      className="absolute inset-0 rounded-full bg-[#78446F] shadow-xs"
                    />
                  )}
                  <span className="relative z-10">{CATEGORY_LABELS[cat]}</span>
                </button>
              )
            })}
          </div>
        </div>

        {/* Kontrol Cepat Kiri */}
        <aside className="hidden sm:flex absolute left-5 top-1/2 -translate-y-1/2 z-20 flex-col items-center gap-3">
          <div className="flex flex-col items-center gap-2 rounded-full bg-white/85 backdrop-blur-md border border-white/90 p-2 shadow-md">
            <button
              type="button"
              onClick={() => router.push('/lemari')}
              title="Buka Lemari Saya"
              className="w-9 h-9 rounded-full bg-[#78446F] text-white flex items-center justify-center shadow-xs hover:bg-[#64365C] transition-colors cursor-pointer"
            >
              <Shirt className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={toggleSave}
              title="Simpan Favorit"
              className={`w-9 h-9 rounded-full flex items-center justify-center transition-colors cursor-pointer ${
                isSaved
                  ? 'bg-[#EFE0EE] text-[#78446F]'
                  : 'text-[#6A4564] hover:bg-[#F3EBF2]'
              }`}
            >
              <Heart className={`w-4 h-4 ${isSaved ? 'fill-current' : ''}`} />
            </button>
          </div>

          <button
            type="button"
            onClick={handleShuffle}
            title="Acak Tampilan Lemari"
            className="w-9 h-9 rounded-full bg-white/85 backdrop-blur-md border border-white/90 flex items-center justify-center text-[#78446F] hover:bg-white shadow-sm transition-colors cursor-pointer"
          >
            <Shuffle className="w-4 h-4" />
          </button>
        </aside>

        {/* Panggung Carousel Interaktif */}
        <div className="relative z-10 flex-1 min-h-0 flex flex-col items-center justify-center my-2">
          {/* Tulisan WearWise Warna Putih */}
          <h2 className="pointer-events-none absolute top-0 text-center text-4xl sm:text-6xl lg:text-7xl tracking-[0.16em] font-normal text-white/90 drop-shadow-[0_2px_14px_rgba(0,0,0,0.22)] uppercase">
            WearWise
          </h2>

          <div className="relative w-full max-w-5xl flex items-center justify-center pt-4">
            {/* Tombol Sebelumnya */}
            {count > 1 && (
              <button
                type="button"
                onClick={handlePrev}
                aria-label="Item sebelumnya"
                className="absolute left-0 sm:left-4 md:left-14 z-30 w-9 h-9 sm:w-10 sm:h-10 rounded-full bg-white/90 hover:bg-[#78446F] text-[#78446F] hover:text-white border border-white shadow-md flex items-center justify-center transition-all active:scale-95 cursor-pointer"
              >
                <ChevronLeft className="w-5 h-5" />
              </button>
            )}

            {/* Kartu Kaca Kiri */}
            {count > 1 && (
              <motion.button
                type="button"
                key={`prev-${prevOutfit.id}`}
                onClick={handlePrev}
                initial={{ opacity: 0, x: -30 }}
                animate={{ opacity: 1, x: 0 }}
                whileHover={{ scale: 1.04 }}
                className="hidden md:flex flex-col items-center justify-between w-40 h-52 p-3.5 mr-7 rounded-2xl bg-white/75 backdrop-blur-md border border-white/85 shadow-lg text-center cursor-pointer"
              >
                <GarmentPreview
                  type={prevOutfit.garmentType}
                  color={prevOutfit.colors[0].hex}
                  imageUrl={prevOutfit.garmentImage}
                  variant="card"
                  className="w-24 h-28 drop-shadow-sm"
                />
                <div>
                  <p className="text-xs font-medium text-neutral-900 line-clamp-1">
                    {prevOutfit.name}
                  </p>
                  <p className="text-[11px] text-[#78446F] font-sans mt-0.5">
                    {prevOutfit.styleTag} · {prevOutfit.matchScore}% Cocok
                  </p>
                </div>
              </motion.button>
            )}

            {/* Pratinjau Model Tengah (Ganti Outfit Responsif) */}
            <div className="relative w-[220px] sm:w-[270px] md:w-[300px] h-[46vh] sm:h-[52vh] max-h-[430px] min-h-[280px] flex items-end justify-center">
              <AnimatePresence mode="wait" custom={direction}>
                <motion.div
                  key={`${activeOutfit.id}-${activeColor.hex}`}
                  custom={direction}
                  drag={count > 1 ? 'x' : false}
                  dragConstraints={{ left: 0, right: 0 }}
                  dragElastic={0.25}
                  onDragEnd={handleDragEnd}
                  initial={{ opacity: 0, x: direction * 40, scale: 0.96 }}
                  animate={{ opacity: 1, x: 0, scale: 1 }}
                  exit={{ opacity: 0, x: direction * -40, scale: 0.96 }}
                  transition={{ duration: 0.28, ease: 'easeOut' }}
                  className="w-full h-full flex items-end justify-center cursor-grab active:cursor-grabbing"
                >
                  <GarmentPreview
                    type={activeOutfit.garmentType}
                    color={activeColor.hex}
                    imageUrl={activeOutfit.modelImage}
                    variant="model"
                    isFemale={isFemale}
                    className="h-full w-auto max-w-full drop-shadow-[0_14px_24px_rgba(32,16,30,0.25)]"
                  />
                </motion.div>
              </AnimatePresence>
            </div>

            {/* Kartu Kaca Kanan */}
            {count > 1 && (
              <motion.button
                type="button"
                key={`next-${nextOutfit.id}`}
                onClick={handleNext}
                initial={{ opacity: 0, x: 30 }}
                animate={{ opacity: 1, x: 0 }}
                whileHover={{ scale: 1.04 }}
                className="hidden md:flex flex-col items-center justify-between w-40 h-52 p-3.5 ml-7 rounded-2xl bg-white/75 backdrop-blur-md border border-white/85 shadow-lg text-center cursor-pointer"
              >
                <GarmentPreview
                  type={nextOutfit.garmentType}
                  color={nextOutfit.colors[0].hex}
                  imageUrl={nextOutfit.garmentImage}
                  variant="card"
                  className="w-24 h-28 drop-shadow-sm"
                />
                <div>
                  <p className="text-xs font-medium text-neutral-900 line-clamp-1">
                    {nextOutfit.name}
                  </p>
                  <p className="text-[11px] text-[#78446F] font-sans mt-0.5">
                    {nextOutfit.styleTag} · {nextOutfit.matchScore}% Cocok
                  </p>
                </div>
              </motion.button>
            )}

            {/* Kartu Kaca Kanan Belakang */}
            {count > 2 && (
              <button
                type="button"
                onClick={handleNext}
                className="hidden xl:flex flex-col items-center justify-between w-32 h-44 p-2.5 ml-3 rounded-2xl bg-white/55 backdrop-blur-sm border border-white/70 opacity-80 scale-90 hover:opacity-100 transition-opacity text-center cursor-pointer"
              >
                <GarmentPreview
                  type={nextSecondOutfit.garmentType}
                  color={nextSecondOutfit.colors[0].hex}
                  imageUrl={nextSecondOutfit.garmentImage}
                  variant="card"
                  className="w-20 h-24 drop-shadow-sm"
                />
                <div>
                  <p className="text-[11px] font-medium text-neutral-800 line-clamp-1">
                    {nextSecondOutfit.name}
                  </p>
                  <p className="text-[10px] text-[#78446F] font-sans">
                    {nextSecondOutfit.styleTag}
                  </p>
                </div>
              </button>
            )}

            {/* Tombol Berikutnya */}
            {count > 1 && (
              <button
                type="button"
                onClick={handleNext}
                aria-label="Item berikutnya"
                className="absolute right-0 sm:right-4 md:right-6 z-30 w-9 h-9 sm:w-10 sm:h-10 rounded-full bg-white/90 hover:bg-[#78446F] text-[#78446F] hover:text-white border border-white shadow-md flex items-center justify-center transition-all active:scale-95 cursor-pointer"
              >
                <ChevronRight className="w-5 h-5" />
              </button>
            )}
          </div>

          <p className="mt-2 px-3 py-0.5 rounded-full bg-white/70 backdrop-blur-xs text-[11px] text-[#5B2E53] font-sans">
            Tampilan Lemari Saya · Geser atau klik kartu ({safeIndex + 1}/
            {count})
          </p>
        </div>

        {/* Dock Kaca Bawah */}
        <div className="relative z-20 shrink-0 w-full max-w-xl mx-auto">
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl bg-white/88 backdrop-blur-xl border border-white/90 px-3.5 sm:px-4 py-2.5 shadow-lg">
            <div className="flex items-center gap-3 min-w-[160px]">
              <div className="w-10 h-10 rounded-xl bg-[#F4ECF4] border border-[#E4D6E5] flex items-center justify-center p-1 shrink-0">
                <GarmentPreview
                  type={activeOutfit.garmentType}
                  color={activeColor.hex}
                  imageUrl={activeOutfit.garmentImage}
                  variant="card"
                  className="w-8 h-8"
                />
              </div>
              <div>
                <p className="text-sm font-medium leading-tight text-black">
                  {activeOutfit.name}
                </p>
                <p className="text-xs text-[#78446F] font-sans">
                  {activeOutfit.styleTag} · {activeColor.name} ·{' '}
                  {activeOutfit.matchScore}% Cocok
                </p>
              </div>
            </div>

            <div className="flex items-center gap-2">
              {activeOutfit.colors.map((c, idx) => (
                <button
                  key={c.name}
                  type="button"
                  onClick={() => setSelectedColorIndex(idx)}
                  title={c.name}
                  style={{ backgroundColor: c.hex }}
                  className={`w-6 h-6 rounded-full border-2 transition-transform cursor-pointer ${
                    selectedColorIndex === idx
                      ? 'border-white ring-2 ring-[#78446F] scale-110 shadow-xs'
                      : 'border-black/15 hover:scale-105'
                  }`}
                />
              ))}
            </div>

            <button
              type="button"
              onClick={handleGoTryOn}
              className="flex items-center gap-1.5 px-5 py-2 rounded-full bg-[#78446F] hover:bg-[#64365C] text-white text-xs sm:text-sm font-sans font-medium tracking-wide shadow-xs transition-colors cursor-pointer"
            >
              <Sparkles className="w-3.5 h-3.5" />
              <span>Coba Virtual</span>
            </button>
          </div>
        </div>
      </div>
    </AppShell>
  )
}