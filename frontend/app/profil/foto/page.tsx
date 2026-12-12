'use client'

import { useState } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import {
  Ruler,
  Camera,
  Upload,
  CheckCircle2,
  ArrowLeft,
  Sparkles,
  AlertTriangle,
} from 'lucide-react'
import { Button, Card } from '@/components/ui/primitives'
import { ImageUploader } from '@/components/ui/ImageUploader'
import { CameraCapture } from '@/components/ui/CameraCapture'
import { LoadingState } from '@/components/ui/states'
import { useToast } from '@/components/ui/Toast'
import { ERROR_MESSAGES, getErrorMessage } from '@/lib/errors'
import { api, isApiConfigured } from '@/lib/api'

type CaptureTab = 'camera' | 'upload'

const BODY_CHECKLIST = [
  'Berdiri tegak menghadap kamera (jarak ±2 meter)',
  'Memakai pakaian yang cukup pas badan',
  'Cahaya terang dan merata, latar tidak ramai',
  'Kepala sampai kaki terlihat penuh dalam foto',
]

export default function ProfilFotoPage() {
  const router = useRouter()
  const { showToast } = useToast()

  const [logoError, setLogoError] = useState(false)
  const [step, setStep] = useState<1 | 2 | 3 | 4>(1)
  const [heightCm, setHeightCm] = useState('')
  const [heightError, setHeightError] = useState<string | null>(null)

  const [bodyTab, setBodyTab] = useState<CaptureTab>('camera')
  const [bodyPreview, setBodyPreview] = useState<string | null>(null)
  const [bodyFile, setBodyFile] = useState<File | null>(null)
  const [faceFile, setFaceFile] = useState<File | null>(null)

  const [faceTab, setFaceTab] = useState<CaptureTab>('camera')
  const [facePreview, setFacePreview] = useState<string | null>(null)

  const [analyzing, setAnalyzing] = useState(false)
  const [retakeWarning, setRetakeWarning] = useState<string | null>(null)

  const handleNextFromHeight = () => {
    const val = Number(heightCm)
    if (!val || val < 120 || val > 220) {
      setHeightError('Masukkan tinggi badan yang valid antara 120–220 cm.')
      return
    }
    setHeightError(null)
    setStep(2)
  }

  const handleAnalyze = async () => {
    setRetakeWarning(null)
    setAnalyzing(true)

    if (isApiConfigured) {
      if (!bodyFile || !faceFile) {
        setAnalyzing(false)
        setRetakeWarning('Ambil foto badan dan foto wajah dulu.')
        return
      }
      // POST /body/analyze -> model bentuk tubuh (BodyM + FFIT) & undertone (CIELAB)
      try {
        const profile = await api.analyzeBody(bodyFile, faceFile, Number(heightCm))
        localStorage.setItem(
          'wearwise_body_profile',
          JSON.stringify({ ...profile, updated_at: profile.updated_at ?? profile.created_at })
        )
        showToast('Analisis profil tubuh & undertone selesai!', 'success')
        router.push('/profil')
      } catch (err) {
        const code = (err as { code?: string }).code
        if (code === 'retake_photo' || code === 'no_person' || code === 'no_face') {
          setRetakeWarning(getErrorMessage(err))
        } else {
          showToast(getErrorMessage(err), 'error')
        }
      } finally {
        setAnalyzing(false)
      }
      return
    }

    // Simulasi panggilan POST /api/v1/body/analyze (siap disambungkan ke FastAPI)
    setTimeout(() => {
      const mockProfile = {
        height_cm: Number(heightCm),
        body_shape: 'pear',
        body_conf: 0.88,
        undertone: 'warm',
        undertone_conf: 0.84,
        body_photo_preview: bodyPreview,
        face_photo_preview: facePreview,
        retake: false,
        updated_at: new Date().toISOString(),
      }

      if (mockProfile.body_conf < 0.6 || mockProfile.undertone_conf < 0.6) {
        setAnalyzing(false)
        setRetakeWarning(ERROR_MESSAGES.retake_photo)
        return
      }

      localStorage.setItem('wearwise_body_profile', JSON.stringify(mockProfile))
      showToast('Analisis profil tubuh & undertone selesai!', 'success')
      setAnalyzing(false)
      router.push('/profil')
    }, 1500)
  }

  return (
    <div className="min-h-screen w-full bg-[#F7F5F7] text-neutral-900 flex flex-col">
      {/* Header Minimalis Sejajar dengan Lebar Form */}
      <header className="w-full px-4 sm:px-6 h-16 flex items-center justify-center">
        <div className="w-full max-w-2xl flex items-center justify-between">
          <Link href="/" className="flex items-center">
            {!logoError ? (
              <img
                src="/images/logo-wearwise.png"
                alt="WearWise"
                onError={() => setLogoError(true)}
                className="h-7 w-auto object-contain"
              />
            ) : (
              <span className="text-2xl font-normal tracking-tight text-black">
                WearWise
              </span>
            )}
          </Link>

          <button
            type="button"
            onClick={() => router.back()}
            className="inline-flex items-center gap-1.5 text-sm text-[#78446F] hover:underline cursor-pointer"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>Kembali</span>
          </button>
        </div>
      </header>

      {/* Konten Utama Fokus di Tengah */}
      <main className="flex-1 w-full px-4 sm:px-6 pt-4 pb-14 flex items-start justify-center">
        <div className="w-full max-w-2xl">
          {/* Header & Progress 3 Langkah */}
          <div className="mb-6">
            <p className="text-xs uppercase tracking-[0.18em] text-[#78446F] font-sans">
              Pemindaian Profil · Langkah {Math.min(step, 3)} dari 3
            </p>
            <h1 className="text-3xl sm:text-4xl font-normal text-black mt-1">
              {step === 1 && 'Berapa Tinggi Badanmu?'}
              {step === 2 && 'Foto Seluruh Badan'}
              {step === 3 && 'Foto Wajah (Cahaya Alami)'}
              {step === 4 && 'Pratinjau & Kirim Analisis'}
            </h1>

            <div className="mt-4 flex items-center gap-2">
              {[1, 2, 3, 4].map((num) => (
                <span
                  key={num}
                  className={`h-2 rounded-full transition-all ${
                    num === step
                      ? 'w-12 bg-[#78446F]'
                      : num < step
                        ? 'w-6 bg-[#B992B3]'
                        : 'w-6 bg-[#E5DAE6]'
                  }`}
                />
              ))}
            </div>
          </div>

          {/* Layar "Sedang menganalisis" sesuai PRD Hal. 13 */}
          {analyzing ? (
            <LoadingState
              variant="generating"
              title="Sedang menganalisis profilmu..."
              subtitle="WearWise sedang memperkirakan bentuk tubuh dan undertone kulitmu. Proses ini hanya butuh beberapa detik."
            />
          ) : (
            <Card className="p-6">
              {retakeWarning && (
                <div className="mb-4 flex items-start gap-2.5 rounded-xl bg-[#FDF2F4] border border-[#E7BCC5] p-3.5 text-xs font-sans text-[#9E3E52]">
                  <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
                  <span>{retakeWarning}</span>
                </div>
              )}

              {/* LANGKAH 1: TINGGI BADAN (120–220 cm) */}
              {step === 1 && (
                <div className="space-y-5">
                  <p className="text-sm text-neutral-600 font-sans leading-relaxed">
                    Tinggi badan digunakan sebagai kalibrasi proporsi bersama
                    foto seluruh badanmu.
                  </p>

                  <div>
                    <label className="block text-sm text-black mb-2">
                      Tinggi Badan (cm)
                    </label>
                    <div className="flex items-center bg-[#F8F5F8] border border-[#D8C8D7] focus-within:border-[#78446F] rounded-xl px-4 py-3">
                      <Ruler className="w-4 h-4 text-[#78446F] mr-3 shrink-0" />
                      <input
                        type="number"
                        min={120}
                        max={220}
                        value={heightCm}
                        onChange={(e) => setHeightCm(e.target.value)}
                        placeholder="Contoh: 165"
                        className="w-full bg-transparent text-base text-neutral-900 placeholder:text-neutral-400 focus:outline-none"
                      />
                      <span className="text-sm text-[#78446F] ml-2 font-sans">
                        cm
                      </span>
                    </div>
                    {heightError && (
                      <p className="mt-1.5 text-xs text-[#9E3E52] font-sans">
                        {heightError}
                      </p>
                    )}
                  </div>

                  <Button fullWidth size="lg" onClick={handleNextFromHeight}>
                    Lanjut ke Foto Tubuh
                  </Button>
                </div>
              )}

              {/* LANGKAH 2: FOTO SELURUH BADAN + GARIS BANTU + DAFTAR CEK */}
              {step === 2 && (
                <div className="space-y-5">
                  <div className="rounded-xl bg-[#F6EFF6] border border-[#E5D6E4] p-4">
                    <p className="text-xs font-semibold text-[#5B2E53] font-sans mb-2">
                      Daftar Cek Foto Seluruh Badan:
                    </p>
                    <ul className="space-y-1.5 text-xs text-neutral-700 font-sans">
                      {BODY_CHECKLIST.map((tip) => (
                        <li key={tip} className="flex items-start gap-2">
                          <CheckCircle2 className="w-3.5 h-3.5 text-[#78446F] shrink-0 mt-0.5" />
                          <span>{tip}</span>
                        </li>
                      ))}
                    </ul>
                  </div>

                  <div className="grid grid-cols-2 rounded-full bg-[#EFE4EE] p-1">
                    <button
                      type="button"
                      onClick={() => setBodyTab('camera')}
                      className={`py-2 rounded-full text-xs font-sans inline-flex items-center justify-center gap-1.5 transition-colors cursor-pointer ${
                        bodyTab === 'camera'
                          ? 'bg-[#78446F] text-white shadow-2xs'
                          : 'text-[#6A4564]'
                      }`}
                    >
                      <Camera className="w-3.5 h-3.5" />
                      Kamera (Garis Bantu)
                    </button>
                    <button
                      type="button"
                      onClick={() => setBodyTab('upload')}
                      className={`py-2 rounded-full text-xs font-sans inline-flex items-center justify-center gap-1.5 transition-colors cursor-pointer ${
                        bodyTab === 'upload'
                          ? 'bg-[#78446F] text-white shadow-2xs'
                          : 'text-[#6A4564]'
                      }`}
                    >
                      <Upload className="w-3.5 h-3.5" />
                      Unggah File
                    </button>
                  </div>

                  {bodyTab === 'camera' ? (
                    <CameraCapture
                      guide="body"
                      onCapture={(file, url) => {
                        setBodyFile(file)
                        setBodyPreview(url)
                        showToast('Foto tubuh siap!', 'success')
                      }}
                    />
                  ) : (
                    <ImageUploader
                      label="Unggah foto seluruh badan"
                      previewUrl={bodyPreview}
                      onSelect={(file, url) => {
                        setBodyFile(file)
                        setBodyPreview(url)
                      }}
                      onClear={() => setBodyPreview(null)}
                      onError={(msg) => showToast(msg, 'error')}
                    />
                  )}

                  <div className="flex items-center justify-between gap-3 pt-2">
                    <Button variant="outline" onClick={() => setStep(1)}>
                      <ArrowLeft className="w-4 h-4" />
                      Kembali
                    </Button>
                    <Button disabled={!bodyPreview} onClick={() => setStep(3)}>
                      Lanjut ke Foto Wajah
                    </Button>
                  </div>
                </div>
              )}

              {/* LANGKAH 3: FOTO WAJAH DI CAHAYA ALAMI */}
              {step === 3 && (
                <div className="space-y-5">
                  <div className="rounded-xl bg-[#F6EFF6] border border-[#E5D6E4] p-4 text-xs text-neutral-700 font-sans leading-relaxed">
                    <p className="font-semibold text-[#5B2E53] mb-1">
                      Tips Foto Wajah untuk Undertone:
                    </p>
                    Ambil foto di dekat jendela (cahaya alami), tanpa filter
                    warna, dan hadapkan wajah lurus ke kamera.
                  </div>

                  <div className="grid grid-cols-2 rounded-full bg-[#EFE4EE] p-1">
                    <button
                      type="button"
                      onClick={() => setFaceTab('camera')}
                      className={`py-2 rounded-full text-xs font-sans inline-flex items-center justify-center gap-1.5 transition-colors cursor-pointer ${
                        faceTab === 'camera'
                          ? 'bg-[#78446F] text-white shadow-2xs'
                          : 'text-[#6A4564]'
                      }`}
                    >
                      <Camera className="w-3.5 h-3.5" />
                      Kamera (Garis Bantu)
                    </button>
                    <button
                      type="button"
                      onClick={() => setFaceTab('upload')}
                      className={`py-2 rounded-full text-xs font-sans inline-flex items-center justify-center gap-1.5 transition-colors cursor-pointer ${
                        faceTab === 'upload'
                          ? 'bg-[#78446F] text-white shadow-2xs'
                          : 'text-[#6A4564]'
                      }`}
                    >
                      <Upload className="w-3.5 h-3.5" />
                      Unggah File
                    </button>
                  </div>

                  {faceTab === 'camera' ? (
                    <CameraCapture
                      guide="face"
                      onCapture={(file, url) => {
                        setFaceFile(file)
                        setFacePreview(url)
                        showToast('Foto wajah siap!', 'success')
                      }}
                    />
                  ) : (
                    <ImageUploader
                      label="Unggah foto wajah di cahaya alami"
                      previewUrl={facePreview}
                      onSelect={(file, url) => {
                        setFaceFile(file)
                        setFacePreview(url)
                      }}
                      onClear={() => setFacePreview(null)}
                      onError={(msg) => showToast(msg, 'error')}
                    />
                  )}

                  <div className="flex items-center justify-between gap-3 pt-2">
                    <Button variant="outline" onClick={() => setStep(2)}>
                      <ArrowLeft className="w-4 h-4" />
                      Kembali
                    </Button>
                    <Button disabled={!facePreview} onClick={() => setStep(4)}>
                      Lihat Pratinjau
                    </Button>
                  </div>
                </div>
              )}

              {/* LANGKAH 4: PRATINJAU & KIRIM */}
              {step === 4 && (
                <div className="space-y-5">
                  <div className="rounded-xl bg-[#F6EFF6] border border-[#E5D6E4] px-4 py-3 flex items-center justify-between text-sm font-sans">
                    <span className="text-neutral-700">Tinggi Badan</span>
                    <span className="font-semibold text-[#5B2E53]">
                      {heightCm} cm
                    </span>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div className="rounded-xl border border-[#E5DBE6] p-3 text-center">
                      <p className="text-xs text-[#78446F] font-sans mb-2">
                        Foto Seluruh Badan
                      </p>
                      {bodyPreview && (
                        <img
                          src={bodyPreview}
                          alt="Pratinjau tubuh"
                          className="h-56 w-full object-contain rounded-lg bg-[#F7F5F7]"
                        />
                      )}
                    </div>

                    <div className="rounded-xl border border-[#E5DBE6] p-3 text-center">
                      <p className="text-xs text-[#78446F] font-sans mb-2">
                        Foto Wajah
                      </p>
                      {facePreview && (
                        <img
                          src={facePreview}
                          alt="Pratinjau wajah"
                          className="h-56 w-full object-contain rounded-lg bg-[#F7F5F7]"
                        />
                      )}
                    </div>
                  </div>

                  <div className="flex items-center justify-between gap-3 pt-2">
                    <Button variant="outline" onClick={() => setStep(3)}>
                      <ArrowLeft className="w-4 h-4" />
                      Ubah Foto
                    </Button>
                    <Button size="lg" onClick={handleAnalyze}>
                      <Sparkles className="w-4 h-4" />
                      Kirim &amp; Analisis
                    </Button>
                  </div>
                </div>
              )}
            </Card>
          )}
        </div>
      </main>
    </div>
  )
}