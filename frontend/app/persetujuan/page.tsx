'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { ShieldCheck, Check, Lock, Trash2 } from 'lucide-react'
import { Button, Card } from '@/components/ui/primitives'
import { useToast } from '@/components/ui/Toast'
import { api, isApiConfigured } from '@/lib/api'
import { getErrorMessage } from '@/lib/errors'

export default function PersetujuanPage() {
  const router = useRouter()
  const { showToast } = useToast()

  const [bodyPhoto, setBodyPhoto] = useState(false)
  const [facePhoto, setFacePhoto] = useState(false)
  const [research, setResearch] = useState(false)
  const [saving, setSaving] = useState(false)

  // Sesuai PRD: tombol Lanjut baru aktif setelah 2 kotak wajib dicentang
  const canContinue = bodyPhoto && facePhoto

  const handleSubmit = async () => {
    if (!canContinue) return
    setSaving(true)

    const payload = {
      body_photo: bodyPhoto,
      face_photo: facePhoto,
      research,
      updated_at: new Date().toISOString(),
    }

    if (isApiConfigured) {
      try {
        await api.giveConsent({ body_photo: bodyPhoto, face_photo: facePhoto, research })
      } catch (err) {
        showToast(getErrorMessage(err), 'error')
        setSaving(false)
        return
      }
    }
    localStorage.setItem('wearwise_consent', JSON.stringify(payload))
    showToast('Persetujuan data tersimpan.', 'success')
    setSaving(false)
    router.push('/profil/foto')
  }

  return (
    <div className="min-h-screen bg-[#F7F5F7] text-neutral-900 flex items-center justify-center px-4 py-10">
      <div className="w-full max-w-xl">
        <div className="text-center mb-6">
          <div className="w-12 h-12 mx-auto rounded-full bg-[#EFE4EE] text-[#78446F] flex items-center justify-center mb-3">
            <ShieldCheck className="w-6 h-6" />
          </div>
          <h1 className="text-3xl sm:text-4xl font-normal text-black">
            Persetujuan Pemrosesan Data
          </h1>
          <p className="mt-1.5 text-sm text-neutral-600 font-sans">
            Sebelum memindai profil tubuh dan wajah, mohon tinjau dan setujui
            penggunaan data berikut sesuai UU Pelindungan Data Pribadi (UU PDP).
          </p>
        </div>

        <Card className="p-6 space-y-5">
          {/* Ringkasan Kebijakan Data (UU PDP) */}
          <div className="rounded-xl bg-[#F6EFF6] border border-[#E5D6E4] p-4 space-y-2 text-xs font-sans text-neutral-700 leading-relaxed">
            <p className="font-semibold text-[#5B2E53] text-sm">
              Ringkasan Kebijakan Data WearWise (UU PDP)
            </p>
            <div className="flex items-start gap-2">
              <Lock className="w-3.5 h-3.5 text-[#78446F] shrink-0 mt-0.5" />
              <span>
                Foto disimpan di penyimpanan privat khusus akunmu dan hanya
                diakses menggunakan tautan sementara (signed URL).
              </span>
            </div>
            <div className="flex items-start gap-2">
              <Trash2 className="w-3.5 h-3.5 text-[#78446F] shrink-0 mt-0.5" />
              <span>
                Kamu berhak mencabut persetujuan, menghapus profil tubuh, atau
                menghapus seluruh akun dan foto kapan saja di halaman Pengaturan.
              </span>
            </div>
          </div>

          {/* 3 Kotak Centang Sesuai PRD */}
          <div className="space-y-3">
            {[
              {
                key: 'body',
                checked: bodyPhoto,
                toggle: () => setBodyPhoto(!bodyPhoto),
                required: true,
                title: 'Pemrosesan Foto Seluruh Badan',
                desc: 'Digunakan untuk memperkirakan bentuk tubuh dan simulasi virtual try-on.',
              },
              {
                key: 'face',
                checked: facePhoto,
                toggle: () => setFacePhoto(!facePhoto),
                required: true,
                title: 'Pemrosesan Foto Wajah',
                desc: 'Digunakan untuk memperkirakan undertone kulit (hangat, netral, dingin) guna rekomendasi warna.',
              },
              {
                key: 'research',
                checked: research,
                toggle: () => setResearch(!research),
                required: false,
                title: 'Izin Data untuk Evaluasi Penelitian Akademik',
                desc: 'Opsional. Data evaluasi tanpa identitas publik untuk membantu peningkatan akurasi model WearWise.',
              },
            ].map((item) => (
              <button
                key={item.key}
                type="button"
                onClick={item.toggle}
                className={`w-full text-left flex items-start gap-3 rounded-xl border p-3.5 transition-colors cursor-pointer ${
                  item.checked
                    ? 'bg-[#FAF4FA] border-[#78446F]'
                    : 'bg-white border-[#E4DAE5] hover:bg-[#FAF7FA]'
                }`}
              >
                <span
                  className={`mt-0.5 w-5 h-5 rounded-md border flex items-center justify-center shrink-0 transition-colors ${
                    item.checked
                      ? 'bg-[#78446F] border-[#78446F] text-white'
                      : 'bg-white border-[#C4AEC1]'
                  }`}
                >
                  {item.checked && <Check className="w-3.5 h-3.5" />}
                </span>

                <div className="flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-sm font-medium text-black">
                      {item.title}
                    </span>
                    <span
                      className={`text-[10px] font-sans px-2 py-0.5 rounded-full ${
                        item.required
                          ? 'bg-[#EFE4EE] text-[#78446F]'
                          : 'bg-neutral-100 text-neutral-600'
                      }`}
                    >
                      {item.required ? 'Wajib' : 'Opsional'}
                    </span>
                  </div>
                  <p className="mt-0.5 text-xs text-neutral-600 font-sans leading-relaxed">
                    {item.desc}
                  </p>
                </div>
              </button>
            ))}
          </div>

          <Button
            fullWidth
            size="lg"
            disabled={!canContinue || saving}
            onClick={handleSubmit}
          >
            {saving ? 'Menyimpan...' : 'Setuju & Lanjut ke Foto Profil'}
          </Button>

          {!canContinue && (
            <p className="text-center text-xs text-neutral-500 font-sans">
              Centang kedua persetujuan wajib di atas untuk melanjutkan.
            </p>
          )}
        </Card>
      </div>
    </div>
  )
}