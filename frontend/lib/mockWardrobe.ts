import type {
  Category,
  Style,
  Pattern,
  Silhouette,
  Neckline,
  TryonStatus,
} from './labels'

export interface GarmentColor {
  hex: string
  name: string
  share: number
}

export interface ClothingItem {
  id: string
  name: string
  source: 'wardrobe' | 'ecommerce'
  category: Category
  style: Style
  pattern: Pattern
  silhouette: Silhouette
  neckline: Neckline
  colors: GarmentColor[]
  image_url?: string
  image_no_bg_url?: string
  corrected: boolean
  created_at: string
}

export interface TryonHistoryItem {
  id: string
  outfit_name: string
  top_name: string
  bottom_name?: string
  top_color: string
  bottom_color?: string
  status: TryonStatus
  trigger: 'user' | 'prerender'
  created_at: string
  duration_s?: number
  rating?: { detail: number; color: number; natural: number }
  result_url?: string
}

export const INITIAL_CLOTHES: ClothingItem[] = [
  {
    id: 'cl-1',
    name: 'Kardigan Rajut Cream',
    source: 'wardrobe',
    category: 'hoodie_sweater',
    style: 'kasual',
    pattern: 'polos',
    silhouette: 'longgar',
    neckline: 'v',
    colors: [{ hex: '#EDE0D2', name: 'Cream', share: 0.86 }],
    corrected: false,
    created_at: '2026-12-01',
  },
  {
    id: 'cl-2',
    name: 'Kemeja Putih Oversized',
    source: 'wardrobe',
    category: 'kemeja',
    style: 'formal',
    pattern: 'polos',
    silhouette: 'longgar',
    neckline: 'kerah',
    colors: [{ hex: '#F6F3EE', name: 'Putih Gading', share: 0.92 }],
    corrected: false,
    created_at: '2026-12-02',
  },
  {
    id: 'cl-3',
    name: 'Kaos Basic Hitam',
    source: 'wardrobe',
    category: 'kaos',
    style: 'kasual',
    pattern: 'polos',
    silhouette: 'pas_badan',
    neckline: 'bulat',
    colors: [{ hex: '#262629', name: 'Hitam', share: 0.95 }],
    corrected: false,
    created_at: '2026-12-02',
  },
  {
    id: 'cl-4',
    name: 'Blazer Linen Beige',
    source: 'ecommerce',
    category: 'jaket_outer',
    style: 'formal',
    pattern: 'polos',
    silhouette: 'lurus',
    neckline: 'kerah',
    colors: [{ hex: '#DFCEBC', name: 'Beige', share: 0.88 }],
    corrected: false,
    created_at: '2026-12-03',
  },
  {
    id: 'cl-5',
    name: 'Hoodie Studio Plum',
    source: 'wardrobe',
    category: 'hoodie_sweater',
    style: 'sporty',
    pattern: 'polos',
    silhouette: 'longgar',
    neckline: 'bulat',
    colors: [{ hex: '#78446F', name: 'Plum', share: 0.9 }],
    corrected: false,
    created_at: '2026-12-04',
  },
  {
    id: 'cl-6',
    name: 'Celana Wide-Leg Beige',
    source: 'wardrobe',
    category: 'celana_panjang',
    style: 'formal',
    pattern: 'polos',
    silhouette: 'lurus',
    neckline: null,
    colors: [{ hex: '#D8C5B0', name: 'Warm Beige', share: 0.91 }],
    corrected: false,
    created_at: '2026-12-04',
  },
  {
    id: 'cl-7',
    name: 'Celana Denim Biru',
    source: 'wardrobe',
    category: 'celana_panjang',
    style: 'kasual',
    pattern: 'polos',
    silhouette: 'lurus',
    neckline: null,
    colors: [{ hex: '#4B6785', name: 'Denim Biru', share: 0.89 }],
    corrected: false,
    created_at: '2026-12-05',
  },
  {
    id: 'cl-8',
    name: 'Rok A-Line Plum',
    source: 'ecommerce',
    category: 'rok',
    style: 'formal',
    pattern: 'polos',
    silhouette: 'a_line',
    neckline: null,
    colors: [{ hex: '#78446F', name: 'Plum Tua', share: 0.87 }],
    corrected: false,
    created_at: '2026-12-06',
  },
]

export const INITIAL_TRYON_HISTORY: TryonHistoryItem[] = [
  {
    id: 'job-101',
    outfit_name: 'Kardigan Rajut Cream + Celana Wide-Leg Beige',
    top_name: 'Kardigan Rajut Cream',
    bottom_name: 'Celana Wide-Leg Beige',
    top_color: '#EDE0D2',
    bottom_color: '#D8C5B0',
    status: 'done',
    trigger: 'prerender',
    created_at: '07 Des 2026 · 14:20',
    duration_s: 24,
    rating: { detail: 5, color: 5, natural: 4 },
  },
  {
    id: 'job-102',
    outfit_name: 'Kemeja Putih Oversized + Rok A-Line Plum',
    top_name: 'Kemeja Putih Oversized',
    bottom_name: 'Rok A-Line Plum',
    top_color: '#F6F3EE',
    bottom_color: '#78446F',
    status: 'done',
    trigger: 'user',
    created_at: '07 Des 2026 · 16:05',
    duration_s: 31,
  },
]

const CLOTHES_KEY = 'wearwise_clothes'
const HISTORY_KEY = 'wearwise_tryon_history'

export function isTopCategory(cat: Category): boolean {
  return (
    cat === 'kaos' ||
    cat === 'kemeja' ||
    cat === 'hoodie_sweater' ||
    cat === 'jaket_outer'
  )
}

export function isBottomCategory(cat: Category): boolean {
  return cat === 'celana_panjang' || cat === 'celana_pendek' || cat === 'rok'
}

export function loadClothes(): ClothingItem[] {
  try {
    const raw = localStorage.getItem(CLOTHES_KEY)
    if (!raw) {
      localStorage.setItem(CLOTHES_KEY, JSON.stringify(INITIAL_CLOTHES))
      return INITIAL_CLOTHES
    }
    return JSON.parse(raw) as ClothingItem[]
  } catch {
    return INITIAL_CLOTHES
  }
}

export function saveClothes(items: ClothingItem[]) {
  localStorage.setItem(CLOTHES_KEY, JSON.stringify(items))
}

export function loadTryonHistory(): TryonHistoryItem[] {
  try {
    const raw = localStorage.getItem(HISTORY_KEY)
    if (!raw) {
      localStorage.setItem(HISTORY_KEY, JSON.stringify(INITIAL_TRYON_HISTORY))
      return INITIAL_TRYON_HISTORY
    }
    return JSON.parse(raw) as TryonHistoryItem[]
  } catch {
    return INITIAL_TRYON_HISTORY
  }
}

export function saveTryonHistory(items: TryonHistoryItem[]) {
  localStorage.setItem(HISTORY_KEY, JSON.stringify(items))
}