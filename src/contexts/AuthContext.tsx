import React, { createContext, useContext, useState, useEffect, useCallback } from 'react';
import {
  User,
  onAuthStateChanged,
  signInWithPopup,
  createUserWithEmailAndPassword,
  signInWithEmailAndPassword,
  sendEmailVerification,
  updateProfile,
  signOut,
} from 'firebase/auth';
import {
  doc,
  getDoc,
  setDoc,
  updateDoc,
  collection,
  query,
  where,
  orderBy,
  onSnapshot,
  writeBatch,
  serverTimestamp,
} from 'firebase/firestore';
import {
  auth,
  db,
  googleProvider,
  BOOTSTRAPPED_ADMIN_EMAIL,
  OperationType,
  handleFirestoreError,
  validateStrongPin,
  generatePinSalt,
  hashSecurityPin,
  deriveAuthPasswordFromPin,
} from '../firebase';
import { SubscriptionPlan } from '../../shared/subscriptionPlans';
import { reportSecurityAlert } from '../utils/securityShield';

export type AccountStatus = 'active' | 'banned' | 'blocked' | 'kicked';

export interface UserProfileDoc {
  uid: string;
  email: string;
  displayName: string;
  emailVerified: boolean;
  pinHash: string;
  pinSalt: string;
  role: 'user' | 'admin';
  status: AccountStatus;
  banReason: string;
  plan: string;
  planExpiresAt: number;
  activeSubId: string;
  lastActivity: string;
  createdAt?: any;
  updatedAt?: any;
}

export interface SubscriptionHistoryDoc {
  subId: string;
  userId: string;
  userEmail: string;
  userName: string;
  planId: string;
  amountInr: number;
  status: 'initiated' | 'active' | 'failed' | 'cancelled' | 'revoked';
  razorpayPaymentId: string;
  razorpayOrderId: string;
  expiresAt: number;
  createdAt?: any;
  updatedAt?: any;
}

export interface WalletTransactionDoc {
  txId: string;
  subscriptionId: string;
  userId: string;
  userEmail: string;
  userName: string;
  planId: string;
  type: 'credit' | 'debit';
  amountInr: number;
  razorpayPaymentId: string;
  status: 'settled' | 'pending' | 'refunded';
  note: string;
  createdAt?: any;
}

export interface TrialSessionDoc {
  uid: string;
  email: string;
  durationSeconds: number;
  startedAt?: any;
  updatedAt?: any;
}

export type TrialStatus =
  | 'unauthenticated'
  | 'loading'
  | 'active'
  | 'expired'
  | 'admin';

export const TRIAL_DURATION_SECONDS = 300; // Strictly 5 minutes

export interface ModerationLock {
  status: 'banned' | 'blocked' | 'kicked';
  reason: string;
}

interface PendingPinReg {
  displayName: string;
  pin: string;
}

const PENDING_REG_KEY = 'bharat_pending_pin_reg_v1';

interface AuthContextValue {
  authReady: boolean;
  firebaseUser: User | null;
  userProfile: UserProfileDoc | null;
  userSubscriptions: SubscriptionHistoryDoc[];
  isAdmin: boolean;
  needsEmailVerification: boolean;
  needsPinRegistration: boolean;
  trialSession: TrialSessionDoc | null;
  trialStatus: TrialStatus;
  trialSecondsRemaining: number;
  trialActive: boolean;
  moderationLock: ModerationLock | null;
  isUserPanelOpen: boolean;
  isAdminPanelOpen: boolean;
  openUserPanel: () => void;
  closeUserPanel: () => void;
  openAdminPanel: () => void;
  closeAdminPanel: () => void;
  clearModerationLock: () => void;
  signInWithGoogle: () => Promise<{ ok: boolean; error?: string }>;
  registerWithEmailAndPin: (
    name: string,
    email: string,
    pin: string
  ) => Promise<{ ok: boolean; error?: string; code?: string }>;
  signInWithEmailAndPin: (
    email: string,
    pin: string
  ) => Promise<{ ok: boolean; error?: string; code?: string }>;
  resendVerificationEmail: () => Promise<{ ok: boolean; error?: string }>;
  checkEmailVerificationNow: () => Promise<{ verified: boolean; error?: string }>;
  completePinRegistration: (
    displayName: string,
    pin: string
  ) => Promise<{ ok: boolean; error?: string }>;
  verifyPinForSession: (pin: string) => Promise<boolean>;
  updateSecurityPin: (oldPin: string, newPin: string) => Promise<{ ok: boolean; error?: string }>;
  logoutUser: () => Promise<void>;
  logUserActivity: (activity: string) => Promise<void>;
  recordInitiatedSubscription: (plan: SubscriptionPlan) => Promise<string | null>;
  recordCompletedSubscription: (params: {
    subId?: string | null;
    plan: SubscriptionPlan;
    razorpayPaymentId: string;
    razorpayOrderId: string;
    expiresAt: number;
  }) => Promise<void>;
  markSubscriptionFailed: (subId: string | null, status: 'failed' | 'cancelled') => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | undefined>(undefined);

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [authReady, setAuthReady] = useState(false);
  const [firebaseUser, setFirebaseUser] = useState<User | null>(null);
  const [userProfile, setUserProfile] = useState<UserProfileDoc | null>(null);
  const [userSubscriptions, setUserSubscriptions] = useState<SubscriptionHistoryDoc[]>([]);
  const [isAdminDoc, setIsAdminDoc] = useState(false);
  const [needsPinRegistration, setNeedsPinRegistration] = useState(false);
  const [trialSession, setTrialSession] = useState<TrialSessionDoc | null>(null);
  const [trialStartMs, setTrialStartMs] = useState<number | null>(null);
  const [trialLoaded, setTrialLoaded] = useState(false);
  const [nowMs, setNowMs] = useState(() => Date.now());
  const creatingTrialUidRef = React.useRef<string | null>(null);
  const pendingTrialStartMapRef = React.useRef<Record<string, number>>({});
  const failedPinRef = React.useRef<{ count: number; lockedUntil: number }>({
    count: 0,
    lockedUntil: 0,
  });
  const [moderationLock, setModerationLock] = useState<ModerationLock | null>(null);
  const [isUserPanelOpen, setIsUserPanelOpen] = useState(false);
  const [isAdminPanelOpen, setIsAdminPanelOpen] = useState(false);

  const isBootstrappedAdmin = Boolean(
    firebaseUser?.emailVerified && firebaseUser.email === BOOTSTRAPPED_ADMIN_EMAIL
  );
  const isAdmin = Boolean(isBootstrappedAdmin || (firebaseUser?.emailVerified && isAdminDoc));
  const needsEmailVerification = Boolean(firebaseUser && !firebaseUser.emailVerified);

  // Sync Firebase Auth state
  useEffect(() => {
    const unsub = onAuthStateChanged(auth, async (user) => {
      setFirebaseUser(user);
      setAuthReady(true);

      if (!user) {
        setUserProfile(null);
        setUserSubscriptions([]);
        setIsAdminDoc(false);
        setNeedsPinRegistration(false);
        return;
      }

      // If bootstrapped admin logs in, ensure their /admins/{uid} doc exists
      if (user.emailVerified && user.email === BOOTSTRAPPED_ADMIN_EMAIL) {
        try {
          const adminRef = doc(db, 'admins', user.uid);
          const snap = await getDoc(adminRef);
          if (!snap.exists()) {
            await setDoc(adminRef, {
              uid: user.uid,
              email: user.email,
              createdAt: serverTimestamp(),
            });
          }
          setIsAdminDoc(true);
        } catch {
          // Ignore if offline
        }
      } else if (user.emailVerified) {
        try {
          const adminSnap = await getDoc(doc(db, 'admins', user.uid));
          setIsAdminDoc(adminSnap.exists());
        } catch {
          setIsAdminDoc(false);
        }
      }
    });
    return () => unsub();
  }, []);

  // Listen to verified user's own Firestore profile & enforce real-time Ban/Block/Kick
  useEffect(() => {
    if (!authReady || !firebaseUser || !firebaseUser.emailVerified) {
      return;
    }

    const userPath = `users/${firebaseUser.uid}`;
    const unsubProfile = onSnapshot(
      doc(db, 'users', firebaseUser.uid),
      async (snapshot) => {
        if (!snapshot.exists()) {
          setUserProfile(null);
          // Check if user has a pending email+PIN registration waiting in sessionStorage
          try {
            const pendingRaw = sessionStorage.getItem(PENDING_REG_KEY);
            if (pendingRaw) {
              const pending = JSON.parse(pendingRaw) as PendingPinReg;
              if (pending?.displayName && pending?.pin) {
                const salt = generatePinSalt();
                const pinHash = await hashSecurityPin(pending.pin, salt);
                await setDoc(doc(db, 'users', firebaseUser.uid), {
                  uid: firebaseUser.uid,
                  email: (firebaseUser.email || '').slice(0, 150),
                  displayName: pending.displayName.trim().slice(0, 80),
                  emailVerified: true,
                  pinHash,
                  pinSalt: salt,
                  role: 'user',
                  status: 'active',
                  banReason: '',
                  plan: 'free',
                  planExpiresAt: 0,
                  activeSubId: '',
                  lastActivity: 'Registered & Verified',
                  createdAt: serverTimestamp(),
                  updatedAt: serverTimestamp(),
                });
                sessionStorage.removeItem(PENDING_REG_KEY);
                setNeedsPinRegistration(false);
                return;
              }
            }
          } catch {
            // Fall through to showing PIN setup step
          }
          setNeedsPinRegistration(true);
          return;
        }

        const profile = snapshot.data() as UserProfileDoc;
        setNeedsPinRegistration(false);
        setUserProfile(profile);

        // Enforce real-time moderation (except bootstrapped admin self-safety)
        if (
          profile.status !== 'active' &&
          firebaseUser.email !== BOOTSTRAPPED_ADMIN_EMAIL
        ) {
          setModerationLock({
            status: profile.status,
            reason:
              profile.banReason ||
              'Access restricted by MPR Studio Administrator.',
          });
          setIsUserPanelOpen(false);
          setIsAdminPanelOpen(false);
          await signOut(auth);
        }
      },
      (error) => {
        handleFirestoreError(error, OperationType.GET, userPath);
      }
    );

    const subsQuery = query(
      collection(db, 'subscriptions'),
      where('userId', '==', firebaseUser.uid),
      orderBy('createdAt', 'desc')
    );

    const unsubSubs = onSnapshot(
      subsQuery,
      (snap) => {
        const items = snap.docs.map((d) => d.data() as SubscriptionHistoryDoc);
        setUserSubscriptions(items);
      },
      (error) => {
        handleFirestoreError(error, OperationType.LIST, 'subscriptions');
      }
    );

    return () => {
      unsubProfile();
      unsubSubs();
    };
  }, [authReady, firebaseUser]);

  // Tamper-proof Firestore 5-minute trial tracker (auto-starts on first verified login; admin exempt)
  useEffect(() => {
    if (!authReady) return;

    if (
      !firebaseUser ||
      !firebaseUser.emailVerified ||
      !userProfile ||
      userProfile.status !== 'active' ||
      needsPinRegistration
    ) {
      setTrialSession(null);
      setTrialStartMs(null);
      setTrialLoaded(false);
      creatingTrialUidRef.current = null;
      return;
    }

    if (isAdmin) {
      setTrialSession(null);
      setTrialStartMs(null);
      setTrialLoaded(true);
      return;
    }

    const trialPath = `trial_sessions/${firebaseUser.uid}`;
    setTrialLoaded(false);

    const unsubTrial = onSnapshot(
      doc(db, 'trial_sessions', firebaseUser.uid),
      async (snapshot) => {
        if (!snapshot.exists()) {
          if (creatingTrialUidRef.current === firebaseUser.uid) {
            return;
          }
          creatingTrialUidRef.current = firebaseUser.uid;
          pendingTrialStartMapRef.current[firebaseUser.uid] = Date.now();
          try {
            await setDoc(doc(db, 'trial_sessions', firebaseUser.uid), {
              uid: firebaseUser.uid,
              email: (firebaseUser.email || userProfile.email).slice(0, 150),
              durationSeconds: TRIAL_DURATION_SECONDS,
              startedAt: serverTimestamp(),
              updatedAt: serverTimestamp(),
            });
          } catch (err) {
            creatingTrialUidRef.current = null;
            handleFirestoreError(err, OperationType.WRITE, trialPath);
          }
          return;
        }

        const data = snapshot.data() as TrialSessionDoc;
        setTrialSession(data);
        let startMillis: number | null = null;
        if (data.startedAt && typeof data.startedAt.toMillis === 'function') {
          startMillis = data.startedAt.toMillis();
        } else if (typeof data.startedAt?.seconds === 'number') {
          startMillis = data.startedAt.seconds * 1000;
        } else if (pendingTrialStartMapRef.current[firebaseUser.uid]) {
          startMillis = pendingTrialStartMapRef.current[firebaseUser.uid];
        } else {
          startMillis = Date.now();
        }
        setTrialStartMs(startMillis);
        setNowMs(Date.now());
        setTrialLoaded(true);
      },
      (error) => {
        setTrialLoaded(true);
        handleFirestoreError(error, OperationType.GET, trialPath);
      }
    );

    return () => {
      unsubTrial();
    };
  }, [authReady, firebaseUser, userProfile, needsPinRegistration, isAdmin]);

  // 1-second precision countdown ticker while trial is running
  const trialDurationSec = trialSession?.durationSeconds || TRIAL_DURATION_SECONDS;
  const trialSecondsRemaining = React.useMemo(() => {
    if (isAdmin) return TRIAL_DURATION_SECONDS;
    if (!trialLoaded || trialStartMs === null) return 0;
    const elapsedMs = Math.max(0, nowMs - trialStartMs);
    const remainingMs = trialDurationSec * 1000 - elapsedMs;
    return Math.max(0, Math.ceil(remainingMs / 1000));
  }, [isAdmin, trialLoaded, trialStartMs, trialDurationSec, nowMs]);

  const trialStatus: TrialStatus = React.useMemo(() => {
    if (isAdmin) return 'admin';
    if (
      !firebaseUser ||
      !firebaseUser.emailVerified ||
      !userProfile ||
      userProfile.status !== 'active' ||
      needsPinRegistration
    ) {
      return 'unauthenticated';
    }
    if (!trialLoaded) return 'loading';
    return trialSecondsRemaining > 0 ? 'active' : 'expired';
  }, [
    isAdmin,
    firebaseUser,
    userProfile,
    needsPinRegistration,
    trialLoaded,
    trialSecondsRemaining,
  ]);

  const trialActive = trialStatus === 'active';

  useEffect(() => {
    if (trialStatus !== 'active') return;
    const interval = window.setInterval(() => {
      setNowMs(Date.now());
    }, 1000);
    return () => window.clearInterval(interval);
  }, [trialStatus]);

  const signInWithGoogle = useCallback(async () => {
    try {
      setModerationLock(null);
      const cred = await signInWithPopup(auth, googleProvider);
      if (cred.user) {
        const existingSnap = await getDoc(doc(db, 'users', cred.user.uid));
        if (existingSnap.exists()) {
          const data = existingSnap.data() as UserProfileDoc;
          if (data.status !== 'active' && cred.user.email !== BOOTSTRAPPED_ADMIN_EMAIL) {
            void reportSecurityAlert({
              category: 'suspicious_activity',
              severity: 'medium',
              source: 'auth_guard',
              title: `Restricted (${data.status.toUpperCase()}) Account Login Attempt`,
              detail: `${cred.user.email || cred.user.uid} attempted Google sign-in while status="${data.status}".`,
              actorUid: cred.user.uid,
              actorEmail: cred.user.email || '',
              blocked: true,
            });
            setModerationLock({
              status: data.status,
              reason: data.banReason || 'Access restricted by Administrator.',
            });
            await signOut(auth);
            return { ok: false, error: data.banReason || `Account is ${data.status}.` };
          }
          await updateDoc(doc(db, 'users', cred.user.uid), {
            lastActivity: 'Signed in via Google',
            updatedAt: serverTimestamp(),
          });
        }
      }
      return { ok: true };
    } catch (err: any) {
      return { ok: false, error: err?.message || 'Google sign-in failed.' };
    }
  }, []);

  const registerWithEmailAndPin = useCallback(
    async (name: string, email: string, pin: string) => {
      const cleanName = name.trim().slice(0, 80);
      const cleanEmail = email.trim().toLowerCase();
      if (!cleanName) {
        return { ok: false, error: 'Please enter your full name.' };
      }
      if (!cleanEmail.includes('@') || !cleanEmail.includes('.')) {
        return { ok: false, error: 'Please enter a valid real email address.' };
      }
      const pinCheck = validateStrongPin(pin);
      if (!pinCheck.valid) {
        return {
          ok: false,
          error:
            'PIN must be 6–16 characters, avoid sequential (123456) or repeated (111111) digits, and use at least 3 distinct characters.',
        };
      }

      try {
        setModerationLock(null);
        const derivedPass = await deriveAuthPasswordFromPin(cleanEmail, pin);
        const cred = await createUserWithEmailAndPassword(auth, cleanEmail, derivedPass);
        await updateProfile(cred.user, { displayName: cleanName });
        await sendEmailVerification(cred.user);

        sessionStorage.setItem(
          PENDING_REG_KEY,
          JSON.stringify({ displayName: cleanName, pin } satisfies PendingPinReg)
        );
        return { ok: true };
      } catch (err: any) {
        const code = err?.code || '';
        if (code === 'auth/operation-not-allowed') {
          return {
            ok: false,
            code: 'EMAIL_PROVIDER_DISABLED',
            error:
              'Email/Password provider is not yet enabled in Firebase Console. Use "Verify with Google Email" below for instant verified signup, or enable Email/Password in Firebase Console -> Authentication -> Sign-in method.',
          };
        }
        return { ok: false, code, error: err?.message || 'Registration failed.' };
      }
    },
    []
  );

  const signInWithEmailAndPin = useCallback(async (email: string, pin: string) => {
    const cleanEmail = email.trim().toLowerCase();
    if (!cleanEmail || !pin.trim()) {
      return { ok: false, error: 'Please enter both Email ID and PIN.' };
    }

    const now = Date.now();
    if (failedPinRef.current.lockedUntil > now) {
      const waitSec = Math.ceil((failedPinRef.current.lockedUntil - now) / 1000);
      return {
        ok: false,
        code: 'PIN_LOCKOUT',
        error: `Too many failed PIN attempts. Security Shield locked login for ${waitSec}s.`,
      };
    }

    try {
      setModerationLock(null);
      const derivedPass = await deriveAuthPasswordFromPin(cleanEmail, pin);
      const cred = await signInWithEmailAndPassword(auth, cleanEmail, derivedPass);
      await cred.user.reload();

      if (!cred.user.emailVerified) {
        return { ok: false, code: 'EMAIL_NOT_VERIFIED', error: 'Please verify your email link before continuing.' };
      }

      failedPinRef.current = { count: 0, lockedUntil: 0 };

      const snap = await getDoc(doc(db, 'users', cred.user.uid));
      if (snap.exists()) {
        const data = snap.data() as UserProfileDoc;
        if (data.status !== 'active' && cred.user.email !== BOOTSTRAPPED_ADMIN_EMAIL) {
          void reportSecurityAlert({
            category: 'suspicious_activity',
            severity: 'medium',
            source: 'auth_guard',
            title: `Restricted (${data.status.toUpperCase()}) Account Login Attempt`,
            detail: `${cleanEmail} attempted Email/PIN login while status="${data.status}".`,
            actorUid: cred.user.uid,
            actorEmail: cleanEmail,
            blocked: true,
          });
          setModerationLock({
            status: data.status,
            reason: data.banReason || 'Access restricted by Administrator.',
          });
          await signOut(auth);
          return { ok: false, error: data.banReason || `Account is ${data.status}.` };
        }
        await updateDoc(doc(db, 'users', cred.user.uid), {
          lastActivity: 'Signed in via Email & PIN',
          updatedAt: serverTimestamp(),
        });
      }
      return { ok: true };
    } catch (err: any) {
      const code = err?.code || '';
      if (code === 'auth/operation-not-allowed') {
        return {
          ok: false,
          code: 'EMAIL_PROVIDER_DISABLED',
          error:
            'Email/Password login is not enabled in Firebase Console yet. Please sign in with Google Verified Email.',
        };
      }
      failedPinRef.current.count += 1;
      if (failedPinRef.current.count >= 3) {
        failedPinRef.current.lockedUntil = Date.now() + 45_000;
        void reportSecurityAlert({
          category: 'pin_bruteforce',
          severity: 'high',
          source: 'auth_guard',
          title: 'Repeated Failed PIN Login Attempt (45s Lockout)',
          detail: `${failedPinRef.current.count} consecutive failed PIN attempts for ${cleanEmail}.`,
          actorEmail: cleanEmail,
          blocked: true,
        });
      }
      return { ok: false, code, error: err?.message || 'Invalid Email or PIN.' };
    }
  }, []);

  const resendVerificationEmail = useCallback(async () => {
    if (!auth.currentUser) return { ok: false, error: 'No active account.' };
    try {
      await sendEmailVerification(auth.currentUser);
      return { ok: true };
    } catch (err: any) {
      return { ok: false, error: err?.message || 'Failed to resend verification email.' };
    }
  }, []);

  const checkEmailVerificationNow = useCallback(async () => {
    if (!auth.currentUser) return { verified: false, error: 'Not signed in.' };
    try {
      await auth.currentUser.reload();
      const refreshed = auth.currentUser;
      setFirebaseUser(refreshed);
      if (refreshed?.emailVerified) {
        // Trigger profile check/creation cleanly
        const snap = await getDoc(doc(db, 'users', refreshed.uid));
        if (!snap.exists()) {
          const pendingRaw = sessionStorage.getItem(PENDING_REG_KEY);
          if (pendingRaw) {
            const pending = JSON.parse(pendingRaw) as PendingPinReg;
            const salt = generatePinSalt();
            const pinHash = await hashSecurityPin(pending.pin, salt);
            await setDoc(doc(db, 'users', refreshed.uid), {
              uid: refreshed.uid,
              email: (refreshed.email || '').slice(0, 150),
              displayName: pending.displayName.trim().slice(0, 80),
              emailVerified: true,
              pinHash,
              pinSalt: salt,
              role: 'user',
              status: 'active',
              banReason: '',
              plan: 'free',
              planExpiresAt: 0,
              activeSubId: '',
              lastActivity: 'Email Verified & Registered',
              createdAt: serverTimestamp(),
              updatedAt: serverTimestamp(),
            });
            sessionStorage.removeItem(PENDING_REG_KEY);
            setNeedsPinRegistration(false);
          } else {
            setNeedsPinRegistration(true);
          }
        }
        return { verified: true };
      }
      return {
        verified: false,
        error: 'Email not verified yet. Please click the verification link in your inbox/spam folder first.',
      };
    } catch (err: any) {
      return { verified: false, error: err?.message || 'Could not refresh verification status.' };
    }
  }, []);

  const completePinRegistration = useCallback(
    async (displayName: string, pin: string) => {
      const user = auth.currentUser;
      if (!user || !user.emailVerified || !user.email) {
        return { ok: false, error: 'Please verify your real email address first.' };
      }
      const cleanName = displayName.trim().slice(0, 80);
      if (!cleanName) {
        return { ok: false, error: 'Please enter your full name.' };
      }
      const pinCheck = validateStrongPin(pin);
      if (!pinCheck.valid) {
        return {
          ok: false,
          error:
            'Strong PIN required: 6–16 characters, no repeated (111111) or sequential (123456) numbers, at least 3 distinct characters.',
        };
      }

      const salt = generatePinSalt();
      const pinHash = await hashSecurityPin(pin, salt);
      const userPath = `users/${user.uid}`;

      try {
        await setDoc(doc(db, 'users', user.uid), {
          uid: user.uid,
          email: user.email.slice(0, 150),
          displayName: cleanName,
          emailVerified: true,
          pinHash,
          pinSalt: salt,
          role: 'user',
          status: 'active',
          banReason: '',
          plan: 'free',
          planExpiresAt: 0,
          activeSubId: '',
          lastActivity: 'Completed Verified Registration',
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
        setNeedsPinRegistration(false);
        return { ok: true };
      } catch (err) {
        handleFirestoreError(err, OperationType.WRITE, userPath);
      }
    },
    []
  );

  const verifyPinForSession = useCallback(
    async (pin: string) => {
      if (!userProfile) return false;
      if (failedPinRef.current.lockedUntil > Date.now()) {
        return false;
      }
      const hash = await hashSecurityPin(pin, userProfile.pinSalt);
      if (hash === userProfile.pinHash) {
        failedPinRef.current = { count: 0, lockedUntil: 0 };
        return true;
      }
      failedPinRef.current.count += 1;
      if (failedPinRef.current.count >= 3) {
        failedPinRef.current.lockedUntil = Date.now() + 45_000;
        void reportSecurityAlert({
          category: 'pin_bruteforce',
          severity: 'high',
          source: 'auth_guard',
          title: 'PIN Session Brute-Force Attempt Blocked',
          detail: `${failedPinRef.current.count} consecutive incorrect Security PIN verifications by ${userProfile.email}.`,
          actorUid: userProfile.uid,
          actorEmail: userProfile.email,
          blocked: true,
        });
      }
      return false;
    },
    [userProfile]
  );

  const updateSecurityPin = useCallback(
    async (oldPin: string, newPin: string) => {
      if (!firebaseUser || !userProfile) return { ok: false, error: 'Not signed in.' };
      const oldHash = await hashSecurityPin(oldPin, userProfile.pinSalt);
      if (oldHash !== userProfile.pinHash) {
        return { ok: false, error: 'Current PIN is incorrect.' };
      }
      const check = validateStrongPin(newPin);
      if (!check.valid) {
        return { ok: false, error: 'New PIN is too weak (use 6–16 non-sequential characters).' };
      }
      const newSalt = generatePinSalt();
      const newHash = await hashSecurityPin(newPin, newSalt);
      const path = `users/${firebaseUser.uid}`;
      try {
        await updateDoc(doc(db, 'users', firebaseUser.uid), {
          pinHash: newHash,
          pinSalt: newSalt,
          lastActivity: 'Updated Security PIN',
          updatedAt: serverTimestamp(),
        });
        return { ok: true };
      } catch (err) {
        handleFirestoreError(err, OperationType.UPDATE, path);
      }
    },
    [firebaseUser, userProfile]
  );

  const logoutUser = useCallback(async () => {
    sessionStorage.removeItem(PENDING_REG_KEY);
    setNeedsPinRegistration(false);
    setUserProfile(null);
    setIsAdminPanelOpen(false);
    await signOut(auth);
  }, []);

  const logUserActivity = useCallback(
    async (activity: string) => {
      if (!firebaseUser?.emailVerified || !userProfile || userProfile.status !== 'active') return;
      try {
        await updateDoc(doc(db, 'users', firebaseUser.uid), {
          lastActivity: activity.slice(0, 120),
          updatedAt: serverTimestamp(),
        });
      } catch {
        // Non-blocking activity trace
      }
    },
    [firebaseUser, userProfile]
  );

  const recordInitiatedSubscription = useCallback(
    async (plan: SubscriptionPlan): Promise<string | null> => {
      if (!firebaseUser?.emailVerified || !userProfile || userProfile.status !== 'active') {
        return null;
      }
      const subId = `sub_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
      try {
        await setDoc(doc(db, 'subscriptions', subId), {
          subId,
          userId: firebaseUser.uid,
          userEmail: (firebaseUser.email || userProfile.email).slice(0, 150),
          userName: (userProfile.displayName || 'User').slice(0, 80),
          planId: plan.id,
          amountInr: plan.priceInr,
          status: 'initiated',
          razorpayPaymentId: '',
          razorpayOrderId: '',
          expiresAt: 0,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
        await updateDoc(doc(db, 'users', firebaseUser.uid), {
          lastActivity: `Initiated ${plan.name.en} checkout`.slice(0, 120),
          updatedAt: serverTimestamp(),
        });
        return subId;
      } catch {
        return null;
      }
    },
    [firebaseUser, userProfile]
  );

  const recordCompletedSubscription = useCallback(
    async ({
      subId,
      plan,
      razorpayPaymentId,
      razorpayOrderId,
      expiresAt,
    }: {
      subId?: string | null;
      plan: SubscriptionPlan;
      razorpayPaymentId: string;
      razorpayOrderId: string;
      expiresAt: number;
    }) => {
      if (!firebaseUser?.emailVerified || !userProfile) return;

      const finalSubId =
        subId || `sub_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
      const txId = `tx_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
      const batch = writeBatch(db);

      const subRef = doc(db, 'subscriptions', finalSubId);
      if (subId) {
        batch.update(subRef, {
          status: 'active',
          razorpayPaymentId: razorpayPaymentId.slice(0, 100),
          razorpayOrderId: razorpayOrderId.slice(0, 100),
          expiresAt,
          updatedAt: serverTimestamp(),
        });
      } else {
        batch.set(subRef, {
          subId: finalSubId,
          userId: firebaseUser.uid,
          userEmail: (firebaseUser.email || userProfile.email).slice(0, 150),
          userName: (userProfile.displayName || 'User').slice(0, 80),
          planId: plan.id,
          amountInr: plan.priceInr,
          status: 'active',
          razorpayPaymentId: razorpayPaymentId.slice(0, 100),
          razorpayOrderId: razorpayOrderId.slice(0, 100),
          expiresAt,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      }

      batch.set(doc(db, 'wallet_transactions', txId), {
        txId,
        subscriptionId: finalSubId,
        userId: firebaseUser.uid,
        userEmail: (firebaseUser.email || userProfile.email).slice(0, 150),
        userName: (userProfile.displayName || 'User').slice(0, 80),
        planId: plan.id,
        type: 'credit',
        amountInr: plan.priceInr,
        razorpayPaymentId: razorpayPaymentId.slice(0, 100),
        status: 'settled',
        note: `Razorpay subscription payment (${plan.name.en})`.slice(0, 200),
        createdAt: serverTimestamp(),
      });

      batch.update(doc(db, 'users', firebaseUser.uid), {
        plan: plan.id,
        planExpiresAt: expiresAt,
        activeSubId: finalSubId,
        lastActivity: `Subscribed to ${plan.name.en}`.slice(0, 120),
        updatedAt: serverTimestamp(),
      });

      try {
        await batch.commit();
      } catch (err) {
        handleFirestoreError(err, OperationType.WRITE, `subscriptions/${finalSubId}`);
      }
    },
    [firebaseUser, userProfile]
  );

  const markSubscriptionFailed = useCallback(
    async (subId: string | null, status: 'failed' | 'cancelled') => {
      if (!subId || !firebaseUser?.emailVerified) return;
      try {
        await updateDoc(doc(db, 'subscriptions', subId), {
          status,
          updatedAt: serverTimestamp(),
        });
      } catch {
        // Non-blocking
      }
    },
    [firebaseUser]
  );

  return (
    <AuthContext.Provider
      value={{
        authReady,
        firebaseUser,
        userProfile,
        userSubscriptions,
        isAdmin,
        needsEmailVerification,
        needsPinRegistration,
        trialSession,
        trialStatus,
        trialSecondsRemaining,
        trialActive,
        moderationLock,
        isUserPanelOpen,
        isAdminPanelOpen,
        openUserPanel: () => setIsUserPanelOpen(true),
        closeUserPanel: () => setIsUserPanelOpen(false),
        openAdminPanel: () => setIsAdminPanelOpen(true),
        closeAdminPanel: () => setIsAdminPanelOpen(false),
        clearModerationLock: () => setModerationLock(null),
        signInWithGoogle,
        registerWithEmailAndPin,
        signInWithEmailAndPin,
        resendVerificationEmail,
        checkEmailVerificationNow,
        completePinRegistration,
        verifyPinForSession,
        updateSecurityPin,
        logoutUser,
        logUserActivity,
        recordInitiatedSubscription,
        recordCompletedSubscription,
        markSubscriptionFailed,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return ctx;
}
