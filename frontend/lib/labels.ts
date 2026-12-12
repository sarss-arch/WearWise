export const CATEGORIES = [
  'kaos',
  'kemeja',
  'hoodie_sweater',
  'jaket_outer',
  'celana_panjang',
  'celana_pendek',
  'rok',
  'terusan',
] as const
export type Category = (typeof CATEGORIES)[number]

export const STYLES = ['kasual', 'formal', 'sporty'] as const
export type Style = (typeof STYLES)[number]

export const PATTERNS = ['polos', 'garis', 'kotak'] as const
export type Pattern = (typeof PATTERNS)[number]

export const SILHOUETTES = [
  'pas_badan',
  'longgar',
  'a_line',
  'lurus',
  'peplum',
] as const
export type Silhouette = (typeof SILHOUETTES)[number]

export const NECKLINES = [
  'bulat',
  'v',
  'kerah',
  'sabrina',
  'turtleneck',
] as const
export type Neckline = (typeof NECKLINES)[number] | null

export const BODY_SHAPES = [
  'hourglass',
  'pear',
  'rectangle',
  'apple',
  'inverted_triangle',
] as const
export type BodyShape = (typeof BODY_SHAPES)[number]

export const UNDERTONES = ['warm', 'neutral', 'cool'] as const
export type Undertone = (typeof UNDERTONES)[number]

export const TRYON_STATUSES = ['queued', 'running', 'done', 'failed'] as const
export type TryonStatus = (typeof TRYON_STATUSES)[number]

export const CATEGORY_LABELS: Record<Category, string> = {
  kaos: 'Kaos',
  kemeja: 'Kemeja',
  hoodie_sweater: 'Hoodie / Sweater',
  jaket_outer: 'Jaket / Outer',
  celana_panjang: 'Celana Panjang',
  celana_pendek: 'Celana Pendek',
  rok: 'Rok',
  terusan: 'Terusan / Dress',
}

export const STYLE_LABELS: Record<Style, string> = {
  kasual: 'Kasual',
  formal: 'Formal',
  sporty: 'Sporty',
}

export const PATTERN_LABELS: Record<Pattern, string> = {
  polos: 'Polos',
  garis: 'Garis',
  kotak: 'Kotak',
}

export const SILHOUETTE_LABELS: Record<Silhouette, string> = {
  pas_badan: 'Pas Badan',
  longgar: 'Longgar',
  a_line: 'A-Line',
  lurus: 'Lurus',
  peplum: 'Peplum',
}

export const NECKLINE_LABELS: Record<Exclude<Neckline, null>, string> = {
  bulat: 'Bulat',
  v: 'V-Neck',
  kerah: 'Kerah',
  sabrina: 'Sabrina',
  turtleneck: 'Turtleneck',
}

export const BODY_SHAPE_INFO: Record<
  BodyShape,
  { label: string; description: string; tips: string[] }
> = {
  hourglass: {
    label: 'Hourglass',
    description:
      'Proporsi bahu dan pinggul seimbang dengan lekuk pinggang yang jelas.',
    tips: [
      'Pilih potongan pas badan atau ikat pinggang untuk menonjolkan pinggang.',
      'Kerah V-neck atau bulat lembut menjaga keseimbangan siluet.',
    ],
  },
  pear: {
    label: 'Pear',
    description:
      'Pinggul lebih lebar daripada bahu. Fokuskan volume dan detail di bagian atas.',
    tips: [
      'Pilih atasan berstruktur di bahu, kerah sabrina, atau warna cerah di atas.',
      'Padukan dengan bawahan potongan A-line atau celana lurus warna gelap.',
    ],
  },
  rectangle: {
    label: 'Rectangle',
    description:
      'Lebar bahu, pinggang, dan pinggul relatif sejajar dengan garis tubuh lurus.',
    tips: [
      'Gunakan layering, peplum, atau sabuk untuk memberi dimensi pada pinggang.',
      'Outer terstruktur dan rok A-line membantu membentuk lekuk proporsional.',
    ],
  },
  apple: {
    label: 'Apple',
    description:
      'Bagian tengah tubuh lebih penuh dibanding pinggul dan tungkai.',
    tips: [
      'Pilih atasan V-neck atau potongan longgar ringan yang jatuh rapi.',
      'Tunjukkan proporsi kaki dengan celana lurus atau midi skirt.',
    ],
  },
  inverted_triangle: {
    label: 'Inverted Triangle',
    description:
      'Bahu tampak lebih lebar dari pinggul sehingga tubuh bagian atas lebih menonjol.',
    tips: [
      'Pilih atasan V-neck simpel tanpa bantalan bahu tebal.',
      'Seimbangkan dengan celana wide-leg atau rok A-line berwarna lebih terang.',
    ],
  },
}

export const UNDERTONE_INFO: Record<
  Undertone,
  {
    label: string
    description: string
    recommended: { name: string; hex: string }[]
    avoid: { name: string; hex: string }[]
  }
> = {
  warm: {
    label: 'Hangat (Warm)',
    description:
      'Rona kulit condong keemasan/kuning hangat. Warna bumi dan krem membuat wajah tampak segar.',
    recommended: [
      { name: 'Cream', hex: '#EDE0D2' },
      { name: 'Camel', hex: '#C69C72' },
      { name: 'Olive', hex: '#6F7D5D' },
      { name: 'Terracotta', hex: '#C4775E' },
      { name: 'Warm Plum', hex: '#78446F' },
    ],
    avoid: [
      { name: 'Icy Blue', hex: '#C6E2F5' },
      { name: 'Neon Silver', hex: '#D8DDE3' },
      { name: 'Fuchsia Dingin', hex: '#D83B8A' },
    ],
  },
  neutral: {
    label: 'Netral (Neutral)',
    description:
      'Perpaduan seimbang antara rona hangat dan dingin. Fleksibel untuk warna lembut dan muted.',
    recommended: [
      { name: 'Dusty Rose', hex: '#D4A1AC' },
      { name: 'Soft Jade', hex: '#7FA393' },
      { name: 'Taupe', hex: '#9D8C80' },
      { name: 'Off-White', hex: '#F4F0EC' },
      { name: 'Muted Plum', hex: '#78446F' },
    ],
    avoid: [
      { name: 'Neon Yellow', hex: '#EEF542' },
      { name: 'Electric Orange', hex: '#FF6B1A' },
    ],
  },
  cool: {
    label: 'Dingin (Cool)',
    description:
      'Rona kulit condong kebiruan/merah muda. Warna jewel tone dan pastel dingin paling menonjol.',
    recommended: [
      { name: 'Lavender', hex: '#B998D9' },
      { name: 'Navy', hex: '#2B3E5E' },
      { name: 'Berry Plum', hex: '#78446F' },
      { name: 'Crisp White', hex: '#FAFAFA' },
      { name: 'Emerald', hex: '#2E6F5E' },
    ],
    avoid: [
      { name: 'Mustard', hex: '#CFA032' },
      { name: 'Burnt Orange', hex: '#C45B2C' },
      { name: 'Warm Tan', hex: '#C69A6B' },
    ],
  },
}