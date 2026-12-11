export type Category = 'All' | 'Tops' | 'Outerwear' | 'Bottoms' | 'Dresses'
export type GarmentType =
  | 'shirt'
  | 'sweater'
  | 'hoodie'
  | 'jacket'
  | 'pants'
  | 'dress'

export interface OutfitColor {
  name: string
  hex: string
}

export interface Outfit {
  id: number
  name: string
  category: Exclude<Category, 'All'>
  styleTag: string
  matchScore: number
  garmentType: GarmentType
  colors: OutfitColor[]
  garmentImage?: string
  modelImage?: string
}

export const OUTFITS: Outfit[] = [
  // ATASAN (TOPS)
  {
    id: 1,
    name: 'Blus Asimetris Espresso',
    category: 'Tops',
    styleTag: 'Elegan',
    matchScore: 95,
    garmentType: 'shirt',
    garmentImage: '/images/outfits/garment-top-espresso.png',
    modelImage: '/images/outfits/model-top-espresso.png',
    colors: [{ name: 'Cokelat Espresso', hex: '#432C25' }],
  },

  // LUARAN (OUTERWEAR)
  {
    id: 2,
    name: 'Jaket Bomber Cream',
    category: 'Outerwear',
    styleTag: 'Kasual',
    matchScore: 93,
    garmentType: 'jacket',
    garmentImage: '/images/outfits/garment-outer-bomber.png',
    modelImage: '/images/outfits/model-outer-bomber.png',
    colors: [{ name: 'Cream Gading', hex: '#F3EAD9' }],
  },

  // BAWAHAN (BOTTOMS)
  {
    id: 3,
    name: 'Celana Corduroy Lebar',
    category: 'Bottoms',
    styleTag: 'Minimalis',
    matchScore: 94,
    garmentType: 'pants',
    garmentImage: '/images/outfits/garment-bottom-corduroy.png',
    modelImage: '/images/outfits/model-bottom-corduroy.png',
    colors: [{ name: 'Oatmeal Cream', hex: '#DDD6C9' }],
  },

  // GAUN (DRESSES)
  {
    id: 4,
    name: 'Gaun Kemeja Garis Biru',
    category: 'Dresses',
    styleTag: 'Smart Casual',
    matchScore: 96,
    garmentType: 'dress',
    garmentImage: '/images/outfits/garment-dress-striped.png',
    modelImage: '/images/outfits/model-dress-striped.png',
    colors: [{ name: 'Garis Biru Putih', hex: '#889FB5' }],
  },
]