import React, { useState, useEffect, useRef } from 'react';
import {
  X,
  Crown,
  Check,
  ShieldCheck,
  Loader2,
  AlertCircle,
  Sparkles,
  CreditCard,
  LogOut,
  UserCheck,
  SlidersHorizontal,
  Smartphone,
  Landmark,
  Wallet,
  ArrowRight,
  RefreshCw,
  Lock,
} from 'lucide-react';
import { useLanguage, pickText } from '../i18n/LanguageContext';
import { useSubscription } from '../contexts/SubscriptionContext';
import { useAuth } from '../contexts/AuthContext';
import { auth } from '../firebase';
import { PlanId, formatPlanDisplayName } from '../../shared/subscriptionPlans';
import {
  PENDING_CHECKOUT_STORAGE_KEY,
  PendingCheckoutData,
  RazorpayPreferredMethod,
  triggerRazorpayCheckout,
} from '../utils/razorpay';

export const PricingModal: React.FC = () => {
  const { lang } = useLanguage();
  const {
    isPaidPro,
    isTrialActive,
    accessGateState,
    proStatus,
    razorpayConfigured,
    hasRazorpayKeyId,
    hasRazorpayKeySecret,
    razorpayKeyFormatValid,
    razorpayKeyHint,
    razorpayAuthStatus,
    razorpayAuthMessage,
    razorpayMode,
    plans,
    isPricingOpen,
    upgradeReason,
    pendingCallbackResult,
    clearPendingCallbackResult,
    closePricing,
    activatePro,
    clearProSession,
    refreshStatus,
  } = useSubscription();
  const {
    firebaseUser,
    userProfile,
    isAdmin,
    needsEmailVerification,
    needsPinRegistration,
    trialSecondsRemaining,
    openUserPanel,
    openAdminPanel,
    recordInitiatedSubscription,
    recordCompletedSubscription,
    markSubscriptionFailed,
  } = useAuth();

  const [selectedPlanId, setSelectedPlanId] = useState<PlanId>('pro_yearly');
  const [preferredMethod, setPreferredMethod] = useState<RazorpayPreferredMethod>('upi');
  const [customerName, setCustomerName] = useState('');
  const [customerEmail, setCustomerEmail] = useState('');
  const [customerPhone, setCustomerPhone] = useState('');
  const [processing, setProcessing] = useState(false);
  const [recheckingKeys, setRecheckingKeys] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);
  const bodyScrollRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (plans.length > 0 && !plans.some((p) => p.id === selectedPlanId)) {
      setSelectedPlanId(plans[0].id);
    }
  }, [plans, selectedPlanId]);

  useEffect(() => {
    if (userProfile) {
      setCustomerName((prev) => prev || userProfile.displayName || '');
      setCustomerEmail((prev) => prev || userProfile.email || '');
    } else if (firebaseUser?.email) {
      setCustomerEmail((prev) => prev || firebaseUser.email || '');
    }
  }, [userProfile, firebaseUser]);

  useEffect(() => {
    if (isPricingOpen) {
      void refreshStatus(true);
    }
  }, [isPricingOpen, refreshStatus]);

  const isVerifiedActiveAccount = Boolean(
    firebaseUser?.emailVerified && userProfile && userProfile.status === 'active'
  );

  useEffect(() => {
    if (!pendingCallbackResult) return;

    let savedPending: PendingCheckoutData | null = null;
    try {
      const raw = localStorage.getItem(PENDING_CHECKOUT_STORAGE_KEY);
      if (raw) {
        savedPending = JSON.parse(raw) as PendingCheckoutData;
      }
    } catch {
      savedPending = null;
    }

    if (pendingCallbackResult.type === 'error') {
      if (savedPending?.initiatedSubId && isVerifiedActiveAccount) {
        void markSubscriptionFailed(savedPending.initiatedSubId, 'failed');
      }
      try {
        localStorage.removeItem(PENDING_CHECKOUT_STORAGE_KEY);
      } catch {
        // Ignore
      }
      setErrorMsg(pendingCallbackResult.message || 'Payment could not be completed.');
      clearPendingCallbackResult();
      return;
    }

    if (pendingCallbackResult.type === 'success' && pendingCallbackResult.proStatus) {
      // Wait for Firebase Auth + profile restoration after redirect before writing Firestore credit
      if (!isVerifiedActiveAccount) return;

      const status = pendingCallbackResult.proStatus;
      const resolvedPlan =
        savedPending?.plan ||
        plans.find((p) => p.id === status.planId) ||
        plans[0];

      if (resolvedPlan) {
        const safePayId =
          status.paymentId && status.paymentId.length >= 5
            ? status.paymentId
            : `pay_${Date.now()}`;
        const safeOrderId =
          status.referenceId && status.referenceId.length >= 5
            ? status.referenceId
            : `ord_${Date.now()}`;
        const fallbackExpiry =
          Date.now() + (resolvedPlan.durationDays || 30) * 24 * 60 * 60 * 1000;

        void recordCompletedSubscription({
          subId: savedPending?.initiatedSubId || null,
          plan: resolvedPlan,
          razorpayPaymentId: safePayId,
          razorpayOrderId: safeOrderId,
          expiresAt: status.expiresAt || fallbackExpiry,
        });
      }

      try {
        localStorage.removeItem(PENDING_CHECKOUT_STORAGE_KEY);
      } catch {
        // Ignore
      }

      setSuccessMsg(
        pickText(lang, {
          en: 'Payment verified! MPR Studio Pro is now unlocked.',
          hi: 'भुगतान सत्यापित हो गया! एमपीआर स्टूडियो प्रो अब अनलॉक हो गया है।',
          bn: 'পেমেন্ট সফলভাবে ভেরিফাই হয়েছে! আপনার এম্পিয়ার স্টুডিও Pro আনলক হয়ে গেছে।',
        })
      );
      clearPendingCallbackResult();
    }
  }, [
    pendingCallbackResult,
    isVerifiedActiveAccount,
    plans,
    lang,
    recordCompletedSubscription,
    markSubscriptionFailed,
    clearPendingCallbackResult,
  ]);

  if (!isPricingOpen) return null;

  const selectedPlan = plans.find((p) => p.id === selectedPlanId) || plans[0];
  const digitsOnly = customerPhone.replace(/\D/g, '');
  const hasPhoneReady = digitsOnly.length === 10 || (digitsOnly.length >= 11 && digitsOnly.length <= 13);

  const handleRecheckStatus = async () => {
    setRecheckingKeys(true);
    setErrorMsg(null);
    await refreshStatus(true);
    setRecheckingKeys(false);
  };

  const handlePayWithRazorpay = async () => {
    if (!selectedPlan) return;
    setErrorMsg(null);
    setSuccessMsg(null);

    const activeUser = auth.currentUser || firebaseUser;
    if (!isVerifiedActiveAccount || !activeUser) {
      setErrorMsg(
        pickText(lang, {
          en: 'Login is strictly required before payment. Please sign in or register with a verified account first.',
          hi: 'भुगतान से पहले लॉगिन अनिवार्य है। कृपया पहले अपने सत्यापित अकाउंट से साइन इन करें।',
          bn: 'পেমেন্ট করার আগে লগইন করা বাধ্যতামূলক। অনুগ্রহ করে প্রথমে আপনার ভেরিফায়েড অ্যাকাউন্ট দিয়ে লগইন বা রেজিস্টার করুন।',
        })
      );
      bodyScrollRef.current?.scrollTo({ top: 0, behavior: 'smooth' });
      return;
    }

    if (!razorpayConfigured || razorpayAuthStatus === 'invalid') {
      const host = typeof window !== 'undefined' ? window.location.hostname : '';
      const isCloudflare = host.includes('pages.dev');
      const missingList = [
        !hasRazorpayKeyId ? 'RAZORPAY_KEY_ID' : null,
        !hasRazorpayKeySecret ? 'RAZORPAY_KEY_SECRET' : null,
      ]
        .filter(Boolean)
        .join(' & ');

      if (razorpayConfigured && razorpayAuthStatus === 'invalid') {
        setErrorMsg(
          pickText(lang, {
            en: `Razorpay rejected your server keys${razorpayKeyHint ? ` (${razorpayKeyHint})` : ''}: ${razorpayAuthMessage || 'Invalid Key ID or Secret (HTTP 401)'}. Check Razorpay Dashboard -> Account & Settings -> API Keys and update Cloudflare Variables.`,
            hi: `Razorpay ने आपकी सर्वर कुंजियाँ अस्वीकार कर दीं: ${razorpayAuthMessage || 'गलत Key ID या Secret'}। Razorpay Dashboard से नई कुंजियाँ कॉपी करके Cloudflare में अपडेट करें।`,
            bn: `আপনার সার্ভারে সেভ করা Razorpay Key ID বা Key Secret-টি Razorpay গ্রহণ করেনি (${razorpayAuthMessage || 'ভুল Key বা Secret'})। Razorpay Dashboard -> Account & Settings -> API Keys থেকে সঠিক Key ID ও Secret কপি করে Cloudflare-এ সেভ করুন।`,
          })
        );
      } else {
        setErrorMsg(
          isCloudflare
            ? pickText(lang, {
                en: `Missing on Cloudflare server: ${missingList || 'RAZORPAY_KEY_ID & RAZORPAY_KEY_SECRET'}. Ensure they are saved under Settings -> Variables and Secrets (Production + Preview) and push latest code to GitHub.`,
                hi: `Cloudflare सर्वर पर ${missingList || 'RAZORPAY_KEY_ID & RAZORPAY_KEY_SECRET'} नहीं मिला। Settings -> Variables and Secrets (Production + Preview) में सेव करें और नया कोड डिप्लॉय करें।`,
                bn: `Cloudflare সার্ভারে এই key-টি পাওয়া যায়নি: ${missingList || 'RAZORPAY_KEY_ID & RAZORPAY_KEY_SECRET'}। Cloudflare Pages -> Settings -> Variables and Secrets (Production ও Preview)-এ সেভ করে নতুন কোড GitHub থেকে Deploy করুন।`,
              })
            : pickText(lang, {
                en: `Missing on this server (${host}): ${missingList || 'RAZORPAY_KEY_ID & RAZORPAY_KEY_SECRET'}. Test on your Cloudflare site (mprdegine.pages.dev) or add the keys in server Secrets.`,
                hi: `इस सर्वर पर ${missingList || 'RAZORPAY_KEY_ID & RAZORPAY_KEY_SECRET'} सेट नहीं हैं। लाइव भुगतान के लिए अपनी Cloudflare साइट खोलें या Secrets में कुंजियाँ जोड़ें।`,
                bn: `এই প্রিভিউ সার্ভারে ${missingList || 'RAZORPAY_KEY_ID & RAZORPAY_KEY_SECRET'} সেট করা নেই। লাইভ পেমেন্টের জন্য আপনার Cloudflare সাইট (mprdegine.pages.dev) ব্যবহার করুন অথবা Secrets-এ Key যোগ করুন।`,
              })
        );
      }
      bodyScrollRef.current?.scrollTo({ top: 0, behavior: 'smooth' });
      return;
    }

    setProcessing(true);

    let firebaseIdToken = '';
    try {
      firebaseIdToken = await activeUser.getIdToken();
    } catch {
      setErrorMsg(
        pickText(lang, {
          en: 'Your login session expired. Please sign in again before payment.',
          hi: 'आपका लॉगिन सत्र समाप्त हो गया है। कृपया भुगतान से पहले फिर से साइन इन करें।',
          bn: 'আপনার লগইন সেশন শেষ হয়ে গেছে। পেমেন্টের আগে অনুগ্রহ করে আবার লগইন করুন।',
        })
      );
      setProcessing(false);
      bodyScrollRef.current?.scrollTo({ top: 0, behavior: 'smooth' });
      return;
    }

    const initiatedSubId = await recordInitiatedSubscription(selectedPlan);

    try {
      await triggerRazorpayCheckout({
        plan: selectedPlan,
        firebaseIdToken,
        initiatedSubId,
        customerName: customerName || userProfile?.displayName || '',
        customerEmail: customerEmail || userProfile?.email || '',
        customerPhone,
        preferredMethod,
        onSuccess: async (verifiedProStatus) => {
          activatePro(verifiedProStatus);

          if (isVerifiedActiveAccount) {
            const safePayId =
              verifiedProStatus.paymentId && verifiedProStatus.paymentId.length >= 5
                ? verifiedProStatus.paymentId
                : `pay_${Date.now()}`;
            const safeOrderId =
              verifiedProStatus.referenceId && verifiedProStatus.referenceId.length >= 5
                ? verifiedProStatus.referenceId
                : `ord_${Date.now()}`;
            const fallbackExpiry =
              Date.now() + (selectedPlan.durationDays || 30) * 24 * 60 * 60 * 1000;

            await recordCompletedSubscription({
              subId: initiatedSubId,
              plan: selectedPlan,
              razorpayPaymentId: safePayId,
              razorpayOrderId: safeOrderId,
              expiresAt: verifiedProStatus.expiresAt || fallbackExpiry,
            });
          }

          setSuccessMsg(
            pickText(lang, {
              en: 'Payment verified! MPR Studio Pro is now unlocked.',
              hi: 'भुगतान सत्यापित हो गया! एमपीआर स्टूडियो प्रो अब अनलॉक हो गया है।',
              bn: 'পেমেন্ট সফলভাবে ভেরিফাই হয়েছে! আপনার এম্পিয়ার স্টুডিও Pro আনলক হয়ে গেছে।',
            })
          );
          setProcessing(false);
        },
        onError: (message) => {
          if (initiatedSubId) {
            void markSubscriptionFailed(initiatedSubId, 'failed');
          }
          setErrorMsg(message);
          setProcessing(false);
          bodyScrollRef.current?.scrollTo({ top: 0, behavior: 'smooth' });
        },
        onDismiss: () => {
          if (initiatedSubId) {
            void markSubscriptionFailed(initiatedSubId, 'cancelled');
          }
          setProcessing(false);
        },
      });
    } catch (err: any) {
      if (initiatedSubId) {
        void markSubscriptionFailed(initiatedSubId, 'failed');
      }
      setErrorMsg(err?.message || 'Unexpected error starting Razorpay checkout.');
      setProcessing(false);
      bodyScrollRef.current?.scrollTo({ top: 0, behavior: 'smooth' });
    }
  };

  const formattedExpiry = proStatus.expiresAt
    ? new Date(proStatus.expiresAt).toLocaleDateString('en-IN', {
        day: 'numeric',
        month: 'short',
        year: 'numeric',
      })
    : '';

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-2.5 sm:p-5 bg-black/85 backdrop-blur-md animate-in fade-in duration-200">
      <div className="bg-slate-900 border border-slate-800 rounded-3xl w-full max-w-3xl max-h-[94vh] flex flex-col shadow-2xl overflow-hidden">
        {/* Header */}
        <div className="flex items-center justify-between px-4 sm:px-6 py-4 border-b border-slate-800 bg-slate-950/70 gap-3">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-xl bg-gradient-to-tr from-amber-400 to-rose-500 flex items-center justify-center text-slate-950 shadow-lg shadow-amber-500/20 shrink-0">
              <Crown className="w-5 h-5" />
            </div>
            <div>
              <div className="flex items-center gap-2 flex-wrap">
                <h2 className="text-base font-bold text-white">
                  {pickText(lang, {
                    en: 'MPR Studio Pro',
                    hi: 'एमपीआर स्टूडियो प्रो',
                    bn: 'এম্পিয়ার স্টুডিও প্রো (Pro)',
                  })}
                </h2>
                {razorpayConfigured && razorpayAuthStatus !== 'invalid' ? (
                  <span
                    className={`text-[10px] font-bold px-2 py-0.5 rounded-md border ${
                      razorpayMode === 'live'
                        ? 'bg-emerald-500/15 border-emerald-500/40 text-emerald-300'
                        : 'bg-amber-500/15 border-amber-500/40 text-amber-300'
                    }`}
                  >
                    {razorpayAuthStatus === 'valid'
                      ? razorpayMode === 'live'
                        ? 'Razorpay Live Verified ✓'
                        : 'Razorpay Test Verified ✓'
                      : razorpayMode === 'live'
                      ? 'Razorpay Live Ready ✓'
                      : 'Razorpay Test Mode Ready ✓'}
                  </span>
                ) : razorpayConfigured && razorpayAuthStatus === 'invalid' ? (
                  <span className="text-[10px] font-bold px-2 py-0.5 rounded-md border bg-rose-500/15 border-rose-500/40 text-rose-300">
                    Invalid Razorpay Keys ✗
                  </span>
                ) : (
                  <span className="text-[10px] font-bold px-2 py-0.5 rounded-md border bg-rose-500/15 border-rose-500/40 text-rose-300">
                    Gateway Keys Needed
                  </span>
                )}
              </div>
              <p className="text-xs text-slate-400">
                {pickText(lang, {
                  en: 'Unlock Ultra-HD Flex Print Exports & Priority Tools',
                  hi: 'अल्ट्रा-HD प्रिंट एक्सपोर्ट और प्रो टूल्स अनलॉक करें',
                  bn: 'আল্ট্রা-HD প্রিন্ট/ফ্লেক্স এক্সপোর্ট ও প্রো সুবিধা আনলক করুন',
                })}
              </p>
            </div>
          </div>

          <button
            onClick={closePricing}
            className="p-2 hover:bg-slate-800 rounded-xl text-slate-400 hover:text-white transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Body */}
        <div ref={bodyScrollRef} className="p-4 sm:p-6 overflow-y-auto space-y-5 flex-1">
          {isAdmin && (
            <div className="p-3.5 rounded-xl bg-rose-500/15 border border-rose-500/40 text-xs text-rose-100 flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <ShieldCheck className="w-4 h-4 text-rose-400 shrink-0" />
                <span>
                  {pickText(lang, {
                    en: 'Admin Account Active — All tools, exports & workspaces are permanently unlocked for you.',
                    hi: 'एडमिन अकाउंट सक्रिय — आपके लिए सभी टूल्स और एक्सपोर्ट हमेशा अनलॉक हैं।',
                    bn: 'অ্যাডমিন অ্যাকাউন্ট চালু — আপনার জন্য সব টুলস ও এক্সপোর্ট চিরকাল আনলক করা আছে।',
                  })}
                </span>
              </div>
              <span className="text-[10px] font-black uppercase px-2 py-0.5 rounded bg-rose-500/20 text-rose-300 border border-rose-500/40 shrink-0">
                ADMIN UNLIMITED
              </span>
            </div>
          )}

          {isTrialActive && !isPaidPro && !isAdmin && (
            <div className="p-3.5 rounded-xl bg-sky-500/15 border border-sky-500/40 text-xs text-sky-100 flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Sparkles className="w-4 h-4 text-sky-400 shrink-0" />
                <span>
                  {pickText(lang, {
                    en: '5-Minute Full Trial Running — Subscribe before timer ends to keep uninterrupted access to all tools.',
                    hi: '5 मिनट का फुल ट्रायल चल रहा है — सभी टूल्स चालू रखने के लिए समय समाप्त होने से पहले सब्सक्राइब करें।',
                    bn: '৫ মিনিটের ফুল ট্রায়াল চলছে — সময় শেষ হওয়ার আগেই সব টুলস চালু রাখতে সাবস্ক্রাইব করুন।',
                  })}
                </span>
              </div>
              <span className="font-mono font-black text-amber-300 bg-slate-950 border border-amber-500/40 px-2.5 py-1 rounded-lg shrink-0 tabular-nums">
                {String(Math.floor(trialSecondsRemaining / 60)).padStart(2, '0')}:
                {String(trialSecondsRemaining % 60).padStart(2, '0')}
              </span>
            </div>
          )}

          {accessGateState === 'subscription_required' && !isPaidPro && !isAdmin && (
            <div className="p-3.5 rounded-xl bg-rose-500/15 border border-rose-500/40 text-xs text-rose-100 flex items-center gap-2">
              <Lock className="w-4 h-4 text-rose-400 shrink-0" />
              <span>
                {pickText(lang, {
                  en: 'Your 5-minute free trial has ended. All studio tools are strictly locked until you activate a Pro subscription.',
                  hi: 'आपका 5 मिनट का फ्री ट्रायल समाप्त हो गया है। प्रो सब्सक्रिप्शन लेने तक सभी टूल्स सख्ती से लॉक रहेंगे।',
                  bn: 'আপনার ৫ মিনিটের ফ্রি ট্রায়াল শেষ হয়ে গেছে। সাবস্ক্রিপশন না নেওয়া পর্যন্ত কোনো টুল ব্যবহার করা যাবে না।',
                })}
              </span>
            </div>
          )}

          {upgradeReason && !isPaidPro && (
            <div className="p-3 rounded-xl bg-amber-500/10 border border-amber-500/30 text-xs text-amber-200 flex items-center gap-2">
              <Sparkles className="w-4 h-4 text-amber-400 shrink-0" />
              <span>{upgradeReason}</span>
            </div>
          )}

          {successMsg && (
            <div className="p-3.5 rounded-xl bg-emerald-500/15 border border-emerald-500/40 text-xs text-emerald-200 flex items-start gap-2.5">
              <ShieldCheck className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
              <div>
                <div className="font-bold">{successMsg}</div>
                {proStatus.paymentId && (
                  <div className="text-[11px] text-emerald-300/80 mt-0.5 font-mono">
                    Payment ID: {proStatus.paymentId}
                  </div>
                )}
              </div>
            </div>
          )}

          {errorMsg && (
            <div className="p-3.5 rounded-xl bg-rose-500/15 border border-rose-500/40 text-xs text-rose-200 flex items-start gap-2.5">
              <AlertCircle className="w-4 h-4 text-rose-400 shrink-0 mt-0.5" />
              <span>{errorMsg}</span>
            </div>
          )}

          {!isVerifiedActiveAccount && (
            <div className="p-4 rounded-2xl bg-amber-500/10 border border-amber-500/40 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs">
              <div className="flex items-start gap-2.5 text-amber-100">
                <Lock className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
                <div className="space-y-0.5">
                  <div className="font-extrabold text-amber-200">
                    {needsEmailVerification || needsPinRegistration
                      ? pickText(lang, {
                          en: 'Account Verification & PIN Required Before Payment',
                          hi: 'भुगतान से पहले ईमेल वेरिफिकेशन और PIN सेटअप अनिवार्य है',
                          bn: 'পেমেন্ট করার আগে ইমেইল ভেরিফিকেশন ও PIN সেটআপ বাধ্যতামূলক',
                        })
                      : pickText(lang, {
                          en: 'Login Required Before Payment',
                          hi: 'भुगतान से पहले लॉगिन अनिवार्य है',
                          bn: 'পেমেন্ট করার আগে লগইন করা বাধ্যতামূলক',
                        })}
                  </div>
                  <div className="text-[11px] text-amber-100/85">
                    {pickText(lang, {
                      en: 'Every payment must be linked to a verified MPR Studio account so your Pro plan and receipt are safely stored.',
                      hi: 'आपका Pro प्लान और भुगतान रसीद सुरक्षित रखने के लिए पहले साइन इन या रजिस्टर करना आवश्यक है।',
                      bn: 'আপনার Pro সাবস্ক্রিপশন ও পেমেন্ট রসিদ অ্যাকাউন্টে নিরাপদে সেভ রাখতে পেমেন্টের আগে অবশ্যই লগইন বা রেজিস্টার করুন।',
                    })}
                  </div>
                </div>
              </div>
              <button
                type="button"
                onClick={() => {
                  closePricing();
                  openUserPanel();
                }}
                className="px-4 py-2.5 bg-amber-400 hover:bg-amber-300 text-slate-950 font-extrabold text-xs rounded-xl whitespace-nowrap shrink-0 cursor-pointer flex items-center justify-center gap-1.5"
              >
                <UserCheck className="w-3.5 h-3.5" />
                <span>
                  {needsEmailVerification || needsPinRegistration
                    ? pickText(lang, {
                        en: 'Complete Verification',
                        hi: 'वेरिफिकेशन पूरा करें',
                        bn: 'ভেরিফিকেশন সম্পূর্ণ করুন',
                      })
                    : pickText(lang, {
                        en: 'Login / Register',
                        hi: 'लॉगिन / रजिस्टर',
                        bn: 'লগইন / রেজিস্টার',
                      })}
                </span>
              </button>
            </div>
          )}

          {/* Active Pro Status Card */}
          {isPaidPro && (
            <div className="p-4 sm:p-5 rounded-2xl bg-gradient-to-br from-emerald-500/15 via-slate-950 to-amber-500/10 border border-emerald-500/40 space-y-3">
              <div className="flex items-center justify-between gap-2 flex-wrap">
                <div className="flex items-center gap-2">
                  <Crown className="w-5 h-5 text-amber-400" />
                  <span className="text-sm font-extrabold text-white">
                    {pickText(lang, {
                      en: 'Pro Membership Active',
                      hi: 'प्रो सदस्यता सक्रिय है',
                      bn: 'আপনার প্রো সাবস্ক্রিপশন চালু আছে',
                    })}
                  </span>
                </div>
                {formattedExpiry && (
                  <span className="text-[11px] font-semibold text-emerald-300 bg-emerald-500/15 border border-emerald-500/30 px-2.5 py-1 rounded-lg">
                    {pickText(lang, {
                      en: `Valid till ${formattedExpiry}`,
                      hi: `वैधता: ${formattedExpiry}`,
                      bn: `মেয়াদ: ${formattedExpiry} পর্যন্ত`,
                    })}
                  </span>
                )}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs text-slate-300">
                <div className="bg-slate-950/70 p-2.5 rounded-xl border border-slate-800">
                  <div className="text-[10px] text-slate-500 uppercase">Payment ID</div>
                  <div className="font-mono text-slate-200 truncate">
                    {proStatus.paymentId || 'Verified'}
                  </div>
                </div>
                <div className="bg-slate-950/70 p-2.5 rounded-xl border border-slate-800">
                  <div className="text-[10px] text-slate-500 uppercase">Plan</div>
                  <div className="font-semibold text-amber-300">
                    {formatPlanDisplayName(proStatus.planId || 'pro_monthly', plans)}
                  </div>
                </div>
              </div>

              <div className="flex justify-end">
                <button
                  type="button"
                  onClick={clearProSession}
                  className="text-[11px] text-slate-400 hover:text-rose-300 flex items-center gap-1 transition-colors"
                >
                  <LogOut className="w-3 h-3" />
                  <span>
                    {pickText(lang, {
                      en: 'Clear local session',
                      hi: 'सेशन हटाएँ',
                      bn: 'সেশন ক্লিয়ার করুন',
                    })}
                  </span>
                </button>
              </div>
            </div>
          )}

          {/* Step 1: Plan Selection Cards */}
          <div className="space-y-2">
            <div className="flex items-center justify-between text-xs">
              <span className="font-bold text-slate-200">
                {pickText(lang, {
                  en: '1. Select Subscription Plan',
                  hi: '1. सब्सक्रिप्शन प्लान चुनें',
                  bn: '১. সাবস্ক্রিপশন প্ল্যান সিলেক্ট করুন',
                })}
              </span>
              {selectedPlan && (
                <span className="text-[11px] font-bold text-amber-300">
                  Selected: {selectedPlan.name[lang]} (₹{selectedPlan.priceInr})
                </span>
              )}
            </div>

            {plans.length === 0 ? (
              <div className="p-5 rounded-2xl bg-slate-950 border border-slate-800 text-center space-y-3">
                <p className="text-xs text-slate-300">
                  {pickText(lang, {
                    en: 'Custom Plans Only mode is active, and no active custom plan is published yet.',
                    hi: 'कस्टम प्लान मोड चालू है, लेकिन अभी कोई सक्रिय कस्टम प्लान प्रकाशित नहीं हुआ है।',
                    bn: 'Custom Plans Only মোড চালু আছে, কিন্তু এখনো কোনো অ্যাক্টিভ কাস্টম প্ল্যান তৈরি হয়নি।',
                  })}
                </p>
                {isAdmin && (
                  <button
                    type="button"
                    onClick={() => {
                      closePricing();
                      openAdminPanel();
                    }}
                    className="px-4 py-2 bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-xs rounded-xl inline-flex items-center gap-1.5 cursor-pointer"
                  >
                    <SlidersHorizontal className="w-3.5 h-3.5" />
                    <span>Add Custom Plan in Admin Panel</span>
                  </button>
                )}
              </div>
            ) : (
              <div
                className={`grid gap-3 ${
                  plans.length === 1
                    ? 'grid-cols-1'
                    : plans.length >= 3
                    ? 'grid-cols-1 sm:grid-cols-2 lg:grid-cols-3'
                    : 'grid-cols-1 sm:grid-cols-2'
                }`}
              >
                {plans.map((plan) => {
                  const isSelected = selectedPlan?.id === plan.id;
                  return (
                    <button
                      key={plan.id}
                      type="button"
                      onClick={() => setSelectedPlanId(plan.id)}
                      className={`p-4 rounded-2xl border-2 text-left transition-all relative flex flex-col justify-between gap-3 cursor-pointer ${
                        isSelected
                          ? 'bg-amber-500/15 border-amber-400 shadow-lg shadow-amber-500/15'
                          : 'bg-slate-950/70 border-slate-800 hover:border-slate-600'
                      }`}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <div className="text-sm font-bold text-white flex items-center gap-1.5">
                            <span>{plan.name[lang]}</span>
                            {isSelected && (
                              <span className="w-4 h-4 rounded-full bg-amber-400 text-slate-950 inline-flex items-center justify-center">
                                <Check className="w-2.5 h-2.5 stroke-[3]" />
                              </span>
                            )}
                          </div>
                          <div className="flex items-baseline gap-1 mt-1">
                            <span className="text-2xl font-black text-amber-400">
                              ₹{plan.priceInr}
                            </span>
                            <span className="text-xs text-slate-400">
                              {plan.intervalLabel[lang]}
                            </span>
                          </div>
                        </div>
                        {plan.badge && (
                          <span className="text-[10px] font-bold bg-emerald-500/20 text-emerald-300 border border-emerald-500/40 px-2 py-0.5 rounded-md shrink-0">
                            {plan.badge[lang]}
                          </span>
                        )}
                      </div>

                      <div className="space-y-1.5">
                        <div className="text-[11px] text-slate-300 flex items-center gap-1.5">
                          <Check className="w-3.5 h-3.5 text-amber-400 shrink-0" />
                          <span>
                            {plan.subtitle
                              ? plan.subtitle
                              : plan.id === 'pro_yearly'
                              ? pickText(lang, {
                                  en: '365 Days · Best value for shops & studios',
                                  hi: '365 दिन · दुकानों और स्टूडियो के लिए सर्वश्रेष्ठ',
                                  bn: '৩৬৫ দিন · দোকান ও ডিজাইনারদের জন্য সেরা সাশ্রয়',
                                })
                              : pickText(lang, {
                                  en: `${plan.durationDays} Days · Full Pro export access`,
                                  hi: `${plan.durationDays} दिन · सभी प्रो एक्सपोर्ट सुविधाएँ`,
                                  bn: `${plan.durationDays} দিন · সব প্রো এক্সপোর্ট সুবিধা`,
                                })}
                          </span>
                        </div>
                        {plan.features?.slice(0, 3).map((feat, idx) => (
                          <div
                            key={idx}
                            className="text-[11px] text-slate-400 flex items-center gap-1.5"
                          >
                            <Check className="w-3 h-3 text-emerald-400 shrink-0" />
                            <span>{feat}</span>
                          </div>
                        ))}
                      </div>
                    </button>
                  );
                })}
              </div>
            )}
          </div>

          {/* Step 2: Receipt Details & Preferred Payment Mode */}
          {!isPaidPro && selectedPlan && (
            <div className="space-y-4">
              {/* Preferred Payment Mode Selector */}
              <div className="space-y-2">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-bold text-slate-200">
                    {pickText(lang, {
                      en: '2. Choose Payment Mode',
                      hi: '2. भुगतान का तरीका चुनें',
                      bn: '২. পেমেন্ট মোড সিলেক্ট করুন',
                    })}
                  </span>
                  <span className="text-[11px] text-emerald-300 font-semibold">
                    {preferredMethod === 'upi'
                      ? 'UPI Highlighted ✓'
                      : preferredMethod === 'card'
                      ? 'Card Highlighted ✓'
                      : preferredMethod === 'netbanking'
                      ? 'NetBanking Highlighted ✓'
                      : 'All Modes Active ✓'}
                  </span>
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                  {(
                    [
                      {
                        id: 'upi',
                        label: 'UPI / QR',
                        sub: 'GPay, PhonePe, Paytm',
                        icon: Smartphone,
                      },
                      {
                        id: 'card',
                        label: 'Debit / Credit Card',
                        sub: 'Visa, Mastercard, RuPay',
                        icon: CreditCard,
                      },
                      {
                        id: 'netbanking',
                        label: 'NetBanking',
                        sub: 'SBI, HDFC, ICICI & more',
                        icon: Landmark,
                      },
                      {
                        id: 'all',
                        label: 'All Razorpay Modes',
                        sub: 'Show all options',
                        icon: Wallet,
                      },
                    ] as const
                  ).map((modeItem) => {
                    const Icon = modeItem.icon;
                    const active = preferredMethod === modeItem.id;
                    return (
                      <button
                        key={modeItem.id}
                        type="button"
                        onClick={() => setPreferredMethod(modeItem.id)}
                        className={`p-3 rounded-xl border-2 text-left transition-all cursor-pointer flex flex-col gap-1 ${
                          active
                            ? 'bg-emerald-500/15 border-emerald-400 text-white shadow-md shadow-emerald-500/15'
                            : 'bg-slate-950 border-slate-800 text-slate-300 hover:border-slate-600'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-1">
                          <Icon
                            className={`w-4 h-4 ${
                              active ? 'text-emerald-400' : 'text-slate-400'
                            }`}
                          />
                          {active && (
                            <span className="w-4 h-4 rounded-full bg-emerald-400 text-slate-950 flex items-center justify-center">
                              <Check className="w-2.5 h-2.5 stroke-[3]" />
                            </span>
                          )}
                        </div>
                        <div className="text-xs font-bold leading-tight">{modeItem.label}</div>
                        <div className="text-[10px] text-slate-400 leading-tight">{modeItem.sub}</div>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Basic Details */}
              <div className="space-y-2">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-bold text-slate-200">
                    {pickText(lang, {
                      en: '3. Basic Billing Details',
                      hi: '3. रसीद विवरण',
                      bn: '৩. আপনার বেসিক তথ্য দিন',
                    })}
                  </span>
                  {hasPhoneReady && (
                    <span className="text-[11px] font-semibold text-emerald-300">
                      Ready for Checkout ✓
                    </span>
                  )}
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                  <input
                    type="text"
                    value={customerName}
                    onChange={(e) => setCustomerName(e.target.value)}
                    placeholder={pickText(lang, {
                      en: 'Your Name',
                      hi: 'आपका नाम',
                      bn: 'আপনার নাম',
                    })}
                    className="px-3 py-2.5 bg-slate-950 border border-slate-700 rounded-xl text-xs text-white placeholder:text-slate-500 focus:outline-none focus:border-amber-400"
                  />
                  <input
                    type="email"
                    value={customerEmail}
                    onChange={(e) => setCustomerEmail(e.target.value)}
                    placeholder="Email (for receipt)"
                    className="px-3 py-2.5 bg-slate-950 border border-slate-700 rounded-xl text-xs text-white placeholder:text-slate-500 focus:outline-none focus:border-amber-400"
                  />
                  <input
                    type="tel"
                    value={customerPhone}
                    onChange={(e) => setCustomerPhone(e.target.value)}
                    placeholder={pickText(lang, {
                      en: '10-digit Mobile (+91)',
                      hi: '10 अंकों का मोबाइल नंबर',
                      bn: '১০ সংখ্যার মোবাইল নম্বর',
                    })}
                    className="px-3 py-2.5 bg-slate-950 border border-slate-700 rounded-xl text-xs text-white placeholder:text-slate-500 focus:outline-none focus:border-amber-400"
                  />
                </div>
                <p className="text-[11px] text-slate-400">
                  {razorpayMode === 'test'
                    ? pickText(lang, {
                        en: 'Test Mode: Enter your 10-digit mobile, tap Pay below, then inside Razorpay choose Test UPI (success@razorpay) or Test Card.',
                        hi: 'टेस्ट मोड: 10 अंकों का नंबर डालें, नीचे Pay दबाएँ और Razorpay में Test UPI (success@razorpay) या टेस्ट कार्ड चुनें।',
                        bn: 'Test Mode চালু আছে: ১০ সংখ্যার মোবাইল দিয়ে নিচের Pay বাটনে চাপুন, তারপর Razorpay-তে Test UPI (success@razorpay) বা টেস্ট কার্ড ব্যবহার করুন।',
                      })
                    : pickText(lang, {
                        en: 'Tip: Enter your 10-digit mobile number above so UPI, Cards & NetBanking open directly inside Razorpay.',
                        hi: 'टिप: ऊपर 10 अंकों का मोबाइल नंबर भरें ताकि Razorpay में UPI, कार्ड और नेटबैंकिंग सीधे खुलें।',
                        bn: 'টিপস: উপরে ১০ সংখ্যার মোবাইল নম্বর দিয়ে নিচের Pay বাটনে চাপলে সরাসরি আপনার বাছাই করা পেমেন্ট মোড খুলবে।',
                      })}
                </p>
              </div>
            </div>
          )}

          {(!razorpayConfigured || razorpayAuthStatus === 'invalid') && (
            <div
              className={`p-3.5 rounded-2xl border text-[11px] flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 ${
                razorpayAuthStatus === 'invalid' && razorpayConfigured
                  ? 'bg-rose-500/10 border-rose-500/40 text-rose-100'
                  : 'bg-amber-500/10 border-amber-500/30 text-amber-100'
              }`}
            >
              <div className="flex items-start gap-2">
                <AlertCircle
                  className={`w-4 h-4 shrink-0 mt-0.5 ${
                    razorpayAuthStatus === 'invalid' && razorpayConfigured
                      ? 'text-rose-400'
                      : 'text-amber-400'
                  }`}
                />
                <div className="space-y-1">
                  <div>
                    {razorpayConfigured && razorpayAuthStatus === 'invalid'
                      ? pickText(lang, {
                          en: `Server detected keys, but Razorpay rejected them: ${razorpayAuthMessage || 'Invalid Key ID or Secret'}. Double-check for typos or regenerate keys in Razorpay Dashboard.`,
                          hi: `सर्वर पर कुंजियाँ मिलीं, पर Razorpay ने उन्हें अस्वीकार किया: ${razorpayAuthMessage || 'गलत Key ID या Secret'}।`,
                          bn: `সার্ভারে Key পাওয়া গেছে, কিন্তু Razorpay সেগুলো গ্রহণ করেনি: ${razorpayAuthMessage || 'Key ID বা Secret ভুল'}। Razorpay Dashboard থেকে আবার কপি করে সেভ করুন।`,
                        })
                      : pickText(lang, {
                          en: 'Razorpay API keys are not active on this server yet. Add RAZORPAY_KEY_ID and RAZORPAY_KEY_SECRET in Cloudflare Pages (Production & Preview) or AI Studio Secrets, then deploy latest code.',
                          hi: 'इस सर्वर पर Razorpay कुंजियाँ सक्रिय नहीं हैं। Cloudflare Pages (Production और Preview) या AI Studio Secrets में RAZORPAY_KEY_ID और RAZORPAY_KEY_SECRET जोड़कर नया कोड डिप्लॉय करें।',
                          bn: 'এই সার্ভারে এখনো Razorpay Key চালু নেই। Cloudflare Pages -> Settings -> Variables and Secrets (Production ও Preview)-এ RAZORPAY_KEY_ID ও RAZORPAY_KEY_SECRET সেভ করে নতুন কোড GitHub থেকে Deploy করুন।',
                        })}
                  </div>
                  <div className="flex flex-wrap items-center gap-x-3 gap-y-1 font-mono text-[10px]">
                    <span className={hasRazorpayKeyId ? 'text-emerald-300' : 'text-rose-300'}>
                      RAZORPAY_KEY_ID: {hasRazorpayKeyId ? `Detected ✓${razorpayKeyHint ? ` (${razorpayKeyHint})` : ''}` : 'Missing ✗'}
                    </span>
                    <span className={hasRazorpayKeySecret ? 'text-emerald-300' : 'text-rose-300'}>
                      RAZORPAY_KEY_SECRET: {hasRazorpayKeySecret ? 'Detected ✓' : 'Missing ✗'}
                    </span>
                    {hasRazorpayKeyId && (
                      <span className={razorpayKeyFormatValid ? 'text-emerald-300' : 'text-rose-300'}>
                        Format: {razorpayKeyFormatValid ? 'Valid ✓' : 'Invalid (must start with rzp_live_ or rzp_test_)'}
                      </span>
                    )}
                  </div>
                </div>
              </div>
              <button
                type="button"
                onClick={handleRecheckStatus}
                disabled={recheckingKeys}
                className="px-3 py-1.5 rounded-lg bg-slate-900 hover:bg-slate-800 border border-amber-500/40 text-amber-300 font-bold text-[11px] flex items-center gap-1.5 shrink-0 cursor-pointer"
              >
                <RefreshCw className={`w-3 h-3 ${recheckingKeys ? 'animate-spin' : ''}`} />
                <span>Verify Keys</span>
              </button>
            </div>
          )}

          {/* What's Included in Trial vs Pro */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
            <div className="p-3.5 rounded-xl bg-slate-950/60 border border-slate-800 space-y-2">
              <div className="font-bold text-slate-300">
                {pickText(lang, {
                  en: '5-Min Trial Access (On Login)',
                  hi: '5 मिनट का ट्रायल एक्सेस (लॉगिन पर)',
                  bn: '৫ মিনিটের ট্রায়াল (লগইন করার পর)',
                })}
              </div>
              <ul className="space-y-1.5 text-[11px] text-slate-400">
                <li className="flex items-center gap-1.5">
                  <Check className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                  <span>Full Access to All Studio Tools (5 Min)</span>
                </li>
                <li className="flex items-center gap-1.5">
                  <Check className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                  <span>Banner, PDF, Photo, Audio & Shop Office</span>
                </li>
                <li className="flex items-center gap-1.5">
                  <Lock className="w-3.5 h-3.5 text-amber-400 shrink-0" />
                  <span>Hard Locks Automatically After 5 Minutes</span>
                </li>
              </ul>
            </div>

            <div className="p-3.5 rounded-xl bg-amber-500/5 border border-amber-500/30 space-y-2">
              <div className="font-bold text-amber-300 flex items-center gap-1.5">
                <Crown className="w-3.5 h-3.5" />
                <span>
                  {pickText(lang, {
                    en: 'MPR Studio Pro Unlocks',
                    hi: 'प्रो में अतिरिक्त लाभ',
                    bn: 'Pro প্ল্যানে যা যা পাবেন',
                  })}
                </span>
              </div>
              <ul className="space-y-1.5 text-[11px] text-slate-300">
                <li className="flex items-center gap-1.5">
                  <Check className="w-3.5 h-3.5 text-amber-400 shrink-0" />
                  <span>
                    {pickText(lang, {
                      en: '2x HD & 3x Ultra-HD Flex Print Export',
                      hi: '2x HD व 3x अल्ट्रा-HD प्रिंट/फ़्लेक्स एक्सपोर्ट',
                      bn: '2x HD ও 3x Ultra-HD ফ্লেক্স প্রিন্ট ডাউনলোড',
                    })}
                  </span>
                </li>
                <li className="flex items-center gap-1.5">
                  <Check className="w-3.5 h-3.5 text-amber-400 shrink-0" />
                  <span>
                    {pickText(lang, {
                      en: 'Verified Commercial Print Quality',
                      hi: 'प्रोफ़ेशनल कमर्शियल प्रिंट क्वालिटी',
                      bn: 'হাই-রেজোলিউশন প্রিন্ট ও সোশ্যাল মিডিয়া কোয়ালিটি',
                    })}
                  </span>
                </li>
                <li className="flex items-center gap-1.5">
                  <Check className="w-3.5 h-3.5 text-amber-400 shrink-0" />
                  <span>
                    {pickText(lang, {
                      en: 'UPI, Cards & NetBanking via Razorpay',
                      hi: 'UPI, कार्ड और नेटबैंकिंग से तुरंत सक्रिय',
                      bn: 'UPI, কার্ড ও নেটব্যাংকিং-এ তাৎক্ষণিক অ্যাক্টিভেশন',
                    })}
                  </span>
                </li>
              </ul>
            </div>
          </div>
        </div>

        {/* Footer CTA */}
        <div className="flex flex-col-reverse sm:flex-row sm:items-center justify-between gap-2.5 px-4 sm:px-6 py-3.5 border-t border-slate-800 bg-slate-950/90">
          <div className="flex items-center justify-between sm:justify-start gap-3">
            <div className="flex items-center gap-1.5 text-[11px] text-slate-400">
              <ShieldCheck className="w-4 h-4 text-emerald-400 shrink-0" />
              <span>
                {pickText(lang, {
                  en: 'Secured by Razorpay',
                  hi: 'Razorpay द्वारा सुरक्षित',
                  bn: 'Razorpay দ্বারা সুরক্ষিত',
                })}
              </span>
            </div>
            <button
              type="button"
              onClick={closePricing}
              className="px-3.5 py-2 hover:bg-slate-800 text-slate-400 hover:text-white rounded-xl text-xs font-medium transition-colors sm:hidden"
            >
              {pickText(lang, { en: 'Close', hi: 'बंद करें', bn: 'বন্ধ করুন' })}
            </button>
          </div>

          <div className="flex items-center gap-2 w-full sm:w-auto">
            <button
              type="button"
              onClick={closePricing}
              className="hidden sm:inline-flex px-4 py-2 hover:bg-slate-800 text-slate-400 hover:text-white rounded-xl text-xs font-medium transition-colors"
            >
              {pickText(lang, { en: 'Close', hi: 'बंद करें', bn: 'বন্ধ করুন' })}
            </button>

            {!isVerifiedActiveAccount ? (
              <button
                type="button"
                onClick={() => {
                  closePricing();
                  openUserPanel();
                }}
                className="w-full sm:w-auto px-5 py-3 rounded-xl text-xs sm:text-sm font-extrabold transition-all shadow-lg flex items-center justify-center gap-2 cursor-pointer bg-gradient-to-r from-sky-400 to-amber-400 hover:from-sky-300 hover:to-amber-300 text-slate-950 shadow-sky-500/20"
              >
                <Lock className="w-4 h-4 shrink-0" />
                <span>
                  {needsEmailVerification || needsPinRegistration
                    ? pickText(lang, {
                        en: 'Verify Account & PIN to Pay',
                        hi: 'भुगतान के लिए अकाउंट सत्यापित करें',
                        bn: 'পেমেন্ট করতে অ্যাকাউন্ট ভেরিফাই করুন',
                      })
                    : pickText(lang, {
                        en: selectedPlan
                          ? `Login to Pay ₹${selectedPlan.priceInr}`
                          : 'Login / Register to Pay',
                        hi: selectedPlan
                          ? `₹${selectedPlan.priceInr} भुगतान के लिए लॉगिन करें`
                          : 'लॉगिन / रजिस्टर करें',
                        bn: selectedPlan
                          ? `₹${selectedPlan.priceInr} পেমেন্ট করতে লগইন করুন`
                          : 'পেমেন্ট করতে লগইন করুন',
                      })}
                </span>
                <ArrowRight className="w-4 h-4 shrink-0" />
              </button>
            ) : (
              <button
                type="button"
                onClick={handlePayWithRazorpay}
                disabled={processing || !selectedPlan}
                className={`w-full sm:w-auto px-5 py-3 rounded-xl text-xs sm:text-sm font-extrabold transition-all shadow-lg flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed ${
                  razorpayConfigured
                    ? 'bg-gradient-to-r from-emerald-400 via-amber-400 to-amber-500 hover:from-emerald-300 hover:to-amber-400 text-slate-950 shadow-amber-500/25'
                    : 'bg-gradient-to-r from-amber-500 to-rose-500 hover:from-amber-400 hover:to-rose-400 text-slate-950 shadow-rose-500/20'
                }`}
              >
                {processing ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" />
                    <span>
                      {pickText(lang, {
                        en: 'Opening Checkout...',
                        hi: 'चेकआउट खुल रहा है...',
                        bn: 'পেমেন্ট পেজ খুলছে...',
                      })}
                    </span>
                  </>
                ) : !selectedPlan ? (
                  <span>No Plan Available</span>
                ) : (
                  <>
                    <CreditCard className="w-4 h-4 shrink-0" />
                    <span>
                      {isPaidPro
                        ? pickText(lang, {
                            en: `Extend ₹${selectedPlan.priceInr} (${preferredMethod.toUpperCase()})`,
                            hi: `आगे बढ़ाएँ ₹${selectedPlan.priceInr} (${preferredMethod.toUpperCase()})`,
                            bn: `রিনিউ ₹${selectedPlan.priceInr} (${preferredMethod.toUpperCase()})`,
                          })
                        : pickText(lang, {
                            en: `Pay ₹${selectedPlan.priceInr} via Razorpay`,
                            hi: `₹${selectedPlan.priceInr} भुगतान करें (Razorpay)`,
                            bn: `₹${selectedPlan.priceInr} পেমেন্ট করুন (Razorpay)`,
                          })}
                    </span>
                    <ArrowRight className="w-4 h-4 shrink-0" />
                  </>
                )}
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
