import { initializeApp, getApps, getApp, type FirebaseApp } from 'firebase/app';
import {
  getAuth,
  initializeAuth,
  browserSessionPersistence,
  browserPopupRedirectResolver,
  GoogleAuthProvider,
  type Auth,
} from 'firebase/auth';
import {
  initializeFirestore,
  getFirestore,
  doc,
  getDocFromServer,
  type Firestore,
} from 'firebase/firestore';
import firebaseConfig from '../firebase-applet-config.json';

function detectIsolatedTestTab(): boolean {
  if (typeof window === 'undefined') return false;
  const params = new URLSearchParams(window.location.search);
  if (params.get('test_user') === '1') {
    try {
      sessionStorage.setItem('bharat_isolated_tab_v1', '1');
    } catch {
      // Ignore storage restrictions
    }
    return true;
  }
  if (params.get('test_user') === '0') {
    try {
      sessionStorage.removeItem('bharat_isolated_tab_v1');
      sessionStorage.removeItem('bharat_isolated_tab_id_v1');
    } catch {
      // Ignore
    }
    return false;
  }
  try {
    return sessionStorage.getItem('bharat_isolated_tab_v1') === '1';
  } catch {
    return false;
  }
}

export const IS_ISOLATED_TEST_TAB = detectIsolatedTestTab();

function getOrCreateFirebaseApp(): FirebaseApp {
  if (IS_ISOLATED_TEST_TAB) {
    let tabAppName = 'bharat-isolated-test';
    try {
      let savedId = sessionStorage.getItem('bharat_isolated_tab_id_v1');
      if (!savedId) {
        savedId = `bharat_test_${Math.random().toString(36).slice(2, 9)}`;
        sessionStorage.setItem('bharat_isolated_tab_id_v1', savedId);
      }
      tabAppName = savedId;
    } catch {
      // Fallback to default isolated name
    }
    const existing = getApps().find((a) => a.name === tabAppName);
    return existing || initializeApp(firebaseConfig, tabAppName);
  }
  return getApps().some((a) => a.name === '[DEFAULT]')
    ? getApp()
    : initializeApp(firebaseConfig);
}

const app = getOrCreateFirebaseApp();

function createFirestoreInstance(firebaseApp: FirebaseApp): Firestore {
  try {
    return initializeFirestore(
      firebaseApp,
      {
        experimentalForceLongPolling: true,
        experimentalLongPollingOptions: { timeoutSeconds: 20 },
        ignoreUndefinedProperties: true,
      },
      firebaseConfig.firestoreDatabaseId
    );
  } catch {
    return getFirestore(firebaseApp, firebaseConfig.firestoreDatabaseId);
  }
}

function createAuthInstance(firebaseApp: FirebaseApp): Auth {
  if (IS_ISOLATED_TEST_TAB) {
    try {
      return initializeAuth(firebaseApp, {
        persistence: browserSessionPersistence,
        popupRedirectResolver: browserPopupRedirectResolver,
      });
    } catch {
      return getAuth(firebaseApp);
    }
  }
  return getAuth(firebaseApp);
}

export const db = createFirestoreInstance(app);
export const auth = createAuthInstance(app);
export const googleProvider = new GoogleAuthProvider();
googleProvider.setCustomParameters({ prompt: 'select_account' });

export const BOOTSTRAPPED_ADMIN_EMAIL = 'prodyutadhikari99@gmail.com';

export enum OperationType {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  LIST = 'list',
  GET = 'get',
  WRITE = 'write',
}

export interface FirestoreErrorInfo {
  error: string;
  operationType: OperationType;
  path: string | null;
  authInfo: {
    userId?: string | null;
    email?: string | null;
    emailVerified?: boolean | null;
    isAnonymous?: boolean | null;
    tenantId?: string | null;
    providerInfo?: {
      providerId?: string | null;
      email?: string | null;
    }[];
  };
}

export function handleFirestoreError(
  error: unknown,
  operationType: OperationType,
  path: string | null
): never {
  const errMsg = error instanceof Error ? error.message : String(error);
  const errInfo: FirestoreErrorInfo = {
    error: errMsg,
    authInfo: {
      userId: auth.currentUser?.uid ?? null,
      email: auth.currentUser?.email ?? null,
      emailVerified: auth.currentUser?.emailVerified ?? null,
      isAnonymous: auth.currentUser?.isAnonymous ?? null,
      tenantId: auth.currentUser?.tenantId ?? null,
      providerInfo:
        auth.currentUser?.providerData?.map((provider) => ({
          providerId: provider.providerId,
          email: provider.email,
        })) || [],
    },
    operationType,
    path,
  };

  const lowerMsg = errMsg.toLowerCase();
  const isPermissionViolation =
    lowerMsg.includes('permission-denied') ||
    lowerMsg.includes('missing or insufficient permissions');

  if (
    isPermissionViolation &&
    path &&
    !path.startsWith('security_alerts') &&
    !path.startsWith('test/')
  ) {
    void import('./utils/securityShield').then(({ reportSecurityAlert }) => {
      void reportSecurityAlert({
        category: 'permission_violation',
        severity: 'high',
        source: 'firestore_guard',
        title: `Blocked Unauthorized DB ${operationType.toUpperCase()}`,
        detail: `Denied ${operationType} on "${path}" (${errMsg.slice(0, 180)})`,
        actorUid: auth.currentUser?.uid,
        actorEmail: auth.currentUser?.email || '',
        path,
        blocked: true,
      });
    });
  }

  console.error('Firestore Error:', JSON.stringify(errInfo));
  throw new Error(JSON.stringify(errInfo));
}

// Startup Firestore connection validation
async function testConnection() {
  try {
    await getDocFromServer(doc(db, 'test', 'connection'));
  } catch (error) {
    if (error instanceof Error && error.message.includes('the client is offline')) {
      console.error('Please check your Firebase configuration.');
    }
  }
}
testConnection();

// ------------------------------------------------------------------
// Strong PIN Cryptography & Validation Helpers
// ------------------------------------------------------------------
export function validateStrongPin(pin: string): { valid: boolean; errorKey?: string } {
  const trimmed = pin.trim();
  if (trimmed.length < 6 || trimmed.length > 16) {
    return { valid: false, errorKey: 'length' };
  }
  if (/^(.)\1+$/.test(trimmed)) {
    return { valid: false, errorKey: 'repeated' };
  }
  const lower = trimmed.toLowerCase();
  const weakSequences = ['012345', '123456', '234567', '345678', '456789', '987654', '876543', '765432', '654321', '543210', '123123', '112233'];
  if (weakSequences.some((seq) => lower.includes(seq))) {
    return { valid: false, errorKey: 'sequential' };
  }
  const uniqueChars = new Set(trimmed.split('')).size;
  if (uniqueChars < 3) {
    return { valid: false, errorKey: 'variety' };
  }
  return { valid: true };
}

export function generatePinSalt(): string {
  const bytes = new Uint8Array(12);
  globalThis.crypto.getRandomValues(bytes);
  return Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
}

export async function hashSecurityPin(pin: string, salt: string): Promise<string> {
  const data = new TextEncoder().encode(`bharat_pin_v1:${salt}:${pin.trim()}`);
  const digest = await globalThis.crypto.subtle.digest('SHA-256', data);
  return Array.from(new Uint8Array(digest), (b) => b.toString(16).padStart(2, '0')).join('');
}

/**
 * Derives a strong 24-character Firebase Auth password bound to email + strong PIN
 * so 6+ char strong PINs work reliably with Firebase Email/Password auth.
 */
export async function deriveAuthPasswordFromPin(email: string, pin: string): Promise<string> {
  const normalized = `${email.trim().toLowerCase()}::${pin.trim()}::bharat_auth_v1`;
  const digest = await globalThis.crypto.subtle.digest(
    'SHA-256',
    new TextEncoder().encode(normalized)
  );
  const hex = Array.from(new Uint8Array(digest), (b) => b.toString(16).padStart(2, '0')).join('');
  return `Bd!${hex.slice(0, 20)}9#`;
}
