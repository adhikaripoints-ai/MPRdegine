import {
  PrintDesignCategory,
  PrintDesignTemplate,
  PrintPatternStyle,
  PrintProduct,
} from '../types/print';

export const PRINT_PRODUCTS: PrintProduct[] = [
  {
    id: 'classic-tee',
    type: 'tshirt',
    name: {
      en: 'Custom T-Shirt (Front & Back)',
      hi: 'कस्टम टी-शर्ट (फ्रंट व बैक प्रिंट)',
      bn: 'কাস্টম টি-শার্ট (ফ্রন্ট ও ব্যাক প্রিন্ট)',
    },
    subtitle: {
      en: '220 GSM Combed Cotton · Dual-Side DTF',
      hi: '220 GSM कॉम्बेड कॉटन · दोनों तरफ़ प्रिंट',
      bn: '২২০ GSM পিওর কটন · সামনে ও পেছনে প্রিন্ট',
    },
    basePriceInr: 399,
    extraSidePriceInr: 99,
    supportsBackPrint: true,
    frontLabel: { en: 'Front Chest', hi: 'फ्रंट साइड', bn: 'সামনের দিক (Front)' },
    backLabel: { en: 'Back Print', hi: 'बैक साइड', bn: 'পেছনের দিক (Back)' },
    materialSpec: {
      en: '100% Bio-washed combed cotton, pre-shrunk, breathable summer fit.',
      hi: '100% बायो-वॉश कॉम्बेड कॉटन, प्री-श्रंक और आरामदायक फिट।',
      bn: '১০০% বায়ো-ওয়াশড কটন, রঙ পাকা এবং আরামদায়ক ফিট।',
    },
    printMethod: 'HD DTF & Screen Print',
    sizes: ['XS', 'S', 'M', 'L', 'XL', 'XXL', '3XL', '4XL'],
    finishes: ['Matte Soft-Touch Print', 'Puff 3D Ink', 'Metallic Foil Accent'],
    colors: [
      { id: 'black', name: 'Jet Black', hex: '#141821', secondaryHex: '#0b0e14', isDark: true },
      { id: 'white', name: 'Cloud White', hex: '#F4F6FA', secondaryHex: '#DCE2EC', isDark: false },
      { id: 'navy', name: 'Royal Navy', hex: '#1B2D52', secondaryHex: '#101D38', isDark: true },
      { id: 'crimson', name: 'Crimson Red', hex: '#9E1C28', secondaryHex: '#6F101A', isDark: true },
      { id: 'forest', name: 'Forest Olive', hex: '#1F4635', secondaryHex: '#122B20', isDark: true },
      { id: 'mustard', name: 'Haldi Mustard', hex: '#D98A1A', secondaryHex: '#A76509', isDark: false },
      { id: 'lavender', name: 'Lilac Mist', hex: '#C6B7E2', secondaryHex: '#9C8AC2', isDark: false },
    ],
    frontArea: { xPct: 33, yPct: 26, wPct: 34, hPct: 44, borderRadiusPx: 6 },
    backArea: { xPct: 31, yPct: 22, wPct: 38, hPct: 50, borderRadiusPx: 6 },
  },
  {
    id: 'custom-mug',
    type: 'mug',
    name: {
      en: 'Custom Photo & Quote Mug',
      hi: 'कस्टम फोटो व कोट मग प्रिंट',
      bn: 'কাস্টম ফটো ও ডিজাইন মগ প্রিন্ট',
    },
    subtitle: {
      en: '11oz Glossy Ceramic & Magic Mug · Full Wrap',
      hi: '11oz सिरेमिक व मैजिक मग · फुल रैप प्रिंट',
      bn: '১১ আউন্স সিরামিক ও ম্যাজিক মগ · ফুল র‍্যাপ',
    },
    basePriceInr: 249,
    extraSidePriceInr: 49,
    supportsBackPrint: true,
    frontLabel: { en: 'Front View', hi: 'फ्रंट व्यू', bn: 'সামনের অংশ' },
    backLabel: { en: 'Back Wrap View', hi: 'बैक रैप व्यू', bn: 'পেছনের অংশ (Wrap)' },
    materialSpec: {
      en: 'AAA-grade sublimation ceramic, microwave & dishwasher safe.',
      hi: 'AAA ग्रेड सब्लिमेशन सिरेमिक, माइक्रोवेव और डिशवॉशर सुरक्षित।',
      bn: 'AAA গ্রেড সাব্লিমেশন সিরামিক, গরম চা-কফি ও ওয়াশ-সেফ।',
    },
    printMethod: '360° HD Sublimation',
    sizes: ['Classic 330ml (11oz)', 'Large 450ml (15oz)', 'Magic Color-Changing', 'Heart Handle 330ml', 'Steel Travel Mug'],
    finishes: ['High Gloss Ceramic', 'Heat-Reveal Magic Coat'],
    colors: [
      { id: 'ceramic-white', name: 'Ceramic White', hex: '#F8FAFC', secondaryHex: '#CBD5E1', isDark: false },
      { id: 'magic-black', name: 'Magic Black', hex: '#18181B', secondaryHex: '#09090B', isDark: true },
      { id: 'cobalt-rim', name: 'Cobalt Rim', hex: '#EEF2FF', secondaryHex: '#2563EB', isDark: false },
      { id: 'rose-rim', name: 'Rose Blush', hex: '#FFF1F2', secondaryHex: '#E11D48', isDark: false },
      { id: 'amber-rim', name: 'Warm Amber', hex: '#FEF3C7', secondaryHex: '#D97706', isDark: false },
    ],
    frontArea: { xPct: 31, yPct: 33, wPct: 36, hPct: 39, borderRadiusPx: 6 },
    backArea: { xPct: 31, yPct: 33, wPct: 36, hPct: 39, borderRadiusPx: 6 },
  },
  {
    id: 'phone-cover',
    type: 'phone_cover',
    name: {
      en: 'Phone Back Cover Printing',
      hi: 'फ़ोन बैक कवर प्रिंटिंग',
      bn: 'ফোনের ব্যাক কভার প্রিন্টিং',
    },
    subtitle: {
      en: 'Tempered Glass · Matte Hard · Shockproof TPU',
      hi: 'टेम्पर्ड ग्लास · मैट हार्ड · शॉकप्रूफ TPU',
      bn: 'টেম্পার্ড গ্লাস · ম্যাট হার্ড · সফট TPU',
    },
    basePriceInr: 299,
    extraSidePriceInr: 49,
    supportsBackPrint: true,
    frontLabel: { en: 'Outer Back Cover', hi: 'आउटर बैक कवर', bn: 'বাইরের ব্যাক কভার' },
    backLabel: { en: 'Inner Card / Flip Side', hi: 'इनर साइड नोट', bn: 'ভেতরের দিক (Inner)' },
    materialSpec: {
      en: 'Precision camera cutout, raised screen lip, scratch-resistant UV ink.',
      hi: 'सटीक कैमरा कटआउट, स्क्रैच-रेसिस्टेंट UV इंक व मज़बूत ग्रिप।',
      bn: 'ক্যামেরা কাটআউটসহ পারফেক্ট ফিট ও স্ক্র্যাচ-প্রুফ UV প্রিন্ট।',
    },
    printMethod: '3D UV Vacuum Print',
    models: [
      'iPhone 16 Pro / 16',
      'iPhone 15 / 15 Pro',
      'iPhone 14 / 13',
      'Samsung Galaxy S24 Ultra',
      'Samsung Galaxy A55 / M35',
      'Redmi Note 13 Pro 5G',
      'OnePlus 12R / Nord CE 4',
      'Vivo V30 / T3 5G',
      'Realme Narzo 70 / P1',
      'Custom Model (Add in Order)',
    ],
    finishes: ['Glossy Tempered Glass', 'Matte Hard Polycarbonate', 'Clear Edge Soft TPU'],
    colors: [
      { id: 'obsidian', name: 'Obsidian Matte', hex: '#141720', secondaryHex: '#0B0D12', isDark: true },
      { id: 'frost-white', name: 'Frost White', hex: '#F1F5F9', secondaryHex: '#CBD5E1', isDark: false },
      { id: 'midnight-blue', name: 'Midnight Blue', hex: '#172554', secondaryHex: '#0F172A', isDark: true },
      { id: 'wine-rose', name: 'Burgundy Wine', hex: '#6D1433', secondaryHex: '#430A1E', isDark: true },
      { id: 'emerald', name: 'Deep Emerald', hex: '#064E3B', secondaryHex: '#022C22', isDark: true },
      { id: 'sand-gold', name: 'Champagne Sand', hex: '#E7D5BA', secondaryHex: '#C2A882', isDark: false },
    ],
    frontArea: { xPct: 33, yPct: 32, wPct: 34, hPct: 51, borderRadiusPx: 14 },
    backArea: { xPct: 33, yPct: 24, wPct: 34, hPct: 58, borderRadiusPx: 14 },
  },
  {
    id: 'winter-hoodie',
    type: 'hoodie',
    name: {
      en: 'Pullover Hoodie (Front & Back)',
      hi: 'प्रीमियम हुडी (फ्रंट व बैक)',
      bn: 'প্রিমিয়াম হুডি (ফ্রন্ট ও ব্যাক)',
    },
    subtitle: {
      en: '380 GSM Brushed Fleece · Dual Print',
      hi: '380 GSM विंटर फ्लीस · दोनों तरफ़ प्रिंट',
      bn: '৩৮০ GSM ফ্লিস · সামনে ও পেছনে প্রিন্ট',
    },
    basePriceInr: 799,
    extraSidePriceInr: 129,
    supportsBackPrint: true,
    frontLabel: { en: 'Front Chest', hi: 'फ्रंट चेस्ट', bn: 'সামনের অংশ' },
    backLabel: { en: 'Full Back', hi: 'फुल बैक', bn: 'পেছনের অংশ' },
    materialSpec: {
      en: 'Super-soft fleece lining, double-stitched hood & kangaroo pocket.',
      hi: 'सॉफ्ट विंटर फ्लीस, डबल-स्टिच्ड हुड और कंगारू पॉकेट।',
      bn: 'নরম ফ্লিস কাপড়, ডাবল-স্টিচ হুড এবং ক্যাঙ্গারু পকেট।',
    },
    printMethod: 'HD DTF + Puff Ink',
    sizes: ['XS', 'S', 'M', 'L', 'XL', 'XXL', '3XL'],
    finishes: ['Classic DTF Matte', 'Raised 3D Puff'],
    colors: [
      { id: 'charcoal', name: 'Charcoal Black', hex: '#181B24', secondaryHex: '#0E1016', isDark: true },
      { id: 'heather-grey', name: 'Heather Ash', hex: '#CBD5E1', secondaryHex: '#94A3B8', isDark: false },
      { id: 'maroon', name: 'Maroon Flame', hex: '#7F1D1D', secondaryHex: '#450A0A', isDark: true },
      { id: 'sage', name: 'Sage Pine', hex: '#2F483E', secondaryHex: '#1D2F28', isDark: true },
    ],
    frontArea: { xPct: 34, yPct: 31, wPct: 32, hPct: 26, borderRadiusPx: 6 },
    backArea: { xPct: 32, yPct: 25, wPct: 36, hPct: 44, borderRadiusPx: 6 },
  },
  {
    id: 'tote-bag',
    type: 'tote_bag',
    name: {
      en: 'Canvas Tote Bag',
      hi: 'कैनवास टोट बैग प्रिंट',
      bn: 'ক্যানভাস টোট ব্যাগ প্রিন্ট',
    },
    subtitle: {
      en: '12oz Heavy Eco Cotton · Dual Side',
      hi: '12oz हैवी कॉटन कैनवास · इको-फ्रेंडली',
      bn: '১২ আউন্স হেভি ক্যানভাস · ফ্রন্ট ও ব্যাক',
    },
    basePriceInr: 229,
    extraSidePriceInr: 59,
    supportsBackPrint: true,
    frontLabel: { en: 'Front Face', hi: 'फ्रंट साइड', bn: 'সামনের দিক' },
    backLabel: { en: 'Back Face', hi: 'बैक साइड', bn: 'পেছনের দিক' },
    materialSpec: {
      en: 'Reinforced shoulder straps, holds up to 10kg books & groceries.',
      hi: 'मज़बूत हैंडल स्टिचिंग, कॉलेज और शॉपिंग के लिए बेस्ट।',
      bn: 'মজবুত হ্যান্ডেল, কলেজ ও শপিংয়ের জন্য টেকসই ক্যানভাস।',
    },
    printMethod: 'Eco DTF Print',
    sizes: ['Compact 12×14"', 'Standard 14×16"', 'Wide Zippered 16×18"'],
    finishes: ['Natural Matte Print'],
    colors: [
      { id: 'natural-canvas', name: 'Natural Cream', hex: '#F3ECD8', secondaryHex: '#D8CCB0', isDark: false },
      { id: 'jet-canvas', name: 'Obsidian Canvas', hex: '#171920', secondaryHex: '#0D0E13', isDark: true },
      { id: 'olive-canvas', name: 'Military Olive', hex: '#3B4D36', secondaryHex: '#253322', isDark: true },
    ],
    frontArea: { xPct: 31, yPct: 38, wPct: 38, hPct: 40, borderRadiusPx: 6 },
    backArea: { xPct: 31, yPct: 38, wPct: 38, hPct: 40, borderRadiusPx: 6 },
  },
  {
    id: 'gift-cushion',
    type: 'cushion',
    name: {
      en: 'Photo Cushion / Pillow (16×16")',
      hi: 'कस्टम फोटो कुशन / तकिया',
      bn: 'কাস্টম ফটো কুশন / বালিশ',
    },
    subtitle: {
      en: 'Satin Velvet + Filler · Couple & Gift Special',
      hi: 'सैटिन वेलवेट + फाइबर पिलो · गिफ्ट स्पेशल',
      bn: 'সাটিন ভেলভেট + বালিশসহ · গিফট স্পেশাল',
    },
    basePriceInr: 349,
    extraSidePriceInr: 79,
    supportsBackPrint: true,
    frontLabel: { en: 'Front Side', hi: 'फ्रंट साइड', bn: 'সামনের দিক' },
    backLabel: { en: 'Back Side', hi: 'बैक साइड', bn: 'পেছনের দিক' },
    materialSpec: {
      en: 'Hidden zipper velvet cover with ultra-soft micro-fiber cushion filler.',
      hi: 'सॉफ्ट वेलवेट कवर व माइक्रो-फ़ाइबर पिलो फ़िलर के साथ।',
      bn: 'নরম ভেলভেট কভার ও তুলতুলে মাইক্রো-ফাইবার ফিলারসহ।',
    },
    printMethod: 'HD Fabric Sublimation',
    sizes: ['Compact 12×12"', 'Square 16×16" (With Filler)', 'Large 20×20"', 'Heart Shape 15×15"'],
    finishes: ['Soft Satin Print', 'Sequin Magic Reveal'],
    colors: [
      { id: 'pearl', name: 'Pearl White', hex: '#F8FAFC', secondaryHex: '#E2E8F0', isDark: false },
      { id: 'velvet-red', name: 'Valentine Red', hex: '#B91C1C', secondaryHex: '#7F1D1D', isDark: true },
      { id: 'velvet-black', name: 'Velvet Onyx', hex: '#18181B', secondaryHex: '#09090B', isDark: true },
    ],
    frontArea: { xPct: 26, yPct: 24, wPct: 48, hPct: 48, borderRadiusPx: 14 },
    backArea: { xPct: 26, yPct: 24, wPct: 48, hPct: 48, borderRadiusPx: 14 },
  },
  {
    id: 'trucker-cap',
    type: 'cap',
    name: {
      en: 'Custom Baseball / Logo Cap',
      hi: 'कस्टम लोगो व टेक्स्ट कैप',
      bn: 'কাস্টম লোগো ও টেক্সট ক্যাপ',
    },
    subtitle: {
      en: 'Adjustable Cotton Twill · Crisp Front Patch',
      hi: 'एडजस्टेबल कॉटन ट्विल · फ्रंट लोगो पैच',
      bn: 'অ্যাডজাস্টেবল কটন ক্যাপ · ফ্রন্ট প্রিন্ট',
    },
    basePriceInr: 219,
    extraSidePriceInr: 0,
    supportsBackPrint: false,
    frontLabel: { en: 'Front Crown', hi: 'फ्रंट पैनल', bn: 'সামনের প্যানেল' },
    backLabel: { en: 'Front Crown', hi: 'फ्रंट पैनल', bn: 'সামনের প্যানেল' },
    materialSpec: {
      en: '6-panel brushed cotton twill with metal buckle strap.',
      hi: '6-पैनल कॉटन ट्विल व मेटल बकल स्ट्रैप।',
      bn: '৬-প্যানেল ব্রাশড কটন ও অ্যাডজাস্টেবল মেটাল বকল।',
    },
    printMethod: '3D Vinyl & Embroidery Look',
    sizes: ['Kids / Youth', 'Free Size (Adjustable)', 'XL Deep Crown'],
    finishes: ['Crisp Matte Patch'],
    colors: [
      { id: 'cap-black', name: 'Pitch Black', hex: '#111827', secondaryHex: '#030712', isDark: true },
      { id: 'cap-navy', name: 'Navy Blue', hex: '#1E3A8A', secondaryHex: '#172554', isDark: true },
      { id: 'cap-white', name: 'Pure White', hex: '#F8FAFC', secondaryHex: '#CBD5E1', isDark: false },
      { id: 'cap-red', name: 'Sport Red', hex: '#DC2626', secondaryHex: '#991B1B', isDark: true },
    ],
    frontArea: { xPct: 34, yPct: 28, wPct: 32, hPct: 24, borderRadiusPx: 8 },
    backArea: { xPct: 34, yPct: 28, wPct: 32, hPct: 24, borderRadiusPx: 8 },
  },
];

function svgToDataUrl(svg: string): string {
  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg.trim())}`;
}

interface PaletteSpec {
  primary: string;
  secondary: string;
  accent: string;
  bgDark: string;
}

const DESIGN_PALETTES: PaletteSpec[] = [
  { primary: '#F59E0B', secondary: '#F43F5E', accent: '#FEF3C7', bgDark: '#0F172A' },
  { primary: '#38BDF8', secondary: '#818CF8', accent: '#E0F2FE', bgDark: '#090D16' },
  { primary: '#10B981', secondary: '#FBBF24', accent: '#ECFDF5', bgDark: '#062019' },
  { primary: '#FB7185', secondary: '#C084FC', accent: '#FFF1F2', bgDark: '#1F0B19' },
  { primary: '#F97316', secondary: '#EAB308', accent: '#FFF7ED', bgDark: '#1C1108' },
  { primary: '#22D3EE', secondary: '#2DD4BF', accent: '#ECFEFF', bgDark: '#081C24' },
  { primary: '#EF4444', secondary: '#F59E0B', accent: '#FEF2F2', bgDark: '#1A0A0A' },
  { primary: '#A78BFA', secondary: '#F472B6', accent: '#F5F3FF', bgDark: '#150F29' },
];

const CURATED_STAMP_SPECS: Array<{
  id: string;
  title: string;
  category: Exclude<PrintDesignCategory, 'all'>;
  headline: string;
  subline: string;
  badgeText: string;
  motif: 'tiger' | 'lotus' | 'heart' | 'crown' | 'bolt' | 'shield' | 'sun' | 'mountain';
  paletteIdx: number;
  recommendedOn: 'dark' | 'light' | 'any';
  tags: string[];
}> = [
  {
    id: 'bn-bangla-pride',
    title: 'আমার বাংলা Pride Seal',
    category: 'bengali',
    headline: 'আমার বাংলা',
    subline: 'HERITAGE · ART · CULTURE',
    badgeText: 'BENGAL',
    motif: 'lotus',
    paletteIdx: 0,
    recommendedOn: 'any',
    tags: ['bengali', 'kolkata', 'heritage', 'tshirt', 'mug'],
  },
  {
    id: 'bn-adda-chai',
    title: 'চা ও আড্ডা Mug Crest',
    category: 'bengali',
    headline: 'চা ও আড্ডা',
    subline: 'KOLKATA MORNING BREW',
    badgeText: '100% ADDA',
    motif: 'sun',
    paletteIdx: 4,
    recommendedOn: 'any',
    tags: ['cha', 'chai', 'mug', 'bengali', 'adda'],
  },
  {
    id: 'fest-durga-shakti',
    title: 'শারদীয়া Maa Durga Emblem',
    category: 'festival',
    headline: 'শুভ শারদীয়া',
    subline: 'PUJO VIBES · KOLKATA',
    badgeText: 'SHAKTI',
    motif: 'lotus',
    paletteIdx: 6,
    recommendedOn: 'any',
    tags: ['durga puja', 'festival', 'pujo', 'bengali'],
  },
  {
    id: 'street-bengal-tiger',
    title: 'Royal Bengal Cyber Street',
    category: 'streetwear',
    headline: 'ROYAL BENGAL',
    subline: 'FEARLESS · STREET EDITION',
    badgeText: 'EST 2026',
    motif: 'tiger',
    paletteIdx: 0,
    recommendedOn: 'dark',
    tags: ['tiger', 'streetwear', 'oversized', 'back print'],
  },
  {
    id: 'street-zero-limits',
    title: 'ZERO LIMITS Back Graphic',
    category: 'streetwear',
    headline: 'ZERO LIMITS',
    subline: 'HUSTLE · CREATE · DOMINATE',
    badgeText: 'URBAN LAB',
    motif: 'bolt',
    paletteIdx: 1,
    recommendedOn: 'dark',
    tags: ['urban', 'hoodie', 'tshirt', 'neon'],
  },
  {
    id: 'couple-king-queen',
    title: 'Forever Together Couple',
    category: 'couple',
    headline: 'FOREVER US',
    subline: 'SOULMATES SINCE DAY ONE',
    badgeText: 'TOGETHER',
    motif: 'heart',
    paletteIdx: 3,
    recommendedOn: 'any',
    tags: ['couple', 'love', 'anniversary', 'cushion', 'mug'],
  },
  {
    id: 'couple-king-crown',
    title: 'Royal King & Queen Crest',
    category: 'couple',
    headline: 'KING & QUEEN',
    subline: 'CUSTOM COUPLE EDITION',
    badgeText: 'VIP DUO',
    motif: 'crown',
    paletteIdx: 0,
    recommendedOn: 'dark',
    tags: ['king', 'queen', 'couple', 'tshirt'],
  },
  {
    id: 'gaming-cyber-squad',
    title: 'APEX GAMER Neon Shield',
    category: 'gaming',
    headline: 'NOOB TO PRO',
    subline: 'CLAN CAPTAIN · MVP SQUAD',
    badgeText: 'LEVEL 99',
    motif: 'bolt',
    paletteIdx: 5,
    recommendedOn: 'dark',
    tags: ['gaming', 'esports', 'phone cover', 'hoodie'],
  },
  {
    id: 'gaming-pixel-king',
    title: 'RESPAWN Arena Crest',
    category: 'gaming',
    headline: 'RESPAWN',
    subline: 'EAT · SLEEP · GAME · REPEAT',
    badgeText: 'ARCADE',
    motif: 'shield',
    paletteIdx: 7,
    recommendedOn: 'dark',
    tags: ['arcade', 'gaming', 'back cover'],
  },
  {
    id: 'biz-brand-badge',
    title: 'Official Staff & Shop Uniform',
    category: 'business',
    headline: 'OFFICIAL TEAM',
    subline: 'QUALITY · TRUST · SERVICE',
    badgeText: 'VERIFIED',
    motif: 'shield',
    paletteIdx: 2,
    recommendedOn: 'any',
    tags: ['shop', 'uniform', 'business', 'cap', 'tshirt'],
  },
  {
    id: 'quote-apna-time',
    title: 'अपना टाइम आएगा Bold Stamp',
    category: 'quotes',
    headline: 'अपना टाइम',
    subline: 'NEVER GIVE UP · RISE UP',
    badgeText: 'HUSTLE',
    motif: 'mountain',
    paletteIdx: 4,
    recommendedOn: 'any',
    tags: ['hindi', 'motivation', 'quote', 'hoodie'],
  },
  {
    id: 'quote-stay-real',
    title: 'STAY REAL Minimal Crest',
    category: 'quotes',
    headline: 'STAY ORIGINAL',
    subline: 'GOOD VIBES · PURE ENERGY',
    badgeText: 'ORIGINAL',
    motif: 'sun',
    paletteIdx: 2,
    recommendedOn: 'any',
    tags: ['minimal', 'tote bag', 'phone cover', 'quote'],
  },
];

function renderMotifSvg(motif: string, primary: string, secondary: string, accent: string): string {
  switch (motif) {
    case 'lotus':
      return `
        <g transform="translate(200,150)">
          <path d="M0,-62 C18,-36 22,-10 0,18 C-22,-10 -18,-36 0,-62Z" fill="${primary}" />
          <path d="M0,-44 C32,-38 52,-12 38,16 C18,12 6,2 0,-12Z" fill="${secondary}" opacity="0.92"/>
          <path d="M0,-44 C-32,-38 -52,-12 -38,16 C-18,12 -6,2 0,-12Z" fill="${secondary}" opacity="0.92"/>
          <path d="M12,-14 C48,-22 68,6 52,28 C28,26 14,18 6,6Z" fill="${primary}" opacity="0.85"/>
          <path d="M-12,-14 C-48,-22 -68,6 -52,28 C-28,26 -14,18 -6,6Z" fill="${primary}" opacity="0.85"/>
          <circle cx="0" cy="-68" r="5" fill="${accent}" />
        </g>`;
    case 'tiger':
      return `
        <g transform="translate(200,145)">
          <polygon points="0,-64 56,-22 42,46 0,68 -42,46 -56,-22" fill="${primary}" fill-opacity="0.18" stroke="${primary}" stroke-width="5"/>
          <polygon points="-44,-46 -18,-36 -38,-14" fill="${primary}"/>
          <polygon points="44,-46 18,-36 38,-14" fill="${primary}"/>
          <path d="M-34,-12 L-10,-4 L-26,8 Z M34,-12 L10,-4 L26,8 Z" fill="${accent}"/>
          <path d="M-24,18 L0,36 L24,18 L12,48 L0,40 L-12,48 Z" fill="${secondary}"/>
          <path d="M-12,-48 L0,-28 L12,-48" fill="none" stroke="${secondary}" stroke-width="5" stroke-linecap="round"/>
        </g>`;
    case 'heart':
      return `
        <g transform="translate(200,145)">
          <path d="M0,50 C-56,12 -68,-34 -34,-50 C-14,-58 0,-42 0,-28 C0,-42 14,-58 34,-50 C68,-34 56,12 0,50Z" fill="${secondary}" />
          <path d="M0,34 C-38,8 -46,-22 -22,-34 C-10,-40 0,-28 0,-18 C0,-28 10,-40 22,-34 C46,-22 38,8 0,34Z" fill="${primary}" opacity="0.85"/>
          <circle cx="0" cy="-4" r="10" fill="${accent}"/>
        </g>`;
    case 'crown':
      return `
        <g transform="translate(200,145)">
          <path d="M-56,30 L-62,-26 L-28,6 L0,-46 L28,6 L62,-26 L56,30 Z" fill="${primary}" stroke="${accent}" stroke-width="3"/>
          <rect x="-56" y="34" width="112" height="14" rx="5" fill="${secondary}"/>
          <circle cx="0" cy="-52" r="7" fill="${accent}"/>
          <circle cx="-62" cy="-32" r="6" fill="${accent}"/>
          <circle cx="62" cy="-32" r="6" fill="${accent}"/>
        </g>`;
    case 'bolt':
      return `
        <g transform="translate(200,145)">
          <circle cx="0" cy="0" r="62" fill="none" stroke="${primary}" stroke-width="5" stroke-dasharray="14 8"/>
          <polygon points="10,-58 -36,6 -2,6 -16,58 38,-8 4,-8" fill="${primary}" stroke="${accent}" stroke-width="3"/>
        </g>`;
    case 'shield':
      return `
        <g transform="translate(200,145)">
          <path d="M0,-60 L54,-38 L46,24 C40,46 0,64 0,64 C0,64 -40,46 -46,24 L-54,-38 Z" fill="${primary}" fill-opacity="0.24" stroke="${primary}" stroke-width="5"/>
          <path d="M0,-42 L34,-28 L29,14 C25,30 0,42 0,42 C0,42 -25,30 -29,14 L-34,-28 Z" fill="${secondary}"/>
          <polygon points="0,-20 7,-4 24,-4 10,6 15,22 0,12 -15,22 -10,6 -24,-4 -7,-4" fill="${accent}"/>
        </g>`;
    case 'mountain':
      return `
        <g transform="translate(200,145)">
          <circle cx="0" cy="-22" r="24" fill="${secondary}" opacity="0.9"/>
          <polygon points="-66,46 -12,-34 38,46" fill="${primary}"/>
          <polygon points="-8,46 32,-18 68,46" fill="${accent}" opacity="0.88"/>
          <rect x="-70" y="50" width="140" height="6" rx="3" fill="${primary}"/>
        </g>`;
    case 'sun':
    default:
      return `
        <g transform="translate(200,145)">
          <circle cx="0" cy="0" r="34" fill="${primary}"/>
          <circle cx="0" cy="0" r="48" fill="none" stroke="${secondary}" stroke-width="4" stroke-dasharray="6 9"/>
          <circle cx="0" cy="0" r="60" fill="none" stroke="${accent}" stroke-width="2" opacity="0.7"/>
          <polygon points="0,-16 5,-5 16,0 5,5 0,16 -5,5 -16,0 -5,-5" fill="${accent}"/>
        </g>`;
  }
}

function escapeXml(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

function renderBackgroundPatternDefsAndLayer(
  pattern: PrintPatternStyle,
  primary: string,
  secondary: string,
  accent: string
): { defs: string; layer: string } {
  switch (pattern) {
    case 'mandala':
      return {
        defs: '',
        layer: `
          <g opacity="0.22" transform="translate(200,190)">
            <circle cx="0" cy="0" r="156" fill="none" stroke="${primary}" stroke-width="1.8" stroke-dasharray="6 8"/>
            <circle cx="0" cy="0" r="132" fill="none" stroke="${secondary}" stroke-width="2" stroke-dasharray="14 6"/>
            <circle cx="0" cy="0" r="106" fill="none" stroke="${accent}" stroke-width="1.5" stroke-dasharray="3 7"/>
            <path d="M0,-152 L14,-118 L0,-102 L-14,-118 Z M0,152 L14,118 L0,102 L-14,118 Z M-152,0 L-118,14 L-102,0 L-118,-14 Z M152,0 L118,14 L102,0 L118,-14 Z" fill="${primary}"/>
            <path d="M108,-108 L92,-76 L74,-74 L76,-92 Z M-108,-108 L-92,-76 L-74,-74 L-76,-92 Z M108,108 L92,76 L74,74 L76,92 Z M-108,108 L-92,76 L-74,74 L-76,92 Z" fill="${secondary}"/>
          </g>`,
      };
    case 'halftone':
      return {
        defs: `
          <pattern id="mprPatHalftone" width="22" height="22" patternUnits="userSpaceOnUse">
            <circle cx="6" cy="6" r="2.6" fill="${primary}" opacity="0.26"/>
            <circle cx="17" cy="17" r="1.8" fill="${secondary}" opacity="0.24"/>
          </pattern>`,
        layer: `<rect x="16" y="16" width="368" height="368" fill="url(#mprPatHalftone)" />`,
      };
    case 'waves':
      return {
        defs: `
          <pattern id="mprPatWaves" width="60" height="28" patternUnits="userSpaceOnUse">
            <path d="M0,14 Q15,2 30,14 T60,14" fill="none" stroke="${primary}" stroke-width="2" opacity="0.24"/>
            <path d="M0,24 Q15,12 30,24 T60,24" fill="none" stroke="${secondary}" stroke-width="1.5" opacity="0.18"/>
          </pattern>`,
        layer: `<rect x="16" y="16" width="368" height="368" fill="url(#mprPatWaves)" />`,
      };
    case 'grid':
      return {
        defs: `
          <pattern id="mprPatGrid" width="26" height="26" patternUnits="userSpaceOnUse">
            <path d="M 26 0 L 0 0 0 26" fill="none" stroke="${primary}" stroke-width="1.2" opacity="0.22"/>
            <circle cx="0" cy="0" r="1.8" fill="${accent}" opacity="0.28"/>
          </pattern>`,
        layer: `<rect x="16" y="16" width="368" height="368" fill="url(#mprPatGrid)" />`,
      };
    case 'stars':
      return {
        defs: `
          <pattern id="mprPatStars" width="44" height="44" patternUnits="userSpaceOnUse">
            <polygon points="12,4 14,10 20,12 14,14 12,20 10,14 4,12 10,10" fill="${accent}" opacity="0.26"/>
            <circle cx="34" cy="30" r="2" fill="${primary}" opacity="0.32"/>
            <circle cx="30" cy="10" r="1.3" fill="${secondary}" opacity="0.28"/>
          </pattern>`,
        layer: `<rect x="16" y="16" width="368" height="368" fill="url(#mprPatStars)" />`,
      };
    case 'diagonal':
      return {
        defs: `
          <pattern id="mprPatDiag" width="20" height="20" patternUnits="userSpaceOnUse" patternTransform="rotate(35)">
            <line x1="0" y1="0" x2="0" y2="20" stroke="${primary}" stroke-width="4" opacity="0.17"/>
            <line x1="10" y1="0" x2="10" y2="20" stroke="${secondary}" stroke-width="1.5" opacity="0.15"/>
          </pattern>`,
        layer: `<rect x="16" y="16" width="368" height="368" fill="url(#mprPatDiag)" />`,
      };
    case 'none':
    default:
      return { defs: '', layer: '' };
  }
}

export function buildVectorPrintStampSvg(params: {
  headline: string;
  subline: string;
  badgeText: string;
  motif: string;
  paletteIndex: number;
  frameStyle?: 'crest' | 'box' | 'circle' | 'arch' | 'clean';
  pattern?: PrintPatternStyle;
}): string {
  const palette = DESIGN_PALETTES[Math.abs(params.paletteIndex) % DESIGN_PALETTES.length];
  const frameStyle = params.frameStyle || 'crest';
  const pattern = params.pattern || 'none';
  const headline = escapeXml((params.headline || 'MPR CUSTOM').trim().slice(0, 22));
  const subline = escapeXml((params.subline || 'LIMITED EDITION PRINT').trim().slice(0, 34));
  const badgeText = escapeXml((params.badgeText || 'CUSTOM').trim().slice(0, 14));

  const motifSvg = renderMotifSvg(params.motif, palette.primary, palette.secondary, palette.accent);
  const patternAssets = renderBackgroundPatternDefsAndLayer(
    pattern,
    palette.primary,
    palette.secondary,
    palette.accent
  );

  let clipShape = `<rect x="20" y="20" width="360" height="360" rx="42" />`;
  let frameBgSvg = '';
  let frameStrokeSvg = '';

  if (frameStyle === 'crest') {
    clipShape = `<rect x="18" y="18" width="364" height="364" rx="44" />`;
    frameBgSvg = `<rect x="18" y="18" width="364" height="364" rx="44" fill="${palette.bgDark}" fill-opacity="0.93"/>`;
    frameStrokeSvg = `
      <rect x="18" y="18" width="364" height="364" rx="44" fill="none" stroke="${palette.primary}" stroke-width="6"/>
      <rect x="30" y="30" width="340" height="340" rx="34" fill="none" stroke="${palette.secondary}" stroke-width="2" stroke-dasharray="10 6" opacity="0.8"/>`;
  } else if (frameStyle === 'circle') {
    clipShape = `<circle cx="200" cy="200" r="182" />`;
    frameBgSvg = `<circle cx="200" cy="200" r="182" fill="${palette.bgDark}" fill-opacity="0.93"/>`;
    frameStrokeSvg = `
      <circle cx="200" cy="200" r="182" fill="none" stroke="${palette.primary}" stroke-width="7"/>
      <circle cx="200" cy="200" r="168" fill="none" stroke="${palette.accent}" stroke-width="2" stroke-dasharray="6 8" opacity="0.7"/>`;
  } else if (frameStyle === 'box') {
    clipShape = `<rect x="24" y="24" width="352" height="352" rx="14" />`;
    frameBgSvg = `<rect x="24" y="24" width="352" height="352" rx="14" fill="${palette.bgDark}" fill-opacity="0.94"/>`;
    frameStrokeSvg = `
      <rect x="24" y="24" width="352" height="352" rx="14" fill="none" stroke="${palette.secondary}" stroke-width="8"/>
      <rect x="40" y="40" width="320" height="320" rx="8" fill="none" stroke="${palette.primary}" stroke-width="2.5"/>`;
  } else if (frameStyle === 'arch') {
    clipShape = `<path d="M32,374 L32,190 C32,88 106,24 200,24 C294,24 368,88 368,190 L368,374 Z" />`;
    frameBgSvg = `<path d="M32,374 L32,190 C32,88 106,24 200,24 C294,24 368,88 368,190 L368,374 Z" fill="${palette.bgDark}" fill-opacity="0.93"/>`;
    frameStrokeSvg = `<path d="M32,374 L32,190 C32,88 106,24 200,24 C294,24 368,88 368,190 L368,374 Z" fill="none" stroke="${palette.primary}" stroke-width="6"/>`;
  } else {
    clipShape = `<circle cx="200" cy="195" r="158" />`;
    frameBgSvg = `<circle cx="200" cy="185" r="138" fill="${palette.primary}" fill-opacity="0.16"/>`;
    frameStrokeSvg = '';
  }

  const headFontSize = headline.length > 14 ? 32 : headline.length > 10 ? 38 : 44;

  const svg = `
    <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 400" width="800" height="800">
      <defs>
        <linearGradient id="mprGrad" x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stop-color="${palette.primary}" />
          <stop offset="100%" stop-color="${palette.secondary}" />
        </linearGradient>
        <clipPath id="mprFrameClip">
          ${clipShape}
        </clipPath>
        ${patternAssets.defs}
      </defs>
      ${frameBgSvg}
      ${patternAssets.layer ? `<g clip-path="url(#mprFrameClip)">${patternAssets.layer}</g>` : ''}
      ${frameStrokeSvg}
      ${motifSvg}
      <rect x="118" y="46" width="164" height="28" rx="14" fill="url(#mprGrad)"/>
      <text x="200" y="65" text-anchor="middle" font-family="'Outfit','Noto Sans Bengali','Noto Sans Devanagari',sans-serif" font-size="14" font-weight="800" letter-spacing="2.5" fill="#0B0F19">${badgeText}</text>
      <text x="200" y="276" text-anchor="middle" font-family="'Outfit','Noto Sans Bengali','Noto Sans Devanagari',sans-serif" font-size="${headFontSize}" font-weight="900" fill="${palette.accent}" stroke="${palette.bgDark}" stroke-width="2" paint-order="stroke">${headline}</text>
      <rect x="66" y="294" width="268" height="3" rx="1.5" fill="url(#mprGrad)"/>
      <text x="200" y="324" text-anchor="middle" font-family="'Outfit','Noto Sans Bengali','Noto Sans Devanagari',sans-serif" font-size="14" font-weight="700" letter-spacing="2" fill="${palette.primary}">${subline}</text>
    </svg>`;

  return svgToDataUrl(svg);
}

export const CURATED_PRINT_DESIGNS: PrintDesignTemplate[] = CURATED_STAMP_SPECS.map((spec, idx) => ({
  id: spec.id,
  title: spec.title,
  category: spec.category,
  tags: spec.tags,
  recommendedOn: spec.recommendedOn,
  accentColor: DESIGN_PALETTES[spec.paletteIdx].primary,
  svgDataUrl: buildVectorPrintStampSvg({
    headline: spec.headline,
    subline: spec.subline,
    badgeText: spec.badgeText,
    motif: spec.motif,
    paletteIndex: spec.paletteIdx,
    frameStyle: idx % 4 === 0 ? 'circle' : idx % 4 === 1 ? 'crest' : idx % 4 === 2 ? 'box' : 'arch',
  }),
}));

const RANDOM_WORDS_BY_CAT: Record<
  Exclude<PrintDesignCategory, 'all'>,
  Array<{ headline: string; subline: string; badge: string }>
> = {
  bengali: [
    { headline: 'বৈশাখী সাজ', subline: 'KOLKATA HERITAGE ART', badge: 'SHUBHO' },
    { headline: 'রসগোল্লা প্রেম', subline: 'SWEETEST STATE EDITION', badge: '100% BENGAL' },
    { headline: 'বাঙালি আনা', subline: 'POETRY · MUSIC · TEA', badge: 'CLASSIC' },
    { headline: 'শান্তিনিকেতন', subline: 'ARTISTIC SOUL EDITION', badge: 'CULTURE' },
  ],
  streetwear: [
    { headline: 'CYBER DRIFT', subline: 'NIGHT RUNNER LABS · 26', badge: 'DROP 01' },
    { headline: 'OVERDRIVE', subline: 'RAW ENERGY · URBAN CUT', badge: 'HEAVYWEIGHT' },
    { headline: 'STAY LOUD', subline: 'BREAK THE TEMPLATE', badge: 'LIMITED' },
    { headline: 'SHADOW CREW', subline: 'STREET DIVISION INDIA', badge: 'ORIGINAL' },
  ],
  couple: [
    { headline: 'MY PERSON', subline: 'ALWAYS & FOREVER', badge: 'LOVE' },
    { headline: 'BETTER HALF', subline: 'MADE FOR EACH OTHER', badge: 'DUO' },
    { headline: 'SOULBOUND', subline: 'TWO HEARTS · ONE STORY', badge: 'COUPLE' },
  ],
  gaming: [
    { headline: 'CLUTCH GOD', subline: 'HIGH PING · ZERO FEAR', badge: 'MVP' },
    { headline: 'FINAL BOSS', subline: 'GAMING ARENA SERIES', badge: 'PRO PLAYER' },
    { headline: 'HEADSHOT', subline: 'SQUAD LEADER EDITION', badge: 'RANK S' },
  ],
  festival: [
    { headline: 'শুভ বিজয়া', subline: 'FESTIVE JOY & BLESSINGS', badge: 'UTSAV' },
    { headline: 'শুভ দীপাবলি', subline: 'LIGHTS · SWEETS · HARMONY', badge: 'FESTIVAL' },
    { headline: 'HOLI VIBES', subline: 'COLORS OF HAPPINESS', badge: 'CELEBRATE' },
  ],
  business: [
    { headline: 'PREMIUM SHOP', subline: 'TRUSTED LOCAL QUALITY', badge: 'OFFICIAL' },
    { headline: 'CREW UNIFORM', subline: 'TEAM SPIRIT · EXCELLENCE', badge: 'STAFF' },
    { headline: 'VIP ACCESS', subline: 'EVENT ORGANIZER BADGE', badge: 'PRO TEAM' },
  ],
  quotes: [
    { headline: 'DREAM BIG', subline: 'WORK HARD · STAY HUMBLE', badge: 'MINDSET' },
    { headline: 'GOOD ENERGY', subline: 'ONLY POSITIVE VIBRATIONS', badge: 'DAILY' },
    { headline: 'CREATE MORE', subline: 'MAKE YOUR OWN LUCK', badge: 'STUDIO' },
  ],
};

const MOTIFS = ['lotus', 'tiger', 'heart', 'crown', 'bolt', 'shield', 'mountain', 'sun'] as const;
const FRAMES = ['crest', 'circle', 'box', 'arch', 'clean'] as const;

export function generateUnlimitedDesignBatch(
  category: PrintDesignCategory,
  batchSeed: number,
  customText?: string
): PrintDesignTemplate[] {
  const categories: Array<Exclude<PrintDesignCategory, 'all'>> =
    category === 'all'
      ? ['streetwear', 'bengali', 'couple', 'gaming', 'festival', 'business', 'quotes']
      : [category];

  const items: PrintDesignTemplate[] = [];
  for (let i = 0; i < 8; i++) {
    const cat = categories[(batchSeed + i) % categories.length];
    const words = RANDOM_WORDS_BY_CAT[cat];
    const wordSpec = words[(batchSeed * 3 + i) % words.length];
    const motif = MOTIFS[(batchSeed + i * 2) % MOTIFS.length];
    const frame = FRAMES[(batchSeed + i) % FRAMES.length];
    const paletteIdx = (batchSeed + i * 3) % DESIGN_PALETTES.length;
    const headline = customText && customText.trim() ? customText.trim() : wordSpec.headline;

    items.push({
      id: `gen-${cat}-${batchSeed}-${i}`,
      title: `${headline} #${batchSeed * 8 + i + 1}`,
      category: cat,
      tags: [cat, motif, frame, 'custom'],
      recommendedOn: frame === 'clean' ? 'any' : 'any',
      accentColor: DESIGN_PALETTES[paletteIdx].primary,
      svgDataUrl: buildVectorPrintStampSvg({
        headline,
        subline: wordSpec.subline,
        badgeText: wordSpec.badge,
        motif,
        paletteIndex: paletteIdx,
        frameStyle: frame,
      }),
    });
  }
  return items;
}
