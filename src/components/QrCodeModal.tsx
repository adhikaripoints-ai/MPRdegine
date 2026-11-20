import React, { useState, useMemo, useEffect } from 'react';
import {
  X,
  QrCode,
  CreditCard,
  MessageCircle,
  MapPin,
  Globe,
  Phone,
  Sparkles,
  Download,
  Smartphone,
  ShieldCheck,
} from 'lucide-react';
import { QrCodeLayer, AppLanguage } from '../types/design';
import { buildUpiUri, buildWhatsAppUri, generateQrSvgPath } from '../utils/qrcode';
import { useLanguage, pickText } from '../i18n/LanguageContext';

interface QrCodeModalProps {
  isOpen: boolean;
  onClose: () => void;
  onAddQrLayer: (layerProps: Partial<QrCodeLayer>) => void;
}

type QrType = 'upi' | 'whatsapp' | 'maps' | 'url' | 'phone';

const FG_COLORS = [
  { name: 'Midnight Navy', hex: '#0F172A' },
  { name: 'Pure Black', hex: '#000000' },
  { name: 'Saffron Amber', hex: '#B45309' },
  { name: 'Sindoor Crimson', hex: '#991B1B' },
  { name: 'Peacock Emerald', hex: '#065F46' },
  { name: 'Royal Indigo', hex: '#312E81' },
];

const PRESET_LABELS: Record<QrType, Record<AppLanguage, string[]>> = {
  upi: {
    en: ['Scan to Pay (UPI)', 'GPay • PhonePe • Paytm Accepted', 'Accepted Here: UPI QR'],
    hi: ['स्कैन करके पेमेंट करें', 'GPay • PhonePe • Paytm यहाँ मान्य', 'यहाँ UPI पेमेंट स्वीकार है'],
    bn: ['স্ক্যান করে পেমেন্ট করুন', 'পেমেন্টের জন্য স্ক্যান করুন', 'এখানে UPI পেমেন্ট নেওয়া হয়'],
  },
  whatsapp: {
    en: ['Order on WhatsApp', 'Scan for Menu & Chat', 'WhatsApp Enquiry'],
    hi: ['व्हाट्सएप पर ऑर्डर करें', 'मेनू व चैट के लिए स्कैन करें', 'सीधे व्हाट्सएप से जुड़ें'],
    bn: ['হোয়াটসঅ্যাপে অর্ডার করুন', 'মেনু ও ক্যাটালগ পেতে স্ক্যান করুন', 'সরাসরি WhatsApp চ্যাট'],
  },
  maps: {
    en: ['View Store Location', 'Find Us on Google Maps', 'Get Store Directions'],
    hi: ['दुकान की लोकेशन देखें', 'गूगल मैप्स पर रास्ता देखें', 'हमारी दुकान पर पधारें'],
    bn: ['দোকানের লোকেশন দেখুন', 'Google Maps-এ পথ দেখুন', 'আমাদের শোরুমে আসুন'],
  },
  url: {
    en: ['Scan to Visit Website', 'View Digital Catalogue', 'Check Today’s Offers'],
    hi: ['वेबसाइट देखने के लिए स्कैन करें', 'ऑनलाइन कैटलॉग देखें', 'ताज़ा ऑफ़र देखें'],
    bn: ['ওয়েবসাইট ভিজিট করুন', 'অফার ও মেনু দেখতে স্ক্যান করুন', 'অনলাইন ক্যাটালগ দেখুন'],
  },
  phone: {
    en: ['Scan to Call Store', 'Direct Helpline Number', 'Call for Home Delivery'],
    hi: ['कॉल करने के लिए स्कैन करें', 'सीधे दुकान पर फ़ोन करें', 'होम डिलीवरी के लिए कॉल'],
    bn: ['কল করতে স্ক্যান করুন', 'জরুরি যোগাযোগের জন্য স্ক্যান', 'হোম ডেলিভারির জন্য কল করুন'],
  },
};

const DEFAULT_MERCHANT_NAME: Record<AppLanguage, string> = {
  en: 'Bharat Sweets & Mart',
  hi: 'माँ तारा मिष्ठान्न भंडार',
  bn: 'মা তারা মিষ্টান্ন ভান্ডার',
};

const DEFAULT_WA_MESSAGE: Record<AppLanguage, string> = {
  en: 'Hello! I would like to place an order / check your catalog.',
  hi: 'नमस्ते! मैं ऑर्डर और कैटलॉग के बारे में जानकारी चाहता हूँ।',
  bn: 'নমস্কার! আমি অর্ডার ও মেনু কার্ড সম্পর্কে জানতে চাই।',
};

export const QrCodeModal: React.FC<QrCodeModalProps> = ({
  isOpen,
  onClose,
  onAddQrLayer,
}) => {
  const { lang } = useLanguage();
  const [activeTab, setActiveTab] = useState<QrType>('upi');

  const [upiVpa, setUpiVpa] = useState('shopname@upi');
  const [upiName, setUpiName] = useState(DEFAULT_MERCHANT_NAME[lang]);
  const [upiAmount, setUpiAmount] = useState('');

  const [waPhone, setWaPhone] = useState('9876543210');
  const [waMessage, setWaMessage] = useState(DEFAULT_WA_MESSAGE[lang]);

  const [mapQuery, setMapQuery] = useState('New Market, Kolkata');
  const [websiteUrl, setWebsiteUrl] = useState('https://bharatdesign.in');
  const [phoneNumber, setPhoneNumber] = useState('9876543210');

  const [fgColor, setFgColor] = useState('#0F172A');
  const [bgColor] = useState('#FFFFFF');
  const [badgeLabel, setBadgeLabel] = useState(PRESET_LABELS.upi[lang][0]);
  const [centerIcon, setCenterIcon] = useState<'upi' | 'rupee' | 'whatsapp' | 'none'>('upi');

  useEffect(() => {
    if (isOpen) {
      setUpiName(DEFAULT_MERCHANT_NAME[lang]);
      setWaMessage(DEFAULT_WA_MESSAGE[lang]);
      setBadgeLabel(PRESET_LABELS[activeTab][lang][0]);
    }
  }, [isOpen, lang]);

  const qrContent = useMemo(() => {
    switch (activeTab) {
      case 'upi':
        return buildUpiUri(upiVpa, upiName, upiAmount);
      case 'whatsapp':
        return buildWhatsAppUri(waPhone, waMessage);
      case 'maps':
        return `https://maps.google.com/?q=${encodeURIComponent(mapQuery)}`;
      case 'url':
        return websiteUrl.startsWith('http') ? websiteUrl : `https://${websiteUrl}`;
      case 'phone':
        return `tel:+91${phoneNumber.replace(/[^0-9]/g, '')}`;
      default:
        return 'https://bharatdesign.in';
    }
  }, [activeTab, upiVpa, upiName, upiAmount, waPhone, waMessage, mapQuery, websiteUrl, phoneNumber]);

  const qrSvg = useMemo(() => {
    return generateQrSvgPath(qrContent, 'Q');
  }, [qrContent]);

  if (!isOpen) return null;

  const handleTabChange = (tab: QrType) => {
    setActiveTab(tab);
    if (tab === 'upi') {
      setCenterIcon('upi');
      setBadgeLabel(PRESET_LABELS.upi[lang][0]);
    } else if (tab === 'whatsapp') {
      setCenterIcon('whatsapp');
      setBadgeLabel(PRESET_LABELS.whatsapp[lang][0]);
    } else {
      setCenterIcon('none');
      setBadgeLabel(PRESET_LABELS[tab][lang][0]);
    }
  };

  const handleAddToCanvas = () => {
    onAddQrLayer({
      content: qrContent,
      qrType: activeTab === 'maps' ? 'url' : activeTab,
      upiVpa: activeTab === 'upi' ? upiVpa : undefined,
      upiName: activeTab === 'upi' ? upiName : undefined,
      fgColor,
      bgColor,
      badgeLabel,
      centerIcon,
      name:
        activeTab === 'upi'
          ? `UPI QR (${upiVpa})`
          : activeTab === 'whatsapp'
          ? `WhatsApp QR`
          : `QR Code`,
    });
    onClose();
  };

  const handleDownloadStandalone = () => {
    const size = 380;
    const padding = 24;
    const innerQrSize = size - padding * 2 - (badgeLabel ? 46 : 0);
    const viewSize = qrSvg.size;
    const scale = innerQrSize / viewSize;

    let centerBadgeSvg = '';
    const centerSize = 44;
    const centerPos = padding + (innerQrSize - centerSize) / 2;

    if (centerIcon === 'upi') {
      centerBadgeSvg = `
        <rect x="${centerPos - 3}" y="${centerPos + 4}" width="${centerSize + 6}" height="${centerSize - 8}" rx="8" fill="#FFFFFF" stroke="#E2E8F0" stroke-width="2"/>
        <text x="${centerPos + centerSize / 2}" y="${centerPos + centerSize / 2 + 5}" text-anchor="middle" font-family="system-ui, sans-serif" font-weight="900" font-size="14" fill="#0F172A">UPI</text>
      `;
    } else if (centerIcon === 'rupee') {
      centerBadgeSvg = `
        <circle cx="${centerPos + centerSize / 2}" cy="${centerPos + centerSize / 2}" r="${centerSize / 2}" fill="#F59E0B" stroke="#FFFFFF" stroke-width="3"/>
        <text x="${centerPos + centerSize / 2}" y="${centerPos + centerSize / 2 + 6}" text-anchor="middle" font-family="system-ui, sans-serif" font-weight="900" font-size="22" fill="#FFFFFF">₹</text>
      `;
    } else if (centerIcon === 'whatsapp') {
      centerBadgeSvg = `
        <circle cx="${centerPos + centerSize / 2}" cy="${centerPos + centerSize / 2}" r="${centerSize / 2}" fill="#10B981" stroke="#FFFFFF" stroke-width="3"/>
        <text x="${centerPos + centerSize / 2}" y="${centerPos + centerSize / 2 + 6}" text-anchor="middle" font-family="system-ui, sans-serif" font-weight="900" font-size="18" fill="#FFFFFF">WA</text>
      `;
    }

    let badgeLabelSvg = '';
    if (badgeLabel) {
      badgeLabelSvg = `
        <rect x="${padding}" y="${size - 44}" width="${size - padding * 2}" height="32" rx="8" fill="#0F172A"/>
        <text x="${size / 2}" y="${size - 23}" text-anchor="middle" font-family="'Noto Sans Devanagari', 'Hind', 'Hind Siliguri', 'Noto Sans Bengali', sans-serif" font-weight="700" font-size="13" fill="#FFFFFF">${badgeLabel}</text>
      `;
    }

    const svgContent = `
      <svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="0 0 ${size} ${size}">
        <rect width="${size}" height="${size}" rx="20" fill="${bgColor}" stroke="#E2E8F0" stroke-width="2"/>
        <g transform="translate(${padding}, ${padding}) scale(${scale})">
          <path d="${qrSvg.pathData}" fill="${fgColor}"/>
        </g>
        ${centerBadgeSvg}
        ${badgeLabelSvg}
      </svg>
    `.trim();

    const blob = new Blob([svgContent], { type: 'image/svg+xml;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `bharat-qr-${activeTab}.svg`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  const allPresetsForTab = [
    ...(PRESET_LABELS[activeTab]?.[lang] || []),
    ...(lang !== 'en' ? PRESET_LABELS[activeTab]?.en || [] : []),
  ];

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-6 bg-slate-950/80 backdrop-blur-sm overflow-y-auto">
      <div className="relative w-full max-w-4xl bg-slate-900 border border-slate-800 rounded-2xl shadow-2xl overflow-hidden flex flex-col max-h-[92vh]">
        {/* Header */}
        <div className="flex items-center justify-between px-5 py-4 border-b border-slate-800 bg-slate-950/50">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-lg bg-gradient-to-tr from-amber-500 to-rose-600 flex items-center justify-center text-slate-950 shadow-md shadow-amber-500/20">
              <QrCode className="w-4 h-4 stroke-[2.5]" />
            </div>
            <div>
              <h2 className="text-base font-bold text-white flex items-center gap-2 flex-wrap">
                <span>
                  {pickText(lang, {
                    en: 'Bharat QR Code Generator',
                    hi: 'भारत QR कोड जनरेटर',
                    bn: 'ভারত QR কোড জেনারেটর',
                  })}
                </span>
                <span className="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-emerald-500/20 text-emerald-400 border border-emerald-500/30">
                  100% Scannable
                </span>
              </h2>
              <p className="text-xs text-slate-400">
                {pickText(lang, {
                  en: 'Create crisp vector QR codes for UPI payments, WhatsApp orders, locations & links.',
                  hi: 'UPI पेमेंट, व्हाट्सएप ऑर्डर, लोकेशन और वेबसाइट के लिए उच्च-गुणवत्ता QR कोड बनाएँ।',
                  bn: 'UPI পেমেন্ট, WhatsApp অর্ডার, লোকেশন ও ওয়েবসাইটের জন্য ভেক্টর QR কোড তৈরি করুন।',
                })}
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 hover:bg-slate-800 text-slate-400 hover:text-white rounded-lg transition-colors cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Body Grid */}
        <div className="flex-1 overflow-y-auto p-5 grid grid-cols-1 lg:grid-cols-12 gap-6">
          {/* Left Column: Form & Settings */}
          <div className="lg:col-span-7 space-y-5">
            {/* Type Switcher Tabs */}
            <div className="space-y-1.5">
              <label className="text-xs font-semibold text-slate-300">
                {pickText(lang, {
                  en: 'Select QR Code Type',
                  hi: 'QR कोड का प्रकार चुनें',
                  bn: 'QR কোডের ধরন নির্বাচন করুন',
                })}
              </label>
              <div className="grid grid-cols-3 sm:grid-cols-5 gap-1.5 p-1 bg-slate-950 border border-slate-800 rounded-xl">
                <button
                  type="button"
                  onClick={() => handleTabChange('upi')}
                  className={`p-2 rounded-lg text-xs font-semibold flex flex-col items-center gap-1 transition-all ${
                    activeTab === 'upi'
                      ? 'bg-amber-500 text-slate-950 shadow-md shadow-amber-500/20'
                      : 'text-slate-400 hover:text-slate-200 hover:bg-slate-900'
                  }`}
                >
                  <CreditCard className="w-4 h-4" />
                  <span className="text-[11px]">UPI Pay</span>
                </button>

                <button
                  type="button"
                  onClick={() => handleTabChange('whatsapp')}
                  className={`p-2 rounded-lg text-xs font-semibold flex flex-col items-center gap-1 transition-all ${
                    activeTab === 'whatsapp'
                      ? 'bg-emerald-500 text-slate-950 shadow-md shadow-emerald-500/20'
                      : 'text-slate-400 hover:text-slate-200 hover:bg-slate-900'
                  }`}
                >
                  <MessageCircle className="w-4 h-4" />
                  <span className="text-[11px]">WhatsApp</span>
                </button>

                <button
                  type="button"
                  onClick={() => handleTabChange('maps')}
                  className={`p-2 rounded-lg text-xs font-semibold flex flex-col items-center gap-1 transition-all ${
                    activeTab === 'maps'
                      ? 'bg-rose-500 text-white shadow-md shadow-rose-500/20'
                      : 'text-slate-400 hover:text-slate-200 hover:bg-slate-900'
                  }`}
                >
                  <MapPin className="w-4 h-4" />
                  <span className="text-[11px]">
                    {pickText(lang, { en: 'Location', hi: 'लोकेशन', bn: 'লোকেশন' })}
                  </span>
                </button>

                <button
                  type="button"
                  onClick={() => handleTabChange('url')}
                  className={`p-2 rounded-lg text-xs font-semibold flex flex-col items-center gap-1 transition-all ${
                    activeTab === 'url'
                      ? 'bg-blue-500 text-white shadow-md shadow-blue-500/20'
                      : 'text-slate-400 hover:text-slate-200 hover:bg-slate-900'
                  }`}
                >
                  <Globe className="w-4 h-4" />
                  <span className="text-[11px]">
                    {pickText(lang, { en: 'Website', hi: 'वेबसाइट', bn: 'ওয়েবসাইট' })}
                  </span>
                </button>

                <button
                  type="button"
                  onClick={() => handleTabChange('phone')}
                  className={`p-2 rounded-lg text-xs font-semibold flex flex-col items-center gap-1 transition-all ${
                    activeTab === 'phone'
                      ? 'bg-purple-500 text-white shadow-md shadow-purple-500/20'
                      : 'text-slate-400 hover:text-slate-200 hover:bg-slate-900'
                  }`}
                >
                  <Phone className="w-4 h-4" />
                  <span className="text-[11px]">
                    {pickText(lang, { en: 'Phone Call', hi: 'फ़ोन कॉल', bn: 'ফোন কল' })}
                  </span>
                </button>
              </div>
            </div>

            {/* Dynamic Form Inputs */}
            {activeTab === 'upi' && (
              <div className="p-4 bg-slate-950/70 border border-amber-500/20 rounded-xl space-y-3.5">
                <div className="flex items-center gap-2 text-xs font-bold text-amber-400">
                  <ShieldCheck className="w-4 h-4" />
                  <span>
                    {pickText(lang, {
                      en: 'UPI Payment Details (PhonePe, GPay, Paytm, BHIM)',
                      hi: 'UPI पेमेंट विवरण (PhonePe, GPay, Paytm, BHIM)',
                      bn: 'UPI পেমেন্ট ডিটেইলস (PhonePe, GPay, Paytm, BHIM)',
                    })}
                  </span>
                </div>

                <div className="space-y-1">
                  <label className="text-xs font-medium text-slate-300">
                    UPI ID / VPA <span className="text-amber-400">*</span>
                  </label>
                  <input
                    type="text"
                    value={upiVpa}
                    onChange={(e) => setUpiVpa(e.target.value)}
                    placeholder="e.g. 9876543210@paytm / shop@okaxis"
                    className="w-full px-3 py-2 bg-slate-900 border border-slate-800 focus:border-amber-500 rounded-lg text-xs text-white"
                  />
                  <div className="flex gap-1.5 flex-wrap pt-1 text-[10px] text-slate-400">
                    <span>{pickText(lang, { en: 'Examples:', hi: 'उदाहरण:', bn: 'উদাহরণ:' })}</span>
                    {['sweetshop@okaxis', '9876543210@paytm', 'bharat@ybl'].map((ex, i) => (
                      <React.Fragment key={ex}>
                        {i > 0 && <span>•</span>}
                        <button
                          type="button"
                          onClick={() => setUpiVpa(ex)}
                          className="text-amber-400 hover:underline"
                        >
                          {ex}
                        </button>
                      </React.Fragment>
                    ))}
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div className="space-y-1">
                    <label className="text-xs font-medium text-slate-300">
                      {pickText(lang, {
                        en: 'Merchant / Shop Name',
                        hi: 'दुकान या व्यापारी का नाम',
                        bn: 'দোকান বা ব্যবসায়ীর নাম',
                      })}
                    </label>
                    <input
                      type="text"
                      value={upiName}
                      onChange={(e) => setUpiName(e.target.value)}
                      className="w-full px-3 py-2 bg-slate-900 border border-slate-800 focus:border-amber-500 rounded-lg text-xs text-white"
                    />
                  </div>

                  <div className="space-y-1">
                    <label className="text-xs font-medium text-slate-300">
                      {pickText(lang, {
                        en: 'Fixed Amount ₹ (Optional)',
                        hi: 'निश्चित राशि ₹ (वैकल्पिक)',
                        bn: 'নির্দিষ্ট পরিমাণ ₹ (ঐচ্ছিক)',
                      })}
                    </label>
                    <input
                      type="number"
                      value={upiAmount}
                      onChange={(e) => setUpiAmount(e.target.value)}
                      placeholder="199"
                      className="w-full px-3 py-2 bg-slate-900 border border-slate-800 focus:border-amber-500 rounded-lg text-xs text-white"
                    />
                  </div>
                </div>
              </div>
            )}

            {activeTab === 'whatsapp' && (
              <div className="p-4 bg-slate-950/70 border border-emerald-500/20 rounded-xl space-y-3.5">
                <div className="flex items-center gap-2 text-xs font-bold text-emerald-400">
                  <MessageCircle className="w-4 h-4" />
                  <span>
                    {pickText(lang, {
                      en: 'WhatsApp Direct Chat & Order Link',
                      hi: 'व्हाट्सएप डायरेक्ट चैट और ऑर्डर लिंक',
                      bn: 'হোয়াটসঅ্যাপ ডিরেক্ট চ্যাট ও অর্ডার লিঙ্ক',
                    })}
                  </span>
                </div>

                <div className="space-y-1">
                  <label className="text-xs font-medium text-slate-300">
                    {pickText(lang, {
                      en: 'WhatsApp Mobile Number',
                      hi: 'व्हाट्सएप मोबाइल नंबर',
                      bn: 'হোয়াটসঅ্যাপ মোবাইল নম্বর',
                    })}{' '}
                    <span className="text-emerald-400">*</span>
                  </label>
                  <div className="flex">
                    <span className="px-3 py-2 bg-slate-900 border border-r-0 border-slate-800 text-xs font-mono text-slate-400 rounded-l-lg">
                      +91
                    </span>
                    <input
                      type="tel"
                      value={waPhone}
                      onChange={(e) => setWaPhone(e.target.value)}
                      className="flex-1 px-3 py-2 bg-slate-900 border border-slate-800 focus:border-emerald-500 rounded-r-lg text-xs text-white font-mono"
                    />
                  </div>
                </div>

                <div className="space-y-1">
                  <label className="text-xs font-medium text-slate-300">
                    {pickText(lang, {
                      en: 'Pre-filled Customer Message',
                      hi: 'ऑटो-फ़िल ग्राहक संदेश',
                      bn: 'স্বয়ংক্রিয় মেসেজ',
                    })}
                  </label>
                  <textarea
                    rows={2}
                    value={waMessage}
                    onChange={(e) => setWaMessage(e.target.value)}
                    className="w-full px-3 py-2 bg-slate-900 border border-slate-800 focus:border-emerald-500 rounded-lg text-xs text-white"
                  />
                </div>
              </div>
            )}

            {activeTab === 'maps' && (
              <div className="p-4 bg-slate-950/70 border border-rose-500/20 rounded-xl space-y-3.5">
                <div className="flex items-center gap-2 text-xs font-bold text-rose-400">
                  <MapPin className="w-4 h-4" />
                  <span>
                    {pickText(lang, {
                      en: 'Google Maps Store Location QR',
                      hi: 'गूगल मैप्स दुकान लोकेशन QR',
                      bn: 'গুগল ম্যাপস লোকেশন QR',
                    })}
                  </span>
                </div>
                <div className="space-y-1">
                  <label className="text-xs font-medium text-slate-300">
                    {pickText(lang, {
                      en: 'Store Address or Google Maps Link',
                      hi: 'दुकान का पता या Google Maps लिंक',
                      bn: 'দোকানের ঠিকানা বা Google Maps লিঙ্ক',
                    })}
                  </label>
                  <input
                    type="text"
                    value={mapQuery}
                    onChange={(e) => setMapQuery(e.target.value)}
                    className="w-full px-3 py-2 bg-slate-900 border border-slate-800 focus:border-rose-500 rounded-lg text-xs text-white"
                  />
                </div>
              </div>
            )}

            {activeTab === 'url' && (
              <div className="p-4 bg-slate-950/70 border border-blue-500/20 rounded-xl space-y-3.5">
                <div className="flex items-center gap-2 text-xs font-bold text-blue-400">
                  <Globe className="w-4 h-4" />
                  <span>
                    {pickText(lang, {
                      en: 'Website / Digital Catalogue Link',
                      hi: 'वेबसाइट / ऑनलाइन कैटलॉग लिंक',
                      bn: 'ওয়েবসাইট বা অনলাইন ক্যাটালগ লিঙ্ক',
                    })}
                  </span>
                </div>
                <div className="space-y-1">
                  <label className="text-xs font-medium text-slate-300">Website URL</label>
                  <input
                    type="url"
                    value={websiteUrl}
                    onChange={(e) => setWebsiteUrl(e.target.value)}
                    className="w-full px-3 py-2 bg-slate-900 border border-slate-800 focus:border-blue-500 rounded-lg text-xs text-white"
                  />
                </div>
              </div>
            )}

            {activeTab === 'phone' && (
              <div className="p-4 bg-slate-950/70 border border-purple-500/20 rounded-xl space-y-3.5">
                <div className="flex items-center gap-2 text-xs font-bold text-purple-400">
                  <Phone className="w-4 h-4" />
                  <span>
                    {pickText(lang, {
                      en: 'One-Tap Phone Dial QR',
                      hi: 'वन-टैप फ़ोन कॉल QR',
                      bn: 'ফোন ডায়াল QR',
                    })}
                  </span>
                </div>
                <div className="space-y-1">
                  <label className="text-xs font-medium text-slate-300">
                    {pickText(lang, {
                      en: 'Mobile / Helpline Number',
                      hi: 'मोबाइल / हेल्पलाइन नंबर',
                      bn: 'মোবাইল / ল্যান্ডলাইন নম্বর',
                    })}
                  </label>
                  <input
                    type="tel"
                    value={phoneNumber}
                    onChange={(e) => setPhoneNumber(e.target.value)}
                    className="w-full px-3 py-2 bg-slate-900 border border-slate-800 focus:border-purple-500 rounded-lg text-xs text-white font-mono"
                  />
                </div>
              </div>
            )}

            {/* Customization Options */}
            <div className="space-y-4 pt-2 border-t border-slate-800">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="space-y-1.5">
                  <label className="text-xs font-medium text-slate-300">
                    {pickText(lang, {
                      en: 'Center Badge',
                      hi: 'बीच का बैज / आइकन',
                      bn: 'মাঝের লোগো / আইকন',
                    })}
                  </label>
                  <div className="grid grid-cols-4 gap-1.5">
                    {(['upi', 'rupee', 'whatsapp', 'none'] as const).map((iconKey) => (
                      <button
                        key={iconKey}
                        type="button"
                        onClick={() => setCenterIcon(iconKey)}
                        className={`p-2 rounded-lg text-xs font-bold text-center border transition-all ${
                          centerIcon === iconKey
                            ? 'border-amber-400 bg-amber-400/20 text-amber-300'
                            : 'border-slate-800 bg-slate-950 text-slate-400 hover:text-white'
                        }`}
                      >
                        {iconKey === 'upi'
                          ? 'UPI'
                          : iconKey === 'rupee'
                          ? lang === 'hi'
                            ? '₹ रुपया'
                            : lang === 'bn'
                            ? '₹ রুপি'
                            : '₹ INR'
                          : iconKey === 'whatsapp'
                          ? 'WA'
                          : 'None'}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="space-y-1.5">
                  <label className="text-xs font-medium text-slate-300">
                    {pickText(lang, {
                      en: 'QR Foreground Color',
                      hi: 'QR कोड का रंग',
                      bn: 'QR কোডের রঙ',
                    })}
                  </label>
                  <div className="flex items-center gap-2">
                    {FG_COLORS.map((c) => (
                      <button
                        key={c.hex}
                        type="button"
                        onClick={() => setFgColor(c.hex)}
                        title={c.name}
                        className={`w-7 h-7 rounded-full border-2 transition-transform ${
                          fgColor === c.hex ? 'border-amber-400 scale-110 shadow-md' : 'border-slate-700 hover:scale-105'
                        }`}
                        style={{ backgroundColor: c.hex }}
                      />
                    ))}
                    <input
                      type="color"
                      value={fgColor}
                      onChange={(e) => setFgColor(e.target.value)}
                      title="Custom Color"
                      className="w-7 h-7 rounded-lg cursor-pointer bg-transparent border-0"
                    />
                  </div>
                </div>
              </div>

              {/* Bottom Badge Text Label */}
              <div className="space-y-1.5">
                <div className="flex items-center justify-between text-xs">
                  <label className="font-medium text-slate-300">
                    {pickText(lang, {
                      en: 'Bottom Banner Label',
                      hi: 'नीचे का लेबल टेक्स्ट',
                      bn: 'নিচের শিরোনাম লেবেল',
                    })}
                  </label>
                  <button
                    type="button"
                    onClick={() => setBadgeLabel('')}
                    className="text-[11px] text-slate-400 hover:text-slate-200 underline"
                  >
                    {pickText(lang, { en: 'Clear', hi: 'हटाएँ', bn: 'বাদ দিন' })}
                  </button>
                </div>
                <input
                  type="text"
                  value={badgeLabel}
                  onChange={(e) => setBadgeLabel(e.target.value)}
                  className="w-full px-3 py-2 bg-slate-950 border border-slate-800 focus:border-amber-500 rounded-lg text-xs text-white"
                />
                <div className="flex flex-wrap gap-1.5 pt-1">
                  {allPresetsForTab.map((preset) => (
                    <button
                      key={preset}
                      type="button"
                      onClick={() => setBadgeLabel(preset)}
                      className="px-2 py-0.5 bg-slate-800 hover:bg-slate-700 text-slate-300 rounded text-[11px] transition-colors"
                    >
                      {preset}
                    </button>
                  ))}
                </div>
              </div>
            </div>
          </div>

          {/* Right Column: Live Vector Preview */}
          <div className="lg:col-span-5 flex flex-col items-center justify-between p-5 bg-slate-950 border border-slate-800 rounded-xl space-y-4">
            <div className="w-full flex items-center justify-between text-xs pb-2 border-b border-slate-800">
              <span className="font-semibold text-slate-300 flex items-center gap-1.5">
                <Smartphone className="w-4 h-4 text-emerald-400" />
                <span>
                  {pickText(lang, {
                    en: 'Live Preview',
                    hi: 'लाइव प्रीव्यू',
                    bn: 'লাইভ প্রিভিউ',
                  })}
                </span>
              </span>
              <span className="text-[10px] text-emerald-400 font-mono">Camera Ready</span>
            </div>

            <div
              className="relative p-4 rounded-2xl shadow-xl flex flex-col items-center justify-center max-w-[280px] w-full"
              style={{ backgroundColor: bgColor, border: '2px solid #E2E8F0' }}
            >
              <div className="w-2.5 h-2.5 rounded-full bg-slate-300 mb-2" />

              <div className="relative w-48 h-48 bg-white flex items-center justify-center">
                <svg
                  viewBox={`-1 -1 ${qrSvg.size + 2} ${qrSvg.size + 2}`}
                  className="w-full h-full"
                  shapeRendering="crispEdges"
                >
                  <path d={qrSvg.pathData} fill={fgColor} />
                </svg>

                {centerIcon === 'upi' && (
                  <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
                    <div className="px-2.5 py-0.5 bg-white border border-slate-200 rounded-md shadow-md flex items-center justify-center">
                      <span className="text-slate-900 font-black text-xs tracking-tighter">UPI</span>
                    </div>
                  </div>
                )}
                {centerIcon === 'rupee' && (
                  <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
                    <div className="w-7 h-7 rounded-full bg-amber-500 border-2 border-white shadow-md flex items-center justify-center text-white font-black text-sm">
                      ₹
                    </div>
                  </div>
                )}
                {centerIcon === 'whatsapp' && (
                  <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
                    <div className="w-7 h-7 rounded-full bg-emerald-500 border-2 border-white shadow-md flex items-center justify-center text-white font-bold text-xs">
                      WA
                    </div>
                  </div>
                )}
              </div>

              {badgeLabel && (
                <div className="mt-3 w-full py-1.5 px-3 bg-slate-900 text-white text-center rounded-lg shadow-sm font-semibold text-xs truncate">
                  {badgeLabel}
                </div>
              )}
            </div>

            <div className="w-full p-2.5 bg-slate-900/80 border border-slate-800 rounded-lg text-[11px] text-slate-400 font-mono truncate">
              <span className="text-slate-500 block text-[10px] uppercase">URI Payload:</span>
              <span className="text-amber-300">{qrContent}</span>
            </div>

            <div className="w-full space-y-2 pt-2">
              <button
                type="button"
                onClick={handleAddToCanvas}
                className="w-full py-2.5 px-4 bg-gradient-to-r from-amber-400 to-amber-500 hover:from-amber-300 hover:to-amber-400 text-slate-950 font-bold text-xs rounded-xl shadow-lg shadow-amber-500/20 transition-all flex items-center justify-center gap-2 cursor-pointer"
              >
                <Sparkles className="w-4 h-4" />
                <span>
                  {pickText(lang, {
                    en: 'Add QR to Canvas',
                    hi: 'कैनवास पर जोड़ें',
                    bn: 'ক্যানভাসে যোগ করুন',
                  })}
                </span>
              </button>

              <button
                type="button"
                onClick={handleDownloadStandalone}
                className="w-full py-2 px-3 bg-slate-900 hover:bg-slate-800 text-slate-300 hover:text-white border border-slate-700 font-semibold text-xs rounded-xl transition-all flex items-center justify-center gap-2 cursor-pointer"
              >
                <Download className="w-3.5 h-3.5 text-amber-400" />
                <span>
                  {pickText(lang, {
                    en: 'Download Standee SVG',
                    hi: 'QR स्टैन्डी SVG डाउनलोड करें',
                    bn: 'QR কোড ডাউনলোড করুন (SVG)',
                  })}
                </span>
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
