import React, { useState, useEffect, useMemo } from 'react';
import {
  X,
  ShieldAlert,
  Wallet,
  Users,
  Activity,
  Ban,
  ShieldOff,
  UserX,
  CheckCircle2,
  Crown,
  Trash2,
  Search,
  IndianRupee,
  ArrowDownLeft,
  ArrowUpRight,
  ExternalLink,
  SlidersHorizontal,
  Plus,
  Pencil,
  Sparkles,
  Power,
  MessageSquareHeart,
  Star,
  Send,
  ShieldCheck,
  RefreshCw,
  Unlock,
} from 'lucide-react';
import {
  collection,
  query,
  orderBy,
  onSnapshot,
  doc,
  updateDoc,
  deleteDoc,
  setDoc,
  serverTimestamp,
} from 'firebase/firestore';
import {
  BOOTSTRAPPED_ADMIN_EMAIL,
  db,
  OperationType,
  handleFirestoreError,
} from '../firebase';
import {
  SecurityAlertDoc,
  SecurityAlertStatus,
  ServerSecurityEvent,
} from '../types/security';
import {
  useAuth,
  UserProfileDoc,
  SubscriptionHistoryDoc,
  WalletTransactionDoc,
  AccountStatus,
  TrialSessionDoc,
} from '../contexts/AuthContext';
import { useSubscription } from '../contexts/SubscriptionContext';
import { useLanguage, pickText } from '../i18n/LanguageContext';
import {
  CustomPlanRecord,
  PLAN_CONSTRAINTS,
  PlanDisplayMode,
  SUBSCRIPTION_PLANS,
  customPlanToSubscriptionPlan,
  formatPlanDisplayName,
} from '../../shared/subscriptionPlans';
import {
  FeedbackEntryDoc,
  FeedbackStatus,
  FEEDBACK_CATEGORIES,
  FEEDBACK_CONSTRAINTS,
  FEEDBACK_STATUS_LABELS,
  FEEDBACK_TAG_LABELS,
  toTimestampMillis,
} from '../types/feedback';

interface PlanFormState {
  editingPlanId: string | null;
  name: string;
  priceInr: string;
  durationDays: string;
  subtitle: string;
  badge: string;
  featuresText: string;
  razorpayPlanId: string;
  sortOrder: string;
  active: boolean;
}

const EMPTY_PLAN_FORM: PlanFormState = {
  editingPlanId: null,
  name: '',
  priceInr: '49',
  durationDays: '30',
  subtitle: 'Full HD & 3x Ultra-HD Flex Print Export',
  badge: 'CUSTOM OFFER',
  featuresText: '2x HD & 3x Ultra-HD Flex Export\nCommercial Print Ready\nInstant UPI / Card Activation',
  razorpayPlanId: '',
  sortOrder: '10',
  active: true,
};

const STARTER_PRESETS: Array<{ label: string; data: Omit<PlanFormState, 'editingPlanId' | 'active'> }> = [
  {
    label: '7-Day Mini ₹29',
    data: {
      name: '7-Day Express Pass',
      priceInr: '29',
      durationDays: '7',
      subtitle: '7 Days · Quick shop & event print pack',
      badge: 'MINI PASS',
      featuresText: '7 Days Unlimited 2x/3x HD Export\nZero Watermark Vector & PNG\nInstant Razorpay Activation',
      razorpayPlanId: '',
      sortOrder: '5',
    },
  },
  {
    label: 'Festival Offer ₹49',
    data: {
      name: 'Festival Special Pro',
      priceInr: '49',
      durationDays: '30',
      subtitle: '30 Days · Limited-time 50% discount',
      badge: '50% OFF',
      featuresText: '30 Days Full Pro Membership\n3x Ultra-HD Flex Print Exports\nPriority Banner & Ad Templates',
      razorpayPlanId: '',
      sortOrder: '10',
    },
  },
  {
    label: 'Studio 90 Days ₹199',
    data: {
      name: 'Studio Quarterly',
      priceInr: '199',
      durationDays: '90',
      subtitle: '90 Days · Built for flex shops & agencies',
      badge: 'POPULAR',
      featuresText: '90 Days Commercial Pro License\nUltra-HD Print & Social Media Kit\nMulti-Device Cloud Account Sync',
      razorpayPlanId: '',
      sortOrder: '15',
    },
  },
];

export const AdminPanelModal: React.FC = () => {
  const { lang } = useLanguage();
  const { isAdmin, firebaseUser, isAdminPanelOpen, closeAdminPanel } = useAuth();
  const { plans, planMode } = useSubscription();

  const [activeTab, setActiveTab] = useState<
    'wallet' | 'users' | 'subscriptions' | 'custom_plans' | 'feedback' | 'security'
  >('wallet');
  const [usersList, setUsersList] = useState<UserProfileDoc[]>([]);
  const [subsList, setSubsList] = useState<SubscriptionHistoryDoc[]>([]);
  const [walletList, setWalletList] = useState<WalletTransactionDoc[]>([]);
  const [trialSessionsMap, setTrialSessionsMap] = useState<Record<string, TrialSessionDoc>>({});
  const [allCustomPlans, setAllCustomPlans] = useState<CustomPlanRecord[]>([]);
  const [feedbackList, setFeedbackList] = useState<FeedbackEntryDoc[]>([]);
  const [securityAlertsList, setSecurityAlertsList] = useState<SecurityAlertDoc[]>([]);
  const [serverSecurityEvents, setServerSecurityEvents] = useState<ServerSecurityEvent[]>([]);
  const [blockedIpsList, setBlockedIpsList] = useState<
    Array<{ ipKey: string; ipMasked: string; strikes: number; blockedUntilMs: number }>
  >([]);
  const [securityFilter, setSecurityFilter] = useState<
    'all' | 'open' | 'critical' | 'resolved' | 'server_waf'
  >('all');
  const [securitySearch, setSecuritySearch] = useState('');
  const [loadingServerSecurity, setLoadingServerSecurity] = useState(false);
  const [securityStack, setSecurityStack] = useState<{
    wafAndRateLimit: boolean;
    turnstileEnabled: boolean;
    firebaseAuthEnforced: boolean;
    signedStorageMode: string;
    signedStorageExternal: boolean;
    jsObfuscatorEnabled: boolean;
    watermarkEngines: { sharpReady: boolean; ffmpegReady: boolean };
  } | null>(null);
  const [replyDrafts, setReplyDrafts] = useState<Record<string, string>>({});
  const [feedbackStatusFilter, setFeedbackStatusFilter] = useState<'all' | FeedbackStatus>('all');
  const [searchTerm, setSearchTerm] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | AccountStatus | 'pro'>('all');
  const [grantPlanId, setGrantPlanId] = useState<string>('pro_monthly');
  const [actionTargetUid, setActionTargetUid] = useState<string | null>(null);
  const [moderationReason, setModerationReason] = useState('');
  const [payoutAmount, setPayoutAmount] = useState('');
  const [payoutNote, setPayoutNote] = useState('');
  const [planForm, setPlanForm] = useState<PlanFormState>(EMPTY_PLAN_FORM);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [toastMsg, setToastMsg] = useState<string | null>(null);

  const fetchServerSecurityFeed = React.useCallback(async () => {
    if (!firebaseUser || !isAdmin) return;
    setLoadingServerSecurity(true);
    try {
      const token = await firebaseUser.getIdToken();
      const res = await fetch('/api/security/events', {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (res.ok) {
        const data = await res.json();
        setServerSecurityEvents(Array.isArray(data?.events) ? data.events : []);
        setBlockedIpsList(Array.isArray(data?.blockedIps) ? data.blockedIps : []);
        if (data?.securityStack) {
          setSecurityStack(data.securityStack);
        }
      }
    } catch {
      // Non-blocking
    } finally {
      setLoadingServerSecurity(false);
    }
  }, [firebaseUser, isAdmin]);

  useEffect(() => {
    if (!isAdminPanelOpen || !isAdmin) return;

    const unsubUsers = onSnapshot(
      query(collection(db, 'users'), orderBy('createdAt', 'desc')),
      (snap) => {
        setUsersList(snap.docs.map((d) => d.data() as UserProfileDoc));
      },
      (error) => handleFirestoreError(error, OperationType.LIST, 'users')
    );

    const unsubSubs = onSnapshot(
      query(collection(db, 'subscriptions'), orderBy('createdAt', 'desc')),
      (snap) => {
        setSubsList(snap.docs.map((d) => d.data() as SubscriptionHistoryDoc));
      },
      (error) => handleFirestoreError(error, OperationType.LIST, 'subscriptions')
    );

    const unsubWallet = onSnapshot(
      query(collection(db, 'wallet_transactions'), orderBy('createdAt', 'desc')),
      (snap) => {
        setWalletList(snap.docs.map((d) => d.data() as WalletTransactionDoc));
      },
      (error) => handleFirestoreError(error, OperationType.LIST, 'wallet_transactions')
    );

    const unsubCustomPlans = onSnapshot(
      collection(db, 'custom_plans'),
      (snap) => {
        const rows = snap.docs
          .map((d) => d.data() as CustomPlanRecord)
          .sort((a, b) => (a.sortOrder ?? 100) - (b.sortOrder ?? 100));
        setAllCustomPlans(rows);
      },
      (error) => handleFirestoreError(error, OperationType.LIST, 'custom_plans')
    );

    const unsubFeedback = onSnapshot(
      query(collection(db, 'feedback_entries'), orderBy('createdAt', 'desc')),
      (snap) => {
        setFeedbackList(snap.docs.map((d) => d.data() as FeedbackEntryDoc));
      },
      (error) => handleFirestoreError(error, OperationType.LIST, 'feedback_entries')
    );

    const unsubTrials = onSnapshot(
      collection(db, 'trial_sessions'),
      (snap) => {
        const map: Record<string, TrialSessionDoc> = {};
        for (const d of snap.docs) {
          map[d.id] = d.data() as TrialSessionDoc;
        }
        setTrialSessionsMap(map);
      },
      (error) => handleFirestoreError(error, OperationType.LIST, 'trial_sessions')
    );

    const isBootstrapped = firebaseUser?.email === BOOTSTRAPPED_ADMIN_EMAIL;
    const unsubSecurityAlerts = isBootstrapped
      ? onSnapshot(
          query(collection(db, 'security_alerts'), orderBy('createdAt', 'desc')),
          (snap) => {
            setSecurityAlertsList(snap.docs.map((d) => d.data() as SecurityAlertDoc));
          },
          (error) => handleFirestoreError(error, OperationType.LIST, 'security_alerts')
        )
      : () => {};

    void fetchServerSecurityFeed();

    return () => {
      unsubUsers();
      unsubSubs();
      unsubWallet();
      unsubCustomPlans();
      unsubFeedback();
      unsubTrials();
      unsubSecurityAlerts();
    };
  }, [isAdminPanelOpen, isAdmin, firebaseUser, fetchServerSecurityFeed]);

  const grantablePlans = useMemo(() => {
    const customMapped = allCustomPlans
      .filter((p) => p.active)
      .map(customPlanToSubscriptionPlan);
    const seen = new Set(customMapped.map((p) => p.id));
    return [...customMapped, ...SUBSCRIPTION_PLANS.filter((p) => !seen.has(p.id))];
  }, [allCustomPlans]);

  const walletStats = useMemo(() => {
    let totalCredits = 0;
    let totalDebits = 0;
    for (const tx of walletList) {
      if (tx.status === 'refunded') continue;
      if (tx.type === 'credit') totalCredits += tx.amountInr || 0;
      if (tx.type === 'debit') totalDebits += tx.amountInr || 0;
    }
    return {
      totalCredits,
      totalDebits,
      balance: Math.max(0, totalCredits - totalDebits),
      activeProUsers: usersList.filter(
        (u) => u.plan !== 'free' && u.planExpiresAt > Date.now() && u.status === 'active'
      ).length,
      liveInitiated: subsList.filter((s) => s.status === 'initiated').length,
    };
  }, [walletList, usersList, subsList]);

  const filteredUsers = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    return usersList.filter((u) => {
      const matchesSearch =
        !q ||
        u.email.toLowerCase().includes(q) ||
        u.displayName.toLowerCase().includes(q) ||
        u.uid.toLowerCase().includes(q);
      if (!matchesSearch) return false;
      if (statusFilter === 'all') return true;
      if (statusFilter === 'pro') return u.plan !== 'free' && u.planExpiresAt > Date.now();
      return u.status === statusFilter;
    });
  }, [usersList, searchTerm, statusFilter]);

  const securityStats = useMemo(() => {
    const openFirestore = securityAlertsList.filter((a) => a.status === 'open').length;
    const openServer = serverSecurityEvents.filter((e) => e.status === 'open').length;
    const criticalCount =
      securityAlertsList.filter((a) => a.severity === 'critical' && a.status !== 'resolved').length +
      serverSecurityEvents.filter((e) => e.severity === 'critical' && e.status !== 'resolved').length;
    return {
      openCount: openFirestore + openServer,
      criticalCount,
      serverBlockedCount: serverSecurityEvents.filter((e) => e.blocked).length,
      quarantinedIps: blockedIpsList.length,
    };
  }, [securityAlertsList, serverSecurityEvents, blockedIpsList]);

  if (!isAdminPanelOpen || !isAdmin) return null;

  const notify = (msg: string) => {
    setToastMsg(msg);
    setTimeout(() => setToastMsg(null), 4000);
  };

  const handleSetPlanMode = async (mode: PlanDisplayMode) => {
    if (!firebaseUser) return;
    setBusyId('plan_mode');
    try {
      await setDoc(doc(db, 'site_settings', 'plans_config'), {
        settingId: 'plans_config',
        mode,
        updatedBy: firebaseUser.uid,
        updatedAt: serverTimestamp(),
      });
      const label =
        mode === 'custom_only'
          ? 'Custom Plans Only Mode'
          : mode === 'hybrid'
          ? 'Hybrid Mode (Custom + Default)'
          : 'Default Plans Only Mode';
      notify(`Pricing display switched to: ${label}`);
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, 'site_settings/plans_config');
    } finally {
      setBusyId(null);
    }
  };

  const handleSaveCustomPlan = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanName = planForm.name.trim().slice(0, PLAN_CONSTRAINTS.MAX_NAME_LEN);
    const priceNum = Math.round(Number(planForm.priceInr));
    const daysNum = Math.round(Number(planForm.durationDays));
    const sortNum = Math.max(
      0,
      Math.min(PLAN_CONSTRAINTS.MAX_SORT_ORDER, Math.round(Number(planForm.sortOrder) || 0))
    );

    if (!cleanName) {
      notify('Please enter a plan name.');
      return;
    }
    if (
      !Number.isFinite(priceNum) ||
      priceNum < PLAN_CONSTRAINTS.MIN_PRICE_INR ||
      priceNum > PLAN_CONSTRAINTS.MAX_PRICE_INR
    ) {
      notify(
        `Price must be between ₹${PLAN_CONSTRAINTS.MIN_PRICE_INR} and ₹${PLAN_CONSTRAINTS.MAX_PRICE_INR}.`
      );
      return;
    }
    if (
      !Number.isFinite(daysNum) ||
      daysNum < PLAN_CONSTRAINTS.MIN_DURATION_DAYS ||
      daysNum > PLAN_CONSTRAINTS.MAX_DURATION_DAYS
    ) {
      notify(
        `Validity days must be between ${PLAN_CONSTRAINTS.MIN_DURATION_DAYS} and ${PLAN_CONSTRAINTS.MAX_DURATION_DAYS} days.`
      );
      return;
    }

    const slug =
      cleanName
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, '_')
        .replace(/^_+|_+$/g, '')
        .slice(0, 32) || 'plan';
    const planId =
      planForm.editingPlanId || `custom_${slug}_${Date.now().toString(36)}`.slice(0, 128);

    const payload = {
      planId,
      name: cleanName,
      subtitle: planForm.subtitle.trim().slice(0, PLAN_CONSTRAINTS.MAX_SUBTITLE_LEN),
      badge: planForm.badge.trim().slice(0, PLAN_CONSTRAINTS.MAX_BADGE_LEN),
      priceInr: priceNum,
      durationDays: daysNum,
      featuresText: planForm.featuresText.trim().slice(0, PLAN_CONSTRAINTS.MAX_FEATURES_LEN),
      razorpayPlanId: planForm.razorpayPlanId.trim().slice(0, PLAN_CONSTRAINTS.MAX_RZP_PLAN_LEN),
      active: Boolean(planForm.active),
      sortOrder: sortNum,
    };

    setBusyId('save_plan');
    try {
      if (planForm.editingPlanId) {
        await updateDoc(doc(db, 'custom_plans', planId), {
          ...payload,
          updatedAt: serverTimestamp(),
        });
        notify(`Updated custom plan "${cleanName}" (₹${priceNum} / ${daysNum}d).`);
      } else {
        await setDoc(doc(db, 'custom_plans', planId), {
          ...payload,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
        notify(`Created new custom plan "${cleanName}" (₹${priceNum} / ${daysNum}d).`);
      }
      setPlanForm(EMPTY_PLAN_FORM);
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, `custom_plans/${planId}`);
    } finally {
      setBusyId(null);
    }
  };

  const handleEditCustomPlan = (plan: CustomPlanRecord) => {
    setPlanForm({
      editingPlanId: plan.planId,
      name: plan.name,
      priceInr: String(plan.priceInr),
      durationDays: String(plan.durationDays),
      subtitle: plan.subtitle || '',
      badge: plan.badge || '',
      featuresText: plan.featuresText || '',
      razorpayPlanId: plan.razorpayPlanId || '',
      sortOrder: String(plan.sortOrder ?? 10),
      active: plan.active,
    });
  };

  const handleToggleCustomPlanActive = async (plan: CustomPlanRecord) => {
    setBusyId(plan.planId);
    try {
      await updateDoc(doc(db, 'custom_plans', plan.planId), {
        active: !plan.active,
        updatedAt: serverTimestamp(),
      });
      notify(`${plan.name} is now ${!plan.active ? 'ACTIVE' : 'PAUSED'}.`);
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `custom_plans/${plan.planId}`);
    } finally {
      setBusyId(null);
    }
  };

  const handleDeleteCustomPlan = async (plan: CustomPlanRecord) => {
    setBusyId(plan.planId);
    try {
      await deleteDoc(doc(db, 'custom_plans', plan.planId));
      if (planForm.editingPlanId === plan.planId) {
        setPlanForm(EMPTY_PLAN_FORM);
      }
      notify(`Deleted custom plan "${plan.name}".`);
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, `custom_plans/${plan.planId}`);
    } finally {
      setBusyId(null);
    }
  };

  const handleModerateUser = async (
    targetUser: UserProfileDoc,
    newStatus: AccountStatus,
    defaultReason: string
  ) => {
    if (targetUser.uid === firebaseUser?.uid && newStatus !== 'active') {
      notify('You cannot ban, block, or kick your own active Admin account.');
      return;
    }
    setBusyId(targetUser.uid);
    const reasonText =
      actionTargetUid === targetUser.uid && moderationReason.trim()
        ? moderationReason.trim().slice(0, 300)
        : newStatus === 'active'
        ? ''
        : defaultReason;

    try {
      await updateDoc(doc(db, 'users', targetUser.uid), {
        status: newStatus,
        banReason: reasonText,
        updatedAt: serverTimestamp(),
      });
      setActionTargetUid(null);
      setModerationReason('');
      notify(`${targetUser.email} status updated to ${newStatus.toUpperCase()}`);
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `users/${targetUser.uid}`);
    } finally {
      setBusyId(null);
    }
  };

  const handleDeleteUser = async (targetUser: UserProfileDoc) => {
    if (targetUser.uid === firebaseUser?.uid) {
      notify('Cannot delete your own Admin record.');
      return;
    }
    setBusyId(targetUser.uid);
    try {
      await deleteDoc(doc(db, 'users', targetUser.uid));
      notify(`Removed user record for ${targetUser.email}`);
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, `users/${targetUser.uid}`);
    } finally {
      setBusyId(null);
    }
  };

  const handleAdminGrantOrRevokePro = async (targetUser: UserProfileDoc, grant: boolean) => {
    setBusyId(targetUser.uid);
    try {
      if (grant) {
        const chosenPlan =
          grantablePlans.find((p) => p.id === grantPlanId) ||
          grantablePlans[0] ||
          SUBSCRIPTION_PLANS[0];
        const expiresAt = Date.now() + (chosenPlan.durationDays || 30) * 24 * 60 * 60 * 1000;
        await updateDoc(doc(db, 'users', targetUser.uid), {
          plan: chosenPlan.id,
          planExpiresAt: expiresAt,
          activeSubId: `admin_grant_${Date.now()}`,
          updatedAt: serverTimestamp(),
        });
        notify(
          `Granted ${chosenPlan.name.en} (${chosenPlan.durationDays}d) to ${targetUser.email}`
        );
      } else {
        await updateDoc(doc(db, 'users', targetUser.uid), {
          plan: 'free',
          planExpiresAt: 0,
          activeSubId: '',
          updatedAt: serverTimestamp(),
        });
        notify(`Reverted ${targetUser.email} to Free plan`);
      }
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `users/${targetUser.uid}`);
    } finally {
      setBusyId(null);
    }
  };

  const handleResetUserTrial = async (targetUser: UserProfileDoc) => {
    setBusyId(targetUser.uid);
    try {
      await updateDoc(doc(db, 'trial_sessions', targetUser.uid), {
        uid: targetUser.uid,
        email: targetUser.email,
        durationSeconds: 300,
        startedAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      notify(`Granted fresh 5-minute trial to ${targetUser.email}`);
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `trial_sessions/${targetUser.uid}`);
    } finally {
      setBusyId(null);
    }
  };

  const handleRecordWalletPayout = async (e: React.FormEvent) => {
    e.preventDefault();
    const amount = Number(payoutAmount);
    if (!amount || amount <= 0 || amount > 100000 || !firebaseUser) {
      notify('Enter a valid amount between ₹1 and ₹100,000.');
      return;
    }
    const txId = `tx_payout_${Date.now()}`;
    try {
      await setDoc(doc(db, 'wallet_transactions', txId), {
        txId,
        subscriptionId: `payout_${Date.now()}`,
        userId: firebaseUser.uid,
        userEmail: firebaseUser.email || 'admin@bharatdesign.in',
        userName: 'Admin Withdrawal',
        planId: 'wallet_adjustment',
        type: 'debit',
        amountInr: amount,
        razorpayPaymentId: 'admin_settlement',
        status: 'settled',
        note: (payoutNote.trim() || 'Admin wallet settlement / withdrawal').slice(0, 200),
        createdAt: serverTimestamp(),
      });
      setPayoutAmount('');
      setPayoutNote('');
      notify(`Recorded ₹${amount} wallet withdrawal entry.`);
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, `wallet_transactions/${txId}`);
    }
  };

  const handleUpdateSubStatus = async (
    sub: SubscriptionHistoryDoc,
    status: SubscriptionHistoryDoc['status']
  ) => {
    try {
      await updateDoc(doc(db, 'subscriptions', sub.subId), {
        status,
        updatedAt: serverTimestamp(),
      });
      notify(`Subscription ${sub.subId} marked ${status}`);
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `subscriptions/${sub.subId}`);
    }
  };

  const handleUpdateFeedbackStatus = async (
    entry: FeedbackEntryDoc,
    nextStatus: FeedbackStatus
  ) => {
    setBusyId(entry.feedbackId);
    try {
      await updateDoc(doc(db, 'feedback_entries', entry.feedbackId), {
        status: nextStatus,
        updatedAt: serverTimestamp(),
      });
      notify(`Feedback #${entry.feedbackId.slice(-6)} marked ${nextStatus}`);
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `feedback_entries/${entry.feedbackId}`);
    } finally {
      setBusyId(null);
    }
  };

  const handleSendFeedbackReply = async (entry: FeedbackEntryDoc) => {
    const cleanReply = (replyDrafts[entry.feedbackId] ?? entry.adminReply ?? '')
      .trim()
      .slice(0, FEEDBACK_CONSTRAINTS.MAX_REPLY_LEN);
    if (!cleanReply) return;

    setBusyId(entry.feedbackId);
    try {
      const nextStatus: FeedbackStatus =
        entry.status === 'new' ? 'reviewing' : entry.status;
      await updateDoc(doc(db, 'feedback_entries', entry.feedbackId), {
        adminReply: cleanReply,
        status: nextStatus,
        updatedAt: serverTimestamp(),
      });
      notify(`Reply sent to ${entry.authorName}`);
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `feedback_entries/${entry.feedbackId}`);
    } finally {
      setBusyId(null);
    }
  };

  const handleDeleteFeedbackEntry = async (feedbackId: string) => {
    setBusyId(feedbackId);
    try {
      await deleteDoc(doc(db, 'feedback_entries', feedbackId));
      notify('Feedback entry removed');
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, `feedback_entries/${feedbackId}`);
    } finally {
      setBusyId(null);
    }
  };

  const handleUpdateSecurityAlertStatus = async (
    alert: SecurityAlertDoc,
    status: SecurityAlertStatus,
    adminNote = ''
  ) => {
    setBusyId(alert.alertId);
    try {
      await updateDoc(doc(db, 'security_alerts', alert.alertId), {
        status,
        adminNote: (adminNote || alert.adminNote || '').slice(0, 300),
        updatedAt: serverTimestamp(),
      });
      notify(`Alert "${alert.title}" marked ${status.toUpperCase()}.`);
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `security_alerts/${alert.alertId}`);
    } finally {
      setBusyId(null);
    }
  };

  const handleDeleteSecurityAlert = async (alertId: string) => {
    setBusyId(alertId);
    try {
      await deleteDoc(doc(db, 'security_alerts', alertId));
      notify('Security alert deleted.');
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, `security_alerts/${alertId}`);
    } finally {
      setBusyId(null);
    }
  };

  const handleServerSecurityAction = async (
    action: 'acknowledge' | 'resolve' | 'delete' | 'clear_resolved' | 'unblock_ip',
    targetId?: string
  ) => {
    if (!firebaseUser) return;
    setBusyId(targetId || action);
    try {
      const token = await firebaseUser.getIdToken();
      const res = await fetch('/api/security/events/action', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ action, targetId }),
      });
      const data = await res.json();
      if (res.ok && data?.success) {
        setServerSecurityEvents(Array.isArray(data.events) ? data.events : []);
        setBlockedIpsList(Array.isArray(data.blockedIps) ? data.blockedIps : []);
        notify(data.message || 'Server security updated.');
      } else {
        notify(data?.error || 'Could not update server security event.');
      }
    } catch {
      notify('Failed to reach server security endpoint.');
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-2 sm:p-5 bg-black/90 backdrop-blur-md animate-in fade-in duration-150">
      <div className="bg-slate-900 border border-slate-800 rounded-3xl w-full max-w-5xl max-h-[94vh] flex flex-col shadow-2xl overflow-hidden">
        {/* Header */}
        <div className="flex items-center justify-between px-5 sm:px-6 py-4 border-b border-slate-800 bg-slate-950/80 gap-3">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-gradient-to-tr from-rose-500 to-amber-500 flex items-center justify-center text-slate-950 shadow-lg shrink-0">
              <ShieldAlert className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-base font-extrabold text-white flex items-center gap-2 flex-wrap">
                <span>
                  {pickText(lang, {
                    en: 'MPR Studio Admin Command Center',
                    hi: 'एमपीआर स्टूडियो एडमिन कंट्रोल पैनल',
                    bn: 'এম্পিয়ার স্টুডিও অ্যাডমিন কন্ট্রোল প্যানেল',
                  })}
                </span>
                <span className="text-[10px] font-bold bg-emerald-500/20 text-emerald-300 border border-emerald-500/40 px-2 py-0.5 rounded">
                  LIVE SYNC
                </span>
              </h2>
              <p className="text-[11px] text-slate-400 font-mono">
                Admin: {firebaseUser?.email}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <a
              href="?test_user=1"
              target="_blank"
              rel="noopener noreferrer"
              className="px-3 py-1.5 rounded-xl bg-sky-500/15 hover:bg-sky-500/25 border border-sky-500/40 text-sky-300 text-[11px] font-bold flex items-center gap-1.5 transition-colors whitespace-nowrap"
              title="Open a separate isolated tab to test user registration/login without logging out Admin"
            >
              <ExternalLink className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">
                {pickText(lang, {
                  en: 'Test User Tab',
                  hi: 'टेस्ट यूज़र टैब',
                  bn: 'টেস্ট ইউজার ট্যাব',
                })}
              </span>
            </a>

            <button
              onClick={closeAdminPanel}
              className="p-2 hover:bg-slate-800 rounded-xl text-slate-400 hover:text-white transition-colors"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Summary Metrics Strip */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 px-5 sm:px-6 py-3.5 bg-slate-950/50 border-b border-slate-800">
          <div className="p-3 rounded-2xl bg-gradient-to-br from-emerald-500/15 to-slate-900 border border-emerald-500/30">
            <div className="text-[10px] font-bold uppercase text-emerald-300 flex items-center gap-1">
              <Wallet className="w-3.5 h-3.5" />
              <span>Admin Wallet</span>
            </div>
            <div className="text-xl font-black text-white mt-0.5 flex items-center">
              <IndianRupee className="w-4 h-4 text-emerald-400" />
              <span>{walletStats.balance.toLocaleString('en-IN')}</span>
            </div>
          </div>

          <div className="p-3 rounded-2xl bg-slate-900 border border-slate-800">
            <div className="text-[10px] font-bold uppercase text-amber-300 flex items-center gap-1">
              <Crown className="w-3.5 h-3.5" />
              <span>Active Pro Users</span>
            </div>
            <div className="text-xl font-black text-white mt-0.5">{walletStats.activeProUsers}</div>
          </div>

          <div className="p-3 rounded-2xl bg-slate-900 border border-slate-800">
            <div className="text-[10px] font-bold uppercase text-sky-300 flex items-center gap-1">
              <Users className="w-3.5 h-3.5" />
              <span>Total Users</span>
            </div>
            <div className="text-xl font-black text-white mt-0.5">{usersList.length}</div>
          </div>

          <div className="p-3 rounded-2xl bg-slate-900 border border-slate-800">
            <div className="text-[10px] font-bold uppercase text-rose-300 flex items-center gap-1">
              <Activity className="w-3.5 h-3.5" />
              <span>Live Checkouts</span>
            </div>
            <div className="text-xl font-black text-white mt-0.5">
              {walletStats.liveInitiated}
              <span className="text-[11px] font-normal text-slate-400 ml-1">
                / {subsList.length} total
              </span>
            </div>
          </div>
        </div>

        {/* Navigation Tabs */}
        <div className="grid grid-cols-2 sm:flex sm:items-center gap-1.5 sm:gap-2 px-4 sm:px-6 py-2.5 sm:py-0 sm:pt-3 border-b border-slate-800 bg-slate-950/40">
          <button
            type="button"
            onClick={() => setActiveTab('wallet')}
            className={`px-3 sm:px-4 py-2 sm:py-2.5 text-xs font-bold rounded-xl sm:rounded-none sm:border-b-2 transition-colors whitespace-nowrap flex items-center justify-center sm:justify-start gap-1.5 cursor-pointer ${
              activeTab === 'wallet'
                ? 'bg-amber-500/15 sm:bg-transparent text-amber-300 border border-amber-500/40 sm:border-0 sm:border-b-2 sm:border-amber-400'
                : 'text-slate-400 hover:text-white border border-slate-800/80 sm:border-0 sm:border-b-2 sm:border-transparent'
            }`}
          >
            <Wallet className="w-3.5 h-3.5 shrink-0" />
            <span className="truncate">Wallet ({walletList.length})</span>
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('custom_plans')}
            className={`px-3 sm:px-4 py-2 sm:py-2.5 text-xs font-bold rounded-xl sm:rounded-none sm:border-b-2 transition-colors whitespace-nowrap flex items-center justify-center sm:justify-start gap-1.5 cursor-pointer ${
              activeTab === 'custom_plans'
                ? 'bg-amber-500/15 sm:bg-transparent text-amber-300 border border-amber-500/40 sm:border-0 sm:border-b-2 sm:border-amber-400'
                : 'text-amber-200/90 hover:text-white border border-amber-500/30 sm:border-0 sm:border-b-2 sm:border-transparent'
            }`}
          >
            <SlidersHorizontal className="w-3.5 h-3.5 text-amber-400 shrink-0" />
            <span className="truncate">
              Custom Plans ({allCustomPlans.filter((p) => p.active).length})
            </span>
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('users')}
            className={`px-3 sm:px-4 py-2 sm:py-2.5 text-xs font-bold rounded-xl sm:rounded-none sm:border-b-2 transition-colors whitespace-nowrap flex items-center justify-center sm:justify-start gap-1.5 cursor-pointer ${
              activeTab === 'users'
                ? 'bg-amber-500/15 sm:bg-transparent text-amber-300 border border-amber-500/40 sm:border-0 sm:border-b-2 sm:border-amber-400'
                : 'text-slate-400 hover:text-white border border-slate-800/80 sm:border-0 sm:border-b-2 sm:border-transparent'
            }`}
          >
            <Users className="w-3.5 h-3.5 shrink-0" />
            <span className="truncate">Users ({usersList.length})</span>
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('subscriptions')}
            className={`px-3 sm:px-4 py-2 sm:py-2.5 text-xs font-bold rounded-xl sm:rounded-none sm:border-b-2 transition-colors whitespace-nowrap flex items-center justify-center sm:justify-start gap-1.5 cursor-pointer ${
              activeTab === 'subscriptions'
                ? 'bg-amber-500/15 sm:bg-transparent text-amber-300 border border-amber-500/40 sm:border-0 sm:border-b-2 sm:border-amber-400'
                : 'text-slate-400 hover:text-white border border-slate-800/80 sm:border-0 sm:border-b-2 sm:border-transparent'
            }`}
          >
            <Activity className="w-3.5 h-3.5 shrink-0" />
            <span className="truncate">Subs ({subsList.length})</span>
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('feedback')}
            className={`px-3 sm:px-4 py-2 sm:py-2.5 text-xs font-bold rounded-xl sm:rounded-none sm:border-b-2 transition-colors whitespace-nowrap flex items-center justify-center sm:justify-start gap-1.5 cursor-pointer ${
              activeTab === 'feedback'
                ? 'bg-amber-500/15 sm:bg-transparent text-amber-300 border border-amber-500/40 sm:border-0 sm:border-b-2 sm:border-amber-400'
                : 'text-slate-400 hover:text-white border border-slate-800/80 sm:border-0 sm:border-b-2 sm:border-transparent'
            }`}
          >
            <MessageSquareHeart className="w-3.5 h-3.5 text-amber-400 shrink-0" />
            <span className="truncate">Feedback ({feedbackList.length})</span>
          </button>
          <button
            type="button"
            onClick={() => {
              setActiveTab('security');
              void fetchServerSecurityFeed();
            }}
            className={`px-3 sm:px-4 py-2 sm:py-2.5 text-xs font-bold rounded-xl sm:rounded-none sm:border-b-2 transition-colors whitespace-nowrap flex items-center justify-center sm:justify-start gap-1.5 cursor-pointer ${
              activeTab === 'security'
                ? 'bg-rose-500/15 sm:bg-transparent text-rose-300 border border-rose-500/40 sm:border-0 sm:border-b-2 sm:border-rose-400'
                : 'text-rose-200/90 hover:text-white border border-rose-500/30 sm:border-0 sm:border-b-2 sm:border-transparent'
            }`}
          >
            <ShieldAlert
              className={`w-3.5 h-3.5 text-rose-400 shrink-0 ${
                securityStats.openCount > 0 ? 'animate-pulse' : ''
              }`}
            />
            <span className="truncate">
              Security Shield ({securityStats.openCount})
            </span>
          </button>
        </div>

        {toastMsg && (
          <div className="mx-5 mt-3 p-2.5 rounded-xl bg-emerald-500/15 border border-emerald-500/40 text-xs text-emerald-200 font-semibold">
            {toastMsg}
          </div>
        )}

        {/* Tab Content */}
        <div className="p-5 sm:p-6 overflow-y-auto flex-1 space-y-5">
          {/* TAB 1: WALLET & REVENUE LEDGER */}
          {activeTab === 'wallet' && (
            <div className="space-y-4">
              <div className="p-3.5 rounded-2xl bg-gradient-to-r from-amber-500/15 via-slate-950 to-emerald-500/10 border border-amber-500/40 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="flex items-start gap-2.5">
                  <SlidersHorizontal className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
                  <div className="text-xs">
                    <div className="font-bold text-white">
                      {pickText(lang, {
                        en: `Custom Plan Mode (${planMode.replace('_', ' ').toUpperCase()})`,
                        hi: `कस्टम प्लान मोड (${planMode.replace('_', ' ').toUpperCase()})`,
                        bn: `কাস্টম প্ল্যান মোড (${planMode.replace('_', ' ').toUpperCase()})`,
                      })}
                    </div>
                    <div className="text-[11px] text-slate-300">
                      {pickText(lang, {
                        en: 'Set your own subscription plans, custom ₹ prices, validity days & badges.',
                        hi: 'अपने कस्टम प्लान, कीमत (₹) और वैधता दिन सेट करें।',
                        bn: 'নিজের মতো করে প্ল্যানের নাম, দাম (₹) ও মেয়াদ সেট করতে এখানে যান।',
                      })}
                    </div>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setActiveTab('custom_plans')}
                  className="px-3.5 py-2 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-xs whitespace-nowrap cursor-pointer shrink-0"
                >
                  Open Custom Plans →
                </button>
              </div>

              <div className="p-4 rounded-2xl bg-slate-950 border border-slate-800 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div>
                  <div className="text-xs text-slate-400">Lifetime Collected Subscription Revenue</div>
                  <div className="text-2xl font-black text-emerald-400 mt-0.5">
                    ₹{walletStats.totalCredits.toLocaleString('en-IN')}
                  </div>
                  <div className="text-[11px] text-slate-500 mt-0.5">
                    Withdrawn / Adjusted: ₹{walletStats.totalDebits.toLocaleString('en-IN')} · Net Balance: ₹
                    {walletStats.balance.toLocaleString('en-IN')}
                  </div>
                </div>

                <form
                  onSubmit={handleRecordWalletPayout}
                  className="flex flex-col sm:flex-row gap-2 sm:items-center"
                >
                  <input
                    type="number"
                    min="1"
                    max="100000"
                    value={payoutAmount}
                    onChange={(e) => setPayoutAmount(e.target.value)}
                    placeholder="Withdraw ₹"
                    className="w-full sm:w-28 px-3 py-2 bg-slate-900 border border-slate-700 rounded-xl text-xs text-white"
                  />
                  <input
                    type="text"
                    value={payoutNote}
                    onChange={(e) => setPayoutNote(e.target.value)}
                    placeholder="Bank / UPI payout note"
                    className="w-full sm:w-44 px-3 py-2 bg-slate-900 border border-slate-700 rounded-xl text-xs text-white"
                  />
                  <button
                    type="submit"
                    className="px-4 py-2 bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-xs rounded-xl whitespace-nowrap cursor-pointer"
                  >
                    Record Payout
                  </button>
                </form>
              </div>

              <div className="space-y-2">
                <h3 className="text-xs font-bold text-slate-300">Wallet Ledger History</h3>
                {walletList.length === 0 ? (
                  <div className="p-4 rounded-xl bg-slate-950 border border-slate-800 text-xs text-slate-500">
                    No wallet transactions recorded yet. Payments via Razorpay will appear here automatically.
                  </div>
                ) : (
                  <div className="space-y-2">
                    {walletList.map((tx) => (
                      <div
                        key={tx.txId}
                        className="p-3.5 rounded-xl bg-slate-950 border border-slate-800 flex items-center justify-between gap-3 text-xs"
                      >
                        <div className="flex items-center gap-3 min-w-0">
                          <div
                            className={`w-8 h-8 rounded-lg flex items-center justify-center shrink-0 ${
                              tx.type === 'credit'
                                ? 'bg-emerald-500/15 text-emerald-400'
                                : 'bg-rose-500/15 text-rose-400'
                            }`}
                          >
                            {tx.type === 'credit' ? (
                              <ArrowDownLeft className="w-4 h-4" />
                            ) : (
                              <ArrowUpRight className="w-4 h-4" />
                            )}
                          </div>
                          <div className="min-w-0">
                            <div className="font-bold text-white truncate">
                              {tx.userName} ({tx.userEmail})
                            </div>
                            <div className="text-[11px] text-slate-400 truncate">
                              {tx.note} · <span className="font-mono">{tx.razorpayPaymentId}</span>
                            </div>
                          </div>
                        </div>

                        <div className="text-right shrink-0">
                          <div
                            className={`text-sm font-black ${
                              tx.type === 'credit' ? 'text-emerald-400' : 'text-rose-400'
                            }`}
                          >
                            {tx.type === 'credit' ? '+' : '-'}₹{tx.amountInr}
                          </div>
                          <div className="text-[10px] uppercase text-slate-500">{tx.status}</div>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          )}

          {/* TAB 2: CUSTOM PLANS & MODE BUILDER */}
          {activeTab === 'custom_plans' && (
            <div className="space-y-5">
              {/* Plan Display Mode Switcher */}
              <div className="p-4 rounded-2xl bg-slate-950 border border-slate-800 space-y-3">
                <div className="flex items-center justify-between gap-2 flex-wrap">
                  <div>
                    <h3 className="text-xs font-extrabold uppercase tracking-wider text-amber-300 flex items-center gap-1.5">
                      <Sparkles className="w-3.5 h-3.5" />
                      <span>
                        {pickText(lang, {
                          en: 'Pricing Display Mode',
                          hi: 'प्लान डिस्प्ले मोड',
                          bn: 'প্ল্যান ডিসপ্লে মোড',
                        })}
                      </span>
                    </h3>
                    <p className="text-[11px] text-slate-400 mt-0.5">
                      {pickText(lang, {
                        en: 'Choose whether users see only your custom plans, both custom + default plans, or default plans.',
                        hi: 'चुनें कि यूज़र्स को सिर्फ आपके कस्टम प्लान दिखें या डिफ़ॉल्ट प्लान भी दिखें।',
                        bn: 'সিলেক্ট করুন ইউজাররা শুধু আপনার তৈরি কাস্টম প্ল্যান দেখবে নাকি ডিফল্ট প্ল্যানও দেখবে।',
                      })}
                    </p>
                  </div>
                  <span className="text-[10px] font-bold px-2.5 py-1 rounded-lg bg-amber-500/15 border border-amber-500/40 text-amber-300 uppercase">
                    Active: {planMode.replace('_', ' ')}
                  </span>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                  {(
                    [
                      {
                        id: 'custom_only',
                        title: 'Custom Plans Only',
                        desc: 'Hide default ₹99 / ₹799 plans and show only your custom plans.',
                      },
                      {
                        id: 'hybrid',
                        title: 'Hybrid (Custom + Default)',
                        desc: 'Show your custom offers together with ₹99 Monthly & ₹799 Yearly.',
                      },
                      {
                        id: 'default_only',
                        title: 'Default Plans Only',
                        desc: 'Temporarily show only standard ₹99 Monthly & ₹799 Yearly.',
                      },
                    ] as const
                  ).map((item) => {
                    const selected = planMode === item.id;
                    return (
                      <button
                        key={item.id}
                        type="button"
                        disabled={busyId === 'plan_mode'}
                        onClick={() => handleSetPlanMode(item.id)}
                        className={`p-3.5 rounded-2xl border text-left transition-all cursor-pointer ${
                          selected
                            ? 'bg-amber-500/15 border-amber-400 shadow-md shadow-amber-500/10'
                            : 'bg-slate-900/70 border-slate-800 hover:border-slate-700'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-xs font-bold text-white">{item.title}</span>
                          {selected && <CheckCircle2 className="w-4 h-4 text-amber-400 shrink-0" />}
                        </div>
                        <p className="text-[11px] text-slate-400 mt-1">{item.desc}</p>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Create / Edit Custom Plan Form */}
              <form
                onSubmit={handleSaveCustomPlan}
                className="p-4 sm:p-5 rounded-2xl bg-slate-950 border border-slate-800 space-y-4"
              >
                <div className="flex items-center justify-between gap-2 flex-wrap">
                  <div>
                    <h3 className="text-sm font-bold text-white flex items-center gap-1.5">
                      {planForm.editingPlanId ? (
                        <>
                          <Pencil className="w-4 h-4 text-amber-400" />
                          <span>Edit Custom Plan</span>
                        </>
                      ) : (
                        <>
                          <Plus className="w-4 h-4 text-emerald-400" />
                          <span>Create New Custom Plan</span>
                        </>
                      )}
                    </h3>
                    <p className="text-[11px] text-slate-400">
                      Every custom plan automatically works with Razorpay UPI, Cards & NetBanking.
                    </p>
                  </div>

                  {!planForm.editingPlanId && (
                    <div className="flex items-center gap-1.5 flex-wrap">
                      <span className="text-[10px] text-slate-500 uppercase font-bold">
                        Quick Fill:
                      </span>
                      {STARTER_PRESETS.map((preset) => (
                        <button
                          key={preset.label}
                          type="button"
                          onClick={() =>
                            setPlanForm({
                              editingPlanId: null,
                              ...preset.data,
                              active: true,
                            })
                          }
                          className="px-2.5 py-1 rounded-lg bg-slate-900 hover:bg-slate-800 border border-slate-700 text-[11px] text-amber-300 font-semibold cursor-pointer"
                        >
                          {preset.label}
                        </button>
                      ))}
                    </div>
                  )}
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 text-xs">
                  <div className="sm:col-span-2 space-y-1">
                    <label className="text-[11px] font-semibold text-slate-300">
                      Plan Name (max 60 chars) *
                    </label>
                    <input
                      type="text"
                      required
                      maxLength={PLAN_CONSTRAINTS.MAX_NAME_LEN}
                      value={planForm.name}
                      onChange={(e) => setPlanForm((prev) => ({ ...prev, name: e.target.value }))}
                      placeholder="e.g. Festival Special Pro"
                      className="w-full px-3 py-2 bg-slate-900 border border-slate-700 rounded-xl text-xs text-white focus:outline-none focus:border-amber-500"
                    />
                  </div>

                  <div className="space-y-1">
                    <label className="text-[11px] font-semibold text-slate-300">
                      Price (₹1 – ₹1,00,000) *
                    </label>
                    <input
                      type="number"
                      required
                      min={PLAN_CONSTRAINTS.MIN_PRICE_INR}
                      max={PLAN_CONSTRAINTS.MAX_PRICE_INR}
                      value={planForm.priceInr}
                      onChange={(e) =>
                        setPlanForm((prev) => ({ ...prev, priceInr: e.target.value }))
                      }
                      className="w-full px-3 py-2 bg-slate-900 border border-slate-700 rounded-xl text-xs text-white focus:outline-none focus:border-amber-500"
                    />
                  </div>

                  <div className="space-y-1">
                    <label className="text-[11px] font-semibold text-slate-300">
                      Validity (Days: 1–3650) *
                    </label>
                    <input
                      type="number"
                      required
                      min={PLAN_CONSTRAINTS.MIN_DURATION_DAYS}
                      max={PLAN_CONSTRAINTS.MAX_DURATION_DAYS}
                      value={planForm.durationDays}
                      onChange={(e) =>
                        setPlanForm((prev) => ({ ...prev, durationDays: e.target.value }))
                      }
                      className="w-full px-3 py-2 bg-slate-900 border border-slate-700 rounded-xl text-xs text-white focus:outline-none focus:border-amber-500"
                    />
                  </div>

                  <div className="sm:col-span-2 space-y-1">
                    <label className="text-[11px] font-semibold text-slate-300">
                      Subtitle / Offer Line
                    </label>
                    <input
                      type="text"
                      maxLength={PLAN_CONSTRAINTS.MAX_SUBTITLE_LEN}
                      value={planForm.subtitle}
                      onChange={(e) =>
                        setPlanForm((prev) => ({ ...prev, subtitle: e.target.value }))
                      }
                      placeholder="e.g. 30 Days · Ultra-HD Flex & Poster Downloads"
                      className="w-full px-3 py-2 bg-slate-900 border border-slate-700 rounded-xl text-xs text-white focus:outline-none focus:border-amber-500"
                    />
                  </div>

                  <div className="space-y-1">
                    <label className="text-[11px] font-semibold text-slate-300">
                      Badge Tag (Optional)
                    </label>
                    <input
                      type="text"
                      maxLength={PLAN_CONSTRAINTS.MAX_BADGE_LEN}
                      value={planForm.badge}
                      onChange={(e) => setPlanForm((prev) => ({ ...prev, badge: e.target.value }))}
                      placeholder="e.g. BEST VALUE"
                      className="w-full px-3 py-2 bg-slate-900 border border-slate-700 rounded-xl text-xs text-white focus:outline-none focus:border-amber-500"
                    />
                  </div>

                  <div className="space-y-1">
                    <label className="text-[11px] font-semibold text-slate-300">
                      Sort Order (0–1000)
                    </label>
                    <input
                      type="number"
                      min={0}
                      max={PLAN_CONSTRAINTS.MAX_SORT_ORDER}
                      value={planForm.sortOrder}
                      onChange={(e) =>
                        setPlanForm((prev) => ({ ...prev, sortOrder: e.target.value }))
                      }
                      className="w-full px-3 py-2 bg-slate-900 border border-slate-700 rounded-xl text-xs text-white focus:outline-none focus:border-amber-500"
                    />
                  </div>

                  <div className="sm:col-span-2 space-y-1">
                    <label className="text-[11px] font-semibold text-slate-300">
                      Included Features (1 feature per line)
                    </label>
                    <textarea
                      rows={3}
                      maxLength={PLAN_CONSTRAINTS.MAX_FEATURES_LEN}
                      value={planForm.featuresText}
                      onChange={(e) =>
                        setPlanForm((prev) => ({ ...prev, featuresText: e.target.value }))
                      }
                      placeholder="2x HD & 3x Ultra-HD Flex Print Export&#10;Commercial Print Quality"
                      className="w-full px-3 py-2 bg-slate-900 border border-slate-700 rounded-xl text-xs text-white focus:outline-none focus:border-amber-500"
                    />
                  </div>

                  <div className="sm:col-span-2 space-y-2">
                    <div className="space-y-1">
                      <label className="text-[11px] font-semibold text-slate-300">
                        Optional Razorpay Plan ID (leave blank for standard UPI/Card)
                      </label>
                      <input
                        type="text"
                        maxLength={PLAN_CONSTRAINTS.MAX_RZP_PLAN_LEN}
                        value={planForm.razorpayPlanId}
                        onChange={(e) =>
                          setPlanForm((prev) => ({ ...prev, razorpayPlanId: e.target.value }))
                        }
                        placeholder="plan_xxxxxx (optional)"
                        className="w-full px-3 py-2 bg-slate-900 border border-slate-700 rounded-xl text-xs text-white font-mono focus:outline-none focus:border-amber-500"
                      />
                    </div>

                    <label className="flex items-center gap-2 text-xs text-slate-200 cursor-pointer pt-1">
                      <input
                        type="checkbox"
                        checked={planForm.active}
                        onChange={(e) =>
                          setPlanForm((prev) => ({ ...prev, active: e.target.checked }))
                        }
                        className="rounded border-slate-600 bg-slate-900 text-amber-500 focus:ring-amber-500"
                      />
                      <span>Active & Visible on Storefront immediately</span>
                    </label>
                  </div>
                </div>

                <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-800/80">
                  {planForm.editingPlanId && (
                    <button
                      type="button"
                      onClick={() => setPlanForm(EMPTY_PLAN_FORM)}
                      className="px-4 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-semibold cursor-pointer"
                    >
                      Cancel Edit
                    </button>
                  )}
                  <button
                    type="submit"
                    disabled={busyId === 'save_plan'}
                    className="px-5 py-2.5 rounded-xl bg-gradient-to-r from-amber-400 to-amber-500 hover:from-amber-300 hover:to-amber-400 text-slate-950 font-bold text-xs shadow-md cursor-pointer disabled:opacity-50"
                  >
                    {planForm.editingPlanId ? 'Save Plan Changes' : 'Add Custom Plan'}
                  </button>
                </div>
              </form>

              {/* Saved Custom Plans List */}
              <div className="space-y-2.5">
                <h3 className="text-xs font-bold text-slate-300">
                  Saved Custom Plans ({allCustomPlans.length})
                </h3>
                {allCustomPlans.length === 0 ? (
                  <div className="p-4 rounded-xl bg-slate-950 border border-slate-800 text-xs text-slate-500">
                    No custom plans created yet. Use a Quick Fill preset or the form above to add your own custom pricing plan!
                  </div>
                ) : (
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                    {allCustomPlans.map((plan) => (
                      <div
                        key={plan.planId}
                        className={`p-4 rounded-2xl border space-y-3 text-xs ${
                          plan.active
                            ? 'bg-slate-950 border-slate-800'
                            : 'bg-slate-950/50 border-slate-800/60 opacity-75'
                        }`}
                      >
                        <div className="flex items-start justify-between gap-2">
                          <div>
                            <div className="flex items-center gap-2 flex-wrap">
                              <span className="text-sm font-extrabold text-white">{plan.name}</span>
                              {plan.badge && (
                                <span className="text-[10px] font-bold px-2 py-0.5 rounded bg-amber-500/20 text-amber-300 border border-amber-500/30">
                                  {plan.badge}
                                </span>
                              )}
                              <span
                                className={`text-[10px] font-bold px-2 py-0.5 rounded uppercase ${
                                  plan.active
                                    ? 'bg-emerald-500/15 text-emerald-300'
                                    : 'bg-slate-800 text-slate-400'
                                }`}
                              >
                                {plan.active ? 'Active' : 'Paused'}
                              </span>
                            </div>
                            <div className="flex items-baseline gap-2 mt-1">
                              <span className="text-xl font-black text-amber-400">
                                ₹{plan.priceInr}
                              </span>
                              <span className="text-slate-400">/ {plan.durationDays} days</span>
                              <span className="text-[10px] text-slate-500 font-mono">
                                · #{plan.sortOrder}
                              </span>
                            </div>
                            {plan.subtitle && (
                              <div className="text-[11px] text-slate-400 mt-1">{plan.subtitle}</div>
                            )}
                          </div>
                        </div>

                        {plan.featuresText && (
                          <div className="text-[11px] text-slate-300 bg-slate-900/70 p-2.5 rounded-xl border border-slate-800/80 whitespace-pre-line">
                            {plan.featuresText}
                          </div>
                        )}

                        <div className="flex items-center justify-between gap-2 pt-2 border-t border-slate-800/80">
                          <span className="text-[10px] text-slate-500 font-mono truncate">
                            {plan.razorpayPlanId
                              ? `Rzp Sub: ${plan.razorpayPlanId}`
                              : 'Razorpay Orders API (UPI/Card)'}
                          </span>
                          <div className="flex items-center gap-1.5 shrink-0">
                            <button
                              type="button"
                              disabled={busyId === plan.planId}
                              onClick={() => handleToggleCustomPlanActive(plan)}
                              className={`px-2.5 py-1.5 rounded-lg text-[11px] font-bold flex items-center gap-1 cursor-pointer ${
                                plan.active
                                  ? 'bg-slate-800 hover:bg-slate-700 text-slate-200'
                                  : 'bg-emerald-500/20 hover:bg-emerald-500/30 text-emerald-300'
                              }`}
                            >
                              <Power className="w-3 h-3" />
                              <span>{plan.active ? 'Pause' : 'Activate'}</span>
                            </button>
                            <button
                              type="button"
                              onClick={() => handleEditCustomPlan(plan)}
                              className="px-2.5 py-1.5 rounded-lg bg-amber-500/15 hover:bg-amber-500/25 text-amber-300 text-[11px] font-bold flex items-center gap-1 cursor-pointer"
                            >
                              <Pencil className="w-3 h-3" />
                              <span>Edit</span>
                            </button>
                            <button
                              type="button"
                              disabled={busyId === plan.planId}
                              onClick={() => handleDeleteCustomPlan(plan)}
                              className="p-1.5 rounded-lg bg-rose-950/60 hover:bg-rose-900 text-rose-300 border border-rose-500/30 cursor-pointer"
                              title="Delete Plan"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          )}

          {/* TAB 3: USERS & MODERATION (BAN / BLOCK / KICK / REMOVE) */}
          {activeTab === 'users' && (
            <div className="space-y-3">
              <div className="flex flex-col sm:flex-row gap-2">
                <div className="relative flex-1">
                  <Search className="w-4 h-4 text-slate-500 absolute left-3 top-2.5" />
                  <input
                    type="text"
                    value={searchTerm}
                    onChange={(e) => setSearchTerm(e.target.value)}
                    placeholder="Search user by name, verified email, or UID..."
                    className="w-full pl-9 pr-3 py-2 bg-slate-950 border border-slate-800 rounded-xl text-xs text-white focus:outline-none focus:border-amber-500"
                  />
                </div>
                <div className="flex items-center gap-2 overflow-x-auto">
                  <select
                    value={grantPlanId}
                    onChange={(e) => setGrantPlanId(e.target.value)}
                    className="px-3 py-2 bg-slate-950 border border-amber-500/40 rounded-xl text-[11px] font-bold text-amber-300 focus:outline-none"
                    title="Select which plan Grant Pro assigns to a user"
                  >
                    {grantablePlans.map((p) => (
                      <option key={p.id} value={p.id}>
                        Grant: {p.name.en} (₹{p.priceInr} / {p.durationDays}d)
                      </option>
                    ))}
                  </select>
                  {(['all', 'active', 'pro', 'banned', 'blocked', 'kicked'] as const).map((f) => (
                    <button
                      key={f}
                      type="button"
                      onClick={() => setStatusFilter(f)}
                      className={`px-3 py-2 rounded-xl text-[11px] font-bold uppercase cursor-pointer ${
                        statusFilter === f
                          ? 'bg-amber-500 text-slate-950'
                          : 'bg-slate-950 border border-slate-800 text-slate-400 hover:text-white'
                      }`}
                    >
                      {f}
                    </button>
                  ))}
                </div>
              </div>

              {filteredUsers.length === 0 ? (
                <div className="p-4 rounded-xl bg-slate-950 border border-slate-800 text-xs text-slate-500">
                  No users found matching your filter.
                </div>
              ) : (
                <div className="space-y-2.5">
                  {filteredUsers.map((u) => {
                    const isUserPro = u.plan !== 'free' && u.planExpiresAt > Date.now();
                    const isSelf = u.uid === firebaseUser?.uid;
                    const trialRec = trialSessionsMap[u.uid];
                    const trialStartMs =
                      trialRec?.startedAt && typeof trialRec.startedAt.toMillis === 'function'
                        ? trialRec.startedAt.toMillis()
                        : typeof trialRec?.startedAt?.seconds === 'number'
                        ? trialRec.startedAt.seconds * 1000
                        : 0;
                    const trialLeftSec =
                      trialStartMs > 0
                        ? Math.max(
                            0,
                            Math.ceil(
                              ((trialRec?.durationSeconds || 300) * 1000 - (Date.now() - trialStartMs)) /
                                1000
                            )
                          )
                        : 0;
                    return (
                      <div
                        key={u.uid}
                        className="p-4 rounded-2xl bg-slate-950 border border-slate-800 space-y-3 text-xs"
                      >
                        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                          <div>
                            <div className="flex items-center gap-2 flex-wrap">
                              <span className="font-bold text-white text-sm">{u.displayName}</span>
                              <span
                                className={`text-[10px] font-bold px-2 py-0.5 rounded uppercase ${
                                  u.status === 'active'
                                    ? 'bg-emerald-500/15 text-emerald-300'
                                    : u.status === 'banned'
                                    ? 'bg-rose-500/20 text-rose-300'
                                    : u.status === 'blocked'
                                    ? 'bg-amber-500/20 text-amber-300'
                                    : 'bg-slate-700 text-slate-200'
                                }`}
                              >
                                {u.status}
                              </span>
                              {isUserPro && (
                                <span className="text-[10px] font-bold px-2 py-0.5 rounded bg-amber-500/20 text-amber-300 border border-amber-500/30">
                                  {formatPlanDisplayName(u.plan, plans)}
                                </span>
                              )}
                              {!isSelf && !isUserPro && trialRec && (
                                <span
                                  className={`text-[10px] font-bold px-2 py-0.5 rounded tabular-nums ${
                                    trialLeftSec > 0
                                      ? 'bg-sky-500/15 text-sky-300 border border-sky-500/30'
                                      : 'bg-rose-500/15 text-rose-300 border border-rose-500/30'
                                  }`}
                                >
                                  {trialLeftSec > 0
                                    ? `Trial ${String(Math.floor(trialLeftSec / 60)).padStart(2, '0')}:${String(trialLeftSec % 60).padStart(2, '0')} left`
                                    : '5m Trial Expired'}
                                </span>
                              )}
                              {u.emailVerified && (
                                <span className="text-[10px] text-emerald-400 font-semibold">
                                  Email Verified ✓
                                </span>
                              )}
                            </div>
                            <div className="text-slate-400 font-mono text-[11px] mt-0.5">
                              {u.email}
                            </div>
                            <div className="text-[11px] text-slate-500 mt-0.5">
                              Activity: {u.lastActivity || 'Active'}
                            </div>
                            {u.banReason && (
                              <div className="text-[11px] text-rose-300 mt-1">
                                Moderation Note: {u.banReason}
                              </div>
                            )}
                          </div>

                          {/* Moderation Controls */}
                          {!isSelf && (
                            <div className="flex items-center gap-1.5 flex-wrap">
                              <button
                                type="button"
                                onClick={() =>
                                  setActionTargetUid(actionTargetUid === u.uid ? null : u.uid)
                                }
                                className="px-2.5 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 text-[11px] font-semibold cursor-pointer"
                              >
                                Reason
                              </button>

                              {u.status === 'active' ? (
                                <>
                                  <button
                                    type="button"
                                    disabled={busyId === u.uid}
                                    onClick={() =>
                                      handleModerateUser(u, 'blocked', 'Temporarily blocked by Admin')
                                    }
                                    className="px-2.5 py-1.5 rounded-lg bg-amber-500/15 hover:bg-amber-500/30 text-amber-300 border border-amber-500/30 text-[11px] font-bold flex items-center gap-1 cursor-pointer"
                                  >
                                    <ShieldOff className="w-3 h-3" />
                                    <span>Block</span>
                                  </button>
                                  <button
                                    type="button"
                                    disabled={busyId === u.uid}
                                    onClick={() =>
                                      handleModerateUser(u, 'banned', 'Permanently banned by Admin')
                                    }
                                    className="px-2.5 py-1.5 rounded-lg bg-rose-500/15 hover:bg-rose-500/30 text-rose-300 border border-rose-500/30 text-[11px] font-bold flex items-center gap-1 cursor-pointer"
                                  >
                                    <Ban className="w-3 h-3" />
                                    <span>Ban</span>
                                  </button>
                                  <button
                                    type="button"
                                    disabled={busyId === u.uid}
                                    onClick={() =>
                                      handleModerateUser(u, 'kicked', 'Removed from session by Admin')
                                    }
                                    className="px-2.5 py-1.5 rounded-lg bg-slate-800 hover:bg-rose-900/50 text-slate-200 border border-slate-700 text-[11px] font-bold flex items-center gap-1 cursor-pointer"
                                  >
                                    <UserX className="w-3 h-3" />
                                    <span>Kick Out</span>
                                  </button>
                                </>
                              ) : (
                                <button
                                  type="button"
                                  disabled={busyId === u.uid}
                                  onClick={() => handleModerateUser(u, 'active', '')}
                                  className="px-2.5 py-1.5 rounded-lg bg-emerald-500/20 hover:bg-emerald-500/30 text-emerald-300 border border-emerald-500/40 text-[11px] font-bold flex items-center gap-1 cursor-pointer"
                                >
                                  <CheckCircle2 className="w-3 h-3" />
                                  <span>Restore Active</span>
                                </button>
                              )}

                              <button
                                type="button"
                                disabled={busyId === u.uid}
                                onClick={() => handleAdminGrantOrRevokePro(u, !isUserPro)}
                                className="px-2.5 py-1.5 rounded-lg bg-amber-500/10 hover:bg-amber-500/20 text-amber-300 border border-amber-500/30 text-[11px] font-bold flex items-center gap-1 cursor-pointer"
                              >
                                <Crown className="w-3 h-3" />
                                <span>{isUserPro ? 'Revoke Pro' : 'Grant Pro'}</span>
                              </button>

                              {trialRec && (
                                <button
                                  type="button"
                                  disabled={busyId === u.uid}
                                  onClick={() => handleResetUserTrial(u)}
                                  className="px-2.5 py-1.5 rounded-lg bg-sky-500/10 hover:bg-sky-500/20 text-sky-300 border border-sky-500/30 text-[11px] font-bold cursor-pointer"
                                  title="Give user another 5-minute full trial"
                                >
                                  Reset 5m Trial
                                </button>
                              )}

                              <button
                                type="button"
                                disabled={busyId === u.uid}
                                onClick={() => handleDeleteUser(u)}
                                className="p-1.5 rounded-lg bg-rose-950/60 hover:bg-rose-900 text-rose-300 border border-rose-500/30 cursor-pointer"
                                title="Delete User Record"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          )}
                        </div>

                        {actionTargetUid === u.uid && (
                          <div className="pt-2 border-t border-slate-800 flex items-center gap-2">
                            <input
                              type="text"
                              value={moderationReason}
                              onChange={(e) => setModerationReason(e.target.value)}
                              placeholder="Write ban/block/kick reason (then click Block, Ban, or Kick Out)..."
                              className="flex-1 px-3 py-1.5 bg-slate-900 border border-slate-700 rounded-lg text-xs text-white"
                            />
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          )}

          {/* TAB 4: LIVE SUBSCRIPTION ACTIVITY & HISTORY */}
          {activeTab === 'subscriptions' && (
            <div className="space-y-2.5">
              {subsList.length === 0 ? (
                <div className="p-4 rounded-xl bg-slate-950 border border-slate-800 text-xs text-slate-500">
                  No subscription attempts or orders yet. When users start or finish Razorpay checkout, live updates appear here.
                </div>
              ) : (
                subsList.map((sub) => (
                  <div
                    key={sub.subId}
                    className="p-4 rounded-2xl bg-slate-950 border border-slate-800 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs"
                  >
                    <div>
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="font-bold text-white">
                          {sub.userName} ({sub.userEmail})
                        </span>
                        <span
                          className={`text-[10px] font-bold px-2 py-0.5 rounded uppercase ${
                            sub.status === 'active'
                              ? 'bg-emerald-500/20 text-emerald-300'
                              : sub.status === 'initiated'
                              ? 'bg-amber-500/20 text-amber-300'
                              : 'bg-rose-500/20 text-rose-300'
                          }`}
                        >
                          {sub.status}
                        </span>
                      </div>
                      <div className="text-slate-400 mt-0.5">
                        Plan:{' '}
                        <strong className="text-amber-300">
                          {formatPlanDisplayName(sub.planId, plans)}
                        </strong>{' '}
                        · Amount: <strong className="text-emerald-300">₹{sub.amountInr}</strong>
                      </div>
                      <div className="text-[10px] text-slate-500 font-mono mt-0.5">
                        Pay ID: {sub.razorpayPaymentId || 'Pending checkout'} · Order:{' '}
                        {sub.razorpayOrderId || sub.subId}
                      </div>
                    </div>

                    <div className="flex items-center gap-1.5">
                      {sub.status !== 'active' && (
                        <button
                          type="button"
                          onClick={() => handleUpdateSubStatus(sub, 'active')}
                          className="px-3 py-1.5 rounded-lg bg-emerald-500/20 hover:bg-emerald-500/30 text-emerald-300 text-[11px] font-bold cursor-pointer"
                        >
                          Mark Active
                        </button>
                      )}
                      {sub.status === 'active' && (
                        <button
                          type="button"
                          onClick={() => handleUpdateSubStatus(sub, 'revoked')}
                          className="px-3 py-1.5 rounded-lg bg-rose-500/20 hover:bg-rose-500/30 text-rose-300 text-[11px] font-bold cursor-pointer"
                        >
                          Revoke
                        </button>
                      )}
                    </div>
                  </div>
                ))
              )}
            </div>
          )}

          {/* TAB 5: USER FEEDBACK & DIRECT REPLIES */}
          {activeTab === 'feedback' && (
            <div className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2.5">
                <div className="text-xs text-slate-300 tabular-nums">
                  Total:{' '}
                  <strong className="text-white">{feedbackList.length}</strong> · Avg Rating:{' '}
                  <strong className="text-amber-400">
                    {feedbackList.length > 0
                      ? (
                          feedbackList.reduce((acc, item) => acc + (item.rating || 0), 0) /
                          feedbackList.length
                        ).toFixed(1)
                      : '0.0'}
                    /5
                  </strong>
                </div>

                <div className="flex flex-wrap items-center gap-1 p-1 bg-slate-950 border border-slate-800 rounded-xl">
                  {(['all', 'new', 'reviewing', 'planned', 'shipped'] as const).map((st) => (
                    <button
                      key={st}
                      type="button"
                      onClick={() => setFeedbackStatusFilter(st)}
                      className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold transition-colors cursor-pointer ${
                        feedbackStatusFilter === st
                          ? 'bg-amber-400 text-slate-950'
                          : 'text-slate-400 hover:text-white'
                      }`}
                    >
                      {st === 'all' ? 'All' : FEEDBACK_STATUS_LABELS[st][lang]}
                    </button>
                  ))}
                </div>
              </div>

              {feedbackList.filter(
                (f) => feedbackStatusFilter === 'all' || f.status === feedbackStatusFilter
              ).length === 0 ? (
                <div className="p-8 text-center text-xs text-slate-500 bg-slate-950 border border-slate-800 rounded-2xl">
                  No user feedback entries match this filter yet.
                </div>
              ) : (
                <div className="space-y-3">
                  {feedbackList
                    .filter(
                      (f) => feedbackStatusFilter === 'all' || f.status === feedbackStatusFilter
                    )
                    .map((entry) => {
                      const draftVal = replyDrafts[entry.feedbackId] ?? entry.adminReply ?? '';
                      const ms = toTimestampMillis(entry.createdAt);
                      const catLabel =
                        FEEDBACK_CATEGORIES.find((c) => c.id === entry.category)?.label[lang] ||
                        entry.category;
                      return (
                        <div
                          key={entry.feedbackId}
                          className="p-4 rounded-2xl bg-slate-950 border border-slate-800 space-y-3"
                        >
                          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                            <div className="text-xs space-y-0.5">
                              <div className="font-bold text-white flex flex-wrap items-center gap-2">
                                <span>{entry.authorName}</span>
                                <span className="text-[11px] font-normal text-slate-400 font-mono">
                                  {entry.userEmail}
                                </span>
                              </div>
                              <div className="text-[11px] text-slate-400 flex flex-wrap items-center gap-x-2 gap-y-0.5 tabular-nums">
                                <span className="inline-flex items-center gap-1 text-amber-400 font-semibold">
                                  <Star className="w-3 h-3 fill-amber-400" />
                                  {entry.rating}/5
                                </span>
                                <span aria-hidden="true">·</span>
                                <span>{entry.mood}</span>
                                <span aria-hidden="true">·</span>
                                <span>{catLabel}</span>
                                {ms > 0 && (
                                  <>
                                    <span aria-hidden="true">·</span>
                                    <span>{new Date(ms).toLocaleDateString()}</span>
                                  </>
                                )}
                              </div>
                            </div>

                            <div className="flex items-center gap-1.5 shrink-0">
                              <select
                                value={entry.status}
                                disabled={busyId === entry.feedbackId}
                                onChange={(e) =>
                                  handleUpdateFeedbackStatus(
                                    entry,
                                    e.target.value as FeedbackStatus
                                  )
                                }
                                className="px-2.5 py-1 bg-slate-900 border border-slate-700 rounded-lg text-[11px] text-white font-semibold"
                              >
                                <option value="new">New</option>
                                <option value="reviewing">Reviewing</option>
                                <option value="planned">Planned</option>
                                <option value="shipped">Shipped</option>
                              </select>
                              <button
                                type="button"
                                disabled={busyId === entry.feedbackId}
                                onClick={() => handleDeleteFeedbackEntry(entry.feedbackId)}
                                className="p-1.5 bg-slate-900 hover:bg-rose-500/20 border border-slate-800 text-rose-400 rounded-lg cursor-pointer"
                                title="Delete feedback"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          </div>

                          <p className="text-xs text-slate-200 leading-relaxed whitespace-pre-wrap">
                            {entry.message}
                          </p>

                          {(entry.tags.length > 0 || entry.canvasContext) && (
                            <div className="text-[11px] text-slate-400 flex flex-wrap items-center gap-x-2 gap-y-1">
                              {entry.tags.map((tag) => (
                                <span key={tag} className="text-slate-300">
                                  #{FEEDBACK_TAG_LABELS[tag]?.[lang] || tag}
                                </span>
                              ))}
                              {entry.canvasContext && (
                                <span className="font-mono text-slate-500">
                                  [{entry.canvasContext}]
                                </span>
                              )}
                            </div>
                          )}

                          <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2 pt-2 border-t border-slate-800/80">
                            <input
                              type="text"
                              value={draftVal}
                              onChange={(e) =>
                                setReplyDrafts((prev) => ({
                                  ...prev,
                                  [entry.feedbackId]: e.target.value.slice(
                                    0,
                                    FEEDBACK_CONSTRAINTS.MAX_REPLY_LEN
                                  ),
                                }))
                              }
                              placeholder="Write official reply to this user..."
                              className="flex-1 px-3 py-1.5 bg-slate-900 border border-slate-800 focus:border-amber-500 rounded-lg text-xs text-white"
                            />
                            <button
                              type="button"
                              disabled={busyId === entry.feedbackId || !draftVal.trim()}
                              onClick={() => handleSendFeedbackReply(entry)}
                              className="px-3 py-1.5 bg-amber-400 hover:bg-amber-300 text-slate-950 font-bold rounded-lg text-xs flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-50 whitespace-nowrap"
                            >
                              <Send className="w-3 h-3" />
                              <span>{entry.adminReply ? 'Update Reply' : 'Send Reply'}</span>
                            </button>
                          </div>
                        </div>
                      );
                    })}
                </div>
              )}
            </div>
          )}

          {/* TAB 6: ANTI-HACKING SECURITY SHIELD & INTRUSION ALERTS */}
          {activeTab === 'security' && (
            <div className="space-y-4">
              {/* Top Threat Summary Banner */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                <div className="p-3 rounded-2xl bg-rose-500/10 border border-rose-500/30">
                  <div className="text-[10px] font-bold uppercase text-rose-300">
                    Open Alerts
                  </div>
                  <div className="text-xl font-black text-white mt-0.5 tabular-nums">
                    {securityStats.openCount}
                  </div>
                </div>
                <div className="p-3 rounded-2xl bg-amber-500/10 border border-amber-500/30">
                  <div className="text-[10px] font-bold uppercase text-amber-300">
                    Critical Threats
                  </div>
                  <div className="text-xl font-black text-white mt-0.5 tabular-nums">
                    {securityStats.criticalCount}
                  </div>
                </div>
                <div className="p-3 rounded-2xl bg-slate-950 border border-slate-800">
                  <div className="text-[10px] font-bold uppercase text-sky-300">
                    Server Blocks
                  </div>
                  <div className="text-xl font-black text-white mt-0.5 tabular-nums">
                    {securityStats.serverBlockedCount}
                  </div>
                </div>
                <div className="p-3 rounded-2xl bg-slate-950 border border-slate-800">
                  <div className="text-[10px] font-bold uppercase text-emerald-300">
                    Quarantined IPs
                  </div>
                  <div className="text-xl font-black text-white mt-0.5 tabular-nums">
                    {securityStats.quarantinedIps}
                  </div>
                </div>
              </div>

              {/* Active Protection Status & Controls */}
              <div className="p-3.5 rounded-2xl bg-gradient-to-r from-emerald-500/10 via-slate-950 to-rose-500/10 border border-slate-800 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="flex items-start gap-2.5">
                  <ShieldCheck className="w-5 h-5 text-emerald-400 shrink-0 mt-0.5" />
                  <div className="text-xs">
                    <div className="font-bold text-white">
                      {pickText(lang, {
                        en: 'Strict Multi-Layer Anti-Hack Shield Active',
                        hi: 'स्ट्रिक्ट मल्टी-लेयर एंटी-हैक शील्ड सक्रिय है',
                        bn: 'স্ট্রিক্ট মাল্টি-লেয়ার অ্যান্টি-হ্যাক শিল্ড চালু আছে',
                      })}
                    </div>
                    <div className="text-[11px] text-slate-400">
                      Firestore Zero-Trust Rules + API Payload Guard + Payment HMAC Check + PIN Brute-Force Lockout + SVG Script Sanitizer
                    </div>
                  </div>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    disabled={loadingServerSecurity}
                    onClick={() => void fetchServerSecurityFeed()}
                    className="px-3 py-1.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-bold flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
                  >
                    <RefreshCw className={`w-3.5 h-3.5 ${loadingServerSecurity ? 'animate-spin' : ''}`} />
                    <span>Refresh</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => void handleServerSecurityAction('clear_resolved')}
                    className="px-3 py-1.5 rounded-xl bg-slate-900 hover:bg-slate-800 border border-slate-700 text-slate-300 text-xs font-semibold cursor-pointer"
                  >
                    Clear Resolved
                  </button>
                </div>
              </div>

              {/* 5-Layer Security & Media Protection Stack Status */}
              {securityStack && (
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-2">
                  <div className="p-2.5 rounded-xl bg-slate-950 border border-slate-800 text-[11px]">
                    <div className="font-bold text-white flex items-center justify-between">
                      <span>Cloudflare WAF</span>
                      <span className="text-emerald-400">ACTIVE</span>
                    </div>
                    <div className="text-[10px] text-slate-400 mt-0.5">
                      Rate Limit + {securityStack.turnstileEnabled ? 'Turnstile On' : 'Turnstile Ready'}
                    </div>
                  </div>
                  <div className="p-2.5 rounded-xl bg-slate-950 border border-slate-800 text-[11px]">
                    <div className="font-bold text-white flex items-center justify-between">
                      <span>Firebase Auth</span>
                      <span className="text-emerald-400">ENFORCED</span>
                    </div>
                    <div className="text-[10px] text-slate-400 mt-0.5">
                      Bearer ID Token Guard
                    </div>
                  </div>
                  <div className="p-2.5 rounded-xl bg-slate-950 border border-slate-800 text-[11px]">
                    <div className="font-bold text-white flex items-center justify-between">
                      <span>Signed URLs</span>
                      <span className="text-sky-300 uppercase">
                        {securityStack.signedStorageExternal
                          ? securityStack.signedStorageMode
                          : 'HMAC Vault'}
                      </span>
                    </div>
                    <div className="text-[10px] text-slate-400 mt-0.5">
                      {securityStack.signedStorageExternal ? 'R2/S3 SigV4 120s TTL' : 'Anti-Hotlink 120s TTL'}
                    </div>
                  </div>
                  <div className="p-2.5 rounded-xl bg-slate-950 border border-slate-800 text-[11px]">
                    <div className="font-bold text-white flex items-center justify-between">
                      <span>JS Obfuscator</span>
                      <span className="text-emerald-400">ACTIVE</span>
                    </div>
                    <div className="text-[10px] text-slate-400 mt-0.5">
                      No Sourcemaps · Hardened Build
                    </div>
                  </div>
                  <div className="p-2.5 rounded-xl bg-slate-950 border border-slate-800 text-[11px]">
                    <div className="font-bold text-white flex items-center justify-between">
                      <span>Watermarking</span>
                      <span className="text-amber-300">
                        {securityStack.watermarkEngines?.sharpReady && securityStack.watermarkEngines?.ffmpegReady
                          ? 'SHARP + FFmpeg'
                          : 'READY'}
                      </span>
                    </div>
                    <div className="text-[10px] text-slate-400 mt-0.5">
                      Sharp: {securityStack.watermarkEngines?.sharpReady ? 'On' : 'Edge'} · FFmpeg: {securityStack.watermarkEngines?.ffmpegReady ? 'On' : 'Edge'}
                    </div>
                  </div>
                </div>
              )}

              {/* Quarantined IPs */}
              {blockedIpsList.length > 0 && (
                <div className="p-3.5 rounded-2xl bg-rose-950/30 border border-rose-500/40 space-y-2">
                  <div className="text-xs font-bold text-rose-300 flex items-center gap-1.5">
                    <Ban className="w-4 h-4" />
                    <span>Temporarily Quarantined IP Addresses ({blockedIpsList.length})</span>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    {blockedIpsList.map((entry) => (
                      <div
                        key={entry.ipKey}
                        className="px-3 py-1.5 rounded-xl bg-slate-950 border border-rose-500/30 flex items-center gap-2 text-xs"
                      >
                        <span className="font-mono text-white">{entry.ipMasked}</span>
                        <span className="text-[10px] text-rose-300">
                          {entry.strikes} strikes
                        </span>
                        <button
                          type="button"
                          disabled={busyId === entry.ipKey}
                          onClick={() => void handleServerSecurityAction('unblock_ip', entry.ipKey)}
                          className="px-2 py-0.5 rounded-lg bg-emerald-500/20 hover:bg-emerald-500/30 text-emerald-300 text-[10px] font-bold flex items-center gap-1 cursor-pointer"
                        >
                          <Unlock className="w-3 h-3" />
                          <span>Unblock</span>
                        </button>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* Search & Filter */}
              <div className="flex flex-col sm:flex-row gap-2">
                <div className="relative flex-1">
                  <Search className="w-4 h-4 text-slate-500 absolute left-3 top-2.5" />
                  <input
                    type="text"
                    value={securitySearch}
                    onChange={(e) => setSecuritySearch(e.target.value)}
                    placeholder="Search alert by user email, UID, path, or threat details..."
                    className="w-full pl-9 pr-3 py-2 bg-slate-950 border border-slate-800 rounded-xl text-xs text-white focus:outline-none focus:border-rose-500"
                  />
                </div>
                <div className="flex items-center gap-1.5 overflow-x-auto">
                  {(
                    [
                      { id: 'all', label: 'All' },
                      { id: 'open', label: 'Open' },
                      { id: 'critical', label: 'Critical' },
                      { id: 'server_waf', label: 'Server Shield' },
                      { id: 'resolved', label: 'Resolved' },
                    ] as const
                  ).map((f) => (
                    <button
                      key={f.id}
                      type="button"
                      onClick={() => setSecurityFilter(f.id)}
                      className={`px-3 py-2 rounded-xl text-[11px] font-bold whitespace-nowrap cursor-pointer ${
                        securityFilter === f.id
                          ? 'bg-rose-500 text-white'
                          : 'bg-slate-950 border border-slate-800 text-slate-400 hover:text-white'
                      }`}
                    >
                      {f.label}
                    </button>
                  ))}
                </div>
              </div>

              {/* Combined Alerts Feed */}
              {(() => {
                const q = securitySearch.trim().toLowerCase();
                const filteredFsAlerts =
                  securityFilter === 'server_waf'
                    ? []
                    : securityAlertsList.filter((a) => {
                        const matchQuery =
                          !q ||
                          a.title.toLowerCase().includes(q) ||
                          a.detail.toLowerCase().includes(q) ||
                          a.actorEmail.toLowerCase().includes(q) ||
                          a.actorUid.toLowerCase().includes(q);
                        if (!matchQuery) return false;
                        if (securityFilter === 'open') return a.status === 'open';
                        if (securityFilter === 'critical') return a.severity === 'critical';
                        if (securityFilter === 'resolved') return a.status === 'resolved';
                        return true;
                      });

                const filteredSrvEvents = serverSecurityEvents.filter((ev) => {
                  const matchQuery =
                    !q ||
                    ev.title.toLowerCase().includes(q) ||
                    ev.detail.toLowerCase().includes(q) ||
                    ev.actorEmail.toLowerCase().includes(q) ||
                    ev.ipMasked.toLowerCase().includes(q) ||
                    ev.path.toLowerCase().includes(q);
                  if (!matchQuery) return false;
                  if (securityFilter === 'open') return ev.status === 'open';
                  if (securityFilter === 'critical') return ev.severity === 'critical';
                  if (securityFilter === 'resolved') return ev.status === 'resolved';
                  return true;
                });

                if (filteredFsAlerts.length === 0 && filteredSrvEvents.length === 0) {
                  return (
                    <div className="p-8 text-center rounded-2xl bg-slate-950 border border-slate-800 space-y-1.5">
                      <ShieldCheck className="w-8 h-8 text-emerald-400 mx-auto" />
                      <div className="text-xs font-bold text-white">
                        {pickText(lang, {
                          en: 'No security threats match this filter',
                          hi: 'इस फ़िल्टर में कोई सुरक्षा खतरा नहीं मिला',
                          bn: 'এই ফিল্টারে কোনো হ্যাকিং বা সন্দেহজনক কার্যকলাপ পাওয়া যায়নি',
                        })}
                      </div>
                      <div className="text-[11px] text-slate-400">
                        Any unauthorized database access, payment tampering, PIN brute-force, or script injection attempt will appear here immediately.
                      </div>
                    </div>
                  );
                }

                const severityBadge = (sev: string) =>
                  sev === 'critical'
                    ? 'bg-rose-500/20 text-rose-300 border border-rose-500/40'
                    : sev === 'high'
                    ? 'bg-orange-500/20 text-orange-300 border border-orange-500/40'
                    : sev === 'medium'
                    ? 'bg-amber-500/20 text-amber-300 border border-amber-500/40'
                    : 'bg-slate-800 text-slate-300 border border-slate-700';

                return (
                  <div className="space-y-3">
                    {filteredFsAlerts.map((alert) => {
                      const matchedUser = usersList.find((u) => u.uid === alert.actorUid);
                      const canModerateActor =
                        matchedUser &&
                        matchedUser.uid !== firebaseUser?.uid &&
                        matchedUser.status === 'active';
                      const tsMs = toTimestampMillis(alert.createdAt);

                      return (
                        <div
                          key={alert.alertId}
                          className="p-4 rounded-2xl bg-slate-950 border border-slate-800 space-y-2.5 text-xs"
                        >
                          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                            <div className="flex items-center gap-2 flex-wrap">
                              <span
                                className={`text-[10px] font-black px-2 py-0.5 rounded uppercase ${severityBadge(
                                  alert.severity
                                )}`}
                              >
                                {alert.severity}
                              </span>
                              <span className="text-[10px] font-bold px-2 py-0.5 rounded bg-slate-800 text-slate-300 uppercase">
                                {alert.category.replace('_', ' ')}
                              </span>
                              <span className="text-[10px] font-mono text-sky-300">
                                {alert.source}
                              </span>
                              <span
                                className={`text-[10px] font-bold px-2 py-0.5 rounded uppercase ${
                                  alert.status === 'open'
                                    ? 'bg-rose-500/20 text-rose-300'
                                    : alert.status === 'resolved'
                                    ? 'bg-emerald-500/20 text-emerald-300'
                                    : 'bg-amber-500/20 text-amber-300'
                                }`}
                              >
                                {alert.status}
                              </span>
                            </div>
                            {tsMs > 0 && (
                              <span className="text-[10px] text-slate-500 tabular-nums">
                                {new Date(tsMs).toLocaleString()}
                              </span>
                            )}
                          </div>

                          <div className="font-bold text-white text-sm">{alert.title}</div>
                          {alert.detail && (
                            <div className="text-[11px] text-slate-300 bg-slate-900/70 p-2.5 rounded-xl border border-slate-800/80">
                              {alert.detail}
                            </div>
                          )}

                          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pt-1">
                            <div className="text-[11px] font-mono text-slate-400">
                              Actor: <span className="text-rose-300">{alert.actorEmail}</span> · UID:{' '}
                              <span>{alert.actorUid}</span>
                            </div>

                            <div className="flex items-center gap-1.5 flex-wrap">
                              {alert.status === 'open' && (
                                <button
                                  type="button"
                                  disabled={busyId === alert.alertId}
                                  onClick={() =>
                                    void handleUpdateSecurityAlertStatus(alert, 'acknowledged')
                                  }
                                  className="px-2.5 py-1 rounded-lg bg-amber-500/15 hover:bg-amber-500/25 text-amber-300 text-[11px] font-bold cursor-pointer"
                                >
                                  Acknowledge
                                </button>
                              )}
                              {alert.status !== 'resolved' && (
                                <button
                                  type="button"
                                  disabled={busyId === alert.alertId}
                                  onClick={() =>
                                    void handleUpdateSecurityAlertStatus(alert, 'resolved')
                                  }
                                  className="px-2.5 py-1 rounded-lg bg-emerald-500/15 hover:bg-emerald-500/25 text-emerald-300 text-[11px] font-bold cursor-pointer"
                                >
                                  Resolve
                                </button>
                              )}
                              {canModerateActor && matchedUser && (
                                <>
                                  <button
                                    type="button"
                                    disabled={busyId === matchedUser.uid}
                                    onClick={async () => {
                                      await handleModerateUser(
                                        matchedUser,
                                        'blocked',
                                        `Auto-blocked from security alert: ${alert.title}`
                                      );
                                      await handleUpdateSecurityAlertStatus(
                                        alert,
                                        'blocked',
                                        'User account blocked by Admin'
                                      );
                                    }}
                                    className="px-2.5 py-1 rounded-lg bg-orange-500/20 hover:bg-orange-500/30 text-orange-300 border border-orange-500/40 text-[11px] font-bold flex items-center gap-1 cursor-pointer"
                                  >
                                    <ShieldOff className="w-3 h-3" />
                                    <span>Block User</span>
                                  </button>
                                  <button
                                    type="button"
                                    disabled={busyId === matchedUser.uid}
                                    onClick={async () => {
                                      await handleModerateUser(
                                        matchedUser,
                                        'banned',
                                        `Permanently banned from security alert: ${alert.title}`
                                      );
                                      await handleUpdateSecurityAlertStatus(
                                        alert,
                                        'blocked',
                                        'User account banned by Admin'
                                      );
                                    }}
                                    className="px-2.5 py-1 rounded-lg bg-rose-500/20 hover:bg-rose-500/30 text-rose-300 border border-rose-500/40 text-[11px] font-bold flex items-center gap-1 cursor-pointer"
                                  >
                                    <Ban className="w-3 h-3" />
                                    <span>Ban User</span>
                                  </button>
                                </>
                              )}
                              <button
                                type="button"
                                disabled={busyId === alert.alertId}
                                onClick={() => void handleDeleteSecurityAlert(alert.alertId)}
                                className="p-1.5 rounded-lg bg-rose-950/60 hover:bg-rose-900 text-rose-300 border border-rose-500/30 cursor-pointer"
                                title="Delete Alert"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          </div>
                        </div>
                      );
                    })}

                    {filteredSrvEvents.map((ev) => (
                      <div
                        key={ev.id}
                        className="p-4 rounded-2xl bg-slate-950 border border-slate-800 space-y-2.5 text-xs"
                      >
                        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                          <div className="flex items-center gap-2 flex-wrap">
                            <span
                              className={`text-[10px] font-black px-2 py-0.5 rounded uppercase ${severityBadge(
                                ev.severity
                              )}`}
                            >
                              {ev.severity}
                            </span>
                            <span className="text-[10px] font-bold px-2 py-0.5 rounded bg-sky-500/15 text-sky-300 border border-sky-500/30 uppercase">
                              SERVER SHIELD
                            </span>
                            <span className="text-[10px] font-bold px-2 py-0.5 rounded bg-slate-800 text-slate-300 uppercase">
                              {ev.category.replace('_', ' ')}
                            </span>
                            <span
                              className={`text-[10px] font-bold px-2 py-0.5 rounded uppercase ${
                                ev.status === 'open'
                                  ? 'bg-rose-500/20 text-rose-300'
                                  : ev.status === 'resolved'
                                  ? 'bg-emerald-500/20 text-emerald-300'
                                  : 'bg-amber-500/20 text-amber-300'
                              }`}
                            >
                              {ev.status}
                            </span>
                          </div>
                          <span className="text-[10px] text-slate-500 tabular-nums">
                            {new Date(ev.createdAtMs).toLocaleString()}
                          </span>
                        </div>

                        <div className="font-bold text-white text-sm">{ev.title}</div>
                        {ev.detail && (
                          <div className="text-[11px] text-slate-300 bg-slate-900/70 p-2.5 rounded-xl border border-slate-800/80">
                            {ev.detail}
                          </div>
                        )}

                        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pt-1">
                          <div className="text-[11px] font-mono text-slate-400 flex flex-wrap gap-x-3 gap-y-0.5">
                            <span>IP: {ev.ipMasked}</span>
                            <span>
                              Route: {ev.method} {ev.path}
                            </span>
                            {ev.actorEmail && (
                              <span className="text-rose-300">Actor: {ev.actorEmail}</span>
                            )}
                          </div>

                          <div className="flex items-center gap-1.5 flex-wrap">
                            {ev.status === 'open' && (
                              <button
                                type="button"
                                disabled={busyId === ev.id}
                                onClick={() => void handleServerSecurityAction('acknowledge', ev.id)}
                                className="px-2.5 py-1 rounded-lg bg-amber-500/15 hover:bg-amber-500/25 text-amber-300 text-[11px] font-bold cursor-pointer"
                              >
                                Acknowledge
                              </button>
                            )}
                            {ev.status !== 'resolved' && (
                              <button
                                type="button"
                                disabled={busyId === ev.id}
                                onClick={() => void handleServerSecurityAction('resolve', ev.id)}
                                className="px-2.5 py-1 rounded-lg bg-emerald-500/15 hover:bg-emerald-500/25 text-emerald-300 text-[11px] font-bold cursor-pointer"
                              >
                                Resolve
                              </button>
                            )}
                            <button
                              type="button"
                              disabled={busyId === ev.id}
                              onClick={() => void handleServerSecurityAction('delete', ev.id)}
                              className="p-1.5 rounded-lg bg-rose-950/60 hover:bg-rose-900 text-rose-300 border border-rose-500/30 cursor-pointer"
                              title="Delete Event"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                );
              })()}
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="flex items-center justify-between px-5 sm:px-6 py-3.5 border-t border-slate-800 bg-slate-950/70 text-[11px] text-slate-400">
          <span>Protected by Firestore Zero-Trust Rules · Verified Admin Only</span>
          <button
            type="button"
            onClick={closeAdminPanel}
            className="px-4 py-1.5 bg-slate-800 hover:bg-slate-700 text-white rounded-xl text-xs font-semibold cursor-pointer"
          >
            {pickText(lang, { en: 'Close Admin', hi: 'बंद करें', bn: 'বন্ধ করুন' })}
          </button>
        </div>
      </div>
    </div>
  );
};
