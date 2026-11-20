import React, { useState, useEffect } from 'react';
import { Type, Sparkles } from 'lucide-react';
import { useLanguage, AppLanguage } from '../i18n/LanguageContext';

interface IndicKeyboardHelperProps {
  onInsertText: (phrase: string) => void;
  onReplaceText?: (phrase: string) => void;
}

const BENGALI_NUMERALS = ['০', '১', '২', '৩', '৪', '৫', '৬', '৭', '৮', '৯'];
const HINDI_NUMERALS = ['०', '१', '२', '३', '४', '५', '६', '७', '८', '९'];
const ENGLISH_NUMERALS = ['0', '1', '2', '3', '4', '5', '6', '7', '8', '9'];

const CURRENCY_SYMBOLS = ['₹', 'Rs.', '/-', '%', '★', '📞', '📍'];

const BENGALI_SIGNS = ['া', 'ি', 'ী', 'ু', 'ূ', 'ৃ', 'ে', 'ৈ', 'ো', 'ৌ', 'ং', 'ঃ', 'ঁ', '্'];
const HINDI_SIGNS = ['ा', 'ि', 'ी', 'ु', 'ू', 'ृ', 'े', 'ै', 'ो', 'ौ', 'ं', 'ः', 'ँ', '्', '़'];
const ENGLISH_SIGNS = ['&', '·', '|', '•', '➜', 'OFF', 'NEW', 'SALE', 'FREE'];

const PHRASES_BY_LANG: Record<AppLanguage, { label: string; text: string }[]> = {
  bn: [
    { label: 'শুভ উদ্বোধন', text: 'শুভ উদ্বোধন / Grand Opening' },
    { label: 'শারদীয় শুভেচ্ছা', text: '॥ শারদীয় দুর্গোৎসবের প্রীতি ও শুভেচ্ছা ॥' },
    { label: 'শুভ দীপাবলি', text: 'শুভ দীপাবলি ও ধনতেরাসের আন্তরিক প্রীতি ও শুভেচ্ছা' },
    { label: 'শুভ নববর্ষ', text: 'শুভ নববর্ষের আন্তরিক অভিনন্দন ও শুভেচ্ছা' },
    { label: '৫০% মেগা ছাড়', text: '৫০% পর্যন্ত মহাধামাকা ছাড়!' },
    { label: '১০০% খাঁটি', text: '★ ১০০% খাঁটি ও বিশুদ্ধ মানের প্রতিশ্রুতি ★' },
    { label: 'মাত্র ₹১৯৯/-', text: 'শুরু মাত্র ₹১৯৯/- থেকে' },
    { label: 'হোম ডেলিভারি', text: '🚚 ফ্রি হোম ডেলিভারি সুব্যবস্থা রয়েছে' },
    { label: 'অর্ডার করতে কল', text: '📞 অর্ডার করতে এখনই কল করুন:' },
    { label: 'সীমিত অফার', text: '⏰ সীমিত সময়ের জন্য বিশেষ অফার' },
    { label: 'মিষ্টির দোকান', text: 'মা তারা মিষ্টান্ন ভান্ডার ও ক্যাফে' },
    { label: 'বস্ত্রালয়', text: 'সোনার তরী শাড়ি ও টেক্সটাইল এম্পোরিয়াম' },
  ],
  hi: [
    { label: 'शुभ उद्घाटन', text: '॥ शुभ उद्घाटन ॥ भव्य शुभारंभ' },
    { label: 'शुभ दीपावली', text: 'दीपावली एवं धनतेरस की हार्दिक शुभकामनाएँ' },
    { label: 'होली शुभकामना', text: 'रंगों के महापर्व होली की हार्दिक शुभकामनाएँ' },
    { label: 'नवरात्रि ऑफर', text: 'शुभ नवरात्रि एवं दशहरा महा बचत ऑफर!' },
    { label: '५०% महा छूट', text: '५०% तक की महा धमाका छूट!' },
    { label: '१००% शुद्धता', text: '★ १००% शुद्ध एवं प्रामाणिक गुणवत्ता की गारंटी ★' },
    { label: 'शुरू ₹१९९/- से', text: 'शुरू मात्र ₹१९९/- से' },
    { label: 'होम डिलीवरी', text: '🚚 मुफ़्त होम डिलीवरी सुविधा उपलब्ध' },
    { label: 'ऑर्डर के लिए कॉल', text: '📞 ऑर्डर करने के लिए अभी कॉल करें:' },
    { label: 'सीमित समय ऑफर', text: '⏰ सीमित समय के लिए विशेष महा बचत ऑफर' },
    { label: 'मिठाई भंडार', text: 'श्री गणेश मिष्ठान्न एवं नमकीन भंडार' },
    { label: 'वस्त्रालय', text: 'महालक्ष्मी साड़ी एवं एथनिक एम्पोरियम' },
  ],
  en: [
    { label: 'Grand Opening', text: '★ GRAND OPENING CELEBRATION ★' },
    { label: 'Festive Greetings', text: 'Warm Festive Greetings & Wishes' },
    { label: 'Flat 50% OFF', text: 'FLAT 50% OFF — MEGA FESTIVE SALE!' },
    { label: '100% Pure Quality', text: '★ 100% PURE & AUTHENTIC QUALITY ★' },
    { label: 'Starting ₹199/-', text: 'Starting at just ₹199/-' },
    { label: 'Home Delivery', text: '🚚 Free Home Delivery Available' },
    { label: 'Call to Order', text: '📞 Call Now to Order:' },
    { label: 'Limited Time Offer', text: '⏰ Limited Period Festive Offer' },
    { label: 'Buy 2 Get 1', text: 'BUY 2 GET 1 FREE — TODAY ONLY!' },
    { label: 'Visit Showroom', text: 'Visit Our Showroom Today ➜' },
    { label: 'Sweet Shop', text: 'Royal Heritage Sweets & Cafe' },
    { label: 'Fashion Store', text: 'Bharat Ethnic Saree & Fashion House' },
  ],
};

export const IndicKeyboardHelper: React.FC<IndicKeyboardHelperProps> = ({ onInsertText, onReplaceText }) => {
  const { lang } = useLanguage();
  const [scriptTab, setScriptTab] = useState<AppLanguage>(lang);

  useEffect(() => {
    setScriptTab(lang);
  }, [lang]);

  const numerals =
    scriptTab === 'bn' ? BENGALI_NUMERALS : scriptTab === 'hi' ? HINDI_NUMERALS : ENGLISH_NUMERALS;
  const signs =
    scriptTab === 'bn' ? BENGALI_SIGNS : scriptTab === 'hi' ? HINDI_SIGNS : ENGLISH_SIGNS;
  const phrases = PHRASES_BY_LANG[scriptTab];

  return (
    <div className="bg-slate-900 border border-slate-800 rounded-xl p-3 space-y-3">
      <div className="flex items-center justify-between text-xs gap-2">
        <span className="font-semibold text-slate-300 flex items-center gap-1.5">
          <Type className="w-3.5 h-3.5 text-amber-400" />
          <span>
            {scriptTab === 'hi'
              ? 'हिन्दी / इंडिक टाइपिंग हेल्पर'
              : scriptTab === 'bn'
              ? 'বাংলা ও ইন্ডিক টাইপিং হেল্পার'
              : 'Trilingual Typing Helper'}
          </span>
        </span>
        {/* Script Tabs */}
        <div className="flex items-center gap-0.5 p-0.5 bg-slate-950 border border-slate-800 rounded-lg">
          {(['en', 'hi', 'bn'] as AppLanguage[]).map((code) => (
            <button
              key={code}
              type="button"
              onClick={() => setScriptTab(code)}
              className={`px-2 py-0.5 rounded text-[10px] font-bold transition-colors ${
                scriptTab === code
                  ? 'bg-amber-500 text-slate-950'
                  : 'text-slate-400 hover:text-white'
              }`}
            >
              {code === 'en' ? 'EN' : code === 'hi' ? 'हिन्दी' : 'বাংলা'}
            </button>
          ))}
        </div>
      </div>

      {/* Numerals & Currency */}
      <div className="space-y-1">
        <div className="text-[11px] font-medium text-slate-400">
          {scriptTab === 'hi'
            ? 'अंक व मुद्रा चिह्न (Numbers & Currency)'
            : scriptTab === 'bn'
            ? 'সংখ্যা ও মুদ্রা (Numbers & Currency)'
            : 'Numbers & Symbols'}
        </div>
        <div className="flex flex-wrap gap-1">
          {numerals.map((num) => (
            <button
              key={num}
              type="button"
              onClick={() => onInsertText(num)}
              className="w-7 h-7 bg-slate-800 hover:bg-slate-700 text-amber-300 hover:text-white rounded text-sm font-medium transition-colors"
            >
              {num}
            </button>
          ))}
          {CURRENCY_SYMBOLS.map((sym) => (
            <button
              key={sym}
              type="button"
              onClick={() => onInsertText(sym)}
              className="px-2 h-7 bg-slate-800 hover:bg-slate-700 text-emerald-400 hover:text-emerald-300 rounded text-xs font-semibold transition-colors"
            >
              {sym}
            </button>
          ))}
        </div>
      </div>

      {/* Vowel Marks / Quick Tokens */}
      <div className="space-y-1">
        <div className="text-[11px] font-medium text-slate-400">
          {scriptTab === 'hi'
            ? 'मात्राएँ व स्वर चिह्न (Devanagari Matras)'
            : scriptTab === 'bn'
            ? 'কার ও স্বরচিহ্ন (Bengali Vowel Signs)'
            : 'Quick Design Tokens'}
        </div>
        <div className="flex flex-wrap gap-1">
          {signs.map((sign) => (
            <button
              key={sign}
              type="button"
              onClick={() => onInsertText(sign)}
              className="min-w-[28px] px-1.5 h-7 bg-slate-800 hover:bg-slate-700 text-slate-200 hover:text-white rounded text-xs font-bold transition-colors"
            >
              {sign}
            </button>
          ))}
        </div>
      </div>

      {/* Ready-made Business Phrases */}
      <div className="space-y-1">
        <div className="text-[11px] font-medium text-slate-400 flex items-center gap-1">
          <Sparkles className="w-3 h-3 text-amber-400" />
          <span>
            {scriptTab === 'hi'
              ? 'तैयार व्यावसायिक वाक्य (Instant Hindi Phrases)'
              : scriptTab === 'bn'
              ? 'রেডিমেড ব্যবসায়িক বাক্য (Instant Bengali Phrases)'
              : 'Ready-Made Business Phrases'}
          </span>
        </div>
        <div className="grid grid-cols-2 gap-1.5 max-h-36 overflow-y-auto pr-1">
          {phrases.map((phrase, i) => (
            <button
              key={i}
              type="button"
              onClick={() => {
                if (onReplaceText) {
                  onReplaceText(phrase.text);
                } else {
                  onInsertText(phrase.text);
                }
              }}
              title={phrase.text}
              className="text-left px-2 py-1.5 bg-slate-800/80 hover:bg-slate-700 text-slate-300 hover:text-white rounded text-xs font-medium truncate transition-colors border border-slate-700/50"
            >
              {phrase.label}
            </button>
          ))}
        </div>
      </div>
    </div>
  );
};
