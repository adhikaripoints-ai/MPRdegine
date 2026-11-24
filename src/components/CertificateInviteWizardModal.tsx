import React, { useState, useMemo } from 'react';
import {
  X,
  Award,
  Sparkles,
  Check,
  Calendar,
  MapPin,
  FileSignature,
  QrCode,
  ShieldCheck,
  Heart,
} from 'lucide-react';
import {
  DesignProject,
  DesignLayer,
  BackgroundConfig,
  AppLanguage,
  TextLayer,
  ShapeLayer,
  MotifLayer,
  QrCodeLayer,
} from '../types/design';
import { useLanguage, pickText } from '../i18n/LanguageContext';

interface CertificateInviteWizardModalProps {
  isOpen: boolean;
  onClose: () => void;
  onApplyDesign: (projectData: Partial<DesignProject>) => void;
}

type StudioKind = 'merit' | 'training' | 'festive' | 'wedding' | 'housewarming';
type CardSizeKey = 'a4-landscape' | 'a4-portrait' | 'social-45' | 'square';

interface ThemePreset {
  id: string;
  label: { en: string; hi: string; bn: string };
  bg: BackgroundConfig;
  borderColor: string;
  innerBorderColor: string;
  accentColor: string;
  headingColor: string;
  bodyColor: string;
  badgeBg: string;
  badgeText: string;
  previewHex: string;
}

const THEMES: ThemePreset[] = [
  {
    id: 'ivory-gold',
    label: { en: 'Ivory & Royal Gold', hi: 'आइवरी व शाही स्वर्ण', bn: 'আইভরি ও রাজকীয় সোনা' },
    bg: { type: 'solid', color: '#FFFBEB', scrimOpacity: 0, scrimColor: '#000000', blur: 0 },
    borderColor: '#B45309',
    innerBorderColor: '#D97706',
    accentColor: '#D97706',
    headingColor: '#1E3A8A',
    bodyColor: '#1E293B',
    badgeBg: '#92400E',
    badgeText: '#FEF3C7',
    previewHex: '#FFFBEB',
  },
  {
    id: 'crimson-gold',
    label: { en: 'Royal Crimson & Gold', hi: 'शाही सिन्दूरी व स्वर्ण', bn: 'সিঁদুরে লাল ও সোনা' },
    bg: {
      type: 'gradient',
      gradient: 'linear-gradient(155deg, #450a0a 0%, #7f1d1d 48%, #450a0a 100%)',
      scrimOpacity: 0.2,
      scrimColor: '#000000',
      blur: 0,
    },
    borderColor: '#FACC15',
    innerBorderColor: '#FDE047',
    accentColor: '#FACC15',
    headingColor: '#FDE047',
    bodyColor: '#FEF3C7',
    badgeBg: '#FACC15',
    badgeText: '#450A0A',
    previewHex: '#7f1d1d',
  },
  {
    id: 'emerald-brass',
    label: { en: 'Temple Emerald & Brass', hi: 'हरित व पीतल स्वर्ण', bn: 'পান্না সবুজ ও পিতল' },
    bg: {
      type: 'gradient',
      gradient: 'linear-gradient(155deg, #022c22 0%, #064e3b 50%, #065f46 100%)',
      scrimOpacity: 0.2,
      scrimColor: '#000000',
      blur: 0,
    },
    borderColor: '#F59E0B',
    innerBorderColor: '#FDE68A',
    accentColor: '#FBBF24',
    headingColor: '#FEF08A',
    bodyColor: '#ECFDF5',
    badgeBg: '#F59E0B',
    badgeText: '#022C22',
    previewHex: '#064e3b',
  },
  {
    id: 'navy-platinum',
    label: { en: 'Midnight Navy & Gold', hi: 'नेवी ब्लू व स्वर्ण', bn: 'মিডনাইট নেভি ও সোনা' },
    bg: {
      type: 'gradient',
      gradient: 'linear-gradient(155deg, #0f172a 0%, #1e1b4b 50%, #020617 100%)',
      scrimOpacity: 0.2,
      scrimColor: '#000000',
      blur: 0,
    },
    borderColor: '#FBBF24',
    innerBorderColor: '#38BDF8',
    accentColor: '#FACC15',
    headingColor: '#FDE047',
    bodyColor: '#F8FAFC',
    badgeBg: '#FACC15',
    badgeText: '#0F172A',
    previewHex: '#1e1b4b',
  },
  {
    id: 'saffron-cream',
    label: { en: 'Sacred Saffron Cream', hi: 'केसरिया व क्रीम', bn: 'গেরুয়া ও চন্দন' },
    bg: { type: 'solid', color: '#FFF7ED', scrimOpacity: 0, scrimColor: '#000000', blur: 0 },
    borderColor: '#C2410C',
    innerBorderColor: '#EA580C',
    accentColor: '#C2410C',
    headingColor: '#7C2D12',
    bodyColor: '#431407',
    badgeBg: '#C2410C',
    badgeText: '#FFF7ED',
    previewHex: '#FFF7ED',
  },
];

interface KindPreset {
  id: StudioKind;
  label: { en: string; hi: string; bn: string };
  defaultSize: CardSizeKey;
  defaultTheme: string;
  motif: string;
  sealMotif: string;
  org: { en: string; hi: string; bn: string };
  title: { en: string; hi: string; bn: string };
  subtitle: { en: string; hi: string; bn: string };
  recipient: { en: string; hi: string; bn: string };
  description: { en: string; hi: string; bn: string };
  dateText: { en: string; hi: string; bn: string };
  venueOrSign: { en: string; hi: string; bn: string };
}

const KIND_PRESETS: KindPreset[] = [
  {
    id: 'merit',
    label: { en: 'Merit Certificate', hi: 'मेधा प्रमाण-पत्र', bn: 'মেধা প্রশংসাপত্র' },
    defaultSize: 'a4-landscape',
    defaultTheme: 'ivory-gold',
    motif: 'school_crest',
    sealMotif: 'gold_ribbon_seal',
    org: {
      en: 'BHARAT NATIONAL ACADEMY',
      hi: 'भारत राष्ट्रीय विद्यापीठ संस्थान',
      bn: 'ভারত জাতীয় বিদ্যাপীঠ ও একাডেমি',
    },
    title: {
      en: 'CERTIFICATE OF MERIT',
      hi: 'उत्कृष्टता एवं मेधा प्रमाण-पत्र',
      bn: 'কৃতিত্ব ও মেধা প্রশংসাপত্র',
    },
    subtitle: {
      en: 'This certificate is proudly presented to',
      hi: 'यह सम्मान-पत्र ससम्मान प्रदान किया जाता है',
      bn: 'এই সম্মাননা সনদপত্র সগৌরবে প্রদান করা হচ্ছে',
    },
    recipient: {
      en: 'Ananya Chatterjee',
      hi: 'आयुषी शर्मा',
      bn: 'সৌম্যজিৎ চট্টোপাধ্যায়',
    },
    description: {
      en: 'For securing First Rank in Annual Science & Arts Exhibition 2026.',
      hi: 'वार्षिक विज्ञान एवं कला प्रदर्शनी २०२६ में प्रथम स्थान प्राप्त करने हेतु।',
      bn: 'বার্ষিক বিজ্ঞান ও কলা প্রদর্শনী ২০২৬-এ প্রথম স্থান অধিকার করার জন্য।',
    },
    dateText: {
      en: 'Date: 24 Nov 2026',
      hi: 'दिनांक: २४ नवम्बर २०२६',
      bn: 'তারিখ: ২৪ নভেম্বর ২০২৬',
    },
    venueOrSign: {
      en: 'Principal & Director',
      hi: 'प्रधानाचार्य एवं निदेशक',
      bn: 'প্রধান শিক্ষক / অধিকর্তা',
    },
  },
  {
    id: 'training',
    label: { en: 'Course / Skill Cert', hi: 'प्रशिक्षण प्रमाण-पत्र', bn: 'প্রশিক্ষণ সনদ' },
    defaultSize: 'a4-landscape',
    defaultTheme: 'navy-platinum',
    motif: 'verified_seal',
    sealMotif: 'gold_ribbon_seal',
    org: {
      en: 'SKILL BHARAT TECH INSTITUTE',
      hi: 'स्किल भारत तकनीकी संस्थान',
      bn: 'স্কিল ভারত টেকনিক্যাল ইনস্টিটিউট',
    },
    title: {
      en: 'CERTIFICATE OF COMPLETION',
      hi: 'कौशल प्रशिक्षण पूर्णता प्रमाण-पत्र',
      bn: 'প্রশিক্ষণ সমাপ্তি শংসাপত্র',
    },
    subtitle: {
      en: 'Successfully awarded to',
      hi: 'यह प्रमाणित किया जाता है कि',
      bn: 'এই মর্মে শংসাপত্র প্রদান করা হচ্ছে যে',
    },
    recipient: {
      en: 'Subhamoy Das',
      hi: 'रोहित कुमार वर्मा',
      bn: 'শুভময় অধিকারী',
    },
    description: {
      en: 'Completed 6-Month Diploma in Computer Applications & Graphic Design (Grade A+).',
      hi: '६ माह का कंप्यूटर एवं ग्राफ़िक डिज़ाइन डिप्लोमा (ग्रेड A+) सफलतापूर्वक पूर्ण किया।',
      bn: '৬ মাসের কম্পিউটার অ্যাপ্লিকেশন ও গ্রাফিক ডিজাইন কোর্স (গ্রেড A+) সফলভাবে সম্পন্ন করেছেন।',
    },
    dateText: {
      en: 'Reg No: SB-2026-842',
      hi: 'पंजीयन क्र.: SB-2026-842',
      bn: 'রেজি নং: SB-2026-842',
    },
    venueOrSign: {
      en: 'Authorized Signatory',
      hi: 'अधिकृत हस्ताक्षरकर्ता',
      bn: 'অনুমোদিত স্বাক্ষরকারী',
    },
  },
  {
    id: 'wedding',
    label: { en: 'Wedding / Ceremony Invite', hi: 'विवाह / शुभ निमंत्रण', bn: 'বিবাহ / অন্নপ্রাশন নিমন্ত্রণ' },
    defaultSize: 'social-45',
    defaultTheme: 'crimson-gold',
    motif: 'kalash',
    sealMotif: 'auspicious_crest',
    org: {
      en: '॥ SHUBH VIVAH INVITATION ॥',
      hi: '॥ श्री गणेशाय नमः · शुभ विवाह ॥',
      bn: '॥ শুভ বিবাহ · প্রীতি ও শুভেচ্ছা ॥',
    },
    title: {
      en: 'Aarav  &  Ananya',
      hi: 'आयुष्मान आरव  ❤️  सौ. का. अनन्या',
      bn: 'শুভজিৎ  ❤️  অন্বেষা',
    },
    subtitle: {
      en: 'With blessings of elders, we cordially invite your family',
      hi: 'बड़ों के आशीर्वाद सहित आपको सपरिवार सादर आमंत्रित करते हैं',
      bn: 'গুরুজনদের আশীর্বাদ ও ভালোবাসায় সপরিবারে আপনার সাদর আমন্ত্রণ রইল',
    },
    recipient: {
      en: 'Chatterjee & Sen Family',
      hi: 'शर्मा एवं वर्मा परिवार',
      bn: 'মুখার্জী ও সেন পরিবার',
    },
    description: {
      en: 'Join us for the auspicious Wedding & Grand Reception Dinner.',
      hi: 'शुभ विवाह समारोह एवं प्रीतिभोज में पधारकर वर-वधू को आशीर्वाद दें।',
      bn: 'শুভ বিবাহ বাসর ও প্রীতিভোজ অনুষ্ঠানে আপনার উজ্জ্বল উপস্থিতি একান্ত কাম্য।',
    },
    dateText: {
      en: 'Sunday, 12 Dec 2026 · 7:30 PM',
      hi: 'रविवार, १२ दिसम्बर २०२६ · रात्रि ७:३० बजे',
      bn: 'রবিবার, ১২ই ডিসেম্বর ২০২৬ · সন্ধ্যা ৭:৩০ টা',
    },
    venueOrSign: {
      en: 'Royal Banquet Hall, Salt Lake, Kolkata',
      hi: 'राजमहल पैलेस, सिविल लाइन्स, जयपुर',
      bn: 'রাজমহল ব্যাঙ্কোয়েট হল, সল্টলেক, কলকাতা',
    },
  },
  {
    id: 'festive',
    label: { en: 'Festive Greeting Card', hi: 'त्यौहार शुभकामना कार्ड', bn: 'উৎসব শুভেচ্ছা কার্ড' },
    defaultSize: 'square',
    defaultTheme: 'crimson-gold',
    motif: 'diya',
    sealMotif: 'lotus',
    org: {
      en: 'WARM FESTIVE GREETINGS',
      hi: 'हार्दिक त्यौहार शुभकामनाएँ',
      bn: '॥ শারদীয় ও দীপাবলির প্রীতি ও শুভেচ্ছা ॥',
    },
    title: {
      en: 'Happy Diwali & Festive Season',
      hi: 'शुभ दीपावली एवं नववर्ष मंगलमय हो',
      bn: 'শুভ শারদীয়া ও দীপাবলির আন্তরিক শুভেচ্ছা',
    },
    subtitle: {
      en: 'May light, prosperity, and joy illuminate your home',
      hi: 'माँ लक्ष्मी व गणेश जी की कृपा से आपका घर सुख-समृद्धि से आलोकित हो',
      bn: 'আলো, আনন্দ ও সমৃদ্ধিতে ভরে উঠুক আপনার ও আপনার পরিবারের প্রতিটি দিন',
    },
    recipient: {
      en: 'From: Bharat Jewellers & Family',
      hi: 'शुभेच्छु: श्री गणेश ज्वेलर्स परिवार',
      bn: 'শুভেচ্ছান্তে: স্বর্ণকমল জুয়েলার্স পরিবার',
    },
    description: {
      en: 'Thank you for your continued trust and patronage.',
      hi: 'आपके अटूट विश्वास और स्नेह के लिए हृदय से धन्यवाद।',
      bn: 'আপনার অটুট বিশ্বাস ও ভালোবাসার জন্য আন্তরিক ধন্যবাদ ও কৃতজ্ঞতা।',
    },
    dateText: {
      en: 'Season 2026–2027',
      hi: 'शुभ संवत् २०८३',
      bn: 'শুভ উৎসব ১৪৩৩',
    },
    venueOrSign: {
      en: '📞 +91 98765 43210 · MG Road',
      hi: '📞 +91 98765 43210 · मेन मार्केट',
      bn: '📞 +91 98765 43210 · কলেজ স্ট্রিট',
    },
  },
  {
    id: 'housewarming',
    label: { en: 'Griha Pravesh / Opening', hi: 'गृह प्रवेश / उद्घाटन', bn: 'গৃহপ্রবেশ / শুভ উদ্বোধন' },
    defaultSize: 'a4-portrait',
    defaultTheme: 'saffron-cream',
    motif: 'kalash',
    sealMotif: 'lotus',
    org: {
      en: '॥ GRIHA PRAVESH & INAUGURATION ॥',
      hi: '॥ शुभ गृह प्रवेश एवं पूजा निमंत्रण ॥',
      bn: '॥ শুভ গৃহপ্রবেশ ও মাঙ্গলিক অনুষ্ঠান ॥',
    },
    title: {
      en: 'Auspicious Housewarming Ceremony',
      hi: 'पावन गृह प्रवेश एवं सत्यनारायण पूजा',
      bn: 'নতুন গৃহে পদার্পণ ও পূজানুষ্ঠান',
    },
    subtitle: {
      en: 'Your gracious presence will double our happiness',
      hi: 'इस पावन अवसर पर सपरिवार पधारने का स्नेहपूर्ण आमंत्रण',
      bn: 'এই মাঙ্গলিক দিনে আপনার সপরিবার উপস্থিতি আমাদের আনন্দ দ্বিগুণ করবে',
    },
    recipient: {
      en: 'Mr. & Mrs. Mukherjee',
      hi: 'श्री राजेश एवं सुनीता तिवारी',
      bn: 'শ্রীমান তপন ও শ্রীমতী সুমনা পাল',
    },
    description: {
      en: 'Sacred Puja at 10:30 AM followed by Prasad & Lunch at 1:00 PM.',
      hi: 'प्रातः १०:३० बजे हवन-पूजन एवं दोपहर १:०० बजे से स्नेह-भोज।',
      bn: 'সকাল ১০:৩০ টায় শুভ পূজা ও দুপুর ১:০০ টায় মধ্যাহ্নভোজ।',
    },
    dateText: {
      en: 'Friday, 18 Dec 2026 · 10:30 AM',
      hi: 'शुक्रवार, १८ दिसम्बर २०२६ · प्रातः १०:३० बजे',
      bn: 'শুক্রবার, ১৮ই ডিসেম্বর ২০২৬ · সকাল ১০:৩০ টা',
    },
    venueOrSign: {
      en: 'Plot 42, Shantiniketan Enclave, Howrah',
      hi: 'मकान सं. ४२, गोमती नगर, लखनऊ',
      bn: '৪২ শান্তিনিকেতন আবাসন, হাওড়া',
    },
  },
];

const SIZE_MAP: Record<CardSizeKey, { w: number; h: number; label: { en: string; hi: string; bn: string } }> = {
  'a4-landscape': {
    w: 1754,
    h: 1240,
    label: { en: 'A4 Landscape Print', hi: 'A4 लैंडस्केप प्रिंट', bn: 'A4 ল্যান্ডস্কেপ প্রিন্ট' },
  },
  'a4-portrait': {
    w: 1240,
    h: 1754,
    label: { en: 'A4 Portrait Print', hi: 'A4 पोर्ट्रेट प्रिंट', bn: 'A4 পোর্ট্রেট প্রিন্ট' },
  },
  'social-45': {
    w: 1080,
    h: 1350,
    label: { en: '4:5 WhatsApp / Insta', hi: '4:5 व्हाट्सएप / इंस्टा', bn: '4:5 হোয়াটসঅ্যাপ কার্ড' },
  },
  square: {
    w: 1080,
    h: 1080,
    label: { en: '1:1 Square Greeting', hi: '1:1 स्क्वायर कार्ड', bn: '1:1 স্কোয়ার কার্ড' },
  },
};

export const CertificateInviteWizardModal: React.FC<CertificateInviteWizardModalProps> = ({
  isOpen,
  onClose,
  onApplyDesign,
}) => {
  const { lang } = useLanguage();
  const [contentLang, setContentLang] = useState<AppLanguage>(lang);
  const [kindId, setKindId] = useState<StudioKind>('merit');
  const [sizeKey, setSizeKey] = useState<CardSizeKey>('a4-landscape');
  const [themeId, setThemeId] = useState<string>('ivory-gold');

  const initialPreset = KIND_PRESETS[0];
  const [orgName, setOrgName] = useState(initialPreset.org[lang]);
  const [cardTitle, setCardTitle] = useState(initialPreset.title[lang]);
  const [subtitle, setSubtitle] = useState(initialPreset.subtitle[lang]);
  const [recipientName, setRecipientName] = useState(initialPreset.recipient[lang]);
  const [description, setDescription] = useState(initialPreset.description[lang]);
  const [dateText, setDateText] = useState(initialPreset.dateText[lang]);
  const [venueOrSign, setVenueOrSign] = useState(initialPreset.venueOrSign[lang]);
  const [includeSeal, setIncludeSeal] = useState(true);
  const [includeQr, setIncludeQr] = useState(false);
  const [qrValue, setQrValue] = useState('https://mprdegine.pages.dev');

  const activePreset = useMemo(
    () => KIND_PRESETS.find((k) => k.id === kindId) || KIND_PRESETS[0],
    [kindId]
  );

  const activeTheme = useMemo(
    () => THEMES.find((t) => t.id === themeId) || THEMES[0],
    [themeId]
  );

  const applyKindDefaults = (nextKind: StudioKind, targetLang: AppLanguage) => {
    const preset = KIND_PRESETS.find((k) => k.id === nextKind) || KIND_PRESETS[0];
    setKindId(nextKind);
    setSizeKey(preset.defaultSize);
    setThemeId(preset.defaultTheme);
    setOrgName(preset.org[targetLang]);
    setCardTitle(preset.title[targetLang]);
    setSubtitle(preset.subtitle[targetLang]);
    setRecipientName(preset.recipient[targetLang]);
    setDescription(preset.description[targetLang]);
    setDateText(preset.dateText[targetLang]);
    setVenueOrSign(preset.venueOrSign[targetLang]);
  };

  const handleLangChange = (nextLang: AppLanguage) => {
    setContentLang(nextLang);
    const preset = KIND_PRESETS.find((k) => k.id === kindId) || KIND_PRESETS[0];
    setOrgName(preset.org[nextLang]);
    setCardTitle(preset.title[nextLang]);
    setSubtitle(preset.subtitle[nextLang]);
    setRecipientName(preset.recipient[nextLang]);
    setDescription(preset.description[nextLang]);
    setDateText(preset.dateText[nextLang]);
    setVenueOrSign(preset.venueOrSign[nextLang]);
  };

  const generatedLayers = useMemo<DesignLayer[]>(() => {
    const dims = SIZE_MAP[sizeKey];
    const w = dims.w;
    const h = dims.h;
    const cx = Math.round(w / 2);
    const isLandscape = w > h;

    const displayFont =
      contentLang === 'hi'
        ? 'Tiro Devanagari Hindi'
        : contentLang === 'bn'
        ? 'Tiro Bangla'
        : 'Outfit';
    const bodyFont =
      contentLang === 'hi'
        ? 'Noto Sans Devanagari'
        : contentLang === 'bn'
        ? 'Hind Siliguri'
        : 'Plus Jakarta Sans';

    const margin = Math.round(Math.min(w, h) * 0.036);
    const innerMargin = Math.round(Math.min(w, h) * 0.058);

    const outerFrame: ShapeLayer = {
      id: `cert-outer-${Date.now()}`,
      type: 'shape',
      name: 'Outer Royal Border',
      x: margin,
      y: margin,
      width: w - margin * 2,
      height: h - margin * 2,
      rotation: 0,
      opacity: 1,
      shapeType: 'rect',
      fillColor: 'transparent',
      strokeColor: activeTheme.borderColor,
      strokeWidth: isLandscape ? 10 : 8,
      borderRadius: 16,
    };

    const innerFrame: ShapeLayer = {
      id: `cert-inner-${Date.now() + 1}`,
      type: 'shape',
      name: 'Inner Accent Border',
      x: innerMargin,
      y: innerMargin,
      width: w - innerMargin * 2,
      height: h - innerMargin * 2,
      rotation: 0,
      opacity: 0.85,
      shapeType: 'rect',
      fillColor: 'transparent',
      strokeColor: activeTheme.innerBorderColor,
      strokeWidth: 3,
      borderRadius: 10,
    };

    const watermarkSize = Math.round(Math.min(w, h) * 0.42);
    const watermark: MotifLayer = {
      id: `cert-wm-${Date.now() + 2}`,
      type: 'motif',
      name: 'Mandala Watermark',
      x: Math.round((w - watermarkSize) / 2),
      y: Math.round((h - watermarkSize) / 2),
      width: watermarkSize,
      height: watermarkSize,
      rotation: 0,
      opacity: 0.08,
      motifKey: 'mandala',
      fillColor: activeTheme.accentColor,
    };

    const cornerSize = Math.round(Math.min(w, h) * 0.11);
    const cornerTopLeft: MotifLayer = {
      id: `cert-ctl-${Date.now() + 3}`,
      type: 'motif',
      name: 'Top-Left Alpona',
      x: innerMargin + 12,
      y: innerMargin + 12,
      width: cornerSize,
      height: cornerSize,
      rotation: 0,
      opacity: 0.9,
      motifKey: 'corner_alpona',
      fillColor: activeTheme.accentColor,
    };

    const cornerTopRight: MotifLayer = {
      id: `cert-ctr-${Date.now() + 4}`,
      type: 'motif',
      name: 'Top-Right Alpona',
      x: w - innerMargin - cornerSize - 12,
      y: innerMargin + 12,
      width: cornerSize,
      height: cornerSize,
      rotation: 90,
      opacity: 0.9,
      motifKey: 'corner_alpona',
      fillColor: activeTheme.accentColor,
    };

    const crestSize = Math.round(Math.min(w, h) * 0.1);
    const topCrest: MotifLayer = {
      id: `cert-crest-${Date.now() + 5}`,
      type: 'motif',
      name: 'Top Emblem',
      x: Math.round(cx - crestSize / 2),
      y: Math.round(h * 0.09),
      width: crestSize,
      height: crestSize,
      rotation: 0,
      opacity: 1,
      motifKey: activePreset.motif,
      fillColor: activeTheme.accentColor,
    };

    const layers: DesignLayer[] = [outerFrame, innerFrame, watermark, cornerTopLeft, cornerTopRight, topCrest];

    const orgLayer: TextLayer = {
      id: `cert-org-${Date.now() + 6}`,
      type: 'text',
      name: 'Organization / Header',
      x: cx,
      y: Math.round(h * 0.22),
      width: Math.round(w * 0.78),
      height: 54,
      rotation: 0,
      opacity: 1,
      text: orgName,
      fontFamily: bodyFont,
      fontSize: isLandscape ? 38 : 30,
      fontWeight: '700',
      color: activeTheme.headingColor,
      textAlign: 'center',
      letterSpacing: 1.5,
      lineHeight: 1.2,
    };

    const titleLayer: TextLayer = {
      id: `cert-title-${Date.now() + 7}`,
      type: 'text',
      name: 'Main Title',
      x: cx,
      y: Math.round(h * 0.305),
      width: Math.round(w * 0.82),
      height: 76,
      rotation: 0,
      opacity: 1,
      text: cardTitle,
      fontFamily: displayFont,
      fontSize: isLandscape ? 60 : 46,
      fontWeight: '800',
      color: activeTheme.accentColor,
      textAlign: 'center',
      letterSpacing: 1,
      lineHeight: 1.2,
    };

    const dividerW = Math.round(w * 0.32);
    const divider: MotifLayer = {
      id: `cert-div-${Date.now() + 8}`,
      type: 'motif',
      name: 'Ornamental Divider',
      x: Math.round(cx - dividerW / 2),
      y: Math.round(h * 0.345),
      width: dividerW,
      height: 44,
      rotation: 0,
      opacity: 0.9,
      motifKey: 'ornamental_divider',
      fillColor: activeTheme.accentColor,
    };

    const subtitleLayer: TextLayer = {
      id: `cert-sub-${Date.now() + 9}`,
      type: 'text',
      name: 'Subtitle Line',
      x: cx,
      y: Math.round(h * 0.425),
      width: Math.round(w * 0.76),
      height: 44,
      rotation: 0,
      opacity: 0.92,
      text: subtitle,
      fontFamily: bodyFont,
      fontSize: isLandscape ? 26 : 24,
      fontWeight: '600',
      color: activeTheme.bodyColor,
      textAlign: 'center',
      letterSpacing: 0.5,
      lineHeight: 1.3,
    };

    const recipientLayer: TextLayer = {
      id: `cert-rec-${Date.now() + 10}`,
      type: 'text',
      name: 'Honoree / Couple Name',
      x: cx,
      y: Math.round(h * 0.515),
      width: Math.round(w * 0.82),
      height: 84,
      rotation: 0,
      opacity: 1,
      text: recipientName,
      fontFamily: displayFont,
      fontSize: isLandscape ? 68 : 52,
      fontWeight: '700',
      color: activeTheme.headingColor,
      textAlign: 'center',
      letterSpacing: 1,
      lineHeight: 1.2,
    };

    const descLayer: TextLayer = {
      id: `cert-desc-${Date.now() + 11}`,
      type: 'text',
      name: 'Citation / Details',
      x: cx,
      y: Math.round(h * 0.61),
      width: Math.round(w * 0.78),
      height: 52,
      rotation: 0,
      opacity: 0.95,
      text: description,
      fontFamily: bodyFont,
      fontSize: isLandscape ? 27 : 24,
      fontWeight: '400',
      color: activeTheme.bodyColor,
      textAlign: 'center',
      letterSpacing: 0.4,
      lineHeight: 1.3,
    };

    const dateLayer: TextLayer = {
      id: `cert-date-${Date.now() + 12}`,
      type: 'text',
      name: 'Date / Time Badge',
      x: isLandscape ? Math.round(w * 0.25) : cx,
      y: isLandscape ? Math.round(h * 0.80) : Math.round(h * 0.72),
      width: Math.round(w * 0.45),
      height: 46,
      rotation: 0,
      opacity: 1,
      text: dateText,
      fontFamily: bodyFont,
      fontSize: isLandscape ? 24 : 24,
      fontWeight: '700',
      color: isLandscape ? activeTheme.bodyColor : activeTheme.badgeText,
      textAlign: 'center',
      letterSpacing: 0.5,
      lineHeight: 1.2,
      hasBgBadge: !isLandscape,
      bgBadgeColor: activeTheme.badgeBg,
      bgBadgeRadius: 20,
    };

    const venueSignLayer: TextLayer = {
      id: `cert-sign-${Date.now() + 13}`,
      type: 'text',
      name: 'Venue / Signature',
      x: isLandscape ? Math.round(w * 0.75) : cx,
      y: isLandscape ? Math.round(h * 0.80) : Math.round(h * 0.82),
      width: Math.round(w * 0.65),
      height: 44,
      rotation: 0,
      opacity: 1,
      text: venueOrSign,
      fontFamily: bodyFont,
      fontSize: isLandscape ? 25 : 23,
      fontWeight: '700',
      color: activeTheme.headingColor,
      textAlign: 'center',
      letterSpacing: 0.5,
      lineHeight: 1.2,
    };

    layers.push(orgLayer, titleLayer, divider, subtitleLayer, recipientLayer, descLayer, dateLayer, venueSignLayer);

    if (includeSeal) {
      const sealSize = Math.round(Math.min(w, h) * 0.115);
      const sealLayer: MotifLayer = {
        id: `cert-seal-${Date.now() + 14}`,
        type: 'motif',
        name: 'Gold Seal Emblem',
        x: Math.round(cx - sealSize / 2),
        y: isLandscape ? Math.round(h * 0.71) : Math.round(h * 0.865),
        width: sealSize,
        height: activePreset.sealMotif === 'gold_ribbon_seal' ? Math.round(sealSize * 1.2) : sealSize,
        rotation: 0,
        opacity: 1,
        motifKey: activePreset.sealMotif,
        fillColor: activeTheme.accentColor,
      };
      layers.push(sealLayer);
    }

    if (includeQr) {
      const qrSize = Math.round(Math.min(w, h) * 0.11);
      const qrLayer: QrCodeLayer = {
        id: `cert-qr-${Date.now() + 15}`,
        type: 'qrcode',
        name: 'Verification / RSVP QR',
        x: w - innerMargin - qrSize - 26,
        y: h - innerMargin - qrSize - 26,
        width: qrSize,
        height: qrSize,
        rotation: 0,
        opacity: 1,
        content: qrValue || 'https://mprdegine.pages.dev',
        qrType: 'url',
        fgColor: '#0F172A',
        bgColor: '#FFFFFF',
        centerIcon: 'none',
        badgeLabel: pickText(contentLang, { en: 'Verify / RSVP', hi: 'सत्यापन / RSVP', bn: 'যাচাই / RSVP' }),
      };
      layers.push(qrLayer);
    }

    return layers;
  }, [
    sizeKey,
    contentLang,
    activeTheme,
    activePreset,
    orgName,
    cardTitle,
    subtitle,
    recipientName,
    description,
    dateText,
    venueOrSign,
    includeSeal,
    includeQr,
    qrValue,
  ]);

  if (!isOpen) return null;

  const dims = SIZE_MAP[sizeKey];

  const handleApply = () => {
    onApplyDesign({
      title: `${activePreset.label.en} - ${recipientName.slice(0, 20)}`,
      width: dims.w,
      height: dims.h,
      mode: 'certificate',
      background: activeTheme.bg,
      layers: generatedLayers,
      selectedLayerId: generatedLayers[generatedLayers.length - 1]?.id || null,
    });
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-5 bg-black/85 backdrop-blur-md animate-in fade-in duration-200">
      <div className="bg-slate-900 border border-slate-800 rounded-3xl w-full max-w-5xl max-h-[92vh] flex flex-col shadow-2xl overflow-hidden">
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-slate-800 bg-slate-950/70 gap-3">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-xl bg-amber-500/15 border border-amber-500/40 flex items-center justify-center text-amber-400 shrink-0">
              <Award className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-sm sm:text-base font-bold text-white">
                {pickText(lang, {
                  en: 'Certificate, Award & Invitation Studio',
                  hi: 'सर्टिफिकेट, सम्मान-पत्र व निमंत्रण स्टूडियो',
                  bn: 'সার্টিফিকেট, সম্মাননা ও নিমন্ত্রণ কার্ড স্টুডিও',
                })}
              </h2>
              <p className="text-xs text-slate-400">
                {pickText(lang, {
                  en: '100% vector print-ready A4 certificates, wedding cards & festive greetings.',
                  hi: 'प्रिंट-रेडी A4 सर्टिफिकेट, विवाह निमंत्रण और त्यौहार कार्ड मिनटों में बनाएँ।',
                  bn: 'প্রিন্ট-রেডি A4 সার্টিফিকেট, বিবাহের নিমন্ত্রণ পত্র ও উৎসব কার্ড তৈরি করুন।',
                })}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="p-2 hover:bg-slate-800 rounded-xl text-slate-400 hover:text-white transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto grid grid-cols-1 lg:grid-cols-12 gap-5 p-5 sm:p-6">
          {/* Left Form Controls */}
          <div className="lg:col-span-7 space-y-5">
            {/* Language & Card Type */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <label className="text-xs font-semibold text-slate-300">
                  {pickText(lang, { en: 'Design Script Language', hi: 'कार्ड की भाषा', bn: 'কার্ডের ভাষা' })}
                </label>
                <div className="grid grid-cols-3 gap-1 p-1 bg-slate-950 border border-slate-800 rounded-xl">
                  {(['en', 'hi', 'bn'] as AppLanguage[]).map((code) => (
                    <button
                      key={code}
                      type="button"
                      onClick={() => handleLangChange(code)}
                      className={`py-1.5 text-xs font-bold rounded-lg transition-colors cursor-pointer ${
                        contentLang === code
                          ? 'bg-amber-400 text-slate-950'
                          : 'text-slate-400 hover:text-white'
                      }`}
                    >
                      {code === 'en' ? 'English' : code === 'hi' ? 'हिन्दी' : 'বাংলা'}
                    </button>
                  ))}
                </div>
              </div>

              <div className="space-y-1.5">
                <label className="text-xs font-semibold text-slate-300">
                  {pickText(lang, { en: 'Print / Card Size', hi: 'प्रिंट व कार्ड साइज', bn: 'প্রিন্ট ও কার্ড সাইজ' })}
                </label>
                <select
                  value={sizeKey}
                  onChange={(e) => setSizeKey(e.target.value as CardSizeKey)}
                  className="w-full px-3 py-2 bg-slate-950 border border-slate-800 focus:border-amber-500 rounded-xl text-xs text-white cursor-pointer"
                >
                  {(Object.keys(SIZE_MAP) as CardSizeKey[]).map((key) => (
                    <option key={key} value={key}>
                      {SIZE_MAP[key].label[lang]} ({SIZE_MAP[key].w}×{SIZE_MAP[key].h})
                    </option>
                  ))}
                </select>
              </div>
            </div>

            {/* Category Selector */}
            <div className="space-y-1.5">
              <label className="text-xs font-semibold text-slate-300">
                {pickText(lang, { en: 'Choose Format Preset', hi: 'डिज़ाइन श्रेणी चुनें', bn: 'ডিজাইনের ধরন বেছে নিন' })}
              </label>
              <div className="flex flex-wrap gap-1.5">
                {KIND_PRESETS.map((k) => (
                  <button
                    key={k.id}
                    type="button"
                    onClick={() => applyKindDefaults(k.id, contentLang)}
                    className={`px-3 py-1.5 rounded-xl text-xs font-semibold border transition-all cursor-pointer flex items-center gap-1.5 ${
                      kindId === k.id
                        ? 'bg-amber-500/20 border-amber-400 text-amber-300'
                        : 'bg-slate-950 border-slate-800 text-slate-400 hover:text-white'
                    }`}
                  >
                    {k.id === 'wedding' ? <Heart className="w-3.5 h-3.5" /> : <Award className="w-3.5 h-3.5" />}
                    <span>{k.label[lang]}</span>
                  </button>
                ))}
              </div>
            </div>

            {/* Theme Palette */}
            <div className="space-y-1.5">
              <label className="text-xs font-semibold text-slate-300">
                {pickText(lang, { en: 'Royal Color Theme', hi: 'रंग व थीम चुनें', bn: 'রয়্যাল কালার থিম' })}
              </label>
              <div className="grid grid-cols-2 sm:grid-cols-5 gap-2">
                {THEMES.map((theme) => (
                  <button
                    key={theme.id}
                    type="button"
                    onClick={() => setThemeId(theme.id)}
                    className={`p-2 rounded-xl border text-left transition-all cursor-pointer ${
                      themeId === theme.id
                        ? 'border-amber-400 bg-slate-800'
                        : 'border-slate-800 bg-slate-950 hover:border-slate-700'
                    }`}
                  >
                    <div
                      className="w-full h-6 rounded-lg border mb-1.5"
                      style={{
                        background: theme.bg.gradient || theme.previewHex,
                        borderColor: theme.borderColor,
                      }}
                    />
                    <span className="text-[11px] font-medium text-slate-200 block truncate">
                      {theme.label[lang]}
                    </span>
                  </button>
                ))}
              </div>
            </div>

            {/* Editable Content Fields */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="space-y-1">
                <label className="text-[11px] font-medium text-slate-400">
                  {pickText(lang, { en: 'Institute / Host Header', hi: 'संस्थान / आयोजक शीर्षक', bn: 'প্রতিষ্ঠান / শুভ শিরোনাম' })}
                </label>
                <input
                  type="text"
                  value={orgName}
                  onChange={(e) => setOrgName(e.target.value)}
                  className="w-full px-3 py-2 bg-slate-950 border border-slate-800 focus:border-amber-500 rounded-xl text-xs text-white"
                />
              </div>

              <div className="space-y-1">
                <label className="text-[11px] font-medium text-slate-400">
                  {pickText(lang, { en: 'Main Title / Occasion', hi: 'मुख्य शीर्षक / अवसर', bn: 'মূল শিরোনাম / অনুষ্ঠান' })}
                </label>
                <input
                  type="text"
                  value={cardTitle}
                  onChange={(e) => setCardTitle(e.target.value)}
                  className="w-full px-3 py-2 bg-slate-950 border border-slate-800 focus:border-amber-500 rounded-xl text-xs text-white"
                />
              </div>

              <div className="space-y-1 sm:col-span-2">
                <label className="text-[11px] font-medium text-slate-400">
                  {pickText(lang, { en: 'Honoree / Recipient / Host Name', hi: 'प्राप्तकर्ता / वर-वधू / परिवार नाम', bn: 'প্রাপকের নাম / পাত্র-পাত্রী / পরিবার' })}
                </label>
                <input
                  type="text"
                  value={recipientName}
                  onChange={(e) => setRecipientName(e.target.value)}
                  className="w-full px-3 py-2 bg-slate-950 border border-slate-800 focus:border-amber-500 rounded-xl text-sm font-semibold text-amber-200"
                />
              </div>

              <div className="space-y-1 sm:col-span-2">
                <label className="text-[11px] font-medium text-slate-400">
                  {pickText(lang, { en: 'Introductory Line', hi: 'परिचय पंक्ति', bn: 'সম্ভাষণ লাইন' })}
                </label>
                <input
                  type="text"
                  value={subtitle}
                  onChange={(e) => setSubtitle(e.target.value)}
                  className="w-full px-3 py-2 bg-slate-950 border border-slate-800 focus:border-amber-500 rounded-xl text-xs text-white"
                />
              </div>

              <div className="space-y-1 sm:col-span-2">
                <label className="text-[11px] font-medium text-slate-400">
                  {pickText(lang, { en: 'Citation / Event Message', hi: 'विवरण / संदेश', bn: 'বিস্তারিত বিবরণ / বার্তা' })}
                </label>
                <textarea
                  rows={2}
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  className="w-full px-3 py-2 bg-slate-950 border border-slate-800 focus:border-amber-500 rounded-xl text-xs text-white"
                />
              </div>

              <div className="space-y-1">
                <label className="text-[11px] font-medium text-slate-400 flex items-center gap-1">
                  <Calendar className="w-3 h-3 text-amber-400" />
                  <span>{pickText(lang, { en: 'Date / Time / Reg No', hi: 'दिनांक / समय / पंजीयन', bn: 'তারিখ / সময় / রেজি নং' })}</span>
                </label>
                <input
                  type="text"
                  value={dateText}
                  onChange={(e) => setDateText(e.target.value)}
                  className="w-full px-3 py-2 bg-slate-950 border border-slate-800 focus:border-amber-500 rounded-xl text-xs text-white"
                />
              </div>

              <div className="space-y-1">
                <label className="text-[11px] font-medium text-slate-400 flex items-center gap-1">
                  {kindId === 'merit' || kindId === 'training' ? (
                    <FileSignature className="w-3 h-3 text-amber-400" />
                  ) : (
                    <MapPin className="w-3 h-3 text-amber-400" />
                  )}
                  <span>
                    {kindId === 'merit' || kindId === 'training'
                      ? pickText(lang, { en: 'Signatory Authority', hi: 'हस्ताक्षर / पद', bn: 'স্বাক্ষরকারীর পদবি' })
                      : pickText(lang, { en: 'Venue / Contact Info', hi: 'स्थान / संपर्क', bn: 'স্থান / যোগাযোগ' })}
                  </span>
                </label>
                <input
                  type="text"
                  value={venueOrSign}
                  onChange={(e) => setVenueOrSign(e.target.value)}
                  className="w-full px-3 py-2 bg-slate-950 border border-slate-800 focus:border-amber-500 rounded-xl text-xs text-white"
                />
              </div>
            </div>

            {/* Optional Seal & QR */}
            <div className="flex flex-wrap items-center gap-4 p-3 bg-slate-950 border border-slate-800 rounded-xl">
              <label className="flex items-center gap-2 text-xs text-slate-200 cursor-pointer">
                <input
                  type="checkbox"
                  checked={includeSeal}
                  onChange={(e) => setIncludeSeal(e.target.checked)}
                  className="accent-amber-400 w-4 h-4"
                />
                <ShieldCheck className="w-4 h-4 text-amber-400" />
                <span>
                  {pickText(lang, { en: 'Gold Emblem / Seal', hi: 'स्वर्ण मुहर / प्रतीक', bn: 'গোল্ড মেডেল / সিল' })}
                </span>
              </label>

              <label className="flex items-center gap-2 text-xs text-slate-200 cursor-pointer">
                <input
                  type="checkbox"
                  checked={includeQr}
                  onChange={(e) => setIncludeQr(e.target.checked)}
                  className="accent-amber-400 w-4 h-4"
                />
                <QrCode className="w-4 h-4 text-emerald-400" />
                <span>
                  {pickText(lang, { en: 'Include Verify / Map QR', hi: 'वेरिफ़ाई / लोकेशन QR जोड़ें', bn: 'ভেরিফাই / ম্যাপ QR' })}
                </span>
              </label>

              {includeQr && (
                <input
                  type="text"
                  value={qrValue}
                  onChange={(e) => setQrValue(e.target.value)}
                  placeholder="https://... or Google Map link"
                  className="flex-1 min-w-[180px] px-2.5 py-1 bg-slate-900 border border-slate-700 rounded-lg text-xs text-white font-mono"
                />
              )}
            </div>
          </div>

          {/* Right Live Preview Card */}
          <div className="lg:col-span-5 flex flex-col justify-between bg-slate-950 border border-slate-800 rounded-2xl p-4 space-y-4">
            <div className="flex items-center justify-between text-xs">
              <span className="font-semibold text-slate-300 flex items-center gap-1.5">
                <Sparkles className="w-3.5 h-3.5 text-amber-400" />
                <span>{pickText(lang, { en: 'Live Print Preview', hi: 'लाइव प्रिंट प्रीव्यू', bn: 'লাইভ প্রিন্ট প্রিভিউ' })}</span>
              </span>
              <span className="font-mono text-[11px] text-slate-400 tabular-nums">
                {dims.w} × {dims.h} px
              </span>
            </div>

            <div className="flex-1 flex items-center justify-center bg-slate-900/70 rounded-xl p-3 border border-slate-800/80 min-h-[260px]">
              <div
                className="w-full rounded-lg shadow-xl overflow-hidden flex flex-col items-center justify-between text-center p-5 relative"
                style={{
                  aspectRatio: `${dims.w} / ${dims.h}`,
                  maxHeight: '340px',
                  background: activeTheme.bg.gradient || activeTheme.bg.color || '#FFFBEB',
                  border: `4px solid ${activeTheme.borderColor}`,
                }}
              >
                <div
                  className="absolute inset-2 rounded pointer-events-none"
                  style={{ border: `1.5px solid ${activeTheme.innerBorderColor}`, opacity: 0.7 }}
                />

                <div className="relative z-10 space-y-1 pt-2">
                  <div
                    className="text-[10px] font-bold tracking-wider uppercase"
                    style={{ color: activeTheme.headingColor }}
                  >
                    {orgName}
                  </div>
                  <div
                    className="text-sm sm:text-base font-extrabold leading-tight"
                    style={{ color: activeTheme.accentColor }}
                  >
                    {cardTitle}
                  </div>
                </div>

                <div className="relative z-10 space-y-1 px-2">
                  <div className="text-[10px] opacity-85" style={{ color: activeTheme.bodyColor }}>
                    {subtitle}
                  </div>
                  <div
                    className="text-base sm:text-lg font-bold"
                    style={{ color: activeTheme.headingColor }}
                  >
                    {recipientName}
                  </div>
                  <div className="text-[10px] leading-snug opacity-90" style={{ color: activeTheme.bodyColor }}>
                    {description}
                  </div>
                </div>

                <div className="relative z-10 w-full flex items-center justify-between gap-2 pt-2 text-[9px] font-semibold">
                  <span style={{ color: activeTheme.bodyColor }} className="truncate">
                    {dateText}
                  </span>
                  <span style={{ color: activeTheme.headingColor }} className="truncate">
                    {venueOrSign}
                  </span>
                </div>
              </div>
            </div>

            <div className="text-[11px] text-slate-400 leading-relaxed">
              {pickText(lang, {
                en: 'Every border, seal, text, and QR opens as fully editable vector layers on the main studio canvas.',
                hi: 'कैनवास पर खुलने के बाद हर बॉर्डर, मुहर, टेक्स्ट और QR को आप अलग से एडिट कर सकेंगे।',
                bn: 'ক্যানভাসে যুক্ত করার পর প্রতিটি বর্ডার, সিল, লেখা ও QR আলাদাভাবে এডিট করতে পারবেন।',
              })}
            </div>
          </div>
        </div>

        {/* Footer */}
        <div className="flex items-center justify-end gap-3 px-6 py-4 border-t border-slate-800 bg-slate-950/70">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 text-xs font-semibold text-slate-300 hover:text-white hover:bg-slate-800 rounded-xl transition-colors"
          >
            {pickText(lang, { en: 'Cancel', hi: 'रद्द करें', bn: 'বাতিল' })}
          </button>
          <button
            type="button"
            onClick={handleApply}
            className="px-5 py-2.5 bg-gradient-to-r from-amber-400 to-amber-500 hover:from-amber-300 hover:to-amber-400 text-slate-950 text-xs font-bold rounded-xl shadow-md shadow-amber-500/20 flex items-center gap-1.5 cursor-pointer"
          >
            <Check className="w-4 h-4" />
            <span>
              {pickText(lang, {
                en: 'Create & Edit on Canvas',
                hi: 'बनाएँ और कैनवास पर एडिट करें',
                bn: 'তৈরি করে ক্যানভাসে খুলুন',
              })}
            </span>
          </button>
        </div>
      </div>
    </div>
  );
};
