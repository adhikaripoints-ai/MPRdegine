import { AppLanguage, DesignLayer, DesignProject, ShapeLayer, TextLayer } from '../types/design';
import {
  CreatorDuration,
  CreatorGenre,
  CreatorPlatform,
  CreatorTone,
  ThumbnailAspectId,
  ThumbnailDraftState,
  ThumbnailLayoutId,
} from '../types/creator';

export const CREATOR_PLATFORMS: Array<{
  id: CreatorPlatform;
  label: { en: string; hi: string; bn: string };
  defaultAspect: ThumbnailAspectId;
  defaultDuration: CreatorDuration;
}> = [
  {
    id: 'youtube_video',
    label: { en: 'YouTube Video', hi: 'YouTube वीडियो', bn: 'YouTube ভিডিও' },
    defaultAspect: 'yt_16_9',
    defaultDuration: '3min',
  },
  {
    id: 'youtube_shorts',
    label: { en: 'YT Shorts', hi: 'YT शॉर्ट्स', bn: 'YT শর্টস' },
    defaultAspect: 'reels_9_16',
    defaultDuration: '60s',
  },
  {
    id: 'facebook_video',
    label: { en: 'Facebook Video', hi: 'Facebook वीडियो', bn: 'Facebook ভিডিও' },
    defaultAspect: 'fb_16_9',
    defaultDuration: '3min',
  },
  {
    id: 'facebook_reels',
    label: { en: 'FB Reels', hi: 'FB रील्स', bn: 'FB রিলস' },
    defaultAspect: 'reels_9_16',
    defaultDuration: '60s',
  },
  {
    id: 'instagram_reels',
    label: { en: 'IG Reels', hi: 'IG रील्स', bn: 'IG রিলস' },
    defaultAspect: 'reels_9_16',
    defaultDuration: '30s',
  },
  {
    id: 'story_series',
    label: { en: 'Story Series', hi: 'स्टोरी सीरीज़', bn: 'গল্প / সিরিজ' },
    defaultAspect: 'reels_9_16',
    defaultDuration: '3min',
  },
];

export const CREATOR_GENRES: Array<{
  id: CreatorGenre;
  label: { en: string; hi: string; bn: string };
}> = [
  {
    id: 'storytelling',
    label: { en: 'Storytelling & Drama', hi: 'कहानी व ड्रामा', bn: 'গল্প ও নাটক' },
  },
  {
    id: 'vlog_lifestyle',
    label: { en: 'Vlog & Food / Travel', hi: 'व्लॉग व यात्रा', bn: 'ভ্লগ ও ট্রাভেল' },
  },
  {
    id: 'tech_tutorial',
    label: { en: 'Tech, Tips & Tutorial', hi: 'टेक व ट्यूटोरियल', bn: 'টেক ও টিপস' },
  },
  {
    id: 'motivational',
    label: { en: 'Motivation & Life', hi: 'मोटिवेशन व सीख', bn: 'মোটিভেশন ও জীবন' },
  },
  {
    id: 'news_explainer',
    label: { en: 'News & Explainer', hi: 'न्यूज़ व विश्लेषण', bn: 'সংবাদ ও বিশ্লেষণ' },
  },
  {
    id: 'comedy_skit',
    label: { en: 'Comedy & Skit', hi: 'कॉमेडी स्किट', bn: 'কমেডি স্কিট' },
  },
  {
    id: 'business_promo',
    label: { en: 'Shop & Product Promo', hi: 'बिज़नेस प्रमोशन', bn: 'ব্যবসায়িক প্রমো' },
  },
];

export const CREATOR_TONES: Array<{
  id: CreatorTone;
  label: { en: string; hi: string; bn: string };
}> = [
  { id: 'energetic', label: { en: 'Viral & Energetic', hi: 'ऊर्जावान', bn: 'ভাইরাল ও চটপটে' } },
  { id: 'dramatic', label: { en: 'Emotional / Dramatic', hi: 'भावुक / नाटकीय', bn: 'আবেগঘন / নাটকীয়' } },
  { id: 'suspense', label: { en: 'Suspense / Mystery', hi: 'सस्पेंस / रहस्य', bn: 'রহস্য ও সাসপেন্স' } },
  { id: 'calm_storyteller', label: { en: 'Calm Storyteller', hi: 'शांत कथावाचक', bn: 'শান্ত গল্পকার' } },
  { id: 'educational', label: { en: 'Clear Teacher', hi: 'सरल शिक्षक', bn: 'সহজ প্রশিক্ষক' } },
  { id: 'humorous', label: { en: 'Witty & Funny', hi: 'मज़ेदार', bn: 'মজার ও হাস্যরস' } },
];

export const CREATOR_DURATIONS: Array<{
  id: CreatorDuration;
  label: { en: string; hi: string; bn: string };
}> = [
  { id: '30s', label: { en: '30 sec (Reel)', hi: '30 सेकंड', bn: '৩০ সেকেন্ড' } },
  { id: '60s', label: { en: '60 sec (Short)', hi: '60 सेकंड', bn: '৬০ সেকেন্ড' } },
  { id: '3min', label: { en: '3–5 min (Mid)', hi: '3–5 मिनट', bn: '৩–৫ মিনিট' } },
  { id: '8min', label: { en: '8+ min (Deep)', hi: '8+ मिनट', bn: '৮+ মিনিট' } },
];

export const CREATOR_STARTER_TOPICS: Array<{
  label: { en: string; hi: string; bn: string };
  topic: { en: string; hi: string; bn: string };
  genre: CreatorGenre;
  tone: CreatorTone;
}> = [
  {
    label: { en: 'Moral Mystery Story', hi: 'रहस्यमयी कहानी', bn: 'রহস্য ও শিক্ষণীয় গল্প' },
    topic: {
      en: 'A midnight train journey in rural Bengal that changed a young artist’s destiny',
      hi: 'रात की आखिरी ट्रेन का एक रहस्य जिसने एक गरीब कलाकार की किस्मत बदल दी',
      bn: 'রাতের শেষ ট্রেনের এক অজানা রহস্য, যা এক তরুণ শিল্পীর জীবন বদলে দিল',
    },
    genre: 'storytelling',
    tone: 'suspense',
  },
  {
    label: { en: 'Street Food Vlog', hi: 'स्ट्रीट फूड व्लॉग', bn: 'স্ট্রিট ফুড ভ্লগ' },
    topic: {
      en: 'Exploring Kolkata’s hidden 80-year-old crispy kochuri and clay-pot masala chai stall under ₹50',
      hi: '₹50 में दिल्ली-कोलकाता के 80 साल पुराने मशहूर स्ट्रीट फूड और कुल्हड़ चाय का स्वाद',
      bn: 'মাত্র ৫০ টাকায় কলকাতার ৮০ বছরের পুরনো গোপন কচুরি ও মাটির ভাঁড়ে চায়ের দোকান',
    },
    genre: 'vlog_lifestyle',
    tone: 'energetic',
  },
  {
    label: { en: 'Smartphone / AI Tips', hi: 'स्मार्टफ़ोन व AI टिप्स', bn: 'মোবাইল ও AI টিপস' },
    topic: {
      en: '5 hidden mobile phone & AI tricks every small creator and student should know in 2026',
      hi: '2026 के 5 ऐसे मोबाइल और AI ट्रिक्स जो हर क्रिएटर का आधा काम आसान कर देंगे',
      bn: '২০২৬ সালের সেরা ৫টি মোবাইল ও AI টিপস যা আপনার ভিডিও তৈরির কাজ অর্ধেক করে দেবে',
    },
    genre: 'tech_tutorial',
    tone: 'educational',
  },
  {
    label: { en: 'Small Business Success', hi: 'बिज़नेस मोटिवेशन', bn: 'ছোট ব্যবসার সাফল্য' },
    topic: {
      en: 'How a small home t-shirt printing and sweets shop scaled online orders using WhatsApp and Reels',
      hi: 'कैसे एक छोटी दुकान ने WhatsApp और Reels से घर बैठे रोज़ 50 ऑनलाइन ऑर्डर पाए',
      bn: 'কীভাবে ছোট এক দোকানদার রিলস ও হোয়াটসঅ্যাপ ব্যবহার করে প্রতিদিন প্রচুর অর্ডার পাচ্ছেন',
    },
    genre: 'motivational',
    tone: 'dramatic',
  },
];

export const THUMBNAIL_ASPECT_PRESETS: Array<{
  id: ThumbnailAspectId;
  label: { en: string; hi: string; bn: string };
  width: number;
  height: number;
  ratioLabel: string;
}> = [
  {
    id: 'yt_16_9',
    label: { en: 'YouTube Video', hi: 'YouTube थंबनेल', bn: 'YouTube থাম্বনেল' },
    width: 1280,
    height: 720,
    ratioLabel: '16:9',
  },
  {
    id: 'fb_16_9',
    label: { en: 'Facebook Video', hi: 'Facebook वीडियो', bn: 'Facebook ভিডিও' },
    width: 1280,
    height: 720,
    ratioLabel: '16:9',
  },
  {
    id: 'reels_9_16',
    label: { en: 'Reels / Shorts', hi: 'रील्स / शॉर्ट्स', bn: 'রিলস / শর্টস' },
    width: 1080,
    height: 1920,
    ratioLabel: '9:16',
  },
  {
    id: 'fb_1_1',
    label: { en: 'Facebook Square', hi: 'Facebook पोस्ट', bn: 'Facebook পোস্ট' },
    width: 1080,
    height: 1080,
    ratioLabel: '1:1',
  },
];

export const THUMBNAIL_LAYOUTS: Array<{
  id: ThumbnailLayoutId;
  label: { en: string; hi: string; bn: string };
}> = [
  { id: 'viral_split', label: { en: 'Bold Left Split', hi: 'बोल्ड स्प्लिट', bn: 'বোল্ড স্প্লিট' } },
  { id: 'center_cinematic', label: { en: 'Center Cinema', hi: 'सेंटर सिनेमा', bn: 'সেন্টার সিনেমা' } },
  { id: 'breaking_alert', label: { en: 'Breaking Banner', hi: 'ब्रेकिंग अलर्ट', bn: 'ব্রেকিং নিউজ' } },
  { id: 'story_glow', label: { en: 'Story Frame', hi: 'स्टोरी फ़्रेम', bn: 'গল্প ফ্রেম' } },
  { id: 'minimal_clean', label: { en: 'Clean Editorial', hi: 'क्लीन कार्ड', bn: 'ক্লিন কার্ড' } },
];

export const THUMBNAIL_COLOR_THEMES: Array<{
  id: string;
  name: string;
  bgGradient: string;
  accentColor: string;
  headlineColor: string;
}> = [
  {
    id: 'crimson_gold',
    name: 'Viral Red & Gold',
    bgGradient: 'linear-gradient(135deg, #090d16 0%, #7f1d1d 55%, #b91c1c 100%)',
    accentColor: '#F59E0B',
    headlineColor: '#FFFFFF',
  },
  {
    id: 'midnight_amber',
    name: 'Midnight Amber',
    bgGradient: 'linear-gradient(135deg, #020617 0%, #1e293b 50%, #78350f 100%)',
    accentColor: '#FBBF24',
    headlineColor: '#FFFFFF',
  },
  {
    id: 'emerald_pro',
    name: 'Tech Emerald',
    bgGradient: 'linear-gradient(135deg, #022c22 0%, #064e3b 50%, #0f766e 100%)',
    accentColor: '#34D399',
    headlineColor: '#FFFFFF',
  },
  {
    id: 'royal_indigo',
    name: 'Creator Indigo',
    bgGradient: 'linear-gradient(135deg, #0f172a 0%, #312e81 55%, #4338ca 100%)',
    accentColor: '#38BDF8',
    headlineColor: '#FFFFFF',
  },
  {
    id: 'sunset_drama',
    name: 'Story Sunset',
    bgGradient: 'linear-gradient(135deg, #1c1917 0%, #9a3412 52%, #db2777 100%)',
    accentColor: '#FDE047',
    headlineColor: '#FFFFFF',
  },
];

export function defaultFontForLanguage(lang: AppLanguage): string {
  if (lang === 'bn') return 'Hind Siliguri';
  if (lang === 'hi') return 'Noto Sans Devanagari';
  return 'Outfit';
}

export function splitHeadlineLines(raw: string, maxCharsPerLine = 16): string[] {
  const cleaned = (raw || '').replace(/\s+/g, ' ').trim();
  if (!cleaned) return ['YOUR TITLE'];
  const words = cleaned.split(' ');
  const lines: string[] = [];
  let current = '';

  for (const word of words) {
    const candidate = current ? `${current} ${word}` : word;
    if (candidate.length <= maxCharsPerLine) {
      current = candidate;
    } else {
      if (current) lines.push(current);
      current = word;
    }
  }
  if (current) lines.push(current);
  return lines.slice(0, 3);
}

/**
 * Converts the Thumbnail Maker draft into a full editable MPR Hub DesignProject
 * so creators can fine-tune layers, drag text, add motifs/QR codes, or export 2x/3x.
 */
export function buildThumbnailDesignProject(draft: ThumbnailDraftState): DesignProject {
  const preset =
    THUMBNAIL_ASPECT_PRESETS.find((p) => p.id === draft.aspectId) || THUMBNAIL_ASPECT_PRESETS[0];
  const width = preset.width;
  const height = preset.height;
  const isPortrait = height > width;
  const isSquare = width === height;

  const baseScale = isPortrait ? width / 1080 : isSquare ? width / 1080 : width / 1280;
  const headlineLines = splitHeadlineLines(draft.headline, isPortrait ? 13 : 15);
  const baseFontSize = Math.round(
    (isPortrait ? 86 : isSquare ? 82 : 84) * (draft.headlineSizeScale || 1) * baseScale
  );

  const layers: DesignLayer[] = [];

  // Optional editorial border frame for story_glow or breaking_alert
  if (draft.layoutId === 'story_glow' || draft.layoutId === 'breaking_alert') {
    const borderLayer: ShapeLayer = {
      id: `thumb-frame-${Date.now()}`,
      type: 'shape',
      name: 'Accent Frame',
      x: Math.round(width * 0.03),
      y: Math.round(height * 0.04),
      width: Math.round(width * 0.94),
      height: Math.round(height * 0.92),
      rotation: 0,
      opacity: 0.9,
      shapeType: 'border-frame',
      fillColor: 'transparent',
      strokeColor: draft.accentColor,
      strokeWidth: Math.max(4, Math.round(8 * baseScale)),
      borderRadius: 24,
    };
    layers.push(borderLayer);
  }

  // Top kicker badge
  if (draft.subBadge.trim()) {
    const isCentered =
      draft.layoutId === 'center_cinematic' ||
      draft.layoutId === 'story_glow' ||
      isPortrait;
    const badgeLayer: TextLayer = {
      id: `thumb-badge-${Date.now() + 1}`,
      type: 'text',
      name: 'Kicker Badge',
      x: isCentered ? Math.round(width * 0.5) : Math.round(width * 0.07),
      y: Math.round(isPortrait ? height * 0.28 : height * 0.22),
      width: Math.round(width * 0.5),
      height: 70,
      rotation: 0,
      opacity: 1,
      text: draft.subBadge.trim(),
      fontFamily: draft.fontFamily,
      fontSize: Math.round(32 * baseScale),
      fontWeight: '800',
      color: '#090D16',
      textAlign: isCentered ? 'center' : 'left',
      letterSpacing: 1.5,
      lineHeight: 1.1,
      hasBgBadge: true,
      bgBadgeColor: draft.accentColor,
      bgBadgeRadius: 12,
      bgBadgePaddingX: 22,
      bgBadgePaddingY: 10,
    };
    layers.push(badgeLayer);
  }

  // Headline lines as crisp editable TextLayers
  const isCenteredLayout =
    draft.layoutId === 'center_cinematic' || draft.layoutId === 'story_glow' || isPortrait;
  const startY = isPortrait
    ? height * 0.42
    : draft.layoutId === 'breaking_alert'
    ? height * 0.52
    : height * 0.43;
  const lineStep = Math.round(baseFontSize * 1.18);

  headlineLines.forEach((line, idx) => {
    const textLayer: TextLayer = {
      id: `thumb-headline-${idx}-${Date.now() + 10 + idx}`,
      type: 'text',
      name: `Headline Line ${idx + 1}`,
      x: isCenteredLayout ? Math.round(width * 0.5) : Math.round(width * 0.07),
      y: Math.round(startY + idx * lineStep),
      width: Math.round(width * 0.84),
      height: Math.round(baseFontSize * 1.25),
      rotation: 0,
      opacity: 1,
      text: line,
      fontFamily: draft.fontFamily,
      fontSize: baseFontSize,
      fontWeight: '800',
      color: idx === 1 && headlineLines.length >= 2 ? draft.accentColor : draft.headlineColor,
      textAlign: isCenteredLayout ? 'center' : 'left',
      letterSpacing: 0,
      lineHeight: 1.12,
      strokeColor: '#020617',
      strokeWidth: Math.max(4, Math.round(6 * baseScale)),
      hasShadow: true,
      shadowColor: 'rgba(0,0,0,0.85)',
      shadowBlur: 18,
      shadowOffsetX: 0,
      shadowOffsetY: 6,
    };
    layers.push(textLayer);
  });

  // Corner tag (EP 01 / PART 1 / 10:25)
  if (draft.cornerTag.trim()) {
    layers.push({
      id: `thumb-tag-${Date.now() + 20}`,
      type: 'text',
      name: 'Episode / Corner Tag',
      x: Math.round(width * 0.88),
      y: Math.round(height * 0.12),
      width: 240,
      height: 54,
      rotation: 0,
      opacity: 1,
      text: draft.cornerTag.trim(),
      fontFamily: 'Outfit',
      fontSize: Math.round(26 * baseScale),
      fontWeight: '800',
      color: '#FFFFFF',
      textAlign: 'right',
      letterSpacing: 1,
      lineHeight: 1.1,
      hasBgBadge: true,
      bgBadgeColor: '#0F172A',
      bgBadgeRadius: 10,
      bgBadgePaddingX: 16,
      bgBadgePaddingY: 8,
    });
  }

  // Channel / Brand footer text
  if (draft.channelName.trim()) {
    layers.push({
      id: `thumb-channel-${Date.now() + 30}`,
      type: 'text',
      name: 'Channel / Brand',
      x: isCenteredLayout ? Math.round(width * 0.5) : Math.round(width * 0.07),
      y: Math.round(isPortrait ? height * 0.84 : height * 0.88),
      width: Math.round(width * 0.6),
      height: 48,
      rotation: 0,
      opacity: 0.95,
      text: draft.channelName.trim(),
      fontFamily: draft.fontFamily,
      fontSize: Math.round(30 * baseScale),
      fontWeight: '700',
      color: '#F8FAFC',
      textAlign: isCenteredLayout ? 'center' : 'left',
      letterSpacing: 0.5,
      lineHeight: 1.15,
      strokeColor: '#020617',
      strokeWidth: 3,
      hasShadow: true,
      shadowColor: 'rgba(0,0,0,0.8)',
      shadowBlur: 10,
      shadowOffsetX: 0,
      shadowOffsetY: 3,
    });
  }

  return {
    id: `thumb-${Date.now()}`,
    title: `Thumbnail-${(draft.headline || 'MPR-Hub').slice(0, 24)}`,
    width,
    height,
    mode: 'advertisement',
    background: draft.backgroundImageUrl
      ? {
          type: 'ai-image',
          imageUrl: draft.backgroundImageUrl,
          gradient: draft.bgGradient,
          scrimOpacity: draft.scrimOpacity,
          scrimColor: '#020617',
          blur: 0,
        }
      : {
          type: 'gradient',
          gradient: draft.bgGradient,
          scrimOpacity: Math.min(draft.scrimOpacity, 0.35),
          scrimColor: '#020617',
          blur: 0,
        },
    layers,
    selectedLayerId: layers[1]?.id || layers[0]?.id || null,
  };
}
