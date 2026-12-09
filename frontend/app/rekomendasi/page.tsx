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
import { OUTFITS, type Category } from '@/data/outfits'
import GarmentPreview from '@/components/GarmentPreview'
import { AppShell } from '@/components/AppShell'

export default function RekomendasiPage() {
  const router = useRouter()
  const [isFemale, setIsFemale] = useState(true)
  const [category, setCategory] = useState<Category>('All')
  const [activeIndex, setActiveIndex] = useState(0)
  const [direction, setDirection] = useState(1)
  const [selectedColorIndex, setSelectedColorIndex] = useState(0)
  const [savedIds, setSavedIds] = useState<number[]>([])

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

  const availableOutfits = useMemo(
    () =>
      isFemale
        ? OUTFITS
        : OUTFITS.filter((item) => item.category !== 'Dresses'),
    [isFemale]
  )

  const filteredOutfits = useMemo(
    () =>
      category === 'All'
        ? availableOutfits
        : availableOutfits.filter((item) => item.category === category),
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
    setDirection(1)
    setActiveIndex((prev) => (prev + 1) % count)
    setSelectedColorIndex(0)
  }, [count])

  const handlePrev = useCallback(() => {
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
    if (info.offset.x < -60) handleNext()
    else if (info.offset.x > 60) handlePrev()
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
      <div className="relative w-full h-[calc(100vh-72px)] min-h-[560px] overflow-hidden flex flex-col justify-between py-4 px-4 sm:px-8 select-none">
        {/* Background Foto Walk-In Closet */}
        <img
          src="/images/bg-home-closet.jpg"
          alt="WearWise Closet Background"
          className="pointer-events-none absolute inset-0 w-full h-full object-cover object-center"
        />

        {/* Overlay Lembut */}
        <div className="pointer-events-none absolute inset-0 bg-gradient-to-b from-[#F7F3F7]/45 via-white/25 to-[#EFE7EF]/60 backdrop-blur-[1px]" />

        {/* Top Category Pill */}
        <div className="relative z-20 flex justify-center shrink-0">
          <div className="flex items-center gap-1 flex-wrap justify-center rounded-full bg-white/85 backdrop-blur-md border border-white/90 p-1 shadow-sm">
            {categories.map((cat) => {
              const isActive = category === cat
              return (
                <button
                  key={cat}
                  type="button"
                  onClick={() => handleCategoryChange(cat)}
                  className={`relative px-4 sm:px-5 py-1.5 rounded-full text-xs sm:text-sm tracking-wide transition-colors cursor-pointer ${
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
                  <span className="relative z-10">{cat}</span>
                </button>
              )
            })}
          </div>
        </div>

        {/* Left Floating Quick Controls */}
        <aside className="hidden sm:flex absolute left-5 top-1/2 -translate-y-1/2 z-20 flex-col items-center gap-3">
          <div className="flex flex-col items-center gap-2 rounded-full bg-white/85 backdrop-blur-md border border-white/90 p-2 shadow-md">
            <button
              type="button"
              onClick={() => router.push('/lemari')}
              title="Open My Wardrobe"
              className="w-9 h-9 rounded-full bg-[#78446F] text-white flex items-center justify-center shadow-xs hover:bg-[#64365C] transition-colors cursor-pointer"
            >
              <Shirt className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={toggleSave}
              title="Favorite Item"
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
            title="Shuffle Wardrobe Look"
            className="w-9 h-9 rounded-full bg-white/85 backdrop-blur-md border border-white/90 flex items-center justify-center text-[#78446F] hover:bg-white shadow-sm transition-colors cursor-pointer"
          >
            <Shuffle className="w-4 h-4" />
          </button>
        </aside>

        {/* Interactive Display Carousel Stage */}
        <div className="relative z-10 flex-1 min-h-0 flex flex-col items-center justify-center my-2">
          <h2 className="pointer-events-none absolute top-0 text-center text-5xl sm:text-7xl tracking-[0.14em] font-normal text-[#5B2E53]/20 uppercase">
            WearWise
          </h2>

          <div className="relative w-full max-w-5xl flex items-center justify-center">
            {/* Prev */}
            <button
              type="button"
              onClick={handlePrev}
              aria-label="Previous item"
              className="absolute left-0 sm:left-4 md:left-14 z-30 w-10 h-10 rounded-full bg-white/90 hover:bg-[#78446F] text-[#78446F] hover:text-white border border-white shadow-md flex items-center justify-center transition-all active:scale-95 cursor-pointer"
            >
              <ChevronLeft className="w-5 h-5" />
            </button>

            {/* Kartu Kaca Kiri */}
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
                className="w-24 h-28"
              />
              <div>
                <p className="text-xs font-medium text-neutral-900 line-clamp-1">
                  {prevOutfit.name}
                </p>
                <p className="text-[11px] text-[#78446F] font-sans mt-0.5">
                  {prevOutfit.styleTag} · {prevOutfit.matchScore}% Match
                </p>
              </div>
            </motion.button>

            {/* Model Preview Tengah */}
            <div className="relative w-[220px] sm:w-[260px] h-[44vh] max-h-[360px] min-h-[250px] flex items-end justify-center">
              <AnimatePresence mode="wait" custom={direction}>
                <motion.div
                  key={`${activeOutfit.id}-${activeColor.hex}`}
                  custom={direction}
                  drag="x"
                  dragConstraints={{ left: 0, right: 0 }}
                  dragElastic={0.25}
                  onDragEnd={handleDragEnd}
                  initial={{ opacity: 0, x: direction * 45, scale: 0.96 }}
                  animate={{ opacity: 1, x: 0, scale: 1 }}
                  exit={{ opacity: 0, x: direction * -45, scale: 0.96 }}
                  transition={{ duration: 0.32, ease: 'easeOut' }}
                  className="w-full h-full flex items-end justify-center cursor-grab active:cursor-grabbing"
                >
                  <GarmentPreview
                    type={activeOutfit.garmentType}
                    color={activeColor.hex}
                    imageUrl={activeOutfit.modelImage}
                    variant="model"
                    isFemale={isFemale}
                    className="h-full w-auto"
                  />
                </motion.div>
              </AnimatePresence>
            </div>

            {/* Kartu Kaca Kanan */}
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
                className="w-24 h-28"
              />
              <div>
                <p className="text-xs font-medium text-neutral-900 line-clamp-1">
                  {nextOutfit.name}
                </p>
                <p className="text-[11px] text-[#78446F] font-sans mt-0.5">
                  {nextOutfit.styleTag} · {nextOutfit.matchScore}% Match
                </p>
              </div>
            </motion.button>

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
                  className="w-20 h-24"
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

            {/* Next */}
            <button
              type="button"
              onClick={handleNext}
              aria-label="Next item"
              className="absolute right-0 sm:right-4 md:right-6 z-30 w-10 h-10 rounded-full bg-white/90 hover:bg-[#78446F] text-[#78446F] hover:text-white border border-white shadow-md flex items-center justify-center transition-all active:scale-95 cursor-pointer"
            >
              <ChevronRight className="w-5 h-5" />
            </button>
          </div>

          <p className="mt-2 px-3 py-0.5 rounded-full bg-white/65 backdrop-blur-xs text-[11px] text-[#5B2E53] font-sans">
            My Wardrobe Display · Swipe or click cards ({safeIndex + 1}/{count})
          </p>
        </div>

        {/* Bottom Glass Display Dock */}
        <div className="relative z-20 shrink-0 w-full max-w-xl mx-auto">
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl bg-white/88 backdrop-blur-xl border border-white/90 px-4 py-2.5 shadow-lg">
            <div className="flex items-center gap-3 min-w-[170px]">
              <div className="w-10 h-10 rounded-xl bg-[#F4ECF4] border border-[#E4D6E5] flex items-center justify-center p-1">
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
                  {activeOutfit.matchScore}% Match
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
              <span>Try On</span>
            </button>
          </div>
        </div>
      </div>
    </AppShell>
  )
}