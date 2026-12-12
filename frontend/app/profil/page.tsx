'use client'

import { useState, useRef, useMemo, useEffect, type ChangeEvent } from 'react'
import { useRouter } from 'next/navigation'
import { Scan, User, Check, Camera, Info, X } from 'lucide-react'
import { AppShell } from '@/components/AppShell'
import { ConfidenceBadge, ColorChip } from '@/components/ui/primitives'
import { useToast } from '@/components/ui/Toast'
import {
  UNDERTONE_INFO,
  BODY_SHAPE_INFO,
  type Undertone,
  type BodyShape,
} from '@/lib/labels'
import { api, isApiConfigured } from '@/lib/api'
import { getErrorMessage } from '@/lib/errors'

const SKIN_TONES = [
  { name: 'Cerah', hex: '#F3D3BC' },
  { name: 'Kuning Langsat', hex: '#DFB393' },
  { name: 'Sawo Matang Cerah', hex: '#C99570' },
  { name: 'Sawo Matang', hex: '#A8724F' },
  { name: 'Gelap', hex: '#744A32' },
]

const STYLE_PREFERENCES = [
  'Kasual',
  'Smart Kasual',
  'Minimalis',
  'Modest',
  'Street',
  'Elegan',
  'Sporty',
  'Vintage',
]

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

export default function ProfilPage() {
  const router = useRouter()
  const { showToast } = useToast()
  const scanInputRef = useRef<HTMLInputElement>(null)

  const [fullName, setFullName] = useState('Alicia Mustika')
  const [username, setUsername] = useState('alicia.mustika')
  const [email, setEmail] = useState('alicia.mustika@email.com')
  const [city, setCity] = useState('Jakarta')
  const [avatarUrl, setAvatarUrl] = useState<string>('/images/tryon-model.jpg')
  const [avatarError, setAvatarError] = useState(false)
  const [lastScan, setLastScan] = useState('12 Nov 2026')
  const [bodyConf, setBodyConf] = useState(0.88)
  const [undertoneConf, setUndertoneConf] = useState(0.84)

  const [height, setHeight] = useState('165')
  const [shoulder, setShoulder] = useState('39')
  const [bust, setBust] = useState('84')
  const [waist, setWaist] = useState('66')
  const [hips, setHips] = useState('94')

  const [undertone, setUndertone] = useState<Undertone>('warm')
  // Bentuk tubuh hasil model AI (backend); jika ada, mengalahkan hitungan manual
  const [apiBodyShape, setApiBodyShape] = useState<BodyShape | null>(null)
  const [skinTone, setSkinTone] = useState(SKIN_TONES[1].hex)
  const [selectedStyles, setSelectedStyles] = useState<string[]>([
    'Kasual',
    'Elegan',
  ])

  const [topSize, setTopSize] = useState('M')
  const [bottomSize, setBottomSize] = useState('M')
  const [shoeSize, setShoeSize] = useState('38')
  const [useBodyData, setUseBodyData] = useState(true)
  const [matchAlerts, setMatchAlerts] = useState(true)
  const [sharePublicly, setSharePublicly] = useState(false)

  // Mode API: isi profil dari GET /body/profile + data akun
  useEffect(() => {
    if (!isApiConfigured) return
    try {
      const u = JSON.parse(localStorage.getItem('wearwise_user') ?? '{}') as {
        email?: string
        name?: string
      }
      if (u.email) {
        setEmail(u.email)
        setUsername(u.email.split('@')[0])
        setFullName(u.name ?? u.email.split('@')[0])
      }
    } catch {
      // abaikan
    }
    api
      .getProfile()
      .then((p) => {
        const m = p.measurements ?? {}
        setHeight(String(p.height_cm))
        setShoulder(m.shoulder_cm ? String(Math.round(m.shoulder_cm)) : '')
        setWaist(m.waist_cm ? String(Math.round(m.waist_cm)) : '')
        setHips(m.hip_cm ? String(Math.round(m.hip_cm)) : '')
        setBust(m.bust_cm ? String(Math.round(m.bust_cm)) : '')
        setBodyConf(p.body_conf)
        setUndertoneConf(p.undertone_conf)
        setUndertone(p.undertone)
        setApiBodyShape(p.body_shape)
        if (p.body_photo_url) {
          setAvatarUrl(p.body_photo_url)
          setAvatarError(false)
        }
        setLastScan(
          new Date(p.updated_at ?? p.created_at).toLocaleDateString('id-ID', {
            day: '2-digit',
            month: 'short',
            year: 'numeric',
          })
        )
      })
      .catch((err) => {
        if ((err as { code?: string }).code === 'not_found') {
          setLastScan('belum ada pindai')
          setApiBodyShape(null)
          return
        }
        showToast(getErrorMessage(err), 'error')
      })
  }, [showToast])

  useEffect(() => {
    if (isApiConfigured) return
    try {
      const raw = localStorage.getItem('wearwise_body_profile')
      if (raw) {
        const saved = JSON.parse(raw) as {
          height_cm?: number
          body_conf?: number
          undertone_conf?: number
          undertone?: Undertone
          body_photo_preview?: string | null
        }
        if (saved.height_cm) setHeight(String(saved.height_cm))
        if (saved.body_conf) setBodyConf(saved.body_conf)
        if (saved.undertone_conf) setUndertoneConf(saved.undertone_conf)
        if (saved.undertone) setUndertone(saved.undertone)
        if (saved.body_photo_preview) {
          setAvatarUrl(saved.body_photo_preview)
          setAvatarError(false)
        }
      }
    } catch {
      // pakai default
    }
  }, [])

  const bodyShapeInfo = useMemo(() => {
    if (apiBodyShape) {
      const info = BODY_SHAPE_INFO[apiBodyShape]
      return { name: info.label, tip: `${info.description} ${info.tips[0] ?? ''}` }
    }
    const b = Number(bust)
    const w = Number(waist)
    const h = Number(hips)

    if (!b || !w || !h) {
      return {
        name: 'Belum Diukur',
        tip: 'Isi ukuran tubuh atau lakukan foto ulang untuk mendapatkan saran siluet pakaian.',
      }
    }
    if (h - b >= 5) {
      return {
        name: 'Pear',
        tip: 'Pinggul lebih lebar dari bahu. Seimbangkan dengan detail volume di bagian atas dan bahu terstruktur.',
      }
    }
    if (b - h >= 5) {
      return {
        name: 'Inverted Triangle',
        tip: 'Bahu lebih lebar dari pinggul. Pilih atasan V-neck simpel dan bawahan potongan A-line.',
      }
    }
    if (Math.abs(b - h) < 5 && b - w >= 18) {
      return {
        name: 'Hourglass',
        tip: 'Bahu dan pinggul seimbang dengan pinggang ramping. Tonjolkan garis pinggang dengan potongan pas badan.',
      }
    }
    return {
      name: 'Rectangle',
      tip: 'Proporsi bahu, pinggang, dan pinggul sejajar. Tambahkan layering atau sabuk untuk memberi dimensi.',
    }
  }, [bust, waist, hips, apiBodyShape])

  const completeness = useMemo(() => {
    const fields = [
      fullName,
      username,
      email,
      city,
      height,
      shoulder,
      bust,
      waist,
      hips,
    ]
    const filled = fields.filter((f) => f.trim().length > 0).length
    const styleBonus = selectedStyles.length > 0 ? 1 : 0
    return Math.round(((filled + styleBonus) / (fields.length + 1)) * 100)
  }, [
    fullName,
    username,
    email,
    city,
    height,
    shoulder,
    bust,
    waist,
    hips,
    selectedStyles,
  ])

  const handleRescanFile = (e: ChangeEvent<HTMLInputElement>) => {
    if (isApiConfigured) {
      // Pindai ulang memakai alur lengkap (tinggi + foto badan + foto wajah)
      router.push('/profil/foto')
      return
    }
    const file = e.target.files?.[0]
    if (!file) return
    setAvatarUrl(URL.createObjectURL(file))
    setAvatarError(false)
    setLastScan(
      new Date().toLocaleDateString('id-ID', {
        day: '2-digit',
        month: 'short',
        year: 'numeric',
      })
    )
    showToast('Foto tubuh berhasil diperbarui.', 'success')
  }

  const toggleStyle = (style: string) => {
    setSelectedStyles((prev) =>
      prev.includes(style) ? prev.filter((s) => s !== style) : [...prev, style]
    )
  }

  const handleDeleteBodyData = async () => {
    if (isApiConfigured) {
      try {
        await api.deleteProfile()
      } catch (err) {
        if ((err as { code?: string }).code !== 'not_found') {
          showToast(getErrorMessage(err), 'error')
          return
        }
      }
      setApiBodyShape(null)
    }
    setHeight('')
    setShoulder('')
    setBust('')
    setWaist('')
    setHips('')
    setAvatarUrl('')
    setAvatarError(true)
    setLastScan('belum ada pindai')
    localStorage.removeItem('wearwise_body_profile')
    showToast('Data profil tubuh telah dihapus.', 'info')
  }

  const undertoneData = UNDERTONE_INFO[undertone]

  return (
    <AppShell>
      {/* KARTU ATAS: Profil Utama & Avatar */}
      <section className="bg-white rounded-2xl border border-[#EAE4EB] shadow-xs p-5 sm:p-7">
        <div className="flex flex-col lg:flex-row gap-7">
          {/* Kiri: Avatar / Pindai Tubuh */}
          <div className="w-full lg:w-[270px] shrink-0 rounded-2xl bg-[#EAE0EA] p-4 flex flex-col items-center justify-between min-h-[390px]">
            <div className="w-full flex-1 flex items-center justify-center overflow-hidden rounded-xl">
              {avatarUrl && !avatarError ? (
                <img
                  src={avatarUrl}
                  alt={fullName}
                  onError={() => setAvatarError(true)}
                  className="h-[310px] w-auto object-contain"
                />
              ) : (
                <div className="flex flex-col items-center text-[#78446F]/60 py-16">
                  <div className="w-24 h-24 rounded-full bg-white/70 flex items-center justify-center mb-2">
                    <User className="w-11 h-11 stroke-[1.5]" />
                  </div>
                  <span className="text-xs text-[#6B4A66]">
                    Belum ada foto tubuh
                  </span>
                </div>
              )}
            </div>

            <div className="w-full mt-3 text-center space-y-2">
              <p className="text-xs text-neutral-700 font-sans">
                Pindai terakhir: {lastScan}
              </p>
              <button
                type="button"
                onClick={() => router.push('/profil/foto')}
                className="w-full py-2.5 px-4 rounded-full bg-[#78446F] hover:bg-[#64365C] text-white text-sm flex items-center justify-center gap-2 shadow-xs transition-colors cursor-pointer"
              >
                <Scan className="w-4 h-4" />
                <span>Foto Ulang</span>
              </button>
              <button
                type="button"
                onClick={() =>
                  isApiConfigured
                    ? router.push('/profil/foto')
                    : scanInputRef.current?.click()
                }
                className="w-full py-1.5 px-3 rounded-full bg-white/75 hover:bg-white text-[#5B2E53] text-xs font-sans flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
              >
                <Camera className="w-3.5 h-3.5" />
                <span>Unggah Foto Cepat</span>
              </button>
              <input
                ref={scanInputRef}
                type="file"
                accept="image/*"
                onChange={handleRescanFile}
                className="hidden"
              />
            </div>
          </div>

          {/* Kanan: Info Akun, Statistik & Kelengkapan Profil */}
          <div className="flex-1 flex flex-col justify-between">
            <div>
              <h1 className="text-2xl sm:text-3xl font-normal text-black leading-tight">
                {fullName || 'Nama Pengguna'}
              </h1>
              <p className="text-sm text-[#78446F] mt-0.5">
                @{username || 'username'}
              </p>

              <div className="mt-5 grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs text-neutral-800 mb-1.5">
                    Nama lengkap
                  </label>
                  <input
                    type="text"
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                    className="w-full rounded-lg bg-[#ECE9EB] border border-[#D8D1D9] px-3.5 py-2.5 text-sm text-neutral-900 focus:outline-none focus:border-[#78446F]"
                  />
                </div>
                <div>
                  <label className="block text-xs text-neutral-800 mb-1.5">
                    Nama pengguna
                  </label>
                  <input
                    type="text"
                    value={username}
                    onChange={(e) => setUsername(e.target.value)}
                    className="w-full rounded-lg bg-[#ECE9EB] border border-[#D8D1D9] px-3.5 py-2.5 text-sm text-neutral-900 focus:outline-none focus:border-[#78446F]"
                  />
                </div>
                <div>
                  <label className="block text-xs text-neutral-800 mb-1.5">
                    Email
                  </label>
                  <input
                    type="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    className="w-full rounded-lg bg-[#ECE9EB] border border-[#D8D1D9] px-3.5 py-2.5 text-sm text-neutral-900 focus:outline-none focus:border-[#78446F]"
                  />
                </div>
                <div>
                  <label className="block text-xs text-neutral-800 mb-1.5">
                    Kota
                  </label>
                  <input
                    type="text"
                    value={city}
                    onChange={(e) => setCity(e.target.value)}
                    className="w-full rounded-lg bg-[#ECE9EB] border border-[#D8D1D9] px-3.5 py-2.5 text-sm text-neutral-900 focus:outline-none focus:border-[#78446F]"
                  />
                </div>
              </div>

              <div className="mt-5 grid grid-cols-2 sm:grid-cols-4 gap-3">
                {[
                  { value: '90', label: 'Item di lemari' },
                  { value: '12', label: 'Cek tersimpan' },
                  { value: '9', label: 'Outfit tersimpan' },
                  { value: '82%', label: 'Rata-rata skor' },
                ].map((stat) => (
                  <div
                    key={stat.label}
                    className="rounded-xl border border-[#C9AEC5] bg-white px-4 py-3"
                  >
                    <p className="text-2xl font-normal text-[#6D3B65] leading-tight">
                      {stat.value}
                    </p>
                    <p className="text-[11px] text-neutral-600 mt-1 font-sans">
                      {stat.label}
                    </p>
                  </div>
                ))}
              </div>
            </div>

            <div className="mt-6">
              <div className="flex items-center justify-between mb-2">
                <h2 className="text-lg font-normal text-black">
                  Kelengkapan profil
                </h2>
                <span className="text-sm font-medium text-black font-sans">
                  {completeness}%
                </span>
              </div>
              <div className="w-full h-2 rounded-full bg-[#E5D7E4] overflow-hidden">
                <div
                  className="h-full rounded-full bg-[#78446F] transition-all duration-500"
                  style={{ width: `${completeness}%` }}
                />
              </div>
              <p className="mt-2 text-xs text-neutral-600 font-sans">
                {completeness === 100
                  ? 'Lengkap! Skor kecocokanmu sudah memakai seluruh data profil.'
                  : 'Lengkapi ukuran tubuhmu agar skor kecocokan pakaian semakin akurat.'}
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* 3 KARTU BAWAH: Bentuk & Ukuran Tubuh, Profil Gaya & Undertone, Ukuran & Privasi */}
      <div className="mt-6 grid grid-cols-1 lg:grid-cols-3 gap-6 items-stretch">
        {/* KARTU 1: Ukuran & Bentuk Tubuh */}
        <section className="bg-white rounded-2xl border border-[#EAE4EB] shadow-xs p-5 flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between gap-2 flex-wrap">
              <h2 className="text-xl font-normal text-[#6D3B65]">
                Bentuk &amp; Ukuran Tubuh
              </h2>
              <ConfidenceBadge confidence={bodyConf} />
            </div>

            <div className="mt-3 rounded-xl bg-[#EFE4EE] px-4 py-3">
              <p className="text-sm font-semibold text-black">
                {bodyShapeInfo.name}
              </p>
              <p className="text-xs text-[#6E4968] mt-0.5 leading-relaxed">
                {bodyShapeInfo.tip}
              </p>
            </div>

            <div className="mt-4 grid grid-cols-2 gap-3.5">
              {[
                { label: 'Tinggi (cm)', value: height, setter: setHeight },
                { label: 'Bahu (cm)', value: shoulder, setter: setShoulder },
                { label: 'Dada (cm)', value: bust, setter: setBust },
                { label: 'Pinggang (cm)', value: waist, setter: setWaist },
                { label: 'Pinggul (cm)', value: hips, setter: setHips },
              ].map((field) => (
                <div key={field.label}>
                  <label className="block text-xs text-neutral-800 mb-1.5">
                    {field.label}
                  </label>
                  <input
                    type="number"
                    value={field.value}
                    onChange={(e) => field.setter(e.target.value)}
                    placeholder="0"
                    className="w-full rounded-lg bg-[#ECE9EB] border border-[#D8D1D9] px-3 py-2 text-sm text-neutral-900 focus:outline-none focus:border-[#78446F]"
                  />
                </div>
              ))}
            </div>
          </div>

          <p className="mt-5 text-[11px] text-neutral-600 font-sans leading-relaxed">
            Ubah manual atau lakukan foto ulang. Data ini dipakai untuk menghitung
            kecocokan bentuk tubuh.
          </p>
        </section>

        {/* KARTU 2: Undertone & Profil Gaya (Termasuk Palet Cocok & Dihindari - PRD Hal. 13) */}
        <section className="bg-white rounded-2xl border border-[#EAE4EB] shadow-xs p-5">
          <div className="flex items-center justify-between gap-2 flex-wrap">
            <h2 className="text-xl font-normal text-[#6D3B65]">
              Undertone &amp; Gaya
            </h2>
            <ConfidenceBadge confidence={undertoneConf} />
          </div>

          {/* Undertone */}
          <div className="mt-3">
            <p className="text-xs text-neutral-800 mb-2">Undertone kulit</p>
            <div className="grid grid-cols-3 rounded-full bg-[#EFE4EE] p-1">
              {(
                [
                  { key: 'warm', label: 'Warm' },
                  { key: 'cool', label: 'Cool' },
                  { key: 'neutral', label: 'Neutral' },
                ] as const
              ).map((tone) => (
                <button
                  key={tone.key}
                  type="button"
                  onClick={() => setUndertone(tone.key)}
                  className={`py-1.5 rounded-full text-sm transition-colors cursor-pointer ${
                    undertone === tone.key
                      ? 'bg-[#78446F] text-white shadow-2xs'
                      : 'text-[#6D4467] hover:text-[#4A2545]'
                  }`}
                >
                  {tone.label}
                </button>
              ))}
            </div>
          </div>

          {/* Warna Kulit Avatar */}
          <div className="mt-4">
            <p className="text-xs text-neutral-800 mb-2">Warna kulit avatar</p>
            <div className="flex items-center gap-2.5 flex-wrap">
              {SKIN_TONES.map((tone) => {
                const isSelected = skinTone === tone.hex
                return (
                  <button
                    key={tone.hex}
                    type="button"
                    onClick={() => setSkinTone(tone.hex)}
                    title={tone.name}
                    style={{ backgroundColor: tone.hex }}
                    className={`w-7 h-7 rounded-full border transition-transform cursor-pointer ${
                      isSelected
                        ? 'ring-2 ring-[#78446F] ring-offset-2 scale-105 border-white'
                        : 'border-black/10 hover:scale-105'
                    }`}
                  />
                )
              })}
            </div>
          </div>

          {/* Palet Warna Cocok (PRD Hal. 13) */}
          <div className="mt-4">
            <p className="text-xs font-sans font-medium text-[#2F855A] mb-2 flex items-center gap-1">
              <Check className="w-3.5 h-3.5" />
              Palet warna yang cocok
            </p>
            <div className="flex flex-wrap gap-1.5">
              {undertoneData.recommended.map((c) => (
                <ColorChip key={c.name} hex={c.hex} name={c.name} size="sm" />
              ))}
            </div>
          </div>

          {/* Palet Warna Dihindari (PRD Hal. 13) */}
          <div className="mt-3.5">
            <p className="text-xs font-sans font-medium text-[#9E3E52] mb-2 flex items-center gap-1">
              <X className="w-3.5 h-3.5" />
              Warna yang sebaiknya dihindari
            </p>
            <div className="flex flex-wrap gap-1.5">
              {undertoneData.avoid.map((c) => (
                <ColorChip key={c.name} hex={c.hex} name={c.name} size="sm" />
              ))}
            </div>
          </div>

          {/* Preferensi Gaya */}
          <div className="mt-4">
            <p className="text-xs text-neutral-800 mb-2">Preferensi gaya</p>
            <div className="flex flex-wrap gap-1.5">
              {STYLE_PREFERENCES.map((style) => {
                const isSelected = selectedStyles.includes(style)
                return (
                  <button
                    key={style}
                    type="button"
                    onClick={() => toggleStyle(style)}
                    className={`px-3.5 py-1 rounded-full text-xs border transition-colors cursor-pointer ${
                      isSelected
                        ? 'bg-[#78446F] border-[#78446F] text-white shadow-2xs'
                        : 'bg-white border-[#D8CFD9] text-neutral-800 hover:bg-[#F5EEF5]'
                    }`}
                  >
                    {style}
                  </button>
                )
              })}
            </div>
          </div>
        </section>

        {/* KARTU 3: Ukuran & Privasi */}
        <section className="bg-white rounded-2xl border border-[#EAE4EB] shadow-xs p-5 flex flex-col justify-between">
          <div>
            <h2 className="text-xl font-normal text-[#6D3B65]">
              Ukuran &amp; Privasi
            </h2>

            <div className="mt-3 grid grid-cols-2 gap-3.5">
              <div>
                <label className="block text-xs text-neutral-800 mb-1.5">
                  Ukuran Atasan
                </label>
                <select
                  value={topSize}
                  onChange={(e) => setTopSize(e.target.value)}
                  className="w-full rounded-lg bg-[#F5F3F5] border border-[#D8D1D9] px-3 py-2 text-sm text-neutral-900 focus:outline-none focus:border-[#78446F] cursor-pointer"
                >
                  {['XS', 'S', 'M', 'L', 'XL'].map((s) => (
                    <option key={s} value={s}>
                      {s}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs text-neutral-800 mb-1.5">
                  Ukuran Bawahan
                </label>
                <select
                  value={bottomSize}
                  onChange={(e) => setBottomSize(e.target.value)}
                  className="w-full rounded-lg bg-[#F5F3F5] border border-[#D8D1D9] px-3 py-2 text-sm text-neutral-900 focus:outline-none focus:border-[#78446F] cursor-pointer"
                >
                  {['XS', 'S', 'M', 'L', 'XL'].map((s) => (
                    <option key={s} value={s}>
                      {s}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs text-neutral-800 mb-1.5">
                  Ukuran Sepatu
                </label>
                <select
                  value={shoeSize}
                  onChange={(e) => setShoeSize(e.target.value)}
                  className="w-full rounded-lg bg-[#F5F3F5] border border-[#D8D1D9] px-3 py-2 text-sm text-neutral-900 focus:outline-none focus:border-[#78446F] cursor-pointer"
                >
                  {['35', '36', '37', '38', '39', '40', '41', '42'].map((s) => (
                    <option key={s} value={s}>
                      {s}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="mt-5 pt-4 border-t border-[#EFEAEF] space-y-4">
              <div className="flex items-center justify-between gap-3">
                <div>
                  <p className="text-sm text-black leading-tight">
                    Pakai data tubuh untuk skor
                  </p>
                  <p className="text-[11px] text-[#8B6A86] mt-0.5 font-sans">
                    Diperlukan untuk Cek Produk
                  </p>
                </div>
                <ToggleSwitch
                  checked={useBodyData}
                  onChange={() => setUseBodyData(!useBodyData)}
                  label="Pakai data tubuh untuk skor"
                />
              </div>

              <div className="flex items-center justify-between gap-3">
                <div>
                  <p className="text-sm text-black leading-tight">
                    Notifikasi kecocokan
                  </p>
                  <p className="text-[11px] text-[#8B6A86] mt-0.5 font-sans">
                    Saat produk tersimpan cocok untukmu
                  </p>
                </div>
                <ToggleSwitch
                  checked={matchAlerts}
                  onChange={() => setMatchAlerts(!matchAlerts)}
                  label="Notifikasi kecocokan"
                />
              </div>

              <div className="flex items-center justify-between gap-3">
                <div>
                  <p className="text-sm text-black leading-tight">
                    Bagikan outfit ke publik
                  </p>
                  <p className="text-[11px] text-[#8B6A86] mt-0.5 font-sans">
                    Nonaktif secara bawaan
                  </p>
                </div>
                <ToggleSwitch
                  checked={sharePublicly}
                  onChange={() => setSharePublicly(!sharePublicly)}
                  label="Bagikan outfit ke publik"
                />
              </div>
            </div>
          </div>

          <div className="mt-6">
            <button
              type="button"
              onClick={handleDeleteBodyData}
              className="w-full py-2 rounded-full border border-[#B97B86] text-[#9E3E52] hover:bg-[#FDF2F4] text-sm transition-colors cursor-pointer"
            >
              Hapus data tubuh
            </button>
          </div>
        </section>
      </div>

      {/* Catatan Resmi PRD Hal. 13 */}
      <div className="mt-5 rounded-xl bg-[#EFE6EE] border border-[#DECDE0] px-4 py-2.5 flex items-center gap-2 text-xs font-sans text-[#5B2E53]">
        <Info className="w-4 h-4 shrink-0 text-[#78446F]" />
        <span>
          Catatan: Hasil analisis bentuk tubuh dan undertone adalah{' '}
          <strong>perkiraan, bukan diagnosis</strong>. Untuk menghapus akun
          secara permanen, buka{' '}
          <button
            type="button"
            onClick={() => router.push('/pengaturan')}
            className="underline font-medium cursor-pointer"
          >
            Pengaturan &amp; Privasi
          </button>
          .
        </span>
      </div>
    </AppShell>
  )
}