export type PlanId = 'free' | 'pro_monthly' | 'pro_yearly';

export interface SubscriptionPlan {
  id: Exclude<PlanId, 'free'>;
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
  },
];

export function getPlanById(planId: string): SubscriptionPlan | undefined {
  return SUBSCRIPTION_PLANS.find((p) => p.id === planId);
}
