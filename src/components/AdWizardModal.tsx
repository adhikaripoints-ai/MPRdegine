import React, { useState, useEffect } from 'react';
import { X, Megaphone, Tag, Calendar, Phone, MapPin, Check } from 'lucide-react';
import { DesignProject, DesignLayer, AppLanguage } from '../types/design';
import { useLanguage, pickText, UI_TRANSLATIONS } from '../i18n/LanguageContext';

interface AdWizardModalProps {
  isOpen: boolean;
  onClose: () => void;
  onApplyAd: (adProject: Partial<DesignProject>) => void;
}

interface CampaignPreset {
  id: string;
  label: { en: string; hi: string; bn: string };
  headline: { en: string; hi: string; bn: string };
  businessName: { en: string; hi: string; bn: string };
  details: { en: string; hi: string; bn: string };
  offer: { en: string; hi: string; bn: string };
  validity: { en: string; hi: string; bn: string };
  price: { en: string; hi: string; bn: string };
  location: { en: string; hi: string; bn: string };
  theme: string;
}

const CAMPAIGN_PRESETS: CampaignPreset[] = [
  {
    id: 'festival',
    label: { en: 'Festive Mega Sale', hi: 'महा त्यौहार धमाका सेल', bn: 'উৎসব মহাধামাকা সেল' },
    headline: { en: 'GRAND FESTIVE SALE!', hi: 'महा दीवाली धमाका सेल!', bn: 'পূজা মহাধামাকা সেল!' },
    businessName: { en: 'Maa Tara Fashion House', hi: 'माँ तारा साड़ी व फ़ैशन', bn: 'মা তারা বস্ত্রালয় ও ফ্যাশন' },
    details: {
      en: 'Guaranteed gift coupon & gold coin draw on every purchase!',
      hi: 'हर खरीदारी पर निश्चित उपहार और विशेष छूट का लाभ उठाएँ!',
      bn: 'যেকোনো কেনাকাটায় জিতে নিন নিশ্চিত সোনার কয়েন ও উপহার কুপন!',
    },
    offer: { en: 'UP TO 50% OFF!', hi: '५०% तक की महाछूट!', bn: '৫০% পর্যন্ত মেগা ছাড়!' },
    validity: { en: 'Offer valid for limited period only', hi: 'ऑफ़र केवल इस सप्ताह तक मान्य', bn: 'অফার চলবে পঞ্চমী থেকে দশমী পর্যন্ত' },
    price: { en: 'Starts at ₹299/- only', hi: 'शुरुआत मात्र ₹२९९/- से', bn: 'শুরু মাত্র ₹২৯৯/- থেকে' },
    location: { en: 'MG Road, New Market', hi: 'मेन मार्केट रोड, इंदौर', bn: 'কলেজ স্কয়ার সংলগ্ন, কলকাতা' },
    theme: 'linear-gradient(180deg, #831843 0%, #4c0519 50%, #1c1917 100%)',
  },
  {
    id: 'opening',
    label: { en: 'Grand Opening', hi: 'भव्य शुभारंभ (Opening)', bn: 'শুভ উদ্বোধন (Opening)' },
    headline: { en: 'GRAND OPENING!', hi: 'भव्य शुभारंभ आमंत्रण!', bn: 'শুভ গ্র্যান্ড ওপেনিং!' },
    businessName: { en: 'Bharat Heritage Emporium', hi: 'भारत हेरिटेज एम्पोरियम', bn: 'ভারত হেরিটেজ শোরুম' },
    details: {
      en: 'Special welcome gifts for our first 100 honoured customers!',
      hi: 'पहले १०० ग्राहकों के लिए विशेष स्वागत उपहार और शुभ लाभ!',
      bn: 'প্রথম ১০০ জন গ্রাহকের জন্য বিশেষ উপহার ও শুভ উদ্বোধনী ছাড়!',
    },
    offer: { en: 'OPENING SPECIAL 25% OFF', hi: 'शुभारंभ स्पेशल २५% छूट', bn: 'উদ্বোধনী স্পেশাল ২৫% ছাড়!' },
    validity: { en: 'Visit with family this Sunday', hi: 'इस रविवार सपरिवार पधारें', bn: 'সপরিবারে আমন্ত্রিত · সকাল ১০টা থেকে' },
    price: { en: 'Fresh Arrivals In-Store', hi: 'नया कलेक्शन उपलब्ध', bn: 'নতুন কালেকশন এখন শোরুমে' },
    location: { en: 'Civil Lines, Main Chowk', hi: 'सिविल लाइन्स मेन चौक', bn: 'পার্ক সার্কাস মোড়, কলকাতা' },
    theme: 'linear-gradient(135deg, #1e1b4b 0%, #311042 50%, #581c87 100%)',
  },
  {
    id: 'food',
    label: { en: 'Food & Restaurant Combo', hi: 'भोजनालय व थाली कॉम्बो', bn: 'খাদ্য ও ফ্যামিলি কম্বো' },
    headline: { en: 'ROYAL FAMILY THALI!', hi: 'स्वादिष्ट शाही थाली कॉम्बो!', bn: 'জিভে জল আনা স্পেশাল থালি!' },
    businessName: { en: 'Ananda Bhojanalaya', hi: 'आनंद फैमिली भोजनालय', bn: 'আনন্দ ভোজনালয়' },
    details: {
      en: 'Pure hygienic kitchen, warm hospitality & quick home delivery.',
      hi: 'शुद्ध देसी घी से बना ताज़ा भोजन और तेज़ होम डिलीवरी।',
      bn: 'খাঁটি ঘি-মসলায় তৈরি ঘরোয়া স্বাদ ও দ্রুত হোম ডেলিভারি।',
    },
    offer: { en: 'FAMILY COMBO 20% OFF!', hi: 'फ़ैमिली कॉम्बो पर २०% छूट!', bn: 'ফ্যামিলি কম্বোতে ২০% ফ্ল্যাট ছাড়!' },
    validity: { en: 'Open Daily: 11 AM - 11 PM', hi: 'प्रतिदिन खुला: सुबह ११ से रात ११', bn: 'প্রতিদিন খোলা: বেলা ১১টা – রাত ১১টা' },
    price: { en: 'Thali Starts ₹149/-', hi: 'थाली मात्र ₹१४९/- से', bn: 'থালি শুরু মাত্র ₹১৪৯/-' },
    location: { en: 'Station Road, City Center', hi: 'स्टेशन रोड, जयपुर', bn: 'গড়িয়াহাট রোড, কলকাতা' },
    theme: 'linear-gradient(135deg, #78350f 0%, #9a3412 50%, #c2410c 100%)',
  },
  {
    id: 'fashion',
    label: { en: 'Saree & Bridal Wear', hi: 'साड़ी व ब्राइडल कलेक्शन', bn: 'শাড়ি ও বস্ত্র সম্ভার' },
    headline: { en: 'EXCLUSIVE BRIDAL SILKS!', hi: 'शाही बनारसी व दुल्हन कलेक्शन!', bn: 'শারদীয় এক্সক্লুসিভ কালেকশন!' },
    businessName: { en: 'Rupasi Vastra Mandir', hi: 'रूपसी वस्त्र मंदिर', bn: 'রূপসী বস্ত্র মন্দির' },
    details: {
      en: 'Direct weaver prices on Banarasi, Kanjivaram, Jamdani & Suit sets.',
      hi: 'बुनकरों के सीधे दाम पर बनारसी साड़ियाँ, लहंगे व सूट सेट।',
      bn: 'তাঁতিদের সরাসরি মূল্যে বেনারসি, জামদানি ও বুটিক শাড়ি।',
    },
    offer: { en: 'BUY 2 GET 1 FREE!', hi: '२ खरीदें १ मुफ़्त पाएँ!', bn: 'বাই ২ গেট ১ ফ্রি অফার!' },
    validity: { en: 'Limited Festive Stock Only', hi: 'सीमित स्टॉक उपलब्ध है', bn: 'স্টক সীমিত · আজই চলে আসুন' },
    price: { en: 'Starts at ₹699/-', hi: 'शुरुआत मात्र ₹६९९/-', bn: 'শুরু মাত্র ₹৬৯৯/- থেকে' },
    location: { en: 'New Market, Hall 2', hi: 'अमीनाबाद बाजार, लखनऊ', bn: 'হাতিবাগান মার্কেট, কলকাতা' },
    theme: 'linear-gradient(135deg, #450a0a 0%, #78350f 45%, #b45309 100%)',
  },
  {
    id: 'coaching',
    label: { en: 'Admissions & Coaching', hi: 'शिक्षा व कोचिंग प्रवेश', bn: 'শিক্ষা ও কোচিং ভর্তি' },
    headline: { en: 'ADMISSIONS OPEN!', hi: 'नए बैच में प्रवेश प्रारंभ!', bn: 'নতুন ব্যাচে ভর্তি চলছে!' },
    businessName: { en: 'Gyanjyoti Academy', hi: 'ज्ञानज्योति कोचिंग संस्थान', bn: 'জ্ঞানজ্যোতি একাডেমি' },
    details: {
      en: 'Experienced faculty, weekly mock tests & personal mentorship.',
      hi: 'अनुभवी शिक्षक, साप्ताहिक टेस्ट सीरीज़ और डिजिटल क्लासरूम।',
      bn: 'অভিজ্ঞ শিক্ষকমণ্ডলী, সাপ্তাহিক মক টেস্ট ও ডিজিটাল ক্লাসরুম।',
    },
    offer: { en: 'EARLY BIRD SCHOLARSHIP!', hi: 'प्रारंभिक प्रवेश पर विशेष छूट!', bn: 'আগে আসলে আগে পাবেন ছাড়!' },
    validity: { en: 'Limited Seats Per Batch', hi: 'प्रत्यেক बैच में सीमित सीटें', bn: 'প্রতি ব্যাচে আসন সংখ্যা সীমিত' },
    price: { en: 'Fees from ₹499/mo', hi: 'मासिक शुल्क ₹४९९/- से', bn: 'মাসিক ফি মাত্র ₹৪৯৯/-' },
    location: { en: 'Vidya Nagar, Block B', hi: 'विद्या नगर चौराहा, भोपाल', bn: 'কলেজ স্ট্রিট, কলকাতা' },
    theme: 'linear-gradient(135deg, #064e3b 0%, #065f46 50%, #047857 100%)',
  },
];

const AD_FORMATS = [
  { id: 'square', label: { en: 'Instagram Post', hi: 'इंस्टा / WA पोस्ट', bn: 'ইনস্টা / WA পোস্ট' }, width: 1080, height: 1080 },
  { id: 'story', label: { en: 'Story / Status', hi: 'स्टोरी / स्टेटस', bn: 'স্টোরি ও স্ট্যাটাস' }, width: 1080, height: 1920 },
  { id: 'flyer', label: { en: 'Print Flyer', hi: 'प्रिंट फ़्लायर', bn: 'মুদ্রণ লিফলেট' }, width: 800, height: 1130 },
];

export const AdWizardModal: React.FC<AdWizardModalProps> = ({
  isOpen,
  onClose,
  onApplyAd,
}) => {
  const { lang, t } = useLanguage();
  const [contentLang, setContentLang] = useState<AppLanguage>(lang);
  const [campaignId, setCampaignId] = useState('festival');
  const [headline, setHeadline] = useState(CAMPAIGN_PRESETS[0].headline[lang]);
  const [businessName, setBusinessName] = useState(CAMPAIGN_PRESETS[0].businessName[lang]);
  const [productDetails, setProductDetails] = useState(CAMPAIGN_PRESETS[0].details[lang]);
  const [offerText, setOfferText] = useState(CAMPAIGN_PRESETS[0].offer[lang]);
  const [validityText, setValidityText] = useState(CAMPAIGN_PRESETS[0].validity[lang]);
  const [priceHighlight, setPriceHighlight] = useState(CAMPAIGN_PRESETS[0].price[lang]);
  const [phone, setPhone] = useState('+91 98000 00000');
  const [location, setLocation] = useState(CAMPAIGN_PRESETS[0].location[lang]);
  const [formatId, setFormatId] = useState('square');

  useEffect(() => {
    if (isOpen) {
      setContentLang(lang);
      const camp = CAMPAIGN_PRESETS.find((c) => c.id === campaignId) || CAMPAIGN_PRESETS[0];
      setHeadline(camp.headline[lang]);
      setBusinessName(camp.businessName[lang]);
      setProductDetails(camp.details[lang]);
      setOfferText(camp.offer[lang]);
      setValidityText(camp.validity[lang]);
      setPriceHighlight(camp.price[lang]);
      setLocation(camp.location[lang]);
    }
  }, [isOpen, lang]);

  if (!isOpen) return null;

  const currentCampaign = CAMPAIGN_PRESETS.find((c) => c.id === campaignId) || CAMPAIGN_PRESETS[0];
  const currentFormat = AD_FORMATS.find((f) => f.id === formatId) || AD_FORMATS[0];

  const handleCampaignChange = (cId: string) => {
    setCampaignId(cId);
    const matched = CAMPAIGN_PRESETS.find((c) => c.id === cId);
    if (matched) {
      setHeadline(matched.headline[contentLang]);
      setBusinessName(matched.businessName[contentLang]);
      setProductDetails(matched.details[contentLang]);
      setOfferText(matched.offer[contentLang]);
      setValidityText(matched.validity[contentLang]);
      setPriceHighlight(matched.price[contentLang]);
      setLocation(matched.location[contentLang]);
    }
  };

  const handleContentLangChange = (nextLang: AppLanguage) => {
    setContentLang(nextLang);
    setHeadline(currentCampaign.headline[nextLang]);
    setBusinessName(currentCampaign.businessName[nextLang]);
    setProductDetails(currentCampaign.details[nextLang]);
    setOfferText(currentCampaign.offer[nextLang]);
    setValidityText(currentCampaign.validity[nextLang]);
    setPriceHighlight(currentCampaign.price[nextLang]);
    setLocation(currentCampaign.location[nextLang]);
  };

  const handleCreateAd = () => {
    const width = currentFormat.width;
    const height = currentFormat.height;
    const isStory = height > width * 1.5;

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

    const greetingText =
      contentLang === 'hi'
        ? '॥ हार्दिक शुभकामनाएँ व विशेष आमंत्रण ॥'
        : contentLang === 'bn'
        ? '॥ আন্তরিক প্রীতি ও শুভেচ্ছা ॥'
        : 'SPECIAL PROMOTION · LIMITED OFFER';

    const ctaText =
      contentLang === 'hi'
        ? 'आज ही हमारे शोरूम पधारें ➜'
        : contentLang === 'bn'
        ? 'আজই নিকটস্থ শোরুমে আসুন ➜'
        : 'VISIT OUR SHOWROOM TODAY ➜';

    const layers: DesignLayer[] = [];

    layers.push({
      id: `ad-mandala-${Date.now()}`,
      type: 'motif',
      name: 'Central Decorative Mandala',
      x: Math.round(width * 0.25),
      y: Math.round(height * (isStory ? 0.25 : 0.20)),
      width: Math.round(width * 0.5),
      height: Math.round(width * 0.5),
      rotation: 0,
      opacity: 0.12,
      motifKey: 'mandala',
      fillColor: '#FDE047',
    });

    layers.push({
      id: `ad-kicker-${Date.now()}`,
      type: 'text',
      name: 'Top Greetings',
      x: Math.round(width / 2),
      y: Math.round(height * (isStory ? 0.10 : 0.12)),
      width: Math.round(width * 0.8),
      height: 40,
      rotation: 0,
      opacity: 1,
      text: greetingText,
      fontFamily: bodyFont,
      fontSize: Math.round(width * 0.028),
      fontWeight: '700',
      color: '#FACC15',
      textAlign: 'center',
      letterSpacing: 2,
      lineHeight: 1.2,
    });

    layers.push({
      id: `ad-biz-name-${Date.now()}`,
      type: 'text',
      name: 'Business Name',
      x: Math.round(width / 2),
      y: Math.round(height * (isStory ? 0.16 : 0.19)),
      width: Math.round(width * 0.85),
      height: 50,
      rotation: 0,
      opacity: 1,
      text: businessName,
      fontFamily: bodyFont,
      fontSize: Math.round(width * 0.036),
      fontWeight: '600',
      color: '#FDE047',
      textAlign: 'center',
      letterSpacing: 1,
      lineHeight: 1.2,
    });

    layers.push({
      id: `ad-headline-${Date.now()}`,
      type: 'text',
      name: 'Ad Headline',
      x: Math.round(width / 2),
      y: Math.round(height * (isStory ? 0.25 : 0.28)),
      width: Math.round(width * 0.9),
      height: 90,
      rotation: 0,
      opacity: 1,
      text: headline || currentCampaign.headline[contentLang],
      fontFamily: titleFont,
      fontSize: Math.round(width * 0.072),
      fontWeight: '800',
      color: '#FFFFFF',
      textAlign: 'center',
      letterSpacing: 1,
      lineHeight: 1.1,
      strokeColor: '#9D174D',
      strokeWidth: 3,
      hasShadow: true,
      shadowColor: 'rgba(0,0,0,0.8)',
      shadowBlur: 18,
      shadowOffsetX: 0,
      shadowOffsetY: 6,
    });

    if (offerText) {
      layers.push({
        id: `ad-offer-badge-${Date.now()}`,
        type: 'text',
        name: 'Offer Badge',
        x: Math.round(width / 2),
        y: Math.round(height * (isStory ? 0.38 : 0.44)),
        width: Math.round(width * 0.7),
        height: 110,
        rotation: -2,
        opacity: 1,
        text: offerText,
        fontFamily: titleFont,
        fontSize: Math.round(width * 0.068),
        fontWeight: '800',
        color: '#4C0519',
        textAlign: 'center',
        letterSpacing: 1,
        lineHeight: 1.1,
        hasBgBadge: true,
        bgBadgeColor: '#FBBF24',
        bgBadgeRadius: 20,
        bgBadgePaddingX: 36,
        bgBadgePaddingY: 16,
      });
    }

    if (productDetails) {
      layers.push({
        id: `ad-details-${Date.now()}`,
        type: 'text',
        name: 'Product Details',
        x: Math.round(width / 2),
        y: Math.round(height * (isStory ? 0.50 : 0.58)),
        width: Math.round(width * 0.85),
        height: 60,
        rotation: 0,
        opacity: 1,
        text: productDetails,
        fontFamily: bodyFont,
        fontSize: Math.round(width * 0.032),
        fontWeight: '600',
        color: '#FFFFFF',
        textAlign: 'center',
        letterSpacing: 0.5,
        lineHeight: 1.3,
      });
    }

    if (priceHighlight) {
      layers.push({
        id: `ad-price-${Date.now()}`,
        type: 'text',
        name: 'Price Highlight',
        x: Math.round(width / 2),
        y: Math.round(height * (isStory ? 0.60 : 0.68)),
        width: Math.round(width * 0.6),
        height: 48,
        rotation: 0,
        opacity: 1,
        text: priceHighlight,
        fontFamily: bodyFont,
        fontSize: Math.round(width * 0.034),
        fontWeight: '700',
        color: '#FEF08A',
        textAlign: 'center',
        letterSpacing: 1,
        lineHeight: 1.2,
      });
    }

    if (validityText) {
      layers.push({
        id: `ad-validity-${Date.now()}`,
        type: 'text',
        name: 'Validity Period',
        x: Math.round(width / 2),
        y: Math.round(height * (isStory ? 0.70 : 0.77)),
        width: Math.round(width * 0.7),
        height: 40,
        rotation: 0,
        opacity: 1,
        text: `⏰ ${validityText}`,
        fontFamily: bodyFont,
        fontSize: Math.round(width * 0.026),
        fontWeight: '600',
        color: '#CBD5E1',
        textAlign: 'center',
        letterSpacing: 0.5,
        lineHeight: 1.2,
      });
    }

    layers.push({
      id: `ad-cta-${Date.now()}`,
      type: 'text',
      name: 'Call to Action Button',
      x: Math.round(width / 2),
      y: Math.round(height * (isStory ? 0.80 : 0.86)),
      width: Math.round(width * 0.6),
      height: 54,
      rotation: 0,
      opacity: 1,
      text: ctaText,
      fontFamily: bodyFont,
      fontSize: Math.round(width * 0.028),
      fontWeight: '700',
      color: '#FFFFFF',
      textAlign: 'center',
      letterSpacing: 1,
      lineHeight: 1.2,
      hasBgBadge: true,
      bgBadgeColor: '#059669',
      bgBadgeRadius: 28,
      bgBadgePaddingX: 28,
      bgBadgePaddingY: 12,
    });

    const contactLine = [phone ? `📞 ${phone}` : '', location ? `📍 ${location}` : ''].filter(Boolean).join('  |  ');
    if (contactLine) {
      layers.push({
        id: `ad-contact-${Date.now()}`,
        type: 'text',
        name: 'Store Contact & Location',
        x: Math.round(width / 2),
        y: Math.round(height * (isStory ? 0.93 : 0.95)),
        width: Math.round(width * 0.92),
        height: 35,
        rotation: 0,
        opacity: 1,
        text: contactLine,
        fontFamily: bodyFont,
        fontSize: Math.round(width * 0.024),
        fontWeight: '600',
        color: '#CBD5E1',
        textAlign: 'center',
        letterSpacing: 0.5,
        lineHeight: 1.2,
      });
    }

    onApplyAd({
      title: `${headline || 'Bharat-Ad'}`,
      width,
      height,
      mode: 'advertisement',
      background: {
        type: 'gradient',
        gradient: currentCampaign.theme,
        scrimOpacity: 0.25,
        scrimColor: '#000000',
        blur: 0,
      },
      layers,
      selectedLayerId: layers[3]?.id || null,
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
              <Megaphone className="w-4 h-4 text-amber-400" />
            </div>
            <div>
              <h2 className="text-sm font-bold text-white">
                {pickText(lang, {
                  en: 'Business Advertisement Maker',
                  hi: 'बिज़नेस विज्ञापन व पोस्टर मेकर',
                  bn: 'বিজ্ঞাপন ও প্রচার পোস্টার মেকার',
                })}
              </h2>
              <p className="text-xs text-slate-400">
                {pickText(lang, {
                  en: 'Create promotional posters & WhatsApp flyers in EN / HI / BN.',
                  hi: 'Instagram, WhatsApp और प्रिंट फ़्लायर विज्ञापन बनाएँ।',
                  bn: 'সঠিক তথ্য ও অফারসহ ইনস্টাগ্রাম ও হোয়াটসঅ্যাপ পোস্টার তৈরি করুন।',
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
          {/* Ad Content Language */}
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

          {/* Campaign Selection */}
          <div className="space-y-1.5">
            <label className="font-semibold text-slate-200">
              {pickText(lang, {
                en: 'Campaign Theme',
                hi: 'प्रचार की थीम चुनें',
                bn: 'প্রচারণার ধরন',
              })}
            </label>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
              {CAMPAIGN_PRESETS.map((camp) => (
                <button
                  key={camp.id}
                  type="button"
                  onClick={() => handleCampaignChange(camp.id)}
                  className={`p-2 rounded-xl border text-left truncate transition-colors ${
                    campaignId === camp.id
                      ? 'bg-amber-500/20 border-amber-500/60 text-amber-200 font-bold'
                      : 'bg-slate-950 border-slate-800 text-slate-400 hover:text-white'
                  }`}
                >
                  {pickText(lang, camp.label)}
                </button>
              ))}
            </div>
          </div>

          {/* Headline */}
          <div className="space-y-1">
            <label className="font-semibold text-slate-200">
              {pickText(lang, {
                en: 'Ad Headline *',
                hi: 'मुख्य शीर्षक (Headline) *',
                bn: 'প্রধান শিরোনাম *',
              })}
            </label>
            <input
              type="text"
              value={headline}
              onChange={(e) => setHeadline(e.target.value)}
              className="w-full px-3 py-2 bg-slate-950 border border-slate-800 focus:border-amber-500 rounded-xl text-slate-100 font-bold"
            />
          </div>

          {/* Business Name */}
          <div className="space-y-1">
            <label className="font-semibold text-slate-200">
              {pickText(lang, {
                en: 'Shop / Brand Name',
                hi: 'दुकान / ब्रांड का नाम',
                bn: 'দোকান / ব্র্যান্ডের নাম',
              })}
            </label>
            <input
              type="text"
              value={businessName}
              onChange={(e) => setBusinessName(e.target.value)}
              className="w-full px-3 py-2 bg-slate-950 border border-slate-800 focus:border-amber-500 rounded-xl text-slate-100"
            />
          </div>

          {/* Offer & Price */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="space-y-1">
              <label className="font-semibold text-slate-200 flex items-center gap-1">
                <Tag className="w-3 h-3 text-amber-400" />
                <span>
                  {pickText(lang, {
                    en: 'Offer Badge',
                    hi: 'ऑफ़र / छूट बैज',
                    bn: 'অফার / ডিসকাউন্ট',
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
                  hi: 'शुरुआती मूल्य',
                  bn: 'মূল্য (Price)',
                })}
              </label>
              <input
                type="text"
                value={priceHighlight}
                onChange={(e) => setPriceHighlight(e.target.value)}
                className="w-full px-3 py-2 bg-slate-950 border border-slate-800 focus:border-amber-500 rounded-xl text-slate-100"
              />
            </div>
          </div>

          {/* Product details */}
          <div className="space-y-1">
            <label className="font-semibold text-slate-200">
              {pickText(lang, {
                en: 'Offer Details',
                hi: 'विशेष ऑफ़र विवरण',
                bn: 'অফারের বিবরণ',
              })}
            </label>
            <input
              type="text"
              value={productDetails}
              onChange={(e) => setProductDetails(e.target.value)}
              className="w-full px-3 py-2 bg-slate-950 border border-slate-800 focus:border-amber-500 rounded-xl text-slate-100"
            />
          </div>

          {/* Validity */}
          <div className="space-y-1">
            <label className="font-semibold text-slate-200 flex items-center gap-1">
              <Calendar className="w-3 h-3 text-slate-400" />
              <span>
                {pickText(lang, {
                  en: 'Offer Validity / Dates',
                  hi: 'ऑफ़र अवधि / तिथि',
                  bn: 'মেয়াদ / সময়কাল',
                })}
              </span>
            </label>
            <input
              type="text"
              value={validityText}
              onChange={(e) => setValidityText(e.target.value)}
              className="w-full px-3 py-2 bg-slate-950 border border-slate-800 focus:border-amber-500 rounded-xl text-slate-100"
            />
          </div>

          {/* Phone and Location */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="space-y-1">
              <label className="font-semibold text-slate-200 flex items-center gap-1">
                <Phone className="w-3 h-3 text-emerald-400" />
                <span>
                  {pickText(lang, { en: 'Phone', hi: 'फ़ोन नंबर', bn: 'ফোন নম্বর' })}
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
                  {pickText(lang, { en: 'Address', hi: 'पता', bn: 'ঠিকানা' })}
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

          {/* Format selection */}
          <div className="space-y-1.5">
            <label className="font-semibold text-slate-200">
              {pickText(lang, { en: 'Ad Format', hi: 'पोस्टर साइज़', bn: 'পোস্টার সাইজ' })}
            </label>
            <div className="grid grid-cols-3 gap-2">
              {AD_FORMATS.map((f) => (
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
                  <div className="truncate text-[11px]">{pickText(lang, f.label)}</div>
                  <div className="text-[10px] text-slate-500 font-mono">
                    {f.width}×{f.height}
                  </div>
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* Footer */}
        <div className="flex items-center justify-between px-5 py-3.5 border-t border-slate-800 bg-slate-950/70">
          <div className="text-[11px] text-slate-400">
            {pickText(lang, {
              en: 'Never invents fake claims',
              hi: 'कभी भी झूठे दावे नहीं जोड़ता',
              bn: 'কখনোই ভুয়া তথ্য যোগ করে না',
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
              onClick={handleCreateAd}
              disabled={!headline.trim()}
              className="px-4 py-2 bg-gradient-to-r from-amber-500 to-amber-600 hover:from-amber-400 hover:to-amber-500 text-slate-950 rounded-xl text-xs font-bold transition-all shadow-md shadow-amber-500/20 flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
            >
              <Check className="w-3.5 h-3.5 text-slate-950" />
              <span>
                {pickText(lang, {
                  en: 'Create Ad',
                  hi: 'विज्ञापन बनाएँ',
                  bn: 'বিজ্ঞাপন তৈরি করুন',
                })}
              </span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
