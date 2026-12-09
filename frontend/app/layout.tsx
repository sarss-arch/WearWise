import type { Metadata } from 'next'
import { EB_Garamond, Inter } from 'next/font/google'
import Providers from './providers'
import './globals.css'

const ebGaramond = EB_Garamond({
  subsets: ['latin'],
  weight: ['400', '500', '600'],
  variable: '--font-eb-garamond',
})

const inter = Inter({
  subsets: ['latin'],
  weight: ['400', '500', '600'],
  variable: '--font-inter',
})

export const metadata: Metadata = {
  title: 'WearWise — Digital Wardrobe & Virtual Fitting Room',
  description:
    'Nilai kecocokan pakaian dengan bentuk tubuh, undertone kulit, dan lemari digitalmu.',
}

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode
}>) {
  return (
    <html lang="id" className={`${ebGaramond.variable} ${inter.variable}`}>
      <body className="antialiased min-h-screen bg-[#F7F5F7] text-neutral-900">
        <Providers>{children}</Providers>
      </body>
    </html>
  )
}