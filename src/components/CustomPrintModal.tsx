import React, { useMemo, useRef, useState } from 'react';
import {
  X,
  Shirt,
  ShoppingBag,
  Sparkles,
  Wand2,
  Type,
  Upload,
  Layers,
  Download,
  RefreshCw,
  RotateCw,
  Trash2,
  Copy,
  Check,
  Plus,
  Minus,
  FlipHorizontal,
  Eye,
  EyeOff,
  CheckCircle2,
  Image as ImageIcon,
  Palette,
  Crosshair,
  Ruler,
} from 'lucide-react';
import {
  AiPrintDesignSuggestion,
  PrintCartItem,
  PrintDesignCategory,
  PrintDesignLayer,
  PrintFrameStyle,
  PrintMotifStyle,
  PrintOrderReceipt,
  PrintPatternStyle,
  PrintProduct,
  PrintSide,
  ProductColorOption,
} from '../types/print';
import {
  CURATED_PRINT_DESIGNS,
  PRINT_PRODUCTS,
  buildVectorPrintStampSvg,
  generateUnlimitedDesignBatch,
} from '../data/printCatalog';
import { PrintProductMockup } from './PrintProductMockup';
import {
  buildProductBaseSvgString,
  exportPrintReadyPng,
  exportProductMockupPng,
} from '../utils/printExport';
import { useLanguage, pickText } from '../i18n/LanguageContext';
import { authFetch } from '../utils/authFetch';
import { useSubscription } from '../contexts/SubscriptionContext';
import { reportSecurityAlert, sanitizeUploadedSvg } from '../utils/securityShield';

interface CustomPrintModalProps {
  isOpen: boolean;
  onClose: () => void;
  mainCanvasSvgRef?: React.RefObject<SVGSVGElement | null>;
  mainProjectTitle?: string;
}

const PRINT_CART_KEY = 'mpr_print_cart_v1';
const PRINT_ORDERS_KEY = 'mpr_print_orders_v1';

const DESIGN_CATEGORIES: Array<{
  id: PrintDesignCategory;
  label: { en: string; hi: string; bn: string };
}> = [
  { id: 'all', label: { en: 'All Styles', hi: 'सभी डिज़ाइन', bn: 'সব ডিজাইন' } },
  { id: 'streetwear', label: { en: 'Streetwear', hi: 'स्ट्रीटवियर', bn: 'স্ট্রিটওয়্যার' } },
  { id: 'bengali', label: { en: 'Bengali Art', hi: 'बंगाली कला', bn: 'বাংলা আর্ট' } },
  { id: 'couple', label: { en: 'Couple & Love', hi: 'कपल व गिफ्ट', bn: 'কাপল ও গিফট' } },
  { id: 'gaming', label: { en: 'Gaming & Cyber', hi: 'गेमिंग', bn: 'গেমিং' } },
  { id: 'festival', label: { en: 'Puja & Festival', hi: 'त्यौहार स्पेशल', bn: 'পূজা ও উৎসব' } },
  { id: 'business', label: { en: 'Shop & Staff', hi: 'शॉप व टीम', bn: 'দোকান ও টিম' } },
  { id: 'quotes', label: { en: 'Quotes', hi: 'मोटिवेशन', bn: 'উক্তি ও কোট' } },
];

const AI_PRINT_STYLES = [
  { id: 'vector', label: 'Vector T-Shirt Print', suffix: 'bold clean flat vector graphic illustration on solid dark background, screen print style, sharp edges' },
  { id: 'popart', label: 'Pop Art Vibrant', suffix: 'vibrant comic pop art illustration, crisp halftone print graphic, centered isolated emblem' },
  { id: 'minimal', label: 'Minimal Line Art', suffix: 'minimalist continuous single line art emblem, clean modern merch graphic, centered' },
  { id: 'watercolor', label: 'Watercolor Gift Art', suffix: 'aesthetic watercolor illustration, bright crisp gift mug art, isolated composition' },
  { id: 'vintage', label: 'Vintage Crest Stamp', suffix: 'retro vintage badge emblem illustration, classic streetwear print graphic' },
];

const FONT_OPTIONS = [
  { label: 'Outfit (Modern)', value: 'Outfit, sans-serif' },
  { label: 'Hind Siliguri (বাংলা)', value: "'Hind Siliguri', 'Noto Sans Bengali', sans-serif" },
  { label: 'Noto Bengali Bold', value: "'Noto Sans Bengali', sans-serif" },
  { label: 'Noto Hindi (हिन्दी)', value: "'Noto Sans Devanagari', sans-serif" },
  { label: 'Tiro Bangla (Classic)', value: "'Tiro Bangla', serif" },
  { label: 'Plus Jakarta Sans', value: "'Plus Jakarta Sans', sans-serif" },
];

const LAYER_COLOR_SWATCHES = [
  '#FFFFFF',
  '#0F172A',
  '#F59E0B',
  '#F43F5E',
  '#38BDF8',
  '#10B981',
  '#A855F7',
  '#FACC15',
];

function loadStoredCart(): PrintCartItem[] {
  try {
    const raw = localStorage.getItem(PRINT_CART_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export const CustomPrintModal: React.FC<CustomPrintModalProps> = ({
  isOpen,
  onClose,
  mainCanvasSvgRef,
  mainProjectTitle,
}) => {
  const { lang } = useLanguage();
  const { isPro } = useSubscription();

  // Top-level view & selected merch
  const [activeView, setActiveView] = useState<'designer' | 'catalog'>('designer');
  const [selectedProductId, setSelectedProductId] = useState<string>(PRINT_PRODUCTS[0].id);
  const selectedProduct: PrintProduct = useMemo(
    () => PRINT_PRODUCTS.find((p) => p.id === selectedProductId) || PRINT_PRODUCTS[0],
    [selectedProductId]
  );

  const [selectedColor, setSelectedColor] = useState<ProductColorOption>(PRINT_PRODUCTS[0].colors[0]);
  const [activeSide, setActiveSide] = useState<PrintSide>('front');
  const [selectedSizeOrModel, setSelectedSizeOrModel] = useState<string>(
    PRINT_PRODUCTS[0].sizes?.[2] || PRINT_PRODUCTS[0].models?.[0] || 'Standard'
  );
  const [customPhoneModel, setCustomPhoneModel] = useState('');
  const [customSizesByProduct, setCustomSizesByProduct] = useState<Record<string, string[]>>({});
  const [isAddingCustomSize, setIsAddingCustomSize] = useState(false);
  const [customSizeDraft, setCustomSizeDraft] = useState('');
  const [showSizeGuide, setShowSizeGuide] = useState(false);
  const [selectedFinish, setSelectedFinish] = useState<string>(
    PRINT_PRODUCTS[0].finishes?.[0] || 'Standard Print'
  );
  const [showPrintGuides, setShowPrintGuides] = useState(true);

  // Layers across front & back
  const [layers, setLayers] = useState<PrintDesignLayer[]>(() => [
    {
      id: 'starter-graphic',
      side: 'front',
      kind: 'graphic',
      label: CURATED_PRINT_DESIGNS[0].title,
      offsetX: 0,
      offsetY: -4,
      scale: 96,
      rotation: 0,
      opacity: 1,
      imageUrl: CURATED_PRINT_DESIGNS[0].svgDataUrl,
    },
  ]);
  const [selectedLayerId, setSelectedLayerId] = useState<string | null>('starter-graphic');

  // Toolbox tab
  const [toolTab, setToolTab] = useState<'generate' | 'unlimited' | 'text' | 'edit'>('generate');

  // Text-to-Design (Customer customizer) state
  const [customGenText, setCustomGenText] = useState('MPR HUB');
  const [customGenSubline, setCustomGenSubline] = useState('CUSTOM EDITION · INDIA');
  const [customGenBadge, setCustomGenBadge] = useState('LIMITED');
  const [customGenMotif, setCustomGenMotif] = useState<PrintMotifStyle>('tiger');
  const [customGenFrame, setCustomGenFrame] = useState<PrintFrameStyle>('crest');
  const [customGenPattern, setCustomGenPattern] = useState<PrintPatternStyle>('none');
  const [customGenPalette, setCustomGenPalette] = useState(0);

  // AI Print Pattern & Motif Suggestion state
  const [designSuggestLoading, setDesignSuggestLoading] = useState(false);
  const [designSuggestError, setDesignSuggestError] = useState<string | null>(null);
  const [suggestedPrintDesigns, setSuggestedPrintDesigns] = useState<AiPrintDesignSuggestion[]>([]);

  // AI Image-to-Print generator state
  const [aiPrompt, setAiPrompt] = useState('');
  const [aiStyleId, setAiStyleId] = useState(AI_PRINT_STYLES[0].id);
  const [aiLoading, setAiLoading] = useState(false);
  const [aiStatusText, setAiStatusText] = useState<string | null>(null);
  const [aiErrorText, setAiErrorText] = useState<string | null>(null);

  // Unlimited Designs browser state
  const [designCategory, setDesignCategory] = useState<PrintDesignCategory>('all');
  const [remixSeed, setRemixSeed] = useState(1);
  const [unlimitedKeyword, setUnlimitedKeyword] = useState('');

  // Quick text add input
  const [quickTextInput, setQuickTextInput] = useState('');

  // Cart & Checkout Drawer
  const [cart, setCart] = useState<PrintCartItem[]>(loadStoredCart);
  const [isCartOpen, setIsCartOpen] = useState(false);
  const [customerName, setCustomerName] = useState('');
  const [customerPhone, setCustomerPhone] = useState('');
  const [customerAddress, setCustomerAddress] = useState('');
  const [paymentMethod, setPaymentMethod] = useState<'upi' | 'cod'>('cod');
  const [orderReceipt, setOrderReceipt] = useState<PrintOrderReceipt | null>(null);
  const [copiedWhatsApp, setCopiedWhatsApp] = useState(false);
  const [exportBusy, setExportBusy] = useState(false);
  const [toastMsg, setToastMsg] = useState<string | null>(null);

  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const liveCustomStampSvgUrl = useMemo(() => {
    const svg = buildVectorPrintStampSvg({
      headline: customGenText || 'MPR CUSTOM',
      subline: customGenSubline || 'CUSTOM PRINT',
      badgeText: customGenBadge || '2026',
      motif: customGenMotif,
      paletteIndex: customGenPalette,
      frameStyle: customGenFrame,
      pattern: customGenPattern,
    });
    return svg;
  }, [
    customGenText,
    customGenSubline,
    customGenBadge,
    customGenMotif,
    customGenPalette,
    customGenFrame,
    customGenPattern,
  ]);

  const unlimitedGeneratedBatch = useMemo(
    () => generateUnlimitedDesignBatch(designCategory, remixSeed, unlimitedKeyword),
    [designCategory, remixSeed, unlimitedKeyword]
  );

  const filteredCuratedDesigns = useMemo(() => {
    const list =
      designCategory === 'all'
        ? CURATED_PRINT_DESIGNS
        : CURATED_PRINT_DESIGNS.filter((d) => d.category === designCategory);
    return [...unlimitedGeneratedBatch, ...list];
  }, [designCategory, unlimitedGeneratedBatch]);

  if (!isOpen) return null;

  const showToast = (msg: string) => {
    setToastMsg(msg);
    window.setTimeout(() => {
      setToastMsg((prev) => (prev === msg ? null : prev));
    }, 2600);
  };

  const persistCart = (next: PrintCartItem[]) => {
    setCart(next);
    try {
      localStorage.setItem(PRINT_CART_KEY, JSON.stringify(next));
    } catch {
      // ignore storage quota errors
    }
  };

  const handleSelectProduct = (product: PrintProduct) => {
    setSelectedProductId(product.id);
    setSelectedColor(product.colors[0]);
    const extraSizes = customSizesByProduct[product.id] || [];
    const defaultSize =
      product.sizes?.[Math.min(2, product.sizes.length - 1)] ||
      extraSizes[0] ||
      product.models?.[0] ||
      'Standard';
    setSelectedSizeOrModel(defaultSize);
    setIsAddingCustomSize(false);
    setCustomSizeDraft('');
    setSelectedFinish(product.finishes?.[0] || 'Standard Print');
    if (!product.supportsBackPrint && activeSide === 'back') {
      setActiveSide('front');
    }
    setActiveView('designer');
  };

  const handleAddCustomProductSize = (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    const cleaned = customSizeDraft.trim().slice(0, 32);
    if (!cleaned) return;
    setCustomSizesByProduct((prev) => {
      const existing = prev[selectedProduct.id] || [];
      if (existing.includes(cleaned) || (selectedProduct.sizes || []).includes(cleaned)) {
        return prev;
      }
      return {
        ...prev,
        [selectedProduct.id]: [...existing, cleaned],
      };
    });
    setSelectedSizeOrModel(cleaned);
    setCustomSizeDraft('');
    setIsAddingCustomSize(false);
    showToast(
      pickText(lang, {
        en: `Added size "${cleaned}"`,
        hi: `साइज "${cleaned}" जोड़ा गया`,
        bn: `"${cleaned}" সাইজ যোগ করা হয়েছে`,
      })
    );
  };

  const sideLayers = layers.filter((l) => l.side === activeSide);
  const frontLayers = layers.filter((l) => l.side === 'front');
  const backLayers = layers.filter((l) => l.side === 'back');
  const selectedLayer = layers.find((l) => l.id === selectedLayerId) || null;

  const hasDualSidePrint =
    selectedProduct.supportsBackPrint && frontLayers.length > 0 && backLayers.length > 0;
  const activeUnitPrice =
    selectedProduct.basePriceInr + (hasDualSidePrint ? selectedProduct.extraSidePriceInr : 0);

  const addLayerToCurrentSide = (partial: Omit<PrintDesignLayer, 'id' | 'side'>) => {
    const id = `pl-${Date.now()}-${Math.floor(Math.random() * 999)}`;
    const nextLayer: PrintDesignLayer = {
      id,
      side: activeSide,
      ...partial,
    };
    setLayers((prev) => [...prev, nextLayer]);
    setSelectedLayerId(id);
  };

  const updateLayer = (id: string, patch: Partial<PrintDesignLayer>) => {
    setLayers((prev) => prev.map((l) => (l.id === id ? { ...l, ...patch } : l)));
  };

  const handleMoveLayer = (id: string, offsetX: number, offsetY: number) => {
    updateLayer(id, { offsetX, offsetY });
  };

  const handleDeleteLayer = (id: string) => {
    setLayers((prev) => prev.filter((l) => l.id !== id));
    if (selectedLayerId === id) setSelectedLayerId(null);
  };

  const handleDuplicateLayer = (layer: PrintDesignLayer) => {
    const id = `pl-${Date.now()}`;
    const copy: PrintDesignLayer = {
      ...layer,
      id,
      offsetX: Math.min(35, layer.offsetX + 6),
      offsetY: Math.min(35, layer.offsetY + 6),
    };
    setLayers((prev) => [...prev, copy]);
    setSelectedLayerId(id);
  };

  const handleAddQuickTextLayer = () => {
    const txt = (quickTextInput || customGenText || 'MPR HUB').trim();
    if (!txt) return;
    addLayerToCurrentSide({
      kind: 'text',
      label: txt.slice(0, 18),
      offsetX: 0,
      offsetY: 0,
      scale: 100,
      rotation: 0,
      opacity: 1,
      text: txt,
      fontFamily:
        lang === 'bn'
          ? "'Hind Siliguri', 'Noto Sans Bengali', sans-serif"
          : lang === 'hi'
          ? "'Noto Sans Devanagari', sans-serif"
          : 'Outfit, sans-serif',
      fontSize: 22,
      fontWeight: '800',
      color: selectedColor.isDark ? '#FFFFFF' : '#0F172A',
      strokeWidth: 0,
      strokeColor: '#020617',
      hasShadow: true,
      textAlign: 'center',
    });
    setQuickTextInput('');
    showToast(
      pickText(lang, {
        en: `Added text to ${activeSide} side`,
        hi: `${activeSide} साइड पर टेक्स्ट जोड़ा गया`,
        bn: `${activeSide === 'front' ? 'সামনের' : 'পেছনের'} দিকে লেখা যোগ হয়েছে`,
      })
    );
  };

  const handleImportMainCanvas = async () => {
    const svgEl = mainCanvasSvgRef?.current;
    if (!svgEl) {
      showToast(
        pickText(lang, {
          en: 'Open a design on the main canvas first.',
          hi: 'पहले मुख्य कैनवास पर डिज़ाइन खोलें।',
          bn: 'প্রথমে মূল ক্যানভাসে একটি ডিজাইন তৈরি করুন।',
        })
      );
      return;
    }

    try {
      const cloned = svgEl.cloneNode(true) as SVGSVGElement;
      const serializer = new XMLSerializer();
      const svgStr = serializer.serializeToString(cloned);
      const dataUrl = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svgStr)}`;
      addLayerToCurrentSide({
        kind: 'image',
        label: mainProjectTitle || 'Studio Canvas Art',
        offsetX: 0,
        offsetY: 0,
        scale: 105,
        rotation: 0,
        opacity: 1,
        imageUrl: dataUrl,
      });
      showToast(
        pickText(lang, {
          en: 'Canvas design placed on product!',
          hi: 'कैनवास डिज़ाइन प्रोडक्ट पर लग गया!',
          bn: 'ক্যানভাস ডিজাইন প্রোডাক্টে বসানো হয়েছে!',
        })
      );
    } catch {
      showToast('Unable to serialize current canvas.');
    }
  };

  const handleUploadCustomerFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    const allowed = new Set([
      'image/png',
      'image/jpeg',
      'image/jpg',
      'image/webp',
      'image/svg+xml',
    ]);

    if (!allowed.has(file.type) || file.size > 12 * 1024 * 1024) {
      void reportSecurityAlert({
        category: 'tamper_attempt',
        severity: 'medium',
        source: 'client_shield',
        title: 'Blocked invalid print upload',
        detail: `Unsupported file "${file.type}" rejected in Custom Print Studio.`,
        blocked: true,
      });
      return;
    }

    if (file.type === 'image/svg+xml') {
      const reader = new FileReader();
      reader.onload = (ev) => {
        const raw = typeof ev.target?.result === 'string' ? ev.target.result : '';
        if (!raw) return;
        const { safeSvg } = sanitizeUploadedSvg(raw);
        const url = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(safeSvg)}`;
        addLayerToCurrentSide({
          kind: 'image',
          label: file.name.slice(0, 18),
          offsetX: 0,
          offsetY: 0,
          scale: 98,
          rotation: 0,
          opacity: 1,
          imageUrl: url,
        });
      };
      reader.readAsText(file);
      return;
    }

    const reader = new FileReader();
    reader.onload = (ev) => {
      const dataUrl = ev.target?.result;
      if (typeof dataUrl === 'string' && dataUrl.startsWith('data:image/')) {
        addLayerToCurrentSide({
          kind: 'image',
          label: file.name.slice(0, 18),
          offsetX: 0,
          offsetY: 0,
          scale: 100,
          rotation: 0,
          opacity: 1,
          imageUrl: dataUrl,
        });
      }
    };
    reader.readAsDataURL(file);
  };

  // Real AI Text-to-Print generation (using /api/generate-image + stablehorde browser fallback)
  const blobToDataUrl = (blob: Blob): Promise<string | null> =>
    new Promise((resolve) => {
      const reader = new FileReader();
      reader.onloadend = () => resolve(typeof reader.result === 'string' ? reader.result : null);
      reader.onerror = () => resolve(null);
      reader.readAsDataURL(blob);
    });

  const pollAiHorde = async (jobId: string): Promise<string | null> => {
    for (let i = 0; i < 20; i++) {
      await new Promise((r) => setTimeout(r, 2500));
      try {
        const res = await fetch(`https://stablehorde.net/api/v2/generate/status/${jobId}`);
        if (!res.ok) continue;
        const stData: any = await res.json().catch(() => null);
        if (!stData) continue;
        if (stData.faulted) throw new Error('AI worker interrupted');
        if (typeof stData.queue_position === 'number' && !stData.done) {
          setAiStatusText(
            pickText(lang, {
              en: `Rendering artwork (Queue #${stData.queue_position})...`,
              hi: `डिज़ाइन तैयार हो रहा है (#${stData.queue_position})...`,
              bn: `ডিজাইন তৈরি হচ্ছে (কিউ #${stData.queue_position})...`,
            })
          );
        }
        const genImg: string | undefined = stData?.generations?.[0]?.img;
        if (stData.done && genImg) {
          if (genImg.startsWith('http')) {
            const imgRes = await fetch(genImg);
            if (!imgRes.ok) return null;
            const blob = await imgRes.blob();
            return await blobToDataUrl(blob);
          }
          return genImg.startsWith('data:') ? genImg : `data:image/webp;base64,${genImg}`;
        }
      } catch {
        // retry loop
      }
    }
    return null;
  };

  const applySuggestedPrintDesign = (
    suggestion: AiPrintDesignSuggestion,
    placeOnProduct = false
  ) => {
    setCustomGenText(suggestion.headline);
    setCustomGenSubline(suggestion.subline);
    setCustomGenBadge(suggestion.badgeText);
    setCustomGenMotif(suggestion.motif);
    setCustomGenFrame(suggestion.frameStyle);
    setCustomGenPattern(suggestion.pattern);
    setCustomGenPalette(suggestion.paletteIndex);

    if (placeOnProduct) {
      const svgUrl = buildVectorPrintStampSvg({
        headline: suggestion.headline,
        subline: suggestion.subline,
        badgeText: suggestion.badgeText,
        motif: suggestion.motif,
        paletteIndex: suggestion.paletteIndex,
        frameStyle: suggestion.frameStyle,
        pattern: suggestion.pattern,
      });
      addLayerToCurrentSide({
        kind: 'graphic',
        label: suggestion.conceptTitle.slice(0, 24) || suggestion.headline,
        offsetX: 0,
        offsetY: 0,
        scale: 100,
        rotation: 0,
        opacity: 1,
        imageUrl: svgUrl,
      });
      showToast(
        pickText(lang, {
          en: `Applied "${suggestion.conceptTitle}" to ${activeSide} side!`,
          hi: `"${suggestion.conceptTitle}" ${activeSide} पर लगाया गया!`,
          bn: `"${suggestion.conceptTitle}" ${activeSide === 'front' ? 'সামনের' : 'পেছনের'} দিকে বসানো হয়েছে!`,
        })
      );
    }
  };

  const handleSuggestPrintDesigns = async () => {
    if (designSuggestLoading) return;
    const textInput = (customGenText || aiPrompt || quickTextInput || 'MPR HUB').trim();

    setDesignSuggestLoading(true);
    setDesignSuggestError(null);

    try {
      const response = await authFetch('/api/print-design-suggest', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          productType: selectedProduct.type,
          productName: selectedProduct.name.en,
          userText: textInput,
          colorName: selectedColor.name,
          colorIsDark: selectedColor.isDark,
          side: activeSide,
          language: lang,
        }),
      });

      const data: any = await response.json().catch(() => ({}));
      if (!response.ok || !data?.success || !Array.isArray(data?.suggestions)) {
        throw new Error(
          data?.error ||
            pickText(lang, {
              en: 'Could not generate AI print design suggestions right now.',
              hi: 'अभी AI प्रिंट डिज़ाइन सुझाव प्राप्त नहीं हो सके।',
              bn: 'এই মুহূর্তে AI প্রিন্ট ডিজাইন সাজেশন তৈরি করা যায়নি।',
            })
        );
      }

      const suggestions = data.suggestions as AiPrintDesignSuggestion[];
      setSuggestedPrintDesigns(suggestions);
      if (suggestions[0]) {
        applySuggestedPrintDesign(suggestions[0], false);
      }
      showToast(
        pickText(lang, {
          en: `Generated ${suggestions.length} artistic concepts for ${selectedProduct.name.en}!`,
          hi: `${selectedProduct.name.hi} के लिए ${suggestions.length} डिज़ाइन तैयार!`,
          bn: `${selectedProduct.name.bn}-এর জন্য ${suggestions.length}টি আর্টিস্টিক ডিজাইন তৈরি হয়েছে!`,
        })
      );
    } catch (err: any) {
      setDesignSuggestError(
        err?.message ||
          pickText(lang, {
            en: 'AI pattern & motif service is temporarily unavailable.',
            hi: 'AI पैटर्न व मोटिफ सेवा अभी उपलब्ध नहीं है।',
            bn: 'AI প্যাটার্ন ও মোটিফ সার্ভিস এই মুহূর্তে পাওয়া যাচ্ছে না।',
          })
      );
    } finally {
      setDesignSuggestLoading(false);
    }
  };

  const handleGenerateAiPrintDesign = async () => {
    const raw = aiPrompt.trim();
    if (!raw || aiLoading) return;

    const styleObj = AI_PRINT_STYLES.find((s) => s.id === aiStyleId) || AI_PRINT_STYLES[0];
    const fullPrompt = `${raw}, ${styleObj.suffix}, no mockup, graphic artwork only`;

    setAiLoading(true);
    setAiErrorText(null);
    setAiStatusText(
      pickText(lang, {
        en: 'Generating custom print artwork...',
        hi: 'कस्टम प्रिंट डिज़ाइन बन रहा है...',
        bn: 'কাস্টম প্রিন্ট ডিজাইন তৈরি হচ্ছে...',
      })
    );

    try {
      const response = await authFetch('/api/generate-image', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          prompt: fullPrompt,
          provider: 'auto',
          model: 'flux',
          width: 768,
          height: 768,
          seed: Math.floor(Math.random() * 999999),
          watermark: !isPro,
        }),
      });

      const data = await response.json().catch(() => ({}));

      let finalImageUrl: string | null = null;

      if (data?.code === 'AI_HORDE_PENDING' && data?.pendingHordeId) {
        finalImageUrl = await pollAiHorde(data.pendingHordeId);
      } else if (response.ok && data?.success && data?.imageUrl) {
        finalImageUrl = data.imageUrl;
      } else {
        // Browser AI Horde fallback
        const submitRes = await fetch('https://stablehorde.net/api/v2/generate/async', {
          method: 'POST',
          headers: {
            apikey: '0000000000',
            'Content-Type': 'application/json',
            'Client-Agent': 'MPRHub:2.0:https://mprdegine.pages.dev',
          },
          body: JSON.stringify({
            prompt: fullPrompt,
            params: { width: 512, height: 512, steps: 20, n: 1, sampler_name: 'k_euler_a' },
            nsfw: false,
            censor_nsfw: true,
            r2: true,
          }),
        });
        const submitJson: any = await submitRes.json().catch(() => null);
        if (submitRes.ok && submitJson?.id) {
          finalImageUrl = await pollAiHorde(submitJson.id);
        }
      }

      if (!finalImageUrl) {
        throw new Error(
          pickText(lang, {
            en: 'AI artwork engine is busy. Try Instant Vector Text Design above or retry in a few seconds.',
            hi: 'AI इंजन अभी व्यस्त है। ऊपर इंस्टेंट वेक्टर टेक्स्ट डिज़ाइन आज़माएँ या कुछ सेकंड बाद प्रयास करें।',
            bn: 'AI ইঞ্জিন এখন ব্যস্ত আছে। উপরের ইনস্ট্যান্ট ভেক্টর টেক্সট ডিজাইন ব্যবহার করুন অথবা একটু পর আবার চেষ্টা করুন।',
          })
        );
      }

      addLayerToCurrentSide({
        kind: 'image',
        label: raw.slice(0, 20),
        offsetX: 0,
        offsetY: 0,
        scale: 102,
        rotation: 0,
        opacity: 1,
        imageUrl: finalImageUrl,
      });
      showToast(
        pickText(lang, {
          en: 'AI design placed on product!',
          hi: 'AI डिज़ाइन प्रोडक्ट पर सेट हो गया!',
          bn: 'AI ডিজাইন প্রোডাক্টে যোগ হয়েছে!',
        })
      );
    } catch (err: any) {
      setAiErrorText(
        err?.message ||
          pickText(lang, {
            en: 'Could not reach AI image service right now.',
            hi: 'अभी AI इमेज सेवा उपलब्ध नहीं है।',
            bn: 'এই মুহূর্তে AI ইমেজ সার্ভিস ব্যস্ত আছে।',
          })
      );
    } finally {
      setAiLoading(false);
      setAiStatusText(null);
    }
  };

  const triggerDownload = (dataUrl: string, filename: string) => {
    const a = document.createElement('a');
    a.href = dataUrl;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
  };

  const handleDownloadArtwork = async () => {
    if (sideLayers.length === 0) {
      showToast('Add a design on this side first.');
      return;
    }
    setExportBusy(true);
    try {
      const area = activeSide === 'front' ? selectedProduct.frontArea : selectedProduct.backArea;
      const png = await exportPrintReadyPng(sideLayers, area);
      if (png) {
        triggerDownload(png, `mpr-${selectedProduct.id}-${activeSide}-print-art.png`);
        showToast('Print-ready transparent PNG downloaded!');
      }
    } finally {
      setExportBusy(false);
    }
  };

  const handleDownloadMockup = async () => {
    setExportBusy(true);
    try {
      const png = await exportProductMockupPng({
        product: selectedProduct,
        color: selectedColor,
        side: activeSide,
        layers: sideLayers,
        subtitleLabel: `MPR Hub Print Mart · ${selectedProduct.name.en} · ${selectedColor.name}`,
      });
      if (png) {
        triggerDownload(png, `mpr-${selectedProduct.id}-${activeSide}-mockup.png`);
        showToast('Mockup preview PNG downloaded!');
      }
    } finally {
      setExportBusy(false);
    }
  };

  const handleAddToCart = async () => {
    if (frontLayers.length === 0 && backLayers.length === 0) {
      showToast(
        pickText(lang, {
          en: 'Please add at least one design to Front or Back side.',
          hi: 'कृपया कम से कम फ्रंट या बैक साइड पर डिज़ाइन जोड़ें।',
          bn: 'অন্তত সামনে বা পেছনের দিকে একটি ডিজাইন যোগ করুন।',
        })
      );
      return;
    }

    setExportBusy(true);
    try {
      const frontPreviewUrl =
        frontLayers.length > 0
          ? await exportProductMockupPng({
              product: selectedProduct,
              color: selectedColor,
              side: 'front',
              layers: frontLayers,
            })
          : undefined;
      const backPreviewUrl =
        backLayers.length > 0 && selectedProduct.supportsBackPrint
          ? await exportProductMockupPng({
              product: selectedProduct,
              color: selectedColor,
              side: 'back',
              layers: backLayers,
            })
          : undefined;

      const resolvedModel =
        selectedSizeOrModel.startsWith('Custom Model') && customPhoneModel.trim()
          ? customPhoneModel.trim()
          : selectedSizeOrModel;

      const newItem: PrintCartItem = {
        cartId: `ci-${Date.now()}`,
        productId: selectedProduct.id,
        productType: selectedProduct.type,
        productName: pickText(lang, selectedProduct.name),
        colorName: selectedColor.name,
        colorHex: selectedColor.hex,
        sizeOrModel: resolvedModel,
        finish: selectedFinish,
        quantity: 1,
        unitPriceInr: activeUnitPrice,
        hasFrontDesign: frontLayers.length > 0,
        hasBackDesign: backLayers.length > 0 && selectedProduct.supportsBackPrint,
        frontPreviewUrl,
        backPreviewUrl,
        frontSummary: frontLayers.map((l) => l.label).join(', ') || 'Blank',
        backSummary: backLayers.map((l) => l.label).join(', ') || 'Blank',
      };

      persistCart([newItem, ...cart]);
      setOrderReceipt(null);
      setIsCartOpen(true);
    } finally {
      setExportBusy(false);
    }
  };

  const updateCartQty = (cartId: string, delta: number) => {
    const next = cart
      .map((item) =>
        item.cartId === cartId
          ? { ...item, quantity: Math.max(0, Math.min(99, item.quantity + delta)) }
          : item
      )
      .filter((item) => item.quantity > 0);
    persistCart(next);
  };

  const cartSubtotal = cart.reduce((sum, item) => sum + item.unitPriceInr * item.quantity, 0);
  const totalCartItems = cart.reduce((sum, item) => sum + item.quantity, 0);

  const handlePlaceOrder = (e: React.FormEvent) => {
    e.preventDefault();
    if (!cart.length || !customerName.trim() || !customerPhone.trim() || !customerAddress.trim()) {
      return;
    }

    const receipt: PrintOrderReceipt = {
      orderId: `MPR-${Math.floor(100000 + Math.random() * 899999)}`,
      createdAt: Date.now(),
      customerName: customerName.trim(),
      phone: customerPhone.trim(),
      address: customerAddress.trim(),
      paymentMethod,
      items: cart,
      totalInr: cartSubtotal,
    };

    try {
      const existingRaw = localStorage.getItem(PRINT_ORDERS_KEY);
      const existing = existingRaw ? JSON.parse(existingRaw) : [];
      localStorage.setItem(
        PRINT_ORDERS_KEY,
        JSON.stringify([receipt, ...(Array.isArray(existing) ? existing : [])].slice(0, 20))
      );
    } catch {
      // ignore storage errors
    }

    setOrderReceipt(receipt);
    persistCart([]);
  };

  const buildOrderWhatsAppText = (receipt: PrintOrderReceipt): string => {
    const lines = [
      `*MPR Hub Print Order #${receipt.orderId}*`,
      `Name: ${receipt.customerName}`,
      `Phone: ${receipt.phone}`,
      `Address: ${receipt.address}`,
      `Payment: ${receipt.paymentMethod.toUpperCase()}`,
      `---`,
      ...receipt.items.map(
        (it, idx) =>
          `${idx + 1}. ${it.productName} (${it.colorName}, ${it.sizeOrModel}) x${it.quantity} — ₹${
            it.unitPriceInr * it.quantity
          } [Front: ${it.frontSummary} | Back: ${it.backSummary}]`
      ),
      `---`,
      `Total: ₹${receipt.totalInr}`,
    ];
    return lines.join('\n');
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-2 sm:p-4 bg-black/85 backdrop-blur-md">
      <div className="bg-slate-900 border border-slate-800 rounded-2xl w-full max-w-6xl h-[94vh] flex flex-col shadow-2xl overflow-hidden relative">
        {/* Header Bar */}
        <header className="flex flex-wrap items-center justify-between gap-3 px-4 sm:px-6 py-3.5 border-b border-slate-800 bg-slate-950/80 shrink-0">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-9 h-9 rounded-xl bg-amber-500/15 border border-amber-500/35 flex items-center justify-center text-amber-400 shrink-0">
              <Shirt className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <h2 className="text-sm sm:text-base font-bold text-white truncate">
                {pickText(lang, {
                  en: 'MPR Hub — Custom T-Shirt, Mug & Phone Cover Printing',
                  hi: 'MPR हब — कस्टम टी-शर्ट, मग और फ़ोन कवर प्रिंटिंग',
                  bn: 'এমপিআর হাব — কাস্টম টি-শার্ট, মগ ও ফোনের কভার প্রিন্টিং',
                })}
              </h2>
              <p className="text-[11px] text-slate-400 truncate">
                {pickText(lang, {
                  en: 'Front & Back Printing · Unlimited Vector Art · AI Pattern & Motif Designer',
                  hi: 'फ्रंट व बैक प्रिंटिंग · अनलिमिटेड डिज़ाइन · AI पैटर्न व टेक्स्ट डिज़ाइन',
                  bn: 'ফ্রন্ট ও ব্যাক প্রিন্টিং · আনলিমিটেড ডিজাইন · AI প্যাটার্ন ও টেক্সট ডিজাইন',
                })}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            {/* Switch between Customizer Workbench and All Merch Storefront */}
            <div className="flex items-center bg-slate-950 border border-slate-800 rounded-xl p-0.5 text-xs">
              <button
                type="button"
                onClick={() => setActiveView('designer')}
                className={`px-3 py-1.5 rounded-lg font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                  activeView === 'designer'
                    ? 'bg-amber-500 text-slate-950'
                    : 'text-slate-400 hover:text-white'
                }`}
              >
                {pickText(lang, { en: 'Print Designer', hi: 'प्रिंट डिज़ाइनर', bn: 'প্রিন্ট ডিজাইনার' })}
              </button>
              <button
                type="button"
                onClick={() => setActiveView('catalog')}
                className={`px-3 py-1.5 rounded-lg font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                  activeView === 'catalog'
                    ? 'bg-amber-500 text-slate-950'
                    : 'text-slate-400 hover:text-white'
                }`}
              >
                {pickText(lang, { en: 'All Merch Store', hi: 'सभी प्रोडक्ट', bn: 'সব প্রোডাক্ট' })}
              </button>
            </div>

            <button
              type="button"
              onClick={() => setIsCartOpen(true)}
              className="relative px-3 py-1.5 bg-slate-950 border border-slate-700 hover:border-amber-400 text-slate-100 rounded-xl text-xs font-bold flex items-center gap-1.5 cursor-pointer transition-colors"
            >
              <ShoppingBag className="w-3.5 h-3.5 text-amber-400" />
              <span className="hidden sm:inline">
                {pickText(lang, { en: 'Print Bag', hi: 'बैग', bn: 'ব্যাগ' })}
              </span>
              <span className="px-1.5 py-0.5 rounded-md bg-amber-500 text-slate-950 text-[10px] font-black tabular-nums">
                {totalCartItems}
              </span>
            </button>

            <button
              type="button"
              onClick={onClose}
              className="p-1.5 hover:bg-slate-800 rounded-lg text-slate-400 hover:text-white transition-colors cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </header>

        {/* Main Body */}
        {activeView === 'catalog' ? (
          <div className="flex-1 overflow-y-auto p-4 sm:p-6 space-y-5">
            <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-2 pb-3 border-b border-slate-800">
              <div>
                <h3 className="text-lg font-bold text-white">
                  {pickText(lang, {
                    en: 'Custom Printable Variety Store',
                    hi: 'कस्टम प्रिंटिंग ऑल-वैरायटी स्टोर',
                    bn: 'কাস্টম প্রিন্টিং অল-ভ্যারাইটি স্টোর',
                  })}
                </h3>
                <p className="text-xs text-slate-400">
                  {pickText(lang, {
                    en: 'Pick any T-shirt, Mug, Phone Back Cover, Hoodie, Bag, Cushion or Cap to personalize front & back.',
                    hi: 'टी-शर्ट, मग, फ़ोन बैक कवर, हुडी, टोट बैग, कुशन या कैप चुनें और फ्रंट व बैक कस्टमाइज़ करें।',
                    bn: 'টি-শার্ট, মগ, ফোনের ব্যাক কভার, হুডি, ব্যাগ, কুশন বা ক্যাপ বেছে সামনে-পেছনে ডিজাইন করুন।',
                  })}
                </p>
              </div>
              <span className="text-xs text-slate-400 font-medium tabular-nums">
                7 Printable Varieties · Ships Across India
              </span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
              {PRINT_PRODUCTS.map((prod) => {
                const thumbSvg = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(
                  buildProductBaseSvgString(prod, prod.colors[0], 'front')
                )}`;
                return (
                  <div
                    key={prod.id}
                    className="bg-slate-950 border border-slate-800 hover:border-amber-500/50 rounded-2xl p-4 flex flex-col justify-between transition-all group"
                  >
                    <div>
                      <div className="h-44 rounded-xl bg-slate-900/90 border border-slate-800/80 flex items-center justify-center p-3 mb-3 overflow-hidden relative">
                        <img
                          src={thumbSvg}
                          alt={prod.name.en}
                          className="h-full w-auto object-contain group-hover:scale-105 transition-transform"
                        />
                        {prod.supportsBackPrint && (
                          <span className="absolute top-2.5 right-2.5 text-[10px] font-semibold px-2 py-0.5 rounded bg-slate-950/90 text-amber-300 border border-amber-500/30">
                            Front &amp; Back
                          </span>
                        )}
                      </div>

                      <div className="flex items-start justify-between gap-2">
                        <h4 className="text-sm font-bold text-white leading-snug">
                          {pickText(lang, prod.name)}
                        </h4>
                        <span className="text-sm font-extrabold text-amber-400 tabular-nums shrink-0">
                          ₹{prod.basePriceInr}
                        </span>
                      </div>
                      <p className="text-xs text-slate-400 mt-1">
                        {pickText(lang, prod.subtitle)}
                      </p>
                      <p className="text-[11px] text-slate-500 mt-2 leading-relaxed">
                        {pickText(lang, prod.materialSpec)}
                      </p>
                    </div>

                    <div className="mt-4 pt-3 border-t border-slate-800/80 flex items-center justify-between gap-2">
                      <div className="flex items-center gap-1">
                        {prod.colors.slice(0, 5).map((c) => (
                          <span
                            key={c.id}
                            title={c.name}
                            style={{ backgroundColor: c.hex }}
                            className="w-4 h-4 rounded-full border border-slate-600"
                          />
                        ))}
                      </div>

                      <button
                        type="button"
                        onClick={() => handleSelectProduct(prod)}
                        className="px-3.5 py-1.5 bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold rounded-xl text-xs transition-colors cursor-pointer whitespace-nowrap"
                      >
                        {pickText(lang, {
                          en: 'Customize Print',
                          hi: 'डिज़ाइन करें',
                          bn: 'ডিজাইন করুন',
                        })}
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        ) : (
          <div className="flex-1 flex flex-col lg:flex-row overflow-hidden">
            {/* LEFT: Live Interactive Product Mockup & Variants */}
            <div className="lg:w-[48%] border-b lg:border-b-0 lg:border-r border-slate-800 bg-slate-950/50 flex flex-col overflow-y-auto p-3 sm:p-5 gap-4">
              {/* Quick Product Switcher Strip */}
              <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
                {PRINT_PRODUCTS.map((prod) => (
                  <button
                    key={prod.id}
                    type="button"
                    onClick={() => handleSelectProduct(prod)}
                    className={`px-3 py-1.5 rounded-xl text-xs font-semibold whitespace-nowrap border transition-colors cursor-pointer shrink-0 ${
                      selectedProduct.id === prod.id
                        ? 'bg-amber-500 text-slate-950 border-amber-400 font-bold'
                        : 'bg-slate-900 text-slate-300 border-slate-800 hover:border-slate-700'
                    }`}
                  >
                    {prod.type === 'tshirt'
                      ? 'T-Shirt'
                      : prod.type === 'mug'
                      ? 'Mug'
                      : prod.type === 'phone_cover'
                      ? 'Phone Cover'
                      : prod.type === 'hoodie'
                      ? 'Hoodie'
                      : prod.type === 'tote_bag'
                      ? 'Tote Bag'
                      : prod.type === 'cushion'
                      ? 'Cushion'
                      : 'Cap'}
                  </button>
                ))}
              </div>

              {/* Front / Back Side Toggle & Guide Toggle */}
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center bg-slate-900 border border-slate-800 rounded-xl p-0.5 text-xs">
                  <button
                    type="button"
                    onClick={() => {
                      setActiveSide('front');
                      const firstFront = layers.find((l) => l.side === 'front');
                      setSelectedLayerId(firstFront?.id || null);
                    }}
                    className={`px-3 py-1.5 rounded-lg font-semibold flex items-center gap-1.5 cursor-pointer transition-colors ${
                      activeSide === 'front'
                        ? 'bg-slate-800 text-white'
                        : 'text-slate-400 hover:text-white'
                    }`}
                  >
                    <span>{pickText(lang, selectedProduct.frontLabel)}</span>
                    {frontLayers.length > 0 && (
                      <span className="text-[10px] text-amber-400 tabular-nums">
                        ({frontLayers.length})
                      </span>
                    )}
                  </button>

                  {selectedProduct.supportsBackPrint && (
                    <button
                      type="button"
                      onClick={() => {
                        setActiveSide('back');
                        const firstBack = layers.find((l) => l.side === 'back');
                        setSelectedLayerId(firstBack?.id || null);
                      }}
                      className={`px-3 py-1.5 rounded-lg font-semibold flex items-center gap-1.5 cursor-pointer transition-colors ${
                        activeSide === 'back'
                          ? 'bg-slate-800 text-white'
                          : 'text-slate-400 hover:text-white'
                      }`}
                    >
                      <FlipHorizontal className="w-3.5 h-3.5 text-amber-400" />
                      <span>{pickText(lang, selectedProduct.backLabel)}</span>
                      {backLayers.length > 0 && (
                        <span className="text-[10px] text-amber-400 tabular-nums">
                          ({backLayers.length})
                        </span>
                      )}
                    </button>
                  )}
                </div>

                <button
                  type="button"
                  onClick={() => setShowPrintGuides((v) => !v)}
                  className="px-2.5 py-1.5 rounded-xl bg-slate-900 border border-slate-800 text-[11px] font-medium text-slate-300 hover:text-white flex items-center gap-1.5 cursor-pointer"
                >
                  {showPrintGuides ? <Eye className="w-3.5 h-3.5" /> : <EyeOff className="w-3.5 h-3.5" />}
                  <span>Print Area</span>
                </button>
              </div>

              {/* Interactive SVG Mockup Stage */}
              <div className="bg-slate-900/80 border border-slate-800 rounded-2xl p-3 sm:p-4 flex flex-col items-center justify-center relative min-h-[300px]">
                <PrintProductMockup
                  product={selectedProduct}
                  color={selectedColor}
                  side={activeSide}
                  layers={sideLayers}
                  selectedLayerId={selectedLayerId}
                  onSelectLayer={setSelectedLayerId}
                  onMoveLayer={handleMoveLayer}
                  showPrintGuides={showPrintGuides}
                />
                <div className="text-[11px] text-slate-400 mt-1 text-center">
                  {pickText(lang, {
                    en: 'Drag artwork directly inside dotted print zone · Toggle Front/Back above',
                    hi: 'प्रिंट एरिया के अंदर डिज़ाइन को ड्रैग करें · ऊपर से फ्रंट/बैक बदलें',
                    bn: 'ডটেড প্রিন্ট এরিয়ার ভেতরে ডিজাইন ড্র্যাগ করুন · উপরে ফ্রন্ট/ব্যাক বদলান',
                  })}
                </div>
              </div>

              {/* Color Swatches + Size/Model + Purchase Bar */}
              <div className="bg-slate-900 border border-slate-800 rounded-2xl p-3.5 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <span className="text-xs font-semibold text-slate-300">
                      {selectedColor.name}
                    </span>
                    <div className="flex items-center gap-1.5">
                      {selectedProduct.colors.map((c) => (
                        <button
                          key={c.id}
                          type="button"
                          title={c.name}
                          onClick={() => setSelectedColor(c)}
                          style={{ backgroundColor: c.hex }}
                          className={`w-5 h-5 rounded-full border-2 cursor-pointer transition-transform ${
                            selectedColor.id === c.id
                              ? 'border-amber-400 scale-110'
                              : 'border-slate-600 hover:scale-105'
                          }`}
                        />
                      ))}
                    </div>
                  </div>

                  <div className="text-right tabular-nums">
                    <span className="text-base font-extrabold text-amber-400">
                      ₹{activeUnitPrice}
                    </span>
                    <span className="text-[11px] text-slate-400 ml-1.5">
                      {hasDualSidePrint ? '(Front + Back)' : selectedProduct.printMethod}
                    </span>
                  </div>
                </div>

                {/* Size / Phone Model & Finish */}
                <div className="space-y-2 text-xs">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[11px] font-semibold text-slate-300 flex items-center gap-1.5">
                      <Ruler className="w-3.5 h-3.5 text-amber-400" />
                      {selectedProduct.models
                        ? pickText(lang, {
                            en: 'Phone Model & Print Finish',
                            hi: 'फ़ोन मॉडल व प्रिंट फ़िनिश',
                            bn: 'ফোনের মডেল ও প্রিন্ট ফিনিশ',
                          })
                        : pickText(lang, {
                            en: 'Select Size & Print Finish',
                            hi: 'साइज और प्रिंट फ़िनिश चुनें',
                            bn: 'সাইজ এবং প্রিন্ট ফিনিশ বেছে নিন',
                          })}
                    </span>
                    <button
                      type="button"
                      onClick={() => setShowSizeGuide((v) => !v)}
                      className="text-[11px] font-semibold text-amber-300 hover:text-amber-200 underline underline-offset-2 cursor-pointer"
                    >
                      {showSizeGuide
                        ? pickText(lang, { en: 'Hide Size Guide', hi: 'गाइड छिपाएँ', bn: 'সাইজ চার্ট বন্ধ করুন' })
                        : pickText(lang, { en: 'Size Guide', hi: 'साइज चार्ट', bn: 'সাইজ চার্ট দেখুন' })}
                    </button>
                  </div>

                  {showSizeGuide && (
                    <div className="p-2.5 rounded-xl bg-slate-950 border border-slate-800 text-[11px] text-slate-300 space-y-1">
                      {selectedProduct.type === 'tshirt' || selectedProduct.type === 'hoodie' ? (
                        <div className="grid grid-cols-4 gap-1 text-[10px] font-mono tabular-nums">
                          <span className="text-amber-300 font-bold">XS: 36"</span>
                          <span>S: 38"</span>
                          <span>M: 40"</span>
                          <span>L: 42"</span>
                          <span>XL: 44"</span>
                          <span>XXL: 46"</span>
                          <span>3XL: 48"</span>
                          <span>4XL: 50"</span>
                        </div>
                      ) : selectedProduct.type === 'mug' ? (
                        <div>Print wrap zone: 8.2" × 3.7" (Full HD 300 DPI) · 330ml / 450ml capacity.</div>
                      ) : selectedProduct.type === 'phone_cover' ? (
                        <div>Precision camera cutout per model · UV edge-to-edge scratch-resistant print.</div>
                      ) : selectedProduct.type === 'tote_bag' ? (
                        <div>Compact 12×14" · Standard 14×16" · Wide Zippered 16×18" (Max print 10×12").</div>
                      ) : selectedProduct.type === 'cushion' ? (
                        <div>12×12", 16×16", 20×20" & Heart 15×15" — includes soft microfiber filler.</div>
                      ) : (
                        <div>Kids (52-55cm) · Free Size (56-60cm) · XL Deep Crown (61-63cm).</div>
                      )}
                    </div>
                  )}

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    {selectedProduct.models ? (
                      <select
                        value={selectedSizeOrModel}
                        onChange={(e) => setSelectedSizeOrModel(e.target.value)}
                        className="w-full px-3 py-2 bg-slate-950 border border-slate-800 rounded-xl text-slate-100 focus:border-amber-500 focus:outline-none"
                      >
                        {selectedProduct.models.map((m) => (
                          <option key={m} value={m}>
                            {m}
                          </option>
                        ))}
                      </select>
                    ) : (
                      <div className="flex items-center gap-1 flex-wrap">
                        {[
                          ...(selectedProduct.sizes || ['Standard']),
                          ...(customSizesByProduct[selectedProduct.id] || []),
                        ].map((sz) => (
                          <button
                            key={sz}
                            type="button"
                            onClick={() => setSelectedSizeOrModel(sz)}
                            className={`px-2.5 py-1.5 rounded-lg border text-xs font-bold cursor-pointer transition-colors ${
                              selectedSizeOrModel === sz
                                ? 'bg-amber-500 text-slate-950 border-amber-400'
                                : 'bg-slate-950 text-slate-300 border-slate-800 hover:border-slate-700'
                            }`}
                          >
                            {sz}
                          </button>
                        ))}

                        <button
                          type="button"
                          onClick={() => setIsAddingCustomSize((v) => !v)}
                          className={`px-2.5 py-1.5 rounded-lg border text-xs font-bold flex items-center gap-1 cursor-pointer transition-colors ${
                            isAddingCustomSize
                              ? 'bg-indigo-500/20 border-indigo-400 text-indigo-200'
                              : 'bg-slate-950 border-dashed border-slate-700 text-amber-300 hover:border-amber-400'
                          }`}
                        >
                          <Plus className="w-3 h-3" />
                          <span>
                            {pickText(lang, {
                              en: 'Add Size',
                              hi: 'साइज जोड़ें',
                              bn: 'সাইজ যোগ',
                            })}
                          </span>
                        </button>
                      </div>
                    )}

                    <select
                      value={selectedFinish}
                      onChange={(e) => setSelectedFinish(e.target.value)}
                      className="w-full px-3 py-2 bg-slate-950 border border-slate-800 rounded-xl text-slate-100 focus:border-amber-500 focus:outline-none self-start"
                    >
                      {(selectedProduct.finishes || ['Standard Print']).map((f) => (
                        <option key={f} value={f}>
                          {f}
                        </option>
                      ))}
                    </select>
                  </div>

                  {isAddingCustomSize && !selectedProduct.models && (
                    <form onSubmit={handleAddCustomProductSize} className="flex items-center gap-2 pt-1">
                      <input
                        type="text"
                        value={customSizeDraft}
                        onChange={(e) => setCustomSizeDraft(e.target.value)}
                        placeholder={pickText(lang, {
                          en: 'Enter custom size (e.g. 5XL, Kids 8Y, 44 Chest, 500ml)...',
                          hi: 'कस्टम साइज लिखें (जैसे 5XL, Kids 8Y, 44 Chest)...',
                          bn: 'কাস্টম সাইজ লিখুন (যেমন 5XL, Kids 8Y, 44 Chest)...',
                        })}
                        className="flex-1 px-3 py-1.5 bg-slate-950 border border-slate-700 focus:border-amber-500 rounded-xl text-xs text-white focus:outline-none"
                        autoFocus
                      />
                      <button
                        type="submit"
                        disabled={!customSizeDraft.trim()}
                        className="px-3 py-1.5 bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold rounded-xl text-xs cursor-pointer disabled:opacity-50"
                      >
                        {pickText(lang, { en: 'Save Size', hi: 'सेव करें', bn: 'যোগ করুন' })}
                      </button>
                    </form>
                  )}
                </div>

                {selectedSizeOrModel.startsWith('Custom Model') && (
                  <input
                    type="text"
                    value={customPhoneModel}
                    onChange={(e) => setCustomPhoneModel(e.target.value)}
                    placeholder="Enter exact phone model (e.g. Poco X6 Pro / Moto Edge 50)"
                    className="w-full px-3 py-2 bg-slate-950 border border-slate-800 rounded-xl text-xs text-white focus:border-amber-500 focus:outline-none"
                  />
                )}

                {/* Export + Add to Cart CTAs */}
                <div className="flex flex-wrap items-center gap-2 pt-1">
                  <button
                    type="button"
                    disabled={exportBusy}
                    onClick={handleDownloadArtwork}
                    className="px-3 py-2 bg-slate-950 border border-slate-700 hover:border-amber-400 text-slate-200 rounded-xl text-xs font-semibold flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
                  >
                    <Download className="w-3.5 h-3.5 text-amber-400" />
                    <span>Print PNG</span>
                  </button>

                  <button
                    type="button"
                    disabled={exportBusy}
                    onClick={handleDownloadMockup}
                    className="px-3 py-2 bg-slate-950 border border-slate-700 hover:border-sky-400 text-slate-200 rounded-xl text-xs font-semibold flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
                  >
                    <ImageIcon className="w-3.5 h-3.5 text-sky-400" />
                    <span>Mockup PNG</span>
                  </button>

                  <button
                    type="button"
                    disabled={exportBusy}
                    onClick={handleAddToCart}
                    className="flex-1 min-w-[150px] py-2 px-4 bg-gradient-to-r from-amber-500 to-amber-600 hover:from-amber-400 hover:to-amber-500 text-slate-950 font-bold rounded-xl text-xs flex items-center justify-center gap-1.5 shadow-md shadow-amber-500/20 cursor-pointer disabled:opacity-50"
                  >
                    <ShoppingBag className="w-3.5 h-3.5" />
                    <span>
                      {pickText(lang, {
                        en: `Add to Bag · ₹${activeUnitPrice}`,
                        hi: `बैग में जोड़ें · ₹${activeUnitPrice}`,
                        bn: `ব্যাগে যোগ করুন · ₹${activeUnitPrice}`,
                      })}
                    </span>
                  </button>
                </div>
              </div>
            </div>

            {/* RIGHT: Design Generator, Unlimited Library, Upload & Layer Inspector */}
            <div className="lg:w-[52%] flex flex-col overflow-hidden bg-slate-900">
              {/* Tool Tabs */}
              <div className="grid grid-cols-4 border-b border-slate-800 bg-slate-950/60 text-xs shrink-0">
                <button
                  type="button"
                  onClick={() => setToolTab('generate')}
                  className={`py-3 px-2 font-semibold flex items-center justify-center gap-1.5 border-b-2 transition-colors cursor-pointer ${
                    toolTab === 'generate'
                      ? 'border-amber-400 text-amber-300 bg-slate-900'
                      : 'border-transparent text-slate-400 hover:text-white'
                  }`}
                >
                  <Wand2 className="w-3.5 h-3.5" />
                  <span className="truncate">
                    {pickText(lang, { en: 'Text-to-Design', hi: 'टेक्स्ट डिज़ाइन', bn: 'টেক্সট ডিজাইন' })}
                  </span>
                </button>
                <button
                  type="button"
                  onClick={() => setToolTab('unlimited')}
                  className={`py-3 px-2 font-semibold flex items-center justify-center gap-1.5 border-b-2 transition-colors cursor-pointer ${
                    toolTab === 'unlimited'
                      ? 'border-amber-400 text-amber-300 bg-slate-900'
                      : 'border-transparent text-slate-400 hover:text-white'
                  }`}
                >
                  <Sparkles className="w-3.5 h-3.5" />
                  <span className="truncate">
                    {pickText(lang, { en: 'Unlimited Art', hi: 'अनलिमिटेड आर्ट', bn: 'আনলিমিটেড আর্ট' })}
                  </span>
                </button>
                <button
                  type="button"
                  onClick={() => setToolTab('text')}
                  className={`py-3 px-2 font-semibold flex items-center justify-center gap-1.5 border-b-2 transition-colors cursor-pointer ${
                    toolTab === 'text'
                      ? 'border-amber-400 text-amber-300 bg-slate-900'
                      : 'border-transparent text-slate-400 hover:text-white'
                  }`}
                >
                  <Type className="w-3.5 h-3.5" />
                  <span className="truncate">
                    {pickText(lang, { en: 'Text & Upload', hi: 'टेक्स्ट व अपलोड', bn: 'টেক্সট ও আপলোড' })}
                  </span>
                </button>
                <button
                  type="button"
                  onClick={() => setToolTab('edit')}
                  className={`py-3 px-2 font-semibold flex items-center justify-center gap-1.5 border-b-2 transition-colors cursor-pointer ${
                    toolTab === 'edit'
                      ? 'border-amber-400 text-amber-300 bg-slate-900'
                      : 'border-transparent text-slate-400 hover:text-white'
                  }`}
                >
                  <Layers className="w-3.5 h-3.5" />
                  <span className="truncate">
                    {pickText(lang, { en: 'Layers', hi: 'लेयर एडिट', bn: 'লেয়ার এডিট' })} ({sideLayers.length})
                  </span>
                </button>
              </div>

              {/* Tool Content Area */}
              <div className="flex-1 overflow-y-auto p-4 sm:p-5 space-y-5 text-xs">
                {toolTab === 'generate' && (
                  <>
                    {/* Section A: Customer Text-to-Print Instant Graphic Builder */}
                    <div className="p-4 bg-slate-950 border border-slate-800 rounded-2xl space-y-3.5">
                      <div className="flex items-center justify-between gap-2">
                        <div>
                          <h3 className="text-sm font-bold text-white">
                            {pickText(lang, {
                              en: 'Customer Text-to-Design Graphic Maker',
                              hi: 'कस्टमर टेक्स्ट से कस्टम प्रिंट डिज़ाइन बनाएँ',
                              bn: 'কাস্টমারের লেখা থেকে তাৎক্ষণিক কাস্টম প্রিন্ট ডিজাইন',
                            })}
                          </h3>
                          <p className="text-[11px] text-slate-400">
                            Type English, हिन्दी or বাংলা words — auto-generates crisp print art
                          </p>
                        </div>
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 items-center">
                        <div className="bg-slate-900 border border-slate-800 rounded-xl p-2 flex items-center justify-center aspect-square">
                          <img
                            src={liveCustomStampSvgUrl}
                            alt="Custom generated graphic preview"
                            className="w-full h-full object-contain"
                          />
                        </div>

                        <div className="sm:col-span-2 space-y-2.5">
                          <input
                            type="text"
                            value={customGenText}
                            onChange={(e) => setCustomGenText(e.target.value)}
                            placeholder="Main text (e.g. আমার বাংলা / KING 07)"
                            className="w-full px-3 py-2 bg-slate-900 border border-slate-800 focus:border-amber-500 rounded-xl text-white focus:outline-none font-semibold"
                          />
                          <div className="grid grid-cols-2 gap-2">
                            <input
                              type="text"
                              value={customGenSubline}
                              onChange={(e) => setCustomGenSubline(e.target.value)}
                              placeholder="Subline"
                              className="w-full px-3 py-1.5 bg-slate-900 border border-slate-800 focus:border-amber-500 rounded-xl text-slate-200 focus:outline-none"
                            />
                            <input
                              type="text"
                              value={customGenBadge}
                              onChange={(e) => setCustomGenBadge(e.target.value)}
                              placeholder="Top badge"
                              className="w-full px-3 py-1.5 bg-slate-900 border border-slate-800 focus:border-amber-500 rounded-xl text-slate-200 focus:outline-none"
                            />
                          </div>

                          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                            <select
                              value={customGenMotif}
                              onChange={(e) => setCustomGenMotif(e.target.value as PrintMotifStyle)}
                              aria-label="Center Motif"
                              className="px-2.5 py-1.5 bg-slate-900 border border-slate-800 rounded-xl text-slate-200"
                            >
                              <option value="tiger">Motif: Tiger Emblem</option>
                              <option value="lotus">Motif: Lotus Heritage</option>
                              <option value="heart">Motif: Couple Heart</option>
                              <option value="crown">Motif: Royal Crown</option>
                              <option value="bolt">Motif: Cyber Bolt</option>
                              <option value="shield">Motif: Team Shield</option>
                              <option value="sun">Motif: Mandala Sun</option>
                              <option value="mountain">Motif: Peak Mountain</option>
                            </select>

                            <select
                              value={customGenPattern}
                              onChange={(e) =>
                                setCustomGenPattern(e.target.value as PrintPatternStyle)
                              }
                              aria-label="Artistic Background Pattern"
                              className="px-2.5 py-1.5 bg-slate-900 border border-slate-800 rounded-xl text-slate-200"
                            >
                              <option value="none">Pattern: Solid Clean</option>
                              <option value="mandala">Pattern: Heritage Mandala</option>
                              <option value="halftone">Pattern: Street Halftone</option>
                              <option value="waves">Pattern: Fluid Waves</option>
                              <option value="grid">Pattern: Cyber Grid</option>
                              <option value="stars">Pattern: Cosmic Stars</option>
                              <option value="diagonal">Pattern: Sport Stripes</option>
                            </select>

                            <select
                              value={customGenFrame}
                              onChange={(e) => setCustomGenFrame(e.target.value as PrintFrameStyle)}
                              aria-label="Frame Shape"
                              className="px-2.5 py-1.5 bg-slate-900 border border-slate-800 rounded-xl text-slate-200"
                            >
                              <option value="crest">Frame: Crest</option>
                              <option value="circle">Frame: Round Seal</option>
                              <option value="box">Frame: Street Box</option>
                              <option value="arch">Frame: Arch Emblem</option>
                              <option value="clean">Frame: Open Emblem</option>
                            </select>
                          </div>

                          <div className="flex flex-wrap items-center justify-between gap-2 pt-0.5">
                            <div className="flex items-center gap-1.5">
                              {[0, 1, 2, 3, 4, 5, 6, 7].map((idx) => (
                                <button
                                  key={idx}
                                  type="button"
                                  onClick={() => setCustomGenPalette(idx)}
                                  className={`w-5 h-5 rounded-full border cursor-pointer ${
                                    customGenPalette === idx
                                      ? 'border-white scale-110'
                                      : 'border-slate-700'
                                  }`}
                                  style={{
                                    background:
                                      idx === 0
                                        ? '#F59E0B'
                                        : idx === 1
                                        ? '#38BDF8'
                                        : idx === 2
                                        ? '#10B981'
                                        : idx === 3
                                        ? '#FB7185'
                                        : idx === 4
                                        ? '#F97316'
                                        : idx === 5
                                        ? '#22D3EE'
                                        : idx === 6
                                        ? '#EF4444'
                                        : '#A78BFA',
                                  }}
                                />
                              ))}
                            </div>

                            <div className="flex flex-wrap items-center gap-2">
                              <button
                                type="button"
                                disabled={designSuggestLoading}
                                onClick={handleSuggestPrintDesigns}
                                className="px-3 py-2 bg-gradient-to-r from-indigo-500 to-amber-500 hover:from-indigo-400 hover:to-amber-400 text-slate-950 font-bold rounded-xl cursor-pointer whitespace-nowrap flex items-center gap-1.5 disabled:opacity-60"
                              >
                                {designSuggestLoading ? (
                                  <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                                ) : (
                                  <Wand2 className="w-3.5 h-3.5" />
                                )}
                                <span>
                                  {designSuggestLoading
                                    ? pickText(lang, {
                                        en: 'Designing...',
                                        hi: 'सुझाव बन रहे हैं...',
                                        bn: 'ডিজাইন তৈরি হচ্ছে...',
                                      })
                                    : 'Generate Print Design'}
                                </span>
                              </button>

                              <button
                                type="button"
                                onClick={() => {
                                  addLayerToCurrentSide({
                                    kind: 'graphic',
                                    label: customGenText || 'Custom Emblem',
                                    offsetX: 0,
                                    offsetY: 0,
                                    scale: 100,
                                    rotation: 0,
                                    opacity: 1,
                                    imageUrl: liveCustomStampSvgUrl,
                                  });
                                  showToast(
                                    pickText(lang, {
                                      en: `Placed custom graphic on ${activeSide} side!`,
                                      hi: `${activeSide} पर डिज़ाइन लगाया गया!`,
                                      bn: `${activeSide === 'front' ? 'সামনের' : 'পেছনের'} দিকে ডিজাইন বসানো হয়েছে!`,
                                    })
                                  );
                                }}
                                className="px-3.5 py-2 bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold rounded-xl cursor-pointer whitespace-nowrap"
                              >
                                {pickText(lang, {
                                  en: `Apply to ${activeSide === 'front' ? 'Front' : 'Back'}`,
                                  hi: `${activeSide} पर लगाएँ`,
                                  bn: `${activeSide === 'front' ? 'ফ্রন্টে' : 'ব্যাকে'} বসান`,
                                })}
                              </button>
                            </div>
                          </div>
                        </div>
                      </div>

                      {designSuggestError && (
                        <div className="p-2.5 rounded-xl bg-rose-950/50 border border-rose-800/60 text-rose-200 text-[11px]">
                          {designSuggestError}
                        </div>
                      )}

                      {suggestedPrintDesigns.length > 0 && (
                        <div className="pt-2 border-t border-slate-800/80 space-y-2.5">
                          <div className="flex items-center justify-between gap-2">
                            <span className="text-[11px] font-bold text-amber-300 flex items-center gap-1.5">
                              <Sparkles className="w-3.5 h-3.5" />
                              {pickText(lang, {
                                en: `AI Pattern & Motif Concepts for ${selectedProduct.name.en}`,
                                hi: `${selectedProduct.name.hi} के लिए AI पैटर्न और मोटिफ सुझाव`,
                                bn: `${selectedProduct.name.bn}-এর জন্য AI প্যাটার্ন ও মোটিফ সাজেশন`,
                              })}
                            </span>
                          </div>

                          <div className="grid grid-cols-1 gap-2.5">
                            {suggestedPrintDesigns.map((concept, idx) => {
                              const thumbUrl = buildVectorPrintStampSvg({
                                headline: concept.headline,
                                subline: concept.subline,
                                badgeText: concept.badgeText,
                                motif: concept.motif,
                                paletteIndex: concept.paletteIndex,
                                frameStyle: concept.frameStyle,
                                pattern: concept.pattern,
                              });
                              return (
                                <div
                                  key={`${concept.conceptTitle}-${idx}`}
                                  className="p-2.5 rounded-xl bg-slate-900/90 border border-slate-800 hover:border-amber-500/50 flex items-center gap-3 transition-colors"
                                >
                                  <img
                                    src={thumbUrl}
                                    alt={concept.conceptTitle}
                                    className="w-16 h-16 rounded-lg bg-slate-950 border border-slate-800 object-contain shrink-0"
                                  />
                                  <div className="flex-1 min-w-0 space-y-1">
                                    <div className="flex flex-wrap items-center gap-1.5">
                                      <span className="font-bold text-white text-xs truncate">
                                        {concept.conceptTitle}
                                      </span>
                                      <span className="px-1.5 py-0.5 rounded bg-indigo-500/15 border border-indigo-500/30 text-indigo-300 text-[10px] font-semibold capitalize">
                                        {concept.pattern}
                                      </span>
                                      <span className="px-1.5 py-0.5 rounded bg-amber-500/15 border border-amber-500/30 text-amber-300 text-[10px] font-semibold capitalize">
                                        {concept.motif}
                                      </span>
                                    </div>
                                    <p className="text-[11px] text-slate-400 leading-snug line-clamp-2">
                                      {concept.reason}
                                    </p>
                                    <div className="flex flex-wrap items-center gap-2 pt-0.5">
                                      <button
                                        type="button"
                                        onClick={() => applySuggestedPrintDesign(concept, true)}
                                        className="px-2.5 py-1 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-[11px] cursor-pointer"
                                      >
                                        {pickText(lang, {
                                          en: 'Apply Design',
                                          hi: 'डिज़ाइन लगाएँ',
                                          bn: 'ডিজাইন বসান',
                                        })}
                                      </button>
                                      <button
                                        type="button"
                                        onClick={() => {
                                          applySuggestedPrintDesign(concept, false);
                                          setAiPrompt(concept.artworkPrompt);
                                          showToast(
                                            pickText(lang, {
                                              en: 'Loaded prompt into AI Artwork Generator below!',
                                              hi: 'प्रॉम्प्ट नीचे AI आर्टवर्क जनरेटर में सेट किया गया!',
                                              bn: 'প্রম্পট নিচের AI আর্টওয়ার্ক জেনারেটরে যোগ হয়েছে!',
                                            })
                                          );
                                        }}
                                        className="px-2.5 py-1 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 font-semibold text-[11px] cursor-pointer"
                                      >
                                        {pickText(lang, {
                                          en: 'Use AI Prompt',
                                          hi: 'AI प्रॉम्प्ट लें',
                                          bn: 'AI প্রম্পট নিন',
                                        })}
                                      </button>
                                    </div>
                                  </div>
                                </div>
                              );
                            })}
                          </div>
                        </div>
                      )}
                    </div>

                    {/* Section B: AI Prompt-to-Print Generator */}
                    <div className="p-4 bg-slate-950 border border-slate-800 rounded-2xl space-y-3">
                      <div>
                        <h3 className="text-sm font-bold text-white flex items-center gap-1.5">
                          <Sparkles className="w-4 h-4 text-amber-400" />
                          <span>
                            {pickText(lang, {
                              en: 'AI Prompt-to-Print Artwork Generator',
                              hi: 'AI प्रॉम्प्ट से कस्टम प्रिंट आर्ट बनाएँ',
                              bn: 'AI প্রম্পট দিয়ে কাস্টম প্রিন্ট আর্ট তৈরি করুন',
                            })}
                          </span>
                        </h3>
                        <p className="text-[11px] text-slate-400 mt-0.5">
                          Describe any custom artwork (e.g. “Golden cyber Bengal tiger graphic” or “Cute couple coffee mug illustration”)
                        </p>
                      </div>

                      <textarea
                        rows={2}
                        value={aiPrompt}
                        onChange={(e) => setAiPrompt(e.target.value)}
                        placeholder="Describe your custom T-shirt, Mug, or Phone Cover print design..."
                        className="w-full px-3 py-2 bg-slate-900 border border-slate-800 focus:border-amber-500 rounded-xl text-white placeholder:text-slate-500 focus:outline-none resize-none"
                      />

                      <div className="flex flex-wrap items-center gap-1.5">
                        {AI_PRINT_STYLES.map((st) => (
                          <button
                            key={st.id}
                            type="button"
                            onClick={() => setAiStyleId(st.id)}
                            className={`px-2.5 py-1 rounded-lg border text-[11px] font-medium cursor-pointer transition-colors ${
                              aiStyleId === st.id
                                ? 'bg-amber-500/20 border-amber-500 text-amber-300'
                                : 'bg-slate-900 border-slate-800 text-slate-400 hover:text-white'
                            }`}
                          >
                            {st.label}
                          </button>
                        ))}
                      </div>

                      {aiErrorText && (
                        <div className="p-2.5 rounded-xl bg-rose-950/50 border border-rose-800/60 text-rose-200 text-[11px]">
                          {aiErrorText}
                        </div>
                      )}

                      <button
                        type="button"
                        disabled={aiLoading || !aiPrompt.trim()}
                        onClick={handleGenerateAiPrintDesign}
                        className="w-full py-2.5 bg-gradient-to-r from-amber-500 to-rose-500 hover:from-amber-400 hover:to-rose-400 text-slate-950 font-bold rounded-xl flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50"
                      >
                        {aiLoading ? (
                          <>
                            <RefreshCw className="w-4 h-4 animate-spin" />
                            <span>{aiStatusText || 'Generating...'}</span>
                          </>
                        ) : (
                          <>
                            <Sparkles className="w-4 h-4" />
                            <span>
                              {pickText(lang, {
                                en: 'Generate AI Design & Apply to Product',
                                hi: 'AI डिज़ाइन बनाएँ और प्रोडक्ट पर लगाएँ',
                                bn: 'AI ডিজাইন তৈরি করে প্রোডাক্টে বসান',
                              })}
                            </span>
                          </>
                        )}
                      </button>
                    </div>
                  </>
                )}

                {toolTab === 'unlimited' && (
                  <div className="space-y-4">
                    <div className="flex flex-col sm:flex-row gap-2">
                      <input
                        type="text"
                        value={unlimitedKeyword}
                        onChange={(e) => setUnlimitedKeyword(e.target.value)}
                        placeholder={pickText(lang, {
                          en: 'Optional: stamp your custom word on every design...',
                          hi: 'वैकल्पिक: सभी डिज़ाइन पर अपना नाम लिखें...',
                          bn: 'ঐচ্ছিক: সব ডিজাইনে নিজের নাম/শব্দ বসান...',
                        })}
                        className="flex-1 px-3 py-2 bg-slate-950 border border-slate-800 focus:border-amber-500 rounded-xl text-white focus:outline-none"
                      />
                      <button
                        type="button"
                        onClick={() => setRemixSeed((s) => s + 1)}
                        className="px-3.5 py-2 bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold rounded-xl flex items-center justify-center gap-1.5 cursor-pointer whitespace-nowrap"
                      >
                        <RefreshCw className="w-3.5 h-3.5" />
                        <span>
                          {pickText(lang, {
                            en: 'Generate More Designs',
                            hi: 'और नए डिज़ाइन बनाएँ',
                            bn: 'নতুন ডিজাইন তৈরি করুন',
                          })}
                        </span>
                      </button>
                    </div>

                    {/* Category Filter Chips */}
                    <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
                      {DESIGN_CATEGORIES.map((cat) => (
                        <button
                          key={cat.id}
                          type="button"
                          onClick={() => setDesignCategory(cat.id)}
                          className={`px-3 py-1.5 rounded-xl border text-[11px] font-semibold whitespace-nowrap cursor-pointer transition-colors shrink-0 ${
                            designCategory === cat.id
                              ? 'bg-slate-800 border-amber-400 text-amber-300'
                              : 'bg-slate-950 border-slate-800 text-slate-400 hover:text-white'
                          }`}
                        >
                          {pickText(lang, cat.label)}
                        </button>
                      ))}
                    </div>

                    <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
                      {filteredCuratedDesigns.map((design) => (
                        <button
                          key={design.id}
                          type="button"
                          onClick={() => {
                            addLayerToCurrentSide({
                              kind: 'graphic',
                              label: design.title,
                              offsetX: 0,
                              offsetY: 0,
                              scale: 98,
                              rotation: 0,
                              opacity: 1,
                              imageUrl: design.svgDataUrl,
                            });
                            showToast(`Placed "${design.title}" on ${activeSide}`);
                          }}
                          className="p-2.5 bg-slate-950 border border-slate-800 hover:border-amber-500/60 rounded-xl text-left transition-all cursor-pointer group"
                        >
                          <div className="aspect-square rounded-lg bg-slate-900 flex items-center justify-center p-2 mb-2 overflow-hidden">
                            <img
                              src={design.svgDataUrl}
                              alt={design.title}
                              className="w-full h-full object-contain group-hover:scale-105 transition-transform"
                            />
                          </div>
                          <div className="font-semibold text-slate-200 truncate text-[11px]">
                            {design.title}
                          </div>
                        </button>
                      ))}
                    </div>
                  </div>
                )}

                {toolTab === 'text' && (
                  <div className="space-y-4">
                    {/* Add Quick Editable Text */}
                    <div className="p-4 bg-slate-950 border border-slate-800 rounded-2xl space-y-3">
                      <h3 className="text-sm font-bold text-white">
                        {pickText(lang, {
                          en: 'Add Custom Editable Text Layer',
                          hi: 'कस्टम टेक्स्ट लेयर जोड़ें',
                          bn: 'কাস্টম টেক্সট লেয়ার যোগ করুন',
                        })}
                      </h3>
                      <div className="flex gap-2">
                        <input
                          type="text"
                          value={quickTextInput}
                          onChange={(e) => setQuickTextInput(e.target.value)}
                          placeholder="Type name, jersey number, quote (EN/HI/BN)..."
                          className="flex-1 px-3 py-2 bg-slate-900 border border-slate-800 focus:border-amber-500 rounded-xl text-white focus:outline-none"
                        />
                        <button
                          type="button"
                          onClick={handleAddQuickTextLayer}
                          className="px-4 py-2 bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold rounded-xl cursor-pointer whitespace-nowrap"
                        >
                          + Add Text
                        </button>
                      </div>
                    </div>

                    {/* Upload Own Photo / Logo */}
                    <div className="p-4 bg-slate-950 border border-slate-800 rounded-2xl space-y-2.5">
                      <h3 className="text-sm font-bold text-white">
                        {pickText(lang, {
                          en: 'Upload Customer Photo or Shop Logo',
                          hi: 'कस्टमर फ़ोटो या दुकान लोगो अपलोड करें',
                          bn: 'নিজের ছবি বা দোকানের লোগো আপলোড করুন',
                        })}
                      </h3>
                      <p className="text-[11px] text-slate-400">
                        Supports PNG, JPG, WEBP &amp; clean SVG logos up to 12MB.
                      </p>
                      <input
                        ref={fileInputRef}
                        type="file"
                        accept="image/png,image/jpeg,image/webp,image/svg+xml"
                        onChange={handleUploadCustomerFile}
                        className="hidden"
                      />
                      <button
                        type="button"
                        onClick={() => fileInputRef.current?.click()}
                        className="w-full py-2.5 bg-slate-900 hover:bg-slate-800 border border-slate-700 text-slate-100 font-semibold rounded-xl flex items-center justify-center gap-2 cursor-pointer"
                      >
                        <Upload className="w-4 h-4 text-amber-400" />
                        <span>Choose Image / Logo from Device</span>
                      </button>
                    </div>

                    {/* Import Active Studio Canvas */}
                    <div className="p-4 bg-slate-950 border border-slate-800 rounded-2xl space-y-2.5">
                      <h3 className="text-sm font-bold text-white">
                        {pickText(lang, {
                          en: 'Import Current Main Studio Canvas',
                          hi: 'मुख्य कैनवास का डिज़ाइन सीधे प्रोडक्ट पर लाएँ',
                          bn: 'মূল ক্যানভাসের ডিজাইন সরাসরি প্রিন্টে আনুন',
                        })}
                      </h3>
                      <p className="text-[11px] text-slate-400">
                        Already created a logo, banner, or badge on the main workspace? Place it straight on your T-Shirt, Mug, or Phone Cover.
                      </p>
                      <button
                        type="button"
                        onClick={handleImportMainCanvas}
                        className="w-full py-2.5 bg-amber-500/15 hover:bg-amber-500/25 border border-amber-500/40 text-amber-300 font-bold rounded-xl flex items-center justify-center gap-2 cursor-pointer"
                      >
                        <Layers className="w-4 h-4" />
                        <span>Import "{mainProjectTitle || 'Current Canvas'}"</span>
                      </button>
                    </div>
                  </div>
                )}

                {toolTab === 'edit' && (
                  <div className="space-y-4">
                    {/* Layer List for Active Side */}
                    <div className="space-y-2">
                      <div className="flex items-center justify-between">
                        <span className="font-bold text-slate-200">
                          {activeSide === 'front' ? 'Front Side Layers' : 'Back Side Layers'} (
                          {sideLayers.length})
                        </span>
                      </div>

                      {sideLayers.length === 0 ? (
                        <div className="p-4 bg-slate-950 border border-slate-800 rounded-xl text-center text-slate-400">
                          No layers on this side yet. Use Text-to-Design or Unlimited Art tabs.
                        </div>
                      ) : (
                        <div className="space-y-1.5">
                          {sideLayers.map((l) => (
                            <div
                              key={l.id}
                              onClick={() => setSelectedLayerId(l.id)}
                              className={`p-2.5 rounded-xl border flex items-center justify-between gap-2 cursor-pointer ${
                                l.id === selectedLayerId
                                  ? 'bg-amber-500/10 border-amber-500/60'
                                  : 'bg-slate-950 border-slate-800 hover:border-slate-700'
                              }`}
                            >
                              <div className="min-w-0 flex items-center gap-2">
                                <span className="text-[10px] font-bold uppercase px-1.5 py-0.5 rounded bg-slate-800 text-slate-300">
                                  {l.kind}
                                </span>
                                <span className="font-semibold text-white truncate">{l.label}</span>
                              </div>
                              <div className="flex items-center gap-1 shrink-0">
                                <button
                                  type="button"
                                  title="Duplicate"
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    handleDuplicateLayer(l);
                                  }}
                                  className="p-1.5 rounded-lg hover:bg-slate-800 text-slate-400 hover:text-white cursor-pointer"
                                >
                                  <Copy className="w-3.5 h-3.5" />
                                </button>
                                <button
                                  type="button"
                                  title="Delete"
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    handleDeleteLayer(l.id);
                                  }}
                                  className="p-1.5 rounded-lg hover:bg-rose-500/20 text-slate-400 hover:text-rose-400 cursor-pointer"
                                >
                                  <Trash2 className="w-3.5 h-3.5" />
                                </button>
                              </div>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>

                    {/* Selected Layer Inspector */}
                    {selectedLayer && selectedLayer.side === activeSide && (
                      <div className="p-4 bg-slate-950 border border-slate-800 rounded-2xl space-y-3.5">
                        <div className="flex items-center justify-between">
                          <span className="font-bold text-amber-300">
                            Edit: {selectedLayer.label}
                          </span>
                          <button
                            type="button"
                            onClick={() =>
                              updateLayer(selectedLayer.id, { offsetX: 0, offsetY: 0, rotation: 0 })
                            }
                            className="px-2.5 py-1 rounded-lg bg-slate-900 border border-slate-700 text-[11px] text-slate-300 hover:text-white flex items-center gap-1 cursor-pointer"
                          >
                            <Crosshair className="w-3 h-3" />
                            <span>Center</span>
                          </button>
                        </div>

                        {selectedLayer.kind === 'text' && (
                          <div className="space-y-2.5">
                            <input
                              type="text"
                              value={selectedLayer.text || ''}
                              onChange={(e) =>
                                updateLayer(selectedLayer.id, {
                                  text: e.target.value,
                                  label: e.target.value.slice(0, 18) || 'Text',
                                })
                              }
                              className="w-full px-3 py-2 bg-slate-900 border border-slate-800 rounded-xl text-white font-semibold"
                            />
                            <div className="grid grid-cols-2 gap-2">
                              <select
                                value={selectedLayer.fontFamily || FONT_OPTIONS[0].value}
                                onChange={(e) =>
                                  updateLayer(selectedLayer.id, { fontFamily: e.target.value })
                                }
                                className="px-2.5 py-1.5 bg-slate-900 border border-slate-800 rounded-xl text-slate-200"
                              >
                                {FONT_OPTIONS.map((f) => (
                                  <option key={f.value} value={f.value}>
                                    {f.label}
                                  </option>
                                ))}
                              </select>
                              <div className="flex items-center gap-1.5 flex-wrap">
                                <Palette className="w-3.5 h-3.5 text-slate-400" />
                                {LAYER_COLOR_SWATCHES.map((hex) => (
                                  <button
                                    key={hex}
                                    type="button"
                                    onClick={() => updateLayer(selectedLayer.id, { color: hex })}
                                    style={{ backgroundColor: hex }}
                                    className={`w-4 h-4 rounded-full border cursor-pointer ${
                                      selectedLayer.color === hex
                                        ? 'border-amber-400 scale-110'
                                        : 'border-slate-600'
                                    }`}
                                  />
                                ))}
                              </div>
                            </div>
                          </div>
                        )}

                        <div className="space-y-2">
                          <label className="flex items-center justify-between text-slate-300">
                            <span>Print Scale Size</span>
                            <span className="font-mono tabular-nums">{selectedLayer.scale}%</span>
                          </label>
                          <input
                            type="range"
                            min={25}
                            max={180}
                            value={selectedLayer.scale}
                            onChange={(e) =>
                              updateLayer(selectedLayer.id, { scale: Number(e.target.value) })
                            }
                            className="w-full accent-amber-500"
                          />
                          <div className="flex items-center gap-1.5 flex-wrap pt-0.5">
                            {[
                              { label: 'Pocket (45%)', val: 45 },
                              { label: 'Chest (75%)', val: 75 },
                              { label: 'Standard (100%)', val: 100 },
                              { label: 'Oversized (135%)', val: 135 },
                            ].map((preset) => (
                              <button
                                key={preset.val}
                                type="button"
                                onClick={() => updateLayer(selectedLayer.id, { scale: preset.val })}
                                className={`px-2 py-1 rounded-lg border text-[10px] font-semibold cursor-pointer ${
                                  selectedLayer.scale === preset.val
                                    ? 'bg-amber-500/20 border-amber-400 text-amber-300'
                                    : 'bg-slate-900 border-slate-800 text-slate-400 hover:text-white'
                                }`}
                              >
                                {preset.label}
                              </button>
                            ))}
                          </div>
                        </div>

                        <div className="space-y-2">
                          <label className="flex items-center justify-between text-slate-300">
                            <span className="flex items-center gap-1">
                              <RotateCw className="w-3.5 h-3.5" />
                              Rotation
                            </span>
                            <span className="font-mono tabular-nums">{selectedLayer.rotation}°</span>
                          </label>
                          <input
                            type="range"
                            min={-180}
                            max={180}
                            value={selectedLayer.rotation}
                            onChange={(e) =>
                              updateLayer(selectedLayer.id, { rotation: Number(e.target.value) })
                            }
                            className="w-full accent-amber-500"
                          />
                        </div>

                        <div className="space-y-2">
                          <label className="flex items-center justify-between text-slate-300">
                            <span>Opacity</span>
                            <span className="font-mono tabular-nums">
                              {Math.round(selectedLayer.opacity * 100)}%
                            </span>
                          </label>
                          <input
                            type="range"
                            min={20}
                            max={100}
                            value={Math.round(selectedLayer.opacity * 100)}
                            onChange={(e) =>
                              updateLayer(selectedLayer.id, {
                                opacity: Number(e.target.value) / 100,
                              })
                            }
                            className="w-full accent-amber-500"
                          />
                        </div>
                      </div>
                    )}
                  </div>
                )}
              </div>
            </div>
          </div>
        )}

        {/* Toast Feedback */}
        {toastMsg && (
          <div className="fixed bottom-6 left-1/2 -translate-x-1/2 z-50 px-4 py-2 rounded-xl bg-slate-950 border border-amber-500/60 text-amber-200 text-xs font-semibold shadow-xl">
            {toastMsg}
          </div>
        )}

        {/* Slide-Over Print Cart & Order Drawer */}
        {isCartOpen && (
          <div className="absolute inset-0 z-40 bg-black/70 backdrop-blur-sm flex justify-end">
            <div className="w-full max-w-md bg-slate-950 border-l border-slate-800 h-full flex flex-col shadow-2xl">
              <div className="flex items-center justify-between px-5 py-4 border-b border-slate-800">
                <div className="flex items-center gap-2">
                  <ShoppingBag className="w-4 h-4 text-amber-400" />
                  <h3 className="text-sm font-bold text-white">
                    {pickText(lang, {
                      en: `Your Print Bag (${totalCartItems})`,
                      hi: `आपका प्रिंट बैग (${totalCartItems})`,
                      bn: `আপনার প্রিন্ট ব্যাগ (${totalCartItems})`,
                    })}
                  </h3>
                </div>
                <button
                  type="button"
                  onClick={() => setIsCartOpen(false)}
                  className="p-1.5 hover:bg-slate-800 rounded-lg text-slate-400 hover:text-white cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <div className="flex-1 overflow-y-auto p-4 space-y-4 text-xs">
                {orderReceipt ? (
                  <div className="p-4 bg-emerald-500/10 border border-emerald-500/40 rounded-2xl space-y-3">
                    <div className="flex items-center gap-2 text-emerald-300 font-bold text-sm">
                      <CheckCircle2 className="w-5 h-5" />
                      <span>Order Confirmed · #{orderReceipt.orderId}</span>
                    </div>
                    <p className="text-slate-300 leading-relaxed">
                      {pickText(lang, {
                        en: 'Your custom print order summary is saved. Copy it to send directly on WhatsApp or download your print files from the designer.',
                        hi: 'आपका कस्टम प्रिंट ऑर्डर सेव हो गया है। इसे WhatsApp पर भेजने के लिए कॉपी करें।',
                        bn: 'আপনার কাস্টম প্রিন্ট অর্ডার সংরক্ষিত হয়েছে। WhatsApp-এ পাঠাতে অর্ডার ডিটেইল কপি করুন।',
                      })}
                    </p>
                    <div className="p-3 bg-slate-900 rounded-xl border border-slate-800 space-y-1 text-[11px] text-slate-300">
                      <div>
                        <strong>Customer:</strong> {orderReceipt.customerName} ({orderReceipt.phone})
                      </div>
                      <div>
                        <strong>Delivery:</strong> {orderReceipt.address}
                      </div>
                      <div className="font-bold text-amber-400 tabular-nums pt-1">
                        Total: ₹{orderReceipt.totalInr} ({orderReceipt.paymentMethod.toUpperCase()})
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        void navigator.clipboard?.writeText(buildOrderWhatsAppText(orderReceipt));
                        setCopiedWhatsApp(true);
                        setTimeout(() => setCopiedWhatsApp(false), 2000);
                      }}
                      className="w-full py-2.5 bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold rounded-xl flex items-center justify-center gap-1.5 cursor-pointer"
                    >
                      {copiedWhatsApp ? <Check className="w-4 h-4" /> : <Copy className="w-4 h-4" />}
                      <span>
                        {copiedWhatsApp ? 'Copied Order Sheet!' : 'Copy WhatsApp Order Summary'}
                      </span>
                    </button>
                  </div>
                ) : cart.length === 0 ? (
                  <div className="text-center py-12 text-slate-400 space-y-2">
                    <ShoppingBag className="w-8 h-8 mx-auto text-slate-600" />
                    <p>Your print bag is empty. Customize a T-Shirt, Mug, or Phone Cover first.</p>
                  </div>
                ) : (
                  <>
                    <div className="space-y-3">
                      {cart.map((item) => (
                        <div
                          key={item.cartId}
                          className="p-3 bg-slate-900 border border-slate-800 rounded-xl space-y-2.5"
                        >
                          <div className="flex gap-3">
                            {item.frontPreviewUrl || item.backPreviewUrl ? (
                              <img
                                src={item.frontPreviewUrl || item.backPreviewUrl}
                                alt={item.productName}
                                className="w-16 h-20 rounded-lg object-cover border border-slate-800 shrink-0"
                              />
                            ) : (
                              <div
                                style={{ backgroundColor: item.colorHex }}
                                className="w-16 h-20 rounded-lg border border-slate-700 shrink-0"
                              />
                            )}
                            <div className="flex-1 min-w-0 space-y-1">
                              <div className="font-bold text-white truncate">
                                {item.productName}
                              </div>
                              <div className="text-[11px] text-slate-400">
                                {item.colorName} · {item.sizeOrModel} · {item.finish}
                              </div>
                              <div className="text-[11px] text-slate-400 truncate">
                                Front: {item.frontSummary} | Back: {item.backSummary}
                              </div>
                              <div className="flex items-center justify-between pt-1">
                                <div className="flex items-center gap-1.5 bg-slate-950 border border-slate-800 rounded-lg px-1.5 py-0.5">
                                  <button
                                    type="button"
                                    onClick={() => updateCartQty(item.cartId, -1)}
                                    className="p-1 text-slate-400 hover:text-white cursor-pointer"
                                  >
                                    <Minus className="w-3 h-3" />
                                  </button>
                                  <span className="font-bold text-white px-1 tabular-nums">
                                    {item.quantity}
                                  </span>
                                  <button
                                    type="button"
                                    onClick={() => updateCartQty(item.cartId, 1)}
                                    className="p-1 text-slate-400 hover:text-white cursor-pointer"
                                  >
                                    <Plus className="w-3 h-3" />
                                  </button>
                                </div>
                                <span className="font-extrabold text-amber-400 tabular-nums">
                                  ₹{item.unitPriceInr * item.quantity}
                                </span>
                              </div>
                            </div>
                          </div>
                        </div>
                      ))}
                    </div>

                    {/* Customer Order Form */}
                    <form onSubmit={handlePlaceOrder} className="space-y-2.5 pt-2 border-t border-slate-800">
                      <div className="font-bold text-white">Delivery &amp; Print Order Details</div>
                      <input
                        type="text"
                        required
                        value={customerName}
                        onChange={(e) => setCustomerName(e.target.value)}
                        placeholder="Customer Full Name *"
                        className="w-full px-3 py-2 bg-slate-900 border border-slate-800 rounded-xl text-white"
                      />
                      <input
                        type="tel"
                        required
                        value={customerPhone}
                        onChange={(e) => setCustomerPhone(e.target.value)}
                        placeholder="WhatsApp / Mobile Number *"
                        className="w-full px-3 py-2 bg-slate-900 border border-slate-800 rounded-xl text-white"
                      />
                      <textarea
                        rows={2}
                        required
                        value={customerAddress}
                        onChange={(e) => setCustomerAddress(e.target.value)}
                        placeholder="Delivery Address, City & PIN Code *"
                        className="w-full px-3 py-2 bg-slate-900 border border-slate-800 rounded-xl text-white resize-none"
                      />
                      <div className="grid grid-cols-2 gap-2">
                        <button
                          type="button"
                          onClick={() => setPaymentMethod('cod')}
                          className={`py-2 rounded-xl border font-semibold cursor-pointer ${
                            paymentMethod === 'cod'
                              ? 'bg-amber-500/20 border-amber-500 text-amber-300'
                              : 'bg-slate-900 border-slate-800 text-slate-400'
                          }`}
                        >
                          Cash on Delivery
                        </button>
                        <button
                          type="button"
                          onClick={() => setPaymentMethod('upi')}
                          className={`py-2 rounded-xl border font-semibold cursor-pointer ${
                            paymentMethod === 'upi'
                              ? 'bg-amber-500/20 border-amber-500 text-amber-300'
                              : 'bg-slate-900 border-slate-800 text-slate-400'
                          }`}
                        >
                          Pay via UPI
                        </button>
                      </div>
                      <button
                        type="submit"
                        className="w-full py-2.5 bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold rounded-xl cursor-pointer tabular-nums"
                      >
                        Confirm Print Order · ₹{cartSubtotal}
                      </button>
                    </form>
                  </>
                )}
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
