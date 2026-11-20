import React from 'react';
import { Layers, Palette, Sparkles, Download } from 'lucide-react';
import { useLanguage, UI_TRANSLATIONS } from '../i18n/LanguageContext';

export type MobileTab = 'canvas' | 'layers' | 'style' | 'tools';

interface MobileBottomNavProps {
  activeTab: MobileTab;
  onSelectTab: (tab: MobileTab) => void;
  onOpenExport: () => void;
  selectedLayerName?: string | null;
}

export const MobileBottomNav: React.FC<MobileBottomNavProps> = ({
  activeTab,
  onSelectTab,
  onOpenExport,
  selectedLayerName,
}) => {
  const { t } = useLanguage();

  return (
    <nav className="lg:hidden fixed bottom-0 left-0 right-0 z-40 bg-slate-950/95 border-t border-slate-800 backdrop-blur-md px-2 py-1.5 flex items-center justify-around shadow-2xl safe-area-bottom">
      {/* 1. Canvas View */}
      <button
        onClick={() => onSelectTab('canvas')}
        className={`flex flex-col items-center justify-center min-w-[54px] min-h-[48px] rounded-xl text-[10px] font-semibold transition-colors ${
          activeTab === 'canvas' ? 'text-amber-400 bg-amber-400/10' : 'text-slate-400 hover:text-white'
        }`}
      >
        <span className="text-base leading-none mb-1">🎨</span>
        <span>{t(UI_TRANSLATIONS.mobileNav.canvas)}</span>
      </button>

      {/* 2. Layers Panel */}
      <button
        onClick={() => onSelectTab('layers')}
        className={`flex flex-col items-center justify-center min-w-[54px] min-h-[48px] rounded-xl text-[10px] font-semibold transition-colors ${
          activeTab === 'layers' ? 'text-amber-400 bg-amber-400/10' : 'text-slate-400 hover:text-white'
        }`}
      >
        <Layers className="w-4 h-4 mb-1" />
        <span>{t(UI_TRANSLATIONS.mobileNav.layers)}</span>
      </button>

      {/* 3. Style / Edit Panel */}
      <button
        onClick={() => onSelectTab('style')}
        className={`flex flex-col items-center justify-center min-w-[54px] min-h-[48px] rounded-xl text-[10px] font-semibold transition-colors ${
          activeTab === 'style' ? 'text-amber-400 bg-amber-400/10' : 'text-slate-400 hover:text-white'
        }`}
      >
        <Palette className="w-4 h-4 mb-1" />
        <span className="truncate max-w-[56px]">
          {selectedLayerName ? t(UI_TRANSLATIONS.mobileNav.style) : t(UI_TRANSLATIONS.mobileNav.canvas)}
        </span>
      </button>

      {/* 4. AI & Design Tools */}
      <button
        onClick={() => onSelectTab('tools')}
        className={`flex flex-col items-center justify-center min-w-[54px] min-h-[48px] rounded-xl text-[10px] font-semibold transition-colors ${
          activeTab === 'tools' ? 'text-amber-400 bg-amber-400/10' : 'text-slate-400 hover:text-white'
        }`}
      >
        <Sparkles className="w-4 h-4 mb-1 text-amber-400" />
        <span>{t(UI_TRANSLATIONS.mobileNav.creators)}</span>
      </button>

      {/* 5. Export Action */}
      <button
        onClick={onOpenExport}
        className="flex flex-col items-center justify-center min-w-[54px] min-h-[48px] rounded-xl text-[10px] font-semibold text-slate-400 hover:text-amber-300 transition-colors"
      >
        <Download className="w-4 h-4 mb-1 text-amber-400" />
        <span>{t(UI_TRANSLATIONS.mobileNav.exportBtn)}</span>
      </button>
    </nav>
  );
};
