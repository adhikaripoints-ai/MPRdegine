import React from 'react';
import {
  Lock,
  Clock,
  Crown,
  UserCheck,
  ShieldCheck,
  Sparkles,
  LogOut,
  Loader2,
  CheckCircle2,
} from 'lucide-react';
import { useAuth } from '../contexts/AuthContext';
import { useSubscription } from '../contexts/SubscriptionContext';
import { useLanguage, pickText } from '../i18n/LanguageContext';

export const StrictAccessGateOverlay: React.FC = () => {
  const { lang } = useLanguage();
  const {
    firebaseUser,
    isAdmin,
    needsEmailVerification,
    needsPinRegistration,
    moderationLock,
    openUserPanel,
    logoutUser,
  } = useAuth();
  const {
    hasToolAccess,
    accessGateState,
    accessLoading,
    openPricing,
  } = useSubscription();

  // Never show lock gate to Admin, Active Paid Pro, Active 5-Min Trial, or if ModerationLock is visible
  if (isAdmin || hasToolAccess || moderationLock) {
    return null;
  }

  return (
    <div
      className="fixed inset-x-0 bottom-0 top-[53px] sm:top-[61px] z-[38] bg-slate-950/92 backdrop-blur-xl flex items-center justify-center p-4 overflow-y-auto"
      role="dialog"
      aria-modal="true"
      aria-label="Studio Access Gate"
    >
      <div className="w-full max-w-lg rounded-3xl bg-slate-900 border border-slate-800 shadow-2xl overflow-hidden my-auto">
        {accessLoading ? (
          <div className="p-8 text-center space-y-3">
            <Loader2 className="w-8 h-8 text-amber-400 animate-spin mx-auto" />
            <div className="text-sm font-bold text-white">
              {pickText(lang, {
                en: 'Verifying Studio Access...',
                hi: 'स्टूडियो एक्सेस जाँचा जा रहा है...',
                bn: 'স্টুডিও অ্যাক্সেস যাচাই করা হচ্ছে...',
              })}
            </div>
            <p className="text-xs text-slate-400">
              {pickText(lang, {
                en: 'Checking verified account, trial timer & Pro subscription status.',
                hi: 'सत्यापित अकाउंट, ट्रायल टाइमर और प्रो सब्सक्रिप्शन की जाँच हो रही है।',
                bn: 'ভেরিফায়েড অ্যাকাউন্ট, ট্রায়াল টাইমার ও Pro সাবস্ক্রিপশন স্ট্যাটাস চেক করা হচ্ছে।',
              })}
            </p>
          </div>
        ) : accessGateState === 'login_required' ? (
          <div className="p-6 sm:p-8 space-y-6">
            <div className="flex flex-col items-center text-center space-y-3">
              <div className="w-14 h-14 rounded-2xl bg-gradient-to-tr from-amber-400 to-rose-500 flex items-center justify-center text-slate-950 shadow-lg shadow-amber-500/20">
                <Lock className="w-7 h-7" />
              </div>
              <div className="space-y-1.5">
                <span className="inline-flex items-center gap-1.5 text-[11px] font-extrabold uppercase tracking-wider px-3 py-1 rounded-full bg-amber-500/15 border border-amber-500/40 text-amber-300">
                  <Sparkles className="w-3.5 h-3.5" />
                  <span>
                    {pickText(lang, {
                      en: 'Mandatory Sign In · 5-Min Full Trial',
                      hi: 'लॉगिन अनिवार्य · 5 मिनट फुल ट्रायल',
                      bn: 'লগইন বাধ্যতামূলক · ৫ মিনিট ফুল ট্রায়াল',
                    })}
                  </span>
                </span>
                <h2 className="text-xl sm:text-2xl font-black text-white">
                  {needsEmailVerification || needsPinRegistration
                    ? pickText(lang, {
                        en: 'Complete Verification to Unlock Tools',
                        hi: 'टूल्स अनलॉक करने के लिए वेरिफिकेशन पूरा करें',
                        bn: 'টুলস চালু করতে ভেরিফিকেশন সম্পন্ন করুন',
                      })
                    : pickText(lang, {
                        en: 'Sign In to Use Bharat Design Studio',
                        hi: 'भारत डिज़ाइन स्टूडियो उपयोग करने के लिए लॉगिन करें',
                        bn: 'সব টুল ব্যবহার করতে লগইন করুন',
                      })}
                </h2>
                <p className="text-xs sm:text-sm text-slate-300 leading-relaxed">
                  {pickText(lang, {
                    en: 'Verified login is strictly required. Once signed in, you unlock a 5-minute full trial of every tool (Banner, PDF Studio, Photo Studio, Audio Studio, Shop Office & Ultra-HD Exports).',
                    hi: 'सत्यापित लॉगिन अनिवार्य है। लॉगिन करते ही आपको सभी टूल्स का 5 मिनट का फुल ट्रायल तुरंत मिलेगा।',
                    bn: 'লগইন ছাড়া কোনো টুল ব্যবহার করা যাবে না। ভেরিফায়েড অ্যাকাউন্ট দিয়ে লগইন করলেই ৫ মিনিটের জন্য সব টুল (PDF, Photo, Audio, Shop Office, AI ও Export) ব্যবহার করতে পারবেন।',
                  })}
                </p>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-xs">
              <div className="p-3 rounded-2xl bg-slate-950 border border-slate-800 flex items-start gap-2.5">
                <Clock className="w-4 h-4 text-sky-400 shrink-0 mt-0.5" />
                <div>
                  <div className="font-bold text-white">
                    {pickText(lang, {
                      en: '5-Minute Full Trial',
                      hi: '5 मिनट फुल ट्रायल',
                      bn: '৫ মিনিট ফুল ট্রায়াল',
                    })}
                  </div>
                  <div className="text-[11px] text-slate-400">
                    {pickText(lang, {
                      en: 'Starts once on verified sign in',
                      hi: 'सत्यापित लॉगिन पर शुरू होता है',
                      bn: 'ভেরিফায়েড লগইনেই সাথে সাথে চালু',
                    })}
                  </div>
                </div>
              </div>
              <div className="p-3 rounded-2xl bg-slate-950 border border-slate-800 flex items-start gap-2.5">
                <ShieldCheck className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
                <div>
                  <div className="font-bold text-white">
                    {pickText(lang, {
                      en: 'Subscribe Anytime',
                      hi: 'कहीं भी सब्सक्राइब करें',
                      bn: 'যে কোনো সময় প্রো সাবস্ক্রিপশন',
                    })}
                  </div>
                  <div className="text-[11px] text-slate-400">
                    {pickText(lang, {
                      en: 'Continue seamlessly with Razorpay',
                      hi: 'Razorpay से अनलिमिटेड एक्सेस पाएं',
                      bn: 'ট্রায়াল শেষ হলে Pro প্ল্যানে চালু রাখুন',
                    })}
                  </div>
                </div>
              </div>
            </div>

            <div className="space-y-2.5">
              <button
                type="button"
                onClick={openUserPanel}
                className="w-full py-3.5 px-5 rounded-2xl bg-gradient-to-r from-amber-400 to-amber-500 hover:from-amber-300 hover:to-amber-400 text-slate-950 font-black text-sm shadow-lg shadow-amber-500/20 flex items-center justify-center gap-2 cursor-pointer transition-all"
              >
                <UserCheck className="w-4 h-4" />
                <span>
                  {needsEmailVerification || needsPinRegistration
                    ? pickText(lang, {
                        en: 'Complete Email Verification & PIN Setup',
                        hi: 'ईमेल वेरिफिकेशन व PIN पूरा करें',
                        bn: 'ইমেইল ভেরিফাই ও PIN সেটআপ সম্পূর্ণ করুন',
                      })
                    : pickText(lang, {
                        en: 'Login / Register to Start 5-Min Trial',
                        hi: '5 मिनट ट्रायल शुरू करने के लिए लॉगिन करें',
                        bn: 'লগইন / রেজিস্টার করে ৫ মিনিট ট্রায়াল শুরু করুন',
                      })}
                </span>
              </button>

              {firebaseUser && (
                <button
                  type="button"
                  onClick={logoutUser}
                  className="w-full py-2.5 px-4 rounded-xl bg-slate-950 hover:bg-slate-800 border border-slate-800 text-xs font-semibold text-slate-300 flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  <LogOut className="w-3.5 h-3.5 text-rose-400" />
                  <span>
                    {pickText(lang, {
                      en: 'Sign Out / Switch Account',
                      hi: 'साइन आउट / अकाउंट बदलें',
                      bn: 'সাইন আউট / অন্য অ্যাকাউন্ট',
                    })}
                  </span>
                </button>
              )}
            </div>
          </div>
        ) : (
          <div className="p-6 sm:p-8 space-y-6">
            <div className="flex flex-col items-center text-center space-y-3">
              <div className="w-14 h-14 rounded-2xl bg-rose-500/20 border border-rose-500/40 flex items-center justify-center text-rose-400 shadow-lg shadow-rose-500/15">
                <Lock className="w-7 h-7" />
              </div>
              <div className="space-y-1.5">
                <span className="inline-flex items-center gap-1.5 text-[11px] font-extrabold uppercase tracking-wider px-3 py-1 rounded-full bg-rose-500/15 border border-rose-500/40 text-rose-300">
                  <Clock className="w-3.5 h-3.5" />
                  <span>
                    {pickText(lang, {
                      en: 'Trial Time Expired · Subscription Required',
                      hi: '5 मिनट ट्रायल समाप्त · सब्सक्रिप्शन अनिवार्य',
                      bn: '৫ মিনিট ট্রায়াল শেষ · সাবস্ক্রিপশন বাধ্যতামূলক',
                    })}
                  </span>
                </span>
                <h2 className="text-xl sm:text-2xl font-black text-white">
                  {pickText(lang, {
                    en: 'Subscribe to Unlock Studio Tools',
                    hi: 'टूल्स अनलॉक करने के लिए सब्सक्राइब करें',
                    bn: 'টুলস ব্যবহার করতে সাবস্ক্রিপশন নিন',
                  })}
                </h2>
                <p className="text-xs sm:text-sm text-slate-300 leading-relaxed">
                  {pickText(lang, {
                    en: 'Your 5-minute full trial for this account has ended. Without an active Pro plan, no studio, AI, PDF, Photo, Audio, Shop Office or Export tools can be accessed.',
                    hi: 'इस अकाउंट का 5 मिनट का ट्रायल समाप्त हो गया है। बिना सक्रिय Pro प्लान के कोई भी टूल या एक्सपोर्ट उपयोग नहीं किया जा सकता।',
                    bn: 'এই অ্যাকাউন্টের ৫ মিনিটের ফ্রি ট্রায়াল শেষ হয়ে গেছে। অ্যাক্টিভ Pro সাবস্ক্রিপশন ছাড়া কোনো ডিজাইন, PDF, Photo, Audio, Shop Office বা Export টুল ব্যবহার করা যাবে না।',
                  })}
                </p>
              </div>
            </div>

            <div className="p-3.5 rounded-2xl bg-slate-950 border border-slate-800 space-y-2 text-xs text-slate-300">
              <div className="flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
                <span>
                  {pickText(lang, {
                    en: 'All Banners, Logos, ID Cards, Certificates & Templates',
                    hi: 'सभी बैनर, लोगो, ID कार्ड, सर्टिफिकेट और टेम्पलेट्स',
                    bn: 'সব ব্যানার, লোগো, আইডি কার্ড, সার্টিফিকেট ও টেমপ্লেট',
                  })}
                </span>
              </div>
              <div className="flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
                <span>
                  {pickText(lang, {
                    en: 'PDF Studio, Photo Studio, Audio Studio & Shop Office Suite',
                    hi: 'PDF स्टूडियो, फ़ोटो स्टूडियो, ऑडियो स्टूडियो व शॉप ऑफिस',
                    bn: 'PDF স্টুডিও, ফটো স্টুডিও, অডিও স্টুডিও ও শপ অফিস স্যুট',
                  })}
                </span>
              </div>
              <div className="flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
                <span>
                  {pickText(lang, {
                    en: 'Unlimited 2x HD & 3x Ultra-HD Flex Print Exports',
                    hi: 'अनलिमिटेड 2x HD व 3x अल्ट्रा-HD प्रिंट एक्सपोर्ट',
                    bn: 'আনলিমিটেড 2x HD ও 3x Ultra-HD প্রিন্ট ও PDF এক্সপোর্ট',
                  })}
                </span>
              </div>
            </div>

            <div className="space-y-2.5">
              <button
                type="button"
                onClick={() =>
                  openPricing(
                    pickText(lang, {
                      en: 'Your 5-minute trial has expired. Choose a Pro plan to unlock all studio tools immediately.',
                      hi: 'आपका 5 मिनट का ट्रायल समाप्त हो गया है। सभी टूल्स तुरंत अनलॉक करने के लिए प्रो प्लान चुनें।',
                      bn: 'আপনার ৫ মিনিটের ট্রায়াল শেষ হয়ে গেছে। সব টুল আনলক করতে একটি Pro প্ল্যান নিন।',
                    })
                  )
                }
                className="w-full py-3.5 px-5 rounded-2xl bg-gradient-to-r from-emerald-400 via-amber-400 to-amber-500 hover:from-emerald-300 hover:to-amber-400 text-slate-950 font-black text-sm shadow-lg shadow-amber-500/20 flex items-center justify-center gap-2 cursor-pointer transition-all"
              >
                <Crown className="w-4 h-4" />
                <span>
                  {pickText(lang, {
                    en: 'Choose Plan & Subscribe Now',
                    hi: 'प्लान चुनें और अभी सब्सक्राइब करें',
                    bn: 'সাবস্ক্রিপশন প্ল্যান দেখুন ও চালু করুন',
                  })}
                </span>
              </button>

              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={openUserPanel}
                  className="py-2.5 px-3 rounded-xl bg-slate-950 hover:bg-slate-800 border border-slate-800 text-xs font-semibold text-slate-300 flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  <UserCheck className="w-3.5 h-3.5 text-amber-400" />
                  <span>{pickText(lang, { en: 'My Account', hi: 'मेरा अकाउंट', bn: 'অ্যাকাউন্ট' })}</span>
                </button>
                <button
                  type="button"
                  onClick={logoutUser}
                  className="py-2.5 px-3 rounded-xl bg-slate-950 hover:bg-slate-800 border border-slate-800 text-xs font-semibold text-slate-300 flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  <LogOut className="w-3.5 h-3.5 text-rose-400" />
                  <span>{pickText(lang, { en: 'Sign Out', hi: 'साइन आउट', bn: 'সাইন আউট' })}</span>
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
