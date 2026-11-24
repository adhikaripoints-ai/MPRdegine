export type FeedbackMood = 'delighted' | 'smooth' | 'neutral' | 'frustrated' | 'bug';

export type FeedbackCategory =
  | 'design_tools'
  | 'ai_studio'
  | 'export_print'
  | 'feature_idea'
  | 'bug_report';

export type FeedbackTag =
  | 'indic_fonts'
  | 'more_templates'
  | 'ai_backdrop'
  | 'mobile_ui'
  | 'id_cert_studio'
  | 'qr_upi'
  | 'export_quality'
  | 'pricing';

export type FeedbackStatus = 'new' | 'reviewing' | 'planned' | 'shipped';

export interface FeedbackEntryDoc {
  feedbackId: string;
  userId: string;
  authorName: string;
  userEmail: string;
  mood: FeedbackMood;
  rating: number;
  category: FeedbackCategory;
  tags: FeedbackTag[];
  message: string;
  canvasContext: string;
  status: FeedbackStatus;
  adminReply: string;
  createdAt?: any;
  updatedAt?: any;
}

export const FEEDBACK_CONSTRAINTS = {
  MIN_MESSAGE_LEN: 5,
  MAX_MESSAGE_LEN: 800,
  MAX_TAGS: 4,
  MAX_AUTHOR_NAME_LEN: 80,
  MAX_EMAIL_LEN: 150,
  MAX_CONTEXT_LEN: 140,
  MAX_REPLY_LEN: 500,
} as const;

export const ALLOWED_FEEDBACK_TAGS: readonly FeedbackTag[] = [
  'indic_fonts',
  'more_templates',
  'ai_backdrop',
  'mobile_ui',
  'id_cert_studio',
  'qr_upi',
  'export_quality',
  'pricing',
] as const;

export const FEEDBACK_MOODS: Array<{
  id: FeedbackMood;
  defaultRating: number;
  label: { en: string; hi: string; bn: string };
}> = [
  { id: 'delighted', defaultRating: 5, label: { en: 'Love It', hi: 'शानदार', bn: 'দারুণ' } },
  { id: 'smooth', defaultRating: 4, label: { en: 'Smooth', hi: 'बढ़िया', bn: 'ভালো' } },
  { id: 'neutral', defaultRating: 3, label: { en: 'Okay', hi: 'ठीक है', bn: 'মোটামুটি' } },
  { id: 'frustrated', defaultRating: 2, label: { en: 'Needs Work', hi: 'सुधार चाहिए', bn: 'উন্নতি চাই' } },
  { id: 'bug', defaultRating: 2, label: { en: 'Bug Found', hi: 'समस्या / बग', bn: 'বাগ / সমস্যা' } },
];

export const FEEDBACK_CATEGORIES: Array<{
  id: FeedbackCategory;
  label: { en: string; hi: string; bn: string };
}> = [
  { id: 'design_tools', label: { en: 'Design Canvas', hi: 'डिज़ाइन टूल्स', bn: 'ডিজাইন টুলস' } },
  { id: 'ai_studio', label: { en: 'AI Photo Studio', hi: 'AI फ़ोटो स्टूडियो', bn: 'AI ফটো স্টুডিও' } },
  { id: 'export_print', label: { en: 'Export & Print', hi: 'एक्सपोर्ट व प्रिंट', bn: 'এক্সপোর্ট ও প্রিন্ট' } },
  { id: 'feature_idea', label: { en: 'Feature Idea', hi: 'नया आइडिया', bn: 'নতুন ফিচার' } },
  { id: 'bug_report', label: { en: 'Issue Report', hi: 'त्रुटि रिपोर्ट', bn: 'সমস্যা রিপোর্ট' } },
];

export const FEEDBACK_TAG_LABELS: Record<
  FeedbackTag,
  { en: string; hi: string; bn: string }
> = {
  indic_fonts: { en: 'Hindi / Bengali Fonts', hi: 'हिन्दी / बांग्ला फ़ॉन्ट', bn: 'বাংলা / हिन्दी ফন্ট' },
  more_templates: { en: 'More Templates', hi: 'और टेम्पलेट', bn: 'আরও টেমপ্লেট' },
  ai_backdrop: { en: 'AI Backdrops', hi: 'AI बैकग्राउंड', bn: 'AI ব্যাকগ্রাউন্ড' },
  mobile_ui: { en: 'Mobile Experience', hi: 'मोबाइल अनुभव', bn: 'মোবাইল অভিজ্ঞতা' },
  id_cert_studio: { en: 'ID & Certificate', hi: 'ID व सर्टिफिकेट', bn: 'আইডি ও সার্টিফিকেট' },
  qr_upi: { en: 'QR & UPI Tools', hi: 'QR व UPI टूल्स', bn: 'QR ও UPI টুলস' },
  export_quality: { en: 'Print HD Quality', hi: 'HD प्रिंट क्वालिटी', bn: 'HD প্রিন্ট কোয়ালিটি' },
  pricing: { en: 'Plans & Checkout', hi: 'प्लान व पेमेंट', bn: 'প্ল্যান ও পেমেন্ট' },
};

export const FEEDBACK_STATUS_LABELS: Record<
  FeedbackStatus,
  { en: string; hi: string; bn: string }
> = {
  new: { en: 'Received', hi: 'प्राप्त हुआ', bn: 'গৃহীত হয়েছে' },
  reviewing: { en: 'Reviewing', hi: 'समीक्षा में', bn: 'পর্যালোচনায়' },
  planned: { en: 'Planned', hi: 'योजनाबद्ध', bn: 'পরিকল্পিত' },
  shipped: { en: 'Shipped', hi: 'लागू हो गया', bn: 'যুক্ত হয়েছে' },
};

export function toTimestampMillis(ts: any): number {
  if (!ts) return 0;
  if (typeof ts?.toMillis === 'function') return ts.toMillis();
  if (typeof ts?.seconds === 'number') return ts.seconds * 1000;
  if (typeof ts === 'number') return ts;
  const parsed = Date.parse(String(ts));
  return Number.isFinite(parsed) ? parsed : 0;
}
