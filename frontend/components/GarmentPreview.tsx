'use client'
import type { GarmentType } from '../data/outfits'

interface GarmentPreviewProps {
  type: GarmentType
  color: string
  imageUrl?: string
  variant: 'card' | 'model'
  isFemale?: boolean
  className?: string
}

export default function GarmentPreview({
  type,
  color,
  imageUrl,
  variant,
  isFemale = true,
  className = '',
}: GarmentPreviewProps) {
  if (imageUrl) {
    return (
      <img
        src={imageUrl}
        alt={type}
        draggable={false}
        className={`object-contain select-none ${className}`}
      />
    )
  }

  // TAMPILAN KARTU KACA
  if (variant === 'card') {
    if (type === 'pants') {
      return (
        <svg
          viewBox="0 0 160 170"
          fill="none"
          className={`select-none drop-shadow-md ${className}`}
        >
          <path
            d="M44 18 H116 L124 154 H88 L80 68 L72 154 H36 L44 18 Z"
            fill={color}
            stroke="rgba(0,0,0,0.16)"
            strokeWidth="2"
            strokeLinejoin="round"
          />
          <line x1="44" y1="30" x2="116" y2="30" stroke="rgba(0,0,0,0.22)" strokeWidth="2" />
          <line x1="80" y1="30" x2="80" y2="62" stroke="rgba(0,0,0,0.2)" strokeWidth="1.5" />
          <circle cx="80" cy="24" r="2.2" fill="rgba(0,0,0,0.35)" />
        </svg>
      )
    }

    if (type === 'dress') {
      return (
        <svg
          viewBox="0 0 160 170"
          fill="none"
          className={`select-none drop-shadow-md ${className}`}
        >
          <path
            d="M54 20 Q80 32 106 20 L118 42 L106 50 L102 78 L128 154 Q80 162 32 154 L58 78 L54 50 L42 42 Z"
            fill={color}
            stroke="rgba(0,0,0,0.16)"
            strokeWidth="2"
            strokeLinejoin="round"
          />
          <rect x="57" y="74" width="46" height="6" rx="3" fill="rgba(255,255,255,0.4)" />
          <path
            d="M68 82 L58 150 M92 82 L102 150"
            stroke="rgba(255,255,255,0.22)"
            strokeWidth="1.5"
          />
        </svg>
      )
    }

    return (
      <svg
        viewBox="0 0 160 170"
        fill="none"
        className={`select-none drop-shadow-md ${className}`}
      >
        <path
          d="M52 24 L20 50 L32 126 L50 122 L48 68 L48 150 L112 150 L112 68 L110 122 L128 126 L140 50 L108 24 C100 32 60 32 52 24 Z"
          fill={color}
          stroke="rgba(0,0,0,0.16)"
          strokeWidth="2"
          strokeLinejoin="round"
        />

        {type === 'shirt' && (
          <>
            <path d="M56 24 L80 46 L104 24" stroke="rgba(0,0,0,0.28)" strokeWidth="2" />
            <line x1="80" y1="46" x2="80" y2="150" stroke="rgba(0,0,0,0.22)" strokeWidth="1.5" />
            <circle cx="80" cy="64" r="2" fill="rgba(0,0,0,0.35)" />
            <circle cx="80" cy="84" r="2" fill="rgba(0,0,0,0.35)" />
            <circle cx="80" cy="104" r="2" fill="rgba(0,0,0,0.35)" />
            <circle cx="80" cy="124" r="2" fill="rgba(0,0,0,0.35)" />
          </>
        )}

        {type === 'sweater' && (
          <>
            <path d="M56 24 C66 36 94 36 104 24" stroke="rgba(0,0,0,0.28)" strokeWidth="3" />
            <line x1="48" y1="142" x2="112" y2="142" stroke="rgba(0,0,0,0.18)" strokeWidth="2" />
          </>
        )}

        {type === 'hoodie' && (
          <>
            <path
              d="M54 24 C56 4 104 4 106 24"
              fill={color}
              stroke="rgba(0,0,0,0.2)"
              strokeWidth="2"
            />
            <line x1="72" y1="34" x2="70" y2="62" stroke="rgba(255,255,255,0.75)" strokeWidth="2" strokeLinecap="round" />
            <line x1="88" y1="34" x2="90" y2="62" stroke="rgba(255,255,255,0.75)" strokeWidth="2" strokeLinecap="round" />
            <path d="M60 112 H100 L105 138 H55 Z" fill="rgba(0,0,0,0.08)" />
          </>
        )}

        {type === 'jacket' && (
          <>
            <path d="M54 24 L74 52 L80 44 L86 52 L106 24" stroke="rgba(0,0,0,0.3)" strokeWidth="2" />
            <line x1="80" y1="44" x2="80" y2="150" stroke="rgba(0,0,0,0.3)" strokeWidth="2" />
            <rect x="55" y="96" width="18" height="20" rx="2" fill="rgba(0,0,0,0.08)" />
            <rect x="87" y="96" width="18" height="20" rx="2" fill="rgba(0,0,0,0.08)" />
          </>
        )}
      </svg>
    )
  }

  // TAMPILAN MODEL DI TENGAH
  const showFeminineHair = isFemale || type === 'dress'
  const topColor = type === 'pants' ? '#F4F0EC' : color
  const pantsColor = type === 'pants' ? color : '#33363C'

  return (
    <svg
      viewBox="0 0 260 440"
      fill="none"
      className={`select-none drop-shadow-[0_20px_26px_rgba(60,35,55,0.25)] ${className}`}
    >
      {/* Rambut belakang untuk model perempuan */}
      {showFeminineHair && (
        <path
          d="M96 54 C86 96, 84 146, 90 190 C104 200, 156 200, 170 190 C176 146, 174 96, 164 54 C158 20, 102 20, 96 54 Z"
          fill="#3B2336"
        />
      )}

      {/* Kepala & Leher */}
      <ellipse cx="130" cy="56" rx="24" ry="29" fill="#DFB89A" />
      {showFeminineHair ? (
        <path
          d="M104 54 C105 23, 155 23, 156 54 C148 39, 138 35, 130 43 C122 35, 112 39, 104 54 Z"
          fill="#3B2336"
        />
      ) : (
        <path
          d="M106 50 C107 20, 153 20, 154 50 C146 34, 114 34, 106 50 Z"
          fill="#2B211B"
        />
      )}
      <rect x="119" y="80" width="22" height="24" rx="8" fill="#D5AB8D" />

      {/* Tangan bawah */}
      <path d="M58 228 L48 292 L66 296 L76 232 Z" fill="#D8B092" />
      <path d="M202 228 L212 292 L194 296 L184 232 Z" fill="#D8B092" />

      {type === 'dress' ? (
        <>
          {/* Kaki di bawah dress */}
          <path d="M98 334 L104 436 L122 436 L126 334 Z" fill="#D8B092" />
          <path d="M134 334 L138 436 L156 436 L162 334 Z" fill="#D8B092" />

          {/* Lengan pendek / puff dress */}
          <ellipse cx="82" cy="126" rx="16" ry="20" fill={color} />
          <ellipse cx="178" cy="126" rx="16" ry="20" fill={color} />
          <path d="M74 142 L56 234 L72 238 L88 152 Z" fill="#D8B092" />
          <path d="M186 142 L204 234 L188 238 L172 152 Z" fill="#D8B092" />

          {/* Badan + Rok Dress A-Line */}
          <path
            d="M90 102 Q130 120 170 102 L166 196 L204 338 Q130 352 56 338 L94 196 Z"
            fill={color}
            stroke="rgba(0,0,0,0.15)"
            strokeWidth="2"
            strokeLinejoin="round"
          />
          <rect x="92" y="190" width="76" height="9" rx="4.5" fill="rgba(255,255,255,0.4)" />
          <path
            d="M112 202 L98 336 M148 202 L162 336"
            stroke="rgba(255,255,255,0.2)"
            strokeWidth="2"
          />
        </>
      ) : (
        <>
          {/* Celana */}
          <path
            d="M84 268 L176 268 L188 436 L138 436 L130 326 L122 436 L72 436 Z"
            fill={pantsColor}
            stroke="rgba(0,0,0,0.14)"
            strokeWidth="1.8"
            strokeLinejoin="round"
          />
          {type === 'pants' && (
            <>
              <line x1="84" y1="282" x2="176" y2="282" stroke="rgba(0,0,0,0.22)" strokeWidth="2" />
              <line x1="130" y1="282" x2="130" y2="322" stroke="rgba(0,0,0,0.18)" strokeWidth="1.8" />
            </>
          )}

          {/* Atasan */}
          <path
            d="M94 98 L46 130 L56 238 L82 234 L84 164 L84 276 L176 276 L176 164 L178 234 L204 238 L214 130 L166 98 C154 114 106 114 94 98 Z"
            fill={topColor}
            stroke="rgba(0,0,0,0.15)"
            strokeWidth="2"
            strokeLinejoin="round"
          />

          {type === 'shirt' && (
            <>
              <path d="M100 98 L130 132 L160 98" stroke="rgba(0,0,0,0.28)" strokeWidth="2.5" />
              <line x1="130" y1="132" x2="130" y2="276" stroke="rgba(0,0,0,0.2)" strokeWidth="2" />
              <circle cx="130" cy="158" r="2.5" fill="rgba(0,0,0,0.35)" />
              <circle cx="130" cy="190" r="2.5" fill="rgba(0,0,0,0.35)" />
              <circle cx="130" cy="222" r="2.5" fill="rgba(0,0,0,0.35)" />
              <circle cx="130" cy="254" r="2.5" fill="rgba(0,0,0,0.35)" />
            </>
          )}

          {(type === 'sweater' || type === 'pants') && (
            <path d="M100 98 C114 116 146 116 160 98" stroke="rgba(0,0,0,0.22)" strokeWidth="3.5" />
          )}

          {type === 'hoodie' && (
            <>
              <path d="M98 98 C108 118 152 118 162 98" stroke="rgba(0,0,0,0.25)" strokeWidth="4" />
              <line x1="118" y1="114" x2="115" y2="158" stroke="rgba(255,255,255,0.8)" strokeWidth="2.5" strokeLinecap="round" />
              <line x1="142" y1="114" x2="145" y2="158" stroke="rgba(255,255,255,0.8)" strokeWidth="2.5" strokeLinecap="round" />
              <path d="M100 220 H160 L166 258 H94 Z" fill="rgba(0,0,0,0.1)" />
            </>
          )}

          {type === 'jacket' && (
            <>
              <path d="M96 98 L122 142 L130 128 L138 142 L164 98" stroke="rgba(0,0,0,0.3)" strokeWidth="2.5" />
              <line x1="130" y1="128" x2="130" y2="276" stroke="rgba(0,0,0,0.28)" strokeWidth="2.5" />
              <rect x="94" y="200" width="24" height="30" rx="3" fill="rgba(0,0,0,0.09)" />
              <rect x="142" y="200" width="24" height="30" rx="3" fill="rgba(0,0,0,0.09)" />
            </>
          )}
        </>
      )}
    </svg>
  )
}