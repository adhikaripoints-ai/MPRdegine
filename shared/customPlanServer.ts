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
