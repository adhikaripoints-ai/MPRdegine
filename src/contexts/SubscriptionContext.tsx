import React, { createContext, useContext, useState, useEffect, useCallback, useMemo } from 'react';
import { collection, doc, onSnapshot, query, where } from 'firebase/firestore';
import {
  CustomPlanRecord,
  PlanConfigSettingRecord,
  PlanDisplayMode,
  PlanId,
  SUBSCRIPTION_PLANS,
  SubscriptionPlan,
  customPlanToSubscriptionPlan,
} from '../../shared/subscriptionPlans';
import { useAuth } from './AuthContext';
import { IS_ISOLATED_TEST_TAB, OperationType, db, handleFirestoreError } from '../firebase';
import { isValidSignedTokenShape, reportSecurityAlert } from '../utils/securityShield';

const PRO_STORAGE_KEY = 'bharat_design_pro_session_v1';
const getProStorage = (): Storage => (IS_ISOLATED_TEST_TAB ? sessionStorage : localStorage);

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

export interface PendingCallbackResult {
  type: 'success' | 'error';
  proStatus?: ProStatusData;
  message?: string;
}

export type AccessGateState =
  | 'admin'
  | 'paid_pro'
  | 'trial_active'
  | 'trial_loading'
  | 'login_required'
  | 'subscription_required';

interface SubscriptionContextValue {
  isPro: boolean;
  isPaidPro: boolean;
  isTrialActive: boolean;
  hasToolAccess: boolean;
  accessGateState: AccessGateState;
  accessLoading: boolean;
  proStatus: ProStatusData;
  razorpayConfigured: boolean;
  hasRazorpayKeyId: boolean;
  hasRazorpayKeySecret: boolean;
  razorpayKeyFormatValid: boolean;
  razorpayKeyHint: string | null;
  razorpayAuthStatus: 'unchecked' | 'valid' | 'invalid' | 'error';
  razorpayAuthMessage: string | null;
  razorpayMode: 'live' | 'test' | 'unconfigured';
  subscriptionsEnabled: boolean;
  plans: SubscriptionPlan[];
  customPlans: CustomPlanRecord[];
  planMode: PlanDisplayMode;
  loadingStatus: boolean;
  loadingCustomPlans: boolean;
  isPricingOpen: boolean;
  upgradeReason: string | null;
  pendingCallbackResult: PendingCallbackResult | null;
  clearPendingCallbackResult: () => void;
  openPricing: (reason?: string) => void;
  closePricing: () => void;
  activatePro: (status: ProStatusData) => void;
  clearProSession: () => void;
  refreshStatus: (verifyAuth?: boolean) => Promise<void>;
}

const SubscriptionContext = createContext<SubscriptionContextValue | undefined>(undefined);

export const SubscriptionProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const {
    authReady,
    firebaseUser,
    userProfile,
    isAdmin,
    needsPinRegistration,
    trialStatus,
  } = useAuth();
  const [proStatus, setProStatus] = useState<ProStatusData>({ active: false });
  const [razorpayConfigured, setRazorpayConfigured] = useState(false);
  const [hasRazorpayKeyId, setHasRazorpayKeyId] = useState(false);
  const [hasRazorpayKeySecret, setHasRazorpayKeySecret] = useState(false);
  const [razorpayKeyFormatValid, setRazorpayKeyFormatValid] = useState(false);
  const [razorpayKeyHint, setRazorpayKeyHint] = useState<string | null>(null);
  const [razorpayAuthStatus, setRazorpayAuthStatus] = useState<'unchecked' | 'valid' | 'invalid' | 'error'>('unchecked');
  const [razorpayAuthMessage, setRazorpayAuthMessage] = useState<string | null>(null);
  const [razorpayMode, setRazorpayMode] = useState<'live' | 'test' | 'unconfigured'>('unconfigured');
  const [subscriptionsEnabled, setSubscriptionsEnabled] = useState(false);
  const [defaultPlans, setDefaultPlans] = useState<SubscriptionPlan[]>(SUBSCRIPTION_PLANS);
  const [customPlans, setCustomPlans] = useState<CustomPlanRecord[]>([]);
  const [planMode, setPlanMode] = useState<PlanDisplayMode>('hybrid');
  const [loadingStatus, setLoadingStatus] = useState(true);
  const [loadingCustomPlans, setLoadingCustomPlans] = useState(true);
  const [isPricingOpen, setIsPricingOpen] = useState(false);
  const [upgradeReason, setUpgradeReason] = useState<string | null>(null);
  const [pendingCallbackResult, setPendingCallbackResult] = useState<PendingCallbackResult | null>(
    null
  );

  const refreshStatus = useCallback(async (verifyAuth = false) => {
    setLoadingStatus(true);
    try {
      const res = await fetch(verifyAuth ? '/api/razorpay/status?verify=1' : '/api/razorpay/status');
      if (res.ok) {
        const data = await res.json();
        setRazorpayConfigured(Boolean(data.configured));
        setHasRazorpayKeyId(Boolean(data.hasKeyId));
        setHasRazorpayKeySecret(Boolean(data.hasKeySecret));
        setRazorpayKeyFormatValid(Boolean(data.keyFormatValid));
        setRazorpayKeyHint(typeof data.keyIdHint === 'string' ? data.keyIdHint : null);
        if (data.authStatus) {
          setRazorpayAuthStatus(data.authStatus);
        }
        setRazorpayAuthMessage(typeof data.authMessage === 'string' ? data.authMessage : null);
        setRazorpayMode(data.mode || 'unconfigured');
        setSubscriptionsEnabled(Boolean(data.subscriptionsEnabled));
        if (Array.isArray(data.plans) && data.plans.length > 0) {
          setDefaultPlans(data.plans);
        }
      }

      // Verify any saved Pro token with server & detect localStorage tampering
      const savedRaw = getProStorage().getItem(PRO_STORAGE_KEY);
      if (savedRaw) {
        try {
          const saved = JSON.parse(savedRaw) as ProStatusData;
          if (!isValidSignedTokenShape(saved?.token)) {
            getProStorage().removeItem(PRO_STORAGE_KEY);
            setProStatus({ active: false });
            void reportSecurityAlert({
              category: 'tamper_attempt',
              severity: 'high',
              source: 'payment_guard',
              title: 'Tampered Pro Storage Session Purged',
              detail: 'Client storage contained an unsigned or malformed Pro session payload.',
              blocked: true,
            });
          } else {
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
                getProStorage().removeItem(PRO_STORAGE_KEY);
                setProStatus({ active: false });
                void reportSecurityAlert({
                  category: 'payment_tamper',
                  severity: 'high',
                  source: 'payment_guard',
                  title: 'Invalid Pro Token Rejected by Server',
                  detail: 'Saved Pro session token failed HMAC server verification and was revoked.',
                  blocked: true,
                });
              }
            }
          }
        } catch {
          getProStorage().removeItem(PRO_STORAGE_KEY);
          setProStatus({ active: false });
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

  // Watch cross-tab / DevTools storage modifications to Pro session key
  useEffect(() => {
    if (typeof window === 'undefined') return;
    const handleStorageTamper = (ev: StorageEvent) => {
      if (ev.key !== PRO_STORAGE_KEY) return;
      if (!ev.newValue) {
        setProStatus({ active: false });
        return;
      }
      try {
        const parsed = JSON.parse(ev.newValue) as ProStatusData;
        if (!isValidSignedTokenShape(parsed?.token)) {
          getProStorage().removeItem(PRO_STORAGE_KEY);
          setProStatus({ active: false });
          void reportSecurityAlert({
            category: 'tamper_attempt',
            severity: 'high',
            source: 'client_shield',
            title: 'Direct Storage Pro Tampering Blocked',
            detail: 'Unauthorized localStorage modification of Pro entitlement was reverted.',
            blocked: true,
          });
        } else {
          void refreshStatus();
        }
      } catch {
        getProStorage().removeItem(PRO_STORAGE_KEY);
        setProStatus({ active: false });
      }
    };
    window.addEventListener('storage', handleStorageTamper);
    return () => window.removeEventListener('storage', handleStorageTamper);
  }, [refreshStatus]);

  useEffect(() => {
    if (typeof window === 'undefined' || !window.location.hash) return;
    const rawHash = window.location.hash.replace(/^#/, '');
    if (!rawHash.includes('razorpay_success=') && !rawHash.includes('razorpay_error=')) {
      return;
    }

    const params = new URLSearchParams(rawHash);
    window.history.replaceState(null, '', window.location.pathname + window.location.search);

    if (params.get('razorpay_success') === '1') {
      const token = params.get('token') || '';
      if (!isValidSignedTokenShape(token)) {
        setProStatus({ active: false });
        setPendingCallbackResult({
          type: 'error',
          message: 'Payment verification token missing or tampered.',
        });
        setIsPricingOpen(true);
        void reportSecurityAlert({
          category: 'payment_tamper',
          severity: 'critical',
          source: 'payment_guard',
          title: 'Forged Payment Redirect Hash Blocked',
          detail: 'Attempted #razorpay_success=1 bypass without a valid signed verification token.',
          blocked: true,
        });
        return;
      }

      // Strictly verify callback token with server before granting Pro status
      void (async () => {
        try {
          const verifyRes = await fetch('/api/razorpay/verify', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ action: 'verify-token', token }),
          });
          const verifyData = verifyRes.ok ? await verifyRes.json() : null;
          if (verifyData?.valid && verifyData?.proStatus?.active) {
            const verifiedStatus: ProStatusData = verifyData.proStatus;
            setProStatus(verifiedStatus);
            try {
              getProStorage().setItem(PRO_STORAGE_KEY, JSON.stringify(verifiedStatus));
            } catch {
              // Ignore storage errors
            }
            setPendingCallbackResult({ type: 'success', proStatus: verifiedStatus });
            setIsPricingOpen(true);
          } else {
            getProStorage().removeItem(PRO_STORAGE_KEY);
            setProStatus({ active: false });
            setPendingCallbackResult({
              type: 'error',
              message: 'Payment signature could not be verified.',
            });
            setIsPricingOpen(true);
            void reportSecurityAlert({
              category: 'payment_tamper',
              severity: 'critical',
              source: 'payment_guard',
              title: 'Invalid Payment Redirect Token Blocked',
              detail: 'URL callback token failed server HMAC verification.',
              blocked: true,
            });
          }
        } catch {
          setPendingCallbackResult({
            type: 'error',
            message: 'Unable to verify payment token with server.',
          });
          setIsPricingOpen(true);
        }
      })();
      return;
    }

    const err = params.get('razorpay_error');
    if (err) {
      setPendingCallbackResult({ type: 'error', message: err.slice(0, 200) });
      setIsPricingOpen(true);
    }
  }, []);

  // Load Admin-managed Custom Plans and Plan Display Mode after authReady;
  // use unary reads for public guests and live watch streams only when signed-in or viewing pricing.
  useEffect(() => {
    if (!authReady) return;
    let cancelled = false;

    const activePlansQuery = query(
      collection(db, 'custom_plans'),
      where('active', '==', true)
    );
    const modeDocRef = doc(db, 'site_settings', 'plans_config');

    const applyPlansSnap = (docs: any[]) => {
      const items = docs
        .map((d) => d.data() as CustomPlanRecord)
        .sort((a, b) => (a.sortOrder ?? 100) - (b.sortOrder ?? 100));
      setCustomPlans(items);
      setLoadingCustomPlans(false);
    };

    const applyModeData = (data: PlanConfigSettingRecord | undefined) => {
      if (
        data &&
        (data.mode === 'hybrid' || data.mode === 'custom_only' || data.mode === 'default_only')
      ) {
        setPlanMode(data.mode);
      } else {
        setPlanMode('hybrid');
      }
    };

    const isTransientUnavailable = (err: unknown): boolean => {
      const code = (err as { code?: string })?.code || '';
      const msg = (err instanceof Error ? err.message : String(err)).toLowerCase();
      return (
        code === 'unavailable' ||
        msg.includes('unavailable') ||
        msg.includes('offline') ||
        msg.includes('network')
      );
    };

    const shouldUseLiveListeners = Boolean(
      (firebaseUser && firebaseUser.emailVerified) || isPricingOpen
    );

    if (!shouldUseLiveListeners) {
      void Promise.all([
        import('firebase/firestore').then(({ getDocs }) => getDocs(activePlansQuery)),
        import('firebase/firestore').then(({ getDoc }) => getDoc(modeDocRef)),
      ])
        .then(([plansSnap, modeSnap]) => {
          if (cancelled) return;
          applyPlansSnap(plansSnap.docs);
          applyModeData(modeSnap.exists() ? (modeSnap.data() as PlanConfigSettingRecord) : undefined);
        })
        .catch((error) => {
          if (cancelled) return;
          setLoadingCustomPlans(false);
          if (!isTransientUnavailable(error)) {
            handleFirestoreError(error, OperationType.LIST, 'custom_plans');
          }
        });
      return () => {
        cancelled = true;
      };
    }

    const unsubPlans = onSnapshot(
      activePlansQuery,
      (snap) => {
        if (!cancelled) applyPlansSnap(snap.docs);
      },
      (error) => {
        setLoadingCustomPlans(false);
        if (!isTransientUnavailable(error)) {
          handleFirestoreError(error, OperationType.LIST, 'custom_plans');
        }
      }
    );

    const unsubMode = onSnapshot(
      modeDocRef,
      (snap) => {
        if (!cancelled) {
          applyModeData(snap.exists() ? (snap.data() as PlanConfigSettingRecord) : undefined);
        }
      },
      (error) => {
        if (!isTransientUnavailable(error)) {
          handleFirestoreError(error, OperationType.GET, 'site_settings/plans_config');
        }
      }
    );

    return () => {
      cancelled = true;
      unsubPlans();
      unsubMode();
    };
  }, [authReady, firebaseUser, isPricingOpen]);

  const plans = useMemo<SubscriptionPlan[]>(() => {
    const mappedCustom = customPlans.map(customPlanToSubscriptionPlan);
    if (planMode === 'default_only') {
      return defaultPlans;
    }
    if (planMode === 'custom_only') {
      return mappedCustom;
    }
    // Hybrid mode: show custom plans + default plans (prevent duplicate IDs)
    const customIds = new Set(mappedCustom.map((p) => p.id));
    return [...mappedCustom, ...defaultPlans.filter((p) => !customIds.has(p.id))];
  }, [customPlans, defaultPlans, planMode]);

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
      getProStorage().setItem(PRO_STORAGE_KEY, JSON.stringify(status));
    } catch {
      // Ignore storage quota errors
    }
  }, []);

  const clearProSession = useCallback(() => {
    setProStatus({ active: false });
    try {
      getProStorage().removeItem(PRO_STORAGE_KEY);
    } catch {
      // Ignore
    }
  }, []);

  // Verified active user identity (required for both paid Pro and 5-minute trial)
  const isVerifiedActiveUser = Boolean(
    firebaseUser?.emailVerified &&
      userProfile &&
      userProfile.status === 'active' &&
      !needsPinRegistration
  );

  // Sync Pro access from verified Firestore user profile (including Admin grants & cross-device sync)
  const firestoreProActive = Boolean(
    isVerifiedActiveUser &&
      userProfile &&
      userProfile.plan !== 'free' &&
      userProfile.planExpiresAt > Date.now()
  );

  const effectiveProStatus = useMemo<ProStatusData>(() => {
    if (!isVerifiedActiveUser) {
      return { active: false };
    }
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
  }, [isVerifiedActiveUser, proStatus, firestoreProActive, userProfile]);

  const isPaidPro = Boolean(
    isVerifiedActiveUser &&
      effectiveProStatus.active &&
      (!effectiveProStatus.expiresAt || effectiveProStatus.expiresAt > Date.now())
  );

  const isTrialActive = Boolean(
    !isAdmin && !isPaidPro && isVerifiedActiveUser && trialStatus === 'active'
  );

  const accessLoading = Boolean(
    !authReady ||
      (!isAdmin && !isPaidPro && isVerifiedActiveUser && trialStatus === 'loading')
  );

  const accessGateState: AccessGateState = useMemo(() => {
    if (isAdmin) return 'admin';
    if (isPaidPro) return 'paid_pro';
    if (!authReady) return 'trial_loading';
    if (!isVerifiedActiveUser) return 'login_required';
    if (trialStatus === 'loading') return 'trial_loading';
    if (trialStatus === 'active') return 'trial_active';
    return 'subscription_required';
  }, [isAdmin, isPaidPro, authReady, isVerifiedActiveUser, trialStatus]);

  const hasToolAccess = Boolean(isAdmin || isPaidPro || isTrialActive);
  // All tools including Pro 2x/3x exports work for Admin, Paid Pro, and during the 5-min trial
  const isPro = hasToolAccess;

  return (
    <SubscriptionContext.Provider
      value={{
        isPro,
        isPaidPro,
        isTrialActive,
        hasToolAccess,
        accessGateState,
        accessLoading,
        proStatus: effectiveProStatus,
        razorpayConfigured,
        hasRazorpayKeyId,
        hasRazorpayKeySecret,
        razorpayKeyFormatValid,
        razorpayKeyHint,
        razorpayAuthStatus,
        razorpayAuthMessage,
        razorpayMode,
        subscriptionsEnabled,
        plans,
        customPlans,
        planMode,
        loadingStatus,
        loadingCustomPlans,
        isPricingOpen,
        upgradeReason,
        pendingCallbackResult,
        clearPendingCallbackResult: () => setPendingCallbackResult(null),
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
