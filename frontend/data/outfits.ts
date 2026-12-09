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
  // TOPS
  {
    id: 1,
    name: 'Oxford Button Shirt',
    category: 'Tops',
    styleTag: 'Smart Casual',
    matchScore: 93,
    garmentType: 'shirt',
    colors: [
      { name: 'Sky Blue', hex: '#94B8E0' },
      { name: 'Crisp White', hex: '#F3F1ED' },
      { name: 'Charcoal', hex: '#3A3D42' },
    ],
  },
  {
    id: 2,
    name: 'Fine Knit Sweater',
    category: 'Tops',
    styleTag: 'Casual',
    matchScore: 95,
    garmentType: 'sweater',
    colors: [
      { name: 'Oatmeal', hex: '#DDD3C2' },
      { name: 'Sage', hex: '#9AA89B' },
      { name: 'Espresso', hex: '#524138' },
    ],
  },
  {
    id: 3,
    name: 'Merino Crewneck',
    category: 'Tops',
    styleTag: 'Minimalist',
    matchScore: 91,
    garmentType: 'sweater',
    colors: [
      { name: 'Dusty Blue', hex: '#A5B9CC' },
      { name: 'Cream', hex: '#EAE4D8' },
      { name: 'Plum', hex: '#78446F' },
    ],
  },

  // OUTERWEAR
  {
    id: 4,
    name: 'Lounge Fit Hoodie',
    category: 'Outerwear',
    styleTag: 'Casual',
    matchScore: 89,
    garmentType: 'hoodie',
    colors: [
      { name: 'Heather Gray', hex: '#C6C4C1' },
      { name: 'Sand', hex: '#CBB89D' },
      { name: 'Dusty Plum', hex: '#6E4567' },
    ],
  },
  {
    id: 5,
    name: 'Tailored Overshirt',
    category: 'Outerwear',
    styleTag: 'Smart Casual',
    matchScore: 92,
    garmentType: 'jacket',
    colors: [
      { name: 'Warm Camel', hex: '#B9926A' },
      { name: 'Olive', hex: '#636B58' },
      { name: 'Slate', hex: '#4B535C' },
    ],
  },
  {
    id: 6,
    name: 'Minimal Wool Jacket',
    category: 'Outerwear',
    styleTag: 'Formal',
    matchScore: 90,
    garmentType: 'jacket',
    colors: [
      { name: 'Taupe', hex: '#8F7F71' },
      { name: 'Charcoal', hex: '#34363A' },
      { name: 'Ivory', hex: '#E6DFD3' },
    ],
  },

  // BOTTOMS (CELANA)
  {
    id: 7,
    name: 'Wide-Leg Trousers',
    category: 'Bottoms',
    styleTag: 'Formal',
    matchScore: 94,
    garmentType: 'pants',
    colors: [
      { name: 'Warm Beige', hex: '#DFCEBC' },
      { name: 'Charcoal', hex: '#3A3C42' },
      { name: 'Ivory', hex: '#EFEAE2' },
    ],
  },
  {
    id: 8,
    name: 'High-Waist Denim',
    category: 'Bottoms',
    styleTag: 'Casual',
    matchScore: 92,
    garmentType: 'pants',
    colors: [
      { name: 'Classic Blue', hex: '#4E6B8A' },
      { name: 'Light Wash', hex: '#94B0CE' },
      { name: 'Washed Black', hex: '#2F3136' },
    ],
  },
  {
    id: 9,
    name: 'Tailored Straight Pants',
    category: 'Bottoms',
    styleTag: 'Clean',
    matchScore: 91,
    garmentType: 'pants',
    colors: [
      { name: 'Mocha', hex: '#7D6758' },
      { name: 'Olive', hex: '#6B745D' },
      { name: 'Noir', hex: '#262629' },
    ],
  },

  // DRESSES (KHUSUS PEREMPUAN)
  {
    id: 10,
    name: 'Plum A-Line Dress',
    category: 'Dresses',
    styleTag: 'Elegant',
    matchScore: 96,
    garmentType: 'dress',
    colors: [
      { name: 'Deep Plum', hex: '#78446F' },
      { name: 'Dusty Rose', hex: '#D4A1AC' },
      { name: 'Champagne', hex: '#E8DDD2' },
    ],
  },
  {
    id: 11,
    name: 'Satin Midi Dress',
    category: 'Dresses',
    styleTag: 'Elegant',
    matchScore: 95,
    garmentType: 'dress',
    colors: [
      { name: 'Pearl Ivory', hex: '#F2ECE4' },
      { name: 'Soft Lavender', hex: '#B998D9' },
      { name: 'Midnight', hex: '#2B3142' },
    ],
  },
  {
    id: 12,
    name: 'Soft Knit Dress',
    category: 'Dresses',
    styleTag: 'Casual',
    matchScore: 93,
    garmentType: 'dress',
    colors: [
      { name: 'Oatmeal', hex: '#DDD1C2' },
      { name: 'Sage', hex: '#869F89' },
      { name: 'Cocoa', hex: '#6B5246' },
    ],
  },
]