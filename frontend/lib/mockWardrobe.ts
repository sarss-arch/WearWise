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
    name: 'Blus Asimetris Espresso',
    source: 'wardrobe',
    category: 'kemeja',
    style: 'formal',
    pattern: 'polos',
    silhouette: 'pas_badan',
    neckline: 'kerah',
    colors: [{ hex: '#432C25', name: 'Cokelat Espresso', share: 0.94 }],
    image_url: '/images/outfits/garment-top-espresso.png',
    image_no_bg_url: '/images/outfits/garment-top-espresso.png',
    corrected: false,
    created_at: '2026-12-08',
  },
  {
    id: 'cl-2',
    name: 'Jaket Bomber Cream',
    source: 'wardrobe',
    category: 'jaket_outer',
    style: 'kasual',
    pattern: 'polos',
    silhouette: 'longgar',
    neckline: 'kerah',
    colors: [{ hex: '#F3EAD9', name: 'Cream Gading', share: 0.92 }],
    image_url: '/images/outfits/garment-outer-bomber.png',
    image_no_bg_url: '/images/outfits/garment-outer-bomber.png',
    corrected: false,
    created_at: '2026-12-09',
  },
  {
    id: 'cl-3',
    name: 'Celana Corduroy Lebar',
    source: 'wardrobe',
    category: 'celana_panjang',
    style: 'kasual',
    pattern: 'garis',
    silhouette: 'lurus',
    neckline: null,
    colors: [{ hex: '#DDD6C9', name: 'Oatmeal Cream', share: 0.91 }],
    image_url: '/images/outfits/garment-bottom-corduroy.png',
    image_no_bg_url: '/images/outfits/garment-bottom-corduroy.png',
    corrected: false,
    created_at: '2026-12-10',
  },
  {
    id: 'cl-4',
    name: 'Gaun Kemeja Garis Biru',
    source: 'ecommerce',
    category: 'kemeja',
    style: 'formal',
    pattern: 'garis',
    silhouette: 'a_line',
    neckline: 'kerah',
    colors: [{ hex: '#889FB5', name: 'Biru Garis', share: 0.89 }],
    image_url: '/images/outfits/garment-dress-striped.png',
    image_no_bg_url: '/images/outfits/garment-dress-striped.png',
    corrected: false,
    created_at: '2026-12-11',
  },
]

export const INITIAL_TRYON_HISTORY: TryonHistoryItem[] = [
  {
    id: 'job-101',
    outfit_name: 'Blus Asimetris Espresso',
    top_name: 'Blus Asimetris Espresso',
    top_color: '#432C25',
    status: 'done',
    trigger: 'prerender',
    created_at: '11 Des 2026 · 14:20',
    duration_s: 24,
    rating: { detail: 5, color: 5, natural: 4 },
    result_url: '/images/outfits/model-top-espresso.png',
  },
  {
    id: 'job-102',
    outfit_name: 'Gaun Kemeja Garis Biru',
    top_name: 'Gaun Kemeja Garis Biru',
    top_color: '#889FB5',
    status: 'done',
    trigger: 'user',
    created_at: '11 Des 2026 · 14:35',
    duration_s: 28,
    result_url: '/images/outfits/model-dress-striped.png',
  },
  {
    id: 'job-103',
    outfit_name: 'Celana Corduroy Lebar',
    top_name: 'Kaos Basic Hitam',
    bottom_name: 'Celana Corduroy Lebar',
    top_color: '#262629',
    bottom_color: '#DDD6C9',
    status: 'done',
    trigger: 'user',
    created_at: '11 Des 2026 · 14:40',
    duration_s: 26,
    result_url: '/images/outfits/model-bottom-corduroy.png',
  },
]

const CLOTHES_KEY = 'wearwise_clothes_v2'
const HISTORY_KEY = 'wearwise_tryon_history_v2'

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