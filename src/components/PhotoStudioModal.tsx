import React, { useState, useRef, useEffect, useCallback } from 'react';
import {
  X,
  Upload,
  RotateCcw,
  RotateCw,
  FlipHorizontal2,
  FlipVertical2,
  Download,
  SlidersHorizontal,
  Sparkles,
  Crop,
  Layers,
  Eye,
  ImagePlus,
  RefreshCw,
  Check,
} from 'lucide-react';
import { DesignProject } from '../types/design';
import { useLanguage, pickText } from '../i18n/LanguageContext';

interface PhotoStudioModalProps {
  isOpen: boolean;
  onClose: () => void;
  currentProject: DesignProject;
  svgRef: React.RefObject<SVGSVGElement | null>;
  onAddAsImageLayer: (dataUrl: string, label?: string) => void;
  onApplyAsBackground: (dataUrl: string) => void;
}

type StudioTab = 'adjust' | 'presets' | 'crop';
type CropPresetId = 'original' | '1:1' | '4:5' | '3:4' | '16:9' | 'passport';
type FrameStyle = 'none' | 'white' | 'dark' | 'gold';

interface PhotoAdjustments {
  exposure: number; // -50 .. +50
  brightness: number; // 0 .. 200
  contrast: number; // 0 .. 200
  saturation: number; // 0 .. 200
  warmth: number; // -100 .. +100
  tint: number; // -50 .. +50
  hue: number; // -180 .. +180
  vignette: number; // 0 .. 100
  grayscale: number; // 0 .. 100
  sepia: number; // 0 .. 100
  blur: number; // 0 .. 10
}

const DEFAULT_ADJUSTMENTS: PhotoAdjustments = {
  exposure: 0,
  brightness: 100,
  contrast: 100,
  saturation: 100,
  warmth: 0,
  tint: 0,
  hue: 0,
  vignette: 0,
  grayscale: 0,
  sepia: 0,
  blur: 0,
};

interface FilterPreset {
  id: string;
  label: { en: string; hi: string; bn: string };
  swatch: string;
  values: Partial<PhotoAdjustments>;
}

const PHOTO_PRESETS: FilterPreset[] = [
  {
    id: 'original',
    label: { en: 'Original', hi: 'मूल फ़ोटो', bn: 'আসল ছবি' },
    swatch: 'from-slate-600 to-slate-800',
    values: {},
  },
  {
    id: 'vivid',
    label: { en: 'Studio Vivid', hi: 'स्टूडियो विविड', bn: 'স্টুডিও ভিভিড' },
    swatch: 'from-amber-400 to-rose-500',
    values: { exposure: 8, contrast: 118, saturation: 132, warmth: 8, vignette: 12 },
  },
  {
    id: 'golden',
    label: { en: 'Golden Hour', hi: 'गोल्डन ऑवर', bn: 'গোল্ডেন আওয়ার' },
    swatch: 'from-amber-300 to-orange-600',
    values: { exposure: 6, brightness: 106, contrast: 110, saturation: 122, warmth: 42, sepia: 14, vignette: 20 },
  },
  {
    id: 'cinema',
    label: { en: 'Teal & Cinema', hi: 'सिनेमा टोन', bn: 'সিনেমা টোন' },
    swatch: 'from-cyan-500 to-slate-800',
    values: { contrast: 124, saturation: 92, warmth: -26, tint: -10, vignette: 32 },
  },
  {
    id: 'noir',
    label: { en: 'B&W Noir', hi: 'ब्लैक & व्हाइट', bn: 'সাদাকালো নয়ার' },
    swatch: 'from-zinc-200 to-zinc-900',
    values: { contrast: 134, brightness: 104, grayscale: 100, vignette: 28 },
  },
  {
    id: 'vintage',
    label: { en: 'Vintage Film', hi: 'विंटेज फ़िल्म', bn: 'ভিন্টেজ ফিল্ম' },
    swatch: 'from-amber-700 to-stone-900',
    values: { exposure: 4, contrast: 92, saturation: 85, warmth: 24, sepia: 38, vignette: 34 },
  },
  {
    id: 'portrait',
    label: { en: 'Soft Portrait', hi: 'सॉफ़्ट पोर्ट्रेट', bn: 'সফট পোর্ট্রেট' },
    swatch: 'from-rose-300 to-amber-200',
    values: { exposure: 10, brightness: 105, contrast: 106, saturation: 108, warmth: 12, blur: 0.3 },
  },
  {
    id: 'crisp',
    label: { en: 'Dramatic Punch', hi: 'ड्रामैटिक पंच', bn: 'হাই কনট্রাস্ট' },
    swatch: 'from-indigo-500 to-rose-600',
    values: { exposure: -4, contrast: 138, saturation: 118, warmth: -8, vignette: 25 },
  },
];

const CROP_PRESETS: { id: CropPresetId; label: string; ratio: number | null }[] = [
  { id: 'original', label: 'Original', ratio: null },
  { id: '1:1', label: '1:1 Square', ratio: 1 },
  { id: '4:5', label: '4:5 Post', ratio: 4 / 5 },
  { id: '3:4', label: '3:4 Portrait', ratio: 3 / 4 },
  { id: '16:9', label: '16:9 Wide', ratio: 16 / 9 },
  { id: 'passport', label: 'Passport', ratio: 35 / 45 },
];

/**
 * Renders the loaded HTMLImageElement onto a target 2D canvas with all
 * Adobe-style color grading, warmth, tint, vignette, rotation, flips, crop & frame baked in.
 */
function renderPhotoToCanvas(
  img: HTMLImageElement,
  canvas: HTMLCanvasElement,
  opts: {
    adj: PhotoAdjustments;
    rotation: number;
    flipH: boolean;
    flipV: boolean;
    cropId: CropPresetId;
    frame: FrameStyle;
    showOriginal?: boolean;
    maxDimension?: number;
  }
) {
  const { adj, rotation, flipH, flipV, cropId, frame, showOriginal, maxDimension } = opts;
  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  const normRot = ((rotation % 360) + 360) % 360;
  const isRotatedOdd = normRot === 90 || normRot === 270;

  // Dimensions after rotation before crop
  const rotW = isRotatedOdd ? img.naturalHeight : img.naturalWidth;
  const rotH = isRotatedOdd ? img.naturalWidth : img.naturalHeight;

  // Determine cropped dimensions based on chosen ratio
  const preset = CROP_PRESETS.find((c) => c.id === cropId);
  let targetW = rotW;
  let targetH = rotH;
  if (!showOriginal && preset?.ratio) {
    const currentRatio = rotW / Math.max(1, rotH);
    if (currentRatio > preset.ratio) {
      targetW = Math.round(rotH * preset.ratio);
      targetH = rotH;
    } else {
      targetW = rotW;
      targetH = Math.round(rotW / preset.ratio);
    }
  }

  // Scale down for real-time preview if maxDimension is given
  let scaleFactor = 1;
  if (maxDimension && Math.max(targetW, targetH) > maxDimension) {
    scaleFactor = maxDimension / Math.max(targetW, targetH);
  }

  const framePad = !showOriginal && frame !== 'none' ? Math.max(10, Math.round(Math.min(targetW, targetH) * scaleFactor * 0.035)) : 0;

  const drawW = Math.max(1, Math.round(targetW * scaleFactor));
  const drawH = Math.max(1, Math.round(targetH * scaleFactor));

  canvas.width = drawW + framePad * 2;
  canvas.height = drawH + framePad * 2;

  ctx.clearRect(0, 0, canvas.width, canvas.height);

  // Fill frame backdrop if chosen
  if (framePad > 0) {
    if (frame === 'white') ctx.fillStyle = '#f8fafc';
    else if (frame === 'dark') ctx.fillStyle = '#0f172a';
    else if (frame === 'gold') ctx.fillStyle = '#d97706';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
  }

  // Clip inner photo area so crop & frame border stay clean
  ctx.save();
  ctx.beginPath();
  ctx.rect(framePad, framePad, drawW, drawH);
  ctx.clip();

  // Move to center of inner photo rect
  ctx.translate(framePad + drawW / 2, framePad + drawH / 2);

  if (!showOriginal) {
    ctx.rotate((normRot * Math.PI) / 180);
    ctx.scale(flipH ? -1 : 1, flipV ? -1 : 1);

    const effectiveBrightness = Math.max(10, adj.brightness + adj.exposure);
    const scaledBlur = adj.blur * scaleFactor * (Math.max(rotW, rotH) / 900);
    ctx.filter = [
      `brightness(${effectiveBrightness}%)`,
      `contrast(${adj.contrast}%)`,
      `saturate(${adj.saturation}%)`,
      `hue-rotate(${adj.hue}deg)`,
      `grayscale(${adj.grayscale}%)`,
      `sepia(${adj.sepia}%)`,
      `blur(${Math.max(0, scaledBlur).toFixed(2)}px)`,
    ].join(' ');
  }

  const imgDrawW = img.naturalWidth * scaleFactor;
  const imgDrawH = img.naturalHeight * scaleFactor;
  ctx.drawImage(img, -imgDrawW / 2, -imgDrawH / 2, imgDrawW, imgDrawH);
  ctx.restore();

  if (!showOriginal) {
    // Bake Warmth (amber/blue color temperature wash) cleanly onto inner photo rect
    if (adj.warmth !== 0) {
      ctx.save();
      ctx.beginPath();
      ctx.rect(framePad, framePad, drawW, drawH);
      ctx.clip();
      const alpha = Math.min(0.38, Math.abs(adj.warmth) / 240);
      ctx.globalCompositeOperation = adj.warmth > 0 ? 'soft-light' : 'color';
      ctx.fillStyle = adj.warmth > 0 ? `rgba(255, 162, 58, ${alpha})` : `rgba(74, 158, 255, ${alpha})`;
      ctx.fillRect(framePad, framePad, drawW, drawH);
      ctx.restore();
    }

    // Bake Tint (green <-> magenta color balance)
    if (adj.tint !== 0) {
      ctx.save();
      ctx.beginPath();
      ctx.rect(framePad, framePad, drawW, drawH);
      ctx.clip();
      const alpha = Math.min(0.28, Math.abs(adj.tint) / 220);
      ctx.globalCompositeOperation = 'soft-light';
      ctx.fillStyle = adj.tint > 0 ? `rgba(232, 74, 188, ${alpha})` : `rgba(52, 211, 128, ${alpha})`;
      ctx.fillRect(framePad, framePad, drawW, drawH);
      ctx.restore();
    }

    // Bake Darkroom Radial Vignette
    if (adj.vignette > 0) {
      ctx.save();
      ctx.beginPath();
      ctx.rect(framePad, framePad, drawW, drawH);
      ctx.clip();
      const cx = framePad + drawW / 2;
      const cy = framePad + drawH / 2;
      const outerR = Math.hypot(drawW / 2, drawH / 2);
      const innerR = outerR * 0.38;
      const grad = ctx.createRadialGradient(cx, cy, innerR, cx, cy, outerR);
      grad.addColorStop(0, 'rgba(0,0,0,0)');
      grad.addColorStop(1, `rgba(0,0,0,${Math.min(0.85, adj.vignette / 110)})`);
      ctx.fillStyle = grad;
      ctx.fillRect(framePad, framePad, drawW, drawH);
      ctx.restore();
    }
  }
}

export const PhotoStudioModal: React.FC<PhotoStudioModalProps> = ({
  isOpen,
  onClose,
  currentProject,
  svgRef,
  onAddAsImageLayer,
  onApplyAsBackground,
}) => {
  const { lang } = useLanguage();
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const previewCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const loadedImageRef = useRef<HTMLImageElement | null>(null);

  const [photoSrc, setPhotoSrc] = useState<string | null>(null);
  const [photoName, setPhotoName] = useState<string>('edited-photo');
  const [activeTab, setActiveTab] = useState<StudioTab>('adjust');
  const [activePresetId, setActivePresetId] = useState<string>('original');
  const [adj, setAdj] = useState<PhotoAdjustments>(DEFAULT_ADJUSTMENTS);
  const [rotation, setRotation] = useState<number>(0);
  const [flipH, setFlipH] = useState<boolean>(false);
  const [flipV, setFlipV] = useState<boolean>(false);
  const [cropId, setCropId] = useState<CropPresetId>('original');
  const [frame, setFrame] = useState<FrameStyle>('none');
  const [exportFormat, setExportFormat] = useState<'png' | 'jpeg'>('png');
  const [showOriginal, setShowOriginal] = useState<boolean>(false);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [imageDimensions, setImageDimensions] = useState<{ w: number; h: number } | null>(null);

  const redrawPreview = useCallback(() => {
    const img = loadedImageRef.current;
    const canvas = previewCanvasRef.current;
    if (!img || !canvas) return;
    renderPhotoToCanvas(img, canvas, {
      adj,
      rotation,
      flipH,
      flipV,
      cropId,
      frame,
      showOriginal,
      maxDimension: 1100,
    });
  }, [adj, rotation, flipH, flipV, cropId, frame, showOriginal]);

  useEffect(() => {
    if (!photoSrc) return;
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => {
      loadedImageRef.current = img;
      setImageDimensions({ w: img.naturalWidth, h: img.naturalHeight });
      setErrorMsg(null);
      redrawPreview();
    };
    img.onerror = () => {
      setErrorMsg(
        pickText(lang, {
          en: 'Could not read image file. Please select a PNG, JPG, or WebP photo.',
          hi: 'इमेज पढ़ी नहीं जा सकी। कृपया PNG, JPG या WebP फ़ोटो चुनें।',
          bn: 'ছবিটি লোড করা যায়নি। অনুগ্রহ করে PNG, JPG বা WebP ছবি নির্বাচন করুন।',
        })
      );
    };
    img.src = photoSrc;
  }, [photoSrc, lang]);

  useEffect(() => {
    redrawPreview();
  }, [redrawPreview]);

  if (!isOpen) return null;

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setErrorMsg(null);
    setStatusMsg(null);
    setPhotoName(file.name.replace(/\.[^.]+$/, '') || 'edited-photo');

    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setAdj(DEFAULT_ADJUSTMENTS);
        setActivePresetId('original');
        setRotation(0);
        setFlipH(false);
        setFlipV(false);
        setCropId('original');
        setFrame('none');
        setPhotoSrc(reader.result);
      }
    };
    reader.readAsDataURL(file);
    e.target.value = '';
  };

  const handleLoadActiveCanvas = () => {
    if (!svgRef.current) return;
    setErrorMsg(null);
    const clone = svgRef.current.cloneNode(true) as SVGSVGElement;
    clone.querySelectorAll('[stroke-dasharray="4 3"]').forEach((el) => el.parentElement?.remove());
    clone.querySelectorAll('foreignObject').forEach((el) => el.remove());
    clone.setAttribute('width', `${currentProject.width}`);
    clone.setAttribute('height', `${currentProject.height}`);
    const svgStr = new XMLSerializer().serializeToString(clone);
    const blob = new Blob([svgStr], { type: 'image/svg+xml;charset=utf-8' });
    const url = URL.createObjectURL(blob);

    const img = new Image();
    img.onload = () => {
      const c = document.createElement('canvas');
      c.width = currentProject.width;
      c.height = currentProject.height;
      const ctx = c.getContext('2d');
      if (ctx) {
        ctx.drawImage(img, 0, 0, c.width, c.height);
        setPhotoName(currentProject.title || 'bharat-canvas');
        setAdj(DEFAULT_ADJUSTMENTS);
        setActivePresetId('original');
        setRotation(0);
        setFlipH(false);
        setFlipV(false);
        setCropId('original');
        setFrame('none');
        setPhotoSrc(c.toDataURL('image/png'));
      }
      URL.revokeObjectURL(url);
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
      setErrorMsg(
        pickText(lang, {
          en: 'Canvas has external images. Try uploading a photo directly.',
          hi: 'कैनवास में बाहरी इमेज है। कृपया सीधे फ़ोटो अपलोड करें।',
          bn: 'ক্যানভাসে বাইরের ছবি থাকায় সরাসরি আপলোড করে এডিট করুন।',
        })
      );
    };
    img.src = url;
  };

  const handleResetAll = () => {
    setAdj(DEFAULT_ADJUSTMENTS);
    setActivePresetId('original');
    setRotation(0);
    setFlipH(false);
    setFlipV(false);
    setCropId('original');
    setFrame('none');
    setShowOriginal(false);
    setStatusMsg(null);
  };

  const applyPreset = (preset: FilterPreset) => {
    setActivePresetId(preset.id);
    setAdj({ ...DEFAULT_ADJUSTMENTS, ...preset.values });
  };

  const updateSlider = (key: keyof PhotoAdjustments, value: number) => {
    setActivePresetId('custom');
    setAdj((prev) => ({ ...prev, [key]: value }));
  };

  const buildFullResDataUrl = (fmt: 'png' | 'jpeg'): string | null => {
    const img = loadedImageRef.current;
    if (!img) {
      setErrorMsg(
        pickText(lang, {
          en: 'Please upload a photo or load the canvas first.',
          hi: 'कृपया पहले फ़ोटो अपलोड करें या कैनवास लोड करें।',
          bn: 'অনুগ্রহ করে প্রথমে একটি ছবি আপলোড করুন বা ক্যানভাস লোড করুন।',
        })
      );
      return null;
    }
    const out = document.createElement('canvas');
    renderPhotoToCanvas(img, out, {
      adj,
      rotation,
      flipH,
      flipV,
      cropId,
      frame,
      showOriginal: false,
    });
    return fmt === 'jpeg' ? out.toDataURL('image/jpeg', 0.94) : out.toDataURL('image/png');
  };

  const handleDownload = () => {
    const dataUrl = buildFullResDataUrl(exportFormat);
    if (!dataUrl) return;
    const ext = exportFormat === 'jpeg' ? 'jpg' : 'png';
    const link = document.createElement('a');
    link.download = `${photoName || 'edited-photo'}.${ext}`;
    link.href = dataUrl;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    setStatusMsg(
      pickText(lang, {
        en: `Edited ${ext.toUpperCase()} downloaded in full resolution!`,
        hi: `फ़ुल रेज़ोल्यूशन ${ext.toUpperCase()} डाउनलोड हो गया!`,
        bn: `সম্পূর্ণ রেজোলিউশনে ${ext.toUpperCase()} ডাউনলোড হয়েছে!`,
      })
    );
  };

  const handleAddToCanvas = () => {
    const dataUrl = buildFullResDataUrl('png');
    if (!dataUrl) return;
    onAddAsImageLayer(dataUrl, `${photoName || 'Photo'} (Edited)`);
    onClose();
  };

  const handleSetAsBackground = () => {
    const dataUrl = buildFullResDataUrl('png');
    if (!dataUrl) return;
    onApplyAsBackground(dataUrl);
    onClose();
  };

  const sliderConfigs: {
    key: keyof PhotoAdjustments;
    label: { en: string; hi: string; bn: string };
    min: number;
    max: number;
    step?: number;
    unit: string;
    group: 'light' | 'color' | 'fx';
  }[] = [
    { key: 'exposure', label: { en: 'Exposure', hi: 'एक्सपोज़र', bn: 'এক্সপোজার' }, min: -50, max: 50, unit: '', group: 'light' },
    { key: 'brightness', label: { en: 'Brightness', hi: 'ब्राइटनेस', bn: 'ব্রাইটনেস' }, min: 20, max: 200, unit: '%', group: 'light' },
    { key: 'contrast', label: { en: 'Contrast', hi: 'कंट्रास्ट', bn: 'কনট্রাস্ট' }, min: 20, max: 200, unit: '%', group: 'light' },
    { key: 'saturation', label: { en: 'Saturation', hi: 'सैचुरेशन', bn: 'স্যাচুরেশন' }, min: 0, max: 200, unit: '%', group: 'color' },
    { key: 'warmth', label: { en: 'Warmth (Temp)', hi: 'वॉर्मथ (तापमान)', bn: 'ওয়ার্মথ (উষ্ণতা)' }, min: -100, max: 100, unit: '', group: 'color' },
    { key: 'tint', label: { en: 'Tint Balance', hi: 'टिंट बैलेंस', bn: 'টিন্ট ব্যালেন্স' }, min: -50, max: 50, unit: '', group: 'color' },
    { key: 'hue', label: { en: 'Hue Shift', hi: 'ह्यू शिफ़्ट', bn: 'হিউ শিফট' }, min: -180, max: 180, unit: '°', group: 'color' },
    { key: 'vignette', label: { en: 'Vignette', hi: 'विग्नेट', bn: 'ভিগনেট' }, min: 0, max: 100, unit: '%', group: 'fx' },
    { key: 'grayscale', label: { en: 'Grayscale', hi: 'ग्रेस्केल', bn: 'গ্রেস্কেল (B&W)' }, min: 0, max: 100, unit: '%', group: 'fx' },
    { key: 'sepia', label: { en: 'Sepia Tone', hi: 'सेपिया टोन', bn: 'সেপিয়া টোন' }, min: 0, max: 100, unit: '%', group: 'fx' },
    { key: 'blur', label: { en: 'Soft Blur', hi: 'सॉफ़्ट ब्लर', bn: 'ব্লার' }, min: 0, max: 8, step: 0.1, unit: 'px', group: 'fx' },
  ];

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-2 sm:p-4 bg-black/85 backdrop-blur-md animate-in fade-in duration-200">
      <div className="bg-slate-900 border border-slate-800 rounded-2xl w-full max-w-6xl max-h-[94vh] flex flex-col shadow-2xl overflow-hidden">
        {/* Top Studio Bar */}
        <div className="flex items-center justify-between px-4 sm:px-6 py-3.5 border-b border-slate-800 bg-slate-950/90 gap-3 shrink-0">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-9 h-9 rounded-xl bg-gradient-to-tr from-amber-500 to-rose-500 flex items-center justify-center text-slate-950 shadow-md shadow-amber-500/20 shrink-0">
              <SlidersHorizontal className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <h2 className="text-sm sm:text-base font-bold text-white flex items-center gap-2 truncate">
                <span>
                  {pickText(lang, {
                    en: 'MPR Photo Studio Editor',
                    hi: 'एमपीआर फ़ोटो स्टूडियो एडिटर',
                    bn: 'এম্পিয়ার ফটো স্টুডিও এডিটর',
                  })}
                </span>
                <span className="hidden sm:inline-block text-[10px] font-bold px-2 py-0.5 rounded bg-amber-500/15 text-amber-300 border border-amber-500/30">
                  PRO COLOR & RETOUCH
                </span>
              </h2>
              <p className="text-[11px] text-slate-400 truncate">
                {imageDimensions
                  ? `${photoName} · ${imageDimensions.w} × ${imageDimensions.h} px`
                  : pickText(lang, {
                      en: 'Brightness · Contrast · Warmth · Filters · Crop · Transform',
                      hi: 'ब्राइटनेस · कंट्रास्ट · वॉर्मथ · फ़िल्टर · क्रॉप · रोटेट',
                      bn: 'ব্রাইটনেস · কনট্রাস্ট · ওয়ার্মথ · ফিল্টার · ক্রপ · রোটেট',
                    })}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={handleLoadActiveCanvas}
              className="hidden sm:flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-slate-900 border border-slate-700 hover:border-amber-400 text-xs font-semibold text-slate-200 hover:text-amber-300 transition-colors cursor-pointer"
            >
              <Layers className="w-3.5 h-3.5 text-amber-400" />
              <span>
                {pickText(lang, {
                  en: 'Edit Canvas',
                  hi: 'कैनवास एडिट करें',
                  bn: 'ক্যানভাস এডিট',
                })}
              </span>
            </button>
            <button
              type="button"
              onClick={onClose}
              className="p-2 hover:bg-slate-800 rounded-xl text-slate-400 hover:text-white transition-colors cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Hidden file input */}
        <input
          ref={fileInputRef}
          type="file"
          accept="image/*"
          onChange={handleFileUpload}
          className="hidden"
        />

        {/* Workspace Split */}
        <div className="flex-1 flex flex-col lg:flex-row overflow-y-auto lg:overflow-hidden">
          {/* Left Stage: Photo Canvas Preview + Quick Transform Strip */}
          <div className="flex-1 bg-slate-950 flex flex-col min-h-[280px] sm:min-h-[360px] lg:min-h-0 border-b lg:border-b-0 lg:border-r border-slate-800">
            {/* Quick Transform Toolbar */}
            <div className="flex items-center justify-between gap-2 px-4 py-2.5 border-b border-slate-800/80 bg-slate-900/60 flex-wrap">
              <div className="flex items-center gap-1.5 flex-wrap">
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  className="px-2.5 py-1.5 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 text-xs font-bold flex items-center gap-1.5 transition-colors cursor-pointer"
                >
                  <Upload className="w-3.5 h-3.5" />
                  <span>
                    {pickText(lang, {
                      en: photoSrc ? 'Change Photo' : 'Select Photo',
                      hi: photoSrc ? 'फ़ोटो बदलें' : 'फ़ोटो चुनें',
                      bn: photoSrc ? 'ছবি বদলান' : 'ছবি সিলেক্ট করুন',
                    })}
                  </span>
                </button>
                <button
                  type="button"
                  onClick={handleLoadActiveCanvas}
                  className="sm:hidden px-2.5 py-1.5 rounded-lg bg-slate-800 border border-slate-700 text-slate-200 text-xs font-semibold flex items-center gap-1 cursor-pointer"
                >
                  <Layers className="w-3.5 h-3.5 text-amber-400" />
                  <span>Canvas</span>
                </button>
              </div>

              {photoSrc && (
                <div className="flex items-center gap-1 flex-wrap">
                  <button
                    type="button"
                    onClick={() => setRotation((r) => r - 90)}
                    title="Rotate Left 90°"
                    className="p-1.5 rounded-lg bg-slate-900 border border-slate-800 hover:border-slate-600 text-slate-300 hover:text-white cursor-pointer"
                  >
                    <RotateCcw className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => setRotation((r) => r + 90)}
                    title="Rotate Right 90°"
                    className="p-1.5 rounded-lg bg-slate-900 border border-slate-800 hover:border-slate-600 text-slate-300 hover:text-white cursor-pointer"
                  >
                    <RotateCw className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => setFlipH((v) => !v)}
                    title="Flip Horizontal"
                    className={`p-1.5 rounded-lg border cursor-pointer ${
                      flipH
                        ? 'bg-amber-500/20 border-amber-500/60 text-amber-300'
                        : 'bg-slate-900 border-slate-800 hover:border-slate-600 text-slate-300'
                    }`}
                  >
                    <FlipHorizontal2 className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => setFlipV((v) => !v)}
                    title="Flip Vertical"
                    className={`p-1.5 rounded-lg border cursor-pointer ${
                      flipV
                        ? 'bg-amber-500/20 border-amber-500/60 text-amber-300'
                        : 'bg-slate-900 border-slate-800 hover:border-slate-600 text-slate-300'
                    }`}
                  >
                    <FlipVertical2 className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    onMouseDown={() => setShowOriginal(true)}
                    onMouseUp={() => setShowOriginal(false)}
                    onMouseLeave={() => setShowOriginal(false)}
                    onTouchStart={() => setShowOriginal(true)}
                    onTouchEnd={() => setShowOriginal(false)}
                    onClick={() => setShowOriginal((v) => !v)}
                    className={`px-2.5 py-1.5 rounded-lg border text-[11px] font-bold flex items-center gap-1 cursor-pointer ${
                      showOriginal
                        ? 'bg-sky-500 text-slate-950 border-sky-400'
                        : 'bg-slate-900 border-slate-800 text-slate-300 hover:text-white'
                    }`}
                  >
                    <Eye className="w-3.5 h-3.5" />
                    <span>{showOriginal ? 'Original' : 'Compare'}</span>
                  </button>
                  <button
                    type="button"
                    onClick={handleResetAll}
                    title="Reset All Edits"
                    className="px-2.5 py-1.5 rounded-lg bg-slate-900 border border-slate-800 hover:border-rose-500/50 text-[11px] font-semibold text-slate-300 hover:text-rose-300 flex items-center gap-1 cursor-pointer"
                  >
                    <RefreshCw className="w-3.5 h-3.5" />
                    <span>Reset</span>
                  </button>
                </div>
              )}
            </div>

            {/* Canvas Viewport */}
            <div
              className="flex-1 p-4 flex items-center justify-center overflow-hidden relative"
              style={{
                backgroundImage:
                  'radial-gradient(circle at 1px 1px, rgba(148,163,184,0.12) 1px, transparent 0)',
                backgroundSize: '18px 18px',
              }}
            >
              {photoSrc ? (
                <div className="relative flex items-center justify-center max-w-full max-h-full">
                  <canvas
                    ref={previewCanvasRef}
                    className="max-w-full max-h-[42vh] lg:max-h-[62vh] object-contain rounded-lg shadow-2xl border border-slate-800"
                  />
                  {showOriginal && (
                    <span className="absolute top-2.5 left-2.5 px-2.5 py-1 rounded-md bg-sky-500 text-slate-950 text-[11px] font-extrabold shadow">
                      ORIGINAL
                    </span>
                  )}
                </div>
              ) : (
                <div className="text-center max-w-sm space-y-4 p-6 rounded-2xl border border-dashed border-slate-700 bg-slate-900/50">
                  <div className="w-14 h-14 mx-auto rounded-2xl bg-amber-500/10 border border-amber-500/30 flex items-center justify-center text-amber-400">
                    <ImagePlus className="w-7 h-7" />
                  </div>
                  <div className="space-y-1">
                    <p className="text-sm font-bold text-white">
                      {pickText(lang, {
                        en: 'Upload a Photo to Start Editing',
                        hi: 'एडिटिंग शुरू करने के लिए फ़ोटो अपलोड करें',
                        bn: 'এডিট শুরু করতে একটি ছবি আপলোড করুন',
                      })}
                    </p>
                    <p className="text-xs text-slate-400">
                      {pickText(lang, {
                        en: 'Adjust Brightness, Contrast, Saturation, Warmth, Vignette, Filters, Rotate & Crop in 100% full resolution.',
                        hi: 'ब्राइटनेस, कंट्रास्ट, सैचुरेशन, वॉर्मथ, विग्नेट, फ़िल्टर, रोटेट व क्रॉप फ़ुल क्वालिटी में करें।',
                        bn: 'ব্রাইটনেস, কনট্রাস্ট, স্যাচুরেশন, ওয়ার্মথ, ভিগনেট, ফিল্টার, রোটেট ও ক্রপ সব ফ্রি এবং ফুল কোয়ালিটিতে করুন।',
                      })}
                    </p>
                  </div>
                  <div className="flex flex-col sm:flex-row gap-2 justify-center">
                    <button
                      type="button"
                      onClick={() => fileInputRef.current?.click()}
                      className="px-4 py-2.5 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 text-xs font-bold flex items-center justify-center gap-2 cursor-pointer"
                    >
                      <Upload className="w-4 h-4" />
                      <span>
                        {pickText(lang, {
                          en: 'Select Photo',
                          hi: 'फ़ोटो चुनें',
                          bn: 'ছবি সিলেক্ট করুন',
                        })}
                      </span>
                    </button>
                    <button
                      type="button"
                      onClick={handleLoadActiveCanvas}
                      className="px-4 py-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-700 text-xs font-semibold flex items-center justify-center gap-2 cursor-pointer"
                    >
                      <Layers className="w-4 h-4 text-amber-400" />
                      <span>
                        {pickText(lang, {
                          en: 'Use Active Design',
                          hi: 'कैनवास लोड करें',
                          bn: 'ডিজাইন ক্যানভাস নিন',
                        })}
                      </span>
                    </button>
                  </div>
                </div>
              )}
            </div>
          </div>

          {/* Right Panel: Adobe-style Adjustment Tabs */}
          <div className="w-full lg:w-[370px] bg-slate-900 flex flex-col lg:overflow-hidden shrink-0">
            {/* Sub-Tabs */}
            <div className="grid grid-cols-3 border-b border-slate-800 bg-slate-950/60 p-1.5 gap-1 shrink-0">
              <button
                type="button"
                onClick={() => setActiveTab('adjust')}
                className={`py-2 px-2 rounded-xl text-xs font-bold flex items-center justify-center gap-1.5 transition-colors cursor-pointer ${
                  activeTab === 'adjust'
                    ? 'bg-amber-500 text-slate-950'
                    : 'text-slate-400 hover:text-white hover:bg-slate-800/60'
                }`}
              >
                <SlidersHorizontal className="w-3.5 h-3.5" />
                <span>
                  {pickText(lang, { en: 'Adjust', hi: 'एडजस्ट', bn: 'অ্যাডজাস্ট' })}
                </span>
              </button>
              <button
                type="button"
                onClick={() => setActiveTab('presets')}
                className={`py-2 px-2 rounded-xl text-xs font-bold flex items-center justify-center gap-1.5 transition-colors cursor-pointer ${
                  activeTab === 'presets'
                    ? 'bg-amber-500 text-slate-950'
                    : 'text-slate-400 hover:text-white hover:bg-slate-800/60'
                }`}
              >
                <Sparkles className="w-3.5 h-3.5" />
                <span>
                  {pickText(lang, { en: 'Filters', hi: 'फ़िल्टर', bn: 'ফিল্টার' })}
                </span>
              </button>
              <button
                type="button"
                onClick={() => setActiveTab('crop')}
                className={`py-2 px-2 rounded-xl text-xs font-bold flex items-center justify-center gap-1.5 transition-colors cursor-pointer ${
                  activeTab === 'crop'
                    ? 'bg-amber-500 text-slate-950'
                    : 'text-slate-400 hover:text-white hover:bg-slate-800/60'
                }`}
              >
                <Crop className="w-3.5 h-3.5" />
                <span>
                  {pickText(lang, { en: 'Crop & Frame', hi: 'क्रॉप व फ़्रेम', bn: 'ক্রপ ও ফ্রেম' })}
                </span>
              </button>
            </div>

            {/* Scrollable Tool Content */}
            <div className="p-4 space-y-4 lg:overflow-y-auto flex-1">
              {activeTab === 'adjust' && (
                <div className="space-y-4">
                  {(
                    [
                      { id: 'light', title: { en: 'Light & Exposure', hi: 'लाइट व एक्सपोज़र', bn: 'আলো ও এক্সপোজার' } },
                      { id: 'color', title: { en: 'Color Grading', hi: 'कलर ग्रेडिंग', bn: 'কালার গ্রেডিং' } },
                      { id: 'fx', title: { en: 'Tone & Effects', hi: 'टोन व इफ़ेक्ट्स', bn: 'টোন ও ইফেক্ট' } },
                    ] as const
                  ).map((section) => (
                    <div key={section.id} className="p-3.5 rounded-2xl bg-slate-950/70 border border-slate-800 space-y-3">
                      <div className="text-[11px] font-extrabold uppercase tracking-wider text-amber-400">
                        {pickText(lang, section.title)}
                      </div>
                      {sliderConfigs
                        .filter((s) => s.group === section.id)
                        .map((item) => {
                          const val = adj[item.key];
                          const def = DEFAULT_ADJUSTMENTS[item.key];
                          const changed = val !== def;
                          return (
                            <div key={item.key} className="space-y-1">
                              <div className="flex items-center justify-between text-xs">
                                <button
                                  type="button"
                                  onClick={() => updateSlider(item.key, def)}
                                  title="Double-click or tap to reset slider"
                                  className="text-slate-200 font-medium hover:text-amber-300 cursor-pointer"
                                >
                                  {pickText(lang, item.label)}
                                </button>
                                <span
                                  className={`font-mono text-[11px] font-bold ${
                                    changed ? 'text-amber-400' : 'text-slate-400'
                                  }`}
                                >
                                  {val > 0 && item.min < 0 ? `+${val}` : val}
                                  {item.unit}
                                </span>
                              </div>
                              <input
                                type="range"
                                min={item.min}
                                max={item.max}
                                step={item.step ?? 1}
                                value={val}
                                onChange={(e) => updateSlider(item.key, Number(e.target.value))}
                                className="w-full accent-amber-400 cursor-pointer h-1.5 bg-slate-800 rounded-lg"
                              />
                            </div>
                          );
                        })}
                    </div>
                  ))}
                </div>
              )}

              {activeTab === 'presets' && (
                <div className="grid grid-cols-2 gap-2.5">
                  {PHOTO_PRESETS.map((preset) => {
                    const active = activePresetId === preset.id;
                    return (
                      <button
                        key={preset.id}
                        type="button"
                        onClick={() => applyPreset(preset)}
                        className={`p-3 rounded-xl border text-left transition-all cursor-pointer ${
                          active
                            ? 'bg-amber-500/15 border-amber-400 text-amber-200 shadow-md shadow-amber-500/10'
                            : 'bg-slate-950 border-slate-800 hover:border-slate-700 text-slate-300'
                        }`}
                      >
                        <div className={`h-8 w-full rounded-lg bg-gradient-to-r ${preset.swatch} mb-2 border border-white/10`} />
                        <div className="text-xs font-bold flex items-center justify-between">
                          <span>{pickText(lang, preset.label)}</span>
                          {active && <Check className="w-3.5 h-3.5 text-amber-400" />}
                        </div>
                      </button>
                    );
                  })}
                </div>
              )}

              {activeTab === 'crop' && (
                <div className="space-y-4">
                  <div className="p-3.5 rounded-2xl bg-slate-950/70 border border-slate-800 space-y-2.5">
                    <div className="text-[11px] font-extrabold uppercase tracking-wider text-amber-400">
                      {pickText(lang, {
                        en: 'Aspect Ratio Crop',
                        hi: 'आस्पेक्ट रेशियो क्रॉप',
                        bn: 'ক্রপ রেশিও নির্বাচন',
                      })}
                    </div>
                    <div className="grid grid-cols-2 gap-2">
                      {CROP_PRESETS.map((c) => (
                        <button
                          key={c.id}
                          type="button"
                          onClick={() => setCropId(c.id)}
                          className={`py-2 px-3 rounded-xl border text-xs font-semibold transition-colors cursor-pointer ${
                            cropId === c.id
                              ? 'bg-amber-500 text-slate-950 border-amber-400 font-bold'
                              : 'bg-slate-900 border-slate-800 text-slate-300 hover:border-slate-700'
                          }`}
                        >
                          {c.label}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div className="p-3.5 rounded-2xl bg-slate-950/70 border border-slate-800 space-y-2.5">
                    <div className="text-[11px] font-extrabold uppercase tracking-wider text-amber-400">
                      {pickText(lang, {
                        en: 'Studio Frame Border',
                        hi: 'फ़ोटो फ़्रेम बॉर्डर',
                        bn: 'ছবির বর্ডার ফ্রেম',
                      })}
                    </div>
                    <div className="grid grid-cols-2 gap-2">
                      {(
                        [
                          { id: 'none', label: { en: 'No Border', hi: 'कोई बॉर्डर नहीं', bn: 'বর্ডার নেই' } },
                          { id: 'white', label: { en: 'Clean White', hi: 'सफ़ेद बॉर्डर', bn: 'সাদা বর্ডার' } },
                          { id: 'dark', label: { en: 'Dark Matte', hi: 'डार्क मैट', bn: 'ডার্ক ম্যাট' } },
                          { id: 'gold', label: { en: 'Royal Gold', hi: 'रॉयल गोल्ड', bn: 'গোল্ড ফ্রেম' } },
                        ] as const
                      ).map((f) => (
                        <button
                          key={f.id}
                          type="button"
                          onClick={() => setFrame(f.id)}
                          className={`py-2 px-3 rounded-xl border text-xs font-semibold transition-colors cursor-pointer ${
                            frame === f.id
                              ? 'bg-amber-500/20 border-amber-400 text-amber-200 font-bold'
                              : 'bg-slate-900 border-slate-800 text-slate-300 hover:border-slate-700'
                          }`}
                        >
                          {pickText(lang, f.label)}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div className="p-3.5 rounded-2xl bg-slate-950/70 border border-slate-800 space-y-2">
                    <div className="text-[11px] font-extrabold uppercase tracking-wider text-amber-400">
                      {pickText(lang, {
                        en: 'Download Format',
                        hi: 'डाउनलोड फ़ॉर्मेट',
                        bn: 'ডাউনলোড ফরম্যাট',
                      })}
                    </div>
                    <div className="grid grid-cols-2 gap-2">
                      <button
                        type="button"
                        onClick={() => setExportFormat('png')}
                        className={`py-2 px-3 rounded-xl border text-xs font-bold cursor-pointer ${
                          exportFormat === 'png'
                            ? 'bg-amber-500 text-slate-950 border-amber-400'
                            : 'bg-slate-900 border-slate-800 text-slate-300'
                        }`}
                      >
                        PNG (Lossless)
                      </button>
                      <button
                        type="button"
                        onClick={() => setExportFormat('jpeg')}
                        className={`py-2 px-3 rounded-xl border text-xs font-bold cursor-pointer ${
                          exportFormat === 'jpeg'
                            ? 'bg-amber-500 text-slate-950 border-amber-400'
                            : 'bg-slate-900 border-slate-800 text-slate-300'
                        }`}
                      >
                        JPG (Compact)
                      </button>
                    </div>
                  </div>
                </div>
              )}

              {errorMsg && (
                <div className="p-2.5 rounded-xl bg-rose-500/15 border border-rose-500/40 text-[11px] text-rose-200">
                  {errorMsg}
                </div>
              )}
              {statusMsg && (
                <div className="p-2.5 rounded-xl bg-emerald-500/15 border border-emerald-500/40 text-[11px] text-emerald-200">
                  {statusMsg}
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Footer Action Bar */}
        <div className="flex flex-wrap items-center justify-between gap-2 px-4 sm:px-6 py-3.5 border-t border-slate-800 bg-slate-950/90 shrink-0">
          <div className="flex items-center gap-2 flex-wrap">
            <button
              type="button"
              onClick={handleAddToCanvas}
              disabled={!photoSrc}
              className="px-3.5 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 disabled:opacity-40 text-slate-100 border border-slate-700 text-xs font-semibold flex items-center gap-1.5 cursor-pointer"
            >
              <Layers className="w-3.5 h-3.5 text-amber-400" />
              <span>
                {pickText(lang, {
                  en: 'Add to Canvas',
                  hi: 'कैनवास में जोड़ें',
                  bn: 'ক্যানভাসে যোগ করুন',
                })}
              </span>
            </button>
            <button
              type="button"
              onClick={handleSetAsBackground}
              disabled={!photoSrc}
              className="px-3.5 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 disabled:opacity-40 text-slate-100 border border-slate-700 text-xs font-semibold flex items-center gap-1.5 cursor-pointer"
            >
              <ImagePlus className="w-3.5 h-3.5 text-emerald-400" />
              <span>
                {pickText(lang, {
                  en: 'Set Backdrop',
                  hi: 'बैकग्राउंड बनाएँ',
                  bn: 'ব্যাকগ্রাউন্ড করুন',
                })}
              </span>
            </button>
          </div>

          <div className="flex items-center gap-2 ml-auto">
            <button
              type="button"
              onClick={onClose}
              className="px-3.5 py-2 rounded-xl hover:bg-slate-800 text-slate-400 hover:text-white text-xs font-medium cursor-pointer"
            >
              {pickText(lang, { en: 'Close', hi: 'बंद करें', bn: 'বন্ধ' })}
            </button>
            <button
              type="button"
              onClick={handleDownload}
              disabled={!photoSrc}
              className="px-4 py-2 rounded-xl bg-gradient-to-r from-amber-400 to-amber-500 hover:from-amber-300 hover:to-amber-400 disabled:opacity-40 text-slate-950 text-xs font-bold flex items-center gap-1.5 shadow-md shadow-amber-500/20 cursor-pointer"
            >
              <Download className="w-4 h-4" />
              <span>
                {pickText(lang, {
                  en: `Download ${exportFormat === 'jpeg' ? 'JPG' : 'PNG'}`,
                  hi: `${exportFormat === 'jpeg' ? 'JPG' : 'PNG'} डाउनलोड करें`,
                  bn: `${exportFormat === 'jpeg' ? 'JPG' : 'PNG'} ডাউনলোড`,
                })}
              </span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
