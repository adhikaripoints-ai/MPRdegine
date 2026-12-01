export type PrintProductType =
  | 'tshirt'
  | 'mug'
  | 'phone_cover'
  | 'hoodie'
  | 'tote_bag'
  | 'cushion'
  | 'cap';

export type PrintSide = 'front' | 'back';

export type PrintDesignCategory =
  | 'all'
  | 'bengali'
  | 'streetwear'
  | 'couple'
  | 'gaming'
  | 'festival'
  | 'business'
  | 'quotes';

export type PrintPatternStyle =
  | 'none'
  | 'mandala'
  | 'halftone'
  | 'waves'
  | 'grid'
  | 'stars'
  | 'diagonal';

export type PrintMotifStyle =
  | 'tiger'
  | 'lotus'
  | 'heart'
  | 'crown'
  | 'bolt'
  | 'shield'
  | 'sun'
  | 'mountain';

export type PrintFrameStyle = 'crest' | 'box' | 'circle' | 'arch' | 'clean';

export interface AiPrintDesignSuggestion {
  conceptTitle: string;
  pattern: PrintPatternStyle;
  motif: PrintMotifStyle;
  frameStyle: PrintFrameStyle;
  paletteIndex: number;
  headline: string;
  subline: string;
  badgeText: string;
  reason: string;
  artworkPrompt: string;
}

export interface ProductColorOption {
  id: string;
  name: string;
  hex: string;
  secondaryHex?: string;
  isDark: boolean;
}

export interface PrintAreaBounds {
  /** Normalized 0-100 coordinates relative to the 400x460 product SVG viewBox */
  xPct: number;
  yPct: number;
  wPct: number;
  hPct: number;
  borderRadiusPx?: number;
}

export interface PrintProduct {
  id: string;
  type: PrintProductType;
  name: { en: string; hi: string; bn: string };
  subtitle: { en: string; hi: string; bn: string };
  basePriceInr: number;
  extraSidePriceInr: number;
  supportsBackPrint: boolean;
  frontLabel: { en: string; hi: string; bn: string };
  backLabel: { en: string; hi: string; bn: string };
  materialSpec: { en: string; hi: string; bn: string };
  printMethod: string;
  sizes?: string[];
  models?: string[];
  finishes?: string[];
  colors: ProductColorOption[];
  frontArea: PrintAreaBounds;
  backArea: PrintAreaBounds;
}

export interface PrintDesignTemplate {
  id: string;
  title: string;
  category: Exclude<PrintDesignCategory, 'all'>;
  tags: string[];
  recommendedOn: 'dark' | 'light' | 'any';
  svgDataUrl: string;
  accentColor: string;
}

export interface PrintDesignLayer {
  id: string;
  side: PrintSide;
  kind: 'text' | 'graphic' | 'image';
  label: string;
  /** Position inside print-area normalized -50 to +50 (0 = centered) */
  offsetX: number;
  offsetY: number;
  /** Scale percentage (20 to 200) */
  scale: number;
  rotation: number;
  opacity: number;
  /** Graphic or image data URL */
  imageUrl?: string;
  /** Text properties when kind === 'text' */
  text?: string;
  fontFamily?: string;
  fontSize?: number;
  fontWeight?: string;
  color?: string;
  strokeColor?: string;
  strokeWidth?: number;
  hasShadow?: boolean;
  textAlign?: 'left' | 'center' | 'right';
}

export interface PrintCartItem {
  cartId: string;
  productId: string;
  productType: PrintProductType;
  productName: string;
  colorName: string;
  colorHex: string;
  sizeOrModel: string;
  finish: string;
  quantity: number;
  unitPriceInr: number;
  hasFrontDesign: boolean;
  hasBackDesign: boolean;
  frontPreviewUrl?: string;
  backPreviewUrl?: string;
  frontSummary: string;
  backSummary: string;
}

export interface PrintOrderReceipt {
  orderId: string;
  createdAt: number;
  customerName: string;
  phone: string;
  address: string;
  paymentMethod: 'upi' | 'cod';
  items: PrintCartItem[];
  totalInr: number;
}
