import React from 'react';
import { Ban, ShieldOff, UserX } from 'lucide-react';
import { useAuth } from '../contexts/AuthContext';
import { useLanguage, pickText } from '../i18n/LanguageContext';

export const ModerationLockOverlay: React.FC = () => {
  const { lang } = useLanguage();
  const { moderationLock, clearModerationLock } = useAuth();

  if (!moderationLock) return null;

  const isBan = moderationLock.status === 'banned';
  const isBlock = moderationLock.status === 'blocked';

  return (
    <div className="fixed inset-0 z-[60] flex items-center justify-center p-4 bg-black/90 backdrop-blur-md">
      <div className="max-w-md w-full bg-slate-900 border border-rose-500/50 rounded-3xl p-6 text-center space-y-4 shadow-2xl">
        <div className="w-14 h-14 rounded-2xl bg-rose-500/20 border border-rose-500/40 flex items-center justify-center mx-auto">
          {isBan ? (
            <Ban className="w-7 h-7 text-rose-400" />
          ) : isBlock ? (
            <ShieldOff className="w-7 h-7 text-amber-400" />
          ) : (
            <UserX className="w-7 h-7 text-rose-400" />
          )}
        </div>

        <div className="space-y-1.5">
          <h2 className="text-lg font-extrabold text-white">
            {isBan
              ? pickText(lang, {
                  en: 'Account Banned by Admin',
                  hi: 'एडमिन द्वारा अकाउंट बैन किया गया',
                  bn: 'অ্যাডমিন দ্বারা আপনার অ্যাকাউন্ট ব্যান করা হয়েছে',
                })
              : isBlock
              ? pickText(lang, {
                  en: 'Account Blocked by Admin',
                  hi: 'एडमिन द्वारा अकाउंट ब्लॉक किया गया',
                  bn: 'অ্যাডমিন দ্বারা আপনার অ্যাকাউন্ট ব্লক করা হয়েছে',
                })
              : pickText(lang, {
                  en: 'Removed from Session by Admin',
                  hi: 'एडमिन द्वारा सेशन से हटाया गया',
                  bn: 'অ্যাডমিন দ্বারা আপনাকে সেশন থেকে বের করে দেওয়া হয়েছে',
                })}
          </h2>
          <p className="text-xs text-rose-200 bg-slate-950 border border-slate-800 rounded-xl p-3">
            {moderationLock.reason}
          </p>
        </div>

        <button
          type="button"
          onClick={clearModerationLock}
          className="w-full py-2.5 bg-slate-800 hover:bg-slate-700 text-white font-bold text-xs rounded-xl cursor-pointer"
        >
          {pickText(lang, {
            en: 'Dismiss',
            hi: 'बंद करें',
            bn: 'ঠিক আছে',
          })}
        </button>
      </div>
    </div>
  );
};
