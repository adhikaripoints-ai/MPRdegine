export type AppLanguage = 'en' | 'hi' | 'bn';

export type DesignMode = 'text-to-image' | 'banner' | 'logo' | 'advertisement' | 'icard' | 'certificate';

export type AspectPreset = {
  id: string;
  name: string;
  width: number;
  height: number;
  category: 'banner' | 'social' | 'logo' | 'print' | 'square' | 'icard' | 'certificate';
  labelBengali?: string;
  labelHindi?: string;
};

export type LayerType = 'text' | 'motif' | 'badge' | 'image' | 'shape' | 'qrcode';

export interface BaseLayer {
  id: string;
  type: LayerType;
  name: string;
  x: number;
  y: number;
  width: number;
  height: number;
  rotation: number;
  opacity: number;
  locked?: boolean;
  visible?: boolean;
}

export interface TextLayer extends BaseLayer {
  type: 'text';
  text: string;
  fontFamily: string; // 'Noto Sans Bengali' | 'Hind Siliguri' | 'Tiro Bangla' | 'Outfit' | 'Plus Jakarta Sans'
  fontSize: number;
  fontWeight: '400' | '600' | '700' | '800';
  fontStyle?: 'normal' | 'italic';
  color: string;
  textAlign: 'left' | 'center' | 'right';
  letterSpacing: number;
  lineHeight: number;
  // Decorative text effects
  strokeColor?: string;
  strokeWidth?: number;
  hasShadow?: boolean;
  shadowColor?: string;
  shadowBlur?: number;
  shadowOffsetX?: number;
  shadowOffsetY?: number;
  // Background highlight box / ribbon
  hasBgBadge?: boolean;
  bgBadgeColor?: string;
  bgBadgeRadius?: number;
  bgBadgePaddingX?: number;
  bgBadgePaddingY?: number;
}

export interface MotifLayer extends BaseLayer {
  type: 'motif';
  motifKey: string; // 'diya' | 'lotus' | 'kalash' | 'mandala' | 'sale_starburst' | 'verified_seal' | 'phone_badge' | 'discount_ribbon'
  fillColor: string;
  strokeColor?: string;
  strokeWidth?: number;
}

export interface BadgeLayer extends BaseLayer {
  type: 'badge';
  title: string;
  subtitle?: string;
  badgeStyle: 'sale-ribbon' | 'circular-seal' | 'offer-tag' | 'price-pill' | 'pure-badge';
  primaryColor: string;
  textColor: string;
  fontFamily?: string;
}

export interface ShapeLayer extends BaseLayer {
  type: 'shape';
  shapeType: 'rect' | 'circle' | 'divider' | 'border-frame';
  fillColor: string;
  strokeColor?: string;
  strokeWidth?: number;
  borderRadius?: number;
}

export interface ImageLayer extends BaseLayer {
  type: 'image';
  src: string;
  clipShape?: 'rect' | 'rounded' | 'circle';
  borderRadius?: number;
  borderColor?: string;
  borderWidth?: number;
}

export interface QrCodeLayer extends BaseLayer {
  type: 'qrcode';
  content: string; // e.g. upi://pay?pa=... or https://wa.me/...
  qrType: 'upi' | 'whatsapp' | 'url' | 'phone' | 'text';
  upiVpa?: string;
  upiName?: string;
  fgColor: string; // #000000
  bgColor: string; // #FFFFFF
  badgeLabel?: string; // e.g. 'স্ক্যান করে পেমেন্ট করুন' or 'Scan to Pay'
  centerIcon?: 'upi' | 'whatsapp' | 'rupee' | 'none';
}

export type DesignLayer = TextLayer | MotifLayer | BadgeLayer | ShapeLayer | ImageLayer | QrCodeLayer;

export interface BackgroundConfig {
  type: 'ai-image' | 'template' | 'solid' | 'gradient' | 'user-upload';
  color?: string;
  gradient?: string;
  imageUrl?: string;
  scrimOpacity: number; // 0 to 0.9 overlay for contrast
  scrimColor: string;
  blur: number; // in pixels
}

export interface DesignProject {
  id: string;
  title: string;
  width: number;
  height: number;
  mode: DesignMode;
  background: BackgroundConfig;
  layers: DesignLayer[];
  selectedLayerId: string | null;
}

export interface CuratedTemplate {
  id: string;
  title: string;
  titleBengali: string;
  titleHindi?: string;
  category: DesignMode;
  language?: AppLanguage;
  description: string;
  descriptionBengali?: string;
  descriptionHindi?: string;
  width: number;
  height: number;
  background: BackgroundConfig;
  layers: DesignLayer[];
}
