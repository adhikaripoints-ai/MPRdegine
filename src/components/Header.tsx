import React from 'react';
import {
  Download,
  Sparkles,
  Wand2,
  LayoutTemplate,
  Home,
  Building2,
  Shield,
  Megaphone,
  QrCode,
  Crown,
  UserCheck,
  ShieldAlert,
  IdCard,
  Award,
  FolderOpen,
  MessageSquareHeart,
  FileText,
  SlidersHorizontal,
  AudioLines,
  BarChart3,
  Clock,
  Lock,
  Heart,
  Shirt,
  Clapperboard,
} from 'lucide-react';
import { DesignMode, AppLanguage } from '../types/design';
import { useLanguage, UI_TRANSLATIONS, LANGUAGE_LABELS, pickText } from '../i18n/LanguageContext';
import { useSubscription } from '../contexts/SubscriptionContext';
import { useAuth } from '../contexts/AuthContext';
import { collection, onSnapshot, query, where } from 'firebase/firestore';
import { BOOTSTRAPPED_ADMIN_EMAIL, db } from '../firebase';
import { SecurityAlertDoc } from '../types/security';
import { PWAInstallButton } from './PWAInstallButton';

interface HeaderProps {
  currentMode: DesignMode;
  onOpenDashboard: () => void;
  onOpenPhotoGen: () => void;
  onOpenBannerWizard: () => void;
  onOpenLogoWizard: () => void;
  onOpenAdWizard: () => void;
  onOpenIdCardWizard?: () => void;
  onOpenCertificateWizard?: () => void;
  onOpenSavedProjects?: () => void;
  onOpenFeedback?: () => void;
  onOpenPdfStudio?: () => void;
  onOpenPhotoStudio?: () => void;
  onOpenAudioStudio?: () => void;
  onOpenBusinessSuite?: () => void;
  onOpenDatingConnect?: () => void;
  onOpenCustomPrint?: () => void;
  onOpenCreatorStudio?: () => void;
  onOpenTemplates: () => void;
  onOpenAiCopy: () => void;
  onOpenQrGenerator?: () => void;
  onOpenExport: () => void;
}

export const Header: React.FC<HeaderProps> = ({
  currentMode,
  onOpenDashboard,
  onOpenPhotoGen,
  onOpenBannerWizard,
  onOpenLogoWizard,
  onOpenAdWizard,
  onOpenIdCardWizard,
  onOpenCertificateWizard,
  onOpenSavedProjects,
  onOpenFeedback,
  onOpenPdfStudio,
  onOpenPhotoStudio,
  onOpenAudioStudio,
  onOpenBusinessSuite,
  onOpenDatingConnect,
  onOpenCustomPrint,
  onOpenCreatorStudio,
  onOpenTemplates,
  onOpenAiCopy,
  onOpenQrGenerator,
  onOpenExport,
}) => {
  const { lang, setLang, t } = useLanguage();
  const { isPaidPro, isTrialActive, accessGateState, openPricing } = useSubscription();
  const {
    firebaseUser,
    userProfile,
    isAdmin,
    needsEmailVerification,
    needsPinRegistration,
    trialSecondsRemaining,
    openUserPanel,
    openAdminPanel,
  } = useAuth();

  const needsAction = needsEmailVerification || needsPinRegistration;
  const isBootstrappedAdmin = Boolean(
    isAdmin && firebaseUser?.emailVerified && firebaseUser.email === BOOTSTRAPPED_ADMIN_EMAIL
  );
  const [openFirestoreAlerts, setOpenFirestoreAlerts] = React.useState<SecurityAlertDoc[]>([]);
  const [openServerAlertsCount, setOpenServerAlertsCount] = React.useState(0);
  const [dismissedBannerId, setDismissedBannerId] = React.useState<string | null>(null);

  React.useEffect(() => {
    if (!isBootstrappedAdmin || !firebaseUser) {
      setOpenFirestoreAlerts([]);
      setOpenServerAlertsCount(0);
      return;
    }

    const q = query(collection(db, 'security_alerts'), where('status', '==', 'open'));
    const unsub = onSnapshot(
      q,
      (snap) => {
        setOpenFirestoreAlerts(snap.docs.map((d) => d.data() as SecurityAlertDoc));
      },
      () => {
        // Ignore transient offline errors in header badge
      }
    );

    let cancelled = false;
    const pollServerEvents = async () => {
      try {
        const token = await firebaseUser.getIdToken();
        const res = await fetch('/api/security/events', {
          headers: { Authorization: `Bearer ${token}` },
        });
        if (!res.ok || cancelled) return;
        const data = await res.json();
        const openCount = Array.isArray(data?.events)
          ? data.events.filter((e: any) => e.status === 'open').length
          : 0;
        if (!cancelled) setOpenServerAlertsCount(openCount);
      } catch {
        // Non-blocking
      }
    };

    void pollServerEvents();
    const timer = window.setInterval(pollServerEvents, 25000);

    return () => {
      cancelled = true;
      window.clearInterval(timer);
      unsub();
    };
  }, [isBootstrappedAdmin, firebaseUser]);

  const totalOpenSecurityAlerts = openFirestoreAlerts.length + openServerAlertsCount;
  const urgentAlert = openFirestoreAlerts.find(
    (a) => (a.severity === 'critical' || a.severity === 'high') && a.alertId !== dismissedBannerId
  );

  const trialMm = String(Math.floor(trialSecondsRemaining / 60)).padStart(2, '0');
  const trialSs = String(trialSecondsRemaining % 60).padStart(2, '0');
  const trialUrgent = isTrialActive && trialSecondsRemaining <= 60;
  const userShortLabel = userProfile?.displayName
    ? userProfile.displayName.split(' ')[0].slice(0, 10)
    : needsAction
    ? pickText(lang, { en: 'Verify', hi: 'वेरिफ़ाई', bn: 'ভেরিফাই' })
    : pickText(lang, { en: 'Login', hi: 'लॉगिन', bn: 'লগইন' });

  return (
    <>
    <header className="flex items-center justify-between gap-2 sm:gap-4 px-3 sm:px-6 py-2.5 sm:py-3 border-b border-slate-800 bg-slate-950/95 backdrop-blur-md sticky top-0 z-40">
      {/* Zone 1: Wordmark + Home button */}
      <div className="flex items-center gap-2 shrink-0">
        <button
          onClick={onOpenDashboard}
          className="p-1.5 hover:bg-slate-800 rounded-lg text-slate-300 hover:text-white transition-colors"
          title={t(UI_TRANSLATIONS.header.openDashboard)}
        >
          <Home className="w-4 h-4 text-amber-400" />
        </button>
        <a
          href="#"
          onClick={(e) => {
            e.preventDefault();
            onOpenDashboard();
          }}
          className="text-base sm:text-lg font-bold tracking-tight text-white whitespace-nowrap shrink-0 flex items-center gap-2 hover:opacity-90 transition-opacity"
        >
          <span className="min-w-7 px-1.5 h-7 rounded-lg bg-gradient-to-tr from-amber-500 to-rose-600 flex items-center justify-center text-[11px] font-black text-slate-950 shadow-md shadow-amber-500/20">
            {lang === 'hi' ? 'एम' : lang === 'bn' ? 'এম' : 'MPR'}
          </span>
          <span className="hidden sm:inline">
            {pickText(lang, {
              en: 'MPR Hub',
              hi: 'एमपीआर हब',
              bn: 'এমপিআর হাব',
            })}
          </span>
        </a>
      </div>

      {/* Zone 2: Navigation Links for Desktop */}
      <nav className="hidden lg:flex items-center gap-4 xl:gap-5 text-xs font-medium text-slate-400">
        <button
          onClick={onOpenPhotoGen}
          className="hover:text-white transition-colors whitespace-nowrap shrink-0 flex items-center gap-1.5"
        >
          <Sparkles className="w-3.5 h-3.5 text-amber-400" />
          <span>{t(UI_TRANSLATIONS.header.aiPhotoGen)}</span>
        </button>

        <button
          onClick={onOpenBannerWizard}
          className={`hover:text-white transition-colors whitespace-nowrap shrink-0 flex items-center gap-1.5 ${
            currentMode === 'banner' ? 'text-amber-400 font-semibold' : ''
          }`}
        >
          <Building2 className="w-3.5 h-3.5 text-rose-400" />
          <span>{t(UI_TRANSLATIONS.header.bannerMaker)}</span>
        </button>

        <button
          onClick={onOpenLogoWizard}
          className={`hover:text-white transition-colors whitespace-nowrap shrink-0 flex items-center gap-1.5 ${
            currentMode === 'logo' ? 'text-amber-400 font-semibold' : ''
          }`}
        >
          <Shield className="w-3.5 h-3.5 text-yellow-400" />
          <span>{t(UI_TRANSLATIONS.header.logoMaker)}</span>
        </button>

        <button
          onClick={onOpenAdWizard}
          className={`hover:text-white transition-colors whitespace-nowrap shrink-0 flex items-center gap-1.5 ${
            currentMode === 'advertisement' ? 'text-amber-400 font-semibold' : ''
          }`}
        >
          <Megaphone className="w-3.5 h-3.5 text-emerald-400" />
          <span>{t(UI_TRANSLATIONS.header.adMaker)}</span>
        </button>

        {onOpenIdCardWizard && (
          <button
            onClick={onOpenIdCardWizard}
            className={`hover:text-white transition-colors whitespace-nowrap shrink-0 flex items-center gap-1.5 cursor-pointer ${
              currentMode === 'icard' ? 'text-amber-400 font-semibold' : ''
            }`}
          >
            <IdCard className="w-3.5 h-3.5 text-sky-400" />
            <span>{t(UI_TRANSLATIONS.header.icardMaker)}</span>
          </button>
        )}

        {onOpenCertificateWizard && (
          <button
            onClick={onOpenCertificateWizard}
            className={`hover:text-white transition-colors whitespace-nowrap shrink-0 flex items-center gap-1.5 cursor-pointer ${
              currentMode === 'certificate' ? 'text-amber-400 font-semibold' : ''
            }`}
          >
            <Award className="w-3.5 h-3.5 text-amber-400" />
            <span>{t(UI_TRANSLATIONS.header.certMaker)}</span>
          </button>
        )}

        <button
          onClick={onOpenTemplates}
          className="hover:text-white transition-colors whitespace-nowrap shrink-0 flex items-center gap-1.5"
        >
          <LayoutTemplate className="w-3.5 h-3.5 text-slate-400" />
          <span>{t(UI_TRANSLATIONS.header.templates)}</span>
        </button>

        <button
          onClick={onOpenAiCopy}
          className="hover:text-white transition-colors whitespace-nowrap shrink-0 flex items-center gap-1.5 text-slate-300"
        >
          <Wand2 className="w-3.5 h-3.5 text-amber-400" />
          <span>{t(UI_TRANSLATIONS.header.copyAssistant)}</span>
        </button>

        {onOpenQrGenerator && (
          <button
            onClick={onOpenQrGenerator}
            className="hover:text-white transition-colors whitespace-nowrap shrink-0 flex items-center gap-1.5 text-amber-300 font-semibold"
          >
            <QrCode className="w-3.5 h-3.5 text-amber-400" />
            <span>{t(UI_TRANSLATIONS.header.qrCode)}</span>
          </button>
        )}

        {onOpenPdfStudio && (
          <button
            onClick={onOpenPdfStudio}
            className="hover:text-white transition-colors whitespace-nowrap shrink-0 flex items-center gap-1.5 text-rose-300 font-semibold cursor-pointer"
          >
            <FileText className="w-3.5 h-3.5 text-rose-400" />
            <span>
              {pickText(lang, { en: 'PDF Studio', hi: 'PDF स्टूडियो', bn: 'PDF স্টুডিও' })}
            </span>
          </button>
        )}

        {onOpenPhotoStudio && (
          <button
            onClick={onOpenPhotoStudio}
            className="hover:text-white transition-colors whitespace-nowrap shrink-0 flex items-center gap-1.5 text-sky-300 font-semibold cursor-pointer"
          >
            <SlidersHorizontal className="w-3.5 h-3.5 text-sky-400" />
            <span>
              {pickText(lang, { en: 'Photo Studio', hi: 'फ़ोटो स्टूडियो', bn: 'ফটো স্টুডিও' })}
            </span>
          </button>
        )}

        {onOpenAudioStudio && (
          <button
            onClick={onOpenAudioStudio}
            className="hover:text-white transition-colors whitespace-nowrap shrink-0 flex items-center gap-1.5 text-emerald-300 font-semibold cursor-pointer"
          >
            <AudioLines className="w-3.5 h-3.5 text-emerald-400" />
            <span>
              {pickText(lang, { en: 'Audio Studio', hi: 'ऑडियो स्टूडियो', bn: 'অডিও স্টুডিও' })}
            </span>
          </button>
        )}

        {onOpenBusinessSuite && (
          <button
            onClick={onOpenBusinessSuite}
            className="hover:text-white transition-colors whitespace-nowrap shrink-0 flex items-center gap-1.5 text-amber-300 font-semibold cursor-pointer"
          >
            <BarChart3 className="w-3.5 h-3.5 text-amber-400" />
            <span>
              {pickText(lang, { en: 'Shop Office', hi: 'शॉप ऑफिस', bn: 'শপ অফিস' })}
            </span>
          </button>
        )}

        {onOpenCustomPrint && (
          <button
            onClick={onOpenCustomPrint}
            className="hover:text-white transition-colors whitespace-nowrap shrink-0 flex items-center gap-1.5 text-amber-300 font-semibold cursor-pointer"
          >
            <Shirt className="w-3.5 h-3.5 text-amber-400" />
            <span>
              {pickText(lang, { en: 'Print Mart', hi: 'प्रिंट मार्ट', bn: 'প্রিন্ট মার্ট' })}
            </span>
          </button>
        )}

        {onOpenCreatorStudio && (
          <button
            onClick={onOpenCreatorStudio}
            className="hover:text-white transition-colors whitespace-nowrap shrink-0 flex items-center gap-1.5 text-rose-300 font-semibold cursor-pointer"
          >
            <Clapperboard className="w-3.5 h-3.5 text-rose-400" />
            <span>
              {pickText(lang, {
                en: 'YT & FB Studio',
                hi: 'YT व FB स्टूडियो',
                bn: 'YT ও FB স্টুডিও',
              })}
            </span>
          </button>
        )}

        {onOpenDatingConnect && (
          <button
            onClick={onOpenDatingConnect}
            className="hover:text-white transition-colors whitespace-nowrap shrink-0 flex items-center gap-1.5 text-rose-300 font-semibold cursor-pointer"
          >
            <Heart className="w-3.5 h-3.5 text-rose-400" />
            <span>
              {pickText(lang, { en: 'Dating & Chat', hi: 'डेटिंग व चैट', bn: 'ডেটিং ও চ্যাট' })}
            </span>
          </button>
        )}
      </nav>

      {/* Zone 3: Trilingual Language Switcher + Primary Export Action */}
      <div className="flex items-center gap-2 shrink-0">
        {/* Global Language Switcher: English / Hindi / Bengali */}
        <div
          className="flex items-center gap-0.5 p-0.5 bg-slate-900 border border-slate-800 rounded-xl"
          role="group"
          aria-label="Language Selector"
        >
          {(['en', 'hi', 'bn'] as AppLanguage[]).map((code) => (
            <button
              key={code}
              type="button"
              onClick={() => setLang(code)}
              title={LANGUAGE_LABELS[code].native}
              className={`px-2 py-1 rounded-lg text-[11px] font-bold transition-all cursor-pointer whitespace-nowrap ${
                lang === code
                  ? 'bg-amber-400 text-slate-950 shadow-sm'
                  : 'text-slate-400 hover:text-white'
              }`}
            >
              {LANGUAGE_LABELS[code].short}
            </button>
          ))}
        </div>

        <PWAInstallButton variant="header" />

        {onOpenSavedProjects && (
          <button
            type="button"
            onClick={onOpenSavedProjects}
            className="px-2.5 sm:px-3 py-1.5 text-xs font-bold rounded-xl transition-all whitespace-nowrap shrink-0 flex items-center gap-1.5 cursor-pointer bg-slate-900 border border-slate-700 text-slate-200 hover:border-amber-400 hover:text-amber-300"
            title={t(UI_TRANSLATIONS.header.myDesigns)}
          >
            <FolderOpen className="w-3.5 h-3.5 text-amber-400" />
            <span className="hidden xl:inline">{t(UI_TRANSLATIONS.header.myDesigns)}</span>
          </button>
        )}

        {onOpenFeedback && (
          <button
            type="button"
            onClick={onOpenFeedback}
            className="px-2.5 py-1.5 text-xs font-bold rounded-xl transition-all whitespace-nowrap shrink-0 flex items-center gap-1.5 cursor-pointer bg-slate-900 border border-slate-700 text-slate-200 hover:border-amber-400 hover:text-amber-300"
            title={pickText(lang, {
              en: 'Studio Feedback & Replies',
              hi: 'स्टूडियो फ़ीडबैक',
              bn: 'স্টুডিও ফিডব্যাক',
            })}
          >
            <MessageSquareHeart className="w-3.5 h-3.5 text-amber-400" />
            <span className="hidden 2xl:inline">
              {pickText(lang, { en: 'Feedback', hi: 'फ़ीडबैक', bn: 'ফিডব্যাক' })}
            </span>
          </button>
        )}

        {isAdmin && (
          <button
            type="button"
            onClick={openAdminPanel}
            className="relative px-2.5 sm:px-3 py-1.5 text-xs font-bold rounded-xl transition-all whitespace-nowrap shrink-0 flex items-center gap-1.5 cursor-pointer bg-rose-500/15 border border-rose-500/40 text-rose-300 hover:bg-rose-500/25"
            title="Admin Control Panel, Wallet & Security Shield"
          >
            <ShieldAlert className={`w-3.5 h-3.5 text-rose-400 ${totalOpenSecurityAlerts > 0 ? 'animate-pulse' : ''}`} />
            <span className="hidden sm:inline">Admin</span>
            {totalOpenSecurityAlerts > 0 && (
              <span className="px-1.5 py-0.2 rounded-full bg-rose-500 text-white text-[10px] font-black leading-4 tabular-nums">
                {totalOpenSecurityAlerts > 99 ? '99+' : totalOpenSecurityAlerts}
              </span>
            )}
          </button>
        )}

        <button
          type="button"
          onClick={openUserPanel}
          className={`relative px-2.5 sm:px-3 py-1.5 text-xs font-bold rounded-xl transition-all whitespace-nowrap shrink-0 flex items-center gap-1.5 cursor-pointer border ${
            firebaseUser && userProfile
              ? 'bg-slate-900 border-emerald-500/40 text-emerald-300 hover:bg-slate-800'
              : 'bg-slate-900 border-slate-700 text-slate-200 hover:border-amber-500/50'
          }`}
          title="User Panel (Verified Email + PIN)"
        >
          <UserCheck className="w-3.5 h-3.5 text-amber-400" />
          <span className="hidden sm:inline">{userShortLabel}</span>
          {needsAction && (
            <span className="w-2 h-2 rounded-full bg-amber-400 animate-pulse" />
          )}
        </button>

        <button
          type="button"
          onClick={() => openPricing()}
          className={`px-2.5 sm:px-3 py-1.5 text-xs font-bold rounded-xl transition-all whitespace-nowrap shrink-0 flex items-center gap-1.5 cursor-pointer border tabular-nums ${
            isAdmin
              ? 'bg-rose-500/15 border-rose-500/40 text-rose-200 hover:bg-rose-500/25'
              : isPaidPro
              ? 'bg-emerald-500/15 border-emerald-500/40 text-emerald-300 hover:bg-emerald-500/25'
              : isTrialActive
              ? trialUrgent
                ? 'bg-rose-500/20 border-rose-500/60 text-rose-200 animate-pulse'
                : 'bg-sky-500/15 border-sky-500/40 text-sky-200 hover:bg-sky-500/25'
              : accessGateState === 'subscription_required'
              ? 'bg-rose-500/20 border-rose-500/50 text-rose-200 hover:bg-rose-500/30'
              : 'bg-slate-900 border-amber-500/40 text-amber-300 hover:bg-amber-500/15'
          }`}
          title={
            isTrialActive
              ? `5-Minute Free Trial: ${trialMm}:${trialSs} remaining`
              : pickText(lang, {
                  en: 'MPR Hub Pro',
                  hi: 'एमपीआर हब प्रो',
                  bn: 'এমপিআর হাব Pro',
                })
          }
        >
          {isTrialActive ? (
            <Clock className={`w-3.5 h-3.5 ${trialUrgent ? 'text-rose-400' : 'text-sky-400'}`} />
          ) : accessGateState === 'subscription_required' ? (
            <Lock className="w-3.5 h-3.5 text-rose-400" />
          ) : (
            <Crown className="w-3.5 h-3.5 text-amber-400" />
          )}
          <span className="hidden xs:inline sm:inline">
            {isAdmin
              ? 'ADMIN'
              : isPaidPro
              ? 'PRO'
              : isTrialActive
              ? `${trialMm}:${trialSs}`
              : accessGateState === 'subscription_required'
              ? pickText(lang, { en: 'Subscribe', hi: 'सब्सक्राइब', bn: 'সাবস্ক্রাইব' })
              : pickText(lang, { en: 'Go Pro', hi: 'प्रो बनें', bn: 'Pro' })}
          </span>
        </button>

        <button
          onClick={onOpenExport}
          className="px-3 sm:px-4 py-1.5 text-xs font-semibold text-slate-950 bg-gradient-to-r from-amber-400 to-amber-500 hover:from-amber-300 hover:to-amber-400 rounded-xl transition-all shadow-md shadow-amber-500/20 whitespace-nowrap shrink-0 flex items-center gap-1.5 cursor-pointer"
        >
          <Download className="w-3.5 h-3.5 text-slate-950" />
          <span>{t(UI_TRANSLATIONS.header.exportBtn)}</span>
        </button>
      </div>
    </header>
    {isAdmin && urgentAlert && (
      <div className="fixed bottom-4 right-4 z-50 max-w-sm p-3.5 rounded-2xl bg-slate-950/95 border border-rose-500/60 shadow-2xl shadow-rose-950/50 backdrop-blur-md text-xs space-y-2">
        <div className="flex items-start justify-between gap-2">
          <div className="flex items-center gap-2 text-rose-300 font-extrabold">
            <ShieldAlert className="w-4 h-4 text-rose-400 animate-pulse shrink-0" />
            <span>
              {pickText(lang, {
                en: 'Security Shield Alert',
                hi: 'सिक्योरिटी शील्ड अलर्ट',
                bn: 'সিকিউরিটি শিল্ড অ্যালার্ট',
              })}
            </span>
          </div>
          <button
            type="button"
            onClick={() => setDismissedBannerId(urgentAlert.alertId)}
            className="text-slate-400 hover:text-white text-[11px] font-bold px-1.5 cursor-pointer"
          >
            ✕
          </button>
        </div>
        <div className="font-bold text-white">{urgentAlert.title}</div>
        <div className="text-[11px] text-slate-300 line-clamp-2">{urgentAlert.detail}</div>
        <div className="flex items-center justify-between gap-2 pt-1">
          <span className="text-[10px] font-mono text-rose-300 truncate">
            {urgentAlert.actorEmail || urgentAlert.actorUid}
          </span>
          <button
            type="button"
            onClick={() => {
              setDismissedBannerId(urgentAlert.alertId);
              openAdminPanel();
            }}
            className="px-2.5 py-1 rounded-lg bg-rose-500 hover:bg-rose-400 text-white font-bold text-[11px] whitespace-nowrap cursor-pointer"
          >
            {pickText(lang, {
              en: 'Inspect Alert',
              hi: 'अलर्ट देखें',
              bn: 'অ্যালার্ট দেখুন',
            })}
          </button>
        </div>
      </div>
    )}
    </>
  );
};
