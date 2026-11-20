import React, { createContext, useContext, useState, useEffect, useCallback, useMemo } from 'react';
import { PlanId, SUBSCRIPTION_PLANS, SubscriptionPlan } from '../../shared/subscriptionPlans';
import { useAuth } from './AuthContext';

const PRO_STORAGE_KEY = 'bharat_design_pro_session_v1';

export interface ProStatusData {
  active: boolean;
  planId?: Exclude<PlanId, 'free'>;
  paymentId?: string;
  referenceId?: string;
  checkoutType?: 'order' | 'subscription';
  customerName?: string;
  customerEmail?: string;
  issuedAt?: number;
  expiresAt?: number;
  token?: string;
}

interface SubscriptionContextValue {
  isPro: boolean;
  proStatus: ProStatusData;
  razorpayConfigured: boolean;
  razorpayMode: 'live' | 'test' | 'unconfigured';
  subscriptionsEnabled: boolean;
  plans: SubscriptionPlan[];
  loadingStatus: boolean;
  isPricingOpen: boolean;
  upgradeReason: string | null;
  openPricing: (reason?: string) => void;
  closePricing: () => void;
  activatePro: (status: ProStatusData) => void;
  clearProSession: () => void;
  refreshStatus: () => Promise<void>;
}

const SubscriptionContext = createContext<SubscriptionContextValue | undefined>(undefined);

export const SubscriptionProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { userProfile } = useAuth();
  const [proStatus, setProStatus] = useState<ProStatusData>({ active: false });
  const [razorpayConfigured, setRazorpayConfigured] = useState(false);
  const [razorpayMode, setRazorpayMode] = useState<'live' | 'test' | 'unconfigured'>('unconfigured');
  const [subscriptionsEnabled, setSubscriptionsEnabled] = useState(false);
  const [plans, setPlans] = useState<SubscriptionPlan[]>(SUBSCRIPTION_PLANS);
  const [loadingStatus, setLoadingStatus] = useState(true);
  const [isPricingOpen, setIsPricingOpen] = useState(false);
  const [upgradeReason, setUpgradeReason] = useState<string | null>(null);

  const refreshStatus = useCallback(async () => {
    setLoadingStatus(true);
    try {
      const res = await fetch('/api/razorpay/status');
      if (res.ok) {
        const data = await res.json();
        setRazorpayConfigured(Boolean(data.configured));
        setRazorpayMode(data.mode || 'unconfigured');
        setSubscriptionsEnabled(Boolean(data.subscriptionsEnabled));
        if (Array.isArray(data.plans) && data.plans.length > 0) {
          setPlans(data.plans);
        }
      }

      // Verify any saved Pro token with server
      const savedRaw = localStorage.getItem(PRO_STORAGE_KEY);
      if (savedRaw) {
        try {
          const saved = JSON.parse(savedRaw) as ProStatusData;
          if (saved?.token) {
            const verifyRes = await fetch('/api/razorpay/verify', {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({ action: 'verify-token', token: saved.token }),
            });
            if (verifyRes.ok) {
              const verifyData = await verifyRes.json();
              if (verifyData?.valid && verifyData?.proStatus?.active) {
                setProStatus(verifyData.proStatus);
              } else {
                localStorage.removeItem(PRO_STORAGE_KEY);
                setProStatus({ active: false });
              }
            }
          }
        } catch {
          localStorage.removeItem(PRO_STORAGE_KEY);
        }
      }
    } catch {
      // Offline or unavailable: keep Free Design Mode active
    } finally {
      setLoadingStatus(false);
    }
  }, []);

  useEffect(() => {
    refreshStatus();
  }, [refreshStatus]);

  const openPricing = useCallback((reason?: string) => {
    setUpgradeReason(reason || null);
    setIsPricingOpen(true);
  }, []);

  const closePricing = useCallback(() => {
    setIsPricingOpen(false);
    setUpgradeReason(null);
  }, []);

  const activatePro = useCallback((status: ProStatusData) => {
    setProStatus(status);
    try {
      localStorage.setItem(PRO_STORAGE_KEY, JSON.stringify(status));
    } catch {
      // Ignore storage quota errors
    }
  }, []);

  const clearProSession = useCallback(() => {
    setProStatus({ active: false });
    try {
      localStorage.removeItem(PRO_STORAGE_KEY);
    } catch {
      // Ignore
    }
  }, []);

  // Sync Pro access from verified Firestore user profile (including Admin grants & cross-device sync)
  const firestoreProActive = Boolean(
    userProfile &&
      userProfile.status === 'active' &&
      userProfile.plan !== 'free' &&
      userProfile.planExpiresAt > Date.now()
  );

  const effectiveProStatus = useMemo<ProStatusData>(() => {
    if (proStatus.active && (!proStatus.expiresAt || proStatus.expiresAt > Date.now())) {
      return proStatus;
    }
    if (firestoreProActive && userProfile && userProfile.plan !== 'free') {
      return {
        active: true,
        planId: userProfile.plan,
        paymentId: userProfile.activeSubId || 'Verified Account',
        referenceId: userProfile.activeSubId,
        customerName: userProfile.displayName,
        customerEmail: userProfile.email,
        expiresAt: userProfile.planExpiresAt,
      };
    }
    return { active: false };
  }, [proStatus, firestoreProActive, userProfile]);

  const isPro = Boolean(
    effectiveProStatus.active &&
      (!effectiveProStatus.expiresAt || effectiveProStatus.expiresAt > Date.now())
  );

  return (
    <SubscriptionContext.Provider
      value={{
        isPro,
        proStatus: effectiveProStatus,
        razorpayConfigured,
        razorpayMode,
        subscriptionsEnabled,
        plans,
        loadingStatus,
        isPricingOpen,
        upgradeReason,
        openPricing,
        closePricing,
        activatePro,
        clearProSession,
        refreshStatus,
      }}
    >
      {children}
    </SubscriptionContext.Provider>
  );
};

export function useSubscription() {
  const ctx = useContext(SubscriptionContext);
  if (!ctx) {
    throw new Error('useSubscription must be used within a SubscriptionProvider');
  }
  return ctx;
}
