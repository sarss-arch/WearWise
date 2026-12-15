'use client'

import { useEffect, useState, type FormEvent } from 'react'
import { useRouter } from 'next/navigation'
import { supabase, isSupabaseConfigured } from '@/lib/supabase'
import { useToast } from '@/components/ui/Toast'

/** Halaman tujuan link "Lupa kata sandi" dari email: isi kata sandi baru. */
export default function AturSandiPage() {
  const router = useRouter()
  const { showToast } = useToast()
  const [ready, setReady] = useState(false)
  const [password, setPassword] = useState('')
  const [confirm, setConfirm] = useState('')
  const [errorMsg, setErrorMsg] = useState<string | null>(null)
  const [saving, setSaving] = useState(false)
  const [linkError, setLinkError] = useState<string | null>(null)

  useEffect(() => {
    const hash = new URLSearchParams(window.location.hash.slice(1))
    if (hash.get('error_code')) {
      setLinkError(
        hash.get('error_code') === 'otp_expired'
          ? 'Link sudah kedaluwarsa atau sudah pernah dipakai. Minta link baru lewat "Lupa kata sandi" di halaman Masuk, lalu klik link di email TERBARU saja.'
          : 'Link tidak valid. Minta link baru lewat "Lupa kata sandi" di halaman Masuk.'
      )
      return
    }
    if (!isSupabaseConfigured || !supabase) return
    // Supabase membaca token dari link email lalu membuat sesi pemulihan
    const { data: sub } = supabase.auth.onAuthStateChange((event, session) => {
      if (event === 'PASSWORD_RECOVERY' || session) setReady(true)
    })
    void supabase.auth.getSession().then(({ data }) => {
      if (data.session) setReady(true)
    })
    return () => sub.subscription.unsubscribe()
  }, [])

  const handleSubmit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault()
    setErrorMsg(null)
    if (password.length < 6) return setErrorMsg('Kata sandi minimal 6 karakter.')
    if (password !== confirm) return setErrorMsg('Konfirmasi kata sandi tidak sama.')
    if (!supabase) return
    setSaving(true)
    const { error } = await supabase.auth.updateUser({ password })
    setSaving(false)
    if (error) return setErrorMsg('Gagal menyimpan. Minta link baru dari halaman Masuk.')
    showToast('Kata sandi baru tersimpan. Silakan masuk.', 'success')
    await supabase.auth.signOut()
    router.push('/masuk')
  }

  const field =
    'w-full rounded-xl border border-neutral-300 bg-white px-3 py-3.5 text-base text-neutral-800 placeholder:text-neutral-400 focus:outline-none focus:border-[#7B3F6E]'

  return (
    <div className="min-h-screen w-full flex items-center justify-center px-4 bg-[#f3eff4]">
      <div className="w-full max-w-[440px] rounded-2xl bg-white/90 p-8 shadow-sm">
        <h1 className="text-3xl font-normal text-black mb-2">Atur Ulang Kata Sandi</h1>
        {linkError ? (
          <div className="space-y-4">
            <p className="text-sm text-red-600">{linkError}</p>
            <button type="button" onClick={() => router.push('/masuk')}
              className="w-full rounded-full bg-[#7B3F6E] py-3.5 text-white cursor-pointer">
              Ke halaman Masuk
            </button>
          </div>
        ) : !ready ? (
          <p className="text-sm text-neutral-600">
            Membuka link dari email... Jika halaman ini tidak berubah, minta link baru lewat
            &quot;Lupa kata sandi&quot; di halaman Masuk.
          </p>
        ) : (
          <form onSubmit={handleSubmit} className="space-y-4 mt-4">
            <input type="password" placeholder="Kata sandi baru" value={password}
              onChange={(e) => setPassword(e.target.value)} required className={field} />
            <input type="password" placeholder="Ulangi kata sandi baru" value={confirm}
              onChange={(e) => setConfirm(e.target.value)} required className={field} />
            {errorMsg && <p className="text-sm text-red-600">{errorMsg}</p>}
            <button type="submit" disabled={saving}
              className="w-full rounded-full bg-[#7B3F6E] py-3.5 text-white disabled:opacity-60 cursor-pointer">
              {saving ? 'Menyimpan...' : 'Simpan Kata Sandi'}
            </button>
          </form>
        )}
      </div>
    </div>
  )
}
