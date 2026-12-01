export type DatingAccountType = 'single' | 'couple';
export type DatingGender = 'man' | 'woman' | 'non_binary' | 'couple';
export type LookingForPreference =
  | 'single_women'
  | 'single_men'
  | 'everyone'
  | 'couples'
  | 'friends_and_dates';
export type RelationshipGoal =
  | 'serious'
  | 'casual_dating'
  | 'couple_meetup'
  | 'friendship'
  | 'marriage';
export type LifestyleChoice = 'no' | 'social' | 'yes';
export type CoupleRelationshipStatus =
  | 'dating'
  | 'engaged'
  | 'married'
  | 'living_together'
  | 'none';
export type CoupleSeekingMode =
  | 'other_couples'
  | 'double_dates'
  | 'group_hangouts'
  | 'open_friends'
  | 'none';

export interface CoupleInfo {
  partnerOneName: string;
  partnerOneAge: number;
  partnerTwoName: string;
  partnerTwoAge: number;
  relationshipStatus: CoupleRelationshipStatus;
  togetherSince: string;
  coupleVibe: string;
  seekingMode: CoupleSeekingMode;
}

export type DatingPhotoVisibility = 'everyone' | 'matches_only';
export type DatingChatPermission = 'everyone' | 'matches_only';

export interface DatingPrivacySettings {
  photoVisibility: DatingPhotoVisibility;
  chatPermission: DatingChatPermission;
  hideAge: boolean;
  hideCity: boolean;
  hideCouplePartnerNames: boolean;
  incognitoDiscovery: boolean;
}

export const DEFAULT_DATING_PRIVACY: DatingPrivacySettings = {
  photoVisibility: 'everyone',
  chatPermission: 'everyone',
  hideAge: false,
  hideCity: false,
  hideCouplePartnerNames: false,
  incognitoDiscovery: false,
};

export interface DatingProfileDoc {
  profileId: string;
  ownerUid: string;
  accountType: DatingAccountType;
  displayName: string;
  age: number;
  gender: DatingGender;
  lookingFor: LookingForPreference;
  relationshipGoal: RelationshipGoal;
  city: string;
  occupation: string;
  education: string;
  bio: string;
  heightCm: number;
  drinking: LifestyleChoice;
  smoking: LifestyleChoice;
  languages: string[];
  interests: string[];
  coupleInfo: CoupleInfo;
  avatarEmoji: string;
  avatarGradient: string;
  photoUrl: string;
  is18PlusConfirmed: boolean;
  active: boolean;
  privacySettings?: DatingPrivacySettings;
  createdAt?: any;
  updatedAt?: any;
}

export interface DatingBlockDoc {
  blockId: string;
  blockerUid: string;
  blockedUid: string;
  blockedName: string;
  reason: string;
  createdAt?: any;
}

export type DatingLikeAction = 'like' | 'super_like' | 'pass';

export interface DatingLikeDoc {
  likeId: string;
  fromUid: string;
  toUid: string;
  fromName: string;
  toName: string;
  fromAccountType: DatingAccountType;
  action: DatingLikeAction;
  createdAt?: any;
  updatedAt?: any;
}

export type DatingMatchType = 'single_single' | 'single_couple' | 'couple_couple';

export interface DatingMatchDoc {
  matchId: string;
  userA: string;
  userB: string;
  userAName: string;
  userBName: string;
  matchType: DatingMatchType;
  status: 'active' | 'unmatched';
  createdAt?: any;
  updatedAt?: any;
}

export type ChatRoomType = 'single' | 'duo' | 'multiple';

export interface ChatRoomDoc {
  roomId: string;
  roomType: ChatRoomType;
  title: string;
  topic: string;
  creatorUid: string;
  memberUids: string[];
  memberNames: Record<string, string>;
  maxMembers: number;
  isPublicGroup: boolean;
  lastMessageText: string;
  lastMessageSender: string;
  lastMessageAt: number;
  createdAt?: any;
  updatedAt?: any;
}

export type ChatMessageType = 'text' | 'icebreaker' | 'date_invite';

export interface ChatMessageDoc {
  messageId: string;
  roomId: string;
  senderUid: string;
  senderName: string;
  senderType: DatingAccountType;
  messageType: ChatMessageType;
  text: string;
  replyToId: string;
  replyToText: string;
  replyToSender: string;
  dateVenue: string;
  dateTimeText: string;
  createdAt?: any;
}

export const INTEREST_OPTIONS = [
  'Coffee & Cafes',
  'Travel & Road Trips',
  'Music & Concerts',
  'Movies & Cinema',
  'Foodie & Cooking',
  'Art & Design',
  'Fitness & Yoga',
  'Photography',
  'Books & Poetry',
  'Weekend Double Dates',
  'Long Drives',
  'Board Games',
] as const;

export const LANGUAGE_OPTIONS = [
  'Bengali',
  'Hindi',
  'English',
  'Marathi',
  'Tamil',
  'Telugu',
  'Punjabi',
  'Gujarati',
] as const;

export const AVATAR_GRADIENTS: Array<{ id: string; label: string; className: string }> = [
  { id: 'rose-amber', label: 'Warm Sunset', className: 'from-rose-500 to-amber-500' },
  { id: 'crimson-plum', label: 'Velvet Rose', className: 'from-rose-600 to-pink-700' },
  { id: 'amber-gold', label: 'Golden Hour', className: 'from-amber-500 to-orange-600' },
  { id: 'emerald-teal', label: 'Forest Mint', className: 'from-emerald-500 to-teal-600' },
  { id: 'sky-indigo', label: 'Midnight Sky', className: 'from-sky-500 to-indigo-600' },
];

export const AVATAR_EMOJIS = ['❤️', '🌹', '✨', '🥂', '☕', '🌙', '🎶', '✈️', '🎨', '💑'];

export const DATING_ICEBREAKERS = [
  {
    en: 'What is your favorite weekend spot for coffee or dinner?',
    hi: 'वीकेंड पर कॉफ़ी या डिनर के लिए आपकी पसंदीदा जगह कौन सी है?',
    bn: 'উইকেন্ডে কফি বা ডিনারের জন্য আপনার সবচেয়ে পছন্দের জায়গা কোনটি?',
  },
  {
    en: 'If we plan a spontaneous road trip this Sunday, where are we going?',
    hi: 'अगर इस संडे अचानक रोड ट्रिप प्लान करें, तो कहाँ चलेंगे?',
    bn: 'এই রবিবার হঠাৎ রোড ট্রিপ প্ল্যান করলে কোথায় যাওয়া যায়?',
  },
  {
    en: 'Looking to meet warm couples & friends for double dates and board games!',
    hi: 'डबल डेट और मज़ेदार हैंगआउट के लिए अच्छे कपल्स व दोस्तों से जुड़ना चाहते हैं!',
    bn: 'ডাবল ডেট আর আড্ডার জন্য দারুণ কিছু কাপল ও বন্ধুর সাথে পরিচিত হতে চাই!',
  },
  {
    en: 'Tell me one movie or song that instantly puts you in a great mood.',
    hi: 'एक ऐसी फ़िल्म या गाना बताइए जो तुरंत आपका मूड अच्छा कर दे।',
    bn: 'এমন একটা সিনেমা বা গানের নাম বলুন যেটা শুনলেই মন ভালো হয়ে যায়।',
  },
];
