import React from 'react';
import {
  X,
  Sparkles,
  Building2,
  Shield,
  Megaphone,
  LayoutTemplate,
  ArrowRight,
  CheckCircle2,
  QrCode,
  Crown,
  IdCard,
  Award,
  FolderOpen,
  MessageSquareHeart,
  FileText,
  SlidersHorizontal,
  AudioLines,
  BarChart3,
} from 'lucide-react';
import { useLanguage, UI_TRANSLATIONS, pickText } from '../i18n/LanguageContext';
import { useSubscription } from '../contexts/SubscriptionContext';
import { useAuth } from '../contexts/AuthContext';

interface HomeDashboardModalProps {
  isOpen: boolean;
  onClose: () => void;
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
  onOpenTemplates: () => void;
  onOpenQrCode?: () => void;
}

export const HomeDashboardModal: React.FC<HomeDashboardModalProps> = ({
  isOpen,
  onClose,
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
  onOpenTemplates,
  onOpenQrCode,
}) => {
  const { lang, setLang, t } = useLanguage();
  const { isPaidPro, isTrialActive, openPricing } = useSubscription();
  const { isAdmin, trialSecondsRemaining } = useAuth();

  if (!isOpen) return null;

  const badgeChar = lang === 'hi' ? 'भा' : lang === 'bn' ? 'ভা' : 'BD';

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-6 bg-black/85 backdrop-blur-md animate-in fade-in duration-200">
      <div className="bg-slate-900 border border-slate-800 rounded-3xl w-full max-w-3xl max-h-[92vh] flex flex-col shadow-2xl overflow-hidden">
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-slate-800 bg-slate-950/70 gap-3">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-xl bg-gradient-to-tr from-amber-500 to-rose-600 flex items-center justify-center text-sm font-black text-slate-950 shadow-md shadow-amber-500/20 shrink-0">
              {badgeChar}
            </div>
            <div>
              <h1 className="text-base font-bold text-white flex items-center gap-2 flex-wrap">
                <span>Bharat Design Studio</span>
                <span className="text-[10px] font-semibold text-amber-300 bg-amber-400/10 border border-amber-400/20 px-2 py-0.5 rounded-full">
                  EN • हिन्दी • বাংলা
                </span>
              </h1>
              <p className="text-xs text-slate-400">
                {t(UI_TRANSLATIONS.dashboard.subtitle)}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <div className="hidden sm:flex items-center bg-slate-950 border border-slate-800 rounded-xl p-0.5">
              {(['en', 'hi', 'bn'] as const).map((code) => (
                <button
                  key={code}
                  type="button"
                  onClick={() => setLang(code)}
                  className={`px-2 py-1 text-[11px] font-bold rounded-lg transition-colors cursor-pointer ${
                    lang === code
                      ? 'bg-amber-500 text-slate-950'
                      : 'text-slate-400 hover:text-white'
                  }`}
                >
                  {code === 'en' ? 'EN' : code === 'hi' ? 'हिन्दी' : 'বাংলা'}
                </button>
              ))}
            </div>
            <button
              onClick={onClose}
              className="p-2 hover:bg-slate-800 rounded-xl text-slate-400 hover:text-white transition-colors"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Dashboard Content */}
        <div className="p-6 overflow-y-auto space-y-6 flex-1">
          {/* Welcome Banner */}
          <div className="p-4 sm:p-5 bg-gradient-to-r from-amber-500/15 via-rose-500/10 to-transparent border border-amber-500/30 rounded-2xl relative overflow-hidden">
            <div className="max-w-xl space-y-1.5 z-10 relative">
              <span className="text-xs font-bold text-amber-400 uppercase tracking-wider">
                {pickText(lang, {
                  en: 'Welcome to Bharat Design · नमस्ते · স্বাগতম',
                  hi: 'भारत डिज़ाइन में आपका स्वागत है · Welcome · স্বাগতম',
                  bn: 'ভারত ডিজাইনে স্বাগতম · नमस्ते · Welcome',
                })}
              </span>
              <h2 className="text-lg sm:text-xl font-extrabold text-white">
                {pickText(lang, {
                  en: 'Create Business Banners, Logos & Ads in Seconds',
                  hi: 'अपने व्यापार के बैनर, लोगो और विज्ञापन मिनटों में बनाएँ',
                  bn: 'আপনার ব্যবসার ব্যানার, লোগো ও বিজ্ঞাপন তৈরি করুন নিমিষেই',
                })}
              </h2>
              <p className="text-xs text-slate-300 leading-relaxed">
                {pickText(lang, {
                  en: 'Generate real AI backdrops with Bharat AI Studio. Keep business names, prices, and Hindi/Bengali/English text in 100% editable vector layers.',
                  hi: 'भारत AI स्टूडियो से असली AI बैकग्राउंड बनाएँ। व्यापार का नाम, कीमत, और हिन्दी/বাংলা/English टेक्स्ट 100% एडिटेबल लेयर्स में सुरक्षित रखें।',
                  bn: 'ভারত AI স্টুডিও দিয়ে আসল AI ছবি তৈরি করুন। ব্যবসার নাম, দাম এবং বাংলা/हिन्दी/English লেখা ১০০% এডিটেবল ভেক্টর লেয়ারে রাখুন।',
                })}
              </p>
            </div>
          </div>

          {/* 4 Core Creator Cards */}
          <div className="space-y-2">
            <div className="text-xs font-bold text-slate-400 uppercase tracking-wider">
              {t(UI_TRANSLATIONS.dashboard.sectionTitle)}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
              {/* Card 1: Photo Generator */}
              <div
                onClick={() => {
                  onClose();
                  onOpenPhotoGen();
                }}
                className="group p-4 bg-slate-950 border border-slate-800 hover:border-amber-500/60 rounded-2xl transition-all cursor-pointer hover:shadow-xl hover:shadow-amber-500/5 flex flex-col justify-between"
              >
                <div className="space-y-2">
                  <div className="w-10 h-10 rounded-xl bg-amber-500/10 border border-amber-500/30 flex items-center justify-center group-hover:scale-105 transition-transform">
                    <Sparkles className="w-5 h-5 text-amber-400" />
                  </div>
                  <div>
                    <h3 className="text-sm font-bold text-white group-hover:text-amber-400 transition-colors flex items-center justify-between">
                      <span>{t(UI_TRANSLATIONS.dashboard.photoTitle)}</span>
                      <ArrowRight className="w-4 h-4 text-slate-500 group-hover:text-amber-400 transition-colors" />
                    </h3>
                    <p className="text-xs text-slate-400 mt-1 leading-relaxed">
                      {t(UI_TRANSLATIONS.dashboard.photoDesc)}
                    </p>
                  </div>
                </div>
                <div className="mt-3 pt-2.5 border-t border-slate-800/80 flex items-center justify-between text-[11px] text-slate-500">
                  <span className="text-emerald-400 font-medium">Free Open-Source</span>
                  <span>1:1, 16:9, 9:16</span>
                </div>
              </div>

              {/* Card 2: Banner Maker */}
              <div
                onClick={() => {
                  onClose();
                  onOpenBannerWizard();
                }}
                className="group p-4 bg-slate-950 border border-slate-800 hover:border-amber-500/60 rounded-2xl transition-all cursor-pointer hover:shadow-xl hover:shadow-amber-500/5 flex flex-col justify-between"
              >
                <div className="space-y-2">
                  <div className="w-10 h-10 rounded-xl bg-rose-500/10 border border-rose-500/30 flex items-center justify-center group-hover:scale-105 transition-transform">
                    <Building2 className="w-5 h-5 text-rose-400" />
                  </div>
                  <div>
                    <h3 className="text-sm font-bold text-white group-hover:text-rose-400 transition-colors flex items-center justify-between">
                      <span>{t(UI_TRANSLATIONS.dashboard.bannerTitle)}</span>
                      <ArrowRight className="w-4 h-4 text-slate-500 group-hover:text-rose-400 transition-colors" />
                    </h3>
                    <p className="text-xs text-slate-400 mt-1 leading-relaxed">
                      {t(UI_TRANSLATIONS.dashboard.bannerDesc)}
                    </p>
                  </div>
                </div>
                <div className="mt-3 pt-2.5 border-t border-slate-800/80 flex items-center justify-between text-[11px] text-slate-500">
                  <span className="text-amber-300 font-medium">Shop Flex · FB Cover</span>
                  <span>EN • हिन्दी • বাংলা</span>
                </div>
              </div>

              {/* Card 3: Logo Maker */}
              <div
                onClick={() => {
                  onClose();
                  onOpenLogoWizard();
                }}
                className="group p-4 bg-slate-950 border border-slate-800 hover:border-amber-500/60 rounded-2xl transition-all cursor-pointer hover:shadow-xl hover:shadow-amber-500/5 flex flex-col justify-between"
              >
                <div className="space-y-2">
                  <div className="w-10 h-10 rounded-xl bg-yellow-500/10 border border-yellow-500/30 flex items-center justify-center group-hover:scale-105 transition-transform">
                    <Shield className="w-5 h-5 text-yellow-400" />
                  </div>
                  <div>
                    <h3 className="text-sm font-bold text-white group-hover:text-yellow-400 transition-colors flex items-center justify-between">
                      <span>{t(UI_TRANSLATIONS.dashboard.logoTitle)}</span>
                      <ArrowRight className="w-4 h-4 text-slate-500 group-hover:text-yellow-400 transition-colors" />
                    </h3>
                    <p className="text-xs text-slate-400 mt-1 leading-relaxed">
                      {t(UI_TRANSLATIONS.dashboard.logoDesc)}
                    </p>
                  </div>
                </div>
                <div className="mt-3 pt-2.5 border-t border-slate-800/80 flex items-center justify-between text-[11px] text-slate-500">
                  <span className="text-yellow-300 font-medium">Pure Vector SVG</span>
                  <span>PNG, PDF & SVG Export</span>
                </div>
              </div>

              {/* Card 4: Advertisement Maker */}
              <div
                onClick={() => {
                  onClose();
                  onOpenAdWizard();
                }}
                className="group p-4 bg-slate-950 border border-slate-800 hover:border-amber-500/60 rounded-2xl transition-all cursor-pointer hover:shadow-xl hover:shadow-amber-500/5 flex flex-col justify-between"
              >
                <div className="space-y-2">
                  <div className="w-10 h-10 rounded-xl bg-emerald-500/10 border border-emerald-500/30 flex items-center justify-center group-hover:scale-105 transition-transform">
                    <Megaphone className="w-5 h-5 text-emerald-400" />
                  </div>
                  <div>
                    <h3 className="text-sm font-bold text-white group-hover:text-emerald-400 transition-colors flex items-center justify-between">
                      <span>{t(UI_TRANSLATIONS.dashboard.adTitle)}</span>
                      <ArrowRight className="w-4 h-4 text-slate-500 group-hover:text-emerald-400 transition-colors" />
                    </h3>
                    <p className="text-xs text-slate-400 mt-1 leading-relaxed">
                      {t(UI_TRANSLATIONS.dashboard.adDesc)}
                    </p>
                  </div>
                </div>
                <div className="mt-3 pt-2.5 border-t border-slate-800/80 flex items-center justify-between text-[11px] text-slate-500">
                  <span className="text-emerald-400 font-medium">Instagram & WhatsApp</span>
                  <span>Flyers & Pamphlets</span>
                </div>
              </div>

              {/* Card 5: ID Card, Badge & ATM Visiting Card Studio */}
              {onOpenIdCardWizard && (
                <div
                  onClick={() => {
                    onClose();
                    onOpenIdCardWizard();
                  }}
                  className="group p-4 bg-gradient-to-r from-sky-500/10 via-slate-950 to-amber-500/10 border border-sky-500/40 hover:border-sky-400 rounded-2xl transition-all cursor-pointer hover:shadow-xl hover:shadow-sky-500/10 flex flex-col justify-between"
                >
                  <div className="space-y-2">
                    <div className="w-10 h-10 rounded-xl bg-sky-500/15 border border-sky-500/40 flex items-center justify-center group-hover:scale-105 transition-transform">
                      <IdCard className="w-5 h-5 text-sky-400" />
                    </div>
                    <div>
                      <h3 className="text-sm font-bold text-white group-hover:text-sky-300 transition-colors flex items-center justify-between gap-2">
                        <span>{t(UI_TRANSLATIONS.dashboard.icardTitle)}</span>
                        <ArrowRight className="w-4 h-4 text-slate-500 group-hover:text-sky-400 transition-colors shrink-0" />
                      </h3>
                      <p className="text-xs text-slate-400 mt-1 leading-relaxed">
                        {t(UI_TRANSLATIONS.dashboard.icardDesc)}
                      </p>
                    </div>
                  </div>
                  <div className="mt-3 pt-2.5 border-t border-slate-800/80 flex items-center justify-between text-[11px] text-slate-400">
                    <span className="text-sky-300 font-medium">ID · VIP Badge · ATM Card</span>
                    <span>CR80 Print Ready</span>
                  </div>
                </div>
              )}

              {/* Card 6: Certificate & Invitation Card Studio */}
              {onOpenCertificateWizard && (
                <div
                  onClick={() => {
                    onClose();
                    onOpenCertificateWizard();
                  }}
                  className="group p-4 bg-gradient-to-r from-amber-500/10 via-slate-950 to-rose-500/10 border border-amber-500/40 hover:border-amber-400 rounded-2xl transition-all cursor-pointer hover:shadow-xl hover:shadow-amber-500/10 flex flex-col justify-between"
                >
                  <div className="space-y-2">
                    <div className="w-10 h-10 rounded-xl bg-amber-500/15 border border-amber-500/40 flex items-center justify-center group-hover:scale-105 transition-transform">
                      <Award className="w-5 h-5 text-amber-400" />
                    </div>
                    <div>
                      <h3 className="text-sm font-bold text-white group-hover:text-amber-300 transition-colors flex items-center justify-between gap-2">
                        <span>{t(UI_TRANSLATIONS.dashboard.certTitle)}</span>
                        <ArrowRight className="w-4 h-4 text-slate-500 group-hover:text-amber-400 transition-colors shrink-0" />
                      </h3>
                      <p className="text-xs text-slate-400 mt-1 leading-relaxed">
                        {t(UI_TRANSLATIONS.dashboard.certDesc)}
                      </p>
                    </div>
                  </div>
                  <div className="mt-3 pt-2.5 border-t border-slate-800/80 flex items-center justify-between text-[11px] text-slate-400">
                    <span className="text-amber-300 font-medium">A4 Certs · Wedding · Puja</span>
                    <span>Vector & QR</span>
                  </div>
                </div>
              )}
            </div>
          </div>

          {/* Quick Feature: UPI & WhatsApp QR Code Creator */}
          {onOpenQrCode && (
            <div
              onClick={() => {
                onClose();
                onOpenQrCode();
              }}
              className="p-4 bg-gradient-to-r from-amber-500/10 via-rose-500/10 to-emerald-500/10 border border-amber-500/30 hover:border-amber-400 rounded-2xl transition-all cursor-pointer flex items-center justify-between group shadow-sm"
            >
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl bg-amber-400/20 border border-amber-400/30 flex items-center justify-center text-amber-300 shrink-0">
                  <QrCode className="w-5 h-5" />
                </div>
                <div>
                  <h4 className="text-sm font-bold text-white group-hover:text-amber-300 transition-colors flex items-center gap-2 flex-wrap">
                    <span>{t(UI_TRANSLATIONS.dashboard.qrTitle)}</span>
                    <span className="text-[10px] font-bold px-1.5 py-0.5 rounded bg-emerald-500/20 text-emerald-400 border border-emerald-500/30">
                      100% Free & Vector
                    </span>
                  </h4>
                  <p className="text-xs text-slate-400">
                    {t(UI_TRANSLATIONS.dashboard.qrDesc)}
                  </p>
                </div>
              </div>
              <ArrowRight className="w-4 h-4 text-slate-500 group-hover:text-amber-400 transition-colors shrink-0 ml-2" />
            </div>
          )}

          {/* Quick Feature: Bharat PDF Studio (Create, Edit, Merge & Sign) */}
          {onOpenPdfStudio && (
            <div
              onClick={() => {
                onClose();
                onOpenPdfStudio();
              }}
              className="p-4 bg-gradient-to-r from-rose-500/10 via-slate-950 to-amber-500/10 border border-rose-500/35 hover:border-rose-400 rounded-2xl transition-all cursor-pointer flex items-center justify-between group shadow-sm"
            >
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl bg-rose-500/20 border border-rose-500/35 flex items-center justify-center text-rose-300 shrink-0">
                  <FileText className="w-5 h-5" />
                </div>
                <div>
                  <h4 className="text-sm font-bold text-white group-hover:text-rose-300 transition-colors">
                    {pickText(lang, {
                      en: 'Bharat PDF Studio — Create, Edit, Merge & Sign',
                      hi: 'भारत PDF स्टूडियो — बनाएँ, संपादित करें, मर्ज व हस्ताक्षर करें',
                      bn: 'ভারত PDF স্টুডিও — তৈরি, এডিট, মার্জ ও স্বাক্ষর',
                    })}
                  </h4>
                  <p className="text-xs text-slate-400">
                    {pickText(lang, {
                      en: 'Convert canvas or photos to PDF, reorder/rotate/watermark pages, merge multiple PDFs & apply e-signatures.',
                      hi: 'कैनवास या फ़ोटो से PDF बनाएँ, पेज बदलें/घुमाएँ, PDF मर्ज करें व डिजिटल हस्ताक्षर जोड़ें।',
                      bn: 'ক্যানভাস বা ছবি থেকে PDF তৈরি, পেজ এডিট, একাধিক PDF মার্জ ও ডিজিটাল স্বাক্ষর করুন।',
                    })}
                  </p>
                </div>
              </div>
              <ArrowRight className="w-4 h-4 text-slate-500 group-hover:text-rose-400 transition-colors shrink-0 ml-2" />
            </div>
          )}

          {/* Quick Feature: Bharat Photo Studio Editor */}
          {onOpenPhotoStudio && (
            <div
              onClick={() => {
                onClose();
                onOpenPhotoStudio();
              }}
              className="p-4 bg-gradient-to-r from-sky-500/10 via-slate-950 to-amber-500/10 border border-sky-500/35 hover:border-sky-400 rounded-2xl transition-all cursor-pointer flex items-center justify-between group shadow-sm"
            >
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl bg-sky-500/20 border border-sky-500/35 flex items-center justify-center text-sky-300 shrink-0">
                  <SlidersHorizontal className="w-5 h-5" />
                </div>
                <div>
                  <h4 className="text-sm font-bold text-white group-hover:text-sky-300 transition-colors">
                    {pickText(lang, {
                      en: 'Bharat Photo Studio — Pro Color, Filters, Crop & Retouch',
                      hi: 'भारत फ़ोटो स्टूडियो — कलर ग्रेडिंग, फ़िल्टर, क्रॉप व रोटेट',
                      bn: 'ভারত ফটো স্টুডিও — প্রো কালার, ফিল্টার, ক্রপ ও এডিট',
                    })}
                  </h4>
                  <p className="text-xs text-slate-400">
                    {pickText(lang, {
                      en: 'Adjust Exposure, Brightness, Contrast, Saturation, Warmth, Vignette, Filters, Crop & send straight to canvas.',
                      hi: 'ब्राइटनेस, कंट्रास्ट, सैचुरेशन, वॉर्मथ, विग्नेट, फ़िल्टर, क्रॉप और फ़ुल HD डाउनलोड करें।',
                      bn: 'ব্রাইটনেস, কনট্রাস্ট, স্যাচুরেশন, ওয়ার্মথ, ভিগনেট, ফিল্টার ও ক্রপ করে সরাসরি ডাউনলোড বা ক্যানভাসে নিন।',
                    })}
                  </p>
                </div>
              </div>
              <ArrowRight className="w-4 h-4 text-slate-500 group-hover:text-sky-400 transition-colors shrink-0 ml-2" />
            </div>
          )}

          {/* Quick Feature: Bharat Audio Studio */}
          {onOpenAudioStudio && (
            <div
              onClick={() => {
                onClose();
                onOpenAudioStudio();
              }}
              className="p-4 bg-gradient-to-r from-emerald-500/10 via-slate-950 to-teal-500/10 border border-emerald-500/35 hover:border-emerald-400 rounded-2xl transition-all cursor-pointer flex items-center justify-between group shadow-sm"
            >
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl bg-emerald-500/20 border border-emerald-500/35 flex items-center justify-center text-emerald-300 shrink-0">
                  <AudioLines className="w-5 h-5" />
                </div>
                <div>
                  <h4 className="text-sm font-bold text-white group-hover:text-emerald-300 transition-colors">
                    {pickText(lang, {
                      en: 'Bharat Audio Studio — Voice Record, Noise Removal & Edit',
                      hi: 'भारत ऑडियो स्टूडियो — वॉइस रिकॉर्ड, नॉइज़ रिमूवल व एडिट',
                      bn: 'ভারত অডিও স্টুডিও — ভয়েস রেকর্ড, নয়েজ রিমুভ ও এডিট',
                    })}
                  </h4>
                  <p className="text-xs text-slate-400">
                    {pickText(lang, {
                      en: 'Record mic audio, cut fan & background hiss, trim clips, apply Bass/Treble EQ & export clean WAV.',
                      hi: 'माइक से रिकॉर्ड करें, बैकग्राउंड शोर हटाएँ, ट्रिम करें और साफ़ WAV डाउनलोड करें।',
                      bn: 'মাইক দিয়ে ভয়েস রেকর্ড, ব্যাকগ্রাউন্ড নয়েজ রিমুভ, ট্রিম, EQ ও ক্লিন WAV ডাউনলোড করুন।',
                    })}
                  </p>
                </div>
              </div>
              <ArrowRight className="w-4 h-4 text-slate-500 group-hover:text-emerald-400 transition-colors shrink-0 ml-2" />
            </div>
          )}

          {/* Quick Feature: Bharat Business & Shop Office Suite */}
          {onOpenBusinessSuite && (
            <div
              onClick={() => {
                onClose();
                onOpenBusinessSuite();
              }}
              className="p-4 bg-gradient-to-r from-amber-500/10 via-slate-950 to-emerald-500/10 border border-amber-500/35 hover:border-amber-400 rounded-2xl transition-all cursor-pointer flex items-center justify-between group shadow-sm"
            >
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl bg-amber-500/20 border border-amber-500/35 flex items-center justify-center text-amber-300 shrink-0">
                  <BarChart3 className="w-5 h-5" />
                </div>
                <div>
                  <h4 className="text-sm font-bold text-white group-hover:text-amber-300 transition-colors">
                    {pickText(lang, {
                      en: 'Shop Office Suite — Analytics Board, GST Billing & Stock',
                      hi: 'शॉप ऑफिस सूट — डेटा बोर्ड, GST बिलिंग, स्टॉक व खाता',
                      bn: 'শপ অফিস স্যুট — ডেটা অ্যানালিটিক্স, GST বিল, স্টক ও খাতা',
                    })}
                  </h4>
                  <p className="text-xs text-slate-400">
                    {pickText(lang, {
                      en: 'Track daily sales & expenses with charts, export CSV/PDF, build GST invoices with UPI QR, manage Stock/Khata & Price Tags.',
                      hi: 'दैनिक बिक्री चार्ट, CSV/PDF रिपोर्ट, UPI QR सहित GST बिल, स्टॉक/खाता व प्राइस टैग बनाएँ।',
                      bn: 'দৈনিক বিক্রি-খরচের চার্ট, CSV/PDF রিপোর্ট, UPI QR-সহ GST বিল, স্টক/খাতা ও প্রাইস ট্যাগ তৈরি করুন।',
                    })}
                  </p>
                </div>
              </div>
              <ArrowRight className="w-4 h-4 text-slate-500 group-hover:text-amber-400 transition-colors shrink-0 ml-2" />
            </div>
          )}

          {/* Bharat Design Pro Subscription Card */}
          <div
            onClick={() => {
              onClose();
              openPricing();
            }}
            className="p-4 bg-gradient-to-r from-amber-500/15 via-slate-950 to-rose-500/10 border border-amber-500/40 hover:border-amber-400 rounded-2xl transition-all cursor-pointer flex items-center justify-between group shadow-sm"
          >
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-gradient-to-tr from-amber-400 to-rose-500 flex items-center justify-center text-slate-950 shrink-0 shadow-md shadow-amber-500/20">
                <Crown className="w-5 h-5" />
              </div>
              <div>
                <h4 className="text-sm font-bold text-white group-hover:text-amber-300 transition-colors flex items-center gap-2 flex-wrap">
                  <span>
                    {isAdmin
                      ? pickText(lang, {
                          en: 'Admin Unlimited Studio Access',
                          hi: 'एडमिन अनलिमिटेड स्टूडियो एक्सेस',
                          bn: 'অ্যাডমিন আনলিমিটেড স্টুডিও অ্যাক্সেস',
                        })
                      : isPaidPro
                      ? pickText(lang, {
                          en: 'Bharat Design Pro Active',
                          hi: 'भारत डिज़ाइन प्रो सक्रिय',
                          bn: 'Bharat Design Pro চালু আছে',
                        })
                      : isTrialActive
                      ? pickText(lang, {
                          en: `5-Min Trial Active (${String(Math.floor(trialSecondsRemaining / 60)).padStart(2, '0')}:${String(trialSecondsRemaining % 60).padStart(2, '0')} left)`,
                          hi: `5 मिनट ट्रायल सक्रिय (${String(Math.floor(trialSecondsRemaining / 60)).padStart(2, '0')}:${String(trialSecondsRemaining % 60).padStart(2, '0')} शेष)`,
                          bn: `৫ মিনিট ট্রায়াল চালু (${String(Math.floor(trialSecondsRemaining / 60)).padStart(2, '0')}:${String(trialSecondsRemaining % 60).padStart(2, '0')} বাকি)`,
                        })
                      : pickText(lang, {
                          en: 'Upgrade to Bharat Design Pro',
                          hi: 'भारत डिज़ाइन प्रो में अपग्रेड करें',
                          bn: 'Bharat Design Pro-তে আপগ্রেড করুন',
                        })}
                  </span>
                  <span className="text-[10px] font-bold px-1.5 py-0.5 rounded bg-amber-500/20 text-amber-300 border border-amber-500/30">
                    {isAdmin ? 'ADMIN' : isPaidPro ? 'PRO' : isTrialActive ? 'TRIAL' : '₹99/mo · Razorpay'}
                  </span>
                </h4>
                <p className="text-xs text-slate-400">
                  {pickText(lang, {
                    en: 'Unlock 2x HD & 3x Ultra-HD flex print exports via UPI, Cards & NetBanking',
                    hi: 'UPI, कार्ड और नेटबैंकिंग से 2x HD और 3x अल्ट्रा-HD प्रिंट एक्सपोर्ट पाएं',
                    bn: 'UPI, কার্ড ও নেটব্যাংকিং-এর মাধ্যমে 2x HD ও 3x Ultra-HD প্রিন্ট আনলক করুন',
                  })}
                </p>
              </div>
            </div>
            <ArrowRight className="w-4 h-4 text-slate-500 group-hover:text-amber-400 transition-colors shrink-0 ml-2" />
          </div>

          {/* Offline & Free Guarantee Notice */}
          <div className="p-4 bg-slate-950 border border-slate-800 rounded-2xl flex items-start gap-3">
            <CheckCircle2 className="w-5 h-5 text-emerald-400 shrink-0 mt-0.5" />
            <div className="space-y-0.5 text-xs">
              <span className="font-bold text-slate-200 block">
                {t(UI_TRANSLATIONS.dashboard.freeTitle)}
              </span>
              <p className="text-slate-400 leading-relaxed text-[11px]">
                {t(UI_TRANSLATIONS.dashboard.freeDesc)}
              </p>
            </div>
          </div>
        </div>

        {/* Footer */}
        <div className="flex flex-wrap items-center justify-between px-6 py-4 border-t border-slate-800 bg-slate-950/70 gap-3">
          <div className="flex items-center gap-4">
            <button
              onClick={() => {
                onClose();
                onOpenTemplates();
              }}
              className="text-xs text-amber-400 hover:text-amber-300 font-semibold flex items-center gap-1.5 cursor-pointer"
            >
              <LayoutTemplate className="w-4 h-4" />
              <span>{t(UI_TRANSLATIONS.dashboard.viewTemplates)}</span>
            </button>

            {onOpenSavedProjects && (
              <button
                onClick={() => {
                  onClose();
                  onOpenSavedProjects();
                }}
                className="text-xs text-emerald-400 hover:text-emerald-300 font-semibold flex items-center gap-1.5 cursor-pointer"
              >
                <FolderOpen className="w-4 h-4" />
                <span>{t(UI_TRANSLATIONS.header.myDesigns)}</span>
              </button>
            )}

            {onOpenFeedback && (
              <button
                onClick={() => {
                  onClose();
                  onOpenFeedback();
                }}
                className="text-xs text-slate-300 hover:text-amber-300 font-semibold flex items-center gap-1.5 cursor-pointer"
              >
                <MessageSquareHeart className="w-4 h-4 text-amber-400" />
                <span>
                  {pickText(lang, {
                    en: 'Studio Feedback',
                    hi: 'स्टूडियो फ़ीडबैक',
                    bn: 'ফিডব্যাক দিন',
                  })}
                </span>
              </button>
            )}
          </div>
          <button
            onClick={onClose}
            className="px-5 py-2.5 bg-gradient-to-r from-amber-500 to-amber-600 hover:from-amber-400 hover:to-amber-500 text-slate-950 font-bold rounded-xl text-xs transition-all shadow-md shadow-amber-500/20 cursor-pointer"
          >
            {t(UI_TRANSLATIONS.dashboard.openWorkspace)}
          </button>
        </div>
      </div>
    </div>
  );
};
