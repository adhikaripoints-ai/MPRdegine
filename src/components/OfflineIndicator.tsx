import React from 'react';
import { WifiOff } from 'lucide-react';
import { useOnlineStatus } from '../hooks/useOnlineStatus';
import { useLanguage, pickText } from '../i18n/LanguageContext';

export const OfflineIndicator: React.FC = () => {
  const isOnline = useOnlineStatus();
  const { lang } = useLanguage();

  if (isOnline) return null;

  return (
    <div
      role="status"
      aria-live="polite"
      className="fixed bottom-16 lg:bottom-4 left-1/2 -translate-x-1/2 z-[65] px-4 py-2 rounded-full bg-slate-900/95 border border-amber-500/50 text-amber-200 text-xs font-semibold shadow-2xl backdrop-blur-md flex items-center gap-2 whitespace-nowrap"
    >
      <WifiOff className="w-3.5 h-3.5 text-amber-400 shrink-0" />
      <span>
        {pickText(lang, {
          en: 'Offline mode — local editing active; Cloud sync resumes online.',
          hi: 'ऑफ़लाइन मोड — लोकल एडिटिंग चालू है; इंटरनेट आने पर क्लाउड सिंक होगा।',
          bn: 'অফলাইন মোড — লোকাল এডিটিং চালু আছে; নেট ফিরলে ক্লাউড সিঙ্ক হবে।',
        })}
      </span>
    </div>
  );
};
