'use client'

import { useRef, useState, useEffect, useCallback } from 'react'
import { Camera, RefreshCw, Check, RotateCcw, AlertCircle } from 'lucide-react'
import { Button } from './primitives'

interface CameraCaptureProps {
  guide: 'body' | 'face'
  onCapture: (file: File, previewUrl: string) => void
}

export function CameraCapture({ guide, onCapture }: CameraCaptureProps) {
  const videoRef = useRef<HTMLVideoElement>(null)
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const streamRef = useRef<MediaStream | null>(null)

  const [facingMode, setFacingMode] = useState<'user' | 'environment'>(
    guide === 'face' ? 'user' : 'environment'
  )
  const [cameraActive, setCameraActive] = useState(false)
  const [cameraError, setCameraError] = useState<string | null>(null)
  const [capturedUrl, setCapturedUrl] = useState<string | null>(null)
  const [capturedFile, setCapturedFile] = useState<File | null>(null)

  const stopCamera = useCallback(() => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((track) => track.stop())
      streamRef.current = null
    }
    setCameraActive(false)
  }, [])

  const startCamera = useCallback(async () => {
    stopCamera()
    setCameraError(null)
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode, width: { ideal: 1080 }, height: { ideal: 1440 } },
        audio: false,
      })
      streamRef.current = stream
      if (videoRef.current) {
        videoRef.current.srcObject = stream
        await videoRef.current.play()
      }
      setCameraActive(true)
    } catch {
      setCameraError(
        'Kamera tidak dapat diakses. Izinkan akses kamera di browser atau gunakan tab Unggah File.'
      )
    }
  }, [facingMode, stopCamera])

  useEffect(() => {
    return () => stopCamera()
  }, [stopCamera])

  const handleTakePhoto = () => {
    const video = videoRef.current
    const canvas = canvasRef.current
    if (!video || !canvas) return

    canvas.width = video.videoWidth || 720
    canvas.height = video.videoHeight || 960
    const ctx = canvas.getContext('2d')
    if (!ctx) return

    if (facingMode === 'user') {
      ctx.translate(canvas.width, 0)
      ctx.scale(-1, 1)
    }
    ctx.drawImage(video, 0, 0, canvas.width, canvas.height)

    canvas.toBlob(
      (blob) => {
        if (!blob) return
        const file = new File([blob], `wearwise-${guide}.jpg`, {
          type: 'image/jpeg',
        })
        const url = URL.createObjectURL(blob)
        setCapturedFile(file)
        setCapturedUrl(url)
        stopCamera()
      },
      'image/jpeg',
      0.92
    )
  }

  const handleConfirm = () => {
    if (capturedFile && capturedUrl) {
      onCapture(capturedFile, capturedUrl)
    }
  }

  const handleRetake = () => {
    setCapturedUrl(null)
    setCapturedFile(null)
    startCamera()
  }

  return (
    <div className="w-full flex flex-col items-center">
      <div className="relative w-full max-w-sm aspect-[3/4] rounded-2xl overflow-hidden bg-[#1D171C] border border-[#D8C7D7] flex items-center justify-center">
        {capturedUrl ? (
          <img
            src={capturedUrl}
            alt="Hasil foto kamera"
            className="w-full h-full object-cover"
          />
        ) : (
          <>
            <video
              ref={videoRef}
              playsInline
              muted
              className={`w-full h-full object-cover ${
                facingMode === 'user' ? 'scale-x-[-1]' : ''
              } ${cameraActive ? 'opacity-100' : 'opacity-0'}`}
            />

            {!cameraActive && !cameraError && (
              <div className="absolute inset-0 flex flex-col items-center justify-center text-white/85 px-6 text-center">
                <Camera className="w-10 h-10 mb-3 text-[#DFC1DB]" />
                <p className="text-base">
                  {guide === 'body'
                    ? 'Kamera Panduan Seluruh Badan'
                    : 'Kamera Panduan Foto Wajah'}
                </p>
                <p className="text-xs text-white/70 font-sans mt-1">
                  Foto tidak dikirim ke server sampai kamu menekan tombol Kirim.
                </p>
                <Button onClick={startCamera} className="mt-4" size="sm">
                  Nyalakan Kamera
                </Button>
              </div>
            )}

            {cameraError && (
              <div className="absolute inset-0 flex flex-col items-center justify-center text-center px-6 text-white/90">
                <AlertCircle className="w-9 h-9 text-rose-300 mb-2" />
                <p className="text-xs font-sans leading-relaxed">{cameraError}</p>
              </div>
            )}

            {/* GARIS BANTU SILUET / WAJAH */}
            {cameraActive && (
              <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-between py-4 px-4">
                <span className="px-3 py-1 rounded-full bg-black/50 backdrop-blur-xs text-[11px] text-white font-sans">
                  {guide === 'body'
                    ? 'Posisikan kepala hingga kaki di dalam garis bantu'
                    : 'Posisikan wajah di tengah oval di cahaya alami'}
                </span>

                {guide === 'body' ? (
                  <svg
                    viewBox="0 0 200 340"
                    fill="none"
                    className="h-[80%] w-auto opacity-80"
                  >
                    <ellipse
                      cx="100"
                      cy="42"
                      rx="20"
                      ry="24"
                      stroke="#FFFFFF"
                      strokeWidth="2"
                      strokeDasharray="6 4"
                    />
                    <path
                      d="M72 78 C60 88, 52 128, 48 188 M128 78 C140 88, 148 128, 152 188 M72 78 Q100 72 128 78 L124 196 L130 326 M72 78 L76 196 L70 326 M100 206 V326"
                      stroke="#FFFFFF"
                      strokeWidth="2"
                      strokeDasharray="6 4"
                      strokeLinecap="round"
                    />
                  </svg>
                ) : (
                  <svg
                    viewBox="0 0 200 240"
                    fill="none"
                    className="h-[68%] w-auto opacity-85"
                  >
                    <ellipse
                      cx="100"
                      cy="115"
                      rx="66"
                      ry="88"
                      stroke="#FFFFFF"
                      strokeWidth="2.2"
                      strokeDasharray="7 5"
                    />
                  </svg>
                )}

                <span className="text-[10px] text-white/75 font-sans">
                  Pastikan cahaya terang &amp; latar tidak ramai
                </span>
              </div>
            )}
          </>
        )}
      </div>

      <canvas ref={canvasRef} className="hidden" />

      {/* Tombol Kontrol Kamera */}
      <div className="mt-4 flex items-center gap-3">
        {capturedUrl ? (
          <>
            <Button variant="outline" size="sm" onClick={handleRetake}>
              <RotateCcw className="w-4 h-4" />
              Foto Ulang
            </Button>
            <Button size="sm" onClick={handleConfirm}>
              <Check className="w-4 h-4" />
              Gunakan Foto Ini
            </Button>
          </>
        ) : (
          cameraActive && (
            <>
              <Button
                variant="outline"
                size="sm"
                onClick={() =>
                  setFacingMode((m) => (m === 'user' ? 'environment' : 'user'))
                }
              >
                <RefreshCw className="w-4 h-4" />
                Balik Kamera
              </Button>
              <Button size="md" onClick={handleTakePhoto}>
                <Camera className="w-4 h-4" />
                Ambil Foto
              </Button>
            </>
          )
        )}
      </div>
    </div>
  )
}