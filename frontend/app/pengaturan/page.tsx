'use client'

import { useState, useEffect } from 'react'
import { useRouter } from 'next/navigation'
import {
  User,
  ShieldCheck,
  Trash2,
  LogOut,
  AlertTriangle,
  Check,
} from 'lucide-react'
import { AppShell } from '@/components/AppShell'
import { Button, Card } from '@/components/ui/primitives'
import { useToast } from '@/components/ui/Toast'
import { supabase, isSupabaseConfigured } from '@/lib/supabase'
import { api, isApiConfigured } from '@/lib/api'
import { getErrorMessage } from '@/lib/errors'

export default function PengaturanPage() {
  const router = useRouter()
  const { showToast } = useToast()

  const [userName, setUserName] = useState('Pengguna WearWise')
  const [userEmail, setUserEmail] = useState('pengguna@wearwise.id')

  const [bodyPhoto, setBodyPhoto] = useState(true)
  const [facePhoto, setFacePhoto] = useState(true)
  const [research, setResearch] = useState(false)

  const [confirmDeleteText, setConfirmDeleteText] = useState('')
  const [deletingAccount, setDeletingAccount] = useState(false)

  useEffect(() => {
    try {
      const userRaw = localStorage.getItem('wearwise_user')
      if (userRaw) {
        const u = JSON.parse(userRaw) as { name?: string; email?: string }
        if (u.name) setUserName(u.name)
        if (u.email) setUserEmail(u.email)
      }
      const consentRaw = localStorage.getItem('wearwise_consent')
      if (consentRaw) {
        const c = JSON.parse(consentRaw) as {
          body_photo?: boolean
          face_photo?: boolean
          research?: boolean
        }
        setBodyPhoto(Boolean(c.body_photo))
        setFacePhoto(Boolean(c.face_photo))
        setResearch(Boolean(c.research))
      }
    } catch {
      // abaikan jika JSON kosong
    }
    if (isApiConfigured) {
      api
        .getConsent()
        .then((c) => {
          setBodyPhoto(c.body_photo)
          setFacePhoto(c.face_photo)
          setResearch(c.research)
        })
        .catch(() => undefined)
    }
  }, [])

  const handleSaveConsent = async () => {
    if (isApiConfigured) {
      try {
        await api.giveConsent({ body_photo: bodyPhoto, face_photo: facePhoto, research })
      } catch (err) {
        showToast(getErrorMessage(err), 'error')
        return
      }
    }
    localStorage.setItem(
      'wearwise_consent',
      JSON.stringify({
        body_photo: bodyPhoto,
        face_photo: facePhoto,
        research,
        updated_at: new Date().toISOString(),
      })
    )
    showToast('Perubahan persetujuan data berhasil disimpan.', 'success')
  }

  const handleDeleteBodyProfile = async () => {
    if (isApiConfigured) {
      try {
        await api.deleteProfile()
      } catch (err) {
        if ((err as { code?: string }).code !== 'not_found') {
          showToast(getErrorMessage(err), 'error')
          return
        }
      }
    }
    localStorage.removeItem('wearwise_body_profile')
    showToast('Profil tubuh dan foto terkait telah dihapus.', 'info')
  }

  const handleDeleteAccount = async () => {
    if (confirmDeleteText !== 'HAPUS') return
    setDeletingAccount(true)

    if (isApiConfigured) {
      try {
        await api.deleteMe() // hapus semua data + akun di server
      } catch (err) {
        showToast(getErrorMessage(err), 'error')
        setDeletingAccount(false)
        return
      }
    }
    localStorage.removeItem('wearwise_user')
    localStorage.removeItem('wearwise_consent')
    localStorage.removeItem('wearwise_body_profile')
    localStorage.removeItem('wearwise_clothes')
    localStorage.removeItem('wearwise_tryon_history')

    if (isSupabaseConfigured && supabase) {
      await supabase.auth.signOut()
    }

    showToast('Akun dan seluruh data berhasil dihapus permanen.', 'info')
    setDeletingAccount(false)
    router.push('/')
  }

  const handleLogout = async () => {
    if (isSupabaseConfigured && supabase) {
      await supabase.auth.signOut()
    }
    showToast('Kamu telah keluar dari akun.', 'info')
    router.push('/masuk')
  }

  return (
    <AppShell>
      <div className="w-full space-y-6">
        <div>
          <h1 className="text-3xl sm:text-4xl font-normal text-black">
            Pengaturan &amp; Privasi
          </h1>
          <p className="text-sm text-neutral-600 font-sans mt-0.5">
            Kelola akun, persetujuan pemrosesan foto (UU PDP), dan penghapusan
            data.
          </p>
        </div>

        {/* 1. Info Akun */}
        <Card className="p-6">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="flex items-center gap-3.5">
              <div className="w-12 h-12 rounded-full bg-[#EFE4EE] text-[#78446F] flex items-center justify-center shrink-0">
                <User className="w-5 h-5" />
              </div>
              <div>
                <p className="text-lg text-black leading-tight">{userName}</p>
                <p className="text-xs text-neutral-600 font-sans">{userEmail}</p>
              </div>
            </div>

            <Button variant="outline" size="sm" onClick={handleLogout}>
              <LogOut className="w-4 h-4" />
              Keluar
            </Button>
          </div>
        </Card>

        {/* 2. Ubah Persetujuan Data (POST /consent) */}
        <Card className="p-6 space-y-4">
          <div className="flex items-center gap-2">
            <ShieldCheck className="w-5 h-5 text-[#78446F]" />
            <h2 className="text-xl font-normal text-black">
              Persetujuan Pemrosesan Data
            </h2>
          </div>

          <div className="space-y-2.5">
            {[
              {
                label: 'Izinkan pemrosesan foto seluruh badan',
                checked: bodyPhoto,
                toggle: () => setBodyPhoto(!bodyPhoto),
              },
              {
                label: 'Izinkan pemrosesan foto wajah untuk analisis undertone',
                checked: facePhoto,
                toggle: () => setFacePhoto(!facePhoto),
              },
              {
                label: 'Izinkan data evaluasi untuk penelitian (opsional)',
                checked: research,
                toggle: () => setResearch(!research),
              },
            ].map((item) => (
              <button
                key={item.label}
                type="button"
                onClick={item.toggle}
                className="w-full flex items-center gap-3 rounded-xl border border-[#E6DCE7] bg-[#FAF8FA] hover:bg-[#F3EBF2] px-4 py-3 text-left transition-colors cursor-pointer"
              >
                <span
                  className={`w-5 h-5 rounded-md border flex items-center justify-center shrink-0 ${
                    item.checked
                      ? 'bg-[#78446F] border-[#78446F] text-white'
                      : 'bg-white border-[#C4AEC1]'
                  }`}
                >
                  {item.checked && <Check className="w-3.5 h-3.5" />}
                </span>
                <span className="text-sm font-sans text-neutral-800">
                  {item.label}
                </span>
              </button>
            ))}
          </div>

          <Button size="sm" onClick={handleSaveConsent}>
            Simpan Persetujuan
          </Button>
        </Card>

        {/* 3. Hapus Profil Tubuh (DELETE /body/profile) */}
        <Card className="p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h2 className="text-xl font-normal text-black">
              Hapus Profil Tubuh
            </h2>
            <p className="text-xs text-neutral-600 font-sans mt-1">
              Menghapus foto tubuh, foto wajah, dan hasil analisis bentuk tubuh
              tanpa menghapus akun atau lemari pakaianmu.
            </p>
          </div>
          <Button
            variant="danger"
            size="sm"
            onClick={handleDeleteBodyProfile}
            className="shrink-0"
          >
            <Trash2 className="w-4 h-4" />
            Hapus Profil Tubuh
          </Button>
        </Card>

        {/* 4. Hapus Akun + Semua Data (Konfirmasi Ketik HAPUS - PRD Hal. 16) */}
        <Card className="p-6 border-[#E5BFC7] bg-[#FFF9FA] space-y-4">
          <div className="flex items-start gap-2.5">
            <AlertTriangle className="w-5 h-5 text-[#9E3E52] shrink-0 mt-0.5" />
            <div>
              <h2 className="text-xl font-normal text-[#7A2637]">
                Hapus Akun &amp; Semua Data
              </h2>
              <p className="text-xs text-[#8E3A4B] font-sans mt-1 leading-relaxed">
                Tindakan ini permanen dan akan menghapus akun, seluruh foto di
                penyimpanan privat, lemari digital, skor, dan riwayat try-on.
              </p>
            </div>
          </div>

          <div>
            <label className="block text-xs font-sans text-[#7A2637] mb-1.5">
              Ketik <strong>HAPUS</strong> untuk mengonfirmasi penghapusan akun:
            </label>
            <input
              type="text"
              value={confirmDeleteText}
              onChange={(e) => setConfirmDeleteText(e.target.value)}
              placeholder="Ketik HAPUS"
              className="w-full rounded-xl bg-white border border-[#DCAAB4] px-3.5 py-2.5 text-sm font-sans text-neutral-900 focus:outline-none focus:border-[#9E3E52]"
            />
          </div>

          <Button
            variant="danger"
            disabled={confirmDeleteText !== 'HAPUS' || deletingAccount}
            onClick={handleDeleteAccount}
          >
            <Trash2 className="w-4 h-4" />
            {deletingAccount
              ? 'Menghapus...'
              : 'Hapus Akun & Semua Data Permanen'}
          </Button>
        </Card>
      </div>
    </AppShell>
  )
}