'use client'

import { useRef, useState, type ChangeEvent, type DragEvent } from 'react'
import { Upload, X, Image as ImageIcon } from 'lucide-react'
import { ERROR_MESSAGES } from '@/lib/errors'

interface ImageUploaderProps {
  label?: string
  helperText?: string
  previewUrl?: string | null
  onSelect: (file: File, previewUrl: string) => void
  onClear?: () => void
  onError?: (message: string) => void
}

const MAX_BYTES = 10 * 1024 * 1024 // 10 MB sesuai PRD
const ALLOWED_TYPES = ['image/jpeg', 'image/png', 'image/webp']

export function ImageUploader({
  label = 'Seret foto ke sini atau pilih file',
  helperText = 'Format JPG atau PNG, maksimal 10 MB',
  previewUrl,
  onSelect,
  onClear,
  onError,
}: ImageUploaderProps) {
  const inputRef = useRef<HTMLInputElement>(null)
  const [dragging, setDragging] = useState(false)
  const [localError, setLocalError] = useState<string | null>(null)

  const validateAndEmit = (file: File) => {
    if (!ALLOWED_TYPES.includes(file.type)) {
      const msg = ERROR_MESSAGES.unsupported_format
      setLocalError(msg)
      onError?.(msg)
      return
    }
    if (file.size > MAX_BYTES) {
      const msg = ERROR_MESSAGES.file_too_large
      setLocalError(msg)
      onError?.(msg)
      return
    }
    setLocalError(null)
    const url = URL.createObjectURL(file)
    onSelect(file, url)
  }

  const handleChange = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (file) validateAndEmit(file)
    e.target.value = ''
  }

  const handleDrop = (e: DragEvent<HTMLDivElement>) => {
    e.preventDefault()
    setDragging(false)
    const file = e.dataTransfer.files?.[0]
    if (file) validateAndEmit(file)
  }

  return (
    <div className="w-full">
      <div
        onDragOver={(e) => {
          e.preventDefault()
          setDragging(true)
        }}
        onDragLeave={() => setDragging(false)}
        onDrop={handleDrop}
        className={`relative rounded-2xl border-2 border-dashed p-6 text-center transition-colors ${
          dragging
            ? 'border-[#78446F] bg-[#EBD9EA]'
            : 'border-[#C9AEC5] bg-[#F6EFF6]'
        }`}
      >
        {previewUrl ? (
          <div className="flex flex-col items-center gap-3">
            <img
              src={previewUrl}
              alt="Pratinjau foto"
              className="max-h-60 rounded-xl object-contain shadow-xs"
            />
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => inputRef.current?.click()}
                className="px-4 py-1.5 rounded-full bg-white border border-[#C9AEC5] text-xs text-[#5B2E53] hover:bg-[#EFE5EE] cursor-pointer"
              >
                Ganti Foto
              </button>
              {onClear && (
                <button
                  type="button"
                  onClick={onClear}
                  className="inline-flex items-center gap-1 px-3 py-1.5 rounded-full bg-white border border-[#E0C3CA] text-xs text-[#9E3E52] hover:bg-[#FDF2F4] cursor-pointer"
                >
                  <X className="w-3.5 h-3.5" />
                  Hapus
                </button>
              )}
            </div>
          </div>
        ) : (
          <div className="flex flex-col items-center py-4">
            <div className="w-12 h-12 rounded-full bg-white text-[#78446F] flex items-center justify-center mb-3 shadow-2xs">
              <ImageIcon className="w-5 h-5" />
            </div>
            <p className="text-base text-black">{label}</p>
            <p className="text-xs text-neutral-600 mt-1 font-sans">
              {helperText}
            </p>
            <button
              type="button"
              onClick={() => inputRef.current?.click()}
              className="mt-4 inline-flex items-center gap-1.5 px-5 py-2 rounded-full bg-[#78446F] hover:bg-[#64365C] text-white text-xs font-sans shadow-xs transition-colors cursor-pointer"
            >
              <Upload className="w-3.5 h-3.5" />
              Pilih File
            </button>
          </div>
        )}

        <input
          ref={inputRef}
          type="file"
          accept="image/jpeg,image/png,image/webp"
          onChange={handleChange}
          className="hidden"
        />
      </div>

      {localError && (
        <p className="mt-2 text-xs text-[#9E3E52] font-sans">{localError}</p>
      )}
    </div>
  )
}