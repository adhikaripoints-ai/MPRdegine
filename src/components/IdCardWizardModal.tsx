import React, { useState, useEffect, useMemo } from 'react';
import {
  X,
  CreditCard,
  GraduationCap,
  Building2,
  Briefcase,
  BadgeCheck,
  IdCard,
  RotateCw,
  Upload,
  Check,
  ChevronRight,
  ChevronLeft,
  Palette,
  QrCode,
  Sliders,
  Maximize2,
  Trash2,
} from 'lucide-react';
import {
  AppLanguage,
  BackgroundConfig,
  DesignLayer,
  DesignProject,
  MotifLayer,
  QrCodeLayer,
  ShapeLayer,
  TextLayer,
  ImageLayer,
} from '../types/design';
import { useLanguage, pickText, UI_TRANSLATIONS } from '../i18n/LanguageContext';
import { INDIC_MOTIFS } from '../data/indicMotifs';
import { parseCssGradientToSvg } from '../utils/gradient';
import { generateQrSvgPath } from '../utils/qrcode';

interface IdCardWizardModalProps {
  isOpen: boolean;
  onClose: () => void;
  onApplyIdCard: (cardProject: Partial<DesignProject>) => void;
}

export type CardCategory =
  | 'school'
  | 'college'
  | 'office'
  | 'badge'
  | 'visiting'
  | 'atm_visiting';

type OrientationMode = 'portrait' | 'landscape';
type LayoutVariant = 'header-band' | 'diagonal-split' | 'side-ribbon' | 'atm-front';
type PhotoShape = 'rounded' | 'circle' | 'rect' | 'none';

interface SizePresetDef {
  id: string;
  label: { en: string; hi: string; bn: string };
  portraitW: number;
  portraitH: number;
  landscapeW: number;
  landscapeH: number;
  mmLabelPortrait: string;
  mmLabelLandscape: string;
  defaultOrientation: OrientationMode;
}

const SIZE_PRESETS: SizePresetDef[] = [
  {
    id: 'cr80',
    label: {
      en: 'CR80 Standard PVC / ATM',
      hi: 'CR80 स्टैंडर्ड PVC / ATM',
      bn: 'CR80 স্ট্যান্ডার্ড PVC / ATM',
    },
    portraitW: 638,
    portraitH: 1013,
    landscapeW: 1013,
    landscapeH: 638,
    mmLabelPortrait: '54 × 85.6 mm',
    mmLabelLandscape: '85.6 × 54 mm',
    defaultOrientation: 'portrait',
  },
  {
    id: 'visiting',
    label: {
      en: 'Visiting Card (3.5" × 2")',
      hi: 'विज़िटिंग कार्ड (3.5" × 2")',
      bn: 'ভিজিটিং কার্ড (3.5" × 2")',
    },
    portraitW: 600,
    portraitH: 1050,
    landscapeW: 1050,
    landscapeH: 600,
    mmLabelPortrait: '50.8 × 88.9 mm',
    mmLabelLandscape: '88.9 × 50.8 mm',
    defaultOrientation: 'landscape',
  },
  {
    id: 'lanyard',
    label: {
      en: 'Event Lanyard Badge (3" × 4")',
      hi: 'इवेंट लैनयार्ड बैज (3" × 4")',
      bn: 'ইভেন্ট ল্যানিয়ার্ড ব্যাচ (3" × 4")',
    },
    portraitW: 900,
    portraitH: 1200,
    landscapeW: 1200,
    landscapeH: 900,
    mmLabelPortrait: '76 × 102 mm',
    mmLabelLandscape: '102 × 76 mm',
    defaultOrientation: 'portrait',
  },
  {
    id: 'square-badge',
    label: {
      en: 'Square Press / VIP Pass',
      hi: 'स्क्वायर प्रेस / VIP पास',
      bn: 'স্কোয়ার প্রেস / VIP পাস',
    },
    portraitW: 800,
    portraitH: 800,
    landscapeW: 800,
    landscapeH: 800,
    mmLabelPortrait: '68 × 68 mm',
    mmLabelLandscape: '68 × 68 mm',
    defaultOrientation: 'portrait',
  },
];

interface ColorSchemeDef {
  id: string;
  name: { en: string; hi: string; bn: string };
  isDark: boolean;
  bgGradient: string;
  surfaceColor: string;
  headerColor: string;
  accentColor: string;
  textColor: string;
  mutedColor: string;
  headerTextColor: string;
}

const COLOR_SCHEMES: ColorSchemeDef[] = [
  {
    id: 'obsidian-gold',
    name: { en: 'Obsidian Gold (ATM)', hi: 'ब्लैक गोल्ड (ATM)', bn: 'অবসিডিয়ান গোল্ড (ATM)' },
    isDark: true,
    bgGradient: 'linear-gradient(135deg, #09090b 0%, #1c1917 55%, #0f172a 100%)',
    surfaceColor: '#09090b',
    headerColor: '#1C1917',
    accentColor: '#FACC15',
    textColor: '#FFFFFF',
    mutedColor: '#CBD5E1',
    headerTextColor: '#FACC15',
  },
  {
    id: 'midnight-platinum',
    name: { en: 'Midnight Platinum', hi: 'मिडनाइट प्लैटिनम', bn: 'মিডনাইট প্ল্যাটিনাম' },
    isDark: true,
    bgGradient: 'linear-gradient(135deg, #0f172a 0%, #1e293b 50%, #020617 100%)',
    surfaceColor: '#0F172A',
    headerColor: '#1E293B',
    accentColor: '#38BDF8',
    textColor: '#F8FAFC',
    mutedColor: '#94A3B8',
    headerTextColor: '#FFFFFF',
  },
  {
    id: 'school-navy',
    name: { en: 'Classic School Navy', hi: 'क्लासिक स्कूल नेवी', bn: 'ক্লাসিক স্কুল নেভি' },
    isDark: false,
    bgGradient: 'linear-gradient(180deg, #F8FAFC 0%, #EFF6FF 100%)',
    surfaceColor: '#F8FAFC',
    headerColor: '#1E3A8A',
    accentColor: '#F59E0B',
    textColor: '#0F172A',
    mutedColor: '#475569',
    headerTextColor: '#FFFFFF',
  },
  {
    id: 'college-crimson',
    name: { en: 'Academic Crimson', hi: 'कॉलेज क्रिमसन', bn: 'অ্যাকাডেমিক ক্রিমসন' },
    isDark: false,
    bgGradient: 'linear-gradient(180deg, #FFFBF7 0%, #FEF2F2 100%)',
    surfaceColor: '#FFFBF7',
    headerColor: '#7F1D1D',
    accentColor: '#D97706',
    textColor: '#1C1917',
    mutedColor: '#57534E',
    headerTextColor: '#FFFFFF',
  },
  {
    id: 'office-emerald',
    name: { en: 'Corporate Emerald', hi: 'कॉर्पोरेट एमरल्ड', bn: 'কর্পোরেট এমেরাল্ড' },
    isDark: false,
    bgGradient: 'linear-gradient(180deg, #FFFFFF 0%, #ECFDF5 100%)',
    surfaceColor: '#FFFFFF',
    headerColor: '#065F46',
    accentColor: '#10B981',
    textColor: '#0F172A',
    mutedColor: '#475569',
    headerTextColor: '#FFFFFF',
  },
  {
    id: 'royal-sapphire',
    name: { en: 'Royal Sapphire ATM', hi: 'रॉयल ब्लू ATM', bn: 'রয়্যাল স্যাফায়ার ATM' },
    isDark: true,
    bgGradient: 'linear-gradient(135deg, #172554 0%, #1e40af 50%, #0f172a 100%)',
    surfaceColor: '#172554',
    headerColor: '#1D4ED8',
    accentColor: '#FDE047',
    textColor: '#FFFFFF',
    mutedColor: '#BFDBFE',
    headerTextColor: '#FFFFFF',
  },
  {
    id: 'bharat-saffron',
    name: { en: 'Bharat Saffron Gold', hi: 'भारत केसरिया गोल्ड', bn: 'ভারত জাফরান গোল্ড' },
    isDark: true,
    bgGradient: 'linear-gradient(135deg, #431407 0%, #7c2d12 50%, #1c1917 100%)',
    surfaceColor: '#431407',
    headerColor: '#9A3412',
    accentColor: '#FBBF24',
    textColor: '#FFFFFF',
    mutedColor: '#FED7AA',
    headerTextColor: '#FFFFFF',
  },
  {
    id: 'rose-titanium',
    name: { en: 'Rose Titanium', hi: 'रोज़ टाइटेनियम', bn: 'রোজ টাইটানিয়াম' },
    isDark: true,
    bgGradient: 'linear-gradient(135deg, #3b0764 0%, #831843 55%, #1e1b4b 100%)',
    surfaceColor: '#4C0519',
    headerColor: '#831843',
    accentColor: '#F9A8D4',
    textColor: '#FFFFFF',
    mutedColor: '#FBCFE8',
    headerTextColor: '#FFFFFF',
  },
];

interface StarterData {
  orgName: string;
  orgSub: string;
  badgeTag: string;
  personName: string;
  designation: string;
  idNumber: string;
  phone: string;
  emailOrWeb: string;
  address: string;
  bloodGroup: string;
  validThru: string;
  authority: string;
  tierLabel: string;
}

const STARTER_DEFAULTS: Record<CardCategory, Record<AppLanguage, StarterData>> = {
  school: {
    en: {
      orgName: 'VIDYASAGAR HIGH SCHOOL',
      orgSub: 'College Street, Kolkata · Estd. 1962',
      badgeTag: 'STUDENT ID CARD',
      personName: 'Aritra Chatterjee',
      designation: 'Class X · Section A · Roll No: 12',
      idNumber: 'VHS-2026-0412',
      phone: '+91 98300 55443',
      emailOrWeb: 'info@vidyasagarschool.edu.in',
      address: '14, College Street, Kolkata - 700073',
      bloodGroup: 'B+',
      validThru: '2026–2027',
      authority: 'Principal Signature',
      tierLabel: 'ACADEMIC',
    },
    hi: {
      orgName: 'विद्यासागर पब्लिक स्कूल',
      orgSub: 'सिविल लाइन्स, नई दिल्ली · स्थापित १९६२',
      badgeTag: 'छात्र पहचान पत्र (STUDENT ID)',
      personName: 'आरव शर्मा',
      designation: 'कक्षा १०वीं · वर्ग अ · रोल नं: १२',
      idNumber: 'VPS-2026-0412',
      phone: '+91 98110 55443',
      emailOrWeb: 'info@vidyasagarschool.in',
      address: '१४, मेन रोड, नई दिल्ली',
      bloodGroup: 'B+',
      validThru: '२०२६–२०२७',
      authority: 'प्रधानाचार्य हस्ताक्षर',
      tierLabel: 'छात्र आईडी',
    },
    bn: {
      orgName: 'বিদ্যাসাগর হাই স্কুল',
      orgSub: 'কলেজ স্ট্রিট, কলকাতা · স্থাপিত ১৯৬২',
      badgeTag: 'ছাত্র/ছাত্রী পরিচয়পত্র',
      personName: 'অরিত্র চট্টোপাধ্যায়',
      designation: 'শ্রেণি: দশম · বিভাগ: ক · রোল: ১২',
      idNumber: 'VHS-2026-0412',
      phone: '+91 98300 55443',
      emailOrWeb: 'info@vidyasagarschool.in',
      address: '১৪, কলেজ স্ট্রিট, কলকাতা - ৭০০০৭৩',
      bloodGroup: 'B+',
      validThru: '২০২৬–২০২৭',
      authority: 'প্রধান শিক্ষকের স্বাক্ষর',
      tierLabel: 'শিক্ষার্থী',
    },
  },
  college: {
    en: {
      orgName: 'BHARAT INSTITUTE OF TECHNOLOGY',
      orgSub: 'Affiliated University · NAAC A+ Accredited',
      badgeTag: 'COLLEGE IDENTITY CARD',
      personName: 'Ananya Sengupta',
      designation: 'B.Tech Computer Science · 3rd Year',
      idNumber: 'BIT/CSE/24/089',
      phone: '+91 94331 77889',
      emailOrWeb: 'ananya.cse@bitindia.ac.in',
      address: 'Salt Lake Sector V, Kolkata',
      bloodGroup: 'O+',
      validThru: '2024–2028',
      authority: 'Registrar / Dean',
      tierLabel: 'SCHOLAR',
    },
    hi: {
      orgName: 'भारत प्रौद्योगिकी संस्थान',
      orgSub: 'मान्यता प्राप्त विश्वविद्यालय · NAAC A+',
      badgeTag: 'कॉलेज पहचान पत्र (ID CARD)',
      personName: 'अनन्या गुप्ता',
      designation: 'बी.टेक कंप्यूटर साइंस · तृतीय वर्ष',
      idNumber: 'BIT/CSE/24/089',
      phone: '+91 94331 77889',
      emailOrWeb: 'campus@bitindia.ac.in',
      address: 'सॉल्ट लेक सेक्टर V, कोलकाता',
      bloodGroup: 'O+',
      validThru: '२०२४–२०२८',
      authority: 'रजिस्ट्रार / डीन',
      tierLabel: 'कॉलेज आईडी',
    },
    bn: {
      orgName: 'ভারত টেকনোলজি ইনস্টিটিউট',
      orgSub: 'স্বীকৃত বিশ্ববিদ্যালয় · NAAC A+ গ্রেড',
      badgeTag: 'কলেজ স্টুডেন্ট আইডি কার্ড',
      personName: 'অনন্যা সেনগুপ্ত',
      designation: 'বি.টেক কম্পিউটার সায়েন্স · ৩য় বর্ষ',
      idNumber: 'BIT/CSE/24/089',
      phone: '+91 94331 77889',
      emailOrWeb: 'campus@bitindia.ac.in',
      address: 'সল্টলেক সেক্টর ৫, কলকাতা',
      bloodGroup: 'O+',
      validThru: '২০২৪–২০২৮',
      authority: 'অধ্যক্ষ / ডিন',
      tierLabel: 'কলেজ আইডি',
    },
  },
  office: {
    en: {
      orgName: 'BHARAT TECH SOLUTIONS',
      orgSub: 'Enterprise Software & Cloud Division',
      badgeTag: 'EMPLOYEE ID CARD',
      personName: 'Subhajit Mondal',
      designation: 'Senior Product Engineer',
      idNumber: 'EMP-IN-4092',
      phone: '+91 98745 22110',
      emailOrWeb: 'subhajit@bharattech.in',
      address: 'DLF Cyber City, Gurugram',
      bloodGroup: 'A+',
      validThru: '12/2028',
      authority: 'HR Director',
      tierLabel: 'STAFF',
    },
    hi: {
      orgName: 'भारत टेक सॉल्यूशंस प्रा. लि.',
      orgSub: 'एंटरप्राइज सॉफ्टवेयर एवं क्लाउड विभाग',
      badgeTag: 'कर्मचारी पहचान पत्र (EMPLOYEE ID)',
      personName: 'शुभजीत मंडल',
      designation: 'सीनियर प्रोडक्ट इंजीनियर',
      idNumber: 'EMP-IN-4092',
      phone: '+91 98745 22110',
      emailOrWeb: 'hr@bharattech.in',
      address: 'डीएलएफ साइबर सिटी, गुरुग्राम',
      bloodGroup: 'A+',
      validThru: '१२/२०२८',
      authority: 'एचआर निदेशक',
      tierLabel: 'कर्मचारी',
    },
    bn: {
      orgName: 'ভারত টেক সলিউশনস প্রা. লি.',
      orgSub: 'সফটওয়্যার ও ডিজিটাল সার্ভিসেস',
      badgeTag: 'এমপ্লয়ি আইডি কার্ড',
      personName: 'শুভজিৎ মণ্ডল',
      designation: 'সিনিয়র প্রোডাক্ট ইঞ্জিনিয়ার',
      idNumber: 'EMP-IN-4092',
      phone: '+91 98745 22110',
      emailOrWeb: 'hr@bharattech.in',
      address: 'নিউ টাউন অ্যাকশন এরিয়া ২, কলকাতা',
      bloodGroup: 'A+',
      validThru: '১২/২০২৮',
      authority: 'এইচআর ডিরেক্টর',
      tierLabel: 'অফিস স্টাফ',
    },
  },
  badge: {
    en: {
      orgName: 'BHARAT CREATIVE SUMMIT 2026',
      orgSub: 'Official Event Organizing Committee',
      badgeTag: 'VIP ALL ACCESS',
      personName: 'Prodyut Adhikari',
      designation: 'Keynote Speaker & Studio Founder',
      idNumber: 'PASS #VIP-108',
      phone: '+91 98300 12345',
      emailOrWeb: 'summit.bharatdesign.in',
      address: 'Biswa Bangla Convention Centre',
      bloodGroup: '',
      validThru: 'NOV 2026',
      authority: 'Event Director',
      tierLabel: 'VIP PASS',
    },
    hi: {
      orgName: 'भारत क्रिएटिव समिट २०२६',
      orgSub: 'आधिकारिक आयोजन समिति पास',
      badgeTag: 'VIP ऑल एक्सेस बैज',
      personName: 'प्रद्युत अधिकारी',
      designation: 'मुख्य वक्ता एवं संस्थापक',
      idNumber: 'PASS #VIP-108',
      phone: '+91 98300 12345',
      emailOrWeb: 'summit.bharatdesign.in',
      address: 'विश्व बांग्ला कन्वेंशन सेंटर',
      bloodGroup: '',
      validThru: 'नवंबर २०२६',
      authority: 'इवेंट डायरेक्टर',
      tierLabel: 'VIP बैज',
    },
    bn: {
      orgName: 'ভারত ক্রিয়েটিভ সামিট ২০২৬',
      orgSub: 'অফিশিয়াল অর্গানাইজিং কমিটি পাস',
      badgeTag: 'VIP অল অ্যাক্সেস ব্যাচ',
      personName: 'প্রদ্যুৎ অধিকারী',
      designation: 'প্রধান বক্তা ও ফাউন্ডার',
      idNumber: 'PASS #VIP-108',
      phone: '+91 98300 12345',
      emailOrWeb: 'summit.bharatdesign.in',
      address: 'বিশ্ব বাংলা কনভেনশন সেন্টার',
      bloodGroup: '',
      validThru: 'নভেম্বর ২০২৬',
      authority: 'ইভেন্ট ডিরেক্টর',
      tierLabel: 'VIP ব্যাচ',
    },
  },
  visiting: {
    en: {
      orgName: 'ADHIKARI PRINT & DESIGN',
      orgSub: 'Flex Banners · Offset Printing · Packaging',
      badgeTag: 'BUSINESS CARD',
      personName: 'Pratik Adhikari',
      designation: 'Proprietor & Design Lead',
      idNumber: 'GSTIN: 19AABCU9603R1ZM',
      phone: '+91 98300 12345',
      emailOrWeb: 'contact@adhikariprint.in',
      address: '128, MG Road, Kolkata - 700007',
      bloodGroup: '',
      validThru: '',
      authority: '',
      tierLabel: 'PARTNER',
    },
    hi: {
      orgName: 'अधिकारी प्रिंट एवं ग्राफ़िक स्टूडियो',
      orgSub: 'फ़्लेक्स बैनर · आईडी कार्ड · शादी कार्ड प्रिंटिंग',
      badgeTag: 'विज़िटिंग कार्ड',
      personName: 'प्रतीक अधिकारी',
      designation: 'संस्थापक एवं डिज़ाइन प्रमुख',
      idNumber: 'GSTIN: 19AABCU9603R1ZM',
      phone: '+91 98300 12345',
      emailOrWeb: 'contact@adhikariprint.in',
      address: '१२८, महात्मा गांधी रोड, कोलकाता',
      bloodGroup: '',
      validThru: '',
      authority: '',
      tierLabel: 'प्रीमियम',
    },
    bn: {
      orgName: 'অধিকারী প্রিন্ট ও ডিজাইন স্টুডিও',
      orgSub: 'ফ্লেক্স ব্যানার · আইডি কার্ড · অফসেট প্রিন্টিং',
      badgeTag: 'ভিজিটিং কার্ড',
      personName: 'প্রতীক অধিকারী',
      designation: 'স্বত্বাধিকারী ও ডিজাইন লিড',
      idNumber: 'GSTIN: 19AABCU9603R1ZM',
      phone: '+91 98300 12345',
      emailOrWeb: 'contact@adhikariprint.in',
      address: '১২৮, এম.জি. রোড, কলকাতা - ৭০০০০৭',
      bloodGroup: '',
      validThru: '',
      authority: '',
      tierLabel: 'প্রিমিয়াম',
    },
  },
  atm_visiting: {
    en: {
      orgName: 'ADHIKARI DIGITAL BANKING & STUDIO',
      orgSub: 'Smart Identity · Print · Web Solutions',
      badgeTag: 'PLATINUM BUSINESS',
      personName: 'PRODYUT ADHIKARI',
      designation: 'FOUNDER & CREATIVE DIRECTOR',
      idNumber: '9830  0123  4567  2026',
      phone: '+91 98300 12345',
      emailOrWeb: 'studio@bharatdesign.in',
      address: 'Park Street, Kolkata, India',
      bloodGroup: '',
      validThru: '12/30',
      authority: 'AUTHORIZED CARDHOLDER',
      tierLabel: 'PLATINUM METAL',
    },
    hi: {
      orgName: 'अधिकारी डिजिटल एवं बिज़नेस कार्ड',
      orgSub: 'स्मार्ट प्रिंटिंग · वेब एवं ब्रांड सॉल्यूशंस',
      badgeTag: 'प्लैटिनम बिज़नेस',
      personName: 'प्रद्युत अधिकारी',
      designation: 'फाउंडर व क्रिएटिव डायरेक्टर',
      idNumber: '9830  0123  4567  2026',
      phone: '+91 98300 12345',
      emailOrWeb: 'studio@bharatdesign.in',
      address: 'पार्क स्ट्रीट, कोलकाता, भारत',
      bloodGroup: '',
      validThru: '12/30',
      authority: 'मान्य सदस्य',
      tierLabel: 'GOLD METAL',
    },
    bn: {
      orgName: 'অধিকারী ডিজিটাল বিজনেস কার্ড',
      orgSub: 'স্মার্ট প্রিন্ট · গ্রাফিক্স ও ডিজিটাল সার্ভিস',
      badgeTag: 'প্ল্যাটিনাম বিজনেস',
      personName: 'প্রদ্যুৎ অধিকারী',
      designation: 'ফাউন্ডার ও ক্রিয়েটিভ ডিরেক্টর',
      idNumber: '9830  0123  4567  2026',
      phone: '+91 98300 12345',
      emailOrWeb: 'studio@bharatdesign.in',
      address: 'পার্ক স্ট্রিট, কলকাতা, ভারত',
      bloodGroup: '',
      validThru: '12/30',
      authority: 'অনুমোদিত সদস্য',
      tierLabel: 'GOLD METAL',
    },
  },
};

const CATEGORY_CARDS: {
  id: CardCategory;
  icon: React.FC<{ className?: string }>;
  title: { en: string; hi: string; bn: string };
  desc: { en: string; hi: string; bn: string };
  recommendedPreset: string;
  recommendedOrientation: OrientationMode;
  recommendedScheme: string;
  recommendedLayout: LayoutVariant;
  defaultMotif: string;
}[] = [
  {
    id: 'school',
    icon: GraduationCap,
    title: { en: 'School Student ID', hi: 'स्कूल छात्र आईडी', bn: 'স্কুল স্টুডেন্ট আইডি' },
    desc: { en: 'Class, Roll, Blood Group & Lanyard Slot', hi: 'कक्षा, रोल, ब्लड ग्रुप व स्लॉट', bn: 'শ্রেণি, রোল, রক্তের গ্রুপ ও স্লট' },
    recommendedPreset: 'cr80',
    recommendedOrientation: 'portrait',
    recommendedScheme: 'school-navy',
    recommendedLayout: 'header-band',
    defaultMotif: 'school_crest',
  },
  {
    id: 'college',
    icon: Building2,
    title: { en: 'College / University ID', hi: 'कॉलेज / यूनिवर्सिटी आईडी', bn: 'কলেজ ও ইউনিভার্সিটি আইডি' },
    desc: { en: 'Stream, Reg No, Session & Barcode', hi: 'विभाग, रजिस्ट्रेशन व बारकोड', bn: 'বিভাগ, রেজিস্ট্রেশন ও বারকোড' },
    recommendedPreset: 'cr80',
    recommendedOrientation: 'portrait',
    recommendedScheme: 'college-crimson',
    recommendedLayout: 'header-band',
    defaultMotif: 'school_crest',
  },
  {
    id: 'office',
    icon: Briefcase,
    title: { en: 'Office Employee ID', hi: 'ऑफिस कर्मचारी आईडी', bn: 'অফিস এমপ্লয়ি আইডি' },
    desc: { en: 'Emp ID, Role, QR & Corporate Crest', hi: 'कर्मचारी ID, पद, QR व लोगो', bn: 'এমপ্লয়ি আইডি, পদ ও ক্রেস্ট' },
    recommendedPreset: 'cr80',
    recommendedOrientation: 'landscape',
    recommendedScheme: 'office-emerald',
    recommendedLayout: 'side-ribbon',
    defaultMotif: 'office_shield',
  },
  {
    id: 'badge',
    icon: BadgeCheck,
    title: { en: 'Event / VIP Badge', hi: 'इवेंट / VIP बैज', bn: 'ইভেন্ট ও VIP ব্যাচ' },
    desc: { en: 'VIP, Staff, Press Lanyard Pass', hi: 'VIP, स्टाफ व प्रेस लैनयार्ड पास', bn: 'VIP, স্টাফ ও প্রেস ল্যানিয়ার্ড পাস' },
    recommendedPreset: 'lanyard',
    recommendedOrientation: 'portrait',
    recommendedScheme: 'rose-titanium',
    recommendedLayout: 'diagonal-split',
    defaultMotif: 'vip_badge_star',
  },
  {
    id: 'visiting',
    icon: IdCard,
    title: { en: 'Personal Visiting Card', hi: 'पर्सनल विज़िटिंग कार्ड', bn: 'পার্সোনাল ভিজিটিং কার্ড' },
    desc: { en: '3.5"×2" Business & Contact QR', hi: '3.5"×2" बिज़नेस व संपर्क QR', bn: '৩.৫"×২" বিজনেস ও কন্টাক্ট QR' },
    recommendedPreset: 'visiting',
    recommendedOrientation: 'landscape',
    recommendedScheme: 'bharat-saffron',
    recommendedLayout: 'side-ribbon',
    defaultMotif: 'verified_seal',
  },
  {
    id: 'atm_visiting',
    icon: CreditCard,
    title: { en: 'ATM-Style Visiting Card', hi: 'ATM-स्टाइल विज़िटिंग कार्ड', bn: 'ATM স্টাইল ভিজিটিং কার্ড' },
    desc: { en: 'EMV Chip, NFC Wave, Card No & Metal', hi: 'EMV चिप, NFC, कार्ड नंबर व मेटल', bn: 'EMV চিপ, NFC, কার্ড নম্বর ও মেটাল' },
    recommendedPreset: 'cr80',
    recommendedOrientation: 'landscape',
    recommendedScheme: 'obsidian-gold',
    recommendedLayout: 'atm-front',
    defaultMotif: 'emv_chip',
  },
];

export const IdCardWizardModal: React.FC<IdCardWizardModalProps> = ({
  isOpen,
  onClose,
  onApplyIdCard,
}) => {
  const { lang, t } = useLanguage();
  const [step, setStep] = useState<1 | 2 | 3 | 4>(1);
  const [contentLang, setContentLang] = useState<AppLanguage>(lang);
  const [category, setCategory] = useState<CardCategory>('atm_visiting');

  // Step 2: Format, Orientation & Rotation Details
  const [sizePresetId, setSizePresetId] = useState<string>('cr80');
  const [orientation, setOrientation] = useState<OrientationMode>('landscape');
  const [layoutVariant, setLayoutVariant] = useState<LayoutVariant>('atm-front');
  const [cornerRadius, setCornerRadius] = useState<number>(28);
  const [showLanyardSlot, setShowLanyardSlot] = useState<boolean>(false);
  const [photoShape, setPhotoShape] = useState<PhotoShape>('rounded');
  const [accentRotation, setAccentRotation] = useState<number>(0);
  const [emblemRotation, setEmblemRotation] = useState<number>(0);
  const [photoRotation, setPhotoRotation] = useState<number>(0);

  // Step 3: Details, Photo, Chip, Barcode & QR
  const [formData, setFormData] = useState<StarterData>(
    STARTER_DEFAULTS['atm_visiting'][lang]
  );
  const [photoDataUrl, setPhotoDataUrl] = useState<string>('');
  const [motifKey, setMotifKey] = useState<string>('emv_chip');
  const [includeEmvChip, setIncludeEmvChip] = useState<boolean>(true);
  const [includeNfc, setIncludeNfc] = useState<boolean>(true);
  const [includeBarcode, setIncludeBarcode] = useState<boolean>(false);
  const [includeQr, setIncludeQr] = useState<boolean>(true);
  const [qrContent, setQrContent] = useState<string>('tel:+919830012345');
  const [qrLabel, setQrLabel] = useState<string>('SCAN CARD');

  // Step 4: Color Theme & Finish
  const [schemeId, setSchemeId] = useState<string>('obsidian-gold');
  const [useCustomColors, setUseCustomColors] = useState<boolean>(false);
  const [customSurface, setCustomSurface] = useState<string>('#09090B');
  const [customHeader, setCustomHeader] = useState<string>('#1E293B');
  const [customAccent, setCustomAccent] = useState<string>('#FACC15');
  const [customText, setCustomText] = useState<string>('#FFFFFF');

  useEffect(() => {
    if (isOpen) {
      setContentLang(lang);
      setFormData(STARTER_DEFAULTS[category][lang]);
    }
  }, [isOpen, lang]);

  const activeSizePreset = SIZE_PRESETS.find((p) => p.id === sizePresetId) || SIZE_PRESETS[0];
  const cardWidth =
    orientation === 'portrait' ? activeSizePreset.portraitW : activeSizePreset.landscapeW;
  const cardHeight =
    orientation === 'portrait' ? activeSizePreset.portraitH : activeSizePreset.landscapeH;
  const mmDimension =
    orientation === 'portrait'
      ? activeSizePreset.mmLabelPortrait
      : activeSizePreset.mmLabelLandscape;

  const baseScheme = COLOR_SCHEMES.find((s) => s.id === schemeId) || COLOR_SCHEMES[0];
  const activeColors = useMemo(() => {
    if (!useCustomColors) return baseScheme;
    const isLight = customSurface.toLowerCase() === '#ffffff' || customSurface.toLowerCase() === '#f8fafc';
    return {
      ...baseScheme,
      id: 'custom',
      isDark: !isLight,
      bgGradient: `linear-gradient(135deg, ${customSurface} 0%, ${customHeader} 100%)`,
      surfaceColor: customSurface,
      headerColor: customHeader,
      accentColor: customAccent,
      textColor: customText,
      mutedColor: isLight ? '#475569' : '#CBD5E1',
      headerTextColor: '#FFFFFF',
    };
  }, [useCustomColors, baseScheme, customSurface, customHeader, customAccent, customText]);

  const handleSelectCategory = (catId: CardCategory) => {
    setCategory(catId);
    const meta = CATEGORY_CARDS.find((c) => c.id === catId)!;
    setSizePresetId(meta.recommendedPreset);
    setOrientation(meta.recommendedOrientation);
    setSchemeId(meta.recommendedScheme);
    setLayoutVariant(meta.recommendedLayout);
    setMotifKey(meta.defaultMotif);
    setUseCustomColors(false);
    setFormData(STARTER_DEFAULTS[catId][contentLang]);

    const isAtm = catId === 'atm_visiting';
    const isVisiting = catId === 'visiting';
    const isIdBadge = catId === 'school' || catId === 'college' || catId === 'office' || catId === 'badge';

    setShowLanyardSlot(isIdBadge && catId !== 'office' ? true : catId === 'office' && meta.recommendedOrientation === 'portrait');
    setIncludeEmvChip(isAtm);
    setIncludeNfc(isAtm);
    setIncludeBarcode(catId === 'school' || catId === 'college' || catId === 'office');
    setIncludeQr(true);
    setCornerRadius(isAtm ? 28 : isVisiting ? 12 : 22);
    setAccentRotation(meta.recommendedLayout === 'diagonal-split' ? -10 : 0);
    setEmblemRotation(0);
    setPhotoRotation(0);
    setPhotoShape(isAtm || isVisiting ? 'none' : catId === 'badge' ? 'circle' : 'rounded');
    setQrLabel(
      contentLang === 'hi'
        ? 'स्कैन करें'
        : contentLang === 'bn'
        ? 'স্ক্যান করুন'
        : 'SCAN CARD'
    );
  };

  const handleLanguageChange = (nextLang: AppLanguage) => {
    setContentLang(nextLang);
    setFormData(STARTER_DEFAULTS[category][nextLang]);
    setQrLabel(
      nextLang === 'hi' ? 'स्कैन करें' : nextLang === 'bn' ? 'স্ক্যান করুন' : 'SCAN CARD'
    );
  };

  const handlePhotoUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (ev) => {
      const result = ev.target?.result as string;
      if (result) {
        setPhotoDataUrl(result);
        if (photoShape === 'none') {
          setPhotoShape('rounded');
        }
      }
    };
    reader.readAsDataURL(file);
    e.target.value = '';
  };

  const generatedProject = useMemo((): {
    width: number;
    height: number;
    background: BackgroundConfig;
    layers: DesignLayer[];
  } => {
    const w = cardWidth;
    const h = cardHeight;
    const isPortrait = h > w;
    const isSquare = Math.abs(h - w) < 40;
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

    const background: BackgroundConfig =
      layoutVariant === 'atm-front' || activeColors.isDark
        ? {
            type: 'gradient',
            gradient: activeColors.bgGradient,
            scrimOpacity: 0,
            scrimColor: '#000000',
            blur: 0,
          }
        : {
            type: 'solid',
            color: activeColors.surfaceColor,
            scrimOpacity: 0,
            scrimColor: '#000000',
            blur: 0,
          };

    const layers: DesignLayer[] = [];
    const uid = `icard`;

    // 1. Decorative Structural Shapes based on LayoutVariant
    if (layoutVariant === 'header-band') {
      const headerH = Math.round(h * (isPortrait ? 0.27 : 0.29));
      layers.push({
        id: `${uid}-header-band`,
        type: 'shape',
        name: 'Header Color Band',
        x: 0,
        y: 0,
        width: w,
        height: headerH,
        rotation: 0,
        opacity: 1,
        shapeType: 'rect',
        fillColor: activeColors.headerColor,
        strokeWidth: 0,
        borderRadius: 0,
      });
      layers.push({
        id: `${uid}-accent-line`,
        type: 'shape',
        name: 'Header Accent Strip',
        x: 0,
        y: headerH,
        width: w,
        height: Math.max(8, Math.round(h * 0.012)),
        rotation: accentRotation,
        opacity: 1,
        shapeType: 'rect',
        fillColor: activeColors.accentColor,
        strokeWidth: 0,
        borderRadius: 0,
      });
      const footerH = Math.round(h * 0.07);
      layers.push({
        id: `${uid}-footer-band`,
        type: 'shape',
        name: 'Bottom Strip',
        x: 0,
        y: h - footerH,
        width: w,
        height: footerH,
        rotation: 0,
        opacity: 1,
        shapeType: 'rect',
        fillColor: activeColors.headerColor,
        strokeWidth: 0,
        borderRadius: 0,
      });
    } else if (layoutVariant === 'side-ribbon') {
      const ribbonW = Math.round(w * (isPortrait ? 0.14 : 0.08));
      layers.push({
        id: `${uid}-side-ribbon`,
        type: 'shape',
        name: 'Left Identity Ribbon',
        x: 0,
        y: 0,
        width: ribbonW,
        height: h,
        rotation: accentRotation,
        opacity: 1,
        shapeType: 'rect',
        fillColor: activeColors.headerColor,
        strokeWidth: 0,
        borderRadius: 0,
      });
      layers.push({
        id: `${uid}-side-accent`,
        type: 'shape',
        name: 'Accent Highlight Line',
        x: ribbonW,
        y: 0,
        width: Math.max(6, Math.round(w * 0.01)),
        height: h,
        rotation: accentRotation,
        opacity: 1,
        shapeType: 'rect',
        fillColor: activeColors.accentColor,
        strokeWidth: 0,
        borderRadius: 0,
      });
    } else if (layoutVariant === 'diagonal-split') {
      layers.push({
        id: `${uid}-diag-band`,
        type: 'shape',
        name: 'Angled Accent Panel',
        x: -Math.round(w * 0.15),
        y: -Math.round(h * 0.18),
        width: Math.round(w * 1.3),
        height: Math.round(h * 0.44),
        rotation: accentRotation || -10,
        opacity: 0.92,
        shapeType: 'rect',
        fillColor: activeColors.headerColor,
        strokeColor: activeColors.accentColor,
        strokeWidth: 4,
        borderRadius: 0,
      });
    } else {
      // ATM Front metallic geometric sheen & border
      layers.push({
        id: `${uid}-atm-glow-ring`,
        type: 'shape',
        name: 'ATM Metallic Sheen',
        x: Math.round(w * 0.52),
        y: -Math.round(h * 0.25),
        width: Math.round(w * 0.65),
        height: Math.round(w * 0.65),
        rotation: accentRotation,
        opacity: 0.08,
        shapeType: 'circle',
        fillColor: activeColors.accentColor,
        strokeWidth: 0,
      });
    }

    // Outer Card Frame Outline (with selected cornerRadius)
    layers.push({
      id: `${uid}-card-frame`,
      type: 'shape',
      name: 'Card Corner Border',
      x: 12,
      y: 12,
      width: w - 24,
      height: h - 24,
      rotation: 0,
      opacity: 0.7,
      shapeType: 'rect',
      fillColor: 'transparent',
      strokeColor: activeColors.accentColor,
      strokeWidth: 2,
      borderRadius: cornerRadius,
    });

    // Optional Lanyard Punch Slot at top center
    if (showLanyardSlot) {
      const slotW = Math.round(Math.min(w, h) * 0.22);
      const slotH = Math.round(slotW * 0.28);
      layers.push({
        id: `${uid}-lanyard-slot`,
        type: 'motif',
        name: 'Lanyard Punch Slot',
        x: Math.round((w - slotW) / 2),
        y: Math.round(h * 0.02),
        width: slotW,
        height: slotH,
        rotation: 0,
        opacity: 0.9,
        motifKey: 'lanyard_slot',
        fillColor: '#0F172A',
        strokeColor: '#CBD5E1',
      });
    }

    // === ATM-STYLE VISITING CARD LAYOUT ===
    if (category === 'atm_visiting' || layoutVariant === 'atm-front') {
      const topSafe = showLanyardSlot ? Math.round(h * 0.07) : 0;
      const padX = Math.round(w * 0.075);

      // Organization / Brand Name (Top Left)
      layers.push({
        id: `${uid}-atm-brand`,
        type: 'text',
        name: 'Brand / Card Title',
        x: padX,
        y: Math.round(h * 0.14) + topSafe,
        width: Math.round(w * 0.62),
        height: 44,
        rotation: 0,
        opacity: 1,
        text: formData.orgName || 'ADHIKARI DIGITAL STUDIO',
        fontFamily: titleFont,
        fontSize: Math.round(Math.min(w, h) * 0.052),
        fontWeight: '800',
        color: activeColors.accentColor,
        textAlign: 'left',
        letterSpacing: contentLang === 'en' ? 2.5 : 0.5,
        lineHeight: 1.1,
      });

      // Card Tier Label (Top Right)
      if (formData.badgeTag || formData.tierLabel) {
        layers.push({
          id: `${uid}-atm-tier`,
          type: 'text',
          name: 'Card Tier',
          x: w - padX,
          y: Math.round(h * 0.14) + topSafe,
          width: Math.round(w * 0.3),
          height: 32,
          rotation: 0,
          opacity: 0.95,
          text: formData.badgeTag || formData.tierLabel,
          fontFamily: 'Outfit',
          fontSize: Math.round(Math.min(w, h) * 0.028),
          fontWeight: '700',
          color: activeColors.textColor,
          textAlign: 'right',
          letterSpacing: 2,
          lineHeight: 1.1,
        });
      }

      // EMV Gold Chip & NFC Contactless Wave
      if (includeEmvChip) {
        const chipW = Math.round(w * (isPortrait ? 0.18 : 0.13));
        const chipH = Math.round(chipW * 0.75);
        layers.push({
          id: `${uid}-emv-chip`,
          type: 'motif',
          name: 'ATM Smart EMV Chip',
          x: padX,
          y: Math.round(h * (isPortrait ? 0.24 : 0.28)) + topSafe,
          width: chipW,
          height: chipH,
          rotation: emblemRotation,
          opacity: 1,
          motifKey: 'emv_chip',
          fillColor: activeColors.accentColor,
          strokeColor: '#78350F',
        });

        if (includeNfc) {
          const nfcSize = Math.round(chipH * 0.68);
          layers.push({
            id: `${uid}-nfc`,
            type: 'motif',
            name: 'NFC Contactless',
            x: padX + chipW + 20,
            y: Math.round(h * (isPortrait ? 0.24 : 0.28)) + topSafe + Math.round((chipH - nfcSize) / 2),
            width: nfcSize,
            height: nfcSize,
            rotation: emblemRotation,
            opacity: 0.85,
            motifKey: 'nfc_wave',
            fillColor: activeColors.textColor,
          });
        }
      }

      // Optional circular photo on ATM / Visiting card
      if (photoShape !== 'none') {
        const pSize = Math.round(Math.min(w, h) * 0.22);
        const px = w - padX - pSize;
        const py = Math.round(h * (isPortrait ? 0.22 : 0.24)) + topSafe;
        if (photoDataUrl) {
          layers.push({
            id: `${uid}-atm-photo`,
            type: 'image',
            name: 'Cardholder Photo',
            x: px,
            y: py,
            width: pSize,
            height: pSize,
            rotation: photoRotation,
            opacity: 1,
            src: photoDataUrl,
            clipShape: photoShape,
            borderRadius: 16,
            borderColor: activeColors.accentColor,
            borderWidth: 3,
          });
        } else {
          layers.push({
            id: `${uid}-atm-photo-box`,
            type: 'shape',
            name: 'Photo Frame',
            x: px,
            y: py,
            width: pSize,
            height: pSize,
            rotation: photoRotation,
            opacity: 0.35,
            shapeType: photoShape === 'circle' ? 'circle' : 'rect',
            fillColor: activeColors.headerColor,
            strokeColor: activeColors.accentColor,
            strokeWidth: 3,
            borderRadius: photoShape === 'rounded' ? 16 : 0,
          });
        }
      }

      // 16-digit / Embossed ATM Phone/Member Number
      layers.push({
        id: `${uid}-atm-number`,
        type: 'text',
        name: 'Card / Phone Number',
        x: padX,
        y: Math.round(h * (isPortrait ? 0.48 : 0.54)),
        width: Math.round(w * 0.68),
        height: 48,
        rotation: 0,
        opacity: 1,
        text: formData.idNumber || formData.phone,
        fontFamily: 'Outfit',
        fontSize: Math.round(Math.min(w, h) * (isPortrait ? 0.048 : 0.062)),
        fontWeight: '700',
        color: activeColors.textColor,
        textAlign: 'left',
        letterSpacing: 3,
        lineHeight: 1.2,
        hasShadow: true,
      });

      // Valid Thru + Designation
      const metaSub = [formData.designation, formData.validThru ? `VALID THRU ${formData.validThru}` : '']
        .filter(Boolean)
        .join('  ·  ');
      layers.push({
        id: `${uid}-atm-meta`,
        type: 'text',
        name: 'Designation & Validity',
        x: padX,
        y: Math.round(h * (isPortrait ? 0.57 : 0.65)),
        width: Math.round(w * 0.66),
        height: 30,
        rotation: 0,
        opacity: 0.9,
        text: metaSub,
        fontFamily: bodyFont,
        fontSize: Math.round(Math.min(w, h) * 0.026),
        fontWeight: '600',
        color: activeColors.accentColor,
        textAlign: 'left',
        letterSpacing: 1,
        lineHeight: 1.2,
      });

      // Cardholder Full Name
      layers.push({
        id: `${uid}-atm-holder`,
        type: 'text',
        name: 'Cardholder Name',
        x: padX,
        y: Math.round(h * (isPortrait ? 0.66 : 0.76)),
        width: Math.round(w * 0.64),
        height: 42,
        rotation: 0,
        opacity: 1,
        text: formData.personName,
        fontFamily: titleFont,
        fontSize: Math.round(Math.min(w, h) * 0.048),
        fontWeight: '800',
        color: activeColors.textColor,
        textAlign: 'left',
        letterSpacing: contentLang === 'en' ? 2.5 : 0.5,
        lineHeight: 1.1,
      });

      // Contact Footer Line
      const contactLine = [
        formData.phone ? `📞 ${formData.phone}` : '',
        formData.emailOrWeb ? `✉ ${formData.emailOrWeb}` : '',
        formData.address ? `📍 ${formData.address}` : '',
      ]
        .filter(Boolean)
        .slice(0, isPortrait ? 2 : 3)
        .join('  |  ');

      layers.push({
        id: `${uid}-atm-contact`,
        type: 'text',
        name: 'Contact & Address',
        x: padX,
        y: Math.round(h * (isPortrait ? 0.74 : 0.87)),
        width: Math.round(w * 0.65),
        height: 28,
        rotation: 0,
        opacity: 0.88,
        text: contactLine,
        fontFamily: bodyFont,
        fontSize: Math.round(Math.min(w, h) * 0.024),
        fontWeight: '600',
        color: activeColors.mutedColor,
        textAlign: 'left',
        letterSpacing: 0.3,
        lineHeight: 1.2,
      });

      if (includeQr) {
        const qrSize = Math.round(Math.min(w, h) * (isPortrait ? 0.26 : 0.3));
        layers.push({
          id: `${uid}-qr`,
          type: 'qrcode',
          name: 'Card QR Code',
          x: isPortrait ? Math.round((w - qrSize) / 2) : w - padX - qrSize,
          y: isPortrait ? h - qrSize - Math.round(h * 0.04) : h - qrSize - Math.round(h * 0.08),
          width: qrSize,
          height: qrSize + (qrLabel ? 24 : 0),
          rotation: 0,
          opacity: 1,
          content: qrContent || `tel:${formData.phone}`,
          qrType: qrContent.startsWith('upi://') ? 'upi' : qrContent.startsWith('http') ? 'url' : 'phone',
          fgColor: '#0F172A',
          bgColor: '#FFFFFF',
          badgeLabel: qrLabel,
          centerIcon: 'none',
        });
      }

      return { width: w, height: h, background, layers };
    }

    // === ID CARD / BADGE / CLASSIC VISITING LAYOUT (PORTRAIT OR LANDSCAPE) ===
    if (isPortrait || isSquare) {
      const slotOffset = showLanyardSlot ? Math.round(h * 0.045) : 0;
      const leftPad = layoutVariant === 'side-ribbon' ? Math.round(w * 0.17) : 28;
      const centerX = layoutVariant === 'side-ribbon' ? Math.round((w + leftPad) / 2) : Math.round(w / 2);

      // Crest / Emblem
      const crestSize = Math.round(Math.min(w, h) * 0.12);
      layers.push({
        id: `${uid}-crest`,
        type: 'motif',
        name: 'Institution Crest',
        x: layoutVariant === 'side-ribbon' ? Math.round(w * 0.025) : Math.round(w * 0.06),
        y: Math.round(h * 0.075) + slotOffset,
        width: crestSize,
        height: crestSize,
        rotation: emblemRotation,
        opacity: 1,
        motifKey,
        fillColor: activeColors.accentColor,
      });

      // Org Title & Subtitle
      const headerTextColor =
        layoutVariant === 'side-ribbon' ? activeColors.textColor : activeColors.headerTextColor;
      layers.push({
        id: `${uid}-org-name`,
        type: 'text',
        name: 'Organization Name',
        x: centerX + (layoutVariant === 'header-band' ? 28 : 0),
        y: Math.round(h * 0.105) + slotOffset,
        width: Math.round(w * 0.68),
        height: 44,
        rotation: 0,
        opacity: 1,
        text: formData.orgName,
        fontFamily: titleFont,
        fontSize: Math.round(w * 0.052),
        fontWeight: '800',
        color: headerTextColor,
        textAlign: 'center',
        letterSpacing: 0.5,
        lineHeight: 1.1,
      });

      layers.push({
        id: `${uid}-org-sub`,
        type: 'text',
        name: 'Org Subtitle',
        x: centerX + (layoutVariant === 'header-band' ? 28 : 0),
        y: Math.round(h * 0.155) + slotOffset,
        width: Math.round(w * 0.68),
        height: 28,
        rotation: 0,
        opacity: 0.9,
        text: formData.orgSub,
        fontFamily: bodyFont,
        fontSize: Math.round(w * 0.028),
        fontWeight: '600',
        color: layoutVariant === 'side-ribbon' ? activeColors.mutedColor : activeColors.accentColor,
        textAlign: 'center',
        letterSpacing: 0.3,
        lineHeight: 1.2,
      });

      // Badge Tag Pill
      layers.push({
        id: `${uid}-card-badge`,
        type: 'text',
        name: 'Card Category Badge',
        x: centerX,
        y: Math.round(h * 0.225) + slotOffset * 0.5,
        width: Math.round(w * 0.55),
        height: 36,
        rotation: 0,
        opacity: 1,
        text: formData.badgeTag,
        fontFamily: bodyFont,
        fontSize: Math.round(w * 0.028),
        fontWeight: '800',
        color: '#0F172A',
        textAlign: 'center',
        letterSpacing: 1.2,
        lineHeight: 1.1,
        hasBgBadge: true,
        bgBadgeColor: activeColors.accentColor,
        bgBadgeRadius: 18,
        bgBadgePaddingX: 20,
        bgBadgePaddingY: 6,
      });

      // Photo Frame or Placeholder
      let currentY = Math.round(h * 0.32) + slotOffset * 0.3;
      if (photoShape !== 'none') {
        const photoW = Math.round(w * 0.34);
        const photoH = photoShape === 'circle' ? photoW : Math.round(photoW * 1.12);
        const photoX = Math.round(centerX - photoW / 2);

        if (photoDataUrl) {
          layers.push({
            id: `${uid}-photo`,
            type: 'image',
            name: 'Holder Photo',
            x: photoX,
            y: currentY,
            width: photoW,
            height: photoH,
            rotation: photoRotation,
            opacity: 1,
            src: photoDataUrl,
            clipShape: photoShape,
            borderRadius: 20,
            borderColor: activeColors.headerColor,
            borderWidth: 5,
          });
        } else {
          layers.push({
            id: `${uid}-photo-frame`,
            type: 'shape',
            name: 'Photo Frame Box',
            x: photoX,
            y: currentY,
            width: photoW,
            height: photoH,
            rotation: photoRotation,
            opacity: 1,
            shapeType: photoShape === 'circle' ? 'circle' : 'rect',
            fillColor: activeColors.isDark ? '#1E293B' : '#E2E8F0',
            strokeColor: activeColors.headerColor,
            strokeWidth: 5,
            borderRadius: photoShape === 'rounded' ? 20 : 0,
          });
        }
        currentY += photoH + Math.round(h * 0.055);
      } else {
        currentY += Math.round(h * 0.05);
      }

      // Person Full Name
      layers.push({
        id: `${uid}-person-name`,
        type: 'text',
        name: 'Person Full Name',
        x: centerX,
        y: currentY,
        width: Math.round(w * 0.84),
        height: 44,
        rotation: 0,
        opacity: 1,
        text: formData.personName,
        fontFamily: titleFont,
        fontSize: Math.round(w * 0.058),
        fontWeight: '800',
        color: activeColors.textColor,
        textAlign: 'center',
        letterSpacing: 0.5,
        lineHeight: 1.1,
      });

      // Designation / Class
      layers.push({
        id: `${uid}-designation`,
        type: 'text',
        name: 'Role / Class',
        x: centerX,
        y: currentY + Math.round(h * 0.052),
        width: Math.round(w * 0.84),
        height: 30,
        rotation: 0,
        opacity: 1,
        text: formData.designation,
        fontFamily: bodyFont,
        fontSize: Math.round(w * 0.032),
        fontWeight: '700',
        color: activeColors.isDark ? activeColors.accentColor : activeColors.headerColor,
        textAlign: 'center',
        letterSpacing: 0.4,
        lineHeight: 1.2,
      });

      // Metadata lines (ID Number + Blood Group)
      const idMetaParts = [
        formData.idNumber ? `ID: ${formData.idNumber}` : '',
        formData.bloodGroup ? `Blood: ${formData.bloodGroup}` : '',
      ].filter(Boolean);

      if (idMetaParts.length > 0) {
        layers.push({
          id: `${uid}-id-meta`,
          type: 'text',
          name: 'ID & Blood Group',
          x: centerX,
          y: currentY + Math.round(h * 0.115),
          width: Math.round(w * 0.84),
          height: 28,
          rotation: 0,
          opacity: 1,
          text: idMetaParts.join('   |   '),
          fontFamily: bodyFont,
          fontSize: Math.round(w * 0.03),
          fontWeight: '600',
          color: activeColors.textColor,
          textAlign: 'center',
          letterSpacing: 0.4,
          lineHeight: 1.2,
        });
      }

      // Phone / Contact
      if (formData.phone) {
        layers.push({
          id: `${uid}-phone`,
          type: 'text',
          name: 'Phone Number',
          x: centerX,
          y: currentY + Math.round(h * 0.165),
          width: Math.round(w * 0.82),
          height: 28,
          rotation: 0,
          opacity: 0.9,
          text: `📞 ${formData.phone}`,
          fontFamily: bodyFont,
          fontSize: Math.round(w * 0.029),
          fontWeight: '600',
          color: activeColors.mutedColor,
          textAlign: 'center',
          letterSpacing: 0.4,
          lineHeight: 1.2,
        });
      }

      // Address
      if (formData.address) {
        layers.push({
          id: `${uid}-address`,
          type: 'text',
          name: 'Address',
          x: centerX,
          y: currentY + Math.round(h * 0.21),
          width: Math.round(w * 0.82),
          height: 24,
          rotation: 0,
          opacity: 0.85,
          text: `📍 ${formData.address}`,
          fontFamily: bodyFont,
          fontSize: Math.round(w * 0.025),
          fontWeight: '400',
          color: activeColors.mutedColor,
          textAlign: 'center',
          letterSpacing: 0.2,
          lineHeight: 1.2,
        });
      }

      // Bottom Barcode & QR Code Row
      const bottomY = h - Math.round(h * 0.19);
      if (includeBarcode && includeQr) {
        layers.push({
          id: `${uid}-barcode`,
          type: 'motif',
          name: 'Verification Barcode',
          x: leftPad + 16,
          y: bottomY + 18,
          width: Math.round(w * 0.44),
          height: Math.round(h * 0.058),
          rotation: 0,
          opacity: 0.9,
          motifKey: 'barcode_strip',
          fillColor: activeColors.textColor,
        });
        const qrS = Math.round(Math.min(w, h) * 0.17);
        layers.push({
          id: `${uid}-qr`,
          type: 'qrcode',
          name: 'ID Verification QR',
          x: w - qrS - 36,
          y: bottomY - 10,
          width: qrS,
          height: qrS + (qrLabel ? 18 : 0),
          rotation: 0,
          opacity: 1,
          content: qrContent || `ID:${formData.idNumber} ${formData.personName}`,
          qrType: 'text',
          fgColor: '#0F172A',
          bgColor: '#FFFFFF',
          badgeLabel: qrLabel,
          centerIcon: 'none',
        });
      } else if (includeBarcode) {
        const barW = Math.round(w * 0.5);
        layers.push({
          id: `${uid}-barcode`,
          type: 'motif',
          name: 'Verification Barcode',
          x: Math.round(centerX - barW / 2),
          y: bottomY + 18,
          width: barW,
          height: Math.round(h * 0.06),
          rotation: 0,
          opacity: 0.9,
          motifKey: 'barcode_strip',
          fillColor: activeColors.textColor,
        });
      } else if (includeQr) {
        const qrS = Math.round(Math.min(w, h) * 0.18);
        layers.push({
          id: `${uid}-qr`,
          type: 'qrcode',
          name: 'Verification QR',
          x: Math.round(centerX - qrS / 2),
          y: bottomY - 12,
          width: qrS,
          height: qrS + (qrLabel ? 18 : 0),
          rotation: 0,
          opacity: 1,
          content: qrContent || `tel:${formData.phone}`,
          qrType: 'url',
          fgColor: '#0F172A',
          bgColor: '#FFFFFF',
          badgeLabel: qrLabel,
          centerIcon: 'none',
        });
      }

      // Bottom Footer Validity & Authority
      const footerTxt = [formData.validThru, formData.authority].filter(Boolean).join('  |  ');
      if (footerTxt) {
        layers.push({
          id: `${uid}-footer-txt`,
          type: 'text',
          name: 'Validity & Authority',
          x: centerX,
          y: h - Math.round(h * 0.035),
          width: Math.round(w * 0.85),
          height: 24,
          rotation: 0,
          opacity: 1,
          text: footerTxt,
          fontFamily: bodyFont,
          fontSize: Math.round(w * 0.026),
          fontWeight: '700',
          color: layoutVariant === 'header-band' ? activeColors.headerTextColor : activeColors.textColor,
          textAlign: 'center',
          letterSpacing: 0.4,
          lineHeight: 1.1,
        });
      }
    } else {
      // === LANDSCAPE HORIZONTAL ID CARD / VISITING CARD ===
      const leftRibbonOffset = layoutVariant === 'side-ribbon' ? Math.round(w * 0.11) : 44;
      const topSlotPad = showLanyardSlot ? Math.round(h * 0.06) : 0;
      const isBand = layoutVariant === 'header-band';

      // Organization Crest
      const crestSize = Math.round(h * 0.14);
      layers.push({
        id: `${uid}-crest`,
        type: 'motif',
        name: 'Brand Crest',
        x: leftRibbonOffset,
        y: Math.round(h * 0.06) + topSlotPad,
        width: crestSize,
        height: crestSize,
        rotation: emblemRotation,
        opacity: 1,
        motifKey,
        fillColor: activeColors.accentColor,
      });

      // Org Name + Sub
      layers.push({
        id: `${uid}-org-name`,
        type: 'text',
        name: 'Organization Title',
        x: leftRibbonOffset + crestSize + 20,
        y: Math.round(h * 0.105) + topSlotPad,
        width: Math.round(w * 0.56),
        height: 40,
        rotation: 0,
        opacity: 1,
        text: formData.orgName,
        fontFamily: titleFont,
        fontSize: Math.round(h * 0.056),
        fontWeight: '800',
        color: isBand ? activeColors.headerTextColor : activeColors.textColor,
        textAlign: 'left',
        letterSpacing: 0.6,
        lineHeight: 1.1,
      });

      layers.push({
        id: `${uid}-org-sub`,
        type: 'text',
        name: 'Org Subtitle',
        x: leftRibbonOffset + crestSize + 20,
        y: Math.round(h * 0.175) + topSlotPad,
        width: Math.round(w * 0.56),
        height: 24,
        rotation: 0,
        opacity: 0.9,
        text: formData.orgSub,
        fontFamily: bodyFont,
        fontSize: Math.round(h * 0.03),
        fontWeight: '600',
        color: isBand ? activeColors.accentColor : activeColors.mutedColor,
        textAlign: 'left',
        letterSpacing: 0.3,
        lineHeight: 1.2,
      });

      // Right-top Card Badge Tag
      layers.push({
        id: `${uid}-badge-pill`,
        type: 'text',
        name: 'Badge Tag',
        x: w - 46,
        y: Math.round(h * 0.12) + topSlotPad,
        width: Math.round(w * 0.24),
        height: 30,
        rotation: 0,
        opacity: 1,
        text: formData.badgeTag,
        fontFamily: bodyFont,
        fontSize: Math.round(h * 0.027),
        fontWeight: '800',
        color: '#0F172A',
        textAlign: 'right',
        letterSpacing: 1,
        lineHeight: 1.1,
        hasBgBadge: true,
        bgBadgeColor: activeColors.accentColor,
        bgBadgeRadius: 14,
        bgBadgePaddingX: 16,
        bgBadgePaddingY: 5,
      });

      // Photo on Left/Center if enabled
      let detailsX = leftRibbonOffset;
      if (photoShape !== 'none') {
        const photoSize = Math.round(h * 0.38);
        const photoY = Math.round(h * 0.37);
        if (photoDataUrl) {
          layers.push({
            id: `${uid}-photo`,
            type: 'image',
            name: 'Holder Photo',
            x: leftRibbonOffset,
            y: photoY,
            width: photoSize,
            height: photoSize,
            rotation: photoRotation,
            opacity: 1,
            src: photoDataUrl,
            clipShape: photoShape,
            borderRadius: 18,
            borderColor: activeColors.accentColor,
            borderWidth: 4,
          });
        } else {
          layers.push({
            id: `${uid}-photo-frame`,
            type: 'shape',
            name: 'Photo Frame',
            x: leftRibbonOffset,
            y: photoY,
            width: photoSize,
            height: photoSize,
            rotation: photoRotation,
            opacity: 1,
            shapeType: photoShape === 'circle' ? 'circle' : 'rect',
            fillColor: activeColors.isDark ? '#1E293B' : '#E2E8F0',
            strokeColor: activeColors.accentColor,
            strokeWidth: 4,
            borderRadius: photoShape === 'rounded' ? 18 : 0,
          });
        }
        detailsX = leftRibbonOffset + photoSize + 32;
      }

      // Person Full Name
      layers.push({
        id: `${uid}-person-name`,
        type: 'text',
        name: 'Person Full Name',
        x: detailsX,
        y: Math.round(h * 0.42),
        width: Math.round(w * 0.46),
        height: 44,
        rotation: 0,
        opacity: 1,
        text: formData.personName,
        fontFamily: titleFont,
        fontSize: Math.round(h * 0.068),
        fontWeight: '800',
        color: activeColors.textColor,
        textAlign: 'left',
        letterSpacing: 0.5,
        lineHeight: 1.1,
      });

      // Role / Designation
      layers.push({
        id: `${uid}-designation`,
        type: 'text',
        name: 'Designation / Role',
        x: detailsX,
        y: Math.round(h * 0.51),
        width: Math.round(w * 0.46),
        height: 28,
        rotation: 0,
        opacity: 1,
        text: formData.designation,
        fontFamily: bodyFont,
        fontSize: Math.round(h * 0.036),
        fontWeight: '700',
        color: activeColors.isDark ? activeColors.accentColor : activeColors.headerColor,
        textAlign: 'left',
        letterSpacing: 0.3,
        lineHeight: 1.2,
      });

      // ID / Blood / Phone / Email
      const line1 = [
        formData.idNumber ? `ID: ${formData.idNumber}` : '',
        formData.bloodGroup ? `Blood: ${formData.bloodGroup}` : '',
      ]
        .filter(Boolean)
        .join('  ·  ');

      if (line1) {
        layers.push({
          id: `${uid}-id-line`,
          type: 'text',
          name: 'ID & Metadata',
          x: detailsX,
          y: Math.round(h * 0.61),
          width: Math.round(w * 0.46),
          height: 26,
          rotation: 0,
          opacity: 0.95,
          text: line1,
          fontFamily: bodyFont,
          fontSize: Math.round(h * 0.032),
          fontWeight: '600',
          color: activeColors.textColor,
          textAlign: 'left',
          letterSpacing: 0.3,
          lineHeight: 1.2,
        });
      }

      if (formData.phone) {
        layers.push({
          id: `${uid}-phone`,
          type: 'text',
          name: 'Phone',
          x: detailsX,
          y: Math.round(h * 0.69),
          width: Math.round(w * 0.46),
          height: 26,
          rotation: 0,
          opacity: 0.9,
          text: `📞 ${formData.phone}${formData.emailOrWeb ? `   ✉ ${formData.emailOrWeb}` : ''}`,
          fontFamily: bodyFont,
          fontSize: Math.round(h * 0.029),
          fontWeight: '600',
          color: activeColors.mutedColor,
          textAlign: 'left',
          letterSpacing: 0.2,
          lineHeight: 1.2,
        });
      }

      if (formData.address) {
        layers.push({
          id: `${uid}-address`,
          type: 'text',
          name: 'Location',
          x: detailsX,
          y: Math.round(h * 0.77),
          width: Math.round(w * 0.46),
          height: 24,
          rotation: 0,
          opacity: 0.85,
          text: `📍 ${formData.address}`,
          fontFamily: bodyFont,
          fontSize: Math.round(h * 0.027),
          fontWeight: '400',
          color: activeColors.mutedColor,
          textAlign: 'left',
          letterSpacing: 0.2,
          lineHeight: 1.2,
        });
      }

      // Optional Barcode
      if (includeBarcode) {
        layers.push({
          id: `${uid}-barcode`,
          type: 'motif',
          name: 'Barcode Strip',
          x: detailsX,
          y: Math.round(h * 0.83),
          width: Math.round(w * 0.28),
          height: Math.round(h * 0.075),
          rotation: 0,
          opacity: 0.9,
          motifKey: 'barcode_strip',
          fillColor: activeColors.textColor,
        });
      }

      // QR Code on Bottom Right
      if (includeQr) {
        const qrS = Math.round(h * 0.31);
        layers.push({
          id: `${uid}-qr`,
          type: 'qrcode',
          name: 'Verification QR',
          x: w - qrS - 42,
          y: h - qrS - Math.round(h * 0.12),
          width: qrS,
          height: qrS + (qrLabel ? 22 : 0),
          rotation: 0,
          opacity: 1,
          content: qrContent || `tel:${formData.phone}`,
          qrType: 'url',
          fgColor: '#0F172A',
          bgColor: '#FFFFFF',
          badgeLabel: qrLabel,
          centerIcon: 'none',
        });
      }

      // Footer Authority
      const footerTxt = [formData.validThru ? `Valid: ${formData.validThru}` : '', formData.authority]
        .filter(Boolean)
        .join('  |  ');
      if (footerTxt) {
        layers.push({
          id: `${uid}-footer-txt`,
          type: 'text',
          name: 'Validity & Authority',
          x: Math.round(w / 2),
          y: h - Math.round(h * 0.035),
          width: Math.round(w * 0.7),
          height: 22,
          rotation: 0,
          opacity: 1,
          text: footerTxt,
          fontFamily: bodyFont,
          fontSize: Math.round(h * 0.027),
          fontWeight: '700',
          color: isBand ? activeColors.headerTextColor : activeColors.mutedColor,
          textAlign: 'center',
          letterSpacing: 0.4,
          lineHeight: 1.1,
        });
      }
    }

    return { width: w, height: h, background, layers };
  }, [
    cardWidth,
    cardHeight,
    contentLang,
    category,
    layoutVariant,
    activeColors,
    cornerRadius,
    showLanyardSlot,
    photoShape,
    photoDataUrl,
    accentRotation,
    emblemRotation,
    photoRotation,
    formData,
    motifKey,
    includeEmvChip,
    includeNfc,
    includeBarcode,
    includeQr,
    qrContent,
    qrLabel,
  ]);

  const previewGradientDef = useMemo(
    () => parseCssGradientToSvg(generatedProject.background.gradient),
    [generatedProject.background.gradient]
  );

  if (!isOpen) return null;

  const handleApplyToCanvas = () => {
    const cleanTitle = `${formData.orgName || 'iCard'}-${formData.personName || 'Design'}`
      .slice(0, 42)
      .trim();

    onApplyIdCard({
      title: cleanTitle,
      width: generatedProject.width,
      height: generatedProject.height,
      mode: 'icard',
      background: generatedProject.background,
      layers: generatedProject.layers,
      selectedLayerId: generatedProject.layers[generatedProject.layers.length - 1]?.id || null,
    });
    onClose();
  };

  const STEPS: { num: 1 | 2 | 3 | 4; label: { en: string; hi: string; bn: string } }[] = [
    { num: 1, label: { en: '1. Card Type', hi: '1. कार्ड प्रकार', bn: '১. কার্ড ধরন' } },
    { num: 2, label: { en: '2. Size & Rotation', hi: '2. साइज़ व रोटेशन', bn: '২. সাইজ ও রোটেশন' } },
    { num: 3, label: { en: '3. Info, Photo & QR', hi: '3. जानकारी, फोटो व QR', bn: '৩. তথ্য, ছবি ও QR' } },
    { num: 4, label: { en: '4. Colors & Style', hi: '4. कलर और स्टाइल', bn: '৪. রঙ ও স্টাইল' } },
  ];

  const isAtmMode = category === 'atm_visiting' || layoutVariant === 'atm-front';

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-2 sm:p-4 bg-black/85 backdrop-blur-md animate-in fade-in duration-200">
      <div className="bg-slate-900 border border-slate-800 rounded-2xl w-full max-w-5xl max-h-[94vh] flex flex-col shadow-2xl overflow-hidden">
        {/* Top Header */}
        <div className="flex items-center justify-between px-4 sm:px-6 py-3.5 border-b border-slate-800 bg-slate-950/80 gap-3">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-9 h-9 rounded-xl bg-amber-500/10 border border-amber-500/30 flex items-center justify-center shrink-0">
              <IdCard className="w-5 h-5 text-amber-400" />
            </div>
            <div className="min-w-0">
              <h2 className="text-sm sm:text-base font-bold text-white truncate">
                {pickText(lang, {
                  en: 'ID Card, Badge & ATM Visiting Card Studio',
                  hi: 'आई-कार्ड, बैज व ATM विज़िटिंग कार्ड स्टूडियो',
                  bn: 'আইডি কার্ড, ব্যাচ ও ATM ভিজিটিং কার্ড স্টুডিও',
                })}
              </h2>
              <p className="text-[11px] text-slate-400 truncate">
                {pickText(lang, {
                  en: 'School, College, Employee ID, VIP Badge & Smart ATM Visiting Card · EN / हिन्दी / বাংলা',
                  hi: 'स्कूल, कॉलेज, ऑफिस आईडी, VIP बैज और स्मार्ट ATM विज़िटिंग कार्ड बनाएँ',
                  bn: 'স্কুল, কলেজ, অফিস আইডি, VIP ব্যাচ ও স্মার্ট ATM ভিজিটিং কার্ড — ৩টি ভাষায়',
                })}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="min-h-[40px] min-w-[40px] flex items-center justify-center hover:bg-slate-800 rounded-xl text-slate-400 hover:text-white transition-colors cursor-pointer shrink-0"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Stepper Navigation Strip */}
        <div className="px-4 sm:px-6 py-2.5 border-b border-slate-800 bg-slate-950/40 flex items-center gap-1.5 overflow-x-auto">
          {STEPS.map((s) => (
            <button
              key={s.num}
              type="button"
              onClick={() => setStep(s.num)}
              className={`px-3 py-2 rounded-xl text-xs font-bold whitespace-nowrap shrink-0 transition-all cursor-pointer border ${
                step === s.num
                  ? 'bg-amber-400 text-slate-950 border-amber-400 shadow-sm'
                  : step > s.num
                  ? 'bg-emerald-500/10 text-emerald-300 border-emerald-500/30 hover:bg-emerald-500/20'
                  : 'bg-slate-950 text-slate-400 border-slate-800 hover:text-white'
              }`}
            >
              {pickText(lang, s.label)}
            </button>
          ))}
        </div>

        {/* Split Body: Left Configurator + Right Live SVG Card Preview */}
        <div className="flex-1 overflow-hidden grid grid-cols-1 lg:grid-cols-12">
          {/* Left Scrollable Step Controls */}
          <div className="lg:col-span-7 p-4 sm:p-5 overflow-y-auto space-y-5 text-xs border-b lg:border-b-0 lg:border-r border-slate-800">
            {/* STEP 1: Card Type & Language */}
            {step === 1 && (
              <div className="space-y-5">
                {/* Language Selection */}
                <div className="space-y-1.5">
                  <label className="font-semibold text-slate-200 block">
                    {t(UI_TRANSLATIONS.common.designLanguage)}
                  </label>
                  <div className="grid grid-cols-3 gap-1.5 p-1 bg-slate-950 border border-slate-800 rounded-xl">
                    {(['en', 'hi', 'bn'] as AppLanguage[]).map((code) => (
                      <button
                        key={code}
                        type="button"
                        onClick={() => handleLanguageChange(code)}
                        className={`min-h-[40px] rounded-lg text-xs font-bold transition-colors cursor-pointer ${
                          contentLang === code
                            ? 'bg-amber-400 text-slate-950 shadow-sm'
                            : 'text-slate-400 hover:text-white'
                        }`}
                      >
                        {code === 'en' ? 'English' : code === 'hi' ? 'हिन्दी (Hindi)' : 'বাংলা (Bengali)'}
                      </button>
                    ))}
                  </div>
                </div>

                {/* 6 Card Categories */}
                <div className="space-y-2">
                  <label className="font-semibold text-slate-200 block">
                    {pickText(lang, {
                      en: 'Select ID Card / Badge / Visiting Card Type',
                      hi: 'आई-कार्ड / बैज / विज़िटिंग कार्ड का प्रकार चुनें',
                      bn: 'আইডি কার্ড / ব্যাচ / ভিজিটিং কার্ডের ধরন বেছে নিন',
                    })}
                  </label>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    {CATEGORY_CARDS.map((card) => {
                      const Icon = card.icon;
                      const active = category === card.id;
                      return (
                        <button
                          key={card.id}
                          type="button"
                          onClick={() => handleSelectCategory(card.id)}
                          className={`p-3 rounded-xl border text-left transition-all cursor-pointer flex items-start gap-3 ${
                            active
                              ? 'bg-amber-500/15 border-amber-400 text-white shadow-md shadow-amber-500/10'
                              : 'bg-slate-950 border-slate-800 text-slate-300 hover:border-slate-700 hover:text-white'
                          }`}
                        >
                          <div
                            className={`w-9 h-9 rounded-lg flex items-center justify-center shrink-0 ${
                              active
                                ? 'bg-amber-400 text-slate-950'
                                : 'bg-slate-900 border border-slate-800 text-amber-400'
                            }`}
                          >
                            <Icon className="w-4 h-4" />
                          </div>
                          <div className="min-w-0 flex-1">
                            <div className="font-bold text-xs flex items-center justify-between gap-1">
                              <span className="truncate">{pickText(lang, card.title)}</span>
                              {active && <Check className="w-3.5 h-3.5 text-amber-400 shrink-0" />}
                            </div>
                            <p className="text-[11px] text-slate-400 mt-0.5 leading-snug">
                              {pickText(lang, card.desc)}
                            </p>
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>
            )}

            {/* STEP 2: Size, Format, Orientation & Rotation Details */}
            {step === 2 && (
              <div className="space-y-5">
                {/* Print Size Preset */}
                <div className="space-y-2">
                  <label className="font-semibold text-slate-200 flex items-center gap-1.5">
                    <Maximize2 className="w-3.5 h-3.5 text-amber-400" />
                    <span>
                      {pickText(lang, {
                        en: 'Print Size & Format (300 DPI Standard)',
                        hi: 'प्रिंट साइज़ और फ़ॉर्मेट (300 DPI)',
                        bn: 'কার্ডের সাইজ ও ফরম্যাট (300 DPI)',
                      })}
                    </span>
                  </label>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    {SIZE_PRESETS.map((preset) => {
                      const active = sizePresetId === preset.id;
                      const dims =
                        orientation === 'portrait'
                          ? `${preset.portraitW}×${preset.portraitH} px · ${preset.mmLabelPortrait}`
                          : `${preset.landscapeW}×${preset.landscapeH} px · ${preset.mmLabelLandscape}`;
                      return (
                        <button
                          key={preset.id}
                          type="button"
                          onClick={() => setSizePresetId(preset.id)}
                          className={`p-2.5 rounded-xl border text-left transition-colors cursor-pointer ${
                            active
                              ? 'bg-amber-500/15 border-amber-400 text-amber-200 font-bold'
                              : 'bg-slate-950 border-slate-800 text-slate-300 hover:border-slate-700'
                          }`}
                        >
                          <div className="truncate">{pickText(lang, preset.label)}</div>
                          <div className="text-[10px] font-mono tabular-nums text-slate-400 mt-0.5">
                            {dims}
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Orientation Switch */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div className="space-y-1.5">
                    <label className="font-semibold text-slate-200 block">
                      {pickText(lang, {
                        en: 'Orientation / Rotation Flip',
                        hi: 'ओरिएंटेशन (सीधा / आड़ा)',
                        bn: 'অরিয়েন্টেশন (লম্বা / চওড়া)',
                      })}
                    </label>
                    <div className="grid grid-cols-2 gap-1.5 p-1 bg-slate-950 border border-slate-800 rounded-xl">
                      <button
                        type="button"
                        onClick={() => setOrientation('portrait')}
                        className={`min-h-[40px] rounded-lg font-bold transition-colors cursor-pointer ${
                          orientation === 'portrait'
                            ? 'bg-amber-400 text-slate-950'
                            : 'text-slate-400 hover:text-white'
                        }`}
                      >
                        {pickText(lang, { en: 'Portrait ↕', hi: 'खड़ा (Portrait)', bn: 'ভার্টিক্যাল ↕' })}
                      </button>
                      <button
                        type="button"
                        onClick={() => setOrientation('landscape')}
                        className={`min-h-[40px] rounded-lg font-bold transition-colors cursor-pointer ${
                          orientation === 'landscape'
                            ? 'bg-amber-400 text-slate-950'
                            : 'text-slate-400 hover:text-white'
                        }`}
                      >
                        {pickText(lang, { en: 'Landscape ↔', hi: 'आड़ा (Landscape)', bn: 'ল্যান্ডস্কেপ ↔' })}
                      </button>
                    </div>
                  </div>

                  {/* Layout Style */}
                  <div className="space-y-1.5">
                    <label className="font-semibold text-slate-200 block">
                      {pickText(lang, {
                        en: 'Card Structure Format',
                        hi: 'कार्ड लेआउट फ़ॉर्मेट',
                        bn: 'কার্ড লেআউট স্টাইল',
                      })}
                    </label>
                    <select
                      value={layoutVariant}
                      onChange={(e) => setLayoutVariant(e.target.value as LayoutVariant)}
                      className="w-full min-h-[44px] px-3 bg-slate-950 border border-slate-800 focus:border-amber-500 rounded-xl text-xs text-slate-100 cursor-pointer"
                    >
                      <option value="header-band">
                        {pickText(lang, { en: 'Top Header Band', hi: 'टॉप हेडर बैंड', bn: 'টপ হেডার ব্যান্ড' })}
                      </option>
                      <option value="side-ribbon">
                        {pickText(lang, { en: 'Left Accent Strip', hi: 'लेफ्ट एक्सेंट पट्टी', bn: 'সাইড রিবন স্ট্রিপ' })}
                      </option>
                      <option value="diagonal-split">
                        {pickText(lang, { en: 'Diagonal Modern Split', hi: 'डायगोनल मॉडर्न स्प्लिट', bn: 'ডায়াগোনাল অ্যাঙ্গেলড' })}
                      </option>
                      <option value="atm-front">
                        {pickText(lang, { en: 'ATM Smart Card Matte Grid', hi: 'ATM स्मार्ट कार्ड ग्रिड', bn: 'ATM স্মার্ট কার্ড লেআউট' })}
                      </option>
                    </select>
                  </div>
                </div>

                {/* Rotation Sliders & Geometry */}
                <div className="p-3.5 bg-slate-950 border border-slate-800 rounded-xl space-y-3.5">
                  <div className="flex items-center justify-between">
                    <span className="font-bold text-slate-200 flex items-center gap-1.5">
                      <RotateCw className="w-3.5 h-3.5 text-amber-400" />
                      <span>
                        {pickText(lang, {
                          en: 'Rotation & Corner Geometry Details',
                          hi: 'रोटेशन और कॉर्नर विवरण',
                          bn: 'রোটেশন ও কর্নার ডিটেইলস',
                        })}
                      </span>
                    </span>
                    <button
                      type="button"
                      onClick={() => {
                        setAccentRotation(0);
                        setEmblemRotation(0);
                        setPhotoRotation(0);
                      }}
                      className="text-[11px] text-amber-400 hover:underline cursor-pointer"
                    >
                      {pickText(lang, { en: 'Reset Angles', hi: 'रीसेट करें', bn: 'রিসেট' })}
                    </button>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div className="space-y-1">
                      <div className="flex justify-between text-[11px]">
                        <span className="text-slate-300">
                          {pickText(lang, { en: 'Strip / Ribbon Angle', hi: 'पट्टी रोटेशन', bn: 'রিবন / বর্ডার অ্যাঙ্গেল' })}
                        </span>
                        <span className="font-mono tabular-nums text-amber-400">{accentRotation}°</span>
                      </div>
                      <input
                        type="range"
                        min="-35"
                        max="35"
                        value={accentRotation}
                        onChange={(e) => setAccentRotation(parseInt(e.target.value, 10))}
                        className="w-full accent-amber-400"
                      />
                    </div>

                    <div className="space-y-1">
                      <div className="flex justify-between text-[11px]">
                        <span className="text-slate-300">
                          {pickText(lang, { en: 'Crest / Chip Rotation', hi: 'लोगो / चिप रोटेशन', bn: 'লোগো / চিপ রোটেশন' })}
                        </span>
                        <span className="font-mono tabular-nums text-amber-400">{emblemRotation}°</span>
                      </div>
                      <input
                        type="range"
                        min="-45"
                        max="45"
                        value={emblemRotation}
                        onChange={(e) => setEmblemRotation(parseInt(e.target.value, 10))}
                        className="w-full accent-amber-400"
                      />
                    </div>

                    <div className="space-y-1">
                      <div className="flex justify-between text-[11px]">
                        <span className="text-slate-300">
                          {pickText(lang, { en: 'Photo Tilt Rotation', hi: 'फोटो रोटेशन', bn: 'ছবির রোটেশন' })}
                        </span>
                        <span className="font-mono tabular-nums text-amber-400">{photoRotation}°</span>
                      </div>
                      <input
                        type="range"
                        min="-15"
                        max="15"
                        value={photoRotation}
                        onChange={(e) => setPhotoRotation(parseInt(e.target.value, 10))}
                        className="w-full accent-amber-400"
                      />
                    </div>

                    <div className="space-y-1">
                      <div className="flex justify-between text-[11px]">
                        <span className="text-slate-300">
                          {pickText(lang, { en: 'Card Corner Radius', hi: 'कोनों की गोलाई', bn: 'কার্ড কর্নার রাউন্ড' })}
                        </span>
                        <span className="font-mono tabular-nums text-amber-400">{cornerRadius}px</span>
                      </div>
                      <input
                        type="range"
                        min="0"
                        max="44"
                        value={cornerRadius}
                        onChange={(e) => setCornerRadius(parseInt(e.target.value, 10))}
                        className="w-full accent-amber-400"
                      />
                    </div>
                  </div>

                  {/* Photo Frame Shape + Lanyard Punch Slot */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2 border-t border-slate-800">
                    <div className="space-y-1">
                      <label className="text-[11px] text-slate-300 block">
                        {pickText(lang, { en: 'Photo Frame Shape', hi: 'फ़ोटो फ़्रेम आकार', bn: 'ছবির ফ্রেম' })}
                      </label>
                      <div className="grid grid-cols-4 gap-1">
                        {(['rounded', 'circle', 'rect', 'none'] as PhotoShape[]).map((sh) => (
                          <button
                            key={sh}
                            type="button"
                            onClick={() => setPhotoShape(sh)}
                            className={`py-1.5 rounded-lg text-[10px] font-bold border transition-colors cursor-pointer ${
                              photoShape === sh
                                ? 'bg-amber-400 text-slate-950 border-amber-400'
                                : 'bg-slate-900 border-slate-800 text-slate-400'
                            }`}
                          >
                            {sh === 'rounded' ? 'Round' : sh === 'circle' ? 'Circle' : sh === 'rect' ? 'Box' : 'Off'}
                          </button>
                        ))}
                      </div>
                    </div>

                    <label className="flex items-center justify-between p-2.5 rounded-xl bg-slate-900 border border-slate-800 cursor-pointer">
                      <span className="text-[11px] font-semibold text-slate-200">
                        {pickText(lang, {
                          en: 'Lanyard Punch Slot',
                          hi: 'लैनयार्ड होल स्लॉट',
                          bn: 'ফিতা/ল্যানিয়ার্ড স্লট',
                        })}
                      </span>
                      <input
                        type="checkbox"
                        checked={showLanyardSlot}
                        onChange={(e) => setShowLanyardSlot(e.target.checked)}
                        className="w-4 h-4 accent-amber-400 cursor-pointer"
                      />
                    </label>
                  </div>
                </div>
              </div>
            )}

            {/* STEP 3: Cardholder Info, Photo Upload, ATM Chip & QR */}
            {step === 3 && (
              <div className="space-y-4">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div className="space-y-1">
                    <label className="font-semibold text-slate-200">
                      {isAtmMode
                        ? pickText(lang, { en: 'Brand / Card Header *', hi: 'ब्रांड / कार्ड नाम *', bn: 'ব্র্যান্ড / কার্ডের নাম *' })
                        : pickText(lang, { en: 'School / College / Company *', hi: 'संस्था / कंपनी का नाम *', bn: 'স্কুল / কলেজ / অফিসের নাম *' })}
                    </label>
                    <input
                      type="text"
                      value={formData.orgName}
                      onChange={(e) => setFormData({ ...formData, orgName: e.target.value })}
                      className="w-full px-3 py-2 bg-slate-950 border border-slate-800 focus:border-amber-500 rounded-xl text-slate-100 font-semibold"
                    />
                  </div>
                  <div className="space-y-1">
                    <label className="font-semibold text-slate-200">
                      {pickText(lang, { en: 'Subtitle / Tagline', hi: 'उप-शीर्षक / विभाग', bn: 'সাবটাইটেল / ঠিকানা লাইন' })}
                    </label>
                    <input
                      type="text"
                      value={formData.orgSub}
                      onChange={(e) => setFormData({ ...formData, orgSub: e.target.value })}
                      className="w-full px-3 py-2 bg-slate-950 border border-slate-800 focus:border-amber-500 rounded-xl text-slate-100"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div className="space-y-1">
                    <label className="font-semibold text-slate-200">
                      {pickText(lang, { en: 'Person / Cardholder Name *', hi: 'व्यक्ति / कार्डधारक का नाम *', bn: 'ব্যক্তি / কার্ডহোল্ডারের নাম *' })}
                    </label>
                    <input
                      type="text"
                      value={formData.personName}
                      onChange={(e) => setFormData({ ...formData, personName: e.target.value })}
                      className="w-full px-3 py-2 bg-slate-950 border border-slate-800 focus:border-amber-500 rounded-xl text-slate-100 font-bold"
                    />
                  </div>
                  <div className="space-y-1">
                    <label className="font-semibold text-slate-200">
                      {pickText(lang, { en: 'Class / Designation / Role', hi: 'कक्षा / पद / भूमिका', bn: 'শ্রেণি / পদবি / রোল' })}
                    </label>
                    <input
                      type="text"
                      value={formData.designation}
                      onChange={(e) => setFormData({ ...formData, designation: e.target.value })}
                      className="w-full px-3 py-2 bg-slate-950 border border-slate-800 focus:border-amber-500 rounded-xl text-slate-100"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                  <div className="space-y-1">
                    <label className="font-semibold text-slate-200">
                      {isAtmMode
                        ? pickText(lang, { en: '16-Digit / Card No', hi: 'ATM / कार्ड नंबर', bn: 'ATM / কার্ড নম্বর' })
                        : pickText(lang, { en: 'ID / Roll Number', hi: 'आईडी / रोल नंबर', bn: 'আইডি / রোল নং' })}
                    </label>
                    <input
                      type="text"
                      value={formData.idNumber}
                      onChange={(e) => setFormData({ ...formData, idNumber: e.target.value })}
                      className="w-full px-3 py-2 bg-slate-950 border border-slate-800 focus:border-amber-500 rounded-xl text-slate-100 font-mono tabular-nums"
                    />
                  </div>
                  <div className="space-y-1">
                    <label className="font-semibold text-slate-200">
                      {pickText(lang, { en: 'Card Badge / Tier', hi: 'कार्ड बैज / टियर', bn: 'কার্ড ব্যাজ / ট্যাগ' })}
                    </label>
                    <input
                      type="text"
                      value={formData.badgeTag}
                      onChange={(e) => setFormData({ ...formData, badgeTag: e.target.value })}
                      className="w-full px-3 py-2 bg-slate-950 border border-slate-800 focus:border-amber-500 rounded-xl text-slate-100"
                    />
                  </div>
                  <div className="space-y-1">
                    <label className="font-semibold text-slate-200">
                      {pickText(lang, { en: 'Blood Group', hi: 'ब्लड ग्रुप', bn: 'রক্তের গ্রুপ' })}
                    </label>
                    <input
                      type="text"
                      value={formData.bloodGroup}
                      onChange={(e) => setFormData({ ...formData, bloodGroup: e.target.value })}
                      placeholder="B+ / O+"
                      className="w-full px-3 py-2 bg-slate-950 border border-slate-800 focus:border-amber-500 rounded-xl text-slate-100"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div className="space-y-1">
                    <label className="font-semibold text-slate-200">
                      {pickText(lang, { en: 'Mobile / Phone', hi: 'मोबाइल नंबर', bn: 'মোবাইল নম্বর' })}
                    </label>
                    <input
                      type="text"
                      value={formData.phone}
                      onChange={(e) => {
                        setFormData({ ...formData, phone: e.target.value });
                        if (qrContent.startsWith('tel:')) {
                          setQrContent(`tel:${e.target.value.replace(/\s+/g, '')}`);
                        }
                      }}
                      className="w-full px-3 py-2 bg-slate-950 border border-slate-800 focus:border-amber-500 rounded-xl text-slate-100 font-mono tabular-nums"
                    />
                  </div>
                  <div className="space-y-1">
                    <label className="font-semibold text-slate-200">
                      {pickText(lang, { en: 'Email / Website', hi: 'ईमेल / वेबसाइट', bn: 'ইমেইল / ওয়েবসাইট' })}
                    </label>
                    <input
                      type="text"
                      value={formData.emailOrWeb}
                      onChange={(e) => setFormData({ ...formData, emailOrWeb: e.target.value })}
                      className="w-full px-3 py-2 bg-slate-950 border border-slate-800 focus:border-amber-500 rounded-xl text-slate-100"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                  <div className="sm:col-span-2 space-y-1">
                    <label className="font-semibold text-slate-200">
                      {pickText(lang, { en: 'Campus / Office Address', hi: 'पता / शहर', bn: 'ঠিকানা' })}
                    </label>
                    <input
                      type="text"
                      value={formData.address}
                      onChange={(e) => setFormData({ ...formData, address: e.target.value })}
                      className="w-full px-3 py-2 bg-slate-950 border border-slate-800 focus:border-amber-500 rounded-xl text-slate-100"
                    />
                  </div>
                  <div className="space-y-1">
                    <label className="font-semibold text-slate-200">
                      {pickText(lang, { en: 'Valid Thru / Session', hi: 'वैधता / सत्र', bn: 'মেয়াদ (Valid Thru)' })}
                    </label>
                    <input
                      type="text"
                      value={formData.validThru}
                      onChange={(e) => setFormData({ ...formData, validThru: e.target.value })}
                      className="w-full px-3 py-2 bg-slate-950 border border-slate-800 focus:border-amber-500 rounded-xl text-slate-100 font-mono tabular-nums"
                    />
                  </div>
                </div>

                {/* Photo Upload + Crest + Smart Hardware/QR Toggles */}
                <div className="p-3.5 bg-slate-950 border border-slate-800 rounded-xl space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <label className="px-3 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 border border-slate-700 text-amber-300 font-bold flex items-center gap-2 cursor-pointer transition-colors">
                      <Upload className="w-3.5 h-3.5" />
                      <span>
                        {photoDataUrl
                          ? pickText(lang, { en: 'Change Passport Photo', hi: 'फ़ोटो बदलें', bn: 'ছবি পরিবর্তন করুন' })
                          : pickText(lang, { en: 'Upload Passport Photo', hi: 'पासपोर्ट फ़ोटो अपलोड करें', bn: 'পাসপোর্ট ছবি আপলোড করুন' })}
                      </span>
                      <input type="file" accept="image/*" onChange={handlePhotoUpload} className="hidden" />
                    </label>

                    {photoDataUrl && (
                      <button
                        type="button"
                        onClick={() => setPhotoDataUrl('')}
                        className="px-2.5 py-1.5 rounded-lg bg-rose-500/10 text-rose-300 border border-rose-500/30 flex items-center gap-1 cursor-pointer"
                      >
                        <Trash2 className="w-3 h-3" />
                        <span>Remove Photo</span>
                      </button>
                    )}

                    <select
                      value={motifKey}
                      onChange={(e) => setMotifKey(e.target.value)}
                      className="px-2.5 py-2 bg-slate-900 border border-slate-800 rounded-xl text-xs text-slate-200 cursor-pointer"
                    >
                      {Object.values(INDIC_MOTIFS).map((m) => (
                        <option key={m.key} value={m.key}>
                          {lang === 'hi' ? m.nameHindi : lang === 'bn' ? m.nameBengali : m.name}
                        </option>
                      ))}
                    </select>
                  </div>

                  {/* Feature Toggles: EMV Chip, NFC Wave, Barcode, QR Code */}
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 pt-2 border-t border-slate-800">
                    <label className="flex items-center gap-2 p-2 rounded-lg bg-slate-900 border border-slate-800 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={includeEmvChip}
                        onChange={(e) => setIncludeEmvChip(e.target.checked)}
                        className="accent-amber-400"
                      />
                      <span className="text-[11px] font-semibold text-slate-200">EMV Chip</span>
                    </label>
                    <label className="flex items-center gap-2 p-2 rounded-lg bg-slate-900 border border-slate-800 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={includeNfc}
                        onChange={(e) => setIncludeNfc(e.target.checked)}
                        className="accent-amber-400"
                      />
                      <span className="text-[11px] font-semibold text-slate-200">NFC Icon</span>
                    </label>
                    <label className="flex items-center gap-2 p-2 rounded-lg bg-slate-900 border border-slate-800 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={includeBarcode}
                        onChange={(e) => setIncludeBarcode(e.target.checked)}
                        className="accent-amber-400"
                      />
                      <span className="text-[11px] font-semibold text-slate-200">Barcode</span>
                    </label>
                    <label className="flex items-center gap-2 p-2 rounded-lg bg-slate-900 border border-slate-800 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={includeQr}
                        onChange={(e) => setIncludeQr(e.target.checked)}
                        className="accent-amber-400"
                      />
                      <span className="text-[11px] font-semibold text-slate-200 flex items-center gap-1">
                        <QrCode className="w-3 h-3 text-amber-400" />
                        QR Code
                      </span>
                    </label>
                  </div>

                  {includeQr && (
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 pt-1">
                      <input
                        type="text"
                        value={qrContent}
                        onChange={(e) => setQrContent(e.target.value)}
                        placeholder="tel:+919830012345 or upi://pay?pa=..."
                        className="px-2.5 py-1.5 bg-slate-900 border border-slate-800 rounded-lg text-[11px] text-slate-200 font-mono"
                      />
                      <input
                        type="text"
                        value={qrLabel}
                        onChange={(e) => setQrLabel(e.target.value)}
                        placeholder="SCAN CARD"
                        className="px-2.5 py-1.5 bg-slate-900 border border-slate-800 rounded-lg text-[11px] text-slate-200"
                      />
                    </div>
                  )}
                </div>
              </div>
            )}

            {/* STEP 4: Color Themes & Metallic Surface */}
            {step === 4 && (
              <div className="space-y-4">
                <div className="space-y-2">
                  <label className="font-semibold text-slate-200 flex items-center gap-1.5">
                    <Palette className="w-3.5 h-3.5 text-amber-400" />
                    <span>
                      {pickText(lang, {
                        en: 'Curated Card Colors & Metallic Finishes',
                        hi: 'कार्ड कलर थीम व मेटैलिक फ़िनिश',
                        bn: 'কার্ড কালার প্যালেট ও মেটালিক ফিনিশ',
                      })}
                    </span>
                  </label>
                  <div className="grid grid-cols-2 gap-2">
                    {COLOR_SCHEMES.map((s) => {
                      const active = !useCustomColors && schemeId === s.id;
                      return (
                        <button
                          key={s.id}
                          type="button"
                          onClick={() => {
                            setUseCustomColors(false);
                            setSchemeId(s.id);
                          }}
                          className={`p-2.5 rounded-xl border text-left transition-all flex items-center gap-2.5 cursor-pointer ${
                            active
                              ? 'bg-amber-500/15 border-amber-400 text-amber-200 font-bold'
                              : 'bg-slate-950 border-slate-800 text-slate-300 hover:border-slate-700'
                          }`}
                        >
                          <div
                            className="w-8 h-8 rounded-lg border border-white/15 shrink-0 flex items-center justify-center"
                            style={{ background: s.bgGradient }}
                          >
                            <span
                              className="w-3 h-3 rounded-full"
                              style={{ backgroundColor: s.accentColor }}
                            />
                          </div>
                          <span className="truncate text-[11px]">{pickText(lang, s.name)}</span>
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Custom Color Override */}
                <div className="p-3.5 bg-slate-950 border border-slate-800 rounded-xl space-y-3">
                  <label className="flex items-center justify-between cursor-pointer">
                    <span className="font-bold text-slate-200 flex items-center gap-1.5">
                      <Sliders className="w-3.5 h-3.5 text-amber-400" />
                      <span>
                        {pickText(lang, {
                          en: 'Use Custom Brand Colors',
                          hi: 'कस्टम ब्रांड कलर चुनें',
                          bn: 'নিজে রঙ বেছে নিন (Custom Colors)',
                        })}
                      </span>
                    </span>
                    <input
                      type="checkbox"
                      checked={useCustomColors}
                      onChange={(e) => setUseCustomColors(e.target.checked)}
                      className="w-4 h-4 accent-amber-400 cursor-pointer"
                    />
                  </label>

                  {useCustomColors && (
                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 pt-2 border-t border-slate-800">
                      <label className="flex flex-col gap-1 text-[11px] text-slate-300">
                        <span>Surface</span>
                        <input
                          type="color"
                          value={customSurface}
                          onChange={(e) => setCustomSurface(e.target.value)}
                          className="w-full h-8 rounded cursor-pointer border border-slate-700 bg-transparent"
                        />
                      </label>
                      <label className="flex flex-col gap-1 text-[11px] text-slate-300">
                        <span>Header / Band</span>
                        <input
                          type="color"
                          value={customHeader}
                          onChange={(e) => setCustomHeader(e.target.value)}
                          className="w-full h-8 rounded cursor-pointer border border-slate-700 bg-transparent"
                        />
                      </label>
                      <label className="flex flex-col gap-1 text-[11px] text-slate-300">
                        <span>Accent / Chip</span>
                        <input
                          type="color"
                          value={customAccent}
                          onChange={(e) => setCustomAccent(e.target.value)}
                          className="w-full h-8 rounded cursor-pointer border border-slate-700 bg-transparent"
                        />
                      </label>
                      <label className="flex flex-col gap-1 text-[11px] text-slate-300">
                        <span>Text Color</span>
                        <input
                          type="color"
                          value={customText}
                          onChange={(e) => setCustomText(e.target.value)}
                          className="w-full h-8 rounded cursor-pointer border border-slate-700 bg-transparent"
                        />
                      </label>
                    </div>
                  )}
                </div>
              </div>
            )}
          </div>

          {/* Right Live SVG Card Preview + Telemetry */}
          <div className="lg:col-span-5 bg-slate-950/70 p-4 sm:p-5 flex flex-col items-center justify-between gap-3 overflow-y-auto">
            <div className="w-full flex items-center justify-between text-[11px] text-slate-400">
              <span className="font-bold uppercase tracking-wider text-amber-400">
                {pickText(lang, {
                  en: 'Live Card Preview',
                  hi: 'लाइव कार्ड प्रीव्यू',
                  bn: 'লাইভ কার্ড প্রিভিউ',
                })}
              </span>
              <span className="font-mono tabular-nums text-slate-300">
                {cardWidth}×{cardHeight}px · {mmDimension}
              </span>
            </div>

            {/* Proportional Live SVG Frame */}
            <div className="w-full flex-1 flex items-center justify-center min-h-[230px]">
              <div
                className="w-full flex items-center justify-center"
                style={{
                  maxWidth: orientation === 'portrait' ? '250px' : '380px',
                }}
              >
                <svg
                  viewBox={`0 0 ${generatedProject.width} ${generatedProject.height}`}
                  className="w-full h-auto shadow-2xl ring-1 ring-white/10"
                  style={{ borderRadius: `${Math.min(cornerRadius, 24)}px` }}
                >
                  <defs>
                    {previewGradientDef && (
                      <linearGradient
                        id="wizard-icard-bg-grad"
                        x1={previewGradientDef.x1}
                        y1={previewGradientDef.y1}
                        x2={previewGradientDef.x2}
                        y2={previewGradientDef.y2}
                      >
                        {previewGradientDef.stops.map((stop, idx) => (
                          <stop key={idx} offset={stop.offset} stopColor={stop.color} />
                        ))}
                      </linearGradient>
                    )}
                  </defs>

                  {generatedProject.background.type === 'gradient' ? (
                    <rect
                      x="0"
                      y="0"
                      width={generatedProject.width}
                      height={generatedProject.height}
                      fill={previewGradientDef ? 'url(#wizard-icard-bg-grad)' : '#0F172A'}
                    />
                  ) : (
                    <rect
                      x="0"
                      y="0"
                      width={generatedProject.width}
                      height={generatedProject.height}
                      fill={generatedProject.background.color || '#F8FAFC'}
                    />
                  )}

                  {generatedProject.layers.map((layer) => {
                    const rotX = layer.type === 'text' ? layer.x : layer.x + (layer.width || 0) / 2;
                    const rotY = layer.type === 'text' ? layer.y : layer.y + (layer.height || 0) / 2;

                    return (
                      <g
                        key={layer.id}
                        transform={`rotate(${layer.rotation || 0} ${rotX} ${rotY})`}
                        opacity={layer.opacity ?? 1}
                      >
                        {layer.type === 'shape' &&
                          ((layer as ShapeLayer).shapeType === 'circle' ? (
                            <circle
                              cx={layer.x + layer.width / 2}
                              cy={layer.y + layer.height / 2}
                              r={Math.min(layer.width, layer.height) / 2}
                              fill={(layer as ShapeLayer).fillColor}
                              stroke={(layer as ShapeLayer).strokeColor}
                              strokeWidth={(layer as ShapeLayer).strokeWidth || 0}
                            />
                          ) : (
                            <rect
                              x={layer.x}
                              y={layer.y}
                              width={layer.width}
                              height={layer.height}
                              rx={(layer as ShapeLayer).borderRadius || 0}
                              fill={(layer as ShapeLayer).fillColor}
                              stroke={(layer as ShapeLayer).strokeColor}
                              strokeWidth={(layer as ShapeLayer).strokeWidth || 0}
                            />
                          ))}

                        {layer.type === 'motif' && (() => {
                          const ml = layer as MotifLayer;
                          const def = INDIC_MOTIFS[ml.motifKey];
                          if (!def) return null;
                          return (
                            <svg
                              x={ml.x}
                              y={ml.y}
                              width={ml.width}
                              height={ml.height}
                              viewBox={def.viewBox}
                            >
                              {def.render(ml.fillColor, ml.strokeColor, ml.strokeWidth)}
                            </svg>
                          );
                        })()}

                        {layer.type === 'image' && (() => {
                          const il = layer as ImageLayer;
                          const clipId = `prev-clip-${il.id}`;
                          return (
                            <g>
                              {il.clipShape && il.clipShape !== 'rect' && (
                                <defs>
                                  <clipPath id={clipId}>
                                    {il.clipShape === 'circle' ? (
                                      <circle
                                        cx={il.x + il.width / 2}
                                        cy={il.y + il.height / 2}
                                        r={Math.min(il.width, il.height) / 2}
                                      />
                                    ) : (
                                      <rect
                                        x={il.x}
                                        y={il.y}
                                        width={il.width}
                                        height={il.height}
                                        rx={il.borderRadius ?? 18}
                                      />
                                    )}
                                  </clipPath>
                                </defs>
                              )}
                              <image
                                href={il.src}
                                x={il.x}
                                y={il.y}
                                width={il.width}
                                height={il.height}
                                preserveAspectRatio="xMidYMid slice"
                                clipPath={
                                  il.clipShape && il.clipShape !== 'rect' ? `url(#${clipId})` : undefined
                                }
                              />
                            </g>
                          );
                        })()}

                        {layer.type === 'qrcode' && (() => {
                          const ql = layer as QrCodeLayer;
                          const qrSvg = generateQrSvgPath(ql.content || 'https://mprdegine.pages.dev', 'Q');
                          const hasB = Boolean(ql.badgeLabel?.trim());
                          const bH = hasB ? Math.round(ql.height * 0.18) : 0;
                          const pad = Math.max(Math.round(ql.width * 0.06), 8);
                          const qrS = Math.max(Math.min(ql.width - pad * 2, ql.height - pad * 2 - bH), 20);
                          const scale = qrS / (qrSvg.size || 25);
                          return (
                            <g>
                              <rect
                                x={ql.x}
                                y={ql.y}
                                width={ql.width}
                                height={ql.height}
                                rx={8}
                                fill={ql.bgColor || '#FFFFFF'}
                              />
                              <g transform={`translate(${ql.x + (ql.width - qrS) / 2}, ${ql.y + pad}) scale(${scale})`}>
                                <path d={qrSvg.pathData} fill={ql.fgColor || '#0F172A'} />
                              </g>
                              {hasB && (
                                <text
                                  x={ql.x + ql.width / 2}
                                  y={ql.y + ql.height - bH / 2 - 2}
                                  textAnchor="middle"
                                  dominantBaseline="middle"
                                  fontFamily="Outfit, sans-serif"
                                  fontWeight="700"
                                  fontSize={Math.max(Math.round(bH * 0.5), 10)}
                                  fill="#0F172A"
                                >
                                  {ql.badgeLabel}
                                </text>
                              )}
                            </g>
                          );
                        })()}

                        {layer.type === 'text' && (() => {
                          const tl = layer as TextLayer;
                          const anchor =
                            tl.textAlign === 'center' ? 'middle' : tl.textAlign === 'right' ? 'end' : 'start';
                          const estW = Math.max((tl.text || '').length * (tl.fontSize * 0.58), 80);
                          const estH = tl.fontSize * (tl.lineHeight || 1.2);
                          const padX = tl.bgBadgePaddingX ?? 20;
                          const padY = tl.bgBadgePaddingY ?? 6;
                          const boxW = estW + padX * 2;
                          const boxH = estH + padY * 2;
                          const bx =
                            anchor === 'middle' ? tl.x - boxW / 2 : anchor === 'end' ? tl.x - boxW : tl.x;
                          return (
                            <g>
                              {tl.hasBgBadge && (
                                <rect
                                  x={bx}
                                  y={tl.y - boxH / 2}
                                  width={boxW}
                                  height={boxH}
                                  rx={tl.bgBadgeRadius ?? 10}
                                  fill={tl.bgBadgeColor || '#FACC15'}
                                />
                              )}
                              <text
                                x={tl.x}
                                y={tl.y}
                                textAnchor={anchor}
                                dominantBaseline="central"
                                fontFamily={tl.fontFamily}
                                fontSize={tl.fontSize}
                                fontWeight={tl.fontWeight}
                                fill={tl.color}
                                letterSpacing={`${tl.letterSpacing || 0}px`}
                              >
                                {tl.text}
                              </text>
                            </g>
                          );
                        })()}
                      </g>
                    );
                  })}
                </svg>
              </div>
            </div>

            {/* Summary Specs Line */}
            <div className="w-full p-2.5 rounded-xl bg-slate-900 border border-slate-800 flex items-center justify-between text-[11px] text-slate-400">
              <span>
                {pickText(lang, {
                  en: `${generatedProject.layers.length} editable SVG layers`,
                  hi: `${generatedProject.layers.length} एडिटेबल लेयर्स`,
                  bn: `${generatedProject.layers.length}টি এডিটেবল লেয়ার`,
                })}
              </span>
              <span className="font-mono tabular-nums text-emerald-400 font-semibold">
                {orientation.toUpperCase()} · {cornerRadius}px R
              </span>
            </div>
          </div>
        </div>

        {/* Footer Controls */}
        <div className="flex items-center justify-between px-4 sm:px-6 py-3.5 border-t border-slate-800 bg-slate-950/90 gap-2">
          <div className="flex items-center gap-2">
            {step > 1 && (
              <button
                type="button"
                onClick={() => setStep((s) => (s > 1 ? ((s - 1) as 1 | 2 | 3 | 4) : s))}
                className="min-h-[40px] px-3.5 bg-slate-800 hover:bg-slate-700 text-slate-200 rounded-xl text-xs font-bold flex items-center gap-1 cursor-pointer transition-colors"
              >
                <ChevronLeft className="w-4 h-4" />
                <span>{pickText(lang, { en: 'Back', hi: 'पीछे', bn: 'আগের ধাপ' })}</span>
              </button>
            )}
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onClose}
              className="min-h-[40px] px-3.5 hover:bg-slate-800 text-slate-400 hover:text-white rounded-xl text-xs font-medium cursor-pointer transition-colors hidden sm:inline-flex items-center"
            >
              {t(UI_TRANSLATIONS.common.cancel)}
            </button>

            {step < 4 && (
              <button
                type="button"
                onClick={() => setStep((s) => (s < 4 ? ((s + 1) as 1 | 2 | 3 | 4) : s))}
                className="min-h-[40px] px-4 bg-slate-800 hover:bg-slate-700 border border-slate-700 text-white rounded-xl text-xs font-bold flex items-center gap-1 cursor-pointer transition-colors"
              >
                <span>{pickText(lang, { en: 'Next Step', hi: 'अगला स्टेप', bn: 'পরবর্তী ধাপ' })}</span>
                <ChevronRight className="w-4 h-4 text-amber-400" />
              </button>
            )}

            <button
              type="button"
              onClick={handleApplyToCanvas}
              className="min-h-[40px] px-4 sm:px-5 bg-gradient-to-r from-amber-400 to-amber-500 hover:from-amber-300 hover:to-amber-400 text-slate-950 rounded-xl text-xs font-extrabold transition-all shadow-md shadow-amber-500/20 flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
            >
              <Check className="w-4 h-4 text-slate-950" />
              <span>
                {pickText(lang, {
                  en: 'Create & Edit on Canvas',
                  hi: 'कार्ड बनाएँ और एडिट करें',
                  bn: 'কার্ড তৈরি করুন',
                })}
              </span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
