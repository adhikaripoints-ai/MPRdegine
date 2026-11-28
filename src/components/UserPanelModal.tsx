import React, { useState, useEffect, useCallback } from 'react';
import {
  X,
  UserCheck,
  Mail,
  Lock,
  ShieldCheck,
  Crown,
  LogOut,
  RefreshCw,
  CheckCircle2,
  AlertCircle,
  KeyRound,
  ShieldAlert,
  Clock,
  ExternalLink,
} from 'lucide-react';
import { useLanguage, pickText } from '../i18n/LanguageContext';
import { useAuth } from '../contexts/AuthContext';
import { useSubscription } from '../contexts/SubscriptionContext';
import { validateStrongPin, IS_ISOLATED_TEST_TAB } from '../firebase';
import { formatPlanDisplayName } from '../../shared/subscriptionPlans';
import { TurnstileWidget } from './TurnstileWidget';

export const UserPanelModal: React.FC = () => {
  const { lang } = useLanguage();
  const {
    firebaseUser,
    userProfile,
    userSubscriptions,
    isAdmin,
    needsEmailVerification,
    needsPinRegistration,
    trialSecondsRemaining,
    isUserPanelOpen,
    closeUserPanel,
    openAdminPanel,
    signInWithGoogle,
    registerWithEmailAndPin,
    signInWithEmailAndPin,
    resendVerificationEmail,
    checkEmailVerificationNow,
    completePinRegistration,
    updateSecurityPin,
    logoutUser,
  } = useAuth();
  const { isPaidPro, isTrialActive, accessGateState, plans, openPricing } = useSubscription();

  const [authTab, setAuthTab] = useState<'login' | 'register'>('register');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [pin, setPin] = useState('');
  const [confirmPin, setConfirmPin] = useState('');
  const [oldPin, setOldPin] = useState('');
  const [newPin, setNewPin] = useState('');
  const [busy, setBusy] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [infoMsg, setInfoMsg] = useState<string | null>(null);
  const [showChangePin, setShowChangePin] = useState(false);
  const [turnstileSiteKey, setTurnstileSiteKey] = useState<string | null>(null);
  const [turnstileEnabled, setTurnstileEnabled] = useState(false);
  const [turnstileToken, setTurnstileToken] = useState('');
  const [turnstileResetKey, setTurnstileResetKey] = useState(0);

  useEffect(() => {
    if (!isUserPanelOpen || firebaseUser) return;
    let active = true;
    fetch('/api/config')
      .then((r) => (r.ok ? r.json() : null))
      .then((cfg) => {
        if (!active || !cfg?.turnstile) return;
        setTurnstileSiteKey(typeof cfg.turnstile.siteKey === 'string' ? cfg.turnstile.siteKey : null);
        setTurnstileEnabled(Boolean(cfg.turnstile.enabled));
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [isUserPanelOpen, firebaseUser]);

  const handleTurnstileVerify = useCallback((token: string) => {
    setTurnstileToken(token);
  }, []);

  const handleTurnstileExpire = useCallback(() => {
    setTurnstileToken('');
  }, []);

  if (!isUserPanelOpen) return null;

  const pinStrength = validateStrongPin(pin);

  const verifyTurnstileIfRequired = async (): Promise<boolean> => {
    if (!turnstileEnabled || !turnstileSiteKey) return true;
    if (!turnstileToken) {
      setErrorMsg(
        pickText(lang, {
          en: 'Please complete the Cloudflare security verification check first.',
          hi: 'कृपया पहले Cloudflare सुरक्षा जांच पूरी करें।',
          bn: 'অনুগ্রহ করে আগে Cloudflare বট সুরক্ষা যাচাই সম্পন্ন করুন।',
        })
      );
      return false;
    }
    try {
      const res = await fetch('/api/security/verify-turnstile', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ token: turnstileToken }),
      });
      const json = await res.json().catch(() => null);
      if (!res.ok || !json?.success) {
        setTurnstileToken('');
        setTurnstileResetKey((k) => k + 1);
        setErrorMsg(
          json?.error ||
            pickText(lang, {
              en: 'Security verification failed. Please retry the Cloudflare challenge.',
              hi: 'सुरक्षा जांच विफल रही। कृपया पुनः प्रयास करें।',
              bn: 'সিকিউরিটি যাচাই ব্যর্থ হয়েছে। অনুগ্রহ করে আবার চেষ্টা করুন।',
            })
        );
        return false;
      }
      return true;
    } catch {
      return true;
    }
  };

  const handleGoogleAuth = async () => {
    setErrorMsg(null);
    setInfoMsg(null);
    setBusy(true);
    const humanOk = await verifyTurnstileIfRequired();
    if (!humanOk) {
      setBusy(false);
      return;
    }
    const res = await signInWithGoogle();
    setBusy(false);
    if (!res.ok && res.error) {
      setErrorMsg(res.error);
    }
  };

  const handleEmailRegister = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setInfoMsg(null);
    if (pin !== confirmPin) {
      setErrorMsg(
        pickText(lang, {
          en: 'PIN and Confirm PIN do not match.',
          hi: 'PIN और Confirm PIN मेल नहीं खाते।',
          bn: 'PIN এবং Confirm PIN মিলছে না।',
        })
      );
      return;
    }
    setBusy(true);
    const humanOk = await verifyTurnstileIfRequired();
    if (!humanOk) {
      setBusy(false);
      return;
    }
    const res = await registerWithEmailAndPin(name, email, pin);
    setBusy(false);
    if (!res.ok) {
      setErrorMsg(res.error || 'Registration failed.');
    } else {
      setInfoMsg(
        pickText(lang, {
          en: 'Verification link sent to your real Email ID! Open your inbox, click the link, then tap "Check Verification Now".',
          hi: 'आपके असली ईमेल पर वेरिफिकेशन लिंक भेजा गया है! इनबॉक्स में लिंक पर क्लिक करके नीचे "Check Verification Now" दबाएँ।',
          bn: 'আপনার আসল ইমেইলে ভেরিফিকেশন লিংক পাঠানো হয়েছে! ইনবক্সে গিয়ে লিংকে ক্লিক করে তারপর নিচের "Verify Check" বাটনে চাপুন।',
        })
      );
    }
  };

  const handleEmailSignIn = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setInfoMsg(null);
    setBusy(true);
    const humanOk = await verifyTurnstileIfRequired();
    if (!humanOk) {
      setBusy(false);
      return;
    }
    const res = await signInWithEmailAndPin(email, pin);
    setBusy(false);
    if (!res.ok) {
      setErrorMsg(res.error || 'Sign in failed.');
    }
  };

  const handleCompletePinSetup = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setInfoMsg(null);
    if (pin !== confirmPin) {
      setErrorMsg(
        pickText(lang, {
          en: 'PIN and Confirm PIN do not match.',
          hi: 'PIN और Confirm PIN मेल नहीं खाते।',
          bn: 'PIN এবং Confirm PIN মিলছে না।',
        })
      );
      return;
    }
    setBusy(true);
    const defaultName = name.trim() || firebaseUser?.displayName || 'MPR User';
    const res = await completePinRegistration(defaultName, pin);
    setBusy(false);
    if (!res.ok) {
      setErrorMsg(res.error || 'Failed to save profile.');
    } else {
      setPin('');
      setConfirmPin('');
      setInfoMsg(
        pickText(lang, {
          en: 'Registration complete with verified email & strong PIN!',
          hi: 'सत्यापित ईमेल और मजबूत PIN के साथ पंजीकरण पूरा हुआ!',
          bn: 'ভেরিফায়েড ইমেইল ও স্ট্রং PIN সহ রেজিস্ট্রেশন সম্পন্ন হয়েছে!',
        })
      );
    }
  };

  const handleCheckVerified = async () => {
    setErrorMsg(null);
    setBusy(true);
    const res = await checkEmailVerificationNow();
    setBusy(false);
    if (!res.verified && res.error) {
      setErrorMsg(res.error);
    }
  };

  const handleResendLink = async () => {
    setErrorMsg(null);
    setBusy(true);
    const res = await resendVerificationEmail();
    setBusy(false);
    if (res.ok) {
      setInfoMsg(
        pickText(lang, {
          en: 'Verification email resent! Please check your inbox and spam folder.',
          hi: 'वेरिफिकेशन ईमेल फिर से भेजा गया है! कृपया इनबॉक्स और स्पैम फ़ोल्डर देखें।',
          bn: 'ভেরিফিকেশন ইমেইল আবার পাঠানো হয়েছে! অনুগ্রহ করে Inbox ও Spam ফোল্ডার দেখুন।',
        })
      );
    } else if (res.error) {
      setErrorMsg(res.error);
    }
  };

  const handlePinChangeSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setInfoMsg(null);
    setBusy(true);
    const res = await updateSecurityPin(oldPin, newPin);
    setBusy(false);
    if (!res.ok) {
      setErrorMsg(res.error || 'Failed to update PIN.');
    } else {
      setOldPin('');
      setNewPin('');
      setShowChangePin(false);
      setInfoMsg(
        pickText(lang, {
          en: 'Security PIN updated successfully!',
          hi: 'सुरक्षा PIN सफलतापूर्वक अपडेट किया गया!',
          bn: 'সিকিউরিটি PIN সফলভাবে আপডেট হয়েছে!',
        })
      );
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-5 bg-black/85 backdrop-blur-md animate-in fade-in duration-200">
      <div className="bg-slate-900 border border-slate-800 rounded-3xl w-full max-w-lg max-h-[92vh] flex flex-col shadow-2xl overflow-hidden">
        {/* Header */}
        <div className="flex items-center justify-between px-5 sm:px-6 py-4 border-b border-slate-800 bg-slate-950/70">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-xl bg-gradient-to-tr from-amber-400 to-rose-500 flex items-center justify-center text-slate-950 shadow-md">
              <UserCheck className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-sm sm:text-base font-bold text-white flex items-center gap-2">
                <span>
                  {pickText(lang, {
                    en: 'User Account & Security Panel',
                    hi: 'यूज़र अकाउंट एवं सुरक्षा पैनल',
                    bn: 'ইউজার অ্যাকাউন্ট ও সিকিউরিটি প্যানেল',
                  })}
                </span>
                {isAdmin && (
                  <span className="text-[10px] font-bold bg-rose-500/20 text-rose-300 border border-rose-500/40 px-2 py-0.5 rounded-md">
                    ADMIN
                  </span>
                )}
              </h2>
              <p className="text-[11px] text-slate-400">
                {pickText(lang, {
                  en: 'Real Email Verification + Strong Security PIN',
                  hi: 'असली ईमेल वेरिफिकेशन + मजबूत सुरक्षा PIN',
                  bn: 'আসল ইমেইল ভেরিফিকেশন + স্ট্রং সিকিউরিটি PIN',
                })}
              </p>
            </div>
          </div>

          <button
            onClick={closeUserPanel}
            className="p-2 hover:bg-slate-800 rounded-xl text-slate-400 hover:text-white transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Body */}
        <div className="p-5 sm:p-6 overflow-y-auto space-y-5 flex-1">
          {IS_ISOLATED_TEST_TAB && (
            <div className="p-3 rounded-xl bg-sky-500/15 border border-sky-500/40 text-xs text-sky-200 flex items-center justify-between gap-2">
              <span>
                {pickText(lang, {
                  en: 'Isolated Test Tab: Logging in here will NOT log out your Admin tab.',
                  hi: 'आइसोलेटेड टेस्ट टैब: यहाँ लॉगिन करने से आपका एडमिन टैब लॉग-आउट नहीं होगा।',
                  bn: 'আইসোলেটেড টেস্ট ট্যাব: এখানে নতুন ইউজার লগইন করলেও আপনার মূল অ্যাডমিন ট্যাব লগ-আউট হবে না।',
                })}
              </span>
            </div>
          )}

          {errorMsg && (
            <div className="p-3 rounded-xl bg-rose-500/15 border border-rose-500/40 text-xs text-rose-200 flex items-start gap-2">
              <AlertCircle className="w-4 h-4 text-rose-400 shrink-0 mt-0.5" />
              <span>{errorMsg}</span>
            </div>
          )}

          {infoMsg && (
            <div className="p-3 rounded-xl bg-emerald-500/15 border border-emerald-500/40 text-xs text-emerald-200 flex items-start gap-2">
              <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
              <span>{infoMsg}</span>
            </div>
          )}

          {/* STATE 1: Email Verification Pending Gate */}
          {firebaseUser && needsEmailVerification && (
            <div className="p-5 rounded-2xl bg-amber-500/10 border border-amber-500/40 space-y-4 text-center">
              <div className="w-12 h-12 rounded-2xl bg-amber-500/20 border border-amber-500/40 flex items-center justify-center mx-auto">
                <Mail className="w-6 h-6 text-amber-400" />
              </div>
              <div className="space-y-1">
                <h3 className="text-sm font-bold text-white">
                  {pickText(lang, {
                    en: 'Verify Your Original Email ID First',
                    hi: 'पहले अपना असली ईमेल सत्यापित करें',
                    bn: 'আগে আপনার আসল ইমেইল ভেরিফাই করুন',
                  })}
                </h3>
                <p className="text-xs text-slate-300">
                  {pickText(lang, {
                    en: `We sent a verification link to ${firebaseUser.email}. Registration stays locked until your real inbox link is verified.`,
                    hi: `${firebaseUser.email} पर वेरिफिकेशन लिंक भेजा गया है। लिंक क्लिक किए बिना रजिस्ट्रेशन पूरा नहीं होगा।`,
                    bn: `${firebaseUser.email}-এ একটি ভেরিফিকেশন লিংক পাঠানো হয়েছে। ইনবক্সে গিয়ে লিংক কনফার্ম না করা পর্যন্ত রেজিস্ট্রেশন সম্পন্ন হবে না।`,
                  })}
                </p>
              </div>

              <div className="flex flex-col sm:flex-row gap-2">
                <button
                  type="button"
                  onClick={handleCheckVerified}
                  disabled={busy}
                  className="flex-1 py-2.5 px-4 bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-bold text-xs rounded-xl flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-50"
                >
                  <RefreshCw className={`w-3.5 h-3.5 ${busy ? 'animate-spin' : ''}`} />
                  <span>
                    {pickText(lang, {
                      en: 'Check Verification Now',
                      hi: 'वेरिफिकेशन जांचें',
                      bn: 'Verify হয়েছে কিনা চেক করুন',
                    })}
                  </span>
                </button>
                <button
                  type="button"
                  onClick={handleResendLink}
                  disabled={busy}
                  className="py-2.5 px-4 bg-slate-800 hover:bg-slate-700 text-slate-200 font-semibold text-xs rounded-xl cursor-pointer"
                >
                  {pickText(lang, { en: 'Resend Link', hi: 'लिंक फिर भेजें', bn: 'পুনরায় লিংক পাঠান' })}
                </button>
              </div>

              <button
                type="button"
                onClick={logoutUser}
                className="text-[11px] text-slate-400 hover:text-rose-300 underline cursor-pointer"
              >
                {pickText(lang, {
                  en: 'Use a different email / Cancel',
                  hi: 'दूसरा ईमेल चुनें / रद्द करें',
                  bn: 'অন্য ইমেইল ব্যবহার করুন / বাতিল করুন',
                })}
              </button>
            </div>
          )}

          {/* STATE 2: Verified Email -> Complete Registration with Strong PIN */}
          {firebaseUser && !needsEmailVerification && needsPinRegistration && (
            <form onSubmit={handleCompletePinSetup} className="space-y-4">
              <div className="p-4 rounded-2xl bg-emerald-500/10 border border-emerald-500/30 flex items-center gap-3">
                <ShieldCheck className="w-6 h-6 text-emerald-400 shrink-0" />
                <div className="text-xs">
                  <div className="font-bold text-emerald-300">
                    {pickText(lang, {
                      en: 'Email Verified Successfully ✓',
                      hi: 'ईमेल सफलतापूर्वक सत्यापित ✓',
                      bn: 'ইমেইল ভেরিফিকেশন সফল ✓',
                    })}
                  </div>
                  <div className="text-slate-300 font-mono text-[11px]">{firebaseUser.email}</div>
                </div>
              </div>

              <div className="space-y-1.5">
                <label className="text-xs font-semibold text-slate-300">
                  {pickText(lang, { en: 'Full Name', hi: 'पूरा नाम', bn: 'আপনার নাম' })}
                </label>
                <input
                  type="text"
                  required
                  value={name || firebaseUser.displayName || ''}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="e.g. Pratik Adhikari"
                  className="w-full px-3.5 py-2.5 bg-slate-950 border border-slate-800 rounded-xl text-xs text-white focus:outline-none focus:border-amber-500"
                />
              </div>

              <div className="space-y-1.5">
                <label className="text-xs font-semibold text-slate-300 flex items-center justify-between">
                  <span>
                    {pickText(lang, {
                      en: 'Set Strong Security PIN (6–16 chars)',
                      hi: 'मजबूत सुरक्षा PIN बनाएं (6–16 अक्षर/अंक)',
                      bn: 'স্ট্রং সিকিউরিটি PIN সেট করুন (৬–১৬ অক্ষর/সংখ্যা)',
                    })}
                  </span>
                  {pin.length > 0 && (
                    <span
                      className={`text-[10px] font-bold ${
                        pinStrength.valid ? 'text-emerald-400' : 'text-rose-400'
                      }`}
                    >
                      {pinStrength.valid ? 'Strong PIN ✓' : 'Weak PIN'}
                    </span>
                  )}
                </label>
                <input
                  type="password"
                  required
                  value={pin}
                  onChange={(e) => setPin(e.target.value)}
                  placeholder="Avoid 123456 / 111111 (min 6 chars)"
                  className="w-full px-3.5 py-2.5 bg-slate-950 border border-slate-800 rounded-xl text-xs text-white focus:outline-none focus:border-amber-500"
                />
              </div>

              <div className="space-y-1.5">
                <label className="text-xs font-semibold text-slate-300">
                  {pickText(lang, {
                    en: 'Confirm Strong PIN',
                    hi: 'PIN की पुष्टि करें',
                    bn: 'PIN পুনরায় লিখুন',
                  })}
                </label>
                <input
                  type="password"
                  required
                  value={confirmPin}
                  onChange={(e) => setConfirmPin(e.target.value)}
                  placeholder="Re-enter your strong PIN"
                  className="w-full px-3.5 py-2.5 bg-slate-950 border border-slate-800 rounded-xl text-xs text-white focus:outline-none focus:border-amber-500"
                />
              </div>

              <button
                type="submit"
                disabled={busy}
                className="w-full py-2.5 bg-gradient-to-r from-amber-400 to-amber-500 hover:from-amber-300 hover:to-amber-400 text-slate-950 font-bold text-xs rounded-xl shadow-md cursor-pointer disabled:opacity-50"
              >
                {pickText(lang, {
                  en: 'Complete Verified Registration',
                  hi: 'पंजीकरण पूरा करें',
                  bn: 'রেজিস্ট্রেশন সম্পন্ন করুন',
                })}
              </button>
            </form>
          )}

          {/* STATE 3: Signed Out -> Login / Register */}
          {!firebaseUser && (
            <div className="space-y-4">
              <TurnstileWidget
                siteKey={turnstileSiteKey}
                onVerify={handleTurnstileVerify}
                onExpire={handleTurnstileExpire}
                resetTrigger={turnstileResetKey}
              />

              {/* Instant Google Verified Email Auth */}
              <button
                type="button"
                onClick={handleGoogleAuth}
                disabled={busy}
                className="w-full py-3 px-4 bg-white hover:bg-slate-100 text-slate-950 font-bold text-xs rounded-xl flex items-center justify-center gap-2.5 shadow-md transition-colors cursor-pointer disabled:opacity-50"
              >
                <ShieldCheck className="w-4 h-4 text-emerald-600" />
                <span>
                  {pickText(lang, {
                    en: 'Continue with Verified Google Email + PIN',
                    hi: 'Google सत्यापित ईमेल + PIN से जारी रखें',
                    bn: 'Google ভেরিফায়েড ইমেইল + PIN দিয়ে শুরু করুন',
                  })}
                </span>
              </button>

              <div className="flex items-center gap-3 text-[11px] text-slate-500">
                <div className="flex-1 h-[1px] bg-slate-800" />
                <span>
                  {pickText(lang, {
                    en: 'OR USE EMAIL ID + STRONG PIN',
                    hi: 'या ईमेल ID + मजबूत PIN से',
                    bn: 'অথবা ইমেইল ID + স্ট্রং PIN',
                  })}
                </span>
                <div className="flex-1 h-[1px] bg-slate-800" />
              </div>

              {/* Tabs */}
              <div className="grid grid-cols-2 gap-1 p-1 bg-slate-950 rounded-xl border border-slate-800">
                <button
                  type="button"
                  onClick={() => {
                    setAuthTab('register');
                    setErrorMsg(null);
                  }}
                  className={`py-2 rounded-lg text-xs font-bold transition-colors cursor-pointer ${
                    authTab === 'register'
                      ? 'bg-amber-500 text-slate-950'
                      : 'text-slate-400 hover:text-white'
                  }`}
                >
                  {pickText(lang, { en: 'New Registration', hi: 'नया पंजीकरण', bn: 'নতুন রেজিস্ট্রেশন' })}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setAuthTab('login');
                    setErrorMsg(null);
                  }}
                  className={`py-2 rounded-lg text-xs font-bold transition-colors cursor-pointer ${
                    authTab === 'login'
                      ? 'bg-amber-500 text-slate-950'
                      : 'text-slate-400 hover:text-white'
                  }`}
                >
                  {pickText(lang, { en: 'Sign In', hi: 'साइन इन करें', bn: 'সাইন ইন করুন' })}
                </button>
              </div>

              {authTab === 'register' ? (
                <form onSubmit={handleEmailRegister} className="space-y-3">
                  <input
                    type="text"
                    required
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder={pickText(lang, {
                      en: 'Full Name (e.g. Subham Roy)',
                      hi: 'पूरा नाम',
                      bn: 'আপনার সম্পূর্ণ নাম',
                    })}
                    className="w-full px-3.5 py-2.5 bg-slate-950 border border-slate-800 rounded-xl text-xs text-white focus:outline-none focus:border-amber-500"
                  />
                  <input
                    type="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder={pickText(lang, {
                      en: 'Real Email ID (verification link required)',
                      hi: 'असली ईमेल ID (वेरिफिकेशन अनिवार्य)',
                      bn: 'আসল ইমেইল ID (লিংক ভেরিফাই করতে হবে)',
                    })}
                    className="w-full px-3.5 py-2.5 bg-slate-950 border border-slate-800 rounded-xl text-xs text-white focus:outline-none focus:border-amber-500"
                  />
                  <div className="space-y-1">
                    <input
                      type="password"
                      required
                      value={pin}
                      onChange={(e) => setPin(e.target.value)}
                      placeholder={pickText(lang, {
                        en: 'Strong Security PIN (min 6 chars, no 123456)',
                        hi: 'मजबूत PIN (कम से कम 6 अक्षर/अंक)',
                        bn: 'স্ট্রং PIN (কমপক্ষে ৬ অক্ষর/সংখ্যা, যেমন 123456 নয়)',
                      })}
                      className="w-full px-3.5 py-2.5 bg-slate-950 border border-slate-800 rounded-xl text-xs text-white focus:outline-none focus:border-amber-500"
                    />
                    {pin.length > 0 && (
                      <p
                        className={`text-[10px] ${
                          pinStrength.valid ? 'text-emerald-400' : 'text-rose-400'
                        }`}
                      >
                        {pinStrength.valid
                          ? 'Strong PIN accepted ✓'
                          : 'Use 6–16 chars with 3+ distinct characters (avoid 123456 or 111111)'}
                      </p>
                    )}
                  </div>
                  <input
                    type="password"
                    required
                    value={confirmPin}
                    onChange={(e) => setConfirmPin(e.target.value)}
                    placeholder={pickText(lang, {
                      en: 'Confirm Strong PIN',
                      hi: 'PIN दोबारा लिखें',
                      bn: 'PIN আবার লিখুন',
                    })}
                    className="w-full px-3.5 py-2.5 bg-slate-950 border border-slate-800 rounded-xl text-xs text-white focus:outline-none focus:border-amber-500"
                  />
                  <button
                    type="submit"
                    disabled={busy}
                    className="w-full py-2.5 bg-gradient-to-r from-amber-400 to-amber-500 hover:from-amber-300 hover:to-amber-400 text-slate-950 font-bold text-xs rounded-xl cursor-pointer disabled:opacity-50"
                  >
                    {pickText(lang, {
                      en: 'Send Verification Link & Register',
                      hi: 'वेरिफिकेशन लिंक भेजें और रजिस्टर करें',
                      bn: 'ইমেইল ভেরিফিকেশন লিংক পাঠান ও রেজিস্টার করুন',
                    })}
                  </button>
                </form>
              ) : (
                <form onSubmit={handleEmailSignIn} className="space-y-3">
                  <input
                    type="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="Verified Email ID"
                    className="w-full px-3.5 py-2.5 bg-slate-950 border border-slate-800 rounded-xl text-xs text-white focus:outline-none focus:border-amber-500"
                  />
                  <input
                    type="password"
                    required
                    value={pin}
                    onChange={(e) => setPin(e.target.value)}
                    placeholder="Your Strong Security PIN"
                    className="w-full px-3.5 py-2.5 bg-slate-950 border border-slate-800 rounded-xl text-xs text-white focus:outline-none focus:border-amber-500"
                  />
                  <button
                    type="submit"
                    disabled={busy}
                    className="w-full py-2.5 bg-gradient-to-r from-amber-400 to-amber-500 hover:from-amber-300 hover:to-amber-400 text-slate-950 font-bold text-xs rounded-xl cursor-pointer disabled:opacity-50"
                  >
                    {pickText(lang, {
                      en: 'Sign In with Email & PIN',
                      hi: 'ईमेल व PIN से साइन इन करें',
                      bn: 'ইমেইল ও PIN দিয়ে সাইন ইন করুন',
                    })}
                  </button>
                </form>
              )}
            </div>
          )}

          {/* STATE 4: Signed In & Verified User Profile Dashboard */}
          {firebaseUser && userProfile && !needsPinRegistration && (
            <div className="space-y-4">
              {isAdmin && (
                <div className="space-y-2">
                  <button
                    type="button"
                    onClick={() => {
                      closeUserPanel();
                      openAdminPanel();
                    }}
                    className="w-full p-3.5 rounded-2xl bg-gradient-to-r from-rose-500/20 to-amber-500/20 border border-rose-500/50 hover:border-rose-400 flex items-center justify-between text-xs font-bold text-white transition-all cursor-pointer"
                  >
                    <span className="flex items-center gap-2">
                      <ShieldAlert className="w-4 h-4 text-rose-400" />
                      <span>
                        {pickText(lang, {
                          en: 'Open Admin Control Panel & Wallet',
                          hi: 'एडमिन कंट्रोल पैनल और वॉलेट खोलें',
                          bn: 'অ্যাডমিন কন্ট্রোল প্যানেল ও ওয়ালেট খুলুন',
                        })}
                      </span>
                    </span>
                    <span className="text-amber-300">→</span>
                  </button>

                  {!IS_ISOLATED_TEST_TAB && (
                    <a
                      href="?test_user=1"
                      target="_blank"
                      rel="noopener noreferrer"
                      className="w-full p-2.5 rounded-xl bg-sky-500/10 hover:bg-sky-500/20 border border-sky-500/30 flex items-center justify-between text-[11px] font-semibold text-sky-200 transition-colors"
                    >
                      <span>
                        {pickText(lang, {
                          en: 'Test another user in a separate isolated tab (keeps Admin signed in)',
                          hi: 'एडमिन लॉगिन रखे बिना अलग टैब में नया यूज़र टेस्ट करें',
                          bn: 'অ্যাডমিন লগইন রেখেই আলাদা ট্যাবে অন্য ইউজার টেস্ট করুন',
                        })}
                      </span>
                      <ExternalLink className="w-3.5 h-3.5 text-sky-400 shrink-0" />
                    </a>
                  )}
                </div>
              )}

              {/* Profile Card */}
              <div className="p-4 rounded-2xl bg-slate-950 border border-slate-800 space-y-3">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <div className="text-sm font-bold text-white">{userProfile.displayName}</div>
                    <div className="text-xs text-slate-400 font-mono flex items-center gap-1.5 mt-0.5">
                      <span>{userProfile.email}</span>
                      <span className="text-[10px] font-sans font-bold text-emerald-400 bg-emerald-500/15 border border-emerald-500/30 px-1.5 py-0.5 rounded">
                        Verified ✓
                      </span>
                    </div>
                  </div>
                  <span
                    className={`text-[10px] font-bold px-2 py-1 rounded-lg border tabular-nums ${
                      isAdmin
                        ? 'bg-rose-500/15 border-rose-500/40 text-rose-300'
                        : isPaidPro
                        ? 'bg-amber-500/15 border-amber-500/40 text-amber-300'
                        : isTrialActive
                        ? 'bg-sky-500/15 border-sky-500/40 text-sky-300'
                        : 'bg-rose-500/15 border-rose-500/40 text-rose-300'
                    }`}
                  >
                    {isAdmin
                      ? 'ADMIN UNLIMITED'
                      : isPaidPro
                      ? formatPlanDisplayName(userProfile.plan, plans).toUpperCase()
                      : isTrialActive
                      ? `5M TRIAL · ${String(Math.floor(trialSecondsRemaining / 60)).padStart(2, '0')}:${String(trialSecondsRemaining % 60).padStart(2, '0')}`
                      : accessGateState === 'subscription_required'
                      ? 'TRIAL EXPIRED'
                      : 'LOCKED'}
                  </span>
                </div>

                <div className="flex items-center justify-between pt-2 border-t border-slate-800/80 text-xs">
                  <button
                    type="button"
                    onClick={() => setShowChangePin((v) => !v)}
                    className="text-amber-400 hover:text-amber-300 flex items-center gap-1.5 font-semibold cursor-pointer"
                  >
                    <KeyRound className="w-3.5 h-3.5" />
                    <span>
                      {pickText(lang, {
                        en: 'Change Security PIN',
                        hi: 'सुरक्षा PIN बदलें',
                        bn: 'সিকিউরিটি PIN পরিবর্তন করুন',
                      })}
                    </span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      closeUserPanel();
                      openPricing();
                    }}
                    className="text-emerald-400 hover:text-emerald-300 flex items-center gap-1 font-semibold cursor-pointer"
                  >
                    <Crown className="w-3.5 h-3.5" />
                    <span>{isPaidPro ? 'Manage Pro' : 'Subscribe Pro'}</span>
                  </button>
                </div>

                {showChangePin && (
                  <form
                    onSubmit={handlePinChangeSubmit}
                    className="pt-3 border-t border-slate-800 space-y-2"
                  >
                    <input
                      type="password"
                      required
                      value={oldPin}
                      onChange={(e) => setOldPin(e.target.value)}
                      placeholder="Current Security PIN"
                      className="w-full px-3 py-2 bg-slate-900 border border-slate-700 rounded-xl text-xs text-white"
                    />
                    <input
                      type="password"
                      required
                      value={newPin}
                      onChange={(e) => setNewPin(e.target.value)}
                      placeholder="New Strong PIN (6–16 chars)"
                      className="w-full px-3 py-2 bg-slate-900 border border-slate-700 rounded-xl text-xs text-white"
                    />
                    <button
                      type="submit"
                      disabled={busy}
                      className="w-full py-2 bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-xs rounded-xl cursor-pointer"
                    >
                      Save New PIN
                    </button>
                  </form>
                )}
              </div>

              {/* User Subscription History */}
              <div className="space-y-2">
                <h3 className="text-xs font-bold text-slate-300 flex items-center gap-1.5">
                  <Clock className="w-3.5 h-3.5 text-amber-400" />
                  <span>
                    {pickText(lang, {
                      en: 'Your Subscription History',
                      hi: 'आपका सब्सक्रिप्शन इतिहास',
                      bn: 'আপনার সাবস্ক্রিপশন হিস্ট্রি',
                    })}
                  </span>
                </h3>
                {userSubscriptions.length === 0 ? (
                  <div className="p-3 rounded-xl bg-slate-950 border border-slate-800 text-xs text-slate-500">
                    {pickText(lang, {
                      en: 'No subscription transactions yet.',
                      hi: 'अभी तक कोई सब्सक्रिप्शन नहीं लिया गया है।',
                      bn: 'এখনো কোনো সাবস্ক্রিপশন নেওয়া হয়নি।',
                    })}
                  </div>
                ) : (
                  <div className="space-y-2 max-h-48 overflow-y-auto">
                    {userSubscriptions.map((sub) => (
                      <div
                        key={sub.subId}
                        className="p-3 rounded-xl bg-slate-950 border border-slate-800 flex items-center justify-between text-xs"
                      >
                        <div>
                          <div className="font-bold text-white">
                            {formatPlanDisplayName(sub.planId, plans)} · ₹{sub.amountInr}
                          </div>
                          <div className="text-[10px] text-slate-500 font-mono">
                            {sub.razorpayPaymentId || sub.subId}
                          </div>
                        </div>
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
                    ))}
                  </div>
                )}
              </div>
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="flex items-center justify-between px-5 sm:px-6 py-3.5 border-t border-slate-800 bg-slate-950/70">
          {firebaseUser ? (
            <button
              type="button"
              onClick={logoutUser}
              className="text-xs text-rose-300 hover:text-rose-200 flex items-center gap-1.5 font-semibold cursor-pointer"
            >
              <LogOut className="w-3.5 h-3.5" />
              <span>{pickText(lang, { en: 'Sign Out', hi: 'साइन आउट', bn: 'সাইন আউট' })}</span>
            </button>
          ) : (
            <span className="text-[11px] text-slate-500 flex items-center gap-1">
              <Lock className="w-3 h-3" />
              <span>Protected by PIN + Email Verification</span>
            </span>
          )}
          <button
            type="button"
            onClick={closeUserPanel}
            className="px-4 py-1.5 bg-slate-800 hover:bg-slate-700 text-white rounded-xl text-xs font-semibold cursor-pointer"
          >
            {pickText(lang, { en: 'Close', hi: 'बंद करें', bn: 'বন্ধ করুন' })}
          </button>
        </div>
      </div>
    </div>
  );
};
