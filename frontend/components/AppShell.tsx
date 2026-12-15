'use client'

import {
  useState,
  useRef,
  useEffect,
  type ReactNode,
  type FormEvent,
} from 'react'
import Link from 'next/link'
import { usePathname, useRouter } from 'next/navigation'
import { motion, AnimatePresence } from 'framer-motion'
import {
  Bell,
  CircleUserRound,
  User,
  Settings,
  History,
  LogOut,
  Mail,
  ArrowRight,
  Check,
  Home,
  Shirt,
  Camera,
  ScanSearch,
} from 'lucide-react'
import { supabase, isSupabaseConfigured } from '@/lib/supabase'
import { useToast } from '@/components/ui/Toast'

const TOP_NAV_ITEMS = [
  { label: 'Beranda', path: '/beranda' },
  { label: 'Lemari', path: '/lemari' },
  { label: 'Coba Virtual', path: '/tryon' },
  { label: 'Cek Produk', path: '/beranda/cek' },
]

const MOBILE_NAV_ITEMS = [
  { label: 'Beranda', path: '/beranda', icon: Home },
  { label: 'Lemari', path: '/lemari', icon: Shirt },
  { label: 'Coba', path: '/tryon', icon: Camera },
  { label: 'Cek', path: '/beranda/cek', icon: ScanSearch },
  { label: 'Profil', path: '/profil', icon: User },
]

interface AppShellProps {
  children: ReactNode
  fullBleed?: boolean
}

export function AppShell({ children, fullBleed = false }: AppShellProps) {
  const pathname = usePathname()
  const router = useRouter()
  const { showToast } = useToast()

  const [logoError, setLogoError] = useState(false)
  const [profileOpen, setProfileOpen] = useState(false)
  const [displayName, setDisplayName] = useState('Alicia Mustika')
  const [email, setEmail] = useState('')
  const [subscribed, setSubscribed] = useState(false)
  const menuRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    try {
      const userRaw = localStorage.getItem('wearwise_user')
      if (userRaw) {
        const u = JSON.parse(userRaw) as { name?: string }
        if (u.name) {
          setDisplayName(u.name)
          return
        }
      }
      const onboardRaw = localStorage.getItem('wearwise_onboarding')
      if (onboardRaw) {
        const parsed = JSON.parse(onboardRaw) as { nickname?: string }
        if (parsed.nickname) setDisplayName(parsed.nickname)
      }
    } catch {
      // pakai nama default
    }
  }, [])

  // Halaman aplikasi butuh login: tanpa sesi Supabase, arahkan ke halaman Masuk
  useEffect(() => {
    if (!isSupabaseConfigured || !supabase) return
    let active = true
    void supabase.auth.getSession().then(({ data }) => {
      if (active && !data.session) router.replace('/masuk')
    })
    const { data: sub } = supabase.auth.onAuthStateChange((event) => {
      if (event === 'SIGNED_OUT') router.replace('/masuk')
    })
    return () => {
      active = false
      sub.subscription.unsubscribe()
    }
  }, [router])

  // Tutup dropdown saat klik di luar area menu atau tekan Escape
  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        setProfileOpen(false)
      }
    }
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setProfileOpen(false)
    }

    document.addEventListener('mousedown', handleClickOutside)
    document.addEventListener('keydown', handleKeyDown)
    return () => {
      document.removeEventListener('mousedown', handleClickOutside)
      document.removeEventListener('keydown', handleKeyDown)
    }
  }, [])

  const isRouteActive = (path: string) => {
    if (path === '/beranda') return pathname === '/beranda'
    return pathname === path || pathname.startsWith(`${path}/`)
  }

  const handleLogout = async () => {
    setProfileOpen(false)
    if (isSupabaseConfigured && supabase) {
      await supabase.auth.signOut()
    }
    localStorage.removeItem('wearwise_token')
    showToast('Kamu telah keluar dari WearWise.', 'info')
    router.push('/masuk')
  }

  const handleSubscribe = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault()
    if (!email.trim()) return
    setSubscribed(true)
    setEmail('')
    setTimeout(() => setSubscribed(false), 3000)
  }

  return (
    <div className="min-h-screen bg-[#F7F5F7] text-black flex flex-col">
      {/* TOP NAVBAR WEARWISE */}
      <header className="sticky top-0 z-30 w-full bg-[#F7F5F7]/95 backdrop-blur-sm border-b border-[#E5DDE6]">
        <div className="max-w-[1440px] mx-auto px-5 sm:px-8 h-[72px] flex items-center justify-between gap-4">
          {/* Logo PNG WearWise */}
          <Link href="/beranda" className="flex items-center">
            {!logoError ? (
              <img
                src="/images/logo-wearwise.png"
                alt="WearWise"
                onError={() => setLogoError(true)}
                className="h-14 sm:h-16 w-auto object-contain scale-125 sm:scale-[1.35] origin-left"
              />
            ) : (
              <span className="text-3xl sm:text-[34px] font-normal tracking-tight text-black">
                WearWise
              </span>
            )}
          </Link>

          {/* Menu Navigasi */}
          <nav className="hidden md:flex items-center gap-7 lg:gap-9">
            {TOP_NAV_ITEMS.map((item) => {
              const isActive = isRouteActive(item.path)
              return (
                <Link
                  key={item.path}
                  href={item.path}
                  className={`text-lg font-medium whitespace-nowrap transition-colors ${
                    isActive
                      ? 'bg-[#78446F] text-white px-5 py-1 rounded-full shadow-xs'
                      : 'text-black hover:text-[#78446F]'
                  }`}
                >
                  {item.label}
                </Link>
              )
            })}
          </nav>

          {/* Icon Notifikasi & Dropdown Profil */}
          <div className="flex items-center gap-4 text-[#78446F]">
            <Link
              href="/notifikasi"
              aria-label="Notifikasi"
              className={`relative p-1.5 rounded-full transition-colors ${
                pathname === '/notifikasi'
                  ? 'bg-[#78446F] text-white'
                  : 'hover:bg-[#EFE6EE]'
              }`}
            >
              <Bell className="w-6 h-6 stroke-[1.5]" />
              {pathname !== '/notifikasi' && (
                <span className="absolute top-1.5 right-1.5 w-2 h-2 rounded-full bg-[#78446F]" />
              )}
            </Link>

            {/* Dropdown Profil */}
            <div ref={menuRef} className="relative">
              <button
                type="button"
                onClick={() => setProfileOpen((open) => !open)}
                aria-label="Menu akun"
                aria-expanded={profileOpen}
                className={`p-1.5 rounded-full transition-colors cursor-pointer ${
                  pathname.startsWith('/profil') ||
                  pathname === '/pengaturan' ||
                  pathname === '/riwayat' ||
                  profileOpen
                    ? 'bg-[#78446F] text-white'
                    : 'hover:bg-[#EFE6EE]'
                }`}
              >
                <CircleUserRound className="w-6 h-6 stroke-[1.5]" />
              </button>

              <AnimatePresence>
                {profileOpen && (
                  <motion.div
                    initial={{ opacity: 0, y: 8, scale: 0.96 }}
                    animate={{ opacity: 1, y: 0, scale: 1 }}
                    exit={{ opacity: 0, y: 6, scale: 0.96 }}
                    transition={{ duration: 0.16, ease: 'easeOut' }}
                    className="absolute right-0 mt-2.5 w-52 rounded-2xl bg-white border border-[#E5DBE6] shadow-xl py-2 z-50 overflow-hidden"
                  >
                    {/* Info singkat user */}
                    <div className="px-4 py-2 border-b border-[#F0E9F0]">
                      <p className="text-sm font-medium text-black truncate">
                        {displayName}
                      </p>
                      <p className="text-[11px] text-[#8B6A86] font-sans">
                        Anggota WearWise
                      </p>
                    </div>

                    {/* Menu Profil */}
                    <button
                      type="button"
                      onClick={() => {
                        setProfileOpen(false)
                        router.push('/profil')
                      }}
                      className={`w-full flex items-center gap-2.5 px-4 py-2.5 text-sm text-left transition-colors cursor-pointer ${
                        pathname.startsWith('/profil')
                          ? 'bg-[#F3EBF2] text-[#78446F] font-medium'
                          : 'text-neutral-800 hover:bg-[#F7F2F7] hover:text-[#78446F]'
                      }`}
                    >
                      <User className="w-4 h-4 text-[#78446F]" />
                      <span>Profil</span>
                    </button>

                    {/* Menu Riwayat Coba Virtual */}
                    <button
                      type="button"
                      onClick={() => {
                        setProfileOpen(false)
                        router.push('/riwayat')
                      }}
                      className={`w-full flex items-center gap-2.5 px-4 py-2.5 text-sm text-left transition-colors cursor-pointer ${
                        pathname === '/riwayat'
                          ? 'bg-[#F3EBF2] text-[#78446F] font-medium'
                          : 'text-neutral-800 hover:bg-[#F7F2F7] hover:text-[#78446F]'
                      }`}
                    >
                      <History className="w-4 h-4 text-[#78446F]" />
                      <span>Riwayat Coba Virtual</span>
                    </button>

                    {/* Menu Pengaturan & Privasi */}
                    <button
                      type="button"
                      onClick={() => {
                        setProfileOpen(false)
                        router.push('/pengaturan')
                      }}
                      className={`w-full flex items-center gap-2.5 px-4 py-2.5 text-sm text-left transition-colors cursor-pointer ${
                        pathname === '/pengaturan'
                          ? 'bg-[#F3EBF2] text-[#78446F] font-medium'
                          : 'text-neutral-800 hover:bg-[#F7F2F7] hover:text-[#78446F]'
                      }`}
                    >
                      <Settings className="w-4 h-4 text-[#78446F]" />
                      <span>Pengaturan &amp; Privasi</span>
                    </button>

                    {/* Divider */}
                    <div className="my-1 border-t border-[#F0E9F0]" />

                    {/* Menu Keluar */}
                    <button
                      type="button"
                      onClick={handleLogout}
                      className="w-full flex items-center gap-2.5 px-4 py-2.5 text-sm text-left text-[#9E3E52] hover:bg-[#FDF2F4] transition-colors cursor-pointer"
                    >
                      <LogOut className="w-4 h-4" />
                      <span>Keluar</span>
                    </button>
                  </motion.div>
                )}
              </AnimatePresence>
            </div>
          </div>
        </div>
      </header>

      {/* KONTEN UTAMA */}
      <main className="flex-1">
        {fullBleed ? (
          children
        ) : (
          <div className="max-w-[1360px] mx-auto px-4 sm:px-8 pt-6 pb-14">
            {children}
          </div>
        )}
      </main>

      {/* FOOTER 4 KOLOM BAHASA INDONESIA */}
      <footer className="w-full bg-[#F2ECF2] border-t border-[#E4DAE5] text-neutral-800 mt-auto pb-16 md:pb-0">
        <div className="max-w-[1440px] mx-auto px-5 sm:px-8 py-12">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-12 gap-8 pb-10 border-b border-[#E2D6E3]">
            <div className="lg:col-span-4">
              <Link href="/beranda" className="inline-flex items-center">
                {!logoError ? (
                  <img
                    src="/images/logo-wearwise.png"
                    alt="WearWise"
                    onError={() => setLogoError(true)}
                    className="h-12 sm:h-14 w-auto object-contain scale-125 origin-left"
                  />
                ) : (
                  <span className="text-3xl font-normal tracking-tight text-black">
                    WearWise
                  </span>
                )}
              </Link>
              <p className="mt-4 text-sm text-neutral-600 leading-relaxed max-w-xs">
                Atur lemari digitalmu, nilai kecocokan pakaian dengan AI, dan
                coba langsung di ruang pas virtual WearWise.
              </p>
            </div>

            <div className="lg:col-span-2">
              <h4 className="text-base font-semibold text-black mb-3">
                Jelajahi
              </h4>
              <ul className="space-y-2 text-sm text-neutral-600">
                <li>
                  <Link href="/beranda" className="hover:text-[#78446F]">
                    Beranda
                  </Link>
                </li>
                <li>
                  <Link href="/lemari" className="hover:text-[#78446F]">
                    Lemari Digital
                  </Link>
                </li>
                <li>
                  <Link href="/tryon" className="hover:text-[#78446F]">
                    Coba Virtual
                  </Link>
                </li>
                <li>
                  <Link href="/beranda/cek" className="hover:text-[#78446F]">
                    Cek Produk
                  </Link>
                </li>
              </ul>
            </div>

            <div className="lg:col-span-2">
              <h4 className="text-base font-semibold text-black mb-3">Fitur</h4>
              <ul className="space-y-2 text-sm text-neutral-600">
                <li>Lemari Rak Gantungan</li>
                <li>Skor Kecocokan AI</li>
                <li>Analisis Undertone</li>
                <li>Panduan Bentuk Tubuh</li>
              </ul>
            </div>

            <div className="lg:col-span-4">
              <h4 className="text-base font-semibold text-black mb-2">
                Tetap Terinspirasi
              </h4>
              <p className="text-sm text-neutral-600 mb-3">
                Dapatkan ide padu padan mingguan dan tips gaya berkelanjutan.
              </p>
              <form
                onSubmit={handleSubscribe}
                className="flex items-center bg-white rounded-full border border-[#DFD3E0] p-1 pl-3.5 shadow-2xs"
              >
                <Mail className="w-4 h-4 text-[#78446F] shrink-0 mr-2" />
                <input
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="Masukkan email kamu..."
                  required
                  className="w-full bg-transparent text-sm text-neutral-800 placeholder:text-neutral-400 focus:outline-none"
                />
                <button
                  type="submit"
                  className="px-4 py-1.5 rounded-full bg-[#78446F] hover:bg-[#64365C] text-white text-xs flex items-center gap-1 shrink-0 transition-colors cursor-pointer"
                >
                  {subscribed ? (
                    <>
                      <Check className="w-3.5 h-3.5" />
                      Terdaftar
                    </>
                  ) : (
                    <>
                      Gabung
                      <ArrowRight className="w-3.5 h-3.5" />
                    </>
                  )}
                </button>
              </form>
            </div>
          </div>

          <div className="pt-6 flex flex-col sm:flex-row items-center justify-between gap-3 text-xs text-neutral-500">
            <p>© 2026 WearWise. Seluruh hak cipta dilindungi.</p>
            <div className="flex items-center gap-5">
              <Link href="/pengaturan" className="hover:text-[#78446F]">
                Privasi &amp; Data (UU PDP)
              </Link>
              <Link href="/riwayat" className="hover:text-[#78446F]">
                Riwayat Coba Virtual
              </Link>
            </div>
          </div>
        </div>
      </footer>

      {/* NAVIGASI BAWAH KHUSUS HP (375px sesuai PRD) */}
      <nav className="md:hidden fixed bottom-0 inset-x-0 z-40 bg-white/95 backdrop-blur-md border-t border-[#E6DCE7] px-2 py-1.5 grid grid-cols-5">
        {MOBILE_NAV_ITEMS.map((item) => {
          const Icon = item.icon
          const active = isRouteActive(item.path)
          return (
            <Link
              key={item.path}
              href={item.path}
              className={`flex flex-col items-center justify-center py-1 rounded-xl text-[10px] font-sans transition-colors ${
                active ? 'text-[#78446F] font-semibold' : 'text-neutral-500'
              }`}
            >
              <Icon className="w-5 h-5 mb-0.5" />
              <span>{item.label}</span>
            </Link>
          )
        })}
      </nav>
    </div>
  )
}