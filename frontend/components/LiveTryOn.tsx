'use client'

import { useRef, useState, useEffect, useCallback } from 'react'
import { Camera, Sparkles, AlertCircle, VideoOff } from 'lucide-react'
import { Button } from '@/components/ui/primitives'

interface LiveTryOnProps {
  activeGarmentName: string
  activeGarmentColor: string
  activeGarmentImage?: string
  onRenderHD: (capturedFrameUrl?: string) => void
  onFallbackToPhoto: () => void
}

export function LiveTryOn({
  activeGarmentName,
  activeGarmentColor,
  activeGarmentImage,
  onRenderHD,
  onFallbackToPhoto,
}: LiveTryOnProps) {
  const videoRef = useRef<HTMLVideoElement>(null)
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const streamRef = useRef<MediaStream | null>(null)
  const garmentImgRef = useRef<HTMLImageElement | null>(null)

  const [cameraActive, setCameraActive] = useState(false)
  const [cameraError, setCameraError] = useState<string | null>(null)
  const [fps, setFps] = useState(0)

  // Muat gambar baju jika tersedia (image_no_bg)
  useEffect(() => {
    if (!activeGarmentImage) {
      garmentImgRef.current = null
      return
    }
    const img = new Image()
    img.crossOrigin = 'anonymous'
    img.src = activeGarmentImage
    img.onload = () => {
      garmentImgRef.current = img
    }
  }, [activeGarmentImage])

  const stopCamera = useCallback(() => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((t) => t.stop())
      streamRef.current = null
    }
    setCameraActive(false)
  }, [])

  const startCamera = useCallback(async () => {
    stopCamera()
    setCameraError(null)
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: 'user', width: { ideal: 720 }, height: { ideal: 960 } },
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
        'Akses kamera ditolak atau tidak tersedia. Kamu tetap bisa memakai foto profil di mode Photo Try-On.'
      )
    }
  }, [stopCamera])

  useEffect(() => {
    return () => stopCamera()
  }, [stopCamera])

  // Loop render overlay 2D di atas video + pengukuran FPS (target >= 20 fps PRD)
  useEffect(() => {
    if (!cameraActive) return
    let animId = 0
    let frameCount = 0
    let lastTime = performance.now()

    const renderLoop = (now: number) => {
      const video = videoRef.current
      const canvas = canvasRef.current
      if (video && canvas && video.readyState >= 2) {
        if (canvas.width !== video.videoWidth || canvas.height !== video.videoHeight) {
          canvas.width = video.videoWidth || 640
          canvas.height = video.videoHeight || 480
        }
        const ctx = canvas.getContext('2d')
        if (ctx) {
          // Mirror video kamera depan
          ctx.save()
          ctx.translate(canvas.width, 0)
          ctx.scale(-1, 1)
          ctx.drawImage(video, 0, 0, canvas.width, canvas.height)
          ctx.restore()

          // Overlay pakaian 2D di area bahu-pinggul (siap disambung titik pose MediaPipe)
          const boxW = canvas.width * 0.44
          const boxH = canvas.height * 0.42
          const boxX = (canvas.width - boxW) / 2
          const boxY = canvas.height * 0.34

          if (garmentImgRef.current) {
            ctx.globalAlpha = 0.92
            ctx.drawImage(garmentImgRef.current, boxX, boxY, boxW, boxH)
            ctx.globalAlpha = 1
          } else {
            ctx.save()
            ctx.globalAlpha = 0.78
            ctx.fillStyle = activeGarmentColor
            ctx.strokeStyle = 'rgba(255,255,255,0.8)'
            ctx.lineWidth = 2
            ctx.beginPath()
            ctx.roundRect(boxX, boxY, boxW, boxH, 24)
            ctx.fill()
            ctx.stroke()
            ctx.restore()
          }

          // Titik anchor bahu & pinggul (indikator tracking pose)
          ctx.fillStyle = '#FFFFFF'
          const anchors = [
            [boxX + boxW * 0.12, boxY + 12],
            [boxX + boxW * 0.88, boxY + 12],
            [boxX + boxW * 0.18, boxY + boxH - 12],
            [boxX + boxW * 0.82, boxY + boxH - 12],
          ]
          anchors.forEach(([ax, ay]) => {
            ctx.beginPath()
            ctx.arc(ax, ay, 4, 0, Math.PI * 2)
            ctx.fill()
          })
        }
      }

      frameCount += 1
      if (now - lastTime >= 500) {
        setFps(Math.round((frameCount * 1000) / (now - lastTime)))
        frameCount = 0
        lastTime = now
      }

      animId = requestAnimationFrame(renderLoop)
    }

    animId = requestAnimationFrame(renderLoop)
    return () => cancelAnimationFrame(animId)
  }, [cameraActive, activeGarmentColor])

  const handleCaptureAndRenderHD = () => {
    const canvas = canvasRef.current
    const frameUrl = canvas ? canvas.toDataURL('image/jpeg', 0.9) : undefined
    stopCamera()
    onRenderHD(frameUrl)
  }

  return (
    <div className="relative w-full h-full min-h-[520px] lg:min-h-[600px] bg-[#1D171C] flex flex-col items-center justify-center overflow-hidden">
      <video ref={videoRef} playsInline muted className="hidden" />
      <canvas
        ref={canvasRef}
        className={`w-full h-full object-cover ${cameraActive ? 'block' : 'hidden'}`}
      />

      {/* Label "Preview" & FPS Counter (PRD Hal. 5 & 15) */}
      {cameraActive && (
        <div className="absolute top-4 left-4 right-4 z-20 flex items-center justify-between">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-black/60 backdrop-blur-sm text-white text-xs font-sans">
            <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
            <span>Preview · {activeGarmentName}</span>
          </div>

          <span className="px-3 py-1 rounded-full bg-black/60 backdrop-blur-sm text-white text-xs font-sans">
            {fps} FPS
          </span>
        </div>
      )}

      {/* Layar Awal Sebelum Kamera Dinyalakan */}
      {!cameraActive && !cameraError && (
        <div className="px-6 text-center text-white max-w-sm">
          <div className="w-14 h-14 mx-auto rounded-full bg-white/15 flex items-center justify-center mb-3">
            <Camera className="w-7 h-7 text-[#E5C5E1]" />
          </div>
          <h3 className="text-xl font-normal">Live Preview Try-On</h3>
          <p className="mt-1.5 text-xs text-white/75 font-sans leading-relaxed">
            Berjalan langsung di browser tanpa mengirim video ke server. Foto
            hanya dikirim saat kamu menekan <strong>Render HD</strong>.
          </p>
          <Button onClick={startCamera} className="mt-5">
            <Camera className="w-4 h-4" />
            Nyalakan Kamera Preview
          </Button>
        </div>
      )}

      {/* Fallback Jika Kamera Ditolak (PRD Hal. 15) */}
      {cameraError && (
        <div className="px-6 text-center text-white max-w-sm">
          <AlertCircle className="w-10 h-10 mx-auto text-rose-300 mb-2" />
          <p className="text-sm font-sans leading-relaxed">{cameraError}</p>
          <Button
            variant="secondary"
            size="sm"
            onClick={onFallbackToPhoto}
            className="mt-4"
          >
            Kembali ke Foto Profil
          </Button>
        </div>
      )}

      {/* Tombol Bawah Kamera: Matikan & Render HD */}
      {cameraActive && (
        <div className="absolute bottom-4 inset-x-4 z-20 flex items-center justify-center gap-3">
          <Button variant="outline" size="sm" onClick={stopCamera}>
            <VideoOff className="w-4 h-4" />
            Matikan Kamera
          </Button>
          <Button size="md" onClick={handleCaptureAndRenderHD}>
            <Sparkles className="w-4 h-4" />
            Render HD (Frame Ini)
          </Button>
        </div>
      )}
    </div>
  )
}