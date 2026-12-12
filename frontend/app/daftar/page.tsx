'use client'

import { useState, type FormEvent } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { User, Mail, KeyRound, Eye, EyeOff, AlertCircle } from 'lucide-react'
import { supabase, isSupabaseConfigured } from '@/lib/supabase'
import { getErrorMessage } from '@/lib/errors'
import { useToast } from '@/components/ui/Toast'

export default function DaftarPage() {
  const router = useRouter()
  const { showToast } = useToast()

  const [logoError, setLogoError] = useState(false)
  const [nama, setNama] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const [loading, setLoading] = useState(false)
  const [errorMsg, setErrorMsg] = useState<string | null>(null)

  const handleSubmit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault()
    setErrorMsg(null)

    if (password.length < 6) {
      setErrorMsg('Kata sandi minimal 6 karakter.')
      return
    }

    setLoading(true)
    try {
      if (isSupabaseConfigured && supabase) {
        const { error } = await supabase.auth.signUp({
          email: email.trim(),
          password,
          options: {
            data: { display_name: nama.trim() },
          },
        })
        if (error) {
          setErrorMsg(getErrorMessage(error))
          setLoading(false)
          return
        }
      }
      // Disimpan di kedua mode: nama tampil di menu & token dev untuk backend memory
      localStorage.setItem(
        'wearwise_user',
        JSON.stringify({ name: nama.trim(), email: email.trim() })
      )

      showToast('Akun berhasil dibuat! Lanjut ke persetujuan data.', 'success')
      router.push('/persetujuan')
    } catch (err) {
      setErrorMsg(getErrorMessage(err))
    } finally {
      setLoading(false)
    }
  }

  return (
    <div
      className="min-h-screen w-full flex items-center justify-center px-4 bg-[#f3eff4] bg-cover bg-center bg-no-repeat"
      style={{ backgroundImage: "url('/images/bg-login.png')" }}
    >
      <div className="w-full max-w-[440px]">
        <Link href="/" className="flex justify-center mb-10">
          {!logoError ? (
            <img
              src="/images/logo-wearwise.png"
              alt="WearWise"
              onError={() => setLogoError(true)}
              className="h-16 sm:h-20 w-auto object-contain scale-125"
            />
          ) : (
            <h1 className="text-5xl sm:text-[56px] font-normal tracking-tight text-black">
              WearWise
            </h1>
          )}
        </Link>

        {errorMsg && (
          <div className="mb-4 flex items-start gap-2 rounded-xl bg-[#FDF2F4] border border-[#E7BCC5] px-3.5 py-2.5 text-xs font-sans text-[#9E3E52]">
            <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
            <span>{errorMsg}</span>
          </div>
        )}

        <form onSubmit={handleSubmit}>
          {/* Nama */}
          <div className="flex items-center bg-white rounded-md shadow-[0_2px_8px_rgba(0,0,0,0.06)]">
            <User className="w-5 h-5 text-neutral-400 stroke-[1.5] ml-4 shrink-0" />
            <input
              type="text"
              placeholder="Nama"
              value={nama}
              onChange={(e) => setNama(e.target.value)}
              required
              className="w-full bg-transparent px-3 py-3.5 text-base text-neutral-800 placeholder:text-neutral-400 focus:outline-none"
            />
          </div>

          {/* Email */}
          <div className="mt-4 flex items-center bg-white rounded-md shadow-[0_2px_8px_rgba(0,0,0,0.06)]">
            <Mail className="w-5 h-5 text-neutral-400 stroke-[1.5] ml-4 shrink-0" />
            <input
              type="email"
              placeholder="Email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              required
              className="w-full bg-transparent px-3 py-3.5 text-base text-neutral-800 placeholder:text-neutral-400 focus:outline-none"
            />
          </div>

          {/* Kata Sandi */}
          <div className="mt-4 flex items-center bg-white rounded-md shadow-[0_2px_8px_rgba(0,0,0,0.06)]">
            <KeyRound className="w-5 h-5 text-neutral-400 stroke-[1.5] ml-4 shrink-0" />
            <input
              type={showPassword ? 'text' : 'password'}
              placeholder="Kata Sandi (min. 6 karakter)"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              required
              className="w-full bg-transparent px-3 py-3.5 text-base text-neutral-800 placeholder:text-neutral-400 focus:outline-none"
            />
            <button
              type="button"
              onClick={() => setShowPassword(!showPassword)}
              className="mr-4 text-neutral-400 hover:text-neutral-600 cursor-pointer"
              aria-label="Tampilkan atau sembunyikan kata sandi"
            >
              {showPassword ? (
                <EyeOff className="w-5 h-5 stroke-[1.5]" />
              ) : (
                <Eye className="w-5 h-5 stroke-[1.5]" />
              )}
            </button>
          </div>

          {/* Tombol Daftar */}
          <button
            type="submit"
            disabled={loading}
            className="mt-8 w-full bg-black text-white py-3 rounded-md text-lg tracking-wide hover:bg-neutral-800 disabled:opacity-60 transition-colors cursor-pointer"
          >
            {loading ? 'Mendaftar...' : 'Daftar'}
          </button>
        </form>

        <p className="mt-5 text-center text-sm text-black">
          Sudah punya akun?{' '}
          <Link
            href="/masuk"
            className="text-[#9c6f97] underline hover:opacity-80"
          >
            Masuk
          </Link>
        </p>
      </div>
    </div>
  )
}