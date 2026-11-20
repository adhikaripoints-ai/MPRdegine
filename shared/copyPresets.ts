export type CopyLanguage = 'en' | 'hi' | 'bn';

export interface CopySuggestion {
  businessName: string;
  headlineLocal: string;
  headlineEnglish: string;
  taglineLocal: string;
  offerBadge: string;
  priceText: string;
  contactText: string;
  suggestedTheme: string;
  imagePrompt: string;
  headlineBengali?: string;
  taglineBengali?: string;
}

export const PRESETS_BY_LANG: Record<CopyLanguage, Record<string, CopySuggestion>> = {
  en: {
    sweets: {
      businessName: 'Royal Mithai & Cafe',
      headlineLocal: 'Pure Desi Ghee Sweets & Fresh Rasgulla',
      headlineEnglish: 'Authentic Traditional Sweets & Snacks',
      taglineLocal: 'Crafted fresh daily with pure milk & saffron',
      offerBadge: 'Flat 15% Festive Offer!',
      priceText: 'Starting at ₹249/-',
      contactText: '📞 +91 98312 34567 | 📍 MG Road, New Delhi',
      suggestedTheme: 'festive-marigold',
      imagePrompt:
        'Traditional Indian sweet shop counter with brass platters of golden rasgulla, kaju katli, gulab jamun, soft festive bokeh lighting, warm amber tones, 4k commercial photography',
    },
    saree: {
      businessName: 'Rupasi Silk & Handloom Emporium',
      headlineLocal: 'Exclusive Banarasi, Silk & Bridal Sarees',
      headlineEnglish: 'Handloom, Jamdani & Bridal Silks',
      taglineLocal: 'Timeless craftsmanship for every celebration',
      offerBadge: 'Mega 35% Season Sale!',
      priceText: 'Sarees from ₹699/-',
      contactText: '📞 +91 94330 98765 | 📍 South Extension, Delhi',
      suggestedTheme: 'royal-bengal-red',
      imagePrompt:
        'Rich Indian bridal silk and handloom fabric folded with golden zari embroidery, delicate marigold blossoms, soft warm boutique studio illumination, high fashion editorial texture',
    },
    restaurant: {
      businessName: 'Ananda Family Restaurant',
      headlineLocal: 'Authentic Indian Thali & Tandoori Grill',
      headlineEnglish: 'Authentic Indian & Tandoor Cuisine',
      taglineLocal: 'Warm hospitality, hygienic kitchen & great taste',
      offerBadge: 'Family Combo 20% OFF!',
      priceText: 'Thali from ₹149/-',
      contactText: '📞 +91 98041 23456 | 📍 Park Street, Kolkata',
      suggestedTheme: 'saffron-gold',
      imagePrompt:
        'Traditional Indian thali in brass utensils with fresh naan, curry, saffron rice, warm restaurant food photography',
    },
    jewellery: {
      businessName: 'Swarnakamal Jewellers',
      headlineLocal: 'BIS Hallmarked 22K Gold & Bridal Diamonds',
      headlineEnglish: 'Certified Purity & Heritage Craftsmanship',
      taglineLocal: 'Trust built over 45 years of pure artistry',
      offerBadge: '0% Making Charge Special!',
      priceText: '100% Certified Gold',
      contactText: '📞 +91 98201 55667 | 📍 Zaveri Bazaar, Mumbai',
      suggestedTheme: 'saffron-gold',
      imagePrompt:
        'Luxury Indian gold bridal necklace and kundan jewellery on dark velvet cushion, dramatic warm studio spotlight, high detail editorial jewelry photography',
    },
    coaching: {
      businessName: 'Gyanjyoti Coaching Academy',
      headlineLocal: 'New Batch Admissions Open Now!',
      headlineEnglish: 'Guided Success for Boards & Competitive Exams',
      taglineLocal: 'Expert faculty, smart classes & weekly mock tests',
      offerBadge: '40% Early Bird Scholarship',
      priceText: 'Fees from ₹499/month',
      contactText: '📞 +91 98765 01234 | 📍 Vidya Nagar, Bhopal',
      suggestedTheme: 'modern-indigo',
      imagePrompt:
        'Modern learning atmosphere with neat books, clean minimalist study desk, soft warm lamp light, educational achievement aesthetic, high quality studio photography',
    },
    grocery: {
      businessName: 'Janata Fresh Supermarket',
      headlineLocal: 'Farm Fresh Groceries at Wholesale Prices',
      headlineEnglish: 'Daily Essentials & Organic Grains',
      taglineLocal: 'Same-day free home delivery across the neighborhood',
      offerBadge: 'Up to 30% Off Monthly Ration',
      priceText: 'Wholesale Rates Daily',
      contactText: '📞 +91 98111 22334 | 📍 Station Road, Patna',
      suggestedTheme: 'festive-marigold',
      imagePrompt:
        'Vibrant Indian spice and fresh organic grocery display in woven baskets, warm morning market lighting, crisp 4k commercial photography',
    },
    electronics: {
      businessName: 'New Bharat Electronics',
      headlineLocal: 'Latest Smartphones, Smart TVs & Appliances',
      headlineEnglish: 'Zero Down Payment Easy EMI Available',
      taglineLocal: 'Authorized dealer with instant exchange bonus',
      offerBadge: '₹5,000 Exchange Bonus!',
      priceText: '0% Interest Easy EMI',
      contactText: '📞 +91 98305 77889 | 📍 Nehru Place, New Delhi',
      suggestedTheme: 'modern-indigo',
      imagePrompt:
        'Sleek modern electronics showroom dark blue gradient backdrop with glowing abstract light trails, clean commercial product showcase lighting',
    },
    festival: {
      businessName: 'Bharat Heritage Studio',
      headlineLocal: 'Grand Festive Greetings & Mega Celebration Sale',
      headlineEnglish: 'Warm Festive Greetings & Exclusive Offers',
      taglineLocal: 'Bringing joy, purity, and savings to every home',
      offerBadge: 'Festive Gift Voucher Included',
      priceText: 'Limited Time Offers',
      contactText: '📞 +91 91234 56789 | 📍 Pan India Delivery',
      suggestedTheme: 'festive-marigold',
      imagePrompt:
        'Festive Indian celebration background with warm glowing clay diyas, marigold garlands, golden bokeh lighting, rich cultural aesthetic',
    },
  },
  hi: {
    sweets: {
      businessName: 'रॉयल मिष्ठान्न एवं केक पैलेस',
      headlineLocal: 'शुद्ध देसी घी की ताज़ा मिठाइयाँ व रसगुल्ले',
      headlineEnglish: 'Authentic Desi Ghee Sweets & Snacks',
      taglineLocal: 'शुद्धता, स्वाद और विश्वास की अनुपम पहचान',
      offerBadge: 'स्पेशल १५% त्यौहार छूट!',
      priceText: 'शुरुआत मात्र ₹२५०/- से',
      contactText: '📞 +91 98312 34567 | 📍 चाँदनी चौक, नई दिल्ली',
      suggestedTheme: 'festive-marigold',
      imagePrompt:
        'Traditional Indian sweet shop counter with brass platters of golden rasgulla, kaju katli, gulab jamun, soft festive bokeh lighting, warm amber tones, 4k commercial photography',
    },
    saree: {
      businessName: 'रूपसी बनारसी साड़ी एवं वस्त्रालय',
      headlineLocal: 'शाही बनारसी, सिल्क व ब्राइडल लहंगों का महासंग्रह',
      headlineEnglish: 'Handloom, Banarasi & Bridal Silks',
      taglineLocal: 'हर शुभ अवसर और विवाह के लिए सर्वोत्तम परिधान',
      offerBadge: 'फ्लैट ३५% महासेल छूट!',
      priceText: 'साड़ियाँ मात्र ₹६९९/- से शुरू',
      contactText: '📞 +91 94330 98765 | 📍 हज़रतगंज मार्केट, लखनऊ',
      suggestedTheme: 'royal-bengal-red',
      imagePrompt:
        'Rich Indian bridal silk and handloom fabric folded with golden zari embroidery, delicate marigold blossoms, soft warm boutique studio illumination, high fashion editorial texture',
    },
    restaurant: {
      businessName: 'आनंद फैमिली भोजनालय व ढाबा',
      headlineLocal: 'स्वादिष्ट शाही थाली व तंदूरी व्यंजनों का संगम',
      headlineEnglish: 'Authentic Indian & Tandoor Cuisine',
      taglineLocal: 'घर जैसा शुद्ध भोजन, स्वच्छ रसोई और किफ़ायती दाम',
      offerBadge: 'फ़ैमिली कॉम्बो पर २०% छूट!',
      priceText: 'स्पेशल थाली मात्र ₹१४९/-',
      contactText: '📞 +91 98041 23456 | 📍 सिविल लाइन्स, जयपुर',
      suggestedTheme: 'saffron-gold',
      imagePrompt:
        'Traditional Indian thali in brass utensils with fresh naan, paneer curry, saffron rice, warm restaurant food photography',
    },
    jewellery: {
      businessName: 'स्वर्णकमल ज्वेलर्स एवं रत्न भंडार',
      headlineLocal: '२२K BIS हॉलमार्क स्वर्ण व डायमंड आभूषण',
      headlineEnglish: 'BIS Hallmarked 22K Gold & Bridal Diamonds',
      taglineLocal: 'पीढ़ियों से शुद्धता और भरोसे का प्रतीक',
      offerBadge: 'मेकिंग चार्ज पर ५०% छूट!',
      priceText: '१००% हॉलमार्क शुद्ध सोना',
      contactText: '📞 +91 98201 55667 | 📍 सर्राफ़ा बाज़ार, इंदौर',
      suggestedTheme: 'saffron-gold',
      imagePrompt:
        'Luxury Indian gold bridal necklace and kundan jewellery on dark velvet cushion, dramatic warm studio spotlight, high detail editorial jewelry photography',
    },
    coaching: {
      businessName: 'ज्ञानज्योति कोचिंग अकादमी',
      headlineLocal: 'नए बैच में प्रवेश प्रारंभ! निश्चित सफलता की राह',
      headlineEnglish: 'New Batch Admissions Open Now',
      taglineLocal: 'अनुभवी शिक्षक, स्मार्ट क्लासरूम व साप्ताहिक टेस्ट सीरीज़',
      offerBadge: 'प्रथम ५० छात्रों को विशेष छात्रवृत्ति',
      priceText: 'मासिक शुल्क मात्र ₹४९९/-',
      contactText: '📞 +91 98765 01234 | 📍 मुखर्जी नगर, दिल्ली',
      suggestedTheme: 'modern-indigo',
      imagePrompt:
        'Modern learning atmosphere with books, clean minimalist study desk, soft warm lamp light, educational achievement aesthetic, high quality studio photography',
    },
    grocery: {
      businessName: 'जनता सुपरमार्ट एवं किराना स्टोर',
      headlineLocal: 'ताज़ा राशन, दालें व मसाले अब थोक दाम में',
      headlineEnglish: 'Wholesale Groceries & Daily Essentials',
      taglineLocal: 'एक कॉल पर मुफ़्त और तेज़ होम डिलीवरी सुविधा',
      offerBadge: 'महीने के राशन पर ३०% तक बचत',
      priceText: 'ताज़ा सामान सीधे थोक रेट पर',
      contactText: '📞 +91 98111 22334 | 📍 स्टेशन रोड, पटना',
      suggestedTheme: 'festive-marigold',
      imagePrompt:
        'Vibrant Indian spice and fresh organic grocery display in woven baskets, warm morning market lighting, crisp 4k commercial photography',
    },
    electronics: {
      businessName: 'न्यू भारत इलेक्ट्रॉनिक्स एवं मोबाइल',
      headlineLocal: 'लेटेस्ट स्मार्टफोन, LED टीवी व फ्रिज भारी छूट पर',
      headlineEnglish: 'Smartphones, Smart TVs & Easy EMI',
      taglineLocal: 'आसान ०% डाउन पेमेंट EMI और पुराने फ़ोन पर एक्सचेंज बोनस',
      offerBadge: '₹५,००० तक एक्सचेंज बोनस!',
      priceText: '०% ब्याज पर आसान EMI',
      contactText: '📞 +91 98305 77889 | 📍 नेहरू प्लेस, दिल्ली',
      suggestedTheme: 'modern-indigo',
      imagePrompt:
        'Sleek modern electronics showroom dark blue gradient backdrop with glowing abstract light trails, clean commercial product showcase lighting',
    },
    festival: {
      businessName: 'भारत उत्सव एम्पोरियम',
      headlineLocal: 'दीपावली व महापर्व की हार्दिक शुभकामनाएँ — महासेल!',
      headlineEnglish: 'Festive Celebration Mega Sale',
      taglineLocal: 'सुख, समृद्धि और खुशियों के साथ हर खरीदारी पर विशेष उपहार',
      offerBadge: 'त्यौहार स्पेशल गिफ्ट वाउचर',
      priceText: 'सीमित समय के लिए महाऑफ़र',
      contactText: '📞 +91 91234 56789 | 📍 पूरे भारत में सेवा उपलब्ध',
      suggestedTheme: 'festive-marigold',
      imagePrompt:
        'Festive Diwali celebration background with warm glowing clay diyas, marigold garlands, sparkling bokeh lighting, dark golden theme',
    },
  },
  bn: {
    sweets: {
      businessName: 'মিষ্টি মহল ও ক্যাফে',
      headlineLocal: 'রসগোল্লা ও খাঁটি সন্দেশের বিশ্বস্ত ঠিকানা',
      headlineEnglish: 'Authentic Traditional Sweets & Snacks',
      taglineLocal: 'বিশুদ্ধ ঘি ও খাঁটি ছানার সেরা স্বাদ',
      offerBadge: 'স্পেশাল ১৫% উৎসব ছাড়!',
      priceText: 'মাত্র ₹২৫০/- থেকে শুরু',
      contactText: '📞 +91 98312 34567 | 📍 শ্যামবাজার, কলকাতা',
      suggestedTheme: 'festive-marigold',
      imagePrompt:
        'Traditional Indian sweet shop counter with brass platters of golden rasgulla, sandesh, gulab jamun, soft festive bokeh lighting, warm amber tones, 4k commercial photography',
    },
    saree: {
      businessName: 'রূপসী বাংলা শাড়ি ও বস্ত্রালয়',
      headlineLocal: 'সেরা তাঁত, জামদানি ও বেনারসি সম্ভার',
      headlineEnglish: 'Handloom, Jamdani & Bridal Silks',
      taglineLocal: 'প্রতিটি উৎসবে আপনার আভিজাত্যের ছোঁয়া',
      offerBadge: 'ফ্ল্যাট ৩৫% মেগা ছাড়!',
      priceText: 'শাড়ি শুরু ₹৬৯৯/- থেকে',
      contactText: '📞 +91 94330 98765 | 📍 গড়িয়াহাট, কলকাতা',
      suggestedTheme: 'royal-bengal-red',
      imagePrompt:
        'Rich Indian bridal silk and handloom fabric folded with golden zari embroidery, delicate marigold blossoms, soft warm boutique studio illumination, high fashion editorial texture',
    },
    restaurant: {
      businessName: 'আনন্দ ভোজনালয়',
      headlineLocal: 'জিভে জল আনা বাঙালি ও ভারতীয় খাবার',
      headlineEnglish: 'Authentic Bengali & Tandoor Cuisine',
      taglineLocal: 'ঘরোয়া পরিবেশ ও সুলভ মূল্যে অমৃতসম খাদ্য',
      offerBadge: 'ফ্যামিলি কম্বো ২০% ছাড়!',
      priceText: 'থালি শুরু মাত্র ₹১২০/-',
      contactText: '📞 +91 98041 23456 | 📍 পার্ক স্ট্রিট, কলকাতা',
      suggestedTheme: 'saffron-gold',
      imagePrompt:
        'Traditional Bengali thali with steamed rice, curry in authentic brass kansa utensils, warm restaurant food photography',
    },
    jewellery: {
      businessName: 'স্বর্ণকমল জুয়েলার্স',
      headlineLocal: '২২ ক্যারেট হলমার্ক স্বর্ণালঙ্কার ও হীরের গহনা',
      headlineEnglish: '22K BIS Hallmarked Gold & Diamond Bridal Sets',
      taglineLocal: 'বিশ্বস্ততা ও নিখুঁত কারুকার্যের ঐতিহ্য',
      offerBadge: 'মেকিং চার্জে ৫০% ছাড়!',
      priceText: '১০০% খাঁটি হলমার্ক সোনা',
      contactText: '📞 +91 98201 55667 | 📍 বৌবাজার, কলকাতা',
      suggestedTheme: 'saffron-gold',
      imagePrompt:
        'Luxury Indian gold bridal necklace on dark velvet cushion, dramatic warm studio spotlight, high detail editorial jewelry photography',
    },
    coaching: {
      businessName: 'জ্ঞানজ্যোতি একাডেমি',
      headlineLocal: 'নতুন ব্যাচে ভর্তি চলছে! নিশ্চিত সাফল্যের দিশা',
      headlineEnglish: 'New Batch Admissions Open',
      taglineLocal: 'অভিজ্ঞ শিক্ষক ও ডিজিটাল ক্লাসরুম সুবিধা',
      offerBadge: 'প্রথম ৫০ জনের জন্য বিশেষ ছাড়',
      priceText: 'মাসিক ফি মাত্র ₹৪৯৯/-',
      contactText: '📞 +91 98765 01234 | 📍 কলেজ স্ট্রিট, কলকাতা',
      suggestedTheme: 'modern-indigo',
      imagePrompt:
        'Modern learning atmosphere with books, clean minimalist study desk, soft warm lamp light, educational achievement aesthetic, high quality studio photography',
    },
    grocery: {
      businessName: 'জনতা সুপারমার্কেট',
      headlineLocal: 'টাটকা শাকসবজি ও মুদি সামগ্রী পাইকারি দামে',
      headlineEnglish: 'Fresh Groceries at Wholesale Prices',
      taglineLocal: 'বিনামূল্যে দ্রুত হোম ডেলিভারি সুবিধা',
      offerBadge: 'মাসিক বাজারে ৩০% পর্যন্ত সাশ্রয়',
      priceText: 'সুলভ পাইকারি মূল্য',
      contactText: '📞 +91 98111 22334 | 📍 স্টেশন রোড, হাওড়া',
      suggestedTheme: 'festive-marigold',
      imagePrompt:
        'Vibrant Indian spice and fresh grocery display in woven baskets, warm morning market lighting, crisp 4k commercial photography',
    },
    electronics: {
      businessName: 'নিউ ভারত ইলেকট্রনিক্স',
      headlineLocal: 'স্মার্টফোন, এলইডি টিভি ও ফ্রিজ আকর্ষণীয় ছাড়ে',
      headlineEnglish: 'Smartphones, Smart TVs & Easy EMI',
      taglineLocal: '০% ডাউন পেমেন্টে সহজ কিস্তি ও এক্সচেঞ্জ সুবিধা',
      offerBadge: '₹৫,০০০ পর্যন্ত এক্সচেঞ্জ বোনাস!',
      priceText: '০% সুদে সহজ কিস্তি',
      contactText: '📞 +91 98305 77889 | 📍 চাঁদনী চক, কলকাতা',
      suggestedTheme: 'modern-indigo',
      imagePrompt:
        'Sleek modern electronics showroom dark blue gradient backdrop with glowing abstract light trails, clean commercial product showcase lighting',
    },
    festival: {
      businessName: 'উৎসব ডিজাইনার্স',
      headlineLocal: 'শারদীয় দুর্গোৎসবের আন্তরিক প্রীতি ও শুভেচ্ছা',
      headlineEnglish: 'Warm Festive Greetings & Celebration',
      taglineLocal: 'সকলের জীবন ভরে উঠুক আনন্দ ও সমৃদ্ধিতে',
      offerBadge: 'পূজা স্পেশাল গিফট ভাউচার',
      priceText: 'সীমিত সময়ের অফার',
      contactText: '📞 +91 91234 56789 | 📍 সমগ্র পশ্চিমবঙ্গ',
      suggestedTheme: 'festive-marigold',
      imagePrompt:
        'Festive Bengali autumn celebration background with golden kash ful wild grass flowers, clear blue sky, warm morning sunlight',
    },
  },
};

export function getOfflineCopyPreset(businessType: string, language: CopyLanguage): CopySuggestion {
  const key = (businessType || '').toLowerCase();
  const langPresets = PRESETS_BY_LANG[language] || PRESETS_BY_LANG.en;

  const matched =
    key.includes('sweet') || key.includes('mithai') || key.includes('rasgulla')
      ? 'sweets'
      : key.includes('saree') || key.includes('handloom') || key.includes('fashion')
      ? 'saree'
      : key.includes('restaurant') || key.includes('food') || key.includes('dhaba')
      ? 'restaurant'
      : key.includes('jewel') || key.includes('gold')
      ? 'jewellery'
      : key.includes('coach') || key.includes('school') || key.includes('tutor')
      ? 'coaching'
      : key.includes('grocer') || key.includes('mart')
      ? 'grocery'
      : key.includes('electron') || key.includes('mobile') || key.includes('phone')
      ? 'electronics'
      : 'festival';

  const result = langPresets[matched];
  return {
    ...result,
    headlineBengali: result.headlineLocal,
    taglineBengali: result.taglineLocal,
  };
}
