'use client'

import type { ReactNode, ButtonHTMLAttributes } from 'react'
import { CheckCircle2, AlertTriangle } from 'lucide-react'

/* ── BUTTON ────────────────────────────────────────── */
interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: 'primary' | 'secondary' | 'outline' | 'danger' | 'ghost'
  size?: 'sm' | 'md' | 'lg'
  fullWidth?: boolean
}

export function Button({
  variant = 'primary',
  size = 'md',
  fullWidth = false,
  className = '',
  children,
  ...props
}: ButtonProps) {
  const variants = {
    primary:
      'bg-[#78446F] hover:bg-[#64365C] text-white border border-transparent shadow-xs',
    secondary:
      'bg-[#EFE4EE] hover:bg-[#E5D4E4] text-[#4A2545] border border-[#D4BCD1]',
    outline:
      'bg-white hover:bg-[#F5EEF5] text-[#5B2E53] border border-[#C9AEC5]',
    danger:
      'bg-white hover:bg-[#FDF2F4] text-[#9E3E52] border border-[#C58A94]',
    ghost: 'bg-transparent hover:bg-[#EFE6EE] text-[#5B2E53] border-transparent',
  }

  const sizes = {
    sm: 'px-3.5 py-1.5 text-xs',
    md: 'px-5 py-2.5 text-sm',
    lg: 'px-6 py-3 text-base',
  }

  return (
    <button
      className={`inline-flex items-center justify-center gap-2 rounded-full font-medium transition-colors disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer ${
        variants[variant]
      } ${sizes[size]} ${fullWidth ? 'w-full' : ''} ${className}`}
      {...props}
    >
      {children}
    </button>
  )
}

/* ── CARD ──────────────────────────────────────────── */
interface CardProps {
  children: ReactNode
  className?: string
}

export function Card({ children, className = '' }: CardProps) {
  return (
    <div
      className={`bg-white rounded-2xl border border-[#EAE3EB] shadow-xs p-5 ${className}`}
    >
      {children}
    </div>
  )
}

/* ── SCORE BAR ─────────────────────────────────────── */
interface ScoreBarProps {
  label: string
  value: number // 0 - 100
  icon?: ReactNode
}

export function ScoreBar({ label, value, icon }: ScoreBarProps) {
  const safeVal = Math.max(0, Math.min(100, Math.round(value)))

  return (
    <div className="flex items-center gap-3">
      {icon && (
        <div className="w-8 h-8 rounded-full bg-[#EFE6EE] text-[#78446F] flex items-center justify-center shrink-0">
          {icon}
        </div>
      )}
      <div className="flex-1 min-w-0">
        <div className="flex items-center justify-between text-sm mb-1">
          <span className="text-neutral-900 truncate">{label}</span>
          <span className="text-xs font-sans font-medium text-[#5B2E53] ml-2">
            {safeVal}%
          </span>
        </div>
        <div className="w-full h-2 rounded-full bg-[#EADCE8] overflow-hidden">
          <div
            className="h-full rounded-full bg-[#78446F] transition-all duration-500"
            style={{ width: `${safeVal}%` }}
          />
        </div>
      </div>
    </div>
  )
}

/* ── CONFIDENCE BADGE ──────────────────────────────── */
interface ConfidenceBadgeProps {
  confidence: number // 0 - 1 (atau 0 - 100)
}

export function ConfidenceBadge({ confidence }: ConfidenceBadgeProps) {
  const pct = confidence <= 1 ? Math.round(confidence * 100) : Math.round(confidence)
  const isLow = pct < 60
  const isMid = pct >= 60 && pct < 80

  const style = isLow
    ? 'bg-[#FDF2F4] text-[#9E3E52] border-[#E8BCC4]'
    : isMid
      ? 'bg-[#FEF7E6] text-[#9A6700] border-[#F0D89B]'
      : 'bg-[#E8F5EC] text-[#2F855A] border-[#C1E4CC]'

  return (
    <span
      className={`inline-flex items-center gap-1.5 px-3 py-0.5 rounded-full border text-xs font-sans font-medium ${style}`}
    >
      {isLow ? (
        <AlertTriangle className="w-3.5 h-3.5" />
      ) : (
        <CheckCircle2 className="w-3.5 h-3.5" />
      )}
      <span>
        Keyakinan {pct}%{isLow ? ' · Disarankan foto ulang' : ''}
      </span>
    </span>
  )
}

/* ── COLOR CHIP ────────────────────────────────────── */
interface ColorChipProps {
  hex: string
  name?: string
  selected?: boolean
  onClick?: () => void
  size?: 'sm' | 'md'
}

export function ColorChip({
  hex,
  name,
  selected = false,
  onClick,
  size = 'md',
}: ColorChipProps) {
  const dotSize = size === 'sm' ? 'w-4 h-4' : 'w-5 h-5'
  const baseClass = `inline-flex items-center gap-2 rounded-full border px-2.5 py-1 text-xs font-sans transition-all ${
    selected
      ? 'bg-[#EFE4EE] border-[#78446F] text-[#4A2545] font-medium'
      : 'bg-white border-[#E0D6E1] text-neutral-700'
  }`

  if (onClick) {
    return (
      <button
        type="button"
        onClick={onClick}
        className={`${baseClass} hover:bg-[#F5EEF5] cursor-pointer`}
      >
        <span
          className={`${dotSize} rounded-full border border-black/15 shrink-0`}
          style={{ backgroundColor: hex }}
        />
        {name && <span>{name}</span>}
      </button>
    )
  }

  return (
    <span className={baseClass}>
      <span
        className={`${dotSize} rounded-full border border-black/15 shrink-0`}
        style={{ backgroundColor: hex }}
      />
      {name && <span>{name}</span>}
    </span>
  )
}