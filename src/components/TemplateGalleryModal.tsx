import React, { useState } from 'react';
import { X, LayoutTemplate } from 'lucide-react';
import { CURATED_TEMPLATES } from '../data/templates';
import { CuratedTemplate, DesignMode, AppLanguage } from '../types/design';
import { useLanguage, pickText } from '../i18n/LanguageContext';

interface TemplateGalleryModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSelectTemplate: (template: CuratedTemplate) => void;
  currentMode: DesignMode;
}

export const TemplateGalleryModal: React.FC<TemplateGalleryModalProps> = ({
  isOpen,
  onClose,
  onSelectTemplate,
}) => {
  const { lang } = useLanguage();
  const [filter, setFilter] = useState<'all' | 'banner' | 'logo' | 'advertisement' | 'icard' | 'certificate'>('all');
  const [langFilter, setLangFilter] = useState<'all' | AppLanguage>('all');

  if (!isOpen) return null;

  const filteredTemplates = CURATED_TEMPLATES.filter((t) => {
    const matchCategory = filter === 'all' || t.category === filter;
    const matchLang = langFilter === 'all' || (t.language || 'bn') === langFilter;
    return matchCategory && matchLang;
  });

  const getTemplateTitle = (tpl: CuratedTemplate) => {
    if (lang === 'hi' && tpl.titleHindi) return tpl.titleHindi;
    if (lang === 'bn' && tpl.titleBengali) return tpl.titleBengali;
    return tpl.title;
  };

  const getTemplateDesc = (tpl: CuratedTemplate) => {
    if (lang === 'hi' && tpl.descriptionHindi) return tpl.descriptionHindi;
    if (lang === 'bn' && tpl.descriptionBengali) return tpl.descriptionBengali;
    return tpl.description;
  };

  const getLangBadge = (tplLang?: AppLanguage) => {
    if (tplLang === 'hi') return 'हिन्दी';
    if (tplLang === 'en') return 'EN';
    return 'বাংলা';
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm animate-in fade-in duration-200">
      <div className="bg-slate-900 border border-slate-800 rounded-2xl w-full max-w-3xl max-h-[90vh] flex flex-col shadow-2xl overflow-hidden">
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-slate-800 bg-slate-950/50">
          <div className="flex items-center gap-2">
            <div className="w-8 h-8 rounded-lg bg-amber-500/10 border border-amber-500/30 flex items-center justify-center">
              <LayoutTemplate className="w-4 h-4 text-amber-400" />
            </div>
            <div>
              <h2 className="text-sm font-bold text-white">
                {pickText(lang, {
                  en: 'Curated MPR Studio Templates',
                  hi: 'क्यूरेटेड एमपीआर स्टूडियो टेम्पलेट्स',
                  bn: 'কিউরেটেড এম্পিয়ার স্টুডিও টেমপ্লেট',
                })}
              </h2>
              <p className="text-xs text-slate-400">
                {pickText(lang, {
                  en: '100% offline & free ready-made business banners, logos, and ads in English, Hindi & Bengali.',
                  hi: 'English, हिन्दी और বাংলা में 100% मुफ़्त और ऑफ़लाइन तैयार बिज़नेस बैनर, लोगो व विज्ञापन।',
                  bn: 'English, हिन्दी ও বাংলায় ১০০% ফ্রি এবং অফলাইন রেডিমেড বিজনেস ব্যানার, লোগো ও বিজ্ঞাপন।',
                })}
              </p>
            </div>
          </div>
          <button onClick={onClose} className="p-1.5 hover:bg-slate-800 rounded-lg text-slate-400 hover:text-white">
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Filter Bar */}
        <div className="px-6 py-3 border-b border-slate-800 bg-slate-950/30 flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-1 p-1 bg-slate-950 rounded-xl border border-slate-800 overflow-x-auto">
            <button
              onClick={() => setFilter('all')}
              className={`px-3 py-1.5 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap shrink-0 ${
                filter === 'all' ? 'bg-amber-500 text-slate-950 shadow-sm' : 'text-slate-400 hover:text-white'
              }`}
            >
              {pickText(lang, { en: 'All', hi: 'सभी', bn: 'সব' })}
            </button>
            <button
              onClick={() => setFilter('banner')}
              className={`px-3 py-1.5 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap shrink-0 ${
                filter === 'banner' ? 'bg-amber-500 text-slate-950 shadow-sm' : 'text-slate-400 hover:text-white'
              }`}
            >
              {pickText(lang, { en: 'Banners', hi: 'बैनर', bn: 'ব্যানার' })}
            </button>
            <button
              onClick={() => setFilter('logo')}
              className={`px-3 py-1.5 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap shrink-0 ${
                filter === 'logo' ? 'bg-amber-500 text-slate-950 shadow-sm' : 'text-slate-400 hover:text-white'
              }`}
            >
              {pickText(lang, { en: 'Logos', hi: 'लोगो', bn: 'লোগো' })}
            </button>
            <button
              onClick={() => setFilter('advertisement')}
              className={`px-3 py-1.5 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap shrink-0 ${
                filter === 'advertisement' ? 'bg-amber-500 text-slate-950 shadow-sm' : 'text-slate-400 hover:text-white'
              }`}
            >
              {pickText(lang, { en: 'Ads & Flyers', hi: 'विज्ञापन', bn: 'বিজ্ঞাপন' })}
            </button>
            <button
              onClick={() => setFilter('icard')}
              className={`px-3 py-1.5 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap shrink-0 ${
                filter === 'icard' ? 'bg-amber-500 text-slate-950 shadow-sm' : 'text-slate-400 hover:text-white'
              }`}
            >
              {pickText(lang, { en: 'ID & ATM Cards', hi: 'आई-कार्ड व ATM', bn: 'আইডি ও ATM কার্ড' })}
            </button>
            <button
              onClick={() => setFilter('certificate')}
              className={`px-3 py-1.5 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap shrink-0 ${
                filter === 'certificate' ? 'bg-amber-500 text-slate-950 shadow-sm' : 'text-slate-400 hover:text-white'
              }`}
            >
              {pickText(lang, { en: 'Certificates & Invites', hi: 'सर्टिफिकेट व निमंत्रण', bn: 'সার্টিফিকেট ও নিমন্ত্রণ' })}
            </button>
          </div>

          {/* Language Filter */}
          <div className="flex items-center gap-1 p-1 bg-slate-950 rounded-xl border border-slate-800">
            {(['all', 'en', 'hi', 'bn'] as const).map((code) => (
              <button
                key={code}
                type="button"
                onClick={() => setLangFilter(code)}
                className={`px-2.5 py-1 text-[11px] font-semibold rounded-lg transition-colors whitespace-nowrap ${
                  langFilter === code
                    ? 'bg-slate-800 text-amber-300 border border-amber-500/40'
                    : 'text-slate-400 hover:text-white'
                }`}
              >
                {code === 'all'
                  ? pickText(lang, { en: 'All Langs', hi: 'सभी भाषाएँ', bn: 'সব ভাষা' })
                  : code === 'en'
                  ? 'English'
                  : code === 'hi'
                  ? 'हिन्दी'
                  : 'বাংলা'}
              </button>
            ))}
          </div>
        </div>

        {/* Template Cards Grid */}
        <div className="p-6 overflow-y-auto grid grid-cols-1 md:grid-cols-2 gap-4 flex-1">
          {filteredTemplates.map((template) => {
            return (
              <div
                key={template.id}
                onClick={() => {
                  onSelectTemplate(template);
                  onClose();
                }}
                className="group relative bg-slate-950 rounded-2xl border border-slate-800 hover:border-amber-500/60 transition-all p-4 cursor-pointer hover:shadow-xl hover:shadow-amber-500/5 flex flex-col justify-between"
              >
                {/* Visual Preview Box */}
                <div
                  className="w-full h-36 rounded-xl mb-3 flex flex-col items-center justify-center p-3 relative overflow-hidden border border-white/5"
                  style={{
                    background: template.background.gradient || template.background.color || '#0F172A',
                  }}
                >
                  <div className="absolute top-2 left-2 px-2 py-0.5 rounded bg-black/60 backdrop-blur-sm text-[10px] font-bold text-amber-300 border border-amber-500/30">
                    {getLangBadge(template.language)}
                  </div>
                  <div className="text-center z-10 space-y-1">
                    <span className="text-lg font-bold text-white block drop-shadow-md">
                      {getTemplateTitle(template)}
                    </span>
                    <span className="text-xs text-amber-300 font-medium block">
                      {template.title}
                    </span>
                  </div>
                  <div className="absolute bottom-2 right-2 px-2 py-0.5 rounded bg-black/60 backdrop-blur-sm text-[10px] font-mono text-slate-300">
                    {template.width} × {template.height}
                  </div>
                </div>

                {/* Info & Action */}
                <div className="space-y-1">
                  <div className="flex items-center justify-between">
                    <h3 className="text-xs font-bold text-white group-hover:text-amber-400 transition-colors">
                      {getTemplateTitle(template)}
                    </h3>
                    <span className="text-[10px] text-slate-500 capitalize">{template.category}</span>
                  </div>
                  <p className="text-[11px] text-slate-400 line-clamp-2 leading-relaxed">
                    {getTemplateDesc(template)}
                  </p>
                </div>

                <div className="mt-3 pt-3 border-t border-slate-800/80 flex items-center justify-between text-xs">
                  <span className="text-slate-400 text-[11px]">
                    {template.layers.length}{' '}
                    {pickText(lang, { en: 'editable layers', hi: 'एडिटेबल लेयर्स', bn: 'এডিটেবল লেয়ার' })}
                  </span>
                  <span className="text-amber-400 font-semibold group-hover:underline">
                    {pickText(lang, { en: 'Load Template →', hi: 'टेम्पलेट लोড करें →', bn: 'লোড করুন →' })}
                  </span>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
};
