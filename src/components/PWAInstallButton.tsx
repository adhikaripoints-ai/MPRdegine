import React, { useState } from 'react';
import { Smartphone, Download, Share, PlusSquare, X } from 'lucide-react';
import { usePWAInstall } from '../hooks/usePWAInstall';
import { useLanguage, pickText } from '../i18n/LanguageContext';

interface PWAInstallButtonProps {
  variant?: 'header' | 'card';
  onAfterClick?: () => void;
}

export const PWAInstallButton: React.FC<PWAInstallButtonProps> = ({
  variant = 'header',
  onAfterClick,
}) => {
  const { lang } = useLanguage();
  const { isInstallable, isInstalled, isIOS, promptInstall } = usePWAInstall();
  const [showIOSGuide, setShowIOSGuide] = useState(false);

  if (isInstalled) return null;
  if (!isInstallable && !isIOS) return null;

  const label = pickText(lang, {
    en: 'Install App',
    hi: 'ऐप इंस्टॉल करें',
    bn: 'অ্যাপ ইনস্টল',
  });

  const handleClick = async () => {
    if (isInstallable) {
      await promptInstall();
      onAfterClick?.();
    } else if (isIOS) {
      setShowIOSGuide(true);
    }
  };

  return (
    <>
      {variant === 'header' ? (
        <button
          type="button"
          onClick={handleClick}
          className="px-2.5 py-1.5 text-xs font-bold rounded-xl transition-all whitespace-nowrap shrink-0 flex items-center gap-1.5 cursor-pointer bg-emerald-500/15 border border-emerald-500/40 text-emerald-300 hover:bg-emerald-500/25"
          title={pickText(lang, {
            en: 'Install MPR Studio App on Phone or PC',
            hi: 'फ़ोन या पीसी पर MPR Studio ऐप इंस्टॉल करें',
            bn: 'ফোন বা পিসিতে MPR Studio অ্যাপ ইনস্টল করুন',
          })}
        >
          <Smartphone className="w-3.5 h-3.5 text-emerald-400" />
          <span className="hidden md:inline">{label}</span>
        </button>
      ) : (
        <button
          type="button"
          onClick={handleClick}
          className="p-3 bg-gradient-to-br from-emerald-500/15 to-sky-500/10 border border-emerald-500/40 rounded-xl text-left hover:border-emerald-400 transition-colors col-span-2 cursor-pointer"
        >
          <Download className="w-4 h-4 text-emerald-400 mb-1" />
          <div className="font-bold text-white">{label}</div>
          <div className="text-[10px] text-emerald-300">
            {pickText(lang, {
              en: 'Add MPR Studio to your Home Screen or Desktop',
              hi: 'अपने फ़ोन या कंप्यूटर पर ऐप के रूप में इंस्टॉल करें',
              bn: 'ফোন বা পিসিতে সরাসরি অ্যাপ হিসেবে ইনস্টল করুন',
            })}
          </div>
        </button>
      )}

      {showIOSGuide && (
        <div className="fixed inset-0 z-[70] flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm">
          <div className="bg-slate-900 border border-slate-700 rounded-2xl max-w-sm w-full p-5 shadow-2xl space-y-4">
            <div className="flex items-start justify-between gap-2">
              <div className="flex items-center gap-2.5">
                <div className="w-9 h-9 rounded-xl bg-emerald-500/15 border border-emerald-500/40 flex items-center justify-center text-emerald-400">
                  <Smartphone className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="text-sm font-bold text-white">
                    {pickText(lang, {
                      en: 'Install MPR Studio on iOS',
                      hi: 'iOS पर MPR Studio इंस्टॉल करें',
                      bn: 'iPhone / iPad-এ MPR Studio ইনস্টল করুন',
                    })}
                  </h3>
                  <p className="text-[11px] text-slate-400">Safari Home Screen App</p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setShowIOSGuide(false)}
                className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <ol className="space-y-3 text-xs text-slate-300">
              <li className="flex items-center gap-2.5 bg-slate-950/70 border border-slate-800 rounded-xl p-3">
                <Share className="w-4 h-4 text-sky-400 shrink-0" />
                <span>
                  {pickText(lang, {
                    en: '1. Tap the Share button at the bottom of Safari.',
                    hi: '1. Safari के नीचे Share बटन पर टैप करें।',
                    bn: '১. Safari ব্রাউজারের নিচে Share বাটনে ট্যাপ করুন।',
                  })}
                </span>
              </li>
              <li className="flex items-center gap-2.5 bg-slate-950/70 border border-slate-800 rounded-xl p-3">
                <PlusSquare className="w-4 h-4 text-emerald-400 shrink-0" />
                <span>
                  {pickText(lang, {
                    en: '2. Scroll down and tap "Add to Home Screen".',
                    hi: '2. नीचे स्क्रॉल करें और "Add to Home Screen" चुनें।',
                    bn: '২. নিচে স্ক্রল করে "Add to Home Screen" সিলেক্ট করুন।',
                  })}
                </span>
              </li>
            </ol>

            <button
              type="button"
              onClick={() => setShowIOSGuide(false)}
              className="w-full py-2 bg-amber-400 hover:bg-amber-300 text-slate-950 text-xs font-bold rounded-xl cursor-pointer"
            >
              {pickText(lang, { en: 'Got it', hi: 'समझ गया', bn: 'ঠিক আছে' })}
            </button>
          </div>
        </div>
      )}
    </>
  );
};
