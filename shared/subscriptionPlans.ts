export type PlanId = string; // 'free' | 'pro_monthly' | 'pro_yearly' | custom planId

export type PlanDisplayMode = 'hybrid' | 'custom_only' | 'default_only';

export const PLAN_CONSTRAINTS = {
  PLAN_ID_REGEX: /^[a-zA-Z0-9_-]+$/,
  MAX_PLAN_ID_LEN: 128,
  MAX_NAME_LEN: 60,
  MAX_SUBTITLE_LEN: 120,
  MAX_BADGE_LEN: 40,
  MAX_FEATURES_LEN: 500,
  MAX_RZP_PLAN_LEN: 100,
  MIN_PRICE_INR: 1,
  MAX_PRICE_INR: 100000,
  MIN_DURATION_DAYS: 1,
  MAX_DURATION_DAYS: 3650,
  MAX_SORT_ORDER: 1000,
} as const;

export interface CustomPlanRecord {
  planId: string;
  name: string;
  subtitle: string;
  badge: string;
  priceInr: number;
  durationDays: number;
  featuresText: string;
  razorpayPlanId: string;
  active: boolean;
  sortOrder: number;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface PlanConfigSettingRecord {
  settingId: string;
  mode: PlanDisplayMode;
  updatedBy: string;
  updatedAt?: unknown;
}

export interface SubscriptionPlan {
  id: string;
  name: {
    en: string;
    hi: string;
    bn: string;
  };
  priceInr: number;
  amountPaise: number;
  durationDays: number;
  intervalLabel: {
    en: string;
    hi: string;
    bn: string;
  };
  badge?: {
    en: string;
    hi: string;
    bn: string;
  };
  subtitle?: string;
  features?: string[];
  razorpayPlanId?: string;
  isCustom?: boolean;
}

export const SUBSCRIPTION_PLANS: SubscriptionPlan[] = [
  {
    id: 'pro_monthly',
    name: {
      en: 'Pro Monthly',
      hi: 'प्रो मासिक',
      bn: 'প্রো মাসিক প্ল্যান',
    },
    priceInr: 99,
    amountPaise: 9900,
    durationDays: 30,
    intervalLabel: {
      en: '/ month',
      hi: '/ माह',
      bn: '/ মাস',
    },
    subtitle: '30 Days · Full Pro export access',
  },
  {
    id: 'pro_yearly',
    name: {
      en: 'Pro Yearly',
      hi: 'प्रो वार्षिक',
      bn: 'প্রো বার্ষিক প্ল্যান',
    },
    priceInr: 799,
    amountPaise: 79900,
    durationDays: 365,
    intervalLabel: {
      en: '/ year',
      hi: '/ वर्ष',
      bn: '/ বছর',
    },
    badge: {
      en: 'Save 33%',
      hi: '33% बचत',
      bn: '৩৩% সাশ্রয়',
    },
    subtitle: '365 Days · Best value for shops & studios',
  },
];

export function formatDurationLabel(durationDays: number): SubscriptionPlan['intervalLabel'] {
  if (durationDays === 30) {
    return { en: '/ 30 days', hi: '/ 30 दिन', bn: '/ ৩০ দিন' };
  }
  if (durationDays === 365) {
    return { en: '/ year', hi: '/ वर्ष', bn: '/ ১ বছর' };
  }
  if (durationDays === 1) {
    return { en: '/ 1 day', hi: '/ 1 दिन', bn: '/ ১ দিন' };
  }
  return {
    en: `/ ${durationDays} days`,
    hi: `/ ${durationDays} दिन`,
    bn: `/ ${durationDays} দিন`,
  };
}

export function customPlanToSubscriptionPlan(doc: CustomPlanRecord): SubscriptionPlan {
  const safePrice = Math.max(
    PLAN_CONSTRAINTS.MIN_PRICE_INR,
    Math.min(PLAN_CONSTRAINTS.MAX_PRICE_INR, Math.round(Number(doc.priceInr) || 1))
  );
  const safeDays = Math.max(
    PLAN_CONSTRAINTS.MIN_DURATION_DAYS,
    Math.min(PLAN_CONSTRAINTS.MAX_DURATION_DAYS, Math.round(Number(doc.durationDays) || 30))
  );
  const features = (doc.featuresText || '')
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter(Boolean);

  return {
    id: doc.planId,
    name: {
      en: doc.name,
      hi: doc.name,
      bn: doc.name,
    },
    priceInr: safePrice,
    amountPaise: safePrice * 100,
    durationDays: safeDays,
    intervalLabel: formatDurationLabel(safeDays),
    ...(doc.badge?.trim()
      ? {
          badge: {
            en: doc.badge.trim(),
            hi: doc.badge.trim(),
            bn: doc.badge.trim(),
          },
        }
      : {}),
    subtitle: doc.subtitle?.trim() || `${safeDays} Days · Full Pro access`,
    features: features.length > 0 ? features : undefined,
    razorpayPlanId: doc.razorpayPlanId?.trim() || undefined,
    isCustom: true,
  };
}

export function getPlanById(planId: string): SubscriptionPlan | undefined {
  return SUBSCRIPTION_PLANS.find((p) => p.id === planId);
}

export function formatPlanDisplayName(
  planId: string,
  activePlans: SubscriptionPlan[] = SUBSCRIPTION_PLANS
): string {
  if (!planId || planId === 'free') return 'Free Plan';
  const matched = activePlans.find((p) => p.id === planId) || getPlanById(planId);
  if (matched) return `${matched.name.en} (₹${matched.priceInr})`;
  return planId
    .replace(/^custom_/, '')
    .replace(/[_-]+/g, ' ')
    .replace(/\b\w/g, (c) => c.toUpperCase());
}
