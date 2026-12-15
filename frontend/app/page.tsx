'use client'

import { useEffect, useState } from 'react'
import Link from 'next/link'
import {
  ShieldCheck,
  UserCheck,
  Shirt,
  Sparkles,
  ArrowRight,
} from 'lucide-react'
import { Button, Card } from '@/components/ui/primitives'

const STEPS = [
  {
    num: '01',
    title: 'Analisis Profil',
    desc: 'Unggah foto tubuh dan wajah dengan panduan garis bantu untuk mengenali bentuk tubuh dan undertone kulitmu.',
    icon: UserCheck,
  },
  {
    num: '02',
    title: 'Susun Lemari Digital',
    desc: 'Scan foto pakaian dari lemarimu atau tangkapan layar toko online—AI otomatis merapikan kategori, warna, dan atributnya.',
    icon: Shirt,
  },
  {
    num: '03',
    title: 'Rekomendasi & Try-On',
    desc: 'Lihat skor kecocokan dalam persen lengkap dengan alasannya, lalu coba langsung di ruang pas virtual.',
    icon: Sparkles,
  },
]

export default function BerandaPage() {
  const [logoError, setLogoError] = useState(false)

  // Link email Supabase (lupa kata sandi) bisa jatuh ke halaman ini bila alamat tujuan
  // belum diizinkan: teruskan ke halaman atur kata sandi beserta token/errornya.
  useEffect(() => {
    const h = window.location.hash
    if (h.includes('type=recovery') || h.includes('error_code=')) {
      window.location.replace(`/atur-sandi${h}`)
    }
  }, [])

  return (
    <div className="min-h-screen bg-[#F7F5F7] text-neutral-900 flex flex-col">
      {/* Header Beranda */}
      <header className="sticky top-0 z-30 bg-[#F7F5F7]/95 backdrop-blur-sm border-b border-[#E6DCE7]">
        <div className="max-w-6xl mx-auto px-5 sm:px-8 h-16 flex items-center justify-between">
          <Link href="/" className="flex items-center">
            {!logoError ? (
              <img
                src="/images/logo-wearwise.png"
                alt="WearWise"
                onError={() => setLogoError(true)}
                className="h-14 sm:h-16 w-auto object-contain scale-125 sm:scale-[1.35] origin-left"
              />
            ) : (
              <span className="text-3xl font-normal text-black">WearWise</span>
            )}
          </Link>

          <div className="flex items-center gap-3">
            <Link href="/masuk">
              <Button variant="ghost" size="md" className="!text-lg">
                Masuk
              </Button>
            </Link>
            <Link href="/daftar">
              <Button size="sm" className="!text-lg px-7">Mulai</Button>
            </Link>
          </div>
        </div>
      </header>

      {/* Hero Section */}
      <main className="flex-1">
        <section
          className="relative overflow-hidden border-b border-[#E6DCE7] bg-[#F3ECF3] bg-cover bg-center"
          style={{ backgroundImage: "url('/images/bg-login.png')" }}
        >
          <div className="max-w-4xl mx-auto px-5 sm:px-8 py-16 sm:py-24 text-center">
            <span className="inline-flex items-center gap-1.5 px-4 py-1 rounded-full bg-white/80 border border-[#DFCEDE] text-xs font-sans text-[#78446F] mb-5">
              <Sparkles className="w-3.5 h-3.5" />
              <span>Asisten Lemari Digital &amp; Ruang Pas Virtual</span>
            </span>

            <h1 className="text-4xl sm:text-6xl font-normal tracking-tight text-black leading-tight">
              Temukan Pakaian yang Benar-Benar Cocok untukmu
            </h1>

            <p className="mt-4 text-base sm:text-lg text-neutral-700 max-w-2xl mx-auto leading-relaxed">
              WearWise membantu menilai kecocokan pakaian dengan bentuk tubuh,
              undertone kulit, dan koleksi di lemarimu—lengkap dengan skor
              persentase, alasan tertulis, dan simulasi try-on.
            </p>

            <div className="mt-8 flex flex-col sm:flex-row items-center justify-center gap-3">
              <Link href="/daftar" className="w-full sm:w-auto">
                <Button size="lg" fullWidth>
                  <span>Mulai Sekarang</span>
                  <ArrowRight className="w-4 h-4" />
                </Button>
              </Link>
              <Link href="/masuk" className="w-full sm:w-auto">
                <Button variant="outline" size="lg" fullWidth>
                  Sudah Punya Akun? Masuk
                </Button>
              </Link>
            </div>
          </div>
        </section>

        {/* 3 Langkah Kerja */}
        <section className="max-w-6xl mx-auto px-5 sm:px-8 py-14 sm:py-16">
          <div className="text-center mb-10">
            <p className="text-xs uppercase tracking-[0.2em] text-[#78446F] font-sans">
              Cara Kerja
            </p>
            <h2 className="mt-1 text-3xl sm:text-4xl font-normal text-black">
              3 Langkah Mudah Menuju Gaya Terbaikmu
            </h2>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            {STEPS.map((item) => {
              const Icon = item.icon
              return (
                <Card key={item.num} className="p-6 flex flex-col justify-between">
                  <div>
                    <div className="flex items-center justify-between mb-4">
                      <div className="w-11 h-11 rounded-full bg-[#EFE4EE] text-[#78446F] flex items-center justify-center">
                        <Icon className="w-5 h-5" />
                      </div>
                      <span className="text-sm font-sans text-[#9C7696]">
                        {item.num}
                      </span>
                    </div>
                    <h3 className="text-xl font-normal text-black">
                      {item.title}
                    </h3>
                    <p className="mt-2 text-sm text-neutral-600 leading-relaxed">
                      {item.desc}
                    </p>
                  </div>
                </Card>
              )
            })}
          </div>

          {/* Catatan Privasi (Sesuai PRD Hal. 13) */}
          <div className="mt-10 rounded-2xl bg-[#EFE6EE] border border-[#DECDE0] p-5 sm:p-6 flex flex-col sm:flex-row items-start sm:items-center gap-4">
            <div className="w-11 h-11 rounded-full bg-white text-[#78446F] flex items-center justify-center shrink-0 shadow-2xs">
              <ShieldCheck className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-lg font-normal text-black">
                Privasi Datamu Prioritas Kami
              </h3>
              <p className="text-xs sm:text-sm text-neutral-700 font-sans leading-relaxed mt-0.5">
                Foto tubuh dan wajahmu hanya diproses setelah persetujuan
                eksplisit (UU PDP), disimpan secara privat, tidak dibagikan ke
                publik, dan dapat dihapus permanen kapan saja melalui halaman
                Pengaturan.
              </p>
            </div>
          </div>
        </section>
      </main>

      <footer className="border-t border-[#E6DCE7] bg-white py-5 text-center text-xs text-neutral-500 font-sans">
        © 2026 WearWise · Organize. Style. ReWear
      </footer>
    </div>
  )
}