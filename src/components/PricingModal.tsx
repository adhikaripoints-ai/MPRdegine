import React, { useState, useEffect } from 'react';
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
} from 'lucide-react';
import { useLanguage, pickText } from '../i18n/LanguageContext';
import { useSubscription } from '../contexts/SubscriptionContext';
import { useAuth } from '../contexts/AuthContext';
import { PlanId, formatPlanDisplayName } from '../../shared/subscriptionPlans';
import { triggerRazorpayCheckout } from '../utils/razorpay';

export const PricingModal: React.FC = () => {
  const { lang } = useLanguage();
  const {
    isPro,
    proStatus,
    razorpayConfigured,
    razorpayMode,
    plans,
    isPricingOpen,
    upgradeReason,
    closePricing,
    activatePro,
    clearProSession,
  } = useSubscription();
  const {
    firebaseUser,
    userProfile,
    isAdmin,
    needsEmailVerification,
    needsPinRegistration,
    openUserPanel,
    openAdminPanel,
    recordInitiatedSubscription,
    recordCompletedSubscription,
    markSubscriptionFailed,
  } = useAuth();

  const [selectedPlanId, setSelectedPlanId] = useState<PlanId>('pro_yearly');
  const [customerName, setCustomerName] = useState('');
  const [customerEmail, setCustomerEmail] = useState('');
  const [customerPhone, setCustomerPhone] = useState('');
  const [processing, setProcessing] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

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

  if (!isPricingOpen) return null;

  const isVerifiedActiveAccount = Boolean(
    firebaseUser?.emailVerified && userProfile && userProfile.status === 'active'
  );

  const selectedPlan = plans.find((p) => p.id === selectedPlanId) || plans[0];

  const handlePayWithRazorpay = async () => {
    if (!selectedPlan) return;
    setErrorMsg(null);
    setSuccessMsg(null);
    setProcessing(true);

    let initiatedSubId: string | null = null;
    if (isVerifiedActiveAccount) {
      initiatedSubId = await recordInitiatedSubscription(selectedPlan);
    }

    try {
      await triggerRazorpayCheckout({
        plan: selectedPlan,
        customerName: customerName || userProfile?.displayName || '',
        customerEmail: customerEmail || userProfile?.email || '',
        customerPhone,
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
              en: 'Payment verified! Bharat Design Pro is now unlocked.',
              hi: 'भुगतान सत्यापित हो गया! भारत डिज़ाइन प्रो अब अनलॉक हो गया है।',
              bn: 'পেমেন্ট সফলভাবে ভেরিফাই হয়েছে! আপনার Bharat Design Pro আনলক হয়ে গেছে।',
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
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-5 bg-black/85 backdrop-blur-md animate-in fade-in duration-200">
      <div className="bg-slate-900 border border-slate-800 rounded-3xl w-full max-w-3xl max-h-[92vh] flex flex-col shadow-2xl overflow-hidden">
        {/* Header */}
        <div className="flex items-center justify-between px-5 sm:px-6 py-4 border-b border-slate-800 bg-slate-950/70 gap-3">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-xl bg-gradient-to-tr from-amber-400 to-rose-500 flex items-center justify-center text-slate-950 shadow-lg shadow-amber-500/20 shrink-0">
              <Crown className="w-5 h-5" />
            </div>
            <div>
              <div className="flex items-center gap-2 flex-wrap">
                <h2 className="text-base font-bold text-white">
                  {pickText(lang, {
                    en: 'Bharat Design Pro',
                    hi: 'भारत डिज़ाइन प्रो',
                    bn: 'ভারত ডিজাইন প্রো (Pro)',
                  })}
                </h2>
                {razorpayConfigured && (
                  <span
                    className={`text-[10px] font-bold px-2 py-0.5 rounded-md border ${
                      razorpayMode === 'live'
                        ? 'bg-emerald-500/15 border-emerald-500/40 text-emerald-300'
                        : 'bg-amber-500/15 border-amber-500/40 text-amber-300'
                    }`}
                  >
                    {razorpayMode === 'live' ? 'Razorpay Live' : 'Razorpay Test Mode'}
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
        <div className="p-5 sm:p-6 overflow-y-auto space-y-5 flex-1">
          {upgradeReason && !isPro && (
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
            <div className="p-3.5 rounded-2xl bg-sky-500/10 border border-sky-500/30 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs">
              <div className="flex items-start gap-2.5 text-sky-100">
                <UserCheck className="w-4 h-4 text-sky-400 shrink-0 mt-0.5" />
                <div>
                  <div className="font-bold">
                    {needsEmailVerification || needsPinRegistration
                      ? pickText(lang, {
                          en: 'Complete Email Verification & PIN Setup',
                          hi: 'ईमेल वेरिफिकेशन और PIN सेटअप पूरा करें',
                          bn: 'ইমেইল ভেরিফিকেশন ও PIN সেটআপ সম্পূর্ণ করুন',
                        })
                      : pickText(lang, {
                          en: 'Link Subscription to Verified User Account',
                          hi: 'सत्यापित यूज़र अकाउंट से जोड़ें',
                          bn: 'আপনার ভেরিফায়েড অ্যাকাউন্টে সাবস্ক্রিপশন সেভ রাখুন',
                        })}
                  </div>
                  <div className="text-[11px] text-sky-200/80">
                    {pickText(lang, {
                      en: 'Sign in with verified email + PIN to sync Pro across devices and save receipt history.',
                      hi: 'सभी डिवाइस पर Pro सिंक और इतिहास सुरक्षित रखने के लिए साइन इन करें।',
                      bn: 'রসিদ, হিস্ট্রি ও সব ডিভাইসে Pro অ্যাক্সেস পেতে আগে সাইন ইন/রেজিস্টার করুন।',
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
                className="px-3.5 py-2 bg-sky-500 hover:bg-sky-400 text-slate-950 font-bold text-xs rounded-xl whitespace-nowrap shrink-0 cursor-pointer"
              >
                {pickText(lang, {
                  en: 'User Panel / Verify',
                  hi: 'यूज़र पैनल खोलें',
                  bn: 'ইউজার প্যানেল খুলুন',
                })}
              </button>
            </div>
          )}

          {/* Active Pro Status Card */}
          {isPro && (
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

          {/* Plan Selection Cards */}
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
                    className={`p-4 rounded-2xl border text-left transition-all relative flex flex-col justify-between gap-3 cursor-pointer ${
                      isSelected
                        ? 'bg-amber-500/15 border-amber-400 shadow-lg shadow-amber-500/10'
                        : 'bg-slate-950/70 border-slate-800 hover:border-slate-700'
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <div className="text-sm font-bold text-white">{plan.name[lang]}</div>
                        <div className="flex items-baseline gap-1 mt-1">
                          <span className="text-2xl font-black text-amber-400">
                            ₹{plan.priceInr}
                          </span>
                          <span className="text-xs text-slate-400">{plan.intervalLabel[lang]}</span>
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

          {/* What's Included in Free vs Pro */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
            <div className="p-3.5 rounded-xl bg-slate-950/60 border border-slate-800 space-y-2">
              <div className="font-bold text-slate-300">
                {pickText(lang, {
                  en: 'Free Design Mode (₹0 Forever)',
                  hi: 'फ्री डिज़ाइन मोड (हमेशा ₹0)',
                  bn: 'ফ্রি ডিজাইন মোড (চিরকাল ₹০)',
                })}
              </div>
              <ul className="space-y-1.5 text-[11px] text-slate-400">
                <li className="flex items-center gap-1.5">
                  <Check className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                  <span>Banner, Logo, Ad & QR Studio</span>
                </li>
                <li className="flex items-center gap-1.5">
                  <Check className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                  <span>English, हिन्दी & বাংলা Editor</span>
                </li>
                <li className="flex items-center gap-1.5">
                  <Check className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                  <span>Standard 1x PNG/JPG & Vector SVG</span>
                </li>
              </ul>
            </div>

            <div className="p-3.5 rounded-xl bg-amber-500/5 border border-amber-500/30 space-y-2">
              <div className="font-bold text-amber-300 flex items-center gap-1.5">
                <Crown className="w-3.5 h-3.5" />
                <span>
                  {pickText(lang, {
                    en: 'Bharat Design Pro Unlocks',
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

          {/* Optional Billing Contact Info */}
          {!isPro && selectedPlan && (
            <div className="space-y-2">
              <div className="text-xs font-semibold text-slate-300">
                {pickText(lang, {
                  en: 'Receipt Details (Optional)',
                  hi: 'रसीद विवरण (वैकल्पिक)',
                  bn: 'রসিদের তথ্য (ঐচ্ছিক)',
                })}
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
                  className="px-3 py-2 bg-slate-950 border border-slate-800 rounded-xl text-xs text-white placeholder:text-slate-500 focus:outline-none focus:border-amber-500"
                />
                <input
                  type="email"
                  value={customerEmail}
                  onChange={(e) => setCustomerEmail(e.target.value)}
                  placeholder="Email (for receipt)"
                  className="px-3 py-2 bg-slate-950 border border-slate-800 rounded-xl text-xs text-white placeholder:text-slate-500 focus:outline-none focus:border-amber-500"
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
                  className="px-3 py-2 bg-slate-950 border border-slate-800 rounded-xl text-xs text-white placeholder:text-slate-500 focus:outline-none focus:border-amber-500"
                />
              </div>
              <p className="text-[11px] text-slate-400">
                {razorpayMode === 'test'
                  ? pickText(lang, {
                      en: 'Test Mode: Enter your 10-digit mobile, then inside Razorpay use Test UPI (success@razorpay) or Test Card.',
                      hi: 'टेस्ट मोड: 10 अंकों का नंबर डालें और Razorpay में Test UPI (success@razorpay) या टेस्ट कार्ड चुनें।',
                      bn: 'Test Mode চালু আছে: ১০ সংখ্যার মোবাইল দিন, এরপর Razorpay পেজে Test UPI (success@razorpay) বা টেস্ট কার্ড ব্যবহার করুন।',
                    })
                  : pickText(lang, {
                      en: 'Tip: Enter your 10-digit mobile number above so UPI, Cards & NetBanking open directly inside Razorpay.',
                      hi: 'टिप: ऊपर 10 अंकों का मोबाइल नंबर भरें ताकि Razorpay में UPI, कार्ड और नेटबैंकिंग सीधे खुलें।',
                      bn: 'টিপস: উপরে ১০ সংখ্যার মোবাইল নম্বর দিলে Razorpay-তে UPI, Card ও NetBanking সহজে সিলেক্ট করা যাবে।',
                    })}
              </p>
            </div>
          )}

          {!razorpayConfigured && (
            <div className="p-3 rounded-xl bg-slate-950 border border-slate-800 text-[11px] text-slate-400 flex items-start gap-2">
              <AlertCircle className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
              <span>
                {pickText(lang, {
                  en: 'Razorpay API keys are not detected on this server yet. On Cloudflare Pages, add RAZORPAY_KEY_ID and RAZORPAY_KEY_SECRET under Settings -> Variables and Secrets, then retry deployment.',
                  hi: 'इस सर्वर पर अभी Razorpay कुंजियाँ नहीं मिली हैं। Cloudflare Pages में Settings -> Variables and Secrets में RAZORPAY_KEY_ID और RAZORPAY_KEY_SECRET जोड़कर Redeploy करें।',
                  bn: 'এই সার্ভারে এখনো Razorpay Key পাওয়া যায়নি। Cloudflare Pages-এর Settings -> Variables and Secrets-এ RAZORPAY_KEY_ID এবং RAZORPAY_KEY_SECRET সেভ করে Retry deployment করুন।',
                })}
              </span>
            </div>
          )}
        </div>

        {/* Footer CTA */}
        <div className="flex items-center justify-between gap-3 px-5 sm:px-6 py-4 border-t border-slate-800 bg-slate-950/70">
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

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={closePricing}
              className="px-4 py-2 hover:bg-slate-800 text-slate-400 hover:text-white rounded-xl text-xs font-medium transition-colors"
            >
              {pickText(lang, { en: 'Close', hi: 'बंद करें', bn: 'বন্ধ করুন' })}
            </button>

            <button
              type="button"
              onClick={handlePayWithRazorpay}
              disabled={processing || !razorpayConfigured || !selectedPlan}
              className="px-5 py-2.5 bg-gradient-to-r from-amber-400 to-amber-500 hover:from-amber-300 hover:to-amber-400 text-slate-950 rounded-xl text-xs font-bold transition-all shadow-md shadow-amber-500/20 flex items-center gap-2 cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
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
                  <CreditCard className="w-4 h-4" />
                  <span>
                    {isPro
                      ? pickText(lang, {
                          en: `Extend ₹${selectedPlan.priceInr}`,
                          hi: `आगे बढ़ाएँ ₹${selectedPlan.priceInr}`,
                          bn: `রিনিউ করুন ₹${selectedPlan.priceInr}`,
                        })
                      : pickText(lang, {
                          en: `Pay ₹${selectedPlan.priceInr} via Razorpay`,
                          hi: `₹${selectedPlan.priceInr} भुगतान करें`,
                          bn: `₹${selectedPlan.priceInr} পেমেন্ট করুন`,
                        })}
                  </span>
                </>
              )}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
