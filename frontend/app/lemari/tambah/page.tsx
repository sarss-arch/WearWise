'use client'

import { useState, type FormEvent } from 'react'
import { useRouter } from 'next/navigation'
import { Camera, ShoppingBag, Sparkles, ArrowLeft, CheckCircle2 } from 'lucide-react'
import { AppShell } from '@/components/AppShell'
import { Button, Card } from '@/components/ui/primitives'
import { ImageUploader } from '@/components/ui/ImageUploader'
import { LoadingState } from '@/components/ui/states'
import { useToast } from '@/components/ui/Toast'
import {
  CATEGORIES,
  CATEGORY_LABELS,
  STYLES,
  STYLE_LABELS,
  PATTERNS,
  PATTERN_LABELS,
  SILHOUETTES,
  SILHOUETTE_LABELS,
  NECKLINES,
  NECKLINE_LABELS,
  type Category,
  type Style,
  type Pattern,
  type Silhouette,
  type Neckline,
} from '@/lib/labels'
import {
  loadClothes,
  saveClothes,
  isBottomCategory,
  type ClothingItem,
} from '@/lib/mockWardrobe'
import { api, isApiConfigured, type ApiClothing } from '@/lib/api'
import { defaultClothingName } from '@/lib/data'
import { getErrorMessage } from '@/lib/errors'

const COLOR_OPTIONS = [
  { name: 'Cream', hex: '#EDE0D2' },
  { name: 'Putih Gading', hex: '#F6F3EE' },
  { name: 'Beige', hex: '#DFCEBC' },
  { name: 'Hitam', hex: '#262629' },
  { name: 'Plum', hex: '#78446F' },
  { name: 'Denim Biru', hex: '#4B6785' },
  { name: 'Sage', hex: '#7B9A7E' },
]

export default function TambahPakaianPage() {
  const router = useRouter()
  const { showToast } = useToast()

  const [source, setSource] = useState<'wardrobe' | 'ecommerce'>('wardrobe')
  const [previewUrl, setPreviewUrl] = useState<string | null>(null)
  const [scanning, setScanning] = useState(false)
  const [scanned, setScanned] = useState(false)

  // Form Koreksi Atribut (Kontrak Enum PRD)
  const [name, setName] = useState('')
  const [category, setCategory] = useState<Category>('kemeja')
  const [scannedItem, setScannedItem] = useState<ApiClothing | null>(null)
  const [saving, setSaving] = useState(false)
  const [detectedColors, setDetectedColors] = useState<{ name: string; hex: string }[]>([])
  const [top3Categories, setTop3Categories] = useState<Category[]>([
    'kemeja',
    'kaos',
    'hoodie_sweater',
  ])
  const [style, setStyle] = useState<Style>('kasual')
  const [pattern, setPattern] = useState<Pattern>('polos')
  const [silhouette, setSilhouette] = useState<Silhouette>('longgar')
  const [neckline, setNeckline] = useState<Neckline>('kerah')
  const [colorHex, setColorHex] = useState(COLOR_OPTIONS[0].hex)

  const colorOptions = [
    ...detectedColors,
    ...COLOR_OPTIONS.filter((c) => !detectedColors.some((d) => d.hex === c.hex)),
  ]

  // Hasil scan langsung tersimpan di server.
  // - Tombol "Hapus": buang hasil scan itu (batal menambah pakaian).
  // - "Ganti Foto"/unggah lagi: pakaian sebelumnya tetap disimpan dengan nama di form.
  const discardUnsavedScan = () => {
    if (isApiConfigured && scannedItem) {
      void api.deleteClothing(scannedItem.id).catch(() => undefined)
      setScannedItem(null)
    }
  }
  const keepPreviousScan = () => {
    if (isApiConfigured && scannedItem) {
      const keepName = name.trim() || defaultClothingName(scannedItem)
      void api.updateClothing(scannedItem.id, { name: keepName }).catch(() => undefined)
      showToast(`"${keepName}" tersimpan di lemari.`, 'success')
      setScannedItem(null)
    }
  }

  const handleScanImage = async (file: File, url: string) => {
    keepPreviousScan()
    setPreviewUrl(url)
    setScanning(true)

    if (isApiConfigured) {
      // POST /wardrobe/scan atau /product/import -> model AI asli (EfficientNet-B0)
      try {
        const res = await api.scanClothing(file, source)
        setScannedItem(res)
        setCategory(res.category)
        setTop3Categories(res.category_top3.map((t) => t.label))
        setStyle(res.style)
        setPattern(res.pattern)
        setSilhouette(res.silhouette)
        if (res.neckline) setNeckline(res.neckline)
        const colors = res.colors.map((c) => ({ name: c.name, hex: c.hex }))
        setDetectedColors(colors)
        if (colors[0]) setColorHex(colors[0].hex)
        if (res.image_no_bg_url) setPreviewUrl(res.image_no_bg_url)
        setName(defaultClothingName(res)) // nama otomatis untuk tiap foto baru
        setScanned(true)
        const conf = Math.round((res.confidence.category ?? 0) * 100)
        showToast(`AI mengenali pakaian (yakin ${conf}%). Periksa atau koreksi di bawah.`, 'success')
      } catch (err) {
        setPreviewUrl(null)
        showToast(getErrorMessage(err), 'error')
      } finally {
        setScanning(false)
      }
      return
    }

    // Simulasi POST /wardrobe/scan atau POST /product/import
    setTimeout(() => {
      setScanning(false)
      setScanned(true)
      if (!name) {
        setName(
          source === 'ecommerce'
            ? 'Pakaian Impor Toko Online'
            : 'Pakaian Baru Lemari'
        )
      }
      showToast('AI selesai mengenali atribut! Periksa atau koreksi di bawah.', 'success')
    }, 1000)
  }

  const handleSave = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault()
    if (!name.trim()) return

    if (isApiConfigured) {
      if (!scannedItem) {
        showToast('Unggah foto pakaian dulu agar AI bisa memindainya.', 'error')
        return
      }
      // Kirim hanya atribut yang dikoreksi pengguna (dipakai Bryan untuk evaluasi)
      const patch: Parameters<typeof api.updateClothing>[1] = { name: name.trim() }
      if (category !== scannedItem.category) patch.category = category
      if (style !== scannedItem.style) patch.style = style
      if (pattern !== scannedItem.pattern) patch.pattern = pattern
      if (silhouette !== scannedItem.silhouette) patch.silhouette = silhouette
      const wantNeck = isBottomCategory(category) ? null : neckline
      if (wantNeck !== scannedItem.neckline) patch.neckline = wantNeck
      if (colorHex !== scannedItem.colors[0]?.hex) {
        const chosen = colorOptions.find((c) => c.hex === colorHex) ?? COLOR_OPTIONS[0]
        patch.colors = [
          { hex: chosen.hex, name: chosen.name, share: 0.9 },
          ...scannedItem.colors.filter((c) => c.hex !== chosen.hex).slice(0, 2),
        ]
      }
      setSaving(true)
      try {
        await api.updateClothing(scannedItem.id, patch)
        showToast('Pakaian berhasil disimpan ke lemari!', 'success')
        router.push('/lemari')
      } catch (err) {
        showToast(getErrorMessage(err), 'error')
      } finally {
        setSaving(false)
      }
      return
    }

    const chosenColor =
      colorOptions.find((c) => c.hex === colorHex) ?? COLOR_OPTIONS[0]

    const newItem: ClothingItem = {
      id: `cl-${Date.now()}`,
      name: name.trim(),
      source,
      category,
      style,
      pattern,
      silhouette,
      neckline: isBottomCategory(category) ? null : neckline,
      colors: [{ hex: chosenColor.hex, name: chosenColor.name, share: 0.9 }],
      image_url: previewUrl ?? undefined,
      image_no_bg_url: previewUrl ?? undefined,
      corrected: true,
      created_at: new Date().toISOString().slice(0, 10),
    }

    const current = loadClothes()
    saveClothes([newItem, ...current])
    showToast('Pakaian berhasil disimpan ke lemari!', 'success')
    router.push('/lemari')
  }

  return (
    <AppShell>
      <div className="max-w-3xl mx-auto space-y-6">
        <div>
          <button
            type="button"
            onClick={() => router.push('/lemari')}
            className="inline-flex items-center gap-1.5 text-sm text-[#78446F] hover:underline mb-2 cursor-pointer"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>Kembali ke Lemari</span>
          </button>
          <h1 className="text-3xl sm:text-4xl font-normal text-black">
            Tambah Pakaian ke Lemari
          </h1>
          <p className="text-sm text-neutral-600 font-sans mt-1">
            Unggah foto pakaianmu atau tangkapan layar dari toko online, lalu
            periksa atribut yang dideteksi AI.
          </p>
        </div>

        {/* 2 Tab Sesuai PRD: Foto pakaian & Dari toko online */}
        <div className="grid grid-cols-2 rounded-full bg-[#EFE4EE] p-1 max-w-md">
          <button
            type="button"
            onClick={() => setSource('wardrobe')}
            className={`py-2 rounded-full text-xs sm:text-sm font-sans inline-flex items-center justify-center gap-1.5 transition-colors cursor-pointer ${
              source === 'wardrobe'
                ? 'bg-[#78446F] text-white shadow-2xs'
                : 'text-[#6A4564]'
            }`}
          >
            <Camera className="w-4 h-4" />
            <span>Foto Pakaian</span>
          </button>
          <button
            type="button"
            onClick={() => setSource('ecommerce')}
            className={`py-2 rounded-full text-xs sm:text-sm font-sans inline-flex items-center justify-center gap-1.5 transition-colors cursor-pointer ${
              source === 'ecommerce'
                ? 'bg-[#78446F] text-white shadow-2xs'
                : 'text-[#6A4564]'
            }`}
          >
            <ShoppingBag className="w-4 h-4" />
            <span>Dari Toko Online</span>
          </button>
        </div>

        <Card className="p-6 space-y-5">
          {/* Panduan Foto (PRD Hal. 14) */}
          <div className="rounded-xl bg-[#F6EFF6] border border-[#E5D6E4] p-4 text-xs font-sans text-neutral-700">
            <p className="font-semibold text-[#5B2E53] mb-1.5">
              {source === 'wardrobe'
                ? 'Panduan Foto Pakaian:'
                : 'Panduan Impor Tangkapan Layar Toko:'}
            </p>
            <ul className="space-y-1">
              <li className="flex items-center gap-2">
                <CheckCircle2 className="w-3.5 h-3.5 text-[#78446F] shrink-0" />
                <span>
                  {source === 'wardrobe'
                    ? 'Gunakan latar polos, satu pakaian per foto, dan bentangkan rapi.'
                    : 'Gunakan tangkapan layar produk yang jelas (tidak tertutup teks promo).'}
                </span>
              </li>
            </ul>
          </div>

          <ImageUploader
            label={
              source === 'wardrobe'
                ? 'Unggah foto pakaian dari lemarimu'
                : 'Unggah tangkapan layar produk toko online'
            }
            previewUrl={previewUrl}
            onSelect={handleScanImage}
            onClear={() => {
              discardUnsavedScan()
              setPreviewUrl(null)
              setScanned(false)
            }}
            onError={(msg) => showToast(msg, 'error')}
          />

          {scanning && (
            <LoadingState
              variant="generating"
              title="Memindai pakaian & menghapus latar..."
              subtitle="AI sedang mendeteksi kategori, gaya, pola, siluet, dan warna dominan."
            />
          )}

          {/* Form Koreksi Atribut */}
          {!scanning && (
            <form onSubmit={handleSave} className="space-y-4 pt-2 border-t border-[#EFEAEF]">
              <div className="flex items-center gap-2">
                <Sparkles className="w-4 h-4 text-[#78446F]" />
                <h2 className="text-lg font-normal text-black">
                  {scanned
                    ? 'Hasil Scan AI (Bisa Dikoreksi)'
                    : 'Detail & Atribut Pakaian'}
                </h2>
              </div>

              {/* 3 Pilihan Kategori Teratas (PRD Hal. 14) */}
              {scanned && (
                <div>
                  <p className="text-xs font-sans text-neutral-600 mb-1.5">
                    3 Prediksi Kategori Teratas:
                  </p>
                  <div className="flex flex-wrap gap-2">
                    {top3Categories.map((cat) => (
                      <button
                        key={cat}
                        type="button"
                        onClick={() => setCategory(cat)}
                        className={`px-3.5 py-1 rounded-full text-xs font-sans border cursor-pointer ${
                          category === cat
                            ? 'bg-[#78446F] border-[#78446F] text-white'
                            : 'bg-[#F6EFF6] border-[#D8C5D6] text-[#5B2E53]'
                        }`}
                      >
                        {CATEGORY_LABELS[cat]}
                      </button>
                    ))}
                  </div>
                </div>
              )}

              <div>
                <label className="block text-xs font-sans text-neutral-700 mb-1">
                  Nama Pakaian
                </label>
                <input
                  type="text"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Contoh: Kardigan Rajut Cream"
                  required
                  className="w-full rounded-xl bg-[#F8F5F8] border border-[#DDD2DE] px-3.5 py-2.5 text-sm focus:outline-none focus:border-[#78446F]"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-sans text-neutral-700 mb-1">
                    Kategori
                  </label>
                  <select
                    value={category}
                    onChange={(e) => setCategory(e.target.value as Category)}
                    className="w-full rounded-xl bg-white border border-[#DDD2DE] px-3 py-2 text-sm font-sans focus:outline-none focus:border-[#78446F]"
                  >
                    {CATEGORIES.map((c) => (
                      <option key={c} value={c}>
                        {CATEGORY_LABELS[c]}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-sans text-neutral-700 mb-1">
                    Gaya
                  </label>
                  <select
                    value={style}
                    onChange={(e) => setStyle(e.target.value as Style)}
                    className="w-full rounded-xl bg-white border border-[#DDD2DE] px-3 py-2 text-sm font-sans focus:outline-none focus:border-[#78446F]"
                  >
                    {STYLES.map((s) => (
                      <option key={s} value={s}>
                        {STYLE_LABELS[s]}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-sans text-neutral-700 mb-1">
                    Pola
                  </label>
                  <select
                    value={pattern}
                    onChange={(e) => setPattern(e.target.value as Pattern)}
                    className="w-full rounded-xl bg-white border border-[#DDD2DE] px-3 py-2 text-sm font-sans focus:outline-none focus:border-[#78446F]"
                  >
                    {PATTERNS.map((p) => (
                      <option key={p} value={p}>
                        {PATTERN_LABELS[p]}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-sans text-neutral-700 mb-1">
                    Siluet
                  </label>
                  <select
                    value={silhouette}
                    onChange={(e) => setSilhouette(e.target.value as Silhouette)}
                    className="w-full rounded-xl bg-white border border-[#DDD2DE] px-3 py-2 text-sm font-sans focus:outline-none focus:border-[#78446F]"
                  >
                    {SILHOUETTES.map((s) => (
                      <option key={s} value={s}>
                        {SILHOUETTE_LABELS[s]}
                      </option>
                    ))}
                  </select>
                </div>

                {!isBottomCategory(category) && (
                  <div>
                    <label className="block text-xs font-sans text-neutral-700 mb-1">
                      Garis Leher
                    </label>
                    <select
                      value={neckline ?? 'bulat'}
                      onChange={(e) =>
                        setNeckline(e.target.value as Exclude<Neckline, null>)
                      }
                      className="w-full rounded-xl bg-white border border-[#DDD2DE] px-3 py-2 text-sm font-sans focus:outline-none focus:border-[#78446F]"
                    >
                      {NECKLINES.map((n) => (
                        <option key={n} value={n}>
                          {NECKLINE_LABELS[n]}
                        </option>
                      ))}
                    </select>
                  </div>
                )}

                <div>
                  <label className="block text-xs font-sans text-neutral-700 mb-1.5">
                    Warna Dominan
                  </label>
                  <div className="flex items-center gap-2 flex-wrap pt-1">
                    {colorOptions.map((c) => (
                      <button
                        key={c.hex}
                        type="button"
                        onClick={() => setColorHex(c.hex)}
                        title={c.name}
                        style={{ backgroundColor: c.hex }}
                        className={`w-6 h-6 rounded-full border cursor-pointer ${
                          colorHex === c.hex
                            ? 'ring-2 ring-[#78446F] ring-offset-1 border-white scale-110'
                            : 'border-black/15'
                        }`}
                      />
                    ))}
                  </div>
                </div>
              </div>

              <div className="pt-2">
                <Button type="submit" fullWidth size="lg" disabled={saving}>
                  {saving ? 'Menyimpan...' : 'Simpan ke Lemari'}
                </Button>
              </div>
            </form>
          )}
        </Card>
      </div>
    </AppShell>
  )
}