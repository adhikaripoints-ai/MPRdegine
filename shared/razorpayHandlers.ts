import { SUBSCRIPTION_PLANS, SubscriptionPlan, getPlanById } from './subscriptionPlans';
import { fetchCustomPlanFromFirestore, verifyFirebaseUserToken } from './customPlanServer';
import {
  basicAuthHeader,
  hmacSha256Hex,
  timingSafeEqual,
  createProToken,
  verifyProToken,
} from './razorpayAuth';

export interface RazorpayEnvConfig {
  RAZORPAY_KEY_ID?: string;
  VITE_RAZORPAY_KEY_ID?: string;
  RAZORPAY_KEY_SECRET?: string;
  RAZORPAY_PLAN_ID_MONTHLY?: string;
  RAZORPAY_PLAN_ID_YEARLY?: string;
  [key: string]: unknown;
}

export interface HandlerResult {
  status: number;
  body: Record<string, unknown>;
}

const KEY_ID_CANDIDATES = [
  'RAZORPAY_KEY_ID',
  'VITE_RAZORPAY_KEY_ID',
  'RAZORPAY_API_KEY',
  'RAZORPAY_KEY',
  'RZP_KEY_ID',
];

const KEY_SECRET_CANDIDATES = [
  'RAZORPAY_KEY_SECRET',
  'RAZORPAY_SECRET',
  'RAZORPAY_API_SECRET',
  'RZP_KEY_SECRET',
  'VITE_RAZORPAY_KEY_SECRET',
];

function lookupEnvNormalized(env: RazorpayEnvConfig, candidates: string[]): string {
  const entries = Object.entries(env || {});
  const byNormalizedName = new Map<string, string>();
  for (const [rawKey, rawVal] of entries) {
    if (typeof rawVal === 'string' && rawVal.trim()) {
      byNormalizedName.set(rawKey.trim().toUpperCase(), rawVal.trim());
    }
  }
  for (const candidate of candidates) {
    const val = byNormalizedName.get(candidate.toUpperCase());
    if (val) return val;
  }
  return '';
}

function resolveRazorpayEnv(env: RazorpayEnvConfig) {
  const keyId = lookupEnvNormalized(env, KEY_ID_CANDIDATES);
  const keySecret = lookupEnvNormalized(env, KEY_SECRET_CANDIDATES);
  const monthlyPlanId = lookupEnvNormalized(env, ['RAZORPAY_PLAN_ID_MONTHLY']);
  const yearlyPlanId = lookupEnvNormalized(env, ['RAZORPAY_PLAN_ID_YEARLY']);
  const razorpayEnvKeysFound = Object.keys(env || {}).filter((k) =>
    /razorpay|rzp/i.test(k)
  );
  const isNodeProcess = typeof process !== 'undefined' && env === (process.env as unknown);
  const cloudflareBindingsCount = isNodeProcess
    ? null
    : Object.keys(env || {}).filter((k) => k !== 'ASSETS').length;

  return {
    keyId,
    keySecret,
    monthlyPlanId,
    yearlyPlanId,
    razorpayEnvKeysFound,
    cloudflareBindingsCount,
  };
}

async function resolveAuthoritativePlan(planId: string): Promise<SubscriptionPlan | undefined> {
  if (!planId) return undefined;
  const customPlan = await fetchCustomPlanFromFirestore(planId);
  if (customPlan) return customPlan;
  return getPlanById(planId);
}

export interface StatusCheckOptions {
  verifyAuth?: boolean;
}

export async function handleRazorpayStatus(
  env: RazorpayEnvConfig,
  options: StatusCheckOptions = {}
): Promise<HandlerResult> {
  const {
    keyId,
    keySecret,
    monthlyPlanId,
    yearlyPlanId,
    razorpayEnvKeysFound,
    cloudflareBindingsCount,
  } = resolveRazorpayEnv(env);

  const hasKeyId = keyId.length > 5;
  const hasKeySecret = keySecret.length > 5;
  const keyFormatValid = hasKeyId ? /^rzp_(live|test)_[A-Za-z0-9]+$/.test(keyId) : false;
  const keysSwapped =
    hasKeyId &&
    hasKeySecret &&
    !keyFormatValid &&
    /^rzp_(live|test)_[A-Za-z0-9]+$/.test(keySecret);
  const keyIdHint = hasKeyId ? `${keyId.slice(0, 14)}${keyId.length > 14 ? '...' : ''}` : null;
  const configured = Boolean(hasKeyId && hasKeySecret);
  const mode = !configured
    ? 'unconfigured'
    : keyId.startsWith('rzp_live_')
    ? 'live'
    : 'test';

  const subscriptionsEnabled = Boolean(monthlyPlanId || yearlyPlanId);

  let authStatus: 'unchecked' | 'valid' | 'invalid' | 'error' = 'unchecked';
  let authMessage: string | null = null;

  if (options.verifyAuth) {
    if (!configured) {
      authStatus = 'invalid';
      authMessage = !hasKeyId && !hasKeySecret
        ? 'Both RAZORPAY_KEY_ID and RAZORPAY_KEY_SECRET are missing on this server.'
        : !hasKeyId
        ? 'RAZORPAY_KEY_ID is missing on this server.'
        : 'RAZORPAY_KEY_SECRET is missing on this server.';
    } else if (keysSwapped) {
      authStatus = 'invalid';
      authMessage =
        'RAZORPAY_KEY_ID and RAZORPAY_KEY_SECRET appear to be swapped! The value starting with rzp_live_ / rzp_test_ must be saved as RAZORPAY_KEY_ID.';
    } else if (!keyFormatValid) {
      authStatus = 'invalid';
      authMessage =
        'RAZORPAY_KEY_ID format looks wrong (must start with rzp_live_ or rzp_test_ without spaces). Check if Key ID and Key Secret were swapped.';
    } else {
      try {
        const res = await fetch('https://api.razorpay.com/v1/orders?count=1', {
          method: 'GET',
          headers: {
            Authorization: basicAuthHeader(keyId, keySecret),
          },
        });
        if (res.ok) {
          authStatus = 'valid';
          authMessage =
            mode === 'live'
              ? 'Razorpay accepted your Live Key ID & Secret.'
              : 'Razorpay accepted your Test Key ID & Secret.';
        } else {
          const errBody: any = await res.json().catch(() => ({}));
          authStatus = res.status === 401 || res.status === 403 ? 'invalid' : 'error';
          authMessage =
            errBody?.error?.description ||
            (res.status === 401
              ? 'Razorpay rejected this Key ID or Key Secret (HTTP 401). Please regenerate/copy both again from Razorpay Dashboard.'
              : `Razorpay returned HTTP ${res.status}.`);
        }
      } catch (err: any) {
        authStatus = 'error';
        authMessage = err?.message || 'Could not reach Razorpay servers to verify keys.';
      }
    }
  }

  return {
    status: 200,
    body: {
      success: true,
      configured,
      hasKeyId,
      hasKeySecret,
      keyFormatValid,
      keysSwapped,
      keyIdHint,
      authStatus,
      authMessage,
      razorpayEnvKeysFound,
      cloudflareBindingsCount,
      mode,
      keyId: configured ? keyId : null,
      subscriptionsEnabled,
      plans: SUBSCRIPTION_PLANS,
    },
  };
}

export async function handleCreateCheckout(
  rawBody: Record<string, unknown>,
  env: RazorpayEnvConfig
): Promise<HandlerResult> {
  const { keyId, keySecret, monthlyPlanId, yearlyPlanId } = resolveRazorpayEnv(env);

  if (!keyId || !keySecret) {
    return {
      status: 503,
      body: {
        success: false,
        code: 'RAZORPAY_NOT_CONFIGURED',
        error:
          'Razorpay API keys are not configured on the server yet. Add RAZORPAY_KEY_ID and RAZORPAY_KEY_SECRET in your server/Cloudflare Variables and redeploy.',
      },
    };
  }

  const firebaseIdToken =
    typeof rawBody.firebaseIdToken === 'string' ? rawBody.firebaseIdToken.trim() : '';
  const authCheck = await verifyFirebaseUserToken(firebaseIdToken);
  if (!authCheck.ok || !authCheck.uid) {
    return {
      status: authCheck.code === 'ACCOUNT_RESTRICTED' || authCheck.code === 'ACCOUNT_DISABLED' ? 403 : 401,
      body: {
        success: false,
        code: authCheck.code || 'AUTH_REQUIRED',
        error:
          authCheck.error ||
          'Login is strictly required before payment. Please sign in with your verified account first.',
      },
    };
  }

  const planId = typeof rawBody.planId === 'string' ? rawBody.planId.trim() : '';
  const plan = await resolveAuthoritativePlan(planId);
  if (!plan) {
    return {
      status: 400,
      body: {
        success: false,
        code: 'INVALID_PLAN',
        error: 'Selected subscription plan is invalid or currently paused.',
      },
    };
  }

  const customerName =
    typeof rawBody.customerName === 'string' ? rawBody.customerName.trim().slice(0, 80) : '';
  const customerEmailRaw =
    typeof rawBody.customerEmail === 'string' ? rawBody.customerEmail.trim().slice(0, 120) : '';
  const customerEmail = customerEmailRaw || authCheck.email || '';
  const customerPhone =
    typeof rawBody.customerPhone === 'string' ? rawBody.customerPhone.trim().slice(0, 20) : '';
  const customerUid = authCheck.uid;

  const razorpayPlanId = plan.isCustom
    ? plan.razorpayPlanId?.trim() || ''
    : plan.id === 'pro_monthly'
    ? monthlyPlanId
    : plan.id === 'pro_yearly'
    ? yearlyPlanId
    : '';

  const authHeader = basicAuthHeader(keyId, keySecret);

  try {
    // Use Razorpay Subscriptions API when a Razorpay Plan ID is configured, otherwise Orders API
    if (razorpayPlanId) {
      const subRes = await fetch('https://api.razorpay.com/v1/subscriptions', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: authHeader,
        },
        body: JSON.stringify({
          plan_id: razorpayPlanId,
          total_count: plan.id === 'pro_monthly' ? 12 : 5,
          quantity: 1,
          customer_notify: 1,
          notes: {
            app: 'Bharat Design',
            planId: plan.id,
            planName: plan.name.en,
            customerUid,
            customerName,
            customerEmail,
          },
        }),
      });

      const subData: any = await subRes.json().catch(() => ({}));
      if (!subRes.ok || !subData?.id) {
        return {
          status: subRes.status === 401 ? 401 : 400,
          body: {
            success: false,
            code: 'RAZORPAY_SUBSCRIPTION_ERROR',
            error:
              subData?.error?.description ||
              'Failed to create Razorpay subscription. Please verify your Razorpay keys and Plan ID.',
          },
        };
      }

      return {
        status: 200,
        body: {
          success: true,
          checkoutType: 'subscription',
          subscriptionId: subData.id,
          keyId,
          amount: plan.amountPaise,
          currency: 'INR',
          plan,
        },
      };
    }

    // Standard Razorpay Orders API (supports any custom plan amount & validity immediately)
    const receiptSlug = plan.id.replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 20) || 'plan';
    const orderRes = await fetch('https://api.razorpay.com/v1/orders', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: authHeader,
      },
      body: JSON.stringify({
        amount: plan.amountPaise,
        currency: 'INR',
        receipt: `bd_${receiptSlug}_${Date.now()}`.slice(0, 40),
        notes: {
          app: 'Bharat Design',
          planId: plan.id,
          planName: plan.name.en,
          durationDays: String(plan.durationDays),
          customerUid,
          customerName,
          customerEmail,
          customerPhone,
        },
      }),
    });

    const orderData: any = await orderRes.json().catch(() => ({}));
    if (!orderRes.ok || !orderData?.id) {
      return {
        status: orderRes.status === 401 ? 401 : 400,
        body: {
          success: false,
          code: orderRes.status === 401 ? 'RAZORPAY_AUTH_FAILED' : 'RAZORPAY_ORDER_ERROR',
          error:
            orderData?.error?.description ||
            (orderRes.status === 401
              ? 'Razorpay rejected the API Key ID or Secret (HTTP 401). Please double-check your keys.'
              : 'Unable to initialize Razorpay order. Please try again.'),
        },
      };
    }

    return {
      status: 200,
      body: {
        success: true,
        checkoutType: 'order',
        orderId: orderData.id,
        keyId,
        amount: orderData.amount || plan.amountPaise,
        currency: orderData.currency || 'INR',
        plan,
      },
    };
  } catch (err: any) {
    return {
      status: 502,
      body: {
        success: false,
        code: 'RAZORPAY_NETWORK_ERROR',
        error: err?.message || 'Could not reach Razorpay servers. Please try again.',
      },
    };
  }
}

export async function handleVerifyPayment(
  rawBody: Record<string, unknown>,
  env: RazorpayEnvConfig
): Promise<HandlerResult> {
  const { keySecret } = resolveRazorpayEnv(env);
  if (!keySecret) {
    return {
      status: 503,
      body: {
        success: false,
        code: 'RAZORPAY_NOT_CONFIGURED',
        error: 'Razorpay Key Secret is missing on the server.',
      },
    };
  }

  // Action 1: Validate an existing Pro entitlement token
  if (rawBody.action === 'verify-token') {
    const token = typeof rawBody.token === 'string' ? rawBody.token : '';
    const verified = await verifyProToken(token, keySecret);
    if (!verified) {
      return {
        status: 200,
        body: {
          success: true,
          valid: false,
          proStatus: { active: false },
        },
      };
    }
    return {
      status: 200,
      body: {
        success: true,
        valid: true,
        proStatus: {
          active: true,
          ...verified,
          token,
        },
      },
    };
  }

  // Action 2: Verify Razorpay Checkout payment signature
  const paymentId =
    typeof rawBody.razorpay_payment_id === 'string' ? rawBody.razorpay_payment_id.trim() : '';
  const orderId =
    typeof rawBody.razorpay_order_id === 'string' ? rawBody.razorpay_order_id.trim() : '';
  const subscriptionId =
    typeof rawBody.razorpay_subscription_id === 'string'
      ? rawBody.razorpay_subscription_id.trim()
      : '';
  const signature =
    typeof rawBody.razorpay_signature === 'string' ? rawBody.razorpay_signature.trim() : '';

  if (!paymentId || !signature || (!orderId && !subscriptionId)) {
    return {
      status: 400,
      body: {
        success: false,
        code: 'MISSING_PAYMENT_FIELDS',
        error: 'Missing Razorpay payment confirmation fields.',
      },
    };
  }

  const checkoutType: 'order' | 'subscription' = subscriptionId ? 'subscription' : 'order';
  const referenceId = subscriptionId || orderId;
  const message =
    checkoutType === 'subscription' ? `${paymentId}|${subscriptionId}` : `${orderId}|${paymentId}`;

  const expectedSignature = await hmacSha256Hex(keySecret, message);
  if (!timingSafeEqual(expectedSignature, signature.toLowerCase())) {
    return {
      status: 400,
      body: {
        success: false,
        code: 'PAYMENT_SIGNATURE_INVALID',
        error: 'Payment signature verification failed. Please contact support if amount was debited.',
      },
    };
  }

  const planIdInput = typeof rawBody.planId === 'string' ? rawBody.planId.trim() : 'pro_monthly';
  const plan = (await resolveAuthoritativePlan(planIdInput)) || SUBSCRIPTION_PLANS[0];

  const issuedAt = Date.now();
  const expiresAt = issuedAt + plan.durationDays * 24 * 60 * 60 * 1000;

  const customerName =
    typeof rawBody.customerName === 'string' ? rawBody.customerName.trim().slice(0, 80) : undefined;
  const customerEmail =
    typeof rawBody.customerEmail === 'string' ? rawBody.customerEmail.trim().slice(0, 120) : undefined;
  const customerPhone =
    typeof rawBody.customerPhone === 'string' ? rawBody.customerPhone.trim().slice(0, 20) : undefined;

  const payload = {
    planId: plan.id,
    paymentId,
    referenceId,
    checkoutType,
    customerName,
    customerEmail,
    customerPhone,
    issuedAt,
    expiresAt,
  };

  const token = await createProToken(payload, keySecret);

  return {
    status: 200,
    body: {
      success: true,
      proStatus: {
        active: true,
        ...payload,
        token,
      },
    },
  };
}

export async function handleRazorpayCallbackRedirect(
  rawBody: Record<string, unknown>,
  origin: string,
  env: RazorpayEnvConfig
): Promise<{ redirectUrl: string }> {
  const safeOrigin = origin.replace(/\/+$/, '');
  const errDesc =
    (typeof rawBody['error[description]'] === 'string' && rawBody['error[description]']) ||
    (typeof (rawBody.error as any)?.description === 'string' && (rawBody.error as any).description) ||
    (typeof rawBody['error[reason]'] === 'string' && rawBody['error[reason]']) ||
    '';

  if (errDesc && !rawBody.razorpay_payment_id) {
    return {
      redirectUrl: `${safeOrigin}/#razorpay_error=${encodeURIComponent(errDesc)}`,
    };
  }

  const verifyResult = await handleVerifyPayment(rawBody, env);
  const proStatus = verifyResult.body?.proStatus as Record<string, unknown> | undefined;

  if (verifyResult.status === 200 && verifyResult.body?.success && proStatus?.token) {
    const params = new URLSearchParams({
      razorpay_success: '1',
      token: String(proStatus.token || ''),
      planId: String(proStatus.planId || ''),
      paymentId: String(proStatus.paymentId || ''),
      referenceId: String(proStatus.referenceId || ''),
      expiresAt: String(proStatus.expiresAt || ''),
    });
    return {
      redirectUrl: `${safeOrigin}/#${params.toString()}`,
    };
  }

  const fallbackErr =
    (typeof verifyResult.body?.error === 'string' && verifyResult.body.error) ||
    errDesc ||
    'Payment could not be verified. Please try again.';
  return {
    redirectUrl: `${safeOrigin}/#razorpay_error=${encodeURIComponent(fallbackErr)}`,
  };
}
