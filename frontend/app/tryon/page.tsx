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
import { loadTryonHistory, saveTryonHistory, isBottomCategory } from '@/lib/mockWardrobe'
import {
  api,
  isApiConfigured,
  waitForTryon,
  dataUrlToBlob,
  type ApiClothing,
  type ApiOutfit,
} from '@/lib/api'
import { defaultClothingName } from '@/lib/data'
import { getErrorMessage } from '@/lib/errors'

type StyleFilter = 'Semua' | 'Kasual' | 'Formal'
type WardrobeTab = 'Atasan' | 'Bawahan'
type StageMode = 'photo' | 'live' | 'rendering' | 'hd-result'

interface MatchLook {
  score: number
  label: string
  colorHarmony: number
  bodyShape: number
  styleCompatibility: number
  reason: string
}

interface WardrobeItem {
  id: number | string
  name: string
  category: WardrobeTab
  isDress?: boolean
  style: Exclude<StyleFilter, 'Semua'>
  color: string
  colorName: string
  image: string
  modelImage: string
  look: MatchLook
}

interface ComboPreset {
  topId: number | string | null
  bottomId: number | string | null
  title: string
  modelImage: string
  look: MatchLook
}

const BASE_MODEL_IMAGE = '/images/outfits/model-base.png'

const COLOR_SWATCHES = [
  { hex: '#432C25', name: 'Cokelat Espresso' },
  { hex: '#F3EAD9', name: 'Cream Gading' },
  { hex: '#DDD6C9', name: 'Oatmeal Cream' },
  { hex: '#889FB5', name: 'Biru Garis' },
  { hex: '#262629', name: 'Hitam' },
  { hex: '#78446F', name: 'Plum' },
]

const WARDROBE_ITEMS: WardrobeItem[] = [
  {
    id: 1,
    name: 'Blus Asimetris Espresso',
    category: 'Atasan',
    style: 'Formal',
    color: '#432C25',
    colorName: 'Cokelat Espresso',
    image: '/images/outfits/garment-top-espresso.png',
    modelImage: '/images/outfits/model-top-espresso.png',
    look: {
      score: 95,
      label: 'Sangat Cocok',
      colorHarmony: 96,
      bodyShape: 94,
      styleCompatibility: 95,
      reason:
        'Warna cokelat espresso mempertegas undertone hangat kulitmu, sementara potongan kerah asimetrisnya memberi siluet pinggang yang rapi dan elegan.',
    },
  },
  {
    id: 2,
    name: 'Jaket Bomber Cream',
    category: 'Atasan',
    style: 'Kasual',
    color: '#F3EAD9',
    colorName: 'Cream Gading',
    image: '/images/outfits/garment-outer-bomber.png',
    modelImage: '/images/outfits/model-outer-bomber.png',
    look: {
      score: 93,
      label: 'Sangat Cocok',
      colorHarmony: 94,
      bodyShape: 91,
      styleCompatibility: 94,
      reason:
        'Nuansa cream gading membuat wajah tampak cerah dan volume lengan bomber menyeimbangkan proporsi bahu hingga pinggul dengan santai.',
    },
  },
  {
    id: 4,
    name: 'Gaun Kemeja Garis Biru',
    category: 'Atasan',
    isDress: true,
    style: 'Formal',
    color: '#889FB5',
    colorName: 'Biru Garis',
    image: '/images/outfits/garment-dress-striped.png',
    modelImage: '/images/outfits/model-dress-striped.png',
    look: {
      score: 96,
      label: 'Sangat Cocok',
      colorHarmony: 95,
      bodyShape: 97,
      styleCompatibility: 96,
      reason:
        'Motif garis vertikal memberi efek lebih jenjang, dan ikat pinggang A-line menonjolkan proporsi tubuh dengan rapi untuk gaya smart-casual.',
    },
  },
  {
    id: 3,
    name: 'Celana Corduroy Lebar',
    category: 'Bawahan',
    style: 'Kasual',
    color: '#DDD6C9',
    colorName: 'Oatmeal Cream',
    image: '/images/outfits/garment-bottom-corduroy.png',
    modelImage: '/images/outfits/model-bottom-corduroy.png',
    look: {
      score: 94,
      label: 'Sangat Cocok',
      colorHarmony: 95,
      bodyShape: 93,
      styleCompatibility: 94,
      reason:
        'Potongan high-waist lebar dengan tekstur corduroy vertikal memanjangkan siluet kaki dan warna oatmeal cream sangat mudah dipadukan.',
    },
  },
]

// Daftar kombinasi Mix & Match (Atasan + Bawahan) sesuai PRD Hal. 15
const MIX_MATCH_COMBOS: Record<string, { modelImage: string; look: MatchLook }> =
  {
    '1+3': {
      modelImage: '/images/outfits/model-combo-espresso-corduroy.png',
      look: {
        score: 97,
        label: 'Sangat Cocok',
        colorHarmony: 98,
        bodyShape: 96,
        styleCompatibility: 97,
        reason:
          'Perpaduan earth-tone cokelat espresso dan celana corduroy oatmeal cream sangat harmonis untuk undertone hangat. Siluet blus asimetris pas badan dan celana lebar menyeimbangkan proporsi tubuh dengan elegan.',
      },
    },
    '2+3': {
      modelImage: '/images/outfits/model-combo-bomber-corduroy.png',
      look: {
        score: 95,
        label: 'Sangat Cocok',
        colorHarmony: 96,
        bodyShape: 94,
        styleCompatibility: 95,
        reason:
          'Gaya monokrom lembut cream gading dan oatmeal cream menciptakan tampilan kasual minimalis yang bersih, hangat, dan tampak lebih jenjang.',
      },
    },
  }

// Preset untuk tombol "Coba Tampilan Lain" & kartu "Rekomendasi Outfit AI"
const AI_COMBO_PRESETS: ComboPreset[] = [
  {
    topId: 1,
    bottomId: 3,
    title: 'Blus Espresso + Corduroy',
    modelImage: '/images/outfits/model-combo-espresso-corduroy.png',
    look: MIX_MATCH_COMBOS['1+3'].look,
  },
  {
    topId: 2,
    bottomId: 3,
    title: 'Bomber Cream + Corduroy',
    modelImage: '/images/outfits/model-combo-bomber-corduroy.png',
    look: MIX_MATCH_COMBOS['2+3'].look,
  },
  {
    topId: 4,
    bottomId: null,
    title: 'Gaun Garis Biru',
    modelImage: '/images/outfits/model-dress-striped.png',
    look: WARDROBE_ITEMS[2].look,
  },
  {
    topId: 1,
    bottomId: null,
    title: 'Blus Espresso + Hitam',
    modelImage: '/images/outfits/model-top-espresso.png',
    look: WARDROBE_ITEMS[0].look,
  },
]

const DEFAULT_LOOK: MatchLook = {
  score: 90,
  label: 'Cocok',
  colorHarmony: 90,
  bodyShape: 90,
  styleCompatibility: 90,
  reason:
    'Pilih 1 Atasan dan 1 Bawahan di kolom Lemari Saya untuk melihat hasil Mix & Match dan skor kecocokan gabungannya.',
}

// ------------------------------------------------------------------ mode API (backend asli)
const pct = (s: number) => Math.round(s <= 1 ? s * 100 : s)

function lookLabel(score: number) {
  return score >= 85 ? 'Sangat Cocok' : score >= 70 ? 'Cocok' : score >= 55 ? 'Cukup Cocok' : 'Kurang Cocok'
}

function outfitLook(o: ApiOutfit): MatchLook {
  const score = pct(o.score)
  return {
    score,
    label: lookLabel(score),
    colorHarmony: pct(o.components.color),
    bodyShape: pct(o.components.body),
    styleCompatibility: pct(o.components.undertone),
    reason: o.reasons.join(' '),
  }
}

function apiToWardrobeItem(c: ApiClothing): WardrobeItem {
  const image = c.image_no_bg_url ?? c.image_url ?? BASE_MODEL_IMAGE
  return {
    id: c.id,
    name: c.name?.trim() || defaultClothingName(c),
    category: isBottomCategory(c.category) ? 'Bawahan' : 'Atasan',
    isDress: c.category === 'terusan',
    style: c.style === 'formal' ? 'Formal' : 'Kasual',
    color: c.colors[0]?.hex ?? '#DFCEBC',
    colorName: c.colors[0]?.name ?? '-',
    image,
    modelImage: image,
    look: {
      ...DEFAULT_LOOK,
      reason: 'Pilih pasangannya (atasan + bawahan) untuk melihat skor kecocokan dari AI.',
    },
  }
}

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
  const [styleFilter, setStyleFilter] = useState<StyleFilter>('Semua')
  const [search, setSearch] = useState('')
  const [showColors, setShowColors] = useState(true)
  const [selectedColor, setSelectedColor] = useState<string | null>(null)
  const [activeTab, setActiveTab] = useState<WardrobeTab>('Atasan')
  // Default langsung menampilkan Mix & Match: Blus Espresso (slot 0) + Celana Corduroy (slot 1)
  const [slots, setSlots] = useState<(WardrobeItem | null)[]>(
    isApiConfigured
      ? [null, null, null, null]
      : [WARDROBE_ITEMS[0], WARDROBE_ITEMS[3], null, null]
  )

  // State mode API
  const [apiItems, setApiItems] = useState<WardrobeItem[] | null>(null)
  const [apiPresets, setApiPresets] = useState<ComboPreset[]>([])
  const [prerenderByKey, setPrerenderByKey] = useState<Record<string, string>>({})
  const [personPhoto, setPersonPhoto] = useState<string | null>(null)
  const [apiLook, setApiLook] = useState<MatchLook | null>(null)
  const [apiOutfitId, setApiOutfitId] = useState<string | null>(null)
  const [tryonJobId, setTryonJobId] = useState<string | null>(null)
  const items = isApiConfigured ? (apiItems ?? []) : WARDROBE_ITEMS
  // Mode API: pilihan warna = warna dominan pakaian di lemari pengguna
  const colorSwatches = isApiConfigured
    ? items
        .map((w) => ({ hex: w.color, name: w.colorName }))
        .filter((c, i, all) => all.findIndex((x) => x.hex === c.hex) === i)
        .slice(0, 8)
    : COLOR_SWATCHES
  const presets = isApiConfigured ? apiPresets : AI_COMBO_PRESETS

  // Muat lemari, foto profil, dan rekomendasi (beserta hasil pra-render) dari backend
  useEffect(() => {
    if (!isApiConfigured) return
    api
      .listClothes()
      .then((list) => setApiItems(list.map(apiToWardrobeItem)))
      .catch((err) => {
        setApiItems([])
        showToast(getErrorMessage(err), 'error')
      })
    api
      .getProfile()
      .then((p) => setPersonPhoto(p.body_photo_url ?? null))
      .catch(() => setPersonPhoto(null))
    api
      .outfits(5)
      .then((list) => {
        const byKey: Record<string, string> = {}
        setApiPresets(
          list.map((o) => {
            const done = o.tryon?.status === 'done' ? o.tryon.result_url : null
            if (done) byKey[`${o.top.id}+${o.bottom?.id ?? ''}`] = done
            const topName = o.top.name?.trim() || defaultClothingName(o.top)
            const bottomName = o.bottom ? o.bottom.name?.trim() || defaultClothingName(o.bottom) : ''
            return {
              topId: o.top.id,
              bottomId: o.bottom?.id ?? null,
              title: bottomName ? `${topName} + ${bottomName}` : topName,
              modelImage: done ?? o.top.image_no_bg_url ?? o.top.image_url ?? BASE_MODEL_IMAGE,
              look: outfitLook(o),
            }
          })
        )
        setPrerenderByKey(byKey)
      })
      .catch(() => setApiPresets([]))
  }, [showToast])
  const [zoomed, setZoomed] = useState(false)
  const [saved, setSaved] = useState(false)
  const [presetIndex, setPresetIndex] = useState(0)

  // State Render HD (PRD Hal. 15)
  const [renderSeconds, setRenderSeconds] = useState(0)
  const [renderStatusText, setRenderStatusText] = useState('Dalam antrean...')
  const [hdResultImage, setHdResultImage] = useState<string | null>(null)
  const [comparePos, setComparePos] = useState(55)
  const [ratingDetail, setRatingDetail] = useState(5)
  const [ratingColor, setRatingColor] = useState(5)
  const [ratingNatural, setRatingNatural] = useState(5)
  const [feedbackSent, setFeedbackSent] = useState(false)

  // Terima item yang dikirim dari halaman Beranda atau Lemari
  useEffect(() => {
    if (items.length === 0) return
    try {
      const raw = sessionStorage.getItem('wearwise_tryon_item')
      if (!raw) return
      const incoming = JSON.parse(raw) as {
        id: number | string
        bottom_id?: string | null
        name: string
        color: string
        image?: string
      }

      if (isApiConfigured && incoming.bottom_id) {
        const top = items.find((w) => String(w.id) === String(incoming.id)) ?? null
        const bottom = items.find((w) => String(w.id) === incoming.bottom_id) ?? null
        setSlots([top, bottom, null, null])
        sessionStorage.removeItem('wearwise_tryon_item')
        return
      }

      const matched = items.find(
        (w) =>
          String(w.id) === String(incoming.id) ||
          w.name.toLowerCase() === incoming.name.toLowerCase() ||
          (incoming.image && w.image === incoming.image)
      )

      if (matched) {
        const nextSlots: (WardrobeItem | null)[] = [null, null, null, null]
        if (matched.category === 'Atasan') {
          nextSlots[0] = matched
          // Jika bukan gaun, pasangkan default dengan celana corduroy agar langsung terlihat Mix & Match
          if (!matched.isDress)
            nextSlots[1] = isApiConfigured
              ? (items.find((w) => w.category === 'Bawahan') ?? null)
              : WARDROBE_ITEMS[3]
        } else {
          nextSlots[1] = matched
        }
        setSlots(nextSlots)
        setActiveTab(matched.category)
      }

      sessionStorage.removeItem('wearwise_tryon_item')
    } catch {
      // abaikan
    }
  }, [items])

  // Penghitung detik selama Render HD
  useEffect(() => {
    if (stageMode !== 'rendering') return
    const interval = setInterval(() => {
      setRenderSeconds((s) => s + 1)
    }, 1000)
    return () => clearInterval(interval)
  }, [stageMode])

  const activeTop = slots[0]
  const activeBottom = slots[1]

  // Tentukan gambar model & skor berdasarkan kombinasi Atasan + Bawahan!
  const comboKey =
    activeTop && activeBottom ? `${activeTop.id}+${activeBottom.id}` : ''
  const matchedCombo = comboKey ? MIX_MATCH_COMBOS[comboKey] : undefined

  const activeModelImage = isApiConfigured
    ? (activeTop && prerenderByKey[`${activeTop.id}+${activeBottom?.id ?? ''}`]) ||
      personPhoto ||
      BASE_MODEL_IMAGE
    : matchedCombo
    ? matchedCombo.modelImage
    : activeTop
      ? activeTop.modelImage
      : activeBottom
        ? activeBottom.modelImage
        : BASE_MODEL_IMAGE

  const currentLook = isApiConfigured
    ? (apiLook ?? {
        ...DEFAULT_LOOK,
        score: 0,
        label: 'Belum dinilai',
        colorHarmony: 0,
        bodyShape: 0,
        styleCompatibility: 0,
      })
    : matchedCombo
    ? matchedCombo.look
    : activeTop
      ? activeTop.look
      : activeBottom
        ? activeBottom.look
        : DEFAULT_LOOK

  const currentOutfitName =
    activeTop && activeBottom
      ? `${activeTop.name} + ${activeBottom.name}`
      : activeTop
        ? activeTop.name
        : activeBottom
          ? activeBottom.name
          : 'Tampilan Dasar'

  // Mode API: minta skor kecocokan ke backend tiap kali pasangan berubah
  const activeTopId = activeTop?.id
  const activeBottomId = activeBottom?.id
  const activeTopIsDress = Boolean(activeTop?.isDress)
  useEffect(() => {
    if (!isApiConfigured) return
    setApiOutfitId(null)
    if (!activeTopId || (!activeBottomId && !activeTopIsDress)) {
      setApiLook(null)
      return
    }
    let cancelled = false
    api
      .score(String(activeTopId), activeBottomId ? String(activeBottomId) : null)
      .then((o) => {
        if (cancelled) return
        setApiLook(outfitLook(o))
        setApiOutfitId(o.id ?? null)
      })
      .catch((err) => {
        if (cancelled) return
        setApiLook(null)
        showToast(getErrorMessage(err), 'error')
      })
    return () => {
      cancelled = true
    }
  }, [activeTopId, activeBottomId, activeTopIsDress, showToast])

  // Mode API: begitu atasan (+ bawahan) dipilih, otomatis pakaikan ke foto badan di GPU.
  // Hasil disimpan per kombinasi, jadi kombinasi yang sama tidak dirender dua kali.
  const autoJobsRef = useRef<Set<string>>(new Set())
  const [autoRenderKey, setAutoRenderKey] = useState<string | null>(null)
  const currentComboKey = activeTopId ? `${activeTopId}+${activeBottomId ?? ''}` : ''
  useEffect(() => {
    if (!isApiConfigured || stageMode !== 'photo' || !currentComboKey) return
    if (prerenderByKey[currentComboKey] || autoJobsRef.current.has(currentComboKey)) return
    const target = apiOutfitId
      ? { outfitId: apiOutfitId }
      : !activeBottomId && !activeTopIsDress && activeTopId
        ? { clothesId: String(activeTopId) }
        : null
    if (!target) return // tunggu skor/outfit selesai dibuat
    const key = currentComboKey
    const timer = setTimeout(() => {
      autoJobsRef.current.add(key) // tidak diulang otomatis meski gagal (tombol manual tetap ada)
      setAutoRenderKey(key)
      void (async () => {
        try {
          const job = await api.createTryon(target)
          const final = await waitForTryon(job.job_id)
          if (final.status === 'done' && final.result_url) {
            const url = final.result_url
            setPrerenderByKey((prev) => ({ ...prev, [key]: url }))
          }
        } catch {
          // diam saja; pengguna masih bisa klik tombol "Pakaikan ke badan"
        } finally {
          setAutoRenderKey((k) => (k === key ? null : k))
        }
      })()
    }, 1200) // jeda kecil agar klik cepat berganti-ganti tidak membuat banyak job
    return () => clearTimeout(timer)
  }, [currentComboKey, apiOutfitId, prerenderByKey, stageMode, activeTopId, activeBottomId, activeTopIsDress])

  const filteredItems = items.filter((item) => {
    if (item.category !== activeTab) return false
    if (styleFilter !== 'Semua' && item.style !== styleFilter) return false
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
      if (item.category === 'Atasan') {
        next[0] = item
        // Gaun adalah pakaian terusan, jadi lepas bawahan otomatis
        if (item.isDress) next[1] = null
      } else {
        next[1] = item
        // Jika sebelumnya pakai gaun, lepas gaunnya saat memilih bawahan
        if (next[0]?.isDress) next[0] = null
      }
      return next
    })
    setSaved(false)
    if (stageMode === 'hd-result') setStageMode('photo')
  }

  const handleApplyPreset = (preset: ComboPreset, idx: number) => {
    const top = items.find((w) => w.id === preset.topId) ?? null
    const bottom = items.find((w) => w.id === preset.bottomId) ?? null
    setSlots([top, bottom, null, null])
    setPresetIndex(idx)
    setSaved(false)
    if (stageMode === 'hd-result') setStageMode('photo')
  }

  const handleTryAnotherLook = () => {
    if (presets.length === 0) return
    const nextIdx = (presetIndex + 1) % presets.length
    handleApplyPreset(presets[nextIdx], nextIdx)
  }

  const handleRemoveSlot = (index: number) => {
    setSlots((prev) => {
      const next = [...prev]
      next[index] = null
      return next
    })
  }

  /** Mode API: POST /tryon -> worker GPU (Colab) -> pantau GET /tryon/{id} tiap 3 detik. */
  const renderWithApi = async (capturedFrame?: string) => {
    const single = activeTop ?? activeBottom
    const target = apiOutfitId
      ? { outfitId: apiOutfitId }
      : single && !(activeTop && activeBottom)
        ? { clothesId: String(single.id) }
        : null
    if (!target) {
      showToast('Pilih pakaian dulu (atau tunggu skor selesai dihitung).', 'error')
      return
    }
    setRenderSeconds(0)
    setRenderStatusText('Mengirim ke antrean GPU...')
    setFeedbackSent(false)
    setStageMode('rendering')
    try {
      const photo = capturedFrame ? await dataUrlToBlob(capturedFrame) : undefined
      const job = await api.createTryon(target, photo)
      setTryonJobId(job.job_id)
      const final = await waitForTryon(job.job_id, (j) =>
        setRenderStatusText(
          j.status === 'queued' ? 'Dalam antrean GPU...' : 'Model try-on sedang merender...'
        )
      )
      if (final.status === 'done' && final.result_url) {
        const resultUrl = final.result_url
        // Simpan agar mode Coba Foto langsung menampilkan hasil kombinasi ini
        if (activeTop) {
          setPrerenderByKey((prev) => ({ ...prev, [`${activeTop.id}+${activeBottom?.id ?? ''}`]: resultUrl }))
        }
        setHdResultImage(resultUrl)
        setStageMode('hd-result')
        showToast('Render HD selesai & tersimpan ke Riwayat!', 'success')
      } else {
        setStageMode('photo')
        showToast(getErrorMessage('tryon_failed'), 'error')
      }
    } catch (err) {
      setStageMode('photo')
      showToast(getErrorMessage(err), 'error')
    }
  }

  const handleStartRenderHD = (capturedFrame?: string) => {
    if (isApiConfigured) {
      void renderWithApi(capturedFrame)
      return
    }
    setRenderSeconds(0)
    setRenderStatusText('Dalam antrean...')
    setFeedbackSent(false)
    setStageMode('rendering')

    // Simulasi antrean GPU (POST /tryon dengan { top_id, bottom_id } sesuai PRD Hal. 15)
    setTimeout(
      () => setRenderStatusText('Memproses simulasi kualitas HD...'),
      900
    )
    setTimeout(() => {
      const resultUrl = capturedFrame ?? activeModelImage
      setHdResultImage(resultUrl)
      setStageMode('hd-result')

      const newHistory = {
        id: `job-${Date.now()}`,
        outfit_name: currentOutfitName,
        top_name: activeTop?.name ?? currentOutfitName,
        bottom_name: activeBottom?.name,
        top_color: activeTop?.color ?? '#262629',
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
        result_url: resultUrl,
      }
      saveTryonHistory([newHistory, ...loadTryonHistory()])
      showToast('Render HD selesai & tersimpan ke Riwayat!', 'success')
    }, 2400)
  }

  const handleSendFeedback = async () => {
    if (isApiConfigured && tryonJobId) {
      try {
        await api.feedback({
          tryon_id: tryonJobId,
          detail: ratingDetail,
          color: ratingColor,
          natural: ratingNatural,
        })
      } catch (err) {
        showToast(getErrorMessage(err), 'error')
        return
      }
    }
    setFeedbackSent(true)
    showToast(
      'Penilaian coba virtual berhasil dikirim. Terima kasih!',
      'success'
    )
  }

  const handleReset = () => {
    setSlots([null, null, null, null])
    setZoomed(false)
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
        {/* KOLOM KIRI: Lemari Saya (Pilih Atasan + Bawahan untuk Mix & Match) */}
        <section className="lg:col-span-3 bg-white rounded-2xl border border-[#EAE4EB] shadow-xs p-4 flex flex-col max-h-[700px]">
          <div className="flex items-center justify-between mb-3">
            <div>
              <h2 className="text-xl font-normal text-black">Lemari Saya</h2>
              <p className="text-[11px] font-sans text-[#78446F]">
                Pilih Atasan &amp; Bawahan untuk Mix &amp; Match
              </p>
            </div>
            <button
              type="button"
              onClick={() => router.push('/lemari/tambah')}
              title="Tambah pakaian baru"
              className="w-7 h-7 rounded-full bg-[#78446F] hover:bg-[#65375D] text-white flex items-center justify-center transition-colors cursor-pointer shrink-0"
            >
              <Plus className="w-4 h-4" />
            </button>
          </div>

          <div className="flex items-center gap-2 mb-3">
            {(['Semua', 'Kasual', 'Formal'] as StyleFilter[]).map((filter) => (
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
              placeholder="Cari pakaianmu..."
              className="w-full bg-transparent text-xs text-neutral-800 placeholder:text-neutral-500 focus:outline-none"
            />
          </div>

          <div className="pb-3 mb-3 border-b border-[#EFEAEF]">
            <button
              type="button"
              onClick={() => setShowColors(!showColors)}
              className="w-full flex items-center justify-between text-sm text-black mb-2 cursor-pointer"
            >
              <span>Warna</span>
              {showColors ? (
                <ChevronUp className="w-4 h-4 text-[#78446F]" />
              ) : (
                <ChevronDown className="w-4 h-4 text-[#78446F]" />
              )}
            </button>

            {showColors && (
              <div className="grid grid-cols-6 gap-2">
                {colorSwatches.map((swatch) => {
                  const isSelected = selectedColor === swatch.hex
                  return (
                    <button
                      key={swatch.hex}
                      type="button"
                      onClick={() =>
                        setSelectedColor(isSelected ? null : swatch.hex)
                      }
                      style={{ backgroundColor: swatch.hex }}
                      title={swatch.name}
                      className={`w-5 h-5 rounded-full border transition-transform cursor-pointer ${
                        isSelected
                          ? 'ring-2 ring-[#78446F] ring-offset-1 scale-110 border-white'
                          : 'border-black/15 hover:scale-110'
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
                Pakaian tidak ditemukan.
              </p>
            ) : (
              filteredItems.map((item) => {
                const isEquipped =
                  activeTop?.id === item.id || activeBottom?.id === item.id
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => handleEquipItem(item)}
                    className={`aspect-[4/5] rounded-xl bg-[#F3EDF4] hover:bg-[#EAE0EC] p-2 flex flex-col items-center justify-between transition-all cursor-pointer border-2 ${
                      isEquipped
                        ? 'border-[#78446F] shadow-xs'
                        : 'border-transparent'
                    }`}
                  >
                    <div className="flex-1 w-full flex items-center justify-center overflow-hidden">
                      <img
                        src={item.image}
                        alt={item.name}
                        className="w-full h-full object-contain drop-shadow-xs"
                      />
                    </div>
                    <span className="mt-1 text-[11px] text-neutral-800 text-center leading-tight line-clamp-2">
                      {item.name}
                    </span>
                  </button>
                )
              })
            )}
          </div>
        </section>

        {/* KOLOM TENGAH: Panggung Coba Virtual + Kamera Live & Render HD */}
        <section className="lg:col-span-6 flex flex-col">
          {/* Toggle Mode Foto vs Kamera Live (PRD Hal. 15) */}
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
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
                <span>Coba Foto</span>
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
                <span>Pratinjau Live (FPS)</span>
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

          <div className="relative flex-1 min-h-[520px] lg:min-h-[560px] rounded-2xl overflow-hidden bg-gradient-to-b from-[#F5F0F5] via-[#EDE6EE] to-[#E3D9E4] border border-[#E5DDE6] shadow-xs flex items-center justify-center">
            {stageMode === 'live' ? (
              <LiveTryOn
                activeGarmentName={currentOutfitName}
                activeGarmentColor={activeTop?.color ?? activeBottom?.color ?? '#432C25'}
                activeGarmentImage={activeTop?.image}
                bottomGarmentImage={activeBottom?.image}
                onRenderHD={(frame) => handleStartRenderHD(frame)}
                onFallbackToPhoto={() => setStageMode('photo')}
              />
            ) : stageMode === 'rendering' ? (
              <div className="w-full h-full flex items-center justify-center bg-[#FAF7FA] p-6">
                <LoadingState
                  variant="generating"
                  title={renderStatusText}
                  subtitle={`Sedang memproses ${currentOutfitName} kualitas HD (${renderSeconds} detik)...`}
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
                        download="wearwise-coba-virtual-hd.png"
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

                {/* Slider Sebelum (Model Dasar) vs Sesudah (Hasil Mix & Match HD) */}
                <div className="relative flex-1 min-h-[320px] rounded-xl overflow-hidden bg-gradient-to-b from-[#F5F0F5] to-[#E6DCE7] border border-[#E5DBE6]">
                  <img
                    src={(isApiConfigured && personPhoto) || BASE_MODEL_IMAGE}
                    alt="Sebelum"
                    className="absolute inset-0 w-full h-full object-contain py-3"
                  />
                  <span className="absolute top-3 right-3 px-2.5 py-0.5 rounded-full bg-white/85 text-[11px] font-sans text-neutral-700">
                    Sebelum
                  </span>

                  <div
                    className="absolute inset-0 overflow-hidden"
                    style={{ clipPath: `inset(0 ${100 - comparePos}% 0 0)` }}
                  >
                    <img
                      src={hdResultImage ?? activeModelImage}
                      alt="Sesudah Render HD"
                      className="w-full h-full object-contain py-3 bg-gradient-to-b from-[#F5F0F5] to-[#E6DCE7]"
                    />
                    <span className="absolute top-3 left-3 px-2.5 py-0.5 rounded-full bg-[#78446F] text-white text-[11px] font-sans">
                      Sesudah (HD)
                    </span>
                  </div>

                  <div
                    className="pointer-events-none absolute inset-y-0 w-0.5 bg-white shadow-md"
                    style={{ left: `${comparePos}%` }}
                  />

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
                      Beri Penilaian Hasil Coba Virtual (1–5)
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
                      {
                        label: 'Detail',
                        val: ratingDetail,
                        set: setRatingDetail,
                      },
                      { label: 'Warna', val: ratingColor, set: setRatingColor },
                      {
                        label: 'Kealamian',
                        val: ratingNatural,
                        set: setRatingNatural,
                      },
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
              /* MODE COBA FOTO: MIX & MATCH ATASAN + BAWAHAN LANGSUNG DI MODEL */
              <>
                <img
                  key={activeModelImage}
                  src={activeModelImage}
                  alt={currentOutfitName}
                  className={`h-full max-h-[540px] w-auto object-contain py-4 drop-shadow-[0_14px_24px_rgba(32,16,30,0.2)] transition-transform duration-300 ${
                    zoomed ? 'scale-115' : 'scale-100'
                  }`}
                />

                {/* Mode API: kombinasi baru belum dipakaikan -> ajak Render HD */}
                {isApiConfigured && autoRenderKey && autoRenderKey === currentComboKey && (
                  <div className="absolute top-4 left-1/2 -translate-x-1/2 z-20 inline-flex items-center gap-2 px-4 py-2 rounded-full bg-[#1D171C]/85 backdrop-blur-sm text-white text-xs font-sans shadow-md whitespace-nowrap">
                    <span className="w-3 h-3 rounded-full border-2 border-white/40 border-t-white animate-spin" />
                    Memakaikan ke badan dengan AI... (±30–60 dtk)
                  </div>
                )}
                {isApiConfigured &&
                  (activeTop || activeBottom) &&
                  autoRenderKey !== currentComboKey &&
                  !(activeTop && prerenderByKey[`${activeTop.id}+${activeBottom?.id ?? ''}`]) && (
                    <button
                      type="button"
                      onClick={() => handleStartRenderHD()}
                      className="absolute top-4 left-1/2 -translate-x-1/2 z-20 inline-flex items-center gap-2 px-4 py-2 rounded-full bg-[#1D171C]/85 hover:bg-[#1D171C] backdrop-blur-sm text-white text-xs font-sans shadow-md cursor-pointer"
                    >
                      <Sparkles className="w-3.5 h-3.5" />
                      Pakaikan ke badan (Render HD ±30 dtk)
                    </button>
                  )}

                {/* Badge Nama Padu Padan Aktif di Bawah */}
                <div className="absolute bottom-3 left-1/2 -translate-x-1/2 px-3.5 py-1 rounded-full bg-white/85 backdrop-blur-sm border border-white text-xs font-sans text-[#5B2E53] shadow-xs whitespace-nowrap">
                  {currentOutfitName}
                </div>

                {/* 4 Slot Outfit Melayang di Kiri (Slot 1 = Atasan, Slot 2 = Bawahan) */}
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
                            title="Lepas pakaian"
                            className="absolute top-1.5 right-1.5 w-4 h-4 rounded-full bg-neutral-200 hover:bg-neutral-300 text-neutral-700 flex items-center justify-center cursor-pointer"
                          >
                            <X className="w-2.5 h-2.5" />
                          </button>
                          <img
                            src={slotItem.image}
                            alt={slotItem.name}
                            className="w-11 h-11 object-contain mb-1"
                          />
                          <span className="text-[10px] leading-tight text-neutral-700 line-clamp-2">
                            {slotItem.name}
                          </span>
                        </>
                      ) : (
                        <span className="text-[10px] text-neutral-400 font-sans">
                          {idx === 0 ? 'Atasan' : idx === 1 ? 'Bawahan' : ''}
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
                    title="Atur ulang tampilan"
                    className="w-9 h-9 rounded-full bg-black/60 hover:bg-black/80 text-white backdrop-blur-xs flex items-center justify-center transition-colors cursor-pointer"
                  >
                    <RotateCw className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => setZoomed(!zoomed)}
                    title={zoomed ? 'Perkecil' : 'Perbesar'}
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
              onClick={() => {
                if (isApiConfigured && apiOutfitId && !saved) {
                  void api.feedback({ outfit_id: apiOutfitId, chosen: true }).catch(() => undefined)
                }
                setSaved(!saved)
                showToast(
                  !saved
                    ? `Padu padan "${currentOutfitName}" disimpan!`
                    : 'Dihapus dari tampilan tersimpan.',
                  'info'
                )
              }}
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
              {saved ? 'Tersimpan!' : 'Simpan Tampilan'}
            </button>

            <button
              type="button"
              onClick={handleTryAnotherLook}
              className="w-full sm:flex-1 py-2.5 px-6 rounded-full bg-[#78446F] hover:bg-[#64365C] text-white text-base flex items-center justify-center gap-2.5 shadow-xs transition-colors cursor-pointer"
            >
              <HangerIcon className="w-5 h-5" />
              Coba Tampilan Lain
            </button>
          </div>
        </section>

        {/* KOLOM KANAN: Skor Kecocokan & Rekomendasi Mix & Match AI */}
        <section className="lg:col-span-3 bg-white rounded-2xl border border-[#EAE4EB] shadow-xs p-5 flex flex-col justify-between">
          <div>
            <div className="flex items-start justify-between gap-2 pb-4 border-b border-[#EFEAEF]">
              <div>
                <div className="flex items-center gap-1.5">
                  <SparkleIcon className="w-4 h-4 text-[#78446F]" />
                  <h2 className="text-xl font-normal text-black">
                    Skor Kecocokan
                  </h2>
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
                Rincian Kecocokan
              </h3>

              <div className="space-y-3.5">
                {[
                  {
                    label: 'Harmoni Warna',
                    value: currentLook.colorHarmony,
                    icon: <Palette className="w-4 h-4" />,
                  },
                  {
                    label: 'Kecocokan Bentuk Tubuh',
                    value: currentLook.bodyShape,
                    icon: <User className="w-4 h-4" />,
                  },
                  {
                    label: isApiConfigured ? 'Kecocokan Undertone' : 'Keserasian Gaya',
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
                  <span>Kenapa Cocok Untukmu?</span>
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
                Rekomendasi Padu Padan AI
              </h3>
            </div>

            <div className="relative flex items-center">
              <button
                type="button"
                onClick={() => scrollRecommendations('left')}
                aria-label="Geser kiri"
                className="absolute -left-2 z-10 w-6 h-6 rounded-full bg-white border border-[#E5DDE6] shadow-xs flex items-center justify-center text-[#78446F] hover:bg-[#F7F3F7] cursor-pointer"
              >
                <ChevronLeft className="w-3.5 h-3.5" />
              </button>

              <div
                ref={recScrollRef}
                className="flex gap-2.5 overflow-x-auto px-3 py-1 scroll-smooth [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
              >
                {presets.map((preset, idx) => {
                  const isActive = isApiConfigured
                    ? activeTop?.id === preset.topId &&
                      (activeBottom?.id ?? null) === preset.bottomId
                    : activeModelImage === preset.modelImage
                  return (
                    <button
                      key={`${preset.topId ?? preset.title}-${preset.bottomId ?? ""}-${idx}`}
                      type="button"
                      onClick={() => handleApplyPreset(preset, idx)}
                      className={`w-24 h-32 shrink-0 rounded-xl bg-[#F3EDF4] p-1.5 flex flex-col items-center justify-between transition-all cursor-pointer border-2 ${
                        isActive
                          ? 'border-[#78446F]'
                          : 'border-transparent hover:border-[#C9AEC5]'
                      }`}
                    >
                      <div className="flex-1 w-full flex items-center justify-center overflow-hidden">
                        <img
                          src={preset.modelImage}
                          alt={preset.title}
                          className="w-full h-full object-contain"
                        />
                      </div>
                      <span className="mt-1 text-[10px] text-neutral-800 text-center leading-tight line-clamp-2">
                        {preset.title}
                      </span>
                    </button>
                  )
                })}
              </div>

              <button
                type="button"
                onClick={() => scrollRecommendations('right')}
                aria-label="Geser kanan"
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