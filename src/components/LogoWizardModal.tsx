import React, { useState, useEffect } from 'react';
import { X, Shield, Palette, Check, RefreshCw } from 'lucide-react';
import { DesignProject, DesignLayer, AppLanguage } from '../types/design';
import { useLanguage, pickText, UI_TRANSLATIONS } from '../i18n/LanguageContext';
import { authFetch } from '../utils/authFetch';

interface LogoWizardModalProps {
  isOpen: boolean;
  onClose: () => void;
  onApplyLogo: (logoProject: Partial<DesignProject>) => void;
}

const LOGO_STYLES = [
  {
    id: 'heritage-seal',
    label: { en: 'Heritage Gold Seal', hi: 'पारंपरिक स्वर्ण मुहर', bn: 'ঐতিহ্যবাহী স্বর্ণ সিল' },
    motif: 'kalash',
  },
  {
    id: 'sacred-diya',
    label: { en: 'Auspicious Diya Emblem', hi: 'शुभ दीपक प्रतीक', bn: 'মাটির প্রদীপ ও মঙ্গল চিহ্ন' },
    motif: 'diya',
  },
  {
    id: 'lotus-mandala',
    label: { en: 'Lotus & Mandala Emblem', hi: 'कमल और मंडला लोगो', bn: 'পদ্মফুল ও আলপনা নকশা' },
    motif: 'lotus',
  },
  {
    id: 'pure-emblem',
    label: { en: '100% Quality Stamp', hi: '१००% शुद्धता स्टैम्प', bn: '১০০% খাঁটি মানের প্রতীক' },
    motif: 'verified_seal',
  },
  {
    id: 'ai-concept',
    label: { en: 'AI Generated Concept Logo', hi: 'AI जनरेटेड कॉन्सेप्ट लोगो', bn: 'AI জেনারেটেড কনসেপ্ট লোগো' },
    motif: 'ai',
  },
];

const COLOR_PALETTES = [
  { id: 'gold-navy', name: 'Royal Gold & Navy', primary: '#FACC15', secondary: '#D97706', bg: '#0F172A' },
  { id: 'crimson-gold', name: 'Crimson & Gold', primary: '#FDE047', secondary: '#F59E0B', bg: '#450A0A' },
  { id: 'peacock-emerald', name: 'Peacock Emerald', primary: '#34D399', secondary: '#F59E0B', bg: '#064E3B' },
  { id: 'modern-slate', name: 'Charcoal & White', primary: '#FFFFFF', secondary: '#94A3B8', bg: '#020617' },
  { id: 'terracotta', name: 'Terracotta Amber', primary: '#FDBA74', secondary: '#FB923C', bg: '#7C2D12' },
];

const LOGO_DEFAULTS: Record<AppLanguage, { brandName: string; englishName: string; tagline: string; purity: string }> = {
  en: {
    brandName: 'SWARNAKAMAL',
    englishName: 'HERITAGE JEWELLERS & CRAFTS',
    tagline: 'ESTABLISHED 1975',
    purity: '★ 100% CERTIFIED QUALITY ★',
  },
  hi: {
    brandName: 'स्वर्णकमल',
    englishName: 'SWARNAKAMAL JEWELLERS',
    tagline: 'स्थापित १९७५ · Estd. 1975',
    purity: '★ १००% हॉलमार्क शुद्धता ★',
  },
  bn: {
    brandName: 'স্বর্ণকমল',
    englishName: 'SWARNAKAMAL JEWELLERS',
    tagline: 'স্থাপিত ১৯৭৫ · Estd. 1975',
    purity: '★ ১০০% হলমার্ক যুক্ত স্বর্ণালঙ্কার ★',
  },
};

export const LogoWizardModal: React.FC<LogoWizardModalProps> = ({
  isOpen,
  onClose,
  onApplyLogo,
}) => {
  const { lang, t } = useLanguage();
  const [contentLang, setContentLang] = useState<AppLanguage>(lang);
  const [brandName, setBrandName] = useState(LOGO_DEFAULTS[lang].brandName);
  const [englishName, setEnglishName] = useState(LOGO_DEFAULTS[lang].englishName);
  const [tagline, setTagline] = useState(LOGO_DEFAULTS[lang].tagline);
  const [purityText, setPurityText] = useState(LOGO_DEFAULTS[lang].purity);
  const [styleId, setStyleId] = useState('heritage-seal');
  const [colorId, setColorId] = useState('gold-navy');
  const [isGeneratingAi, setIsGeneratingAi] = useState(false);
  const [aiError, setAiError] = useState<string | null>(null);

  useEffect(() => {
    if (isOpen) {
      setContentLang(lang);
      setBrandName(LOGO_DEFAULTS[lang].brandName);
      setEnglishName(LOGO_DEFAULTS[lang].englishName);
      setTagline(LOGO_DEFAULTS[lang].tagline);
      setPurityText(LOGO_DEFAULTS[lang].purity);
    }
  }, [isOpen, lang]);

  if (!isOpen) return null;

  const currentColor = COLOR_PALETTES.find((c) => c.id === colorId) || COLOR_PALETTES[0];
  const currentStyle = LOGO_STYLES.find((s) => s.id === styleId) || LOGO_STYLES[0];

  const handleContentLangChange = (nextLang: AppLanguage) => {
    setContentLang(nextLang);
    setBrandName(LOGO_DEFAULTS[nextLang].brandName);
    setEnglishName(LOGO_DEFAULTS[nextLang].englishName);
    setTagline(LOGO_DEFAULTS[nextLang].tagline);
    setPurityText(LOGO_DEFAULTS[nextLang].purity);
  };

  const handleGenerateLogo = async () => {
    let aiImageUrl: string | undefined;

    if (styleId === 'ai-concept') {
      setIsGeneratingAi(true);
      setAiError(null);
      try {
        const prompt = `Minimalist vector mascot logo emblem for "${englishName || brandName}", clean lines, gold and amber colors, dark background, flat vector graphic, professional brand insignia, 8k resolution`;
        const res = await authFetch('/api/generate-image', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            prompt,
            width: 800,
            height: 800,
            provider: 'auto',
          }),
        });
        const data = await res.json();
        if (data.success && data.imageUrl) {
          aiImageUrl = data.imageUrl;
        } else {
          setAiError(data.error || 'AI generation service unavailable. Creating vector SVG logo.');
        }
      } catch {
        setAiError('AI service unavailable. Creating vector SVG logo.');
      } finally {
        setIsGeneratingAi(false);
      }
    }

    const titleFont =
      contentLang === 'hi'
        ? 'Noto Sans Devanagari'
        : contentLang === 'bn'
        ? 'Hind Siliguri'
        : 'Outfit';
    const bodyFont =
      contentLang === 'hi'
        ? 'Hind'
        : contentLang === 'bn'
        ? 'Noto Sans Bengali'
        : 'Plus Jakarta Sans';

    const layers: DesignLayer[] = [];

    if (aiImageUrl) {
      layers.push({
        id: `ai-logo-bg-${Date.now()}`,
        type: 'image',
        name: 'AI Logo Artwork',
        x: 100,
        y: 80,
        width: 600,
        height: 600,
        rotation: 0,
        opacity: 1,
        src: aiImageUrl,
      });
    } else {
      layers.push({
        id: `logo-outer-ring-${Date.now()}`,
        type: 'shape',
        name: 'Outer Gold Ring',
        x: 100,
        y: 100,
        width: 600,
        height: 600,
        rotation: 0,
        opacity: 1,
        shapeType: 'circle',
        fillColor: 'transparent',
        strokeColor: currentColor.secondary,
        strokeWidth: 8,
      });

      layers.push({
        id: `logo-inner-ring-${Date.now()}`,
        type: 'shape',
        name: 'Inner Decorative Ring',
        x: 130,
        y: 130,
        width: 540,
        height: 540,
        rotation: 0,
        opacity: 0.7,
        shapeType: 'circle',
        fillColor: 'transparent',
        strokeColor: currentColor.primary,
        strokeWidth: 3,
      });

      const motifKey = currentStyle.motif === 'ai' ? 'kalash' : currentStyle.motif;
      layers.push({
        id: `logo-motif-${Date.now()}`,
        type: 'motif',
        name: 'Center Emblem Motif',
        x: 325,
        y: 220,
        width: 150,
        height: 150,
        rotation: 0,
        opacity: 1,
        motifKey,
        fillColor: currentColor.primary,
      });
    }

    layers.push({
      id: `logo-text-name-${Date.now()}`,
      type: 'text',
      name: 'Brand Name',
      x: 400,
      y: 435,
      width: 500,
      height: 60,
      rotation: 0,
      opacity: 1,
      text: brandName || LOGO_DEFAULTS[contentLang].brandName,
      fontFamily: titleFont,
      fontSize: contentLang === 'en' ? 46 : 54,
      fontWeight: '800',
      color: currentColor.primary,
      textAlign: 'center',
      letterSpacing: 2,
      lineHeight: 1.1,
    });

    if (englishName) {
      layers.push({
        id: `logo-text-en-${Date.now()}`,
        type: 'text',
        name: 'Subtitle / English Name',
        x: 400,
        y: 500,
        width: 500,
        height: 30,
        rotation: 0,
        opacity: 1,
        text: englishName,
        fontFamily: 'Outfit',
        fontSize: 18,
        fontWeight: '700',
        color: '#FFFFFF',
        textAlign: 'center',
        letterSpacing: 4,
        lineHeight: 1.2,
      });
    }

    if (tagline) {
      layers.push({
        id: `logo-text-tag-${Date.now()}`,
        type: 'text',
        name: 'Estd Tagline',
        x: 400,
        y: 550,
        width: 400,
        height: 25,
        rotation: 0,
        opacity: 1,
        text: tagline,
        fontFamily: bodyFont,
        fontSize: 16,
        fontWeight: '600',
        color: currentColor.secondary,
        textAlign: 'center',
        letterSpacing: 1,
        lineHeight: 1.2,
      });
    }

    if (purityText) {
      layers.push({
        id: `logo-text-badge-${Date.now()}`,
        type: 'text',
        name: 'Purity Hallmark Badge',
        x: 400,
        y: 605,
        width: 380,
        height: 36,
        rotation: 0,
        opacity: 1,
        text: purityText,
        fontFamily: bodyFont,
        fontSize: 16,
        fontWeight: '700',
        color: '#78350F',
        textAlign: 'center',
        letterSpacing: 1,
        lineHeight: 1.2,
        hasBgBadge: true,
        bgBadgeColor: currentColor.primary,
        bgBadgeRadius: 18,
        bgBadgePaddingX: 18,
        bgBadgePaddingY: 6,
      });
    }

    onApplyLogo({
      title: `${brandName}-Logo`,
      width: 800,
      height: 800,
      mode: 'logo',
      background: {
        type: 'solid',
        color: currentColor.bg,
        scrimOpacity: 0,
        scrimColor: '#000000',
        blur: 0,
      },
      layers,
      selectedLayerId: layers[layers.length - 4]?.id || null,
    });

    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-black/80 backdrop-blur-sm animate-in fade-in duration-200">
      <div className="bg-slate-900 border border-slate-800 rounded-2xl w-full max-w-xl max-h-[92vh] flex flex-col shadow-2xl overflow-hidden">
        {/* Header */}
        <div className="flex items-center justify-between px-5 py-3.5 border-b border-slate-800 bg-slate-950/60">
          <div className="flex items-center gap-2">
            <div className="w-8 h-8 rounded-lg bg-amber-500/10 border border-amber-500/30 flex items-center justify-center">
              <Shield className="w-4 h-4 text-amber-400" />
            </div>
            <div>
              <h2 className="text-sm font-bold text-white">
                {pickText(lang, {
                  en: 'Logo Maker (Vector SVG & AI)',
                  hi: 'लोगो मेकर (वेक्टर SVG व AI)',
                  bn: 'লোগো মেকার (ভেক্টর SVG ও AI)',
                })}
              </h2>
              <p className="text-xs text-slate-400">
                {pickText(lang, {
                  en: 'Craft heritage seals & brand emblems in EN / HI / BN.',
                  hi: 'हिन्दी, বাংলা या English में पारंपरिक मुहर व ब्रांड लोगो बनाएँ।',
                  bn: 'বাংলা, हिन्दी বা English-এ ব্র্যান্ড লোগো ও সিল তৈরি করুন।',
                })}
              </p>
            </div>
          </div>
          <button onClick={onClose} className="p-1.5 hover:bg-slate-800 rounded-lg text-slate-400 hover:text-white">
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Body */}
        <div className="p-5 overflow-y-auto space-y-4 flex-1 text-xs">
          {/* Logo Script Selector */}
          <div className="space-y-1.5">
            <label className="font-semibold text-slate-200">
              {t(UI_TRANSLATIONS.common.designLanguage)}
            </label>
            <div className="grid grid-cols-3 gap-1.5 p-1 bg-slate-950 border border-slate-800 rounded-xl">
              {(['en', 'hi', 'bn'] as AppLanguage[]).map((code) => (
                <button
                  key={code}
                  type="button"
                  onClick={() => handleContentLangChange(code)}
                  className={`py-1.5 rounded-lg text-xs font-bold transition-colors cursor-pointer ${
                    contentLang === code
                      ? 'bg-amber-500 text-slate-950 shadow-sm'
                      : 'text-slate-400 hover:text-white'
                  }`}
                >
                  {code === 'en' ? 'English' : code === 'hi' ? 'हिन्दी (Hindi)' : 'বাংলা (Bengali)'}
                </button>
              ))}
            </div>
          </div>

          {/* Brand Name Inputs */}
          <div className="space-y-1">
            <label className="font-semibold text-slate-200">
              {pickText(lang, {
                en: 'Primary Brand Name *',
                hi: 'ब्रांड का मुख्य नाम *',
                bn: 'ব্র্যান্ডের মূল নাম *',
              })}
            </label>
            <input
              type="text"
              value={brandName}
              onChange={(e) => setBrandName(e.target.value)}
              className="w-full px-3 py-2 bg-slate-950 border border-slate-800 focus:border-amber-500 rounded-xl text-slate-100 font-bold text-sm"
            />
          </div>

          <div className="space-y-1">
            <label className="font-semibold text-slate-200">
              {pickText(lang, {
                en: 'Secondary / English Title',
                hi: 'उप-शीर्षक / अंग्रेज़ी नाम',
                bn: 'দ্বিতীয় লাইন / ইংরেজি নাম',
              })}
            </label>
            <input
              type="text"
              value={englishName}
              onChange={(e) => setEnglishName(e.target.value)}
              className="w-full px-3 py-2 bg-slate-950 border border-slate-800 focus:border-amber-500 rounded-xl text-slate-100 uppercase tracking-wider"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="space-y-1">
              <label className="font-semibold text-slate-200">
                {pickText(lang, {
                  en: 'Estd. / Tagline',
                  hi: 'स्थापना वर्ष / टैगलाइन',
                  bn: 'প্রতিষ্ঠার সাল / ট্যাগলাইন',
                })}
              </label>
              <input
                type="text"
                value={tagline}
                onChange={(e) => setTagline(e.target.value)}
                className="w-full px-3 py-2 bg-slate-950 border border-slate-800 focus:border-amber-500 rounded-xl text-slate-100"
              />
            </div>
            <div className="space-y-1">
              <label className="font-semibold text-slate-200">
                {pickText(lang, {
                  en: 'Quality Stamp Badge',
                  hi: 'गुणवत्ता बैज',
                  bn: 'কোয়ালিটি ব্যাজ',
                })}
              </label>
              <input
                type="text"
                value={purityText}
                onChange={(e) => setPurityText(e.target.value)}
                className="w-full px-3 py-2 bg-slate-950 border border-slate-800 focus:border-amber-500 rounded-xl text-slate-100"
              />
            </div>
          </div>

          {/* Logo Style Selection */}
          <div className="space-y-1.5">
            <label className="font-semibold text-slate-200">
              {pickText(lang, {
                en: 'Logo Emblem Style',
                hi: 'लोगो स्टाइल चुनें',
                bn: 'লোগোর স্টাইল',
              })}
            </label>
            <div className="space-y-1.5">
              {LOGO_STYLES.map((st) => (
                <button
                  key={st.id}
                  type="button"
                  onClick={() => setStyleId(st.id)}
                  className={`w-full p-2.5 rounded-xl border text-left transition-colors flex items-center justify-between ${
                    styleId === st.id
                      ? 'bg-amber-500/20 border-amber-500/60 text-amber-200 font-bold'
                      : 'bg-slate-950 border-slate-800 text-slate-400 hover:text-white'
                  }`}
                >
                  <span>{pickText(lang, st.label)}</span>
                  {styleId === st.id && <Check className="w-3.5 h-3.5 text-amber-400" />}
                </button>
              ))}
            </div>
          </div>

          {/* Color Palette */}
          <div className="space-y-1.5">
            <label className="font-semibold text-slate-200 flex items-center gap-1">
              <Palette className="w-3.5 h-3.5 text-amber-400" />
              <span>
                {pickText(lang, {
                  en: 'Color Theme',
                  hi: 'कलर थीम',
                  bn: 'কালার প্যালেট',
                })}
              </span>
            </label>
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
              {COLOR_PALETTES.map((pal) => (
                <button
                  key={pal.id}
                  type="button"
                  onClick={() => setColorId(pal.id)}
                  className={`p-2 rounded-xl border text-left transition-colors flex items-center gap-2 ${
                    colorId === pal.id
                      ? 'bg-amber-500/20 border-amber-500/60 text-amber-200'
                      : 'bg-slate-950 border-slate-800 text-slate-400'
                  }`}
                >
                  <div
                    className="w-4 h-4 rounded-full border border-white/20 shrink-0"
                    style={{ backgroundColor: pal.primary }}
                  />
                  <span className="truncate text-[11px] font-medium">{pal.name}</span>
                </button>
              ))}
            </div>
          </div>

          {aiError && (
            <p className="text-[11px] text-amber-400/90 bg-amber-500/10 p-2 rounded-lg border border-amber-500/20">
              {aiError}
            </p>
          )}
        </div>

        {/* Footer */}
        <div className="flex items-center justify-between px-5 py-3.5 border-t border-slate-800 bg-slate-950/70">
          <div className="text-[11px] text-slate-400">
            Vector SVG · Scalable & Editable
          </div>
          <div className="flex items-center gap-2">
            <button
              onClick={onClose}
              className="px-3.5 py-1.5 hover:bg-slate-800 text-slate-400 hover:text-white rounded-xl text-xs transition-colors"
            >
              {t(UI_TRANSLATIONS.common.cancel)}
            </button>
            <button
              onClick={handleGenerateLogo}
              disabled={isGeneratingAi || !brandName.trim()}
              className="px-4 py-2 bg-gradient-to-r from-amber-500 to-amber-600 hover:from-amber-400 hover:to-amber-500 text-slate-950 rounded-xl text-xs font-bold transition-all shadow-md shadow-amber-500/20 flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
            >
              {isGeneratingAi ? (
                <>
                  <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                  <span>{t(UI_TRANSLATIONS.common.creating)}</span>
                </>
              ) : (
                <>
                  <Check className="w-3.5 h-3.5 text-slate-950" />
                  <span>
                    {pickText(lang, {
                      en: 'Create Logo',
                      hi: 'लोगो बनाएँ',
                      bn: 'লোগো তৈরি করুন',
                    })}
                  </span>
                </>
              )}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
