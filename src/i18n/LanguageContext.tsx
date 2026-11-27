import React, { createContext, useContext, useState, useEffect } from 'react';
import { AppLanguage } from '../types/design';

export type { AppLanguage };

export interface TrilingualText {
  en: string;
  hi: string;
  bn: string;
}

export function pickText(lang: AppLanguage, text: TrilingualText): string {
  return text[lang] || text.en;
}

export const LANGUAGE_LABELS: Record<AppLanguage, { short: string; native: string; english: string }> = {
  en: { short: 'EN', native: 'English', english: 'English' },
  hi: { short: 'हिं', native: 'हिन्दी', english: 'Hindi' },
  bn: { short: 'বাং', native: 'বাংলা', english: 'Bengali' },
};

export const UI_TRANSLATIONS = {
  header: {
    openDashboard: { en: 'Open Dashboard', hi: 'डैशबोर्ड खोलें', bn: 'ড্যাশবোর্ড খুলুন' },
    aiPhotoGen: { en: 'AI Photo Gen', hi: 'AI फोटो जनरेटर', bn: 'AI ফটো জেন' },
    bannerMaker: { en: 'Banner Maker', hi: 'बैनर मेकर', bn: 'ব্যানার মেকার' },
    logoMaker: { en: 'Logo Maker', hi: 'लोगो मेकर', bn: 'লোগো মেকার' },
    adMaker: { en: 'Ad Maker', hi: 'विज्ञापन मेकर', bn: 'অ্যাড মেকার' },
    icardMaker: { en: 'iCard Studio', hi: 'आई-कार्ड स्टूडियो', bn: 'আই-কার্ড স্টুডিও' },
    certMaker: { en: 'Certificates & Cards', hi: 'सर्टिफिकेट व कार्ड', bn: 'সার্টিফিকেট ও কার্ড' },
    myDesigns: { en: 'My Designs', hi: 'मेरे डिज़ाइन', bn: 'আমার ডিজাইন' },
    templates: { en: 'Templates', hi: 'टेम्पलेट्स', bn: 'টেমপ্লেট' },
    copyAssistant: { en: 'Copy Assistant', hi: 'कॉपी असिस्टेंट', bn: 'কপি অ্যাসিস্ট্যান্ট' },
    qrCode: { en: 'QR Code', hi: 'QR कोड', bn: 'QR কোড' },
    exportBtn: { en: 'Export', hi: 'डाउनलोड', bn: 'এক্সপোর্ট' },
  },
  mobileNav: {
    canvas: { en: 'Canvas', hi: 'कैनवास', bn: 'ক্যানভাস' },
    layers: { en: 'Layers', hi: 'लेयर्स', bn: 'লেয়ার' },
    style: { en: 'Style', hi: 'स्टाइल', bn: 'স্টাইল' },
    creators: { en: 'Creators', hi: 'टूल्स', bn: 'টুলস' },
    exportBtn: { en: 'Export', hi: 'एक्सपोर्ट', bn: 'এক্সপোর্ট' },
    layersDrawerTitle: { en: 'Layers & Elements', hi: 'लेयर्स और एलिमेंट्स', bn: 'লেয়ার ও উপাদান' },
    styleDrawerPrefix: { en: 'Style', hi: 'स्टाइल', bn: 'স্টাইল' },
    canvasBgTitle: { en: 'Canvas & Background', hi: 'कैनवास और बैकग्राउंड', bn: 'ক্যানভাস ও ব্যাকগ্রাউন্ড' },
    creatorsDrawerTitle: { en: 'Creators & AI Tools', hi: 'क्रिएटर्स और AI टूल्स', bn: 'ক্রিয়েটরস ও AI টুলস' },
  },
  workspace: {
    undo: { en: 'Undo', hi: 'पूर्ववत', bn: 'আগের ধাপ' },
    redo: { en: 'Redo', hi: 'दोहराएँ', bn: 'পরের ধাপ' },
    fit: { en: 'Fit', hi: 'फ़िट', bn: 'ফিট' },
    guides: { en: 'Guides', hi: 'गाइड्स', bn: 'গাইড' },
    snap: { en: 'Snap', hi: 'स्नैप', bn: 'স্ন্যাপ' },
    dragTip: {
      en: 'Tip: Drag text, motifs & QR directly on canvas · Edit details on right panel',
      hi: 'टिप: कैनवास पर टेक्स्ट, आइकन व QR सीधे ड्रैग करें · दाएँ पैनल से स्टाइल बदलें',
      bn: 'টিপস: ক্যানভাসে লেখা, মোটিফ ও QR সরাসরি সরান · ডান পাশের প্যানেল থেকে স্টাইল করুন',
    },
  },
  layersPanel: {
    designFormat: { en: 'Design Format', hi: 'डिज़ाइन फ़ॉर्मेट', bn: 'ডিজাইন ফরম্যাট' },
    addLayers: { en: 'Add Layers', hi: 'नई लेयर जोड़ें', bn: 'নতুন লেয়ার যোগ করুন' },
    addText: { en: '+ Text', hi: '+ टेक्स्ट', bn: '+ টেক্সট' },
    addMotif: { en: '+ Indic Motif', hi: '+ इंडिक मोटिफ', bn: '+ ইন্ডিক মোটিফ' },
    addShape: { en: '+ Shape / Frame', hi: '+ शेप / फ़्रेम', bn: '+ শেপ / ফ্রেম' },
    addAiArt: { en: '+ AI Art', hi: '+ AI आर्ट', bn: '+ AI আর্ট' },
    addQrCode: { en: '+ QR Code (UPI • WA)', hi: '+ QR कोड (UPI • WA)', bn: '+ QR কোড (UPI • WA)' },
    freeBadge: { en: 'FREE', hi: 'मुफ़्त', bn: 'ফ্রি' },
    uploadImage: { en: 'Upload Photo or Logo', hi: 'फ़ोटो या लोगो अपलोड करें', bn: 'ছবি বা লোগো আপলোড করুন' },
    quickPresets: { en: 'Quick Presets', hi: 'त्वरित प्रीसेट', bn: 'দ্রুত যুক্ত করুন' },
    presetShop: { en: '+ Shop Name', hi: '+ दुकान का नाम', bn: '+ দোকানের নাম' },
    presetOffer: { en: '+ 50% Offer Badge', hi: '+ ५०% ऑफ़र बैज', bn: '+ ৫০% অফার ব্যাজ' },
    presetContact: { en: '+ Phone & Address', hi: '+ फ़ोन व पता', bn: '+ ফোন ও ঠিকানা' },
    presetGreeting: { en: '+ Festive Greeting', hi: '+ त्योहार शुभकामना', bn: '+ উৎসব শুভেচ্ছা' },
    layerList: { en: 'Layers', hi: 'लेयर सूची', bn: 'লেয়ার তালিকা' },
    openTemplates: { en: 'Browse Curated Templates', hi: 'तैयार टेम्पलेट देखें', bn: 'কিউরেটেড টেমপ্লেট দেখুন' },
  },
  inspector: {
    canvasBg: { en: 'Canvas & Background', hi: 'कैनवास और बैकग्राउंड', bn: 'ক্যানভাস ও ব্যাকগ্রাউন্ড' },
    selectLayerHint: {
      en: 'Select a layer on canvas to edit its text, fonts, and colors, or customize the background below.',
      hi: 'टेक्स्ट, फ़ॉन्ट और रंग बदलने के लिए कैनवास पर किसी लेयर को चुनें, या नीचे बैकग्राउंड बदलें।',
      bn: 'লেখা, ফন্ট ও রঙ পরিবর্তন করতে ক্যানভাসের যেকোনো লেয়ার সিলেক্ট করুন অথবা নিচের ব্যাকগ্রাউন্ড সাজান।',
    },
    aiBackdropTitle: { en: 'Generate AI Backdrop', hi: 'AI बैकग्राउंड बनाएँ', bn: 'AI ব্যাকগ্রাউন্ড বানান' },
    aiBackdropDesc: {
      en: 'Generate high-res backgrounds using MPR AI Studio.',
      hi: 'एमपीआर AI स्टूडियो से उच्च-गुणवत्ता वाला बैकग्राउंड बनाएँ।',
      bn: 'এম্পিয়ার AI স্টুডিও দিয়ে হাই-রেজোলিউশন ব্যাকগ্রাউন্ড তৈরি করুন।',
    },
    openAiGenBtn: { en: 'Open AI Image Generator', hi: 'AI इमेज जनरेटर खोलें', bn: 'AI ইमेজ জেনারেটর খুলুন' },
    curatedGradients: { en: 'Curated Gradients', hi: 'क्यूरेटेड ग्रेडिएंट', bn: 'কিউরেটেড গ্রেডিয়েন্ট' },
    solidBgColor: { en: 'Solid Background Color', hi: 'सॉलिड बैकग्राउंड रंग', bn: 'সলিড ব্যাকগ্রাউন্ড রঙ' },
    scrimOverlay: { en: 'Dark Contrast Overlay', hi: 'डार्क कॉन्ट्रास्ट ओवरले', bn: 'ডার্ক কনট্রাস্ট ওভারলে' },
    bgBlur: { en: 'Background Blur', hi: 'बैकग्राउंड ब्लर', bn: 'ব্যাকগ্রাউন্ড ব্লার' },
    canvasAlignment: { en: 'Align on Canvas & Order', hi: 'कैनवास अलाइनमेंट व क्रम', bn: 'ক্যানভাস অ্যালাইনমেন্ট ও স্তর' },
    textContent: { en: 'Text Content', hi: 'टेक्स्ट / लिखावट', bn: 'লেখা / টেক্সট' },
    typingHelperBtn: { en: 'Indic Typing Helper', hi: 'इंडिक टाइपिंग हेल्पर', bn: 'টাইপিং হেল্পার' },
    textPlaceholder: { en: 'Type here...', hi: 'यहाँ लिखें...', bn: 'এখানে লিখুন...' },
    fontFamily: { en: 'Font Family (EN / HI / BN)', hi: 'फ़ॉन्ट स्टाइल (हिन्दी / বাংলা / EN)', bn: 'ফন্ট ফ্যামিলি (বাংলা / हिन्दी / EN)' },
    fontSize: { en: 'Size', hi: 'आकार (Size)', bn: 'ফন্ট সাইজ' },
    fontWeight: { en: 'Weight', hi: 'मोटाई (Weight)', bn: 'ওয়েট (Weight)' },
    alignment: { en: 'Alignment', hi: 'अलाइनमेंट', bn: 'অ্যালাইনমেন্ট' },
    textColor: { en: 'Text Color', hi: 'टेक्स्ट का रंग', bn: 'লেখার রঙ' },
    bgBadge: { en: 'Highlight Badge Ribbon', hi: 'हाइलाइट बैज रिबन', bn: 'ব্যাকগ্রাউন্ড ব্যাজ' },
    badgeColor: { en: 'Badge Color', hi: 'बैज का रंग', bn: 'ব্যাজের রঙ' },
    cornerRadius: { en: 'Corner Radius', hi: 'कोनों की गोलाई', bn: 'কর্নার রেডিয়াস' },
    textStroke: { en: 'Text Outline Stroke', hi: 'टेक्स्ट आउटलाइन स्ट्रोक', bn: 'আউটলাইন স্ট্রোক' },
    strokeColor: { en: 'Stroke Color', hi: 'स्ट्रोक का रंग', bn: 'স্ট্রোকের রঙ' },
    strokeWidth: { en: 'Stroke Width', hi: 'स्ट्रोक मोटाई', bn: 'স্ট্রোক সাইজ' },
    dropShadow: { en: 'Drop Shadow', hi: 'ड्रॉप शैडो', bn: 'ড্রপ শ্যাডো' },
    motifType: { en: 'Motif / Icon Type', hi: 'मोटिफ / आइकन चुनें', bn: 'আইকন / মোটিফ টাইপ' },
    fillColor: { en: 'Fill Color', hi: 'भरने का रंग (Fill)', bn: 'রঙ (Fill Color)' },
    size: { en: 'Size', hi: 'आकार (Size)', bn: 'সাইজ (Size)' },
    shapeFill: { en: 'Shape Fill Color', hi: 'शेप का रंग', bn: 'শেপের ফিল রঙ' },
    borderStroke: { en: 'Border Stroke', hi: 'बॉर्डर स्ट्रोक रंग', bn: 'বর্ডার স্ট্রোক রঙ' },
    borderSize: { en: 'Border Width', hi: 'बॉर्डर मोटाई', bn: 'বর্ডার সাইজ' },
    qrContent: { en: 'QR Content / UPI / URL', hi: 'QR सामग्री / UPI / लिंक', bn: 'QR কনটেন্ট / UPI / লিঙ্ক' },
    qrCenterBadge: { en: 'Center Badge Icon', hi: 'बीच का आइकन', bn: 'মাঝের লোগো' },
    qrFgColor: { en: 'QR Color', hi: 'QR कोड का रंग', bn: 'QR রঙ' },
    qrBgColor: { en: 'Card Background', hi: 'कार्ड बैकग्राउंड', bn: 'কার্ড ব্যাকগ্রাউন্ড' },
    qrBottomLabel: { en: 'Bottom Banner Label', hi: 'नीचे का लेबल', bn: 'নিচের লেবেল টেক্সট' },
    opacity: { en: 'Opacity', hi: 'पारदर्शिता (Opacity)', bn: 'স্বচ্ছতা (Opacity)' },
    rotation: { en: 'Rotation', hi: 'घुमाव (Rotation)', bn: 'ঘোরানো (Rotation)' },
  },
  dashboard: {
    subtitle: {
      en: 'Trilingual (English • हिन्दी • বাংলা) AI & Graphic Design Studio',
      hi: 'त्रिभाषी (हिन्दी • বাংলা • English) AI और ग्राफ़िक डिज़ाइन स्टूडियो',
      bn: 'ত্রিভাষিক (বাংলা • हिन्दी • English) AI এবং গ্রাফিক ডিজাইন স্টুডিও',
    },
    sectionTitle: { en: 'Choose What to Create', hi: 'चुनें कि आप क्या बनाना चाहते हैं', bn: 'কী তৈরি করতে চান তা বেছে নিন' },
    photoTitle: { en: '1. AI Photo Generator', hi: '१. AI फ़ोटो जनरेटर', bn: '১. AI ফটো জেনারেটর' },
    photoDesc: {
      en: 'Generate high-resolution photos & backgrounds from text prompts using MPR AI Studio.',
      hi: 'एमपीआर AI स्टूडियो से टेक्स्ट प्रॉम्प्ट द्वारा उच्च-गुणवत्ता फ़ोटो व बैकग्राउंड बनाएँ।',
      bn: 'এম্পিয়ার AI স্টুডিও দিয়ে প্রম্পট থেকে হাই-রেজোলিউশন ছবি ও ব্যাকগ্রাউন্ড তৈরি করুন।',
    },
    bannerTitle: { en: '2. Business Banner Maker', hi: '२. बिज़नेस बैनर मेकर', bn: '২. বিজনেস ব্যানার মেকার' },
    bannerDesc: {
      en: 'Create shop flex boards & covers in English, Hindi, or Bengali. Preserves exact business names, prices, and phones.',
      hi: 'हिन्दी, বাংলা या English में दुकान के फ्लेक्स बोर्ड व बैनर बनाएँ। नाम, कीमत व फ़ोन नंबर सटीक रहते हैं।',
      bn: 'বাংলা, हिन्दी বা English-এ দোকানের ফ্লেক্স ও ব্যানার তৈরি করুন। নাম, দাম ও ফোন নম্বর অবিকৃত থাকে।',
    },
    logoTitle: { en: '3. AI & Vector Logo Maker', hi: '३. AI और वेक्टर लोगो मेकर', bn: '৩. AI ও ভেক্টর লোগো মেকার' },
    logoDesc: {
      en: 'Craft heritage seals, festive emblems, or modern vector logos in 3 languages. Export in crisp SVG, PNG & PDF.',
      hi: 'पारंपरिक मुहर या आधुनिक वेक्टर लोगो 3 भाषाओं में बनाएँ। SVG, PNG और PDF में तुरंत डाउनलोड करें।',
      bn: 'ঐতিহ্যবাহী সিল বা মডার্ন ভেক্টর লোগো ৩ ভাষায় তৈরি করুন। SVG, PNG ও PDF ফরম্যাটে এক্সপোর্ট করুন।',
    },
    adTitle: { en: '4. Business Ad Maker', hi: '४. विज्ञापन पोस्टर मेकर', bn: '৪. বিজ্ঞাপন ও পোস্টার মেকার' },
    adDesc: {
      en: 'Design Instagram posts, WhatsApp status flyers, and print pamphlets with exact offers and store info.',
      hi: 'Instagram, WhatsApp स्टेटस और प्रिंट फ़्लायर के लिए ऑफ़र विज्ञापन डिज़ाइन करें।',
      bn: 'ইনস্টাগ্রাম, হোয়াটসঅ্যাপ স্ট্যাটাস ও প্রিন্ট লিফলেটের জন্য সঠিক অফারসহ বিজ্ঞাপন তৈরি করুন।',
    },
    icardTitle: { en: '5. ID Card, Badge & ATM Visiting Card', hi: '५. आई-कार्ड, बैज व ATM विज़िटिंग कार्ड', bn: '৫. আইডি কার্ড, ব্যাচ ও ATM ভিজিটিং কার্ড' },
    icardDesc: {
      en: 'Step-by-step School, College, Employee ID cards, Event Badges & metallic ATM-style Visiting Cards with photo, chip, QR & rotation.',
      hi: 'स्कूल, कॉलेज, कर्मचारी आईडी कार्ड, इवेंट बैज और स्मार्ट चिप वाले ATM-स्टाइल विज़िटिंग कार्ड स्टेप-बाय-स्टेप बनाएँ।',
      bn: 'স্কুল, কলেজ ও অফিস এমপ্লয়ি আইডি কার্ড, ইভেন্ট ব্যাচ এবং স্মার্ট চিপ ও QR-সহ ATM স্টাইল ভিজিটিং কার্ড ধাপে ধাপে তৈরি করুন।',
    },
    certTitle: { en: '6. Certificate & Invitation Card Studio', hi: '६. सर्टिफिकेट व निमंत्रण कार्ड स्टूडियो', bn: '৬. সার্টিফিকেট ও নিমন্ত্রণ কার্ড স্টুডিও' },
    certDesc: {
      en: 'Craft Merit Certificates, Wedding/Annaprashan Invitations, Griha Pravesh & Festive Greeting Cards in A4 Print or Social sizes.',
      hi: 'स्कूल सर्टिफिकेट, विवाह निमंत्रण, गृह प्रवेश और त्यौहार शुभकामना कार्ड A4 प्रिंट व सोशल साइज में बनाएँ।',
      bn: 'স্কুল সার্টিফিকেট, বিবাহ/অন্নপ্রাশন নিমন্ত্রণ পত্র, গৃহপ্রবেশ ও শারদীয় শুভেচ্ছা কার্ড A4 প্রিন্ট বা সোশ্যাল সাইজে বানান।',
    },
    qrTitle: { en: 'UPI & WhatsApp QR Code Generator', hi: 'UPI और WhatsApp QR कोड जनरेटर', bn: 'UPI ও WhatsApp QR কোড জেনারেটর' },
    qrDesc: {
      en: 'Generate 100% scannable vector QR codes for GPay, PhonePe, Paytm, and WhatsApp Orders with custom labels.',
      hi: 'GPay, PhonePe, Paytm और WhatsApp ऑर्डर के लिए १००% स्कैन करने योग्य QR कोड बनाएँ।',
      bn: 'GPay, PhonePe, Paytm পেমেন্ট ও WhatsApp অর্ডারের জন্য ১০০% স্ক্যানযোগ্য ভেক্টর QR কোড তৈরি করুন।',
    },
    freeTitle: { en: '5-Minute Full Trial on Verified Login', hi: 'लॉगिन पर 5 मिनट का फुल ट्रायल', bn: 'লগইন করলে ৫ মিনিটের ফুল ট্রায়াল' },
    freeDesc: {
      en: 'Sign in with a verified account to try every studio tool (Banner, PDF, Photo, Audio, Shop Office & Ultra-HD Export) for 5 minutes. Subscribe to Pro anytime for unlimited access.',
      hi: 'वेरिफ़ाइड अकाउंट से लॉगिन करके 5 मिनट तक सभी स्टूडियो टूल्स (PDF, फ़ोटो, ऑडियो, शॉप ऑफिस व अल्ट्रा-HD एक्सपोर्ट) इस्तेमाल करें। लगातार एक्सेस के लिए प्रो प्लान लें।',
      bn: 'ভেরিফায়েড অ্যাকাউন্টে লগইন করে ৫ মিনিট সব স্টুডিও টুল (ব্যানার, PDF, ফটো, অডিও, শপ অফিস ও Ultra-HD এক্সপোর্ট) ব্যবহার করুন। এরপর চালু রাখতে Pro সাবস্ক্রিপশন নিন।',
    },
    viewTemplates: { en: 'View Curated Templates', hi: 'तैयार टेम्पलेट देखें', bn: 'কিউরেটেড টেমপ্লেট দেখুন' },
    openWorkspace: { en: 'Open Workspace', hi: 'डिज़ाइन कैनवास खोलें', bn: 'ডিজাইন ক্যানভাসে যান' },
  },
  common: {
    cancel: { en: 'Cancel', hi: 'रद्द करें', bn: 'বাতিল' },
    close: { en: 'Close', hi: 'बंद करें', bn: 'বন্ধ করুন' },
    designLanguage: { en: 'Design Content Language', hi: 'डिज़ाइन की भाषा चुनें', bn: 'ডিজাইনের ভাষা নির্বাচন করুন' },
    creating: { en: 'Creating...', hi: 'बन रहा है...', bn: 'তৈরি হচ্ছে...' },
  },
};

interface LanguageContextValue {
  lang: AppLanguage;
  setLang: (lang: AppLanguage) => void;
  t: (text: TrilingualText) => string;
}

const LanguageContext = createContext<LanguageContextValue | undefined>(undefined);

const STORAGE_KEY = 'bharat-design-language';

export const LanguageProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [lang, setLangState] = useState<AppLanguage>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEY) as AppLanguage | null;
      if (saved === 'en' || saved === 'hi' || saved === 'bn') return saved;
    } catch {
      // ignore storage errors
    }
    return 'en';
  });

  const setLang = (next: AppLanguage) => {
    setLangState(next);
    try {
      localStorage.setItem(STORAGE_KEY, next);
    } catch {
      // ignore storage errors
    }
  };

  useEffect(() => {
    document.documentElement.lang = lang;
  }, [lang]);

  const t = (text: TrilingualText) => text[lang] || text.en;

  return (
    <LanguageContext.Provider value={{ lang, setLang, t }}>
      {children}
    </LanguageContext.Provider>
  );
};

export function useLanguage(): LanguageContextValue {
  const ctx = useContext(LanguageContext);
  if (!ctx) {
    return {
      lang: 'en',
      setLang: () => {},
      t: (text: TrilingualText) => text.en,
    };
  }
  return ctx;
}
