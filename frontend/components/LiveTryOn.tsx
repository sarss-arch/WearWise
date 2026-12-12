'use client'

import { useRef, useState, useEffect, useCallback } from 'react'
import { Camera, Sparkles, AlertCircle, VideoOff } from 'lucide-react'
import { Button } from '@/components/ui/primitives'
import type { PoseLandmarker } from '@mediapipe/tasks-vision'

// MediaPipe Pose di browser (gratis, tanpa server): melacak bahu & pinggul tiap frame
const MP_VERSION = '1.4.0'
const MP_WASM = `https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@${MP_VERSION}/wasm`
const POSE_MODEL =
  'https://storage.googleapis.com/mediapipe-models/pose_landmarker/pose_landmarker_lite/float16/latest/pose_landmarker_lite.task'

type Pt = { x: number; y: number }
type Body = { ls: Pt; rs: Pt; lh: Pt; rh: Pt; la: Pt; ra: Pt }

async function createPose(): Promise<PoseLandmarker> {
  const { FilesetResolver, PoseLandmarker } = await import('@mediapipe/tasks-vision')
  const fileset = await FilesetResolver.forVisionTasks(MP_WASM)
  const make = (delegate: 'GPU' | 'CPU') =>
    PoseLandmarker.createFromOptions(fileset, {
      baseOptions: { modelAssetPath: POSE_MODEL, delegate },
      runningMode: 'VIDEO',
      numPoses: 1,
    })
  try {
    return await make('GPU')
  } catch {
    return await make('CPU') // laptop tanpa WebGL2
  }
}

const loadImage = (src?: string) =>
  new Promise<HTMLImageElement | null>((resolve) => {
    if (!src) return resolve(null)
    const img = new Image()
    img.crossOrigin = 'anonymous'
    img.onload = () => resolve(img)
    img.onerror = () => resolve(null)
    img.src = src
  })

interface LiveTryOnProps {
  activeGarmentName: string
  activeGarmentColor: string
  activeGarmentImage?: string
  /** Gambar bawahan (opsional) agar atasan + bawahan tampil bersamaan */
  bottomGarmentImage?: string
  onRenderHD: (capturedFrameUrl?: string) => void
  onFallbackToPhoto: () => void
}

export function LiveTryOn({
  activeGarmentName,
  activeGarmentColor,
  activeGarmentImage,
  bottomGarmentImage,
  onRenderHD,
  onFallbackToPhoto,
}: LiveTryOnProps) {
  const videoRef = useRef<HTMLVideoElement>(null)
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const streamRef = useRef<MediaStream | null>(null)
  const garmentImgRef = useRef<HTMLImageElement | null>(null)
  const bottomImgRef = useRef<HTMLImageElement | null>(null)
  const poseRef = useRef<PoseLandmarker | null>(null)
  const bodyRef = useRef<Body | null>(null)
  const [poseStatus, setPoseStatus] = useState<'loading' | 'ready' | 'error'>('loading')
  const [bodyVisible, setBodyVisible] = useState(false)

  const [cameraActive, setCameraActive] = useState(false)
  const [cameraError, setCameraError] = useState<string | null>(null)
  const [fps, setFps] = useState(0)

  // Muat gambar baju (image_no_bg) atasan & bawahan
  useEffect(() => {
    let cancelled = false
    void loadImage(activeGarmentImage).then((img) => {
      if (!cancelled) garmentImgRef.current = img
    })
    void loadImage(bottomGarmentImage).then((img) => {
      if (!cancelled) bottomImgRef.current = img
    })
    return () => {
      cancelled = true
    }
  }, [activeGarmentImage, bottomGarmentImage])

  // Muat model pose sekali saat kamera menyala
  useEffect(() => {
    if (!cameraActive || poseRef.current) return
    let cancelled = false
    createPose()
      .then((pose) => {
        if (cancelled) return pose.close()
        poseRef.current = pose
        setPoseStatus('ready')
      })
      .catch(() => !cancelled && setPoseStatus('error'))
    return () => {
      cancelled = true
    }
  }, [cameraActive])

  useEffect(() => () => poseRef.current?.close(), [])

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

          const W = canvas.width
          const H = canvas.height

          // Lacak pose (koordinat dicerminkan seperti video)
          const pose = poseRef.current
          if (pose) {
            try {
              const res = pose.detectForVideo(video, now)
              const lm = res.landmarks[0]
              const ok = lm && [11, 12, 23, 24].every((i) => (lm[i].visibility ?? 1) > 0.5)
              if (ok) {
                const P = (i: number): Pt => ({ x: (1 - lm[i].x) * W, y: lm[i].y * H })
                const raw: Body = { ls: P(11), rs: P(12), lh: P(23), rh: P(24), la: P(27), ra: P(28) }
                const prev = bodyRef.current
                // Haluskan gerakan agar baju tidak bergetar
                const mix = (a: Pt, b: Pt): Pt => ({ x: a.x * 0.6 + b.x * 0.4, y: a.y * 0.6 + b.y * 0.4 })
                bodyRef.current = prev
                  ? (Object.fromEntries(
                      (Object.keys(raw) as (keyof Body)[]).map((k) => [k, mix(raw[k], prev[k])])
                    ) as Body)
                  : raw
              } else {
                bodyRef.current = null
              }
            } catch {
              bodyRef.current = null
            }
          }
          const body = bodyRef.current
          setBodyVisible((v) => (v === !!body ? v : !!body))

          const drawPiece = (img: HTMLImageElement, cx: number, top: number, w: number, angle: number) => {
            const h = w * (img.naturalHeight / Math.max(1, img.naturalWidth))
            ctx.save()
            ctx.translate(cx, top)
            ctx.rotate(angle)
            ctx.globalAlpha = 0.95
            ctx.drawImage(img, -w / 2, 0, w, h)
            ctx.restore()
          }

          if (body) {
            const shW = Math.hypot(body.ls.x - body.rs.x, body.ls.y - body.rs.y)
            const shMid = { x: (body.ls.x + body.rs.x) / 2, y: (body.ls.y + body.rs.y) / 2 }
            const hipMid = { x: (body.lh.x + body.rh.x) / 2, y: (body.lh.y + body.rh.y) / 2 }
            const angle = Math.atan2(body.ls.y - body.rs.y, body.ls.x - body.rs.x) + (body.ls.x < body.rs.x ? Math.PI : 0)
            // Bawahan dulu (pinggang -> mata kaki), lalu atasan menutupi pinggang
            const bottom = bottomImgRef.current
            if (bottom) {
              const ankY = Math.min(H, (body.la.y + body.ra.y) / 2)
              const top = hipMid.y - 0.5 * shW
              const h = Math.max(shW, (ankY - top) * 1.04)
              drawPiece(bottom, hipMid.x, top, h * (bottom.naturalWidth / Math.max(1, bottom.naturalHeight)), 0)
            }
            const garment = garmentImgRef.current
            if (garment) {
              drawPiece(garment, shMid.x, shMid.y - 0.22 * shW, shW * 1.6, angle)
            } else if (!bottom) {
              ctx.save()
              ctx.globalAlpha = 0.78
              ctx.fillStyle = activeGarmentColor
              ctx.beginPath()
              ctx.roundRect(shMid.x - shW * 0.8, shMid.y - 0.2 * shW, shW * 1.6, hipMid.y - shMid.y + 0.4 * shW, 24)
              ctx.fill()
              ctx.restore()
            }
            // Titik bahu & pinggul hasil pelacakan
            ctx.fillStyle = '#FFFFFF'
            ;[body.ls, body.rs, body.lh, body.rh].forEach((p) => {
              ctx.beginPath()
              ctx.arc(p.x, p.y, 5, 0, Math.PI * 2)
              ctx.fill()
            })
          } else {
            // Belum terdeteksi: tampilkan bingkai panduan posisi badan
            ctx.save()
            ctx.setLineDash([10, 8])
            ctx.strokeStyle = 'rgba(255,255,255,0.85)'
            ctx.lineWidth = 3
            ctx.beginPath()
            ctx.roundRect(W * 0.28, H * 0.12, W * 0.44, H * 0.8, 40)
            ctx.stroke()
            ctx.restore()
          }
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

  // Render HD memakai frame kamera BERSIH (tanpa tempelan baju) agar model try-on membaca badan asli
  const handleCaptureAndRenderHD = () => {
    const video = videoRef.current
    let frameUrl: string | undefined
    if (video && video.videoWidth) {
      const c = document.createElement('canvas')
      c.width = video.videoWidth
      c.height = video.videoHeight
      const cx = c.getContext('2d')
      if (cx) {
        cx.translate(c.width, 0)
        cx.scale(-1, 1)
        cx.drawImage(video, 0, 0, c.width, c.height)
        frameUrl = c.toDataURL('image/jpeg', 0.92)
      }
    }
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

      {/* Petunjuk pelacakan pose */}
      {cameraActive && !bodyVisible && (
        <div className="absolute top-14 left-1/2 -translate-x-1/2 z-20 px-4 py-1.5 rounded-full bg-black/60 backdrop-blur-sm text-white text-xs font-sans text-center">
          {poseStatus === 'loading'
            ? 'Memuat pelacak tubuh...'
            : poseStatus === 'error'
              ? 'Pelacak tubuh gagal dimuat (cek koneksi internet)'
              : 'Mundur sedikit sampai bahu & pinggul terlihat di kamera'}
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