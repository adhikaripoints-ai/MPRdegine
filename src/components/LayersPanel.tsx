import React from 'react';
import { DesignProject, TextLayer, AspectPreset } from '../types/design';
import { ASPECT_PRESETS } from '../data/templates';
import { useLanguage, UI_TRANSLATIONS } from '../i18n/LanguageContext';
import {
  Layers,
  Type,
  Flower2,
  Square,
  Sparkles,
  Upload,
  QrCode,
  Image as ImageIcon,
  Eye,
  EyeOff,
  Lock,
  Unlock,
  ChevronUp,
  ChevronDown,
  Trash2,
  Ratio,
  Undo2,
  Redo2,
} from 'lucide-react';

interface LayersPanelProps {
  project: DesignProject;
  onSelectLayer: (layerId: string | null) => void;
  onAddTextLayer: (preset?: Partial<TextLayer>) => void;
  onAddMotifLayer: (motifKey: string) => void;
  onAddShapeLayer: (shapeType: 'rect' | 'circle') => void;
  onOpenQrGenerator?: () => void;
  onReorderLayers: (startIndex: number, endIndex: number) => void;
  onToggleVisibility: (layerId: string) => void;
  onToggleLock: (layerId: string) => void;
  onDeleteLayer: (layerId: string) => void;
  onOpenAiGenerator: () => void;
  onChangePreset: (preset: AspectPreset) => void;
  onUploadImage: (e: React.ChangeEvent<HTMLInputElement>) => void;
  onUndo?: () => void;
  onRedo?: () => void;
  canUndo?: boolean;
  canRedo?: boolean;
}

export const LayersPanel: React.FC<LayersPanelProps> = ({
  project,
  onSelectLayer,
  onAddTextLayer,
  onAddMotifLayer,
  onAddShapeLayer,
  onOpenQrGenerator,
  onReorderLayers,
  onToggleVisibility,
  onToggleLock,
  onDeleteLayer,
  onOpenAiGenerator,
  onChangePreset,
  onUploadImage,
  onUndo,
  onRedo,
  canUndo = false,
  canRedo = false,
}) => {
  const { lang, t } = useLanguage();

  const getPresetLabel = (p: AspectPreset) => {
    if (lang === 'hi') return `${p.labelHindi || p.name} (${p.name})`;
    if (lang === 'bn') return `${p.labelBengali || p.name} (${p.name})`;
    return p.name;
  };

  const defaultFontForLang =
    lang === 'hi' ? 'Noto Sans Devanagari' : lang === 'bn' ? 'Hind Siliguri' : 'Outfit';

  const quickPresets =
    lang === 'hi'
      ? {
          shop: 'श्री गणेश मिष्ठान्न भंडार',
          offer: '५०% महा छूट!',
          contact: '📞 +91 98765 43210 | 📍 नई दिल्ली',
          greeting: '॥ शुभ दीपावली की शुभकामनाएँ ॥',
        }
      : lang === 'bn'
      ? {
          shop: 'মা তারা মিষ্টান্ন ভান্ডার',
          offer: '৫০% মেগা ছাড়!',
          contact: '📞 +91 98765 43210 | 📍 কলকাতা',
          greeting: '॥ শুভ শারদীয় শুভেচ্ছা ॥',
        }
      : {
          shop: 'ROYAL HERITAGE STORE',
          offer: 'FLAT 50% OFF!',
          contact: '📞 +91 98765 43210 | 📍 Bengaluru',
          greeting: '★ GRAND OPENING CELEBRATION ★',
        };

  return (
    <div className="w-72 h-full border-r border-slate-800 bg-slate-900/60 overflow-y-auto p-4 space-y-6 flex flex-col justify-between">
      <div className="space-y-6">
        {/* Canvas Format / Aspect Ratio Selector */}
        <div className="space-y-2">
          <div className="flex items-center justify-between text-xs">
            <span className="font-semibold text-slate-300 flex items-center gap-1.5">
              <Ratio className="w-3.5 h-3.5 text-amber-400" />
              <span>{t(UI_TRANSLATIONS.layersPanel.designFormat)}</span>
            </span>
            <span className="text-[11px] text-slate-400 font-mono">
              {project.width}x{project.height}
            </span>
          </div>
          <select
            value={
              ASPECT_PRESETS.find(
                (p) => p.width === project.width && p.height === project.height
              )?.id || ''
            }
            onChange={(e) => {
              const matched = ASPECT_PRESETS.find((p) => p.id === e.target.value);
              if (matched) onChangePreset(matched);
            }}
            className="w-full px-2.5 py-2 bg-slate-950 border border-slate-800 focus:border-amber-500 rounded-lg text-xs text-slate-200 cursor-pointer"
          >
            {ASPECT_PRESETS.map((p) => (
              <option key={p.id} value={p.id}>
                {getPresetLabel(p)}
              </option>
            ))}
          </select>
        </div>

        {/* Quick Add Elements Toolbar */}
        <div className="space-y-2">
          <div className="text-xs font-semibold text-slate-400 uppercase tracking-wider">
            {t(UI_TRANSLATIONS.layersPanel.addLayers)}
          </div>

          <div className="grid grid-cols-2 gap-2">
            <button
              onClick={() => onAddTextLayer()}
              className="p-2.5 bg-slate-800/80 hover:bg-slate-800 border border-slate-700/60 hover:border-amber-500/50 rounded-xl text-left transition-colors flex items-center gap-2 text-xs font-medium text-slate-200"
            >
              <Type className="w-4 h-4 text-amber-400 shrink-0" />
              <span className="truncate">{t(UI_TRANSLATIONS.layersPanel.addText)}</span>
            </button>

            <button
              onClick={() => onAddMotifLayer('diya')}
              className="p-2.5 bg-slate-800/80 hover:bg-slate-800 border border-slate-700/60 hover:border-amber-500/50 rounded-xl text-left transition-colors flex items-center gap-2 text-xs font-medium text-slate-200"
            >
              <Flower2 className="w-4 h-4 text-rose-400 shrink-0" />
              <span className="truncate">{t(UI_TRANSLATIONS.layersPanel.addMotif)}</span>
            </button>

            <button
              onClick={() => onAddShapeLayer('rect')}
              className="p-2.5 bg-slate-800/80 hover:bg-slate-800 border border-slate-700/60 hover:border-amber-500/50 rounded-xl text-left transition-colors flex items-center gap-2 text-xs font-medium text-slate-200"
            >
              <Square className="w-4 h-4 text-emerald-400 shrink-0" />
              <span className="truncate">{t(UI_TRANSLATIONS.layersPanel.addShape)}</span>
            </button>

            <button
              onClick={onOpenAiGenerator}
              className="p-2.5 bg-amber-500/10 hover:bg-amber-500/20 border border-amber-500/30 rounded-xl text-left transition-colors flex items-center gap-2 text-xs font-bold text-amber-300"
            >
              <Sparkles className="w-4 h-4 text-amber-400 shrink-0" />
              <span className="truncate">{t(UI_TRANSLATIONS.layersPanel.addAiArt)}</span>
            </button>

            {/* QR Code generator button */}
            <button
              onClick={onOpenQrGenerator}
              className="col-span-2 p-2.5 bg-gradient-to-r from-amber-500/15 via-rose-500/10 to-emerald-500/15 hover:from-amber-500/25 hover:to-emerald-500/25 border border-amber-500/40 rounded-xl text-left transition-colors flex items-center justify-between text-xs font-bold text-white shadow-sm cursor-pointer"
            >
              <div className="flex items-center gap-2 truncate">
                <QrCode className="w-4 h-4 text-amber-400 shrink-0" />
                <span className="truncate">{t(UI_TRANSLATIONS.layersPanel.addQrCode)}</span>
              </div>
              <span className="text-[10px] px-1.5 py-0.5 rounded bg-amber-400 text-slate-950 font-black shrink-0">
                {t(UI_TRANSLATIONS.layersPanel.freeBadge)}
              </span>
            </button>
          </div>

          {/* Upload Business Logo / Photo button */}
          <label className="w-full mt-2 p-2 bg-slate-800/50 hover:bg-slate-800 border border-dashed border-slate-700 hover:border-slate-600 rounded-xl flex items-center justify-center gap-2 text-xs font-medium text-slate-400 hover:text-slate-200 cursor-pointer transition-colors">
            <Upload className="w-3.5 h-3.5 text-slate-400" />
            <span>{t(UI_TRANSLATIONS.layersPanel.uploadImage)}</span>
            <input
              type="file"
              accept="image/*"
              onChange={onUploadImage}
              className="hidden"
            />
          </label>
        </div>

        {/* Quick Trilingual Text Presets */}
        <div className="space-y-1.5">
          <div className="text-[11px] font-medium text-slate-400">
            {t(UI_TRANSLATIONS.layersPanel.quickPresets)}
          </div>
          <div className="flex flex-wrap gap-1.5">
            <button
              onClick={() =>
                onAddTextLayer({
                  text: quickPresets.shop,
                  fontSize: 54,
                  fontWeight: '800',
                  color: '#FFFFFF',
                  fontFamily: defaultFontForLang,
                  strokeColor: '#78350F',
                  strokeWidth: 2,
                  hasShadow: true,
                })
              }
              className="px-2 py-1 bg-slate-800 hover:bg-slate-700 text-slate-300 rounded text-[11px] transition-colors"
            >
              {t(UI_TRANSLATIONS.layersPanel.presetShop)}
            </button>
            <button
              onClick={() =>
                onAddTextLayer({
                  text: quickPresets.offer,
                  fontSize: 48,
                  fontWeight: '800',
                  color: '#450A0A',
                  fontFamily: defaultFontForLang,
                  hasBgBadge: true,
                  bgBadgeColor: '#FACC15',
                  bgBadgeRadius: 20,
                })
              }
              className="px-2 py-1 bg-slate-800 hover:bg-slate-700 text-amber-300 rounded text-[11px] transition-colors"
            >
              {t(UI_TRANSLATIONS.layersPanel.presetOffer)}
            </button>
            <button
              onClick={() =>
                onAddTextLayer({
                  text: quickPresets.contact,
                  fontSize: 20,
                  fontWeight: '600',
                  color: '#FFFFFF',
                  fontFamily: defaultFontForLang,
                })
              }
              className="px-2 py-1 bg-slate-800 hover:bg-slate-700 text-slate-300 rounded text-[11px] transition-colors"
            >
              {t(UI_TRANSLATIONS.layersPanel.presetContact)}
            </button>
            <button
              onClick={() =>
                onAddTextLayer({
                  text: quickPresets.greeting,
                  fontSize: 26,
                  fontWeight: '700',
                  color: '#FDE047',
                  fontFamily: defaultFontForLang,
                })
              }
              className="px-2 py-1 bg-slate-800 hover:bg-slate-700 text-yellow-300 rounded text-[11px] transition-colors"
            >
              {t(UI_TRANSLATIONS.layersPanel.presetGreeting)}
            </button>
          </div>
        </div>

        {/* Layer Stack Tree */}
        <div className="space-y-2">
          <div className="flex items-center justify-between text-xs font-semibold text-slate-400 uppercase tracking-wider">
            <span className="flex items-center gap-1.5">
              <Layers className="w-3.5 h-3.5 text-amber-400" />
              <span>{t(UI_TRANSLATIONS.layersPanel.layerList)}</span>
            </span>
            <div className="flex items-center gap-2">
              <div className="flex items-center gap-0.5">
                <button
                  type="button"
                  onClick={onUndo}
                  disabled={!canUndo}
                  className="p-1 hover:bg-slate-800 disabled:opacity-30 rounded text-slate-400 hover:text-white transition-colors"
                  title="Undo (Ctrl+Z)"
                >
                  <Undo2 className="w-3 h-3" />
                </button>
                <button
                  type="button"
                  onClick={onRedo}
                  disabled={!canRedo}
                  className="p-1 hover:bg-slate-800 disabled:opacity-30 rounded text-slate-400 hover:text-white transition-colors"
                  title="Redo (Ctrl+Shift+Z)"
                >
                  <Redo2 className="w-3 h-3" />
                </button>
              </div>
              <span className="font-mono text-[11px] text-slate-400">{project.layers.length}</span>
            </div>
          </div>

          <div className="space-y-1 max-h-64 overflow-y-auto pr-1">
            {[...project.layers].reverse().map((layer, reverseIndex) => {
              const actualIndex = project.layers.length - 1 - reverseIndex;
              const isSelected = layer.id === project.selectedLayerId;

              return (
                <div
                  key={layer.id}
                  onClick={() => onSelectLayer(layer.id)}
                  className={`px-2.5 py-2 rounded-lg flex items-center justify-between gap-2 text-xs transition-colors cursor-pointer border ${
                    isSelected
                      ? 'bg-amber-500/15 border-amber-500/40 text-amber-200'
                      : 'bg-slate-950/60 hover:bg-slate-800/60 border-slate-800/80 text-slate-300'
                  }`}
                >
                  <div className="flex items-center gap-2 truncate">
                    {layer.type === 'text' && <Type className="w-3.5 h-3.5 text-amber-400 shrink-0" />}
                    {layer.type === 'motif' && <Flower2 className="w-3.5 h-3.5 text-rose-400 shrink-0" />}
                    {layer.type === 'shape' && <Square className="w-3.5 h-3.5 text-emerald-400 shrink-0" />}
                    {layer.type === 'image' && <ImageIcon className="w-3.5 h-3.5 text-sky-400 shrink-0" />}
                    {layer.type === 'qrcode' && <QrCode className="w-3.5 h-3.5 text-amber-400 shrink-0" />}
                    <span className="truncate max-w-[110px] font-medium">
                      {layer.type === 'text' ? (layer as TextLayer).text || 'Blank Text' : layer.name}
                    </span>
                  </div>

                  <div className="flex items-center gap-1 shrink-0" onClick={(e) => e.stopPropagation()}>
                    <button
                      onClick={() => {
                        if (actualIndex < project.layers.length - 1) {
                          onReorderLayers(actualIndex, actualIndex + 1);
                        }
                      }}
                      disabled={actualIndex === project.layers.length - 1}
                      className="p-1 hover:bg-slate-700 disabled:opacity-30 rounded text-slate-400 hover:text-white"
                      title="Bring Forward"
                    >
                      <ChevronUp className="w-3 h-3" />
                    </button>
                    <button
                      onClick={() => {
                        if (actualIndex > 0) {
                          onReorderLayers(actualIndex, actualIndex - 1);
                        }
                      }}
                      disabled={actualIndex === 0}
                      className="p-1 hover:bg-slate-700 disabled:opacity-30 rounded text-slate-400 hover:text-white"
                      title="Send Backward"
                    >
                      <ChevronDown className="w-3 h-3" />
                    </button>

                    <button
                      onClick={() => onToggleVisibility(layer.id)}
                      className="p-1 hover:bg-slate-700 rounded text-slate-400 hover:text-white"
                      title={layer.visible === false ? 'Show' : 'Hide'}
                    >
                      {layer.visible === false ? (
                        <EyeOff className="w-3 h-3 text-slate-400" />
                      ) : (
                        <Eye className="w-3 h-3 text-slate-300" />
                      )}
                    </button>

                    <button
                      onClick={() => onToggleLock(layer.id)}
                      className="p-1 hover:bg-slate-700 rounded text-slate-400 hover:text-white"
                      title={layer.locked ? 'Unlock' : 'Lock'}
                    >
                      {layer.locked ? (
                        <Lock className="w-3 h-3 text-amber-400" />
                      ) : (
                        <Unlock className="w-3 h-3 text-slate-400" />
                      )}
                    </button>

                    <button
                      onClick={() => onDeleteLayer(layer.id)}
                      className="p-1 hover:bg-rose-500/20 rounded text-slate-400 hover:text-rose-400"
                      title="Delete Layer"
                    >
                      <Trash2 className="w-3 h-3" />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>

      {/* Free open-source model badge info */}
      <div className="pt-3 border-t border-slate-800 text-[11px] text-slate-400 space-y-1">
        <div className="text-amber-400 font-semibold flex items-center gap-1">
          <span>
            {lang === 'hi'
              ? '१००% मुफ़्त ओपन-सोर्स इंजन'
              : lang === 'bn'
              ? '১০০% ফ্রি ওপেন-সোর্স ইঞ্জিন'
              : '100% Free Open-Source Engine'}
          </span>
        </div>
        <p className="leading-tight">
          {lang === 'hi'
            ? 'English, हिन्दी और বাংলা — सभी भाषाओं में बिना पेड API के डिज़ाइन करें।'
            : lang === 'bn'
            ? 'বাংলা, हिन्दी ও English — ৩টি ভাষায় কোনো পেইড API ছাড়াই ডিজাইন করুন।'
            : 'Full support for English, Hindi & Bengali typography with zero API keys required.'}
        </p>
      </div>
    </div>
  );
};
