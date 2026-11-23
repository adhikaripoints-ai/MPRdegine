import { SubscriptionPlan } from '../../shared/subscriptionPlans';
import { ProStatusData } from '../contexts/SubscriptionContext';

declare global {
  interface Window {
    Razorpay?: new (options: Record<string, unknown>) => {
      open: () => void;
      on: (event: string, cb: (resp: any) => void) => void;
    };
  }
}

export const PENDING_CHECKOUT_STORAGE_KEY = 'bharat_design_pending_checkout_v1';

export interface PendingCheckoutData {
  planId: string;
  initiatedSubId: string | null;
  plan: SubscriptionPlan;
  createdAt: number;
}

export type RazorpayPreferredMethod = 'all' | 'upi' | 'card' | 'netbanking';

export interface RazorpayCheckoutParams {
  plan: SubscriptionPlan;
  firebaseIdToken: string;
  initiatedSubId?: string | null;
  customerName?: string;
  customerEmail?: string;
  customerPhone?: string;
  preferredMethod?: RazorpayPreferredMethod;
  onSuccess: (proStatus: ProStatusData) => void;
  onError: (message: string) => void;
  onDismiss?: () => void;
}

/**
 * Returns the public Razorpay Key ID from Vite client environment if provided.
 * Server-configured RAZORPAY_KEY_ID is also fetched securely via /api/razorpay/*.
 */
export function getEnvRazorpayKeyId(): string {
  const clientKey = import.meta.env?.VITE_RAZORPAY_KEY_ID;
  return typeof clientKey === 'string' ? clientKey.trim() : '';
}

/**
 * Dynamically loads the official Razorpay Checkout script once.
 */
export function loadRazorpaySdk(): Promise<boolean> {
  return new Promise((resolve) => {
    if (window.Razorpay) {
      resolve(true);
      return;
    }

    const existing = document.querySelector<HTMLScriptElement>(
      'script[src="https://checkout.razorpay.com/v1/checkout.js"]'
    );
    if (existing) {
      existing.addEventListener('load', () => resolve(Boolean(window.Razorpay)));
      existing.addEventListener('error', () => resolve(false));
      return;
    }

    const script = document.createElement('script');
    script.src = 'https://checkout.razorpay.com/v1/checkout.js';
    script.async = true;
    script.onload = () => resolve(Boolean(window.Razorpay));
    script.onerror = () => resolve(false);
    document.body.appendChild(script);
  });
}

/**
 * Creates a Razorpay order/subscription on the server, opens the Razorpay Checkout
 * window using RAZORPAY_KEY_ID (from server env or VITE_RAZORPAY_KEY_ID), and
 * verifies the HMAC-SHA256 payment signature before unlocking Pro access.
 */
export async function triggerRazorpayCheckout({
  plan,
  firebaseIdToken,
  initiatedSubId = null,
  customerName = '',
  customerEmail = '',
  customerPhone = '',
  preferredMethod = 'all',
  onSuccess,
  onError,
  onDismiss,
}: RazorpayCheckoutParams): Promise<void> {
  if (!firebaseIdToken || !firebaseIdToken.trim()) {
    onError(
      'Login is strictly required before payment. Please sign in with your verified account first.'
    );
    return;
  }

  const sdkLoaded = await loadRazorpaySdk();
  if (!sdkLoaded || !window.Razorpay) {
    onError(
      'Could not load Razorpay Checkout SDK. Please check your internet connection or disable ad-blockers.'
    );
    return;
  }

  const res = await fetch('/api/razorpay/create-checkout', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      planId: plan.id,
      firebaseIdToken: firebaseIdToken.trim(),
      customerName: customerName.trim(),
      customerEmail: customerEmail.trim(),
      customerPhone: customerPhone.trim(),
    }),
  });

  const data = await res.json().catch(() => ({}));
  if (!res.ok || !data.success) {
    onError(data.error || 'Failed to initialize Razorpay payment.');
    return;
  }

  const resolvedKeyId =
    (typeof data.keyId === 'string' && data.keyId.trim()) || getEnvRazorpayKeyId();

  if (!resolvedKeyId) {
    onError(
      'RAZORPAY_KEY_ID is missing. Add RAZORPAY_KEY_ID in your environment variables and redeploy.'
    );
    return;
  }

  const cleanName = customerName.trim();
  const cleanEmail = customerEmail.trim();
  const rawDigits = customerPhone.replace(/\D/g, '');
  const cleanContact =
    rawDigits.length === 10
      ? `+91${rawDigits}`
      : rawDigits.length >= 11 && rawDigits.length <= 13
      ? `+${rawDigits}`
      : customerPhone.trim();

  const prefill: Record<string, string> = {};
  if (cleanName) prefill.name = cleanName;
  if (cleanEmail) prefill.email = cleanEmail;
  if (cleanContact) prefill.contact = cleanContact;

  const options: Record<string, unknown> = {
    key: resolvedKeyId,
    name: 'Bharat Design',
    description: `${plan.name.en} — Pro Membership`,
    prefill,
    timeout: 900, // Keep checkout modal active for up to 15 minutes
    retry: {
      enabled: true,
      max_count: 5,
    },
    theme: {
      color: '#f59e0b',
    },
    modal: {
      ondismiss: () => {
        onDismiss?.();
      },
    },
    handler: async (paymentResponse: any) => {
      try {
        const verifyRes = await fetch('/api/razorpay/verify', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            planId: plan.id,
            razorpay_payment_id: paymentResponse.razorpay_payment_id,
            razorpay_order_id: paymentResponse.razorpay_order_id,
            razorpay_subscription_id: paymentResponse.razorpay_subscription_id,
            razorpay_signature: paymentResponse.razorpay_signature,
            customerName: cleanName,
            customerEmail: cleanEmail,
            customerPhone: cleanContact,
          }),
        });

        const verifyData = await verifyRes.json().catch(() => ({}));
        if (!verifyRes.ok || !verifyData.success || !verifyData.proStatus?.active) {
          onError(
            verifyData.error ||
              'Payment verification failed on server. Please contact support if amount was debited.'
          );
          return;
        }

        onSuccess(verifyData.proStatus);
      } catch (err: any) {
        onError(err?.message || 'Payment verification request failed.');
      }
    },
  };

  if (preferredMethod && preferredMethod !== 'all') {
    const blockLabel =
      preferredMethod === 'upi'
        ? 'Pay Using UPI (Recommended)'
        : preferredMethod === 'card'
        ? 'Pay Using Card'
        : 'Pay Using NetBanking';
    options.config = {
      display: {
        blocks: {
          preferred: {
            name: blockLabel,
            instruments: [{ method: preferredMethod }],
          },
        },
        sequence: ['block.preferred'],
        preferences: {
          show_default_blocks: true,
        },
      },
    };
  }

  if (data.checkoutType === 'subscription' && data.subscriptionId) {
    options.subscription_id = data.subscriptionId;
  } else {
    options.amount = data.amount ?? plan.amountPaise;
    options.currency = data.currency || 'INR';
    if (data.orderId) {
      options.order_id = data.orderId;
    }
  }

  const isInIframe = typeof window !== 'undefined' && window.self !== window.top;
  const isMobileBrowser =
    typeof navigator !== 'undefined' &&
    /Android|webOS|iPhone|iPad|iPod|BlackBerry|IEMobile|Opera Mini|Mobile/i.test(navigator.userAgent);
  const useMobileRedirect = !isInIframe && isMobileBrowser;

  if (useMobileRedirect) {
    try {
      const pending: PendingCheckoutData = {
        planId: plan.id,
        initiatedSubId: initiatedSubId || null,
        plan,
        createdAt: Date.now(),
      };
      localStorage.setItem(PENDING_CHECKOUT_STORAGE_KEY, JSON.stringify(pending));
    } catch {
      // Ignore storage failures
    }

    const cbParams = new URLSearchParams({
      planId: plan.id,
      customerName: cleanName,
      customerEmail: cleanEmail,
      customerPhone: cleanContact,
    });
    options.redirect = true;
    options.callback_url = `${window.location.origin}/api/razorpay/callback?${cbParams.toString()}`;
  }

  const rzp = new window.Razorpay(options);
  rzp.on('payment.failed', (resp: any) => {
    onError(
      resp?.error?.description ||
        'Payment failed or was declined. No Pro activation occurred.'
    );
  });

  rzp.open();
}
