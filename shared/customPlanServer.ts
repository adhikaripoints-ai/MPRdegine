import firebaseConfig from '../firebase-applet-config.json';
import {
  CustomPlanRecord,
  PLAN_CONSTRAINTS,
  SubscriptionPlan,
  customPlanToSubscriptionPlan,
} from './subscriptionPlans';

interface FirestoreRestValue {
  stringValue?: string;
  booleanValue?: boolean;
  integerValue?: string;
  doubleValue?: number;
}

function readString(field?: FirestoreRestValue): string {
  return typeof field?.stringValue === 'string' ? field.stringValue : '';
}

function readBool(field?: FirestoreRestValue): boolean {
  return field?.booleanValue === true;
}

function readNumber(field?: FirestoreRestValue): number {
  if (typeof field?.doubleValue === 'number' && Number.isFinite(field.doubleValue)) {
    return field.doubleValue;
  }
  if (typeof field?.integerValue === 'string' || typeof field?.integerValue === 'number') {
    const parsed = Number(field.integerValue);
    if (Number.isFinite(parsed)) return parsed;
  }
  return 0;
}

/**
 * Authoritatively resolves an active custom subscription plan directly from Firestore
 * via HTTPS REST API (zero Node-only dependencies; compatible with Cloudflare Workers & Node).
 */
export async function fetchCustomPlanFromFirestore(
  planId: string
): Promise<SubscriptionPlan | null> {
  const cleanId = planId.trim();
  if (
    !cleanId ||
    cleanId.length > PLAN_CONSTRAINTS.MAX_PLAN_ID_LEN ||
    !PLAN_CONSTRAINTS.PLAN_ID_REGEX.test(cleanId)
  ) {
    return null;
  }

  const projectId = firebaseConfig.projectId;
  const databaseId = firebaseConfig.firestoreDatabaseId || '(default)';
  if (!projectId) return null;

  const url = `https://firestore.googleapis.com/v1/projects/${encodeURIComponent(
    projectId
  )}/databases/${encodeURIComponent(databaseId)}/documents/custom_plans/${encodeURIComponent(
    cleanId
  )}`;

  try {
    const res = await fetch(url, {
      method: 'GET',
      headers: { Accept: 'application/json' },
    });
    if (!res.ok) return null;

    const json = (await res.json()) as { fields?: Record<string, FirestoreRestValue> };
    const fields = json?.fields;
    if (!fields) return null;

    const active = readBool(fields.active);
    if (!active) return null;

    const name = readString(fields.name).trim();
    const priceInr = readNumber(fields.priceInr);
    const durationDays = readNumber(fields.durationDays);

    if (
      !name ||
      priceInr < PLAN_CONSTRAINTS.MIN_PRICE_INR ||
      priceInr > PLAN_CONSTRAINTS.MAX_PRICE_INR ||
      durationDays < PLAN_CONSTRAINTS.MIN_DURATION_DAYS ||
      durationDays > PLAN_CONSTRAINTS.MAX_DURATION_DAYS
    ) {
      return null;
    }

    const record: CustomPlanRecord = {
      planId: readString(fields.planId) || cleanId,
      name,
      subtitle: readString(fields.subtitle),
      badge: readString(fields.badge),
      priceInr,
      durationDays,
      featuresText: readString(fields.featuresText),
      razorpayPlanId: readString(fields.razorpayPlanId),
      active,
      sortOrder: readNumber(fields.sortOrder),
    };

    return customPlanToSubscriptionPlan(record);
  } catch {
    return null;
  }
}

export interface VerifiedFirebaseUserResult {
  ok: boolean;
  uid?: string;
  email?: string;
  code?: string;
  error?: string;
}

/**
 * Verifies a Firebase Auth ID token and checks that the user has verified their email,
 * completed PIN registration, and has an active (non-banned) account in Firestore.
 * Uses pure HTTPS fetch so it works identically on Cloudflare Workers and Node.js.
 */
export async function verifyFirebaseUserToken(
  idToken: string
): Promise<VerifiedFirebaseUserResult> {
  const cleanToken = typeof idToken === 'string' ? idToken.trim() : '';
  if (!cleanToken || cleanToken.length < 20) {
    return {
      ok: false,
      code: 'AUTH_REQUIRED',
      error: 'Login is required before payment. Please sign in with your verified account first.',
    };
  }

  const apiKey = firebaseConfig.apiKey;
  const projectId = firebaseConfig.projectId;
  const databaseId = firebaseConfig.firestoreDatabaseId || '(default)';
  if (!apiKey || !projectId) {
    return {
      ok: false,
      code: 'FIREBASE_CONFIG_MISSING',
      error: 'Firebase project configuration is missing on the server.',
    };
  }

  try {
    const authRes = await fetch(
      `https://identitytoolkit.googleapis.com/v1/accounts:lookup?key=${encodeURIComponent(apiKey)}`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ idToken: cleanToken }),
      }
    );

    if (!authRes.ok) {
      return {
        ok: false,
        code: 'AUTH_INVALID',
        error: 'Your login session expired or is invalid. Please sign in again before paying.',
      };
    }

    const authJson = (await authRes.json().catch(() => ({}))) as {
      users?: Array<{
        localId?: string;
        email?: string;
        emailVerified?: boolean;
        disabled?: boolean;
      }>;
    };

    const user = authJson?.users?.[0];
    if (!user?.localId) {
      return {
        ok: false,
        code: 'AUTH_INVALID',
        error: 'Login session not found. Please sign in again before payment.',
      };
    }

    if (user.disabled) {
      return {
        ok: false,
        code: 'ACCOUNT_DISABLED',
        error: 'This user account has been disabled.',
      };
    }

    if (!user.emailVerified) {
      return {
        ok: false,
        code: 'EMAIL_NOT_VERIFIED',
        error: 'Please verify your email address before making a payment.',
      };
    }

    // Verify user completed PIN registration and is currently active in Firestore
    const userDocUrl = `https://firestore.googleapis.com/v1/projects/${encodeURIComponent(
      projectId
    )}/databases/${encodeURIComponent(databaseId)}/documents/users/${encodeURIComponent(
      user.localId
    )}`;

    const userDocRes = await fetch(userDocUrl, {
      method: 'GET',
      headers: {
        Accept: 'application/json',
        Authorization: `Bearer ${cleanToken}`,
      },
    });

    if (!userDocRes.ok) {
      return {
        ok: false,
        code: 'PIN_SETUP_INCOMPLETE',
        error: 'Please complete your account PIN setup in User Panel before paying.',
      };
    }

    const userDocJson = (await userDocRes.json().catch(() => ({}))) as {
      fields?: Record<string, FirestoreRestValue>;
    };
    const accountStatus = readString(userDocJson?.fields?.status);
    if (accountStatus && accountStatus !== 'active') {
      return {
        ok: false,
        code: 'ACCOUNT_RESTRICTED',
        error: `Your account is currently ${accountStatus} and cannot make payments.`,
      };
    }

    return {
      ok: true,
      uid: user.localId,
      email: user.email || readString(userDocJson?.fields?.email),
    };
  } catch {
    return {
      ok: false,
      code: 'AUTH_VERIFY_FAILED',
      error: 'Could not verify your login session. Please try again.',
    };
  }
}
