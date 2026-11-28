import React, { useState, useEffect } from 'react';
import { X, Sparkles, Building2, Phone, MapPin, Tag, RefreshCw, Check } from 'lucide-react';
import { DesignProject, DesignLayer, BackgroundConfig, AppLanguage } from '../types/design';
import { useLanguage, pickText, UI_TRANSLATIONS } from '../i18n/LanguageContext';
import { authFetch } from '../utils/authFetch';

interface BannerWizardModalProps {
  isOpen: boolean;
  onClose: () => void;
  onApplyBanner: (bannerProject: Partial<DesignProject>) => void;
}

interface CategoryItem {
  id: string;
  label: { en: string; hi: string; bn: string };
  defaultName: { en: string; hi: string; bn: string };
  defaultProducts: { en: string; hi: string; bn: string };
  defaultOffer: { en: string; hi: string; bn: string };
  defaultPrice: { en: string; hi: string; bn: string };
  defaultLocation: { en: string; hi: string; bn: string };
  theme: string;
  motif: string;
}

const CATEGORIES: CategoryItem[] = [
  {
    id: 'sweets',
    label: { en: 'Sweets & Bakery', hi: 'मिष्ठान्न भंडार', bn: 'মিষ্টান্ন ভান্ডার' },
    defaultName: { en: 'Royal Sweets & Cafe', hi: 'रॉयल मिष्ठान्न भंडार', bn: 'রয়্যাল মিষ্টি ভান্ডার' },
    defaultProducts: {
      en: 'Fresh Rasgulla · Kaju Katli · Pure Ghee Jalebi',
      hi: 'शुद्ध देसी घी की मिठाइयाँ · काजू कतली · रसगुल्ला',
      bn: 'নলেন গুড়ের রসগোল্লা · কাঁচাগোল্লা · ছানার জিলিপি',
    },
    defaultOffer: { en: 'Special 20% Festive Offer!', hi: 'स्पेशल २०% त्यौहार छूट!', bn: 'স্পেশাল ২০% উৎসব ছাড়!' },
    defaultPrice: { en: 'Starting at ₹199/-', hi: 'शुरुआत मात्र ₹१९९/- से', bn: 'শুরু মাত্র ₹১৯৯/- থেকে' },
    defaultLocation: { en: 'MG Road, New Delhi', hi: 'चाँदनी चौक, नई दिल्ली', bn: 'শ্যামবাজার মোড়, কলকাতা' },
    theme: 'linear-gradient(135deg, #450a0a 0%, #78350f 45%, #b45309 100%)',
    motif: 'diya',
  },
  {
    id: 'saree',
    label: { en: 'Saree & Clothing', hi: 'साड़ी व वस्त्रालय', bn: 'শাড়ি ও বস্ত্রালয়' },
    defaultName: { en: 'Rupasi Silk & Apparel', hi: 'रूपसी सिल्क एवं वस्त्रालय', bn: 'রূপসী বাংলা শাড়ি ও বস্ত্রালয়' },
    defaultProducts: {
      en: 'Banarasi Silk · Bridal Lehenga · Designer Kurtis',
      hi: 'बनारसी साड़ी · ब्राइडल लहंगा · डिज़ाइनर सूट',
      bn: 'তাঁত, জামদানি ও এক্সক্লুসিভ বেনারসি সম্ভার',
    },
    defaultOffer: { en: 'Flat 30% Festive Sale!', hi: 'फ्लैट ३०% महासेल छूट!', bn: 'ফ্ল্যাট ৩০% মেগা ছাড়!' },
    defaultPrice: { en: 'Sarees from ₹699/-', hi: 'साड़ियाँ ₹६९९/- से शुरू', bn: 'শাড়ি শুরু ₹৬৯৯/- থেকে' },
    defaultLocation: { en: 'South Extension, Delhi', hi: 'हज़रतगंज मार्केट, लखनऊ', bn: 'গড়িয়াহাট মোড়, কলকাতা' },
    theme: 'linear-gradient(135deg, #1e1b4b 0%, #311042 50%, #581c87 100%)',
    motif: 'lotus',
  },
  {
    id: 'restaurant',
    label: { en: 'Restaurant & Cafe', hi: 'रेस्टोरेंट व ढाबा', bn: 'রেস্তোরাঁ ও ক্যাফে' },
    defaultName: { en: 'Ananda Family Kitchen', hi: 'आनंद फैमिली रेस्टोरेंट', bn: 'আনন্দ ভোজনালয় ও ক্যাফে' },
    defaultProducts: {
      en: 'Royal Thali · Tandoori Combo · Fresh Sweets',
      hi: 'शाही थाली · तंदूरी कॉम्बो · ताज़ा भोजन',
      bn: 'স্পেশাল থালি · বিরিয়ানি · চাইনিজ কম্বো',
    },
    defaultOffer: { en: 'Family Combo 20% OFF', hi: 'फ़ैमिली कॉम्बो पर २०% छूट', bn: 'ফ্যামিলি কম্বোতে ২০% ছাড়' },
    defaultPrice: { en: 'Thali from ₹149/-', hi: 'थाली मात्र ₹१४९/- से', bn: 'থালি শুরু ₹১৪৯/- থেকে' },
    defaultLocation: { en: 'Park Street, Kolkata', hi: 'सिविल लाइन्स, जयपुर', bn: 'পার্ক স্ট্রিট, কলকাতা' },
    theme: 'linear-gradient(135deg, #78350f 0%, #9a3412 50%, #c2410c 100%)',
    motif: 'diya',
  },
  {
    id: 'jewellery',
    label: { en: 'Gold & Jewellery', hi: 'स्वर्ण व आभूषण', bn: 'স্বর্ণালঙ্কার ও জুয়েলারি' },
    defaultName: { en: 'Swarnakamal Jewellers', hi: 'स्वर्णकमल ज्वेलर्स', bn: 'স্বর্ণকমল জুয়েলার্স' },
    defaultProducts: {
      en: '22K BIS Hallmarked Gold · Diamond Bridal Sets',
      hi: '२२K हॉलमार्क सोना · ब्राइडल डायमंड कलेक्शन',
      bn: '২২ ক্যারেট হলমার্ক স্বর্ণালঙ্কার ও হীরের গহনা',
    },
    defaultOffer: { en: '0% Making Charge Offer', hi: 'मेकिंग चार्ज पर ५०% छूट', bn: 'মেকিং চার্জে বিশেষ ছাড়!' },
    defaultPrice: { en: '100% Certified Purity', hi: '१००% शुद्धता की गारंटी', bn: '১০০% খাঁটি মানের নিশ্চয়তা' },
    defaultLocation: { en: 'Zaveri Bazaar, Mumbai', hi: 'सर्राफ़ा बाज़ार, इंदौर', bn: 'বৌবাজার, কলকাতা' },
    theme: 'linear-gradient(180deg, #0f172a 0%, #1e293b 50%, #020617 100%)',
    motif: 'kalash',
  },
  {
    id: 'coaching',
    label: { en: 'Coaching & School', hi: 'कोचिंग व शिक्षा', bn: 'শিক্ষা ও কোচিং' },
    defaultName: { en: 'Gyanjyoti Academy', hi: 'ज्ञानज्योति कोचिंग अकादमी', bn: 'জ্ঞানজ্যোতি একাডেমি' },
    defaultProducts: {
      en: 'Boards · JEE · NEET · Spoken English & Computer',
      hi: 'बोर्ड परीक्षा · प्रतियोगी बैच · कंप्यूटर कोर्स',
      bn: 'মাধ্যমিক · উচ্চমাধ্যমিক · জয়েন্ট এন্ট্রান্স ও স্পোকেন ইংলিশ',
    },
    defaultOffer: { en: 'Admissions Open Now!', hi: 'नए बैच में प्रवेश प्रारंभ!', bn: 'নতুন ব্যাচে ভর্তি চলছে!' },
    defaultPrice: { en: 'Scholarship up to 40%', hi: 'छात्रवृत्ति व कम शुल्क', bn: 'মেধাবীদের জন্য বিশেষ ছাড়' },
    defaultLocation: { en: 'College Street, Kolkata', hi: 'मुखर्जी नगर, दिल्ली', bn: 'কলেজ স্ট্রিট, কলকাতা' },
    theme: 'linear-gradient(135deg, #064e3b 0%, #065f46 50%, #047857 100%)',
    motif: 'mandala',
  },
  {
    id: 'grocery',
    label: { en: 'Grocery & Mart', hi: 'किराना व सुपरमार्ट', bn: 'মুদিখানা ও সুপারমার্কেট' },
    defaultName: { en: 'Janata Super Market', hi: 'जनता सुपरमार्ट', bn: 'জনতা সুপারমার্কেট' },
    defaultProducts: {
      en: 'Fresh Vegetables · Daily Groceries · Spices',
      hi: 'ताज़ा राशन · ऑर्गेनिक दालें · घरेलू सामान',
      bn: 'টাটকা শাকসবজি · নিত্যপ্রয়োজনীয় মুদি দ্রব্য',
    },
    defaultOffer: { en: 'Free Home Delivery', hi: 'मुफ़्त होम डिलीवरी सुविधा', bn: 'বিনামূল্যে হোম ডেলিভারি' },
    defaultPrice: { en: 'Wholesale Prices Daily', hi: 'थोक दाम में ताज़ा सामान', bn: 'সুলভ পাইকারি মূল্যে সেরা মান' },
    defaultLocation: { en: 'Station Road, Patna', hi: 'मेन मार्केट, पटना', bn: 'স্টেশন রোড, হাওড়া' },
    theme: 'linear-gradient(135deg, #1e293b 0%, #0f172a 100%)',
    motif: 'verified_seal',
  },
  {
    id: 'electronics',
    label: { en: 'Electronics & Mobile', hi: 'इलेक्ट्रॉनिक्स व मोबाइल', bn: 'ইলেকট্রনিক্স ও মোবাইল' },
    defaultName: { en: 'New Bharat Electronics', hi: 'न्यू भारत इलेक्ट्रॉनिक्स', bn: 'নিউ ভারত ইলেকট্রনিক্স' },
    defaultProducts: {
      en: 'Smartphones · Smart TVs · ACs · 0% Easy EMI',
      hi: 'स्मार्टफ़ोन · LED टीवी · आसान ०% EMI सुविधा',
      bn: 'স্মার্টফোন · এলইডি টিভি · ফ্রিজ · সহজ কিস্তি সুবিধা',
    },
    defaultOffer: { en: '0% Down Payment EMI', hi: '०% डाउन पेमेंट EMI', bn: '০% ডাউন পেমেন্টে সহজ কিস্তি' },
    defaultPrice: { en: 'Exchange Bonus ₹5,000', hi: 'एक्सचेंज बोनस ₹५,००० तक', bn: 'এক্সচেঞ্জ বোনাস ₹৫,০০০' },
    defaultLocation: { en: 'Chandni Chowk, Kolkata', hi: 'नेहरू प्लेस, दिल्ली', bn: 'চাঁদনী চক, কলকাতা' },
    theme: 'linear-gradient(135deg, #0f172a 0%, #1e1b4b 100%)',
    motif: 'sale_starburst',
  },
];

const FORMATS = [
  { id: 'flex', label: { en: 'Shop Board / Flex', hi: 'दुकान फ़्लेक्स बोर्ड', bn: 'দোকানের ফ্লেক্স বোর্ড' }, width: 1200, height: 500 },
  { id: 'fb', label: { en: 'Facebook Cover', hi: 'फ़ेसबुक कवर', bn: 'ফেসবুক কভার' }, width: 820, height: 312 },
  { id: 'hero', label: { en: 'Website Hero', hi: 'वेबसाइट बैनर', bn: 'ওয়েবসাইট ব্যানার' }, width: 1200, height: 600 },
  { id: 'square', label: { en: 'Square Banner', hi: 'स्क्वायर बैनर', bn: 'বর্গাকার ব্যানার' }, width: 1080, height: 1080 },
];

export const BannerWizardModal: React.FC<BannerWizardModalProps> = ({
  isOpen,
  onClose,
  onApplyBanner,
}) => {
  const { lang, t } = useLanguage();
  const [contentLang, setContentLang] = useState<AppLanguage>(lang);
  const [category, setCategory] = useState(CATEGORIES[0].id);
  const [businessName, setBusinessName] = useState(CATEGORIES[0].defaultName[lang]);
  const [productDetails, setProductDetails] = useState(CATEGORIES[0].defaultProducts[lang]);
  const [offerText, setOfferText] = useState(CATEGORIES[0].defaultOffer[lang]);
  const [priceText, setPriceText] = useState(CATEGORIES[0].defaultPrice[lang]);
  const [phone, setPhone] = useState('+91 98300 12345');
  const [location, setLocation] = useState(CATEGORIES[0].defaultLocation[lang]);
  const [formatId, setFormatId] = useState('flex');
  const [bgChoice, setBgChoice] = useState<'gradient' | 'ai'>('gradient');
  const [isGeneratingAiBg, setIsGeneratingAiBg] = useState(false);
  const [aiBgError, setAiBgError] = useState<string | null>(null);

  useEffect(() => {
    if (isOpen) {
      setContentLang(lang);
      const cat = CATEGORIES.find((c) => c.id === category) || CATEGORIES[0];
      setBusinessName(cat.defaultName[lang]);
      setProductDetails(cat.defaultProducts[lang]);
      setOfferText(cat.defaultOffer[lang]);
      setPriceText(cat.defaultPrice[lang]);
      setLocation(cat.defaultLocation[lang]);
    }
  }, [isOpen, lang]);

  if (!isOpen) return null;

  const currentCategory = CATEGORIES.find((c) => c.id === category) || CATEGORIES[0];
  const currentFormat = FORMATS.find((f) => f.id === formatId) || FORMATS[0];

  const handleCategoryChange = (catId: string) => {
    setCategory(catId);
    const matched = CATEGORIES.find((c) => c.id === catId);
    if (matched) {
      setBusinessName(matched.defaultName[contentLang]);
      setProductDetails(matched.defaultProducts[contentLang]);
      setOfferText(matched.defaultOffer[contentLang]);
      setPriceText(matched.defaultPrice[contentLang]);
      setLocation(matched.defaultLocation[contentLang]);
    }
  };

  const handleContentLangChange = (nextLang: AppLanguage) => {
    setContentLang(nextLang);
    setBusinessName(currentCategory.defaultName[nextLang]);
    setProductDetails(currentCategory.defaultProducts[nextLang]);
    setOfferText(currentCategory.defaultOffer[nextLang]);
    setPriceText(currentCategory.defaultPrice[nextLang]);
    setLocation(currentCategory.defaultLocation[nextLang]);
  };

  const handleGenerateBanner = async () => {
    let backgroundUrl: string | undefined;

    if (bgChoice === 'ai') {
      setIsGeneratingAiBg(true);
      setAiBgError(null);
      try {
        const prompt = `Authentic commercial background for Indian ${currentCategory.label.en}, professional studio lighting, cultural elements, no text, high resolution texture`;
        const res = await authFetch('/api/generate-image', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            prompt,
            width: currentFormat.width,
            height: currentFormat.height,
            provider: 'auto',
          }),
        });
        const data = await res.json();
        if (data.success && data.imageUrl) {
          backgroundUrl = data.imageUrl;
        } else {
          setAiBgError(data.error || 'AI generation service unavailable. Using curated gradient background.');
        }
      } catch {
        setAiBgError('AI service unavailable. Using curated gradient backdrop.');
      } finally {
        setIsGeneratingAiBg(false);
      }
    }

    const width = currentFormat.width;
    const height = currentFormat.height;
    const isSquare = height >= width * 0.9;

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

    const kickerText =
      contentLang === 'hi'
        ? '॥ शुभ आरंभ ॥ शुद्धता एवं विश्वास का प्रतीक'
        : contentLang === 'bn'
        ? '॥ শুভ সূচনা ॥ বিশুদ্ধতা ও আস্থার বিশ্বস্ত প্রতিষ্ঠান'
        : 'GRAND QUALITY · TRUSTED HERITAGE & EXCELLENCE';

    const deliveryNote =
      contentLang === 'hi'
        ? 'होम डिलीवरी उपलब्ध'
        : contentLang === 'bn'
        ? 'হোম ডেলিভারি উপলব্ধ'
        : 'Home Delivery Available';

    const layers: DesignLayer[] = [];

    layers.push({
      id: `motif-${Date.now()}-1`,
      type: 'motif',
      name: 'Auspicious Motif',
      x: Math.round(width * 0.08),
      y: Math.round(height * 0.12),
      width: Math.min(Math.round(height * 0.22), 120),
      height: Math.min(Math.round(height * 0.22), 120),
      rotation: 0,
      opacity: 0.9,
      motifKey: currentCategory.motif,
      fillColor: '#F59E0B',
    });

    layers.push({
      id: `text-kicker-${Date.now()}`,
      type: 'text',
      name: 'Auspicious Kicker',
      x: Math.round(width / 2),
      y: Math.round(height * (isSquare ? 0.16 : 0.14)),
      width: Math.round(width * 0.8),
      height: 36,
      rotation: 0,
      opacity: 1,
      text: kickerText,
      fontFamily: bodyFont,
      fontSize: Math.round(height * (isSquare ? 0.028 : 0.045)),
      fontWeight: '600',
      color: '#FDE047',
      textAlign: 'center',
      letterSpacing: 1.5,
      lineHeight: 1.2,
    });

    layers.push({
      id: `text-title-${Date.now()}`,
      type: 'text',
      name: 'Business Title',
      x: Math.round(width / 2),
      y: Math.round(height * (isSquare ? 0.28 : 0.32)),
      width: Math.round(width * 0.9),
      height: 80,
      rotation: 0,
      opacity: 1,
      text: businessName || currentCategory.defaultName[contentLang],
      fontFamily: titleFont,
      fontSize: Math.round(height * (isSquare ? 0.065 : 0.13)),
      fontWeight: '800',
      color: '#FFFFFF',
      textAlign: 'center',
      letterSpacing: 1,
      lineHeight: 1.1,
      strokeColor: '#78350F',
      strokeWidth: 2,
      hasShadow: true,
      shadowColor: 'rgba(0,0,0,0.8)',
      shadowBlur: 14,
      shadowOffsetX: 0,
      shadowOffsetY: 4,
    });

    if (productDetails) {
      layers.push({
        id: `text-sub-${Date.now()}`,
        type: 'text',
        name: 'Product Details',
        x: Math.round(width / 2),
        y: Math.round(height * (isSquare ? 0.42 : 0.52)),
        width: Math.round(width * 0.85),
        height: 50,
        rotation: 0,
        opacity: 1,
        text: productDetails,
        fontFamily: bodyFont,
        fontSize: Math.round(height * (isSquare ? 0.032 : 0.052)),
        fontWeight: '600',
        color: '#FEF08A',
        textAlign: 'center',
        letterSpacing: 0.5,
        lineHeight: 1.2,
      });
    }

    if (offerText || priceText) {
      const combinedOffer = [offerText, priceText].filter(Boolean).join('  ·  ');
      layers.push({
        id: `text-offer-${Date.now()}`,
        type: 'text',
        name: 'Offer & Price Badge',
        x: Math.round(width / 2),
        y: Math.round(height * (isSquare ? 0.60 : 0.70)),
        width: Math.round(width * 0.75),
        height: 56,
        rotation: 0,
        opacity: 1,
        text: combinedOffer,
        fontFamily: bodyFont,
        fontSize: Math.round(height * (isSquare ? 0.034 : 0.046)),
        fontWeight: '700',
        color: '#450A0A',
        textAlign: 'center',
        letterSpacing: 1,
        lineHeight: 1.2,
        hasBgBadge: true,
        bgBadgeColor: '#FACC15',
        bgBadgeRadius: 24,
        bgBadgePaddingX: 24,
        bgBadgePaddingY: 8,
      });
    }

    const contactParts = [];
    if (phone) contactParts.push(`📞 ${phone}`);
    if (location) contactParts.push(`📍 ${location}`);
    contactParts.push(deliveryNote);

    layers.push({
      id: `text-contact-${Date.now()}`,
      type: 'text',
      name: 'Contact & Location Bar',
      x: Math.round(width / 2),
      y: Math.round(height * (isSquare ? 0.88 : 0.86)),
      width: Math.round(width * 0.95),
      height: 40,
      rotation: 0,
      opacity: 1,
      text: contactParts.join('  |  '),
      fontFamily: bodyFont,
      fontSize: Math.round(height * (isSquare ? 0.026 : 0.040)),
      fontWeight: '600',
      color: '#FFFFFF',
      textAlign: 'center',
      letterSpacing: 0.5,
      lineHeight: 1.2,
    });

    const backgroundConfig: BackgroundConfig = backgroundUrl
      ? {
          type: 'ai-image',
          imageUrl: backgroundUrl,
          scrimOpacity: 0.45,
          scrimColor: '#000000',
          blur: 0,
        }
      : {
          type: 'gradient',
          gradient: currentCategory.theme,
          scrimOpacity: 0.25,
          scrimColor: '#000000',
          blur: 0,
        };

    onApplyBanner({
      title: businessName,
      width,
      height,
      mode: 'banner',
      background: backgroundConfig,
      layers,
      selectedLayerId: layers[2]?.id || null,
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
              <Building2 className="w-4 h-4 text-amber-400" />
            </div>
            <div>
              <h2 className="text-sm font-bold text-white">
                {pickText(lang, {
                  en: 'Business Banner Generator',
                  hi: 'बिज़नेस बैनर जनरेटर',
                  bn: 'বিজনেস ব্যানার জেনারেটর',
                })}
              </h2>
              <p className="text-xs text-slate-400">
                {pickText(lang, {
                  en: 'Create shop flex boards & banners in English, Hindi or Bengali.',
                  hi: 'हिन्दी, বাংলা या English में दुकान के फ़्लेक्स बोर्ड व बैनर बनाएँ।',
                  bn: 'বাংলা, हिन्दी বা English-এ দোকানের ফ্লেক্স বোর্ড ও ব্যানার তৈরি করুন।',
                })}
              </p>
            </div>
          </div>
          <button onClick={onClose} className="p-1.5 hover:bg-slate-800 rounded-lg text-slate-400 hover:text-white">
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Wizard Form */}
        <div className="p-5 overflow-y-auto space-y-4 flex-1 text-xs">
          {/* Design Content Language Selector */}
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

          {/* Category selection */}
          <div className="space-y-1.5">
            <label className="font-semibold text-slate-200">
              {pickText(lang, {
                en: 'Business Category',
                hi: 'व्यापार की श्रेणी चुनें',
                bn: 'ব্যবসার বিভাগ',
              })}
            </label>
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-1.5">
              {CATEGORIES.map((cat) => (
                <button
                  key={cat.id}
                  type="button"
                  onClick={() => handleCategoryChange(cat.id)}
                  className={`p-2 rounded-lg border text-left truncate transition-colors ${
                    category === cat.id
                      ? 'bg-amber-500/20 border-amber-500/60 text-amber-200 font-bold'
                      : 'bg-slate-950 border-slate-800 text-slate-400 hover:text-white'
                  }`}
                >
                  {pickText(lang, cat.label)}
                </button>
              ))}
            </div>
          </div>

          {/* Business Name */}
          <div className="space-y-1">
            <label className="font-semibold text-slate-200 flex items-center justify-between">
              <span>
                {pickText(lang, {
                  en: 'Shop / Business Name *',
                  hi: 'दुकान / संस्था का नाम *',
                  bn: 'দোকানের / প্রতিষ্ঠানের নাম *',
                })}
              </span>
              <span className="text-[11px] text-amber-400">
                {pickText(lang, {
                  en: 'Preserved exactly',
                  hi: 'बिल्कुल सटीक रखा जाएगा',
                  bn: 'অবিকৃত থাকবে',
                })}
              </span>
            </label>
            <input
              type="text"
              value={businessName}
              onChange={(e) => setBusinessName(e.target.value)}
              className="w-full px-3 py-2 bg-slate-950 border border-slate-800 focus:border-amber-500 rounded-xl text-slate-100 font-semibold"
              placeholder={currentCategory.defaultName[contentLang]}
            />
          </div>

          {/* Product description */}
          <div className="space-y-1">
            <label className="font-semibold text-slate-200">
              {pickText(lang, {
                en: 'Products / Specialties',
                hi: 'उत्पाद या विशेष आकर्षण',
                bn: 'পণ্য বা বিশেষ আকর্ষণ',
              })}
            </label>
            <input
              type="text"
              value={productDetails}
              onChange={(e) => setProductDetails(e.target.value)}
              className="w-full px-3 py-2 bg-slate-950 border border-slate-800 focus:border-amber-500 rounded-xl text-slate-100"
              placeholder={currentCategory.defaultProducts[contentLang]}
            />
          </div>

          {/* Offer & Price */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="space-y-1">
              <label className="font-semibold text-slate-200 flex items-center gap-1">
                <Tag className="w-3 h-3 text-amber-400" />
                <span>
                  {pickText(lang, {
                    en: 'Offer / Discount',
                    hi: 'ऑफ़र या छूट',
                    bn: 'অফার বা ডিসকাউন্ট',
                  })}
                </span>
              </label>
              <input
                type="text"
                value={offerText}
                onChange={(e) => setOfferText(e.target.value)}
                className="w-full px-3 py-2 bg-slate-950 border border-slate-800 focus:border-amber-500 rounded-xl text-slate-100"
              />
            </div>
            <div className="space-y-1">
              <label className="font-semibold text-slate-200">
                {pickText(lang, {
                  en: 'Starting Price',
                  hi: 'मूल्य / शुरुआती कीमत',
                  bn: 'মূল্য (Starting Price)',
                })}
              </label>
              <input
                type="text"
                value={priceText}
                onChange={(e) => setPriceText(e.target.value)}
                className="w-full px-3 py-2 bg-slate-950 border border-slate-800 focus:border-amber-500 rounded-xl text-slate-100"
              />
            </div>
          </div>

          {/* Contact and Location */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="space-y-1">
              <label className="font-semibold text-slate-200 flex items-center gap-1">
                <Phone className="w-3 h-3 text-emerald-400" />
                <span>
                  {pickText(lang, {
                    en: 'Phone Number',
                    hi: 'फ़ोन नंबर',
                    bn: 'ফোন নম্বর',
                  })}
                </span>
              </label>
              <input
                type="text"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                className="w-full px-3 py-2 bg-slate-950 border border-slate-800 focus:border-amber-500 rounded-xl text-slate-100 font-mono"
              />
            </div>
            <div className="space-y-1">
              <label className="font-semibold text-slate-200 flex items-center gap-1">
                <MapPin className="w-3 h-3 text-rose-400" />
                <span>
                  {pickText(lang, {
                    en: 'Store Location',
                    hi: 'दुकान का पता',
                    bn: 'ঠিকানা',
                  })}
                </span>
              </label>
              <input
                type="text"
                value={location}
                onChange={(e) => setLocation(e.target.value)}
                className="w-full px-3 py-2 bg-slate-950 border border-slate-800 focus:border-amber-500 rounded-xl text-slate-100"
              />
            </div>
          </div>

          {/* Format Selection */}
          <div className="space-y-1.5">
            <label className="font-semibold text-slate-200">
              {pickText(lang, {
                en: 'Banner Format & Size',
                hi: 'बैनर फ़ॉर्मेट और साइज़',
                bn: 'ব্যানার ফরম্যাট ও মাপ',
              })}
            </label>
            <div className="grid grid-cols-2 gap-2">
              {FORMATS.map((f) => (
                <button
                  key={f.id}
                  type="button"
                  onClick={() => setFormatId(f.id)}
                  className={`p-2 rounded-xl border text-left transition-colors ${
                    formatId === f.id
                      ? 'bg-amber-500/20 border-amber-500/60 text-amber-200 font-bold'
                      : 'bg-slate-950 border-slate-800 text-slate-400 hover:text-white'
                  }`}
                >
                  <div className="truncate">{pickText(lang, f.label)}</div>
                  <div className="text-[10px] text-slate-500 font-mono">
                    {f.width} × {f.height} px
                  </div>
                </button>
              ))}
            </div>
          </div>

          {/* Background Strategy */}
          <div className="space-y-1.5">
            <label className="font-semibold text-slate-200">
              {pickText(lang, {
                en: 'Background Style',
                hi: 'बैकग्राउंड स्टाइल',
                bn: 'ব্যাকগ্রাউন্ড স্টাইল',
              })}
            </label>
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => setBgChoice('gradient')}
                className={`p-2.5 rounded-xl border text-left transition-colors ${
                  bgChoice === 'gradient'
                    ? 'bg-amber-500/20 border-amber-500/60 text-amber-200 font-bold'
                    : 'bg-slate-950 border-slate-800 text-slate-400'
                }`}
              >
                <div className="text-white font-semibold">
                  {pickText(lang, {
                    en: 'Curated Gradient',
                    hi: 'क्यूरेटेड ग्रेडिएंट',
                    bn: 'কিউরেটেড গ্রেডিয়েন্ট',
                  })}
                </div>
                <div className="text-[10px] text-slate-500">100% Free · Instant</div>
              </button>
              <button
                type="button"
                onClick={() => setBgChoice('ai')}
                className={`p-2.5 rounded-xl border text-left transition-colors ${
                  bgChoice === 'ai'
                    ? 'bg-amber-500/20 border-amber-500/60 text-amber-200 font-bold'
                    : 'bg-slate-950 border-slate-800 text-slate-400'
                }`}
              >
                <div className="text-white font-semibold flex items-center gap-1">
                  <Sparkles className="w-3 h-3 text-amber-400" />
                  <span>
                    {pickText(lang, {
                      en: 'AI Backdrop',
                      hi: 'AI बैकग्राउंड',
                      bn: 'AI ব্যাকগ্রাউন্ড',
                    })}
                  </span>
                </div>
                <div className="text-[10px] text-slate-500">MPR AI Engine</div>
              </button>
            </div>
            {aiBgError && (
              <p className="text-[11px] text-amber-400/90 bg-amber-500/10 p-2 rounded-lg border border-amber-500/20">
                {aiBgError}
              </p>
            )}
          </div>
        </div>

        {/* Footer */}
        <div className="flex items-center justify-between px-5 py-3.5 border-t border-slate-800 bg-slate-950/70">
          <div className="text-[11px] text-slate-400">
            {pickText(lang, {
              en: 'Creates 5+ editable layers',
              hi: '५+ एडिटेबल लेयर्स बनाएगा',
              bn: '৫+ এডিটেবল লেয়ার তৈরি হবে',
            })}
          </div>
          <div className="flex items-center gap-2">
            <button
              onClick={onClose}
              className="px-3.5 py-1.5 hover:bg-slate-800 text-slate-400 hover:text-white rounded-xl text-xs transition-colors"
            >
              {t(UI_TRANSLATIONS.common.cancel)}
            </button>
            <button
              onClick={handleGenerateBanner}
              disabled={isGeneratingAiBg || !businessName.trim()}
              className="px-4 py-2 bg-gradient-to-r from-amber-500 to-amber-600 hover:from-amber-400 hover:to-amber-500 text-slate-950 rounded-xl text-xs font-bold transition-all shadow-md shadow-amber-500/20 flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
            >
              {isGeneratingAiBg ? (
                <>
                  <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                  <span>{t(UI_TRANSLATIONS.common.creating)}</span>
                </>
              ) : (
                <>
                  <Check className="w-3.5 h-3.5 text-slate-950" />
                  <span>
                    {pickText(lang, {
                      en: 'Create Banner',
                      hi: 'बैनर बनाएँ',
                      bn: 'ব্যানার তৈরি করুন',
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
