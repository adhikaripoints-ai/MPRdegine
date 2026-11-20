import React from 'react';
import { X, Keyboard, RotateCcw } from 'lucide-react';
import { useLanguage, pickText } from '../i18n/LanguageContext';

interface ShortcutsModalProps {
  isOpen: boolean;
  onClose: () => void;
  onResetProject?: () => void;
}

export const ShortcutsModal: React.FC<ShortcutsModalProps> = ({
  isOpen,
  onClose,
  onResetProject,
}) => {
  const { lang } = useLanguage();

  if (!isOpen) return null;

  const shortcuts = [
    {
      keys: ['Ctrl / ⌘', 'Z'],
      label: pickText(lang, {
        en: 'Undo last change',
        hi: 'पिछला बदलाव वापस लें (Undo)',
        bn: 'আগের ধাপে ফিরে যান (Undo)',
      }),
    },
    {
      keys: ['Ctrl / ⌘', 'Shift', 'Z'],
      label: pickText(lang, {
        en: 'Redo change (also Ctrl+Y)',
        hi: 'वापस लिया बदलाव दोहराएँ (Redo)',
        bn: 'পুনরায় করুন (Redo / Ctrl+Y)',
      }),
    },
    {
      keys: ['Ctrl / ⌘', 'D'],
      label: pickText(lang, {
        en: 'Duplicate selected layer',
        hi: 'चुनी हुई लेयर डुप्लिकेट करें',
        bn: 'সিলেক্ট করা লেয়ার ডুপ্লিকেট করুন',
      }),
    },
    {
      keys: ['Delete / Backspace'],
      label: pickText(lang, {
        en: 'Delete selected layer',
        hi: 'चुनी हुई लेयर हटाएँ',
        bn: 'সিলেক্ট করা লেয়ার মুছে ফেলুন',
      }),
    },
    {
      keys: ['↑ ↓ ← →'],
      label: pickText(lang, {
        en: 'Nudge layer 2px (hold Shift for 10px)',
        hi: 'लेयर को 2px खिसकाएँ (Shift के साथ 10px)',
        bn: 'লেয়ার 2px সরান (Shift ধরে 10px)',
      }),
    },
    {
      keys: ['Ctrl / ⌘', 'S'],
      label: pickText(lang, {
        en: 'Save project to browser storage',
        hi: 'प्रोजेक्ट तुरंत सेव करें',
        bn: 'প্রজেক্ট ব্রাউজারে সেভ করুন',
      }),
    },
    {
      keys: ['Ctrl / ⌘', 'E'],
      label: pickText(lang, {
        en: 'Open Export & Social Share',
        hi: 'एक्सपोर्ट और सोशल शेयर खोलें',
        bn: 'ডাউনলোড ও সোশ্যাল শেয়ার খুলুন',
      }),
    },
    {
      keys: ['Esc'],
      label: pickText(lang, {
        en: 'Deselect active layer / close dialog',
        hi: 'लेयर अन-सिलेक्ट करें / बंद करें',
        bn: 'লেয়ার আন-সিলেক্ট / বন্ধ করুন',
      }),
    },
  ];

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm animate-in fade-in duration-150">
      <div className="bg-slate-900 border border-slate-800 rounded-2xl w-full max-w-md shadow-2xl overflow-hidden">
        <div className="flex items-center justify-between px-5 py-4 border-b border-slate-800 bg-slate-950/60">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-lg bg-amber-500/15 border border-amber-500/30 flex items-center justify-center">
              <Keyboard className="w-4 h-4 text-amber-400" />
            </div>
            <div>
              <h2 className="text-sm font-bold text-white">
                {pickText(lang, {
                  en: 'Keyboard Shortcuts & Auto-Save',
                  hi: 'कीबोर्ड शॉर्टकट और ऑटो-सेव',
                  bn: 'কিবোর্ড শর্টকাট ও অটো-সেভ',
                })}
              </h2>
              <p className="text-[11px] text-slate-400">
                {pickText(lang, {
                  en: 'Work faster on desktop & external keyboards',
                  hi: 'डेस्कटॉप और कीबोर्ड पर तेज़ी से डिज़ाइन करें',
                  bn: 'ডেস্কটপ বা কিবোর্ডে দ্রুত ডিজাইন করুন',
                })}
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 hover:bg-slate-800 rounded-lg text-slate-400 hover:text-white"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-5 space-y-2 max-h-[65vh] overflow-y-auto">
          {shortcuts.map((item, idx) => (
            <div
              key={idx}
              className="flex items-center justify-between gap-3 py-2 px-3 rounded-xl bg-slate-950/70 border border-slate-800/80 text-xs"
            >
              <span className="text-slate-300">{item.label}</span>
              <div className="flex items-center gap-1 shrink-0">
                {item.keys.map((k, kIdx) => (
                  <kbd
                    key={kIdx}
                    className="px-2 py-0.5 bg-slate-800 border border-slate-700 rounded text-[10px] font-mono font-bold text-amber-300"
                  >
                    {k}
                  </kbd>
                ))}
              </div>
            </div>
          ))}
        </div>

        <div className="flex items-center justify-between px-5 py-3.5 border-t border-slate-800 bg-slate-950/60 gap-3">
          {onResetProject ? (
            <button
              type="button"
              onClick={() => {
                onResetProject();
                onClose();
              }}
              className="text-xs text-rose-300 hover:text-rose-200 flex items-center gap-1.5 font-medium cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>
                {pickText(lang, {
                  en: 'Reset to Starter Template',
                  hi: 'नए टेम्पलेट पर रीसेट करें',
                  bn: 'শুরুতে ফিরে যান (Reset)',
                })}
              </span>
            </button>
          ) : (
            <span />
          )}
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-1.5 bg-slate-800 hover:bg-slate-700 text-white rounded-xl text-xs font-semibold cursor-pointer"
          >
            {pickText(lang, { en: 'Done', hi: 'ठीक है', bn: 'ঠিক আছে' })}
          </button>
        </div>
      </div>
    </div>
  );
};
