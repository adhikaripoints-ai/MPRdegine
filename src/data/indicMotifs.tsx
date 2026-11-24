import React from 'react';

export interface MotifDef {
  key: string;
  name: string;
  nameBengali: string;
  nameHindi: string;
  category: 'festive' | 'business' | 'decorative' | 'contact' | 'icard';
  viewBox: string;
  render: (fill: string, stroke?: string, strokeWidth?: number) => React.ReactElement;
}

export const INDIC_MOTIFS: Record<string, MotifDef> = {
  diya: {
    key: 'diya',
    name: 'Diya Lamp',
    nameBengali: 'মাটির প্রদীপ',
    nameHindi: 'मिट्टी का दीया',
    category: 'festive',
    viewBox: '0 0 100 100',
    render: (fill, stroke = 'none', strokeWidth = 0) => (
      <g fill={fill} stroke={stroke} strokeWidth={strokeWidth}>
        {/* Flame */}
        <path
          d="M50 8 C48 18, 42 28, 42 36 C42 43, 46 47, 50 47 C54 47, 58 43, 58 36 C58 28, 52 18, 50 8 Z"
          fill="#F59E0B"
        />
        <path
          d="M50 18 C49 24, 45 30, 45 36 C45 40, 47 43, 50 43 C53 43, 55 40, 55 36 C55 30, 51 24, 50 18 Z"
          fill="#FEF08A"
        />
        {/* Clay base */}
        <path
          d="M20 46 C24 46, 32 48, 50 48 C68 48, 76 46, 80 46 C86 46, 90 52, 85 64 C77 82, 65 92, 50 92 C35 92, 23 82, 15 64 C10 52, 14 46, 20 46 Z"
        />
        <ellipse cx="50" cy="92" rx="22" ry="4" fill="#78350F" opacity="0.6" />
      </g>
    ),
  },

  lotus: {
    key: 'lotus',
    name: 'Sacred Lotus',
    nameBengali: 'পদ্মফুল',
    nameHindi: 'कमल का फूल',
    category: 'festive',
    viewBox: '0 0 100 100',
    render: (fill) => (
      <g fill={fill}>
        {/* Central petal */}
        <path d="M50 12 C44 28, 40 45, 50 78 C60 45, 56 28, 50 12 Z" opacity="0.95" />
        {/* Left inner petal */}
        <path d="M50 78 C35 60, 24 42, 34 26 C42 36, 45 54, 50 78 Z" opacity="0.85" />
        {/* Right inner petal */}
        <path d="M50 78 C65 60, 76 42, 66 26 C58 36, 55 54, 50 78 Z" opacity="0.85" />
        {/* Left outer petal */}
        <path d="M50 78 C25 72, 10 55, 18 40 C30 52, 38 66, 50 78 Z" opacity="0.75" />
        {/* Right outer petal */}
        <path d="M50 78 C75 72, 90 55, 82 40 C70 52, 62 66, 50 78 Z" opacity="0.75" />
        {/* Base calyx */}
        <path d="M30 80 C40 88, 60 88, 70 80 C60 84, 40 84, 30 80 Z" fill="#15803D" />
      </g>
    ),
  },

  kalash: {
    key: 'kalash',
    name: 'Mangal Kalash',
    nameBengali: 'মঙ্গল ঘট',
    nameHindi: 'मंगल कलश',
    category: 'festive',
    viewBox: '0 0 100 100',
    render: (fill) => (
      <g fill={fill}>
        {/* Coconut & Mango leaves */}
        <circle cx="50" cy="32" r="14" fill="#92400E" />
        <path d="M36 34 C28 22, 18 20, 20 36 C25 38, 32 38, 36 34 Z" fill="#15803D" />
        <path d="M64 34 C72 22, 82 20, 80 36 C75 38, 68 38, 64 34 Z" fill="#15803D" />
        <path d="M50 20 C46 10, 50 6, 50 6 C50 6, 54 10, 50 20 Z" fill="#16A34A" />
        {/* Pot neck */}
        <path d="M35 42 L65 42 L68 48 L32 48 Z" />
        {/* Pot belly */}
        <path d="M32 48 C20 54, 18 72, 28 84 C34 90, 66 90, 72 84 C82 72, 80 54, 68 48 Z" />
        {/* Base */}
        <rect x="36" y="88" width="28" height="6" rx="2" opacity="0.8" />
        {/* Swastika / Auspicious dot in center */}
        <circle cx="50" cy="68" r="4" fill="#FEF08A" />
      </g>
    ),
  },

  mandala: {
    key: 'mandala',
    name: 'Alpona Circle',
    nameBengali: 'আলপনা নকশা',
    nameHindi: 'रंगोली मंडल',
    category: 'decorative',
    viewBox: '0 0 100 100',
    render: (fill, stroke = 'currentColor') => (
      <g fill="none" stroke={stroke || fill} strokeWidth="2">
        <circle cx="50" cy="50" r="45" strokeDasharray="3 3" />
        <circle cx="50" cy="50" r="38" />
        <circle cx="50" cy="50" r="28" />
        <circle cx="50" cy="50" r="14" fill={fill} fillOpacity="0.15" />
        <circle cx="50" cy="50" r="6" fill={fill} />
        {/* Petal radial loop */}
        {[0, 45, 90, 135, 180, 225, 270, 315].map((angle) => (
          <g key={angle} transform={`rotate(${angle} 50 50)`}>
            <path d="M50 12 C46 22, 46 28, 50 36 C54 28, 54 22, 50 12 Z" fill={fill} fillOpacity="0.4" />
            <circle cx="50" cy="8" r="2" fill={fill} />
          </g>
        ))}
      </g>
    ),
  },

  sale_starburst: {
    key: 'sale_starburst',
    name: 'Sale Starburst',
    nameBengali: 'মেগা সেল স্টার',
    nameHindi: 'महा सेल स्टार',
    category: 'business',
    viewBox: '0 0 100 100',
    render: (fill) => (
      <g fill={fill}>
        <path d="M50 2 L56 22 L76 12 L70 32 L91 32 L78 48 L97 60 L78 68 L86 88 L67 82 L62 100 L50 86 L38 100 L33 82 L14 88 L22 68 L3 60 L22 48 L9 32 L30 32 L24 12 L44 22 Z" />
      </g>
    ),
  },

  verified_seal: {
    key: 'verified_seal',
    name: '100% Pure Seal',
    nameBengali: '১০০% খাঁটি সিল',
    nameHindi: '१००% शुद्ध मुहर',
    category: 'business',
    viewBox: '0 0 100 100',
    render: (fill) => (
      <g>
        <path
          d="M50 4 L57 14 L69 11 L73 23 L85 24 L86 36 L97 41 L94 53 L100 62 L93 71 L95 83 L83 87 L80 99 L68 98 L61 108 L50 102 L39 108 L32 98 L20 99 L17 87 L5 83 L7 71 L0 62 L6 53 L3 41 L14 36 L15 24 L27 23 L31 11 L43 14 Z"
          fill={fill}
          transform="scale(0.9) translate(5, 5)"
        />
        <circle cx="50" cy="50" r="32" fill="#FFFFFF" fillOpacity="0.95" />
        <path
          d="M40 50 L47 57 L62 42"
          fill="none"
          stroke={fill}
          strokeWidth="6"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </g>
    ),
  },

  rupee_badge: {
    key: 'rupee_badge',
    name: 'Rupee Currency Badge',
    nameBengali: 'টাকা / রুপি ব্যাজ',
    nameHindi: 'रुपया बैज (₹)',
    category: 'business',
    viewBox: '0 0 100 100',
    render: (fill) => (
      <g>
        <circle cx="50" cy="50" r="46" fill={fill} />
        <circle cx="50" cy="50" r="42" fill="none" stroke="#FFFFFF" strokeWidth="2" strokeDasharray="4 2" />
        {/* Rupee Symbol ₹ */}
        <path
          d="M36 28 H64 M36 38 H64 M36 28 V46 C44 46, 56 46, 56 38 C56 30, 46 28, 36 28 M36 48 L62 76"
          stroke="#FFFFFF"
          strokeWidth="6"
          strokeLinecap="round"
          strokeLinejoin="round"
          fill="none"
        />
      </g>
    ),
  },

  phone_badge: {
    key: 'phone_badge',
    name: 'Call Contact Badge',
    nameBengali: 'ফোন নম্বর আইকন',
    nameHindi: 'फ़ोन आइकन',
    category: 'contact',
    viewBox: '0 0 100 100',
    render: (fill) => (
      <g>
        <circle cx="50" cy="50" r="45" fill={fill} />
        <path
          d="M66 61 C61 61, 57 58, 55 56 L47 48 C45 46, 42 42, 42 37 C42 34, 45 32, 47 30 L49 28 C51 26, 51 23, 49 21 L43 15 C41 13, 38 13, 36 15 L32 19 C28 23, 27 30, 31 38 C37 50, 47 60, 59 66 C67 70, 74 69, 78 65 L82 61 C84 59, 84 56, 82 54 L76 48 C74 46, 71 46, 69 48 L67 50 C65 52, 63 55, 60 55"
          fill="#FFFFFF"
          transform="scale(0.8) translate(10, 10)"
        />
      </g>
    ),
  },

  whatsapp_badge: {
    key: 'whatsapp_badge',
    name: 'WhatsApp Badge',
    nameBengali: 'হোয়াটসঅ্যাপ আইকন',
    nameHindi: 'व्हाट्सएप आइकन',
    category: 'contact',
    viewBox: '0 0 100 100',
    render: () => (
      <g>
        <circle cx="50" cy="50" r="46" fill="#25D366" />
        <path
          d="M50 20 C33.4 20, 20 33.4, 20 50 C20 55.7, 21.6 61, 24.4 65.6 L21 78 L34 74.6 C38.6 77.2, 44.1 78.8, 50 78.8 C66.6 78.8, 80 65.4, 80 48.8 C80 32.2, 66.6 20, 50 20 Z"
          fill="#FFFFFF"
        />
        <path
          d="M62 56 C61.5 57.5, 59 59, 57.5 59.2 C56 59.4, 54.2 59.4, 51.5 58.2 C45.5 55.5, 41.5 49.5, 41.2 49 C41 48.7, 38.8 45.8, 38.8 42.8 C38.8 39.8, 40.3 38.3, 41 37.6 C41.5 37.1, 42.2 37, 42.8 37 C43.2 37, 43.6 37, 43.9 37.1 C44.5 37.1, 45 37.3, 45.3 38 C45.8 39.2, 47 42.2, 47.1 42.5 C47.3 42.8, 47.3 43.2, 47.1 43.6 C47 43.8, 46.8 44.1, 46.5 44.4 C46.2 44.8, 45.9 45, 45.6 45.4 C45.3 45.7, 45 46.1, 45.3 46.7 C45.7 47.4, 47.1 49.6, 49.2 51.5 C51.9 53.9, 54.1 54.6, 54.8 54.9 C55.4 55.2, 55.8 55.1, 56.2 54.7 C56.7 54.1, 57.8 52.8, 58.5 51.8 C59 51, 59.6 51.1, 60.2 51.4 C60.9 51.6, 64.4 53.4, 64.9 53.7 C65.4 54, 65.8 54.2, 66 54.5 C66.1 55.1, 62.5 60.5, 62 56 Z"
          fill="#25D366"
        />
      </g>
    ),
  },

  location_badge: {
    key: 'location_badge',
    name: 'Address Pin',
    nameBengali: 'ঠিকানা পিন',
    nameHindi: 'पता पिन (लोकेशन)',
    category: 'contact',
    viewBox: '0 0 100 100',
    render: (fill) => (
      <g>
        <circle cx="50" cy="50" r="45" fill={fill} />
        <path
          d="M50 22 C40 22, 32 30, 32 40 C32 54, 50 78, 50 78 C50 78, 68 54, 68 40 C68 30, 60 22, 50 22 Z"
          fill="#FFFFFF"
        />
        <circle cx="50" cy="40" r="7" fill={fill} />
      </g>
    ),
  },

  ornamental_divider: {
    key: 'ornamental_divider',
    name: 'Royal Ornamental Divider',
    nameBengali: 'আলপনা বর্ডার লাইন',
    nameHindi: 'शाही अलंकरण रेखा',
    category: 'decorative',
    viewBox: '0 0 200 40',
    render: (fill) => (
      <g fill={fill}>
        <line x1="10" y1="20" x2="80" y2="20" stroke={fill} strokeWidth="2" />
        <line x1="120" y1="20" x2="190" y2="20" stroke={fill} strokeWidth="2" />
        {/* Center floral flourish */}
        <circle cx="100" cy="20" r="6" />
        <circle cx="90" cy="20" r="3" />
        <circle cx="110" cy="20" r="3" />
        <path d="M100 8 C96 14, 96 16, 100 20 C104 16, 104 14, 100 8 Z" />
        <path d="M100 32 C96 26, 96 24, 100 20 C104 24, 104 26, 100 32 Z" />
      </g>
    ),
  },

  emv_chip: {
    key: 'emv_chip',
    name: 'ATM Smart EMV Chip',
    nameBengali: 'ATM গোল্ড চিপ',
    nameHindi: 'ATM स्मार्ट चिप',
    category: 'icard',
    viewBox: '0 0 120 90',
    render: (fill, stroke = '#78350F') => (
      <g>
        <rect x="4" y="4" width="112" height="82" rx="14" fill={fill || '#FACC15'} stroke={stroke || '#78350F'} strokeWidth="2.5" />
        <rect x="12" y="12" width="96" height="66" rx="10" fill="none" stroke={stroke || '#78350F'} strokeOpacity="0.45" strokeWidth="1.5" />
        <line x1="4" y1="32" x2="42" y2="32" stroke={stroke || '#78350F'} strokeWidth="2" />
        <line x1="4" y1="58" x2="42" y2="58" stroke={stroke || '#78350F'} strokeWidth="2" />
        <line x1="78" y1="32" x2="116" y2="32" stroke={stroke || '#78350F'} strokeWidth="2" />
        <line x1="78" y1="58" x2="116" y2="58" stroke={stroke || '#78350F'} strokeWidth="2" />
        <rect x="42" y="18" width="36" height="54" rx="6" fill="none" stroke={stroke || '#78350F'} strokeWidth="2" />
        <line x1="60" y1="4" x2="60" y2="18" stroke={stroke || '#78350F'} strokeWidth="2" />
        <line x1="60" y1="72" x2="60" y2="86" stroke={stroke || '#78350F'} strokeWidth="2" />
      </g>
    ),
  },

  nfc_wave: {
    key: 'nfc_wave',
    name: 'Contactless NFC Icon',
    nameBengali: 'NFC কন্টাক্টলেস',
    nameHindi: 'NFC कॉन्टैक्टलेस',
    category: 'icard',
    viewBox: '0 0 100 100',
    render: (fill) => (
      <g fill="none" stroke={fill || '#FFFFFF'} strokeWidth="7" strokeLinecap="round">
        <path d="M26 38 A18 18 0 0 1 26 62" />
        <path d="M42 29 A30 30 0 0 1 42 71" />
        <path d="M58 20 A44 44 0 0 1 58 80" />
        <path d="M74 11 A58 58 0 0 1 74 89" />
      </g>
    ),
  },

  school_crest: {
    key: 'school_crest',
    name: 'School & College Crest',
    nameBengali: 'স্কুল ও কলেজ ক্রেস্ট',
    nameHindi: 'स्कूल व कॉलेज प्रतीक',
    category: 'icard',
    viewBox: '0 0 100 100',
    render: (fill) => (
      <g>
        <path
          d="M50 8 L86 20 V48 C86 70, 68 85, 50 93 C32 85, 14 70, 14 48 V20 Z"
          fill={fill || '#1D4ED8'}
          stroke="#FFFFFF"
          strokeWidth="3"
        />
        <path
          d="M26 36 C36 33, 45 36, 50 42 C55 36, 64 33, 74 36 V64 C64 61, 55 64, 50 69 C45 64, 36 61, 26 64 Z"
          fill="#FFFFFF"
          fillOpacity="0.95"
        />
        <line x1="50" y1="42" x2="50" y2="69" stroke={fill || '#1D4ED8'} strokeWidth="2.5" />
        <circle cx="50" cy="24" r="6" fill="#FACC15" />
      </g>
    ),
  },

  office_shield: {
    key: 'office_shield',
    name: 'Corporate Office Emblem',
    nameBengali: 'অফিস ও কর্পোরেট লোগো',
    nameHindi: 'ऑफिस कॉर्पोरेट प्रतीक',
    category: 'icard',
    viewBox: '0 0 100 100',
    render: (fill) => (
      <g>
        <polygon
          points="50,6 90,28 90,72 50,94 10,72 10,28"
          fill={fill || '#0F766E'}
          stroke="#FFFFFF"
          strokeWidth="3"
        />
        <rect x="30" y="34" width="40" height="36" rx="4" fill="#FFFFFF" fillOpacity="0.95" />
        <rect x="42" y="26" width="16" height="10" rx="2" fill="none" stroke="#FFFFFF" strokeWidth="3.5" />
        <line x1="30" y1="50" x2="70" y2="50" stroke={fill || '#0F766E'} strokeWidth="3" />
      </g>
    ),
  },

  vip_badge_star: {
    key: 'vip_badge_star',
    name: 'VIP / Event Badge Crest',
    nameBengali: 'VIP ও ইভেন্ট ব্যাচ স্টার',
    nameHindi: 'VIP व इवेंट बैज',
    category: 'icard',
    viewBox: '0 0 100 100',
    render: (fill) => (
      <g>
        <circle cx="50" cy="50" r="44" fill={fill || '#F59E0B'} stroke="#FFFFFF" strokeWidth="3" />
        <circle cx="50" cy="50" r="35" fill="none" stroke="#FFFFFF" strokeWidth="1.5" strokeDasharray="4 3" />
        <polygon
          points="50,20 58,38 78,40 63,53 67,73 50,63 33,73 37,53 22,40 42,38"
          fill="#FFFFFF"
        />
      </g>
    ),
  },

  lanyard_slot: {
    key: 'lanyard_slot',
    name: 'ID Card Lanyard Punch Slot',
    nameBengali: 'ফিতা লাগানোর ছিদ্র (Slot)',
    nameHindi: 'लैनयार्ड पंच स्लॉट',
    category: 'icard',
    viewBox: '0 0 160 44',
    render: (fill, stroke = '#94A3B8') => (
      <g>
        <rect x="14" y="10" width="132" height="24" rx="12" fill={fill || '#0F172A'} stroke={stroke || '#94A3B8'} strokeWidth="3" />
        <rect x="20" y="15" width="120" height="14" rx="7" fill="#020617" fillOpacity="0.85" />
      </g>
    ),
  },

  barcode_strip: {
    key: 'barcode_strip',
    name: 'ID Verification Barcode',
    nameBengali: 'আইডি বারকোড স্ট্রিপ',
    nameHindi: 'आईडी बारकोड स्ट्रिप',
    category: 'icard',
    viewBox: '0 0 220 50',
    render: (fill) => (
      <g fill={fill || '#0F172A'}>
        {[6, 12, 19, 24, 32, 37, 45, 53, 58, 66, 72, 78, 86, 92, 99, 108, 114, 120, 128, 134, 141, 149, 155, 163, 170, 177, 185, 193, 200, 208].map(
          (x, idx) => (
            <rect
              key={x}
              x={x}
              y="4"
              width={idx % 4 === 0 ? 4 : idx % 3 === 0 ? 3 : 1.8}
              height="42"
            />
          )
        )}
      </g>
    ),
  },

  gold_ribbon_seal: {
    key: 'gold_ribbon_seal',
    name: 'Award Gold Ribbon Seal',
    nameBengali: 'স্বর্ণপদক ও রিবন সিল',
    nameHindi: 'स्वर्ण पदक व रिबन मुहर',
    category: 'decorative',
    viewBox: '0 0 100 120',
    render: (fill) => (
      <g>
        {/* Two bottom ribbons */}
        <path d="M35 66 L24 114 L40 102 L48 116 L50 72 Z" fill={fill || '#D97706'} opacity="0.85" />
        <path d="M65 66 L76 114 L60 102 L52 116 L50 72 Z" fill={fill || '#B45309'} opacity="0.95" />
        {/* Scalloped outer seal */}
        <path
          d="M50 8 L57 17 L68 13 L71 24 L83 25 L82 36 L91 43 L85 53 L90 64 L80 70 L80 81 L69 83 L63 92 L53 89 L45 96 L38 88 L27 91 L23 80 L13 78 L15 67 L8 59 L14 49 L10 38 L20 33 L21 22 L32 21 L37 12 L47 16 Z"
          fill={fill || '#F59E0B'}
          stroke="#FEF08A"
          strokeWidth="2"
        />
        <circle cx="50" cy="52" r="24" fill="#FFFBEB" fillOpacity="0.92" stroke={fill || '#B45309'} strokeWidth="2.5" />
        <polygon
          points="50,35 55,46 67,47 58,55 60,67 50,61 40,67 42,55 33,47 45,46"
          fill={fill || '#D97706'}
        />
      </g>
    ),
  },

  corner_alpona: {
    key: 'corner_alpona',
    name: 'Corner Floral Alpona',
    nameBengali: 'কর্নার আলপনা ফুল',
    nameHindi: 'कोने की अल्पना बेल',
    category: 'decorative',
    viewBox: '0 0 100 100',
    render: (fill) => (
      <g fill="none" stroke={fill || '#F59E0B'} strokeWidth="2.5" strokeLinecap="round">
        <path d="M8 92 V18 C8 12, 12 8, 18 8 H92" strokeWidth="3.5" />
        <path d="M16 78 V24 C16 18, 18 16, 24 16 H78" strokeOpacity="0.65" />
        <circle cx="24" cy="24" r="5" fill={fill || '#F59E0B'} />
        <path d="M29 24 C42 20, 48 26, 56 20" />
        <path d="M24 29 C20 42, 26 48, 20 56" />
        <circle cx="62" cy="19" r="3" fill={fill || '#F59E0B'} />
        <circle cx="19" cy="62" r="3" fill={fill || '#F59E0B'} />
      </g>
    ),
  },

  auspicious_crest: {
    key: 'auspicious_crest',
    name: 'Subho Mangalam Crest',
    nameBengali: 'শুভ মাঙ্গলিক প্রতীক',
    nameHindi: 'शुभ मांगलिक प्रतीक',
    category: 'festive',
    viewBox: '0 0 120 100',
    render: (fill) => (
      <g>
        <path d="M12 50 C28 32, 42 32, 54 50 C42 68, 28 68, 12 50 Z" fill={fill || '#D97706'} fillOpacity="0.25" stroke={fill || '#D97706'} strokeWidth="2.5" />
        <path d="M108 50 C92 32, 78 32, 66 50 C78 68, 92 68, 108 50 Z" fill={fill || '#D97706'} fillOpacity="0.25" stroke={fill || '#D97706'} strokeWidth="2.5" />
        <circle cx="60" cy="50" r="22" fill={fill || '#B45309'} stroke="#FEF08A" strokeWidth="2.5" />
        <circle cx="60" cy="50" r="14" fill="none" stroke="#FEF08A" strokeWidth="1.5" strokeDasharray="3 2" />
        <circle cx="60" cy="50" r="5" fill="#FEF08A" />
      </g>
    ),
  },
};
