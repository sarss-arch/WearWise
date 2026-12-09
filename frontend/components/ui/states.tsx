'use client'

import type { ReactNode } from 'react'
import { AlertCircle, Inbox, Loader2, Sparkles } from 'lucide-react'
import { Button } from './primitives'

export function EmptyState({
  title,
  description,
  actionLabel,
  onAction,
  icon,
}: {
  title: string
  description?: string
  actionLabel?: string
  onAction?: () => void
  icon?: ReactNode
}) {
  return (
    <div className="bg-white rounded-2xl border border-[#EAE3EB] p-10 text-center flex flex-col items-center">
      <div className="w-14 h-14 rounded-full bg-[#EFE5EE] text-[#78446F] flex items-center justify-center mb-3">
        {icon ?? <Inbox className="w-6 h-6 stroke-[1.6]" />}
      </div>
      <h3 className="text-xl text-black font-normal">{title}</h3>
      {description && (
        <p className="mt-1 text-sm text-neutral-600 max-w-sm">{description}</p>
      )}
      {actionLabel && onAction && (
        <Button onClick={onAction} className="mt-5" size="sm">
          {actionLabel}
        </Button>
      )}
    </div>
  )
}

export function ErrorState({
  message,
  onRetry,
  retryLabel = 'Coba Lagi',
}: {
  message: string
  onRetry?: () => void
  retryLabel?: string
}) {
  return (
    <div className="bg-[#FDF4F6] rounded-2xl border border-[#E7C2CA] p-8 text-center flex flex-col items-center">
      <div className="w-12 h-12 rounded-full bg-white text-[#9E3E52] flex items-center justify-center mb-3 shadow-2xs">
        <AlertCircle className="w-6 h-6" />
      </div>
      <h3 className="text-lg text-[#7A2637] font-medium">Terjadi Kendala</h3>
      <p className="mt-1 text-sm text-[#8F3A4B] max-w-md">{message}</p>
      {onRetry && (
        <Button onClick={onRetry} variant="danger" size="sm" className="mt-4">
          {retryLabel}
        </Button>
      )}
    </div>
  )
}

export function LoadingState({
  title = 'Memuat data...',
  subtitle,
  variant = 'default',
}: {
  title?: string
  subtitle?: string
  variant?: 'default' | 'generating'
}) {
  return (
    <div className="bg-white rounded-2xl border border-[#EAE3EB] p-10 text-center flex flex-col items-center">
      <div className="relative w-14 h-14 rounded-full bg-[#EFE5EE] text-[#78446F] flex items-center justify-center mb-4">
        {variant === 'generating' ? (
          <Sparkles className="w-6 h-6 animate-pulse" />
        ) : (
          <Loader2 className="w-6 h-6 animate-spin" />
        )}
      </div>
      <h3 className="text-xl text-black font-normal">{title}</h3>
      {subtitle && (
        <p className="mt-1 text-sm text-neutral-600 max-w-sm">{subtitle}</p>
      )}
    </div>
  )
}