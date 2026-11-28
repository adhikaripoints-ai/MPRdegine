import React, { useState, useEffect } from 'react';
import { X, Wand2, Sparkles, RefreshCw } from 'lucide-react';
import { AppLanguage } from '../types/design';
import { useLanguage, pickText, UI_TRANSLATIONS } from '../i18n/LanguageContext';
import { authFetch } from '../utils/authFetch';

export interface CopySuggestionPayload {
  businessName: string;
  headlineLocal?: string;
  headlineBengali?: string;
  headlineEnglish: string;
  taglineLocal?: string;
  taglineBengali?: string;
  offerBadge: string;
  priceText: string;
  contactText: string;
  imagePrompt?: string;
  language?: AppLanguage;
}

interface AiCopyAssistantModalProps {
  isOpen: boolean;
  onClose: () => void;
  onApplyCopy: (data: CopySuggestionPayload) => void;
  onOpenAiImageWithPrompt: (prompt: string) => void;
}

const BUSINESS_PRESETS = [
  {
    label: { en: 'Sweets & Mithai', hi: 'मिष्ठान्न व मिठाई', bn: 'মিষ্টান্ন ও রসগোল্লা' },
    val: 'Indian Sweet Shop with Rasgulla, Kaju Katli & Sandesh',
  },
  {
    label: { en: 'Saree & Handloom', hi: 'साड़ी व वस्त्रालय', bn: 'শাড়ি ও বস্ত্রালয়' },
    val: 'Saree and Handloom Fashion Emporium',
  },
  {
    label: { en: 'Restaurant & Dhaba', hi: 'रेस्टोरेंट व ढाबा', bn: 'রেস্তোরাঁ ও ধাবা' },
    val: 'Traditional Indian & Tandoori Restaurant',
  },
  {
    label: { en: 'Festive Mega Sale', hi: 'त्यौहार महासेल', bn: 'উৎসব মহাধামাকা সেল' },
    val: 'Indian Festival Celebration Mega Sale',
  },
  {
    label: { en: 'Gold & Jewellery', hi: 'स्वर्ण व आभूषण', bn: 'স্বর্ণালঙ্কার ও জুয়েলারি' },
    val: 'Gold & Diamond Jewellery Showroom',
  },
  {
    label: { en: 'Coaching Academy', hi: 'कोचिंग अकादमी', bn: 'কোচিং ও শিক্ষা প্রতিষ্ঠান' },
    val: 'Modern Digital Coaching & Tutoring Institute',
  },
  {
    label: { en: 'Grocery & Mart', hi: 'किराना व सुपरमार्ट', bn: 'মুদিখানা ও সুপারমার্কেট' },
    val: 'Grocery Supermarket with Free Home Delivery',
  },
  {
    label: { en: 'Electronics & Mobile', hi: 'इलेक्ट्रॉनिक्स व मोबाइल', bn: 'ইলেকট্রনিক্স ও মোবাইল' },
    val: 'Electronics & Mobile Smartphone Store',
  },
];

export const AiCopyAssistantModal: React.FC<AiCopyAssistantModalProps> = ({
  isOpen,
  onClose,
  onApplyCopy,
  onOpenAiImageWithPrompt,
}) => {
  const { lang, t } = useLanguage();
  const [copyLang, setCopyLang] = useState<AppLanguage>(lang);
  const [businessType, setBusinessType] = useState(BUSINESS_PRESETS[0].val);
  const [loading, setLoading] = useState(false);
  const [suggestions, setSuggestions] = useState<CopySuggestionPayload | null>(null);

  useEffect(() => {
    if (isOpen) {
      setCopyLang(lang);
    }
  }, [isOpen, lang]);

  if (!isOpen) return null;

  const handleGenerateCopy = async () => {
    setLoading(true);
    try {
      const response = await authFetch('/api/suggest-copy', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          businessType,
          language: copyLang,
          festivalOrTopic: 'Festive Promotion',
        }),
      });
      const data = await response.json();
      if (data.success && data.suggestions) {
        setSuggestions({ ...data.suggestions, language: copyLang });
      }
    } catch (err) {
      console.error('Failed to generate Indic copy:', err);
    } finally {
      setLoading(false);
    }
  };

  const mainHeadline = suggestions?.headlineLocal || suggestions?.headlineBengali || '';
  const mainTagline = suggestions?.taglineLocal || suggestions?.taglineBengali || '';

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm animate-in fade-in duration-200">
      <div className="bg-slate-900 border border-slate-800 rounded-2xl w-full max-w-xl max-h-[90vh] flex flex-col shadow-2xl overflow-hidden">
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-slate-800 bg-slate-950/50">
          <div className="flex items-center gap-2">
            <div className="w-8 h-8 rounded-lg bg-amber-500/10 border border-amber-500/30 flex items-center justify-center">
              <Wand2 className="w-4 h-4 text-amber-400" />
            </div>
            <div>
              <h2 className="text-sm font-bold text-white">
                {pickText(lang, {
                  en: 'Trilingual Business Copy Assistant',
                  hi: 'त्रिभाषी बिज़नेस कॉपी असिस्टेंट',
                  bn: 'ত্রিভাষিক কপি অ্যাসিস্ট্যান্ট',
                })}
              </h2>
              <p className="text-xs text-slate-400">
                {pickText(lang, {
                  en: 'Generate business names, headlines, offers & contact bars in English, Hindi or Bengali.',
                  hi: 'English, हिन्दी या বাংলা में दुकान के नाम, शीर्षक, ऑफ़र और संपर्क टेक्स्ट बनाएँ।',
                  bn: 'English, हिन्दी বা বাংলায় দোকানের নাম, শিরোনাম, অফার ও যোগাযোগ টেক্সট তৈরি করুন।',
                })}
              </p>
            </div>
          </div>
          <button onClick={onClose} className="p-1.5 hover:bg-slate-800 rounded-lg text-slate-400 hover:text-white">
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Body */}
        <div className="p-6 overflow-y-auto space-y-5 flex-1">
          {/* Copy Language Switcher */}
          <div className="space-y-1.5">
            <label className="text-xs font-semibold text-slate-200">
              {t(UI_TRANSLATIONS.common.designLanguage)}
            </label>
            <div className="grid grid-cols-3 gap-1.5 p-1 bg-slate-950 border border-slate-800 rounded-xl">
              {(['en', 'hi', 'bn'] as AppLanguage[]).map((code) => (
                <button
                  key={code}
                  type="button"
                  onClick={() => setCopyLang(code)}
                  className={`py-1.5 rounded-lg text-xs font-bold transition-colors cursor-pointer ${
                    copyLang === code
                      ? 'bg-amber-500 text-slate-950 shadow-sm'
                      : 'text-slate-400 hover:text-white'
                  }`}
                >
                  {code === 'en' ? 'English' : code === 'hi' ? 'हिन्दी (Hindi)' : 'বাংলা (Bengali)'}
                </button>
              ))}
            </div>
          </div>

          {/* Quick Category Buttons */}
          <div className="space-y-1.5">
            <label className="text-xs font-semibold text-slate-200">
              {pickText(lang, {
                en: 'Select Business Type',
                hi: 'व्यापार का प्रकार चुनें',
                bn: 'ব্যবসার ধরন নির্বাচন করুন',
              })}
            </label>
            <div className="flex flex-wrap gap-1.5">
              {BUSINESS_PRESETS.map((p, i) => (
                <button
                  key={i}
                  type="button"
                  onClick={() => setBusinessType(p.val)}
                  className={`px-2.5 py-1.5 rounded-lg text-xs font-medium transition-colors border ${
                    businessType === p.val
                      ? 'bg-amber-500/20 border-amber-500/50 text-amber-200'
                      : 'bg-slate-950 border-slate-800 text-slate-400 hover:text-slate-200'
                  }`}
                >
                  {pickText(lang, p.label)}
                </button>
              ))}
            </div>
          </div>

          {/* Custom Input */}
          <div className="space-y-1.5">
            <label className="text-xs font-medium text-slate-300">
              {pickText(lang, {
                en: 'Custom Business Details',
                hi: 'कस्टम व्यापार विवरण',
                bn: 'নির্দিষ্ট ব্যবসার বিবরণ',
              })}
            </label>
            <input
              type="text"
              value={businessType}
              onChange={(e) => setBusinessType(e.target.value)}
              className="w-full px-3.5 py-2 bg-slate-950 border border-slate-800 focus:border-amber-500 rounded-xl text-xs text-slate-100"
              placeholder="e.g. Handmade terracotta pottery & handicrafts in Jaipur"
            />
          </div>

          <button
            onClick={handleGenerateCopy}
            disabled={loading}
            className="w-full py-2.5 bg-gradient-to-r from-amber-500 to-amber-600 hover:from-amber-400 hover:to-amber-500 text-slate-950 font-bold rounded-xl text-xs transition-all shadow-md flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50"
          >
            {loading ? (
              <>
                <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                <span>
                  {pickText(lang, {
                    en: 'Generating Business Copy...',
                    hi: 'बिज़नेस कॉपी तैयार हो रही है...',
                    bn: 'কপি তৈরি হচ্ছে...',
                  })}
                </span>
              </>
            ) : (
              <>
                <Sparkles className="w-3.5 h-3.5 text-slate-950" />
                <span>
                  {pickText(lang, {
                    en: 'Generate Business Copy',
                    hi: 'बिज़नेस टेक्स्ट बनाएँ',
                    bn: 'ব্যবসায়িক টেক্সট তৈরি করুন',
                  })}
                </span>
              </>
            )}
          </button>

          {/* Results Preview */}
          {suggestions && (
            <div className="space-y-3 p-4 bg-slate-950 border border-amber-500/30 rounded-xl animate-in fade-in">
              <div className="text-xs font-bold text-amber-400">
                {pickText(lang, {
                  en: 'Suggested Text Layers',
                  hi: 'प्रस्तावित टेक्स्ट लेयर्स',
                  bn: 'প্রস্তাবিত টেক্সট লেয়ারসমূহ',
                })}
              </div>

              <div className="space-y-2 text-xs">
                <div className="p-2 bg-slate-900 rounded-lg">
                  <span className="text-[10px] text-slate-500 uppercase block">
                    {pickText(lang, { en: 'Business Name:', hi: 'दुकान का नाम:', bn: 'দোকানের নাম:' })}
                  </span>
                  <span className="font-bold text-white text-sm">{suggestions.businessName}</span>
                </div>

                <div className="p-2 bg-slate-900 rounded-lg">
                  <span className="text-[10px] text-slate-500 uppercase block">
                    {pickText(lang, { en: 'Headline:', hi: 'मुख्य शीर्षक:', bn: 'প্রধান শিরোনাম:' })}
                  </span>
                  <span className="font-semibold text-amber-300">{mainHeadline}</span>
                  {suggestions.headlineEnglish && suggestions.headlineEnglish !== mainHeadline && (
                    <span className="text-slate-400 block text-[11px]">{suggestions.headlineEnglish}</span>
                  )}
                </div>

                <div className="p-2 bg-slate-900 rounded-lg">
                  <span className="text-[10px] text-slate-500 uppercase block">
                    {pickText(lang, { en: 'Subhead / Tagline:', hi: 'टैगलाइन:', bn: 'ট্যাগলাইন:' })}
                  </span>
                  <span className="text-slate-200">{mainTagline}</span>
                </div>

                <div className="grid grid-cols-2 gap-2">
                  <div className="p-2 bg-slate-900 rounded-lg">
                    <span className="text-[10px] text-slate-500 uppercase block">
                      {pickText(lang, { en: 'Offer Badge:', hi: 'ऑफ़र बैज:', bn: 'অফার ব্যাজ:' })}
                    </span>
                    <span className="font-bold text-emerald-400">{suggestions.offerBadge}</span>
                  </div>
                  <div className="p-2 bg-slate-900 rounded-lg">
                    <span className="text-[10px] text-slate-500 uppercase block">
                      {pickText(lang, { en: 'Price:', hi: 'कीमत:', bn: 'মূল্য:' })}
                    </span>
                    <span className="font-bold text-amber-300">{suggestions.priceText}</span>
                  </div>
                </div>

                <div className="p-2 bg-slate-900 rounded-lg">
                  <span className="text-[10px] text-slate-500 uppercase block">
                    {pickText(lang, { en: 'Contact:', hi: 'संपर्क:', bn: 'যোগাযোগ:' })}
                  </span>
                  <span className="text-slate-300">{suggestions.contactText}</span>
                </div>
              </div>

              {/* Action Buttons */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => {
                    onApplyCopy(suggestions);
                    onClose();
                  }}
                  className="py-2.5 bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold rounded-xl text-xs transition-colors shadow"
                >
                  {pickText(lang, {
                    en: 'Apply to Canvas',
                    hi: 'कैनवास पर लागू करें',
                    bn: 'ডিজাইনে প্রয়োগ করুন',
                  })}
                </button>
                {suggestions.imagePrompt && (
                  <button
                    type="button"
                    onClick={() => {
                      onOpenAiImageWithPrompt(suggestions.imagePrompt!);
                      onClose();
                    }}
                    className="py-2.5 bg-slate-800 hover:bg-slate-700 text-amber-300 font-semibold rounded-xl text-xs transition-colors border border-amber-500/20"
                  >
                    {pickText(lang, {
                      en: 'Generate AI Backdrop',
                      hi: 'AI बैकग्राउंड बनाएँ',
                      bn: 'AI ব্যাকগ্রাউন্ড বানান',
                    })}
                  </button>
                )}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
