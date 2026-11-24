import React, { useState } from 'react';
import { DesignProject, DesignLayer, TextLayer, MotifLayer, ShapeLayer, ImageLayer, QrCodeLayer, BackgroundConfig } from '../types/design';
import { INDIC_MOTIFS } from '../data/indicMotifs';
import { IndicKeyboardHelper } from './IndicKeyboardHelper';
import { useLanguage, UI_TRANSLATIONS } from '../i18n/LanguageContext';
import {
  Sliders,
  Sparkles,
  AlignLeft,
  AlignCenter,
  AlignRight,
  Trash2,
  Copy,
  Lock,
  Unlock,
  ChevronDown,
  AlignHorizontalJustifyStart,
  AlignHorizontalJustifyCenter,
  AlignHorizontalJustifyEnd,
  AlignVerticalJustifyStart,
  AlignVerticalJustifyCenter,
  AlignVerticalJustifyEnd,
  ArrowUpToLine,
  ArrowDownToLine,
} from 'lucide-react';

interface LayerInspectorProps {
  project: DesignProject;
  onUpdateLayer: (layer: DesignLayer) => void;
  onDeleteLayer: (layerId: string) => void;
  onDuplicateLayer: (layerId: string) => void;
  onUpdateBackground: (bg: BackgroundConfig) => void;
  onOpenAiGenerator: () => void;
  onReorderLayers?: (startIndex: number, endIndex: number) => void;
}

const INDIC_PALETTE = [
  { name: 'Pure White', hex: '#FFFFFF' },
  { name: 'Royal Gold', hex: '#FACC15' },
  { name: 'Marigold Yellow', hex: '#FDE047' },
  { name: 'Saffron Amber', hex: '#F59E0B' },
  { name: 'Sindoor Red', hex: '#DC2626' },
  { name: 'Deep Crimson', hex: '#991B1B' },
  { name: 'Festive Rose', hex: '#E11D48' },
  { name: 'Peacock Emerald', hex: '#059669' },
  { name: 'Royal Indigo', hex: '#4F46E5' },
  { name: 'Midnight Navy', hex: '#0F172A' },
  { name: 'Golden Sand', hex: '#D97706' },
  { name: 'Terracotta', hex: '#9A3412' },
];

const CURATED_GRADIENTS = [
  { name: 'Durga Puja Crimson', val: 'linear-gradient(135deg, #450a0a 0%, #78350f 45%, #b45309 100%)' },
  { name: 'Deep Bengal Silk', val: 'linear-gradient(135deg, #1e1b4b 0%, #311042 50%, #581c87 100%)' },
  { name: 'Festive Marigold', val: 'linear-gradient(135deg, #78350f 0%, #b45309 50%, #f59e0b 100%)' },
  { name: 'Royal Midnight', val: 'linear-gradient(180deg, #0f172a 0%, #1e293b 50%, #020617 100%)' },
  { name: 'Emerald Temple', val: 'linear-gradient(135deg, #064e3b 0%, #065f46 50%, #047857 100%)' },
  { name: 'Sunset Terracotta', val: 'linear-gradient(135deg, #831843 0%, #7c2d12 50%, #c2410c 100%)' },
];

export const LayerInspector: React.FC<LayerInspectorProps> = ({
  project,
  onUpdateLayer,
  onDeleteLayer,
  onDuplicateLayer,
  onUpdateBackground,
  onOpenAiGenerator,
  onReorderLayers,
}) => {
  const { lang, t } = useLanguage();
  const [showKeyboardHelper, setShowKeyboardHelper] = useState(false);
  const selectedLayer = project.layers.find((l) => l.id === project.selectedLayerId);

  // If no layer is selected, inspect Canvas & Background settings
  if (!selectedLayer) {
    return (
      <div className="w-80 h-full border-l border-slate-800 bg-slate-900/60 overflow-y-auto p-4 space-y-6">
        <div>
          <h3 className="text-xs font-semibold text-slate-400 uppercase tracking-wider mb-2 flex items-center gap-1.5">
            <Sliders className="w-3.5 h-3.5 text-amber-400" />
            <span>{t(UI_TRANSLATIONS.inspector.canvasBg)}</span>
          </h3>
          <p className="text-xs text-slate-400">
            {t(UI_TRANSLATIONS.inspector.selectLayerHint)}
          </p>
        </div>

        {/* AI Background Generator Action */}
        <div className="p-3 bg-gradient-to-br from-amber-500/10 via-rose-500/5 to-transparent border border-amber-500/20 rounded-xl space-y-2">
          <div className="flex items-center gap-2">
            <Sparkles className="w-4 h-4 text-amber-400" />
            <span className="text-xs font-bold text-amber-300">
              {t(UI_TRANSLATIONS.inspector.aiBackdropTitle)}
            </span>
          </div>
          <p className="text-[11px] text-slate-400 leading-relaxed">
            {t(UI_TRANSLATIONS.inspector.aiBackdropDesc)}
          </p>
          <button
            onClick={onOpenAiGenerator}
            className="w-full py-2 bg-gradient-to-r from-amber-500 to-amber-600 hover:from-amber-400 hover:to-amber-500 text-slate-950 text-xs font-bold rounded-lg transition-all shadow-md shadow-amber-500/10"
          >
            {t(UI_TRANSLATIONS.inspector.openAiGenBtn)}
          </button>
        </div>

        {/* Curated Bharat Gradients */}
        <div className="space-y-2">
          <label className="text-xs font-medium text-slate-300">
            {t(UI_TRANSLATIONS.inspector.curatedGradients)}
          </label>
          <div className="grid grid-cols-2 gap-2">
            {CURATED_GRADIENTS.map((grad, i) => (
              <button
                key={i}
                type="button"
                onClick={() =>
                  onUpdateBackground({
                    ...project.background,
                    type: 'gradient',
                    gradient: grad.val,
                  })
                }
                className="h-14 rounded-lg p-1.5 text-left flex flex-col justify-end text-[10px] font-semibold text-white shadow transition-transform hover:scale-[1.02] border border-white/10"
                style={{ background: grad.val }}
              >
                <span className="bg-black/50 px-1 py-0.5 rounded backdrop-blur-sm truncate">
                  {grad.name}
                </span>
              </button>
            ))}
          </div>
        </div>

        {/* Solid Background Color */}
        <div className="space-y-2">
          <div className="flex items-center justify-between text-xs">
            <span className="font-medium text-slate-300">
              {t(UI_TRANSLATIONS.inspector.solidBgColor)}
            </span>
            <div className="flex items-center gap-1.5">
              <input
                type="color"
                value={project.background.color || '#0f172a'}
                onChange={(e) =>
                  onUpdateBackground({
                    ...project.background,
                    type: 'solid',
                    color: e.target.value,
                    imageUrl: undefined,
                  })
                }
                className="w-5 h-5 rounded cursor-pointer border-0 bg-transparent"
              />
              <span className="font-mono text-slate-400 text-[11px]">
                {project.background.color || '#0F172A'}
              </span>
            </div>
          </div>
          <div className="flex flex-wrap gap-1.5">
            {['#FFFBEB', '#FFFFFF', '#0F172A', '#450A0A', '#064E3B', '#1E1B4B', '#FFF7ED', '#18181B'].map((hex) => (
              <button
                key={hex}
                type="button"
                onClick={() =>
                  onUpdateBackground({
                    ...project.background,
                    type: 'solid',
                    color: hex,
                    imageUrl: undefined,
                  })
                }
                className="w-6 h-6 rounded-lg border border-slate-700 hover:scale-110 transition-transform cursor-pointer"
                style={{ backgroundColor: hex }}
                title={hex}
              />
            ))}
          </div>
        </div>

        {/* Contrast Scrim / Dimmer */}
        <div className="space-y-2">
          <div className="flex items-center justify-between text-xs">
            <span className="text-slate-300">{t(UI_TRANSLATIONS.inspector.scrimOverlay)}</span>
            <span className="font-mono text-slate-400">
              {Math.round((project.background.scrimOpacity || 0) * 100)}%
            </span>
          </div>
          <input
            type="range"
            min="0"
            max="0.85"
            step="0.05"
            value={project.background.scrimOpacity || 0}
            onChange={(e) =>
              onUpdateBackground({
                ...project.background,
                scrimOpacity: parseFloat(e.target.value),
              })
            }
            className="w-full accent-amber-400 bg-slate-800 rounded-lg cursor-pointer"
          />
        </div>

        {/* Blur slider */}
        <div className="space-y-2">
          <div className="flex items-center justify-between text-xs">
            <span className="text-slate-300">{t(UI_TRANSLATIONS.inspector.bgBlur)}</span>
            <span className="font-mono text-slate-400">{project.background.blur || 0}px</span>
          </div>
          <input
            type="range"
            min="0"
            max="20"
            step="1"
            value={project.background.blur || 0}
            onChange={(e) =>
              onUpdateBackground({
                ...project.background,
                blur: parseInt(e.target.value, 10),
              })
            }
            className="w-full accent-amber-400 bg-slate-800 rounded-lg cursor-pointer"
          />
        </div>
      </div>
    );
  }

  // A specific layer is selected
  const isText = selectedLayer.type === 'text';
  const textLayer = isText ? (selectedLayer as TextLayer) : null;
  const isMotif = selectedLayer.type === 'motif';
  const motifLayer = isMotif ? (selectedLayer as MotifLayer) : null;
  const isShape = selectedLayer.type === 'shape';
  const shapeLayer = isShape ? (selectedLayer as ShapeLayer) : null;
  const isImage = selectedLayer.type === 'image';
  const imageLayer = isImage ? (selectedLayer as ImageLayer) : null;
  const isQr = selectedLayer.type === 'qrcode';
  const qrLayer = isQr ? (selectedLayer as QrCodeLayer) : null;

  return (
    <div className="w-80 h-full border-l border-slate-800 bg-slate-900/60 overflow-y-auto p-4 space-y-5">
      {/* Layer Header Actions */}
      <div className="flex items-center justify-between pb-3 border-b border-slate-800">
        <div>
          <span className="text-xs font-semibold text-slate-200 block truncate max-w-[150px]">
            {selectedLayer.name}
          </span>
          <span className="text-[10px] text-amber-400 font-medium uppercase">
            {selectedLayer.type} Layer
          </span>
        </div>
        <div className="flex items-center gap-1">
          <button
            onClick={() => onUpdateLayer({ ...selectedLayer, locked: !selectedLayer.locked })}
            className="p-1.5 hover:bg-slate-800 text-slate-400 hover:text-white rounded transition-colors"
            title={selectedLayer.locked ? 'Unlock Layer' : 'Lock Layer'}
          >
            {selectedLayer.locked ? <Lock className="w-3.5 h-3.5 text-amber-400" /> : <Unlock className="w-3.5 h-3.5" />}
          </button>
          <button
            onClick={() => onDuplicateLayer(selectedLayer.id)}
            className="p-1.5 hover:bg-slate-800 text-slate-400 hover:text-white rounded transition-colors"
            title="Duplicate Layer"
          >
            <Copy className="w-3.5 h-3.5" />
          </button>
          <button
            onClick={() => onDeleteLayer(selectedLayer.id)}
            className="p-1.5 hover:bg-rose-500/20 text-rose-400 hover:text-rose-300 rounded transition-colors"
            title="Delete Layer"
          >
            <Trash2 className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      {/* 1-Click Canvas Alignment & Z-Order */}
      {(() => {
        const layerIndex = project.layers.findIndex((l) => l.id === selectedLayer.id);
        const alignLayer = (pos: 'left' | 'centerX' | 'right' | 'top' | 'centerY' | 'bottom') => {
          if (selectedLayer.locked) return;
          const isTxt = selectedLayer.type === 'text';
          let nextX = selectedLayer.x;
          let nextY = selectedLayer.y;
          const margin = 36;

          if (pos === 'left') {
            nextX = isTxt ? margin : margin;
            if (isTxt) {
              onUpdateLayer({ ...(selectedLayer as TextLayer), textAlign: 'left', x: margin });
              return;
            }
          } else if (pos === 'centerX') {
            nextX = isTxt
              ? Math.round(project.width / 2)
              : Math.round((project.width - (selectedLayer.width || 0)) / 2);
            if (isTxt) {
              onUpdateLayer({ ...(selectedLayer as TextLayer), textAlign: 'center', x: nextX });
              return;
            }
          } else if (pos === 'right') {
            nextX = isTxt
              ? project.width - margin
              : Math.round(project.width - (selectedLayer.width || 0) - margin);
            if (isTxt) {
              onUpdateLayer({ ...(selectedLayer as TextLayer), textAlign: 'right', x: nextX });
              return;
            }
          } else if (pos === 'top') {
            nextY = isTxt ? margin + 24 : margin;
          } else if (pos === 'centerY') {
            nextY = isTxt
              ? Math.round(project.height / 2)
              : Math.round((project.height - (selectedLayer.height || 0)) / 2);
          } else if (pos === 'bottom') {
            nextY = isTxt
              ? project.height - margin - 24
              : Math.round(project.height - (selectedLayer.height || 0) - margin);
          }

          onUpdateLayer({ ...selectedLayer, x: nextX, y: nextY });
        };

        return (
          <div className="space-y-1.5">
            <div className="text-[11px] font-medium text-slate-400">
              {t(UI_TRANSLATIONS.inspector.canvasAlignment)}
            </div>
            <div className="grid grid-cols-4 gap-1 bg-slate-950 p-1 rounded-xl border border-slate-800">
              <button
                type="button"
                onClick={() => alignLayer('left')}
                className="py-1.5 flex items-center justify-center rounded-lg text-slate-300 hover:text-amber-300 hover:bg-slate-800 cursor-pointer"
                title="Align Left on Canvas"
              >
                <AlignHorizontalJustifyStart className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                onClick={() => alignLayer('centerX')}
                className="py-1.5 flex items-center justify-center rounded-lg text-slate-300 hover:text-amber-300 hover:bg-slate-800 cursor-pointer"
                title="Center Horizontally"
              >
                <AlignHorizontalJustifyCenter className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                onClick={() => alignLayer('right')}
                className="py-1.5 flex items-center justify-center rounded-lg text-slate-300 hover:text-amber-300 hover:bg-slate-800 cursor-pointer"
                title="Align Right on Canvas"
              >
                <AlignHorizontalJustifyEnd className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                onClick={() => {
                  if (onReorderLayers && layerIndex >= 0 && layerIndex < project.layers.length - 1) {
                    onReorderLayers(layerIndex, project.layers.length - 1);
                  }
                }}
                disabled={!onReorderLayers || layerIndex >= project.layers.length - 1}
                className="py-1.5 flex items-center justify-center rounded-lg text-slate-300 hover:text-emerald-300 hover:bg-slate-800 disabled:opacity-30 cursor-pointer"
                title="Bring to Front"
              >
                <ArrowUpToLine className="w-3.5 h-3.5" />
              </button>

              <button
                type="button"
                onClick={() => alignLayer('top')}
                className="py-1.5 flex items-center justify-center rounded-lg text-slate-300 hover:text-amber-300 hover:bg-slate-800 cursor-pointer"
                title="Align Top on Canvas"
              >
                <AlignVerticalJustifyStart className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                onClick={() => alignLayer('centerY')}
                className="py-1.5 flex items-center justify-center rounded-lg text-slate-300 hover:text-amber-300 hover:bg-slate-800 cursor-pointer"
                title="Center Vertically"
              >
                <AlignVerticalJustifyCenter className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                onClick={() => alignLayer('bottom')}
                className="py-1.5 flex items-center justify-center rounded-lg text-slate-300 hover:text-amber-300 hover:bg-slate-800 cursor-pointer"
                title="Align Bottom on Canvas"
              >
                <AlignVerticalJustifyEnd className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                onClick={() => {
                  if (onReorderLayers && layerIndex > 0) {
                    onReorderLayers(layerIndex, 0);
                  }
                }}
                disabled={!onReorderLayers || layerIndex <= 0}
                className="py-1.5 flex items-center justify-center rounded-lg text-slate-300 hover:text-emerald-300 hover:bg-slate-800 disabled:opacity-30 cursor-pointer"
                title="Send to Back"
              >
                <ArrowDownToLine className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        );
      })()}

      {/* TEXT SPECIFIC CONTROLS */}
      {isText && textLayer && (
        <div className="space-y-4">
          {/* Text String Input */}
          <div className="space-y-1.5">
            <div className="flex items-center justify-between">
              <label className="text-xs font-medium text-slate-300">
                {t(UI_TRANSLATIONS.inspector.textContent)}
              </label>
              <button
                type="button"
                onClick={() => setShowKeyboardHelper(!showKeyboardHelper)}
                className="text-[11px] text-amber-400 hover:text-amber-300 font-medium underline flex items-center gap-1"
              >
                <span>{t(UI_TRANSLATIONS.inspector.typingHelperBtn)}</span>
                <ChevronDown className={`w-3 h-3 transition-transform ${showKeyboardHelper ? 'rotate-180' : ''}`} />
              </button>
            </div>
            <textarea
              rows={3}
              value={textLayer.text}
              onChange={(e) => onUpdateLayer({ ...textLayer, text: e.target.value })}
              className="w-full px-3 py-2 bg-slate-950 border border-slate-800 focus:border-amber-500 focus:outline-none rounded-lg text-sm text-slate-100 font-normal"
              placeholder={t(UI_TRANSLATIONS.inspector.textPlaceholder)}
            />
          </div>

          {/* Quick Trilingual Keyboard Assistant Accordion */}
          {showKeyboardHelper && (
            <IndicKeyboardHelper
              onInsertText={(char) => {
                onUpdateLayer({ ...textLayer, text: (textLayer.text || '') + char });
              }}
              onReplaceText={(phrase) => {
                onUpdateLayer({ ...textLayer, text: phrase });
              }}
            />
          )}

          {/* Font Family Selection (English, Hindi & Bengali) */}
          <div className="space-y-1.5">
            <label className="text-xs font-medium text-slate-300">
              {t(UI_TRANSLATIONS.inspector.fontFamily)}
            </label>
            <select
              value={textLayer.fontFamily}
              onChange={(e) => onUpdateLayer({ ...textLayer, fontFamily: e.target.value })}
              className="w-full px-3 py-2 bg-slate-950 border border-slate-800 focus:border-amber-500 focus:outline-none rounded-lg text-xs text-slate-200 cursor-pointer"
            >
              <optgroup label="বাংলা ফন্ট (Bengali)">
                <option value="Hind Siliguri">Hind Siliguri (হিন্দ শিলিগুড়ি - Clean & Modern)</option>
                <option value="Noto Sans Bengali">Noto Sans Bengali (নোতো সান্স বাংলা - Bold)</option>
                <option value="Tiro Bangla">Tiro Bangla (তিরো বাংলা - Traditional Serif)</option>
              </optgroup>
              <optgroup label="हिन्दी फ़ॉन्ट (Hindi / Devanagari)">
                <option value="Noto Sans Devanagari">Noto Sans Devanagari (नोटो सैन्स देवनागरी - Bold)</option>
                <option value="Hind">Hind (हिन्द - Clean & Modern Hindi)</option>
                <option value="Tiro Devanagari Hindi">Tiro Devanagari Hindi (तिरो देवनागरी - Serif)</option>
              </optgroup>
              <optgroup label="English Display Fonts">
                <option value="Outfit">Outfit (Display Bold)</option>
                <option value="Plus Jakarta Sans">Plus Jakarta Sans (Modern Clean)</option>
              </optgroup>
            </select>
          </div>

          {/* Font Size & Weight */}
          <div className="grid grid-cols-2 gap-2">
            <div className="space-y-1">
              <label className="text-xs font-medium text-slate-300">
                {t(UI_TRANSLATIONS.inspector.fontSize)}
              </label>
              <input
                type="number"
                min="12"
                max="160"
                value={textLayer.fontSize}
                onChange={(e) =>
                  onUpdateLayer({ ...textLayer, fontSize: parseInt(e.target.value, 10) || 12 })
                }
                className="w-full px-2.5 py-1.5 bg-slate-950 border border-slate-800 rounded-lg text-xs text-slate-200"
              />
            </div>
            <div className="space-y-1">
              <label className="text-xs font-medium text-slate-300">
                {t(UI_TRANSLATIONS.inspector.fontWeight)}
              </label>
              <select
                value={textLayer.fontWeight}
                onChange={(e) => onUpdateLayer({ ...textLayer, fontWeight: e.target.value as any })}
                className="w-full px-2 py-1.5 bg-slate-950 border border-slate-800 rounded-lg text-xs text-slate-200 cursor-pointer"
              >
                <option value="400">Regular (400)</option>
                <option value="600">SemiBold (600)</option>
                <option value="700">Bold (700)</option>
                <option value="800">ExtraBold (800)</option>
              </select>
            </div>
          </div>

          {/* Alignment */}
          <div className="space-y-1.5">
            <label className="text-xs font-medium text-slate-300">
              {t(UI_TRANSLATIONS.inspector.alignment)}
            </label>
            <div className="grid grid-cols-3 gap-1 bg-slate-950 p-1 rounded-lg border border-slate-800">
              <button
                type="button"
                onClick={() => onUpdateLayer({ ...textLayer, textAlign: 'left' })}
                className={`py-1 flex items-center justify-center rounded transition-colors ${
                  textLayer.textAlign === 'left' ? 'bg-amber-500 text-slate-950 font-semibold' : 'text-slate-400 hover:text-white'
                }`}
              >
                <AlignLeft className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                onClick={() => onUpdateLayer({ ...textLayer, textAlign: 'center' })}
                className={`py-1 flex items-center justify-center rounded transition-colors ${
                  textLayer.textAlign === 'center' ? 'bg-amber-500 text-slate-950 font-semibold' : 'text-slate-400 hover:text-white'
                }`}
              >
                <AlignCenter className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                onClick={() => onUpdateLayer({ ...textLayer, textAlign: 'right' })}
                className={`py-1 flex items-center justify-center rounded transition-colors ${
                  textLayer.textAlign === 'right' ? 'bg-amber-500 text-slate-950 font-semibold' : 'text-slate-400 hover:text-white'
                }`}
              >
                <AlignRight className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>

          {/* Text Color Picker & Indian Palette */}
          <div className="space-y-2">
            <div className="flex items-center justify-between text-xs">
              <span className="font-medium text-slate-300">
                {t(UI_TRANSLATIONS.inspector.textColor)}
              </span>
              <div className="flex items-center gap-1.5">
                <input
                  type="color"
                  value={textLayer.color}
                  onChange={(e) => onUpdateLayer({ ...textLayer, color: e.target.value })}
                  className="w-5 h-5 rounded cursor-pointer border-0 bg-transparent"
                />
                <span className="font-mono text-slate-400 text-[11px]">{textLayer.color}</span>
              </div>
            </div>
            <div className="flex flex-wrap gap-1.5">
              {INDIC_PALETTE.map((swatch) => (
                <button
                  key={swatch.hex}
                  type="button"
                  onClick={() => onUpdateLayer({ ...textLayer, color: swatch.hex })}
                  title={swatch.name}
                  className="w-5 h-5 rounded-full border border-slate-700 shadow-sm transition-transform hover:scale-110"
                  style={{ backgroundColor: swatch.hex }}
                />
              ))}
            </div>
          </div>

          {/* Background Highlight Badge / Ribbon */}
          <div className="space-y-2 p-3 bg-slate-950 border border-slate-800 rounded-xl">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-slate-200">
                {t(UI_TRANSLATIONS.inspector.bgBadge)}
              </span>
              <input
                type="checkbox"
                checked={textLayer.hasBgBadge || false}
                onChange={(e) => onUpdateLayer({ ...textLayer, hasBgBadge: e.target.checked })}
                className="accent-amber-400 w-4 h-4 cursor-pointer"
              />
            </div>
            {textLayer.hasBgBadge && (
              <div className="space-y-2 pt-2 border-t border-slate-850">
                <div className="flex items-center justify-between text-xs">
                  <span className="text-slate-400">{t(UI_TRANSLATIONS.inspector.badgeColor)}</span>
                  <input
                    type="color"
                    value={textLayer.bgBadgeColor || '#F59E0B'}
                    onChange={(e) => onUpdateLayer({ ...textLayer, bgBadgeColor: e.target.value })}
                    className="w-5 h-5 rounded cursor-pointer border-0 bg-transparent"
                  />
                </div>
                <div className="flex items-center justify-between text-xs">
                  <span className="text-slate-400">{t(UI_TRANSLATIONS.inspector.cornerRadius)}</span>
                  <span className="font-mono text-slate-400">{textLayer.bgBadgeRadius || 8}px</span>
                </div>
                <input
                  type="range"
                  min="0"
                  max="40"
                  value={textLayer.bgBadgeRadius || 8}
                  onChange={(e) =>
                    onUpdateLayer({ ...textLayer, bgBadgeRadius: parseInt(e.target.value, 10) })
                  }
                  className="w-full accent-amber-400"
                />
              </div>
            )}
          </div>

          {/* Text Stroke / Outline */}
          <div className="space-y-2 p-3 bg-slate-950 border border-slate-800 rounded-xl">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-slate-200">
                {t(UI_TRANSLATIONS.inspector.textStroke)}
              </span>
              <input
                type="checkbox"
                checked={Boolean(textLayer.strokeWidth && textLayer.strokeWidth > 0)}
                onChange={(e) =>
                  onUpdateLayer({
                    ...textLayer,
                    strokeWidth: e.target.checked ? 3 : 0,
                    strokeColor: textLayer.strokeColor || '#000000',
                  })
                }
                className="accent-amber-400 w-4 h-4 cursor-pointer"
              />
            </div>
            {textLayer.strokeWidth && textLayer.strokeWidth > 0 ? (
              <div className="space-y-2 pt-2 border-t border-slate-850">
                <div className="flex items-center justify-between text-xs">
                  <span className="text-slate-400">{t(UI_TRANSLATIONS.inspector.strokeColor)}</span>
                  <input
                    type="color"
                    value={textLayer.strokeColor || '#000000'}
                    onChange={(e) => onUpdateLayer({ ...textLayer, strokeColor: e.target.value })}
                    className="w-5 h-5 rounded cursor-pointer border-0 bg-transparent"
                  />
                </div>
                <div className="flex items-center justify-between text-xs">
                  <span className="text-slate-400">{t(UI_TRANSLATIONS.inspector.strokeWidth)}</span>
                  <span className="font-mono text-slate-400">{textLayer.strokeWidth}px</span>
                </div>
                <input
                  type="range"
                  min="1"
                  max="12"
                  value={textLayer.strokeWidth}
                  onChange={(e) =>
                    onUpdateLayer({ ...textLayer, strokeWidth: parseInt(e.target.value, 10) })
                  }
                  className="w-full accent-amber-400"
                />
              </div>
            ) : null}
          </div>

          {/* Drop Shadow */}
          <div className="flex items-center justify-between p-3 bg-slate-950 border border-slate-800 rounded-xl">
            <span className="text-xs font-semibold text-slate-200">
              {t(UI_TRANSLATIONS.inspector.dropShadow)}
            </span>
            <input
              type="checkbox"
              checked={textLayer.hasShadow || false}
              onChange={(e) => onUpdateLayer({ ...textLayer, hasShadow: e.target.checked })}
              className="accent-amber-400 w-4 h-4 cursor-pointer"
            />
          </div>
        </div>
      )}

      {/* MOTIF SPECIFIC CONTROLS */}
      {isMotif && motifLayer && (
        <div className="space-y-4">
          <div className="space-y-1.5">
            <label className="text-xs font-medium text-slate-300">
              {t(UI_TRANSLATIONS.inspector.motifType)}
            </label>
            <select
              value={motifLayer.motifKey}
              onChange={(e) => onUpdateLayer({ ...motifLayer, motifKey: e.target.value })}
              className="w-full px-3 py-2 bg-slate-950 border border-slate-800 rounded-lg text-xs text-slate-200 cursor-pointer"
            >
              {Object.values(INDIC_MOTIFS).map((m) => (
                <option key={m.key} value={m.key}>
                  {lang === 'hi'
                    ? `${m.nameHindi} (${m.name})`
                    : lang === 'bn'
                    ? `${m.nameBengali} (${m.name})`
                    : m.name}
                </option>
              ))}
            </select>
          </div>

          {/* Fill Color */}
          <div className="space-y-2">
            <div className="flex items-center justify-between text-xs">
              <span className="font-medium text-slate-300">
                {t(UI_TRANSLATIONS.inspector.fillColor)}
              </span>
              <input
                type="color"
                value={motifLayer.fillColor}
                onChange={(e) => onUpdateLayer({ ...motifLayer, fillColor: e.target.value })}
                className="w-5 h-5 rounded cursor-pointer border-0 bg-transparent"
              />
            </div>
            <div className="flex flex-wrap gap-1.5">
              {INDIC_PALETTE.map((swatch) => (
                <button
                  key={swatch.hex}
                  type="button"
                  onClick={() => onUpdateLayer({ ...motifLayer, fillColor: swatch.hex })}
                  className="w-5 h-5 rounded-full border border-slate-700 shadow-sm transition-transform hover:scale-110"
                  style={{ backgroundColor: swatch.hex }}
                />
              ))}
            </div>
          </div>

          {/* Size */}
          <div className="space-y-2">
            <div className="flex items-center justify-between text-xs">
              <span className="text-slate-300">{t(UI_TRANSLATIONS.inspector.size)}</span>
              <span className="font-mono text-slate-400">{motifLayer.width}px</span>
            </div>
            <input
              type="range"
              min="30"
              max="600"
              value={motifLayer.width}
              onChange={(e) => {
                const val = parseInt(e.target.value, 10);
                onUpdateLayer({ ...motifLayer, width: val, height: val });
              }}
              className="w-full accent-amber-400"
            />
          </div>
        </div>
      )}

      {/* SHAPE SPECIFIC CONTROLS */}
      {isShape && shapeLayer && (
        <div className="space-y-4">
          <div className="flex items-center justify-between text-xs">
            <span className="text-slate-300">{t(UI_TRANSLATIONS.inspector.shapeFill)}</span>
            <input
              type="color"
              value={shapeLayer.fillColor === 'transparent' ? '#000000' : shapeLayer.fillColor}
              onChange={(e) => onUpdateLayer({ ...shapeLayer, fillColor: e.target.value })}
              className="w-5 h-5 rounded cursor-pointer border-0 bg-transparent"
            />
          </div>
          <div className="flex items-center justify-between text-xs">
            <span className="text-slate-300">{t(UI_TRANSLATIONS.inspector.borderStroke)}</span>
            <input
              type="color"
              value={shapeLayer.strokeColor || '#D97706'}
              onChange={(e) => onUpdateLayer({ ...shapeLayer, strokeColor: e.target.value })}
              className="w-5 h-5 rounded cursor-pointer border-0 bg-transparent"
            />
          </div>
          <div className="space-y-1">
            <div className="flex items-center justify-between text-xs">
              <span className="text-slate-300">{t(UI_TRANSLATIONS.inspector.borderSize)}</span>
              <span className="font-mono text-slate-400">{shapeLayer.strokeWidth || 0}px</span>
            </div>
            <input
              type="range"
              min="0"
              max="24"
              value={shapeLayer.strokeWidth || 0}
              onChange={(e) =>
                onUpdateLayer({ ...shapeLayer, strokeWidth: parseInt(e.target.value, 10) })
              }
              className="w-full accent-amber-400"
            />
          </div>
          {shapeLayer.shapeType !== 'circle' && (
            <div className="space-y-1">
              <div className="flex items-center justify-between text-xs">
                <span className="text-slate-300">{t(UI_TRANSLATIONS.inspector.cornerRadius)}</span>
                <span className="font-mono text-slate-400">{shapeLayer.borderRadius || 0}px</span>
              </div>
              <input
                type="range"
                min="0"
                max="80"
                value={shapeLayer.borderRadius || 0}
                onChange={(e) =>
                  onUpdateLayer({ ...shapeLayer, borderRadius: parseInt(e.target.value, 10) })
                }
                className="w-full accent-amber-400"
              />
            </div>
          )}
          <div className="grid grid-cols-2 gap-2">
            <div className="space-y-1">
              <label className="text-[11px] text-slate-400">W (px)</label>
              <input
                type="number"
                min="10"
                max="2000"
                value={shapeLayer.width}
                onChange={(e) =>
                  onUpdateLayer({ ...shapeLayer, width: parseInt(e.target.value, 10) || 20 })
                }
                className="w-full px-2 py-1 bg-slate-950 border border-slate-800 rounded text-xs text-slate-200 font-mono"
              />
            </div>
            <div className="space-y-1">
              <label className="text-[11px] text-slate-400">H (px)</label>
              <input
                type="number"
                min="10"
                max="2000"
                value={shapeLayer.height}
                onChange={(e) =>
                  onUpdateLayer({ ...shapeLayer, height: parseInt(e.target.value, 10) || 20 })
                }
                className="w-full px-2 py-1 bg-slate-950 border border-slate-800 rounded text-xs text-slate-200 font-mono"
              />
            </div>
          </div>
        </div>
      )}

      {/* IMAGE / PHOTO FRAME SPECIFIC CONTROLS */}
      {isImage && imageLayer && (
        <div className="space-y-4">
          <div className="space-y-1.5">
            <label className="text-xs font-medium text-slate-300">
              {lang === 'hi'
                ? 'फ़ोटो फ़्रेम आकार (Photo Frame)'
                : lang === 'bn'
                ? 'ছবির ফ্রেম স্টাইল (Photo Shape)'
                : 'Photo Frame Shape'}
            </label>
            <div className="grid grid-cols-3 gap-1.5">
              {(['rect', 'rounded', 'circle'] as const).map((shape) => (
                <button
                  key={shape}
                  type="button"
                  onClick={() => onUpdateLayer({ ...imageLayer, clipShape: shape })}
                  className={`py-1.5 px-2 rounded-lg text-[11px] font-semibold border transition-colors ${
                    (imageLayer.clipShape || 'rect') === shape
                      ? 'bg-amber-500 text-slate-950 border-amber-500 font-bold'
                      : 'bg-slate-950 border-slate-800 text-slate-400 hover:text-white'
                  }`}
                >
                  {shape === 'rect' ? 'Square' : shape === 'rounded' ? 'Rounded' : 'Circle'}
                </button>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-2 gap-2">
            <div className="space-y-1">
              <label className="text-[11px] text-slate-400">W (px)</label>
              <input
                type="number"
                min="24"
                max="1600"
                value={imageLayer.width}
                onChange={(e) =>
                  onUpdateLayer({ ...imageLayer, width: parseInt(e.target.value, 10) || 40 })
                }
                className="w-full px-2 py-1 bg-slate-950 border border-slate-800 rounded text-xs text-slate-200 font-mono"
              />
            </div>
            <div className="space-y-1">
              <label className="text-[11px] text-slate-400">H (px)</label>
              <input
                type="number"
                min="24"
                max="1600"
                value={imageLayer.height}
                onChange={(e) =>
                  onUpdateLayer({ ...imageLayer, height: parseInt(e.target.value, 10) || 40 })
                }
                className="w-full px-2 py-1 bg-slate-950 border border-slate-800 rounded text-xs text-slate-200 font-mono"
              />
            </div>
          </div>

          <div className="flex items-center justify-between text-xs">
            <span className="text-slate-300">{t(UI_TRANSLATIONS.inspector.borderStroke)}</span>
            <input
              type="color"
              value={imageLayer.borderColor || '#FFFFFF'}
              onChange={(e) => onUpdateLayer({ ...imageLayer, borderColor: e.target.value })}
              className="w-5 h-5 rounded cursor-pointer border-0 bg-transparent"
            />
          </div>

          <div className="space-y-1">
            <div className="flex items-center justify-between text-xs">
              <span className="text-slate-300">{t(UI_TRANSLATIONS.inspector.borderSize)}</span>
              <span className="font-mono text-slate-400">{imageLayer.borderWidth || 0}px</span>
            </div>
            <input
              type="range"
              min="0"
              max="16"
              value={imageLayer.borderWidth || 0}
              onChange={(e) =>
                onUpdateLayer({ ...imageLayer, borderWidth: parseInt(e.target.value, 10) })
              }
              className="w-full accent-amber-400"
            />
          </div>
        </div>
      )}

      {/* QR CODE SPECIFIC CONTROLS */}
      {isQr && qrLayer && (
        <div className="space-y-4">
          <div className="space-y-1.5">
            <label className="text-xs font-medium text-slate-300">
              {t(UI_TRANSLATIONS.inspector.qrContent)}
            </label>
            <textarea
              rows={2}
              value={qrLayer.content || ''}
              onChange={(e) => onUpdateLayer({ ...qrLayer, content: e.target.value })}
              className="w-full px-3 py-2 bg-slate-950 border border-slate-800 focus:border-amber-500 rounded-lg text-xs text-white font-mono"
            />
          </div>

          <div className="space-y-1.5">
            <label className="text-xs font-medium text-slate-300">
              {t(UI_TRANSLATIONS.inspector.qrCenterBadge)}
            </label>
            <div className="grid grid-cols-4 gap-1">
              {(['upi', 'rupee', 'whatsapp', 'none'] as const).map((badge) => (
                <button
                  key={badge}
                  type="button"
                  onClick={() => onUpdateLayer({ ...qrLayer, centerIcon: badge })}
                  className={`py-1.5 px-2 rounded-lg text-[11px] font-bold text-center border transition-all ${
                    (qrLayer.centerIcon || 'none') === badge
                      ? 'border-amber-400 bg-amber-400/20 text-amber-300'
                      : 'border-slate-800 bg-slate-950 text-slate-400 hover:text-white'
                  }`}
                >
                  {badge === 'rupee'
                    ? lang === 'hi'
                      ? '₹ रुपया'
                      : lang === 'bn'
                      ? '₹ রুপি'
                      : '₹ INR'
                    : badge.toUpperCase()}
                </button>
              ))}
            </div>
          </div>

          <div className="space-y-1.5">
            <div className="flex items-center justify-between text-xs">
              <span className="text-slate-300">{t(UI_TRANSLATIONS.inspector.qrFgColor)}</span>
              <input
                type="color"
                value={qrLayer.fgColor || '#0F172A'}
                onChange={(e) => onUpdateLayer({ ...qrLayer, fgColor: e.target.value })}
                className="w-5 h-5 rounded cursor-pointer border-0 bg-transparent"
              />
            </div>
            <div className="flex flex-wrap gap-1 pt-1">
              {INDIC_PALETTE.slice(0, 8).map((c) => (
                <button
                  key={c.hex}
                  type="button"
                  onClick={() => onUpdateLayer({ ...qrLayer, fgColor: c.hex })}
                  className="w-5 h-5 rounded-full border border-slate-700 hover:scale-110 transition-transform"
                  style={{ backgroundColor: c.hex }}
                  title={c.name}
                />
              ))}
            </div>
          </div>

          <div className="flex items-center justify-between text-xs">
            <span className="text-slate-300">{t(UI_TRANSLATIONS.inspector.qrBgColor)}</span>
            <input
              type="color"
              value={qrLayer.bgColor || '#FFFFFF'}
              onChange={(e) => onUpdateLayer({ ...qrLayer, bgColor: e.target.value })}
              className="w-5 h-5 rounded cursor-pointer border-0 bg-transparent"
            />
          </div>

          <div className="space-y-1.5">
            <label className="text-xs font-medium text-slate-300">
              {t(UI_TRANSLATIONS.inspector.qrBottomLabel)}
            </label>
            <input
              type="text"
              value={qrLayer.badgeLabel || ''}
              onChange={(e) => onUpdateLayer({ ...qrLayer, badgeLabel: e.target.value })}
              placeholder={
                lang === 'hi'
                  ? 'जैसे: स्कैन करके पेमेंट करें'
                  : lang === 'bn'
                  ? 'যেমন: স্ক্যান করে পেমেন্ট করুন'
                  : 'e.g. Scan to Pay'
              }
              className="w-full px-3 py-2 bg-slate-950 border border-slate-800 focus:border-amber-500 rounded-lg text-xs text-white"
            />
          </div>

          <div className="space-y-1">
            <div className="flex items-center justify-between text-xs">
              <span className="text-slate-300">{t(UI_TRANSLATIONS.inspector.size)}</span>
              <span className="font-mono text-slate-400">{qrLayer.width}px</span>
            </div>
            <input
              type="range"
              min="80"
              max="600"
              step="10"
              value={qrLayer.width}
              onChange={(e) => {
                const s = parseInt(e.target.value, 10);
                onUpdateLayer({ ...qrLayer, width: s, height: s });
              }}
              className="w-full accent-amber-400"
            />
          </div>
        </div>
      )}

      {/* Common Layer Properties: Opacity & Rotation */}
      <div className="pt-3 border-t border-slate-800 space-y-3">
        <div className="space-y-1">
          <div className="flex items-center justify-between text-xs">
            <span className="text-slate-400">{t(UI_TRANSLATIONS.inspector.opacity)}</span>
            <span className="font-mono text-slate-400">
              {Math.round((selectedLayer.opacity ?? 1) * 100)}%
            </span>
          </div>
          <input
            type="range"
            min="0.1"
            max="1"
            step="0.05"
            value={selectedLayer.opacity ?? 1}
            onChange={(e) =>
              onUpdateLayer({ ...selectedLayer, opacity: parseFloat(e.target.value) })
            }
            className="w-full accent-amber-400"
          />
        </div>

        <div className="space-y-1">
          <div className="flex items-center justify-between text-xs">
            <span className="text-slate-400">{t(UI_TRANSLATIONS.inspector.rotation)}</span>
            <span className="font-mono text-slate-400">{selectedLayer.rotation || 0}°</span>
          </div>
          <input
            type="range"
            min="-180"
            max="180"
            value={selectedLayer.rotation || 0}
            onChange={(e) =>
              onUpdateLayer({ ...selectedLayer, rotation: parseInt(e.target.value, 10) })
            }
            className="w-full accent-amber-400"
          />
        </div>
      </div>
    </div>
  );
};
