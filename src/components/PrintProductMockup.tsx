import React, { useMemo, useRef } from 'react';
import {
  PrintAreaBounds,
  PrintDesignLayer,
  PrintProduct,
  PrintSide,
  ProductColorOption,
} from '../types/print';
import { buildProductBaseSvgString } from '../utils/printExport';

interface PrintProductMockupProps {
  product: PrintProduct;
  color: ProductColorOption;
  side: PrintSide;
  layers: PrintDesignLayer[];
  selectedLayerId: string | null;
  onSelectLayer: (id: string | null) => void;
  onMoveLayer: (id: string, offsetX: number, offsetY: number) => void;
  showPrintGuides?: boolean;
}

export const PrintProductMockup: React.FC<PrintProductMockupProps> = ({
  product,
  color,
  side,
  layers,
  selectedLayerId,
  onSelectLayer,
  onMoveLayer,
  showPrintGuides = true,
}) => {
  const areaRef = useRef<HTMLDivElement | null>(null);
  const dragStateRef = useRef<{
    id: string;
    startX: number;
    startY: number;
    origOffsetX: number;
    origOffsetY: number;
  } | null>(null);

  const area: PrintAreaBounds = side === 'front' ? product.frontArea : product.backArea;

  const baseSvgDataUrl = useMemo(() => {
    const svg = buildProductBaseSvgString(product, color, side);
    return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
  }, [product, color, side]);

  const handlePointerDown = (e: React.PointerEvent, layer: PrintDesignLayer) => {
    e.stopPropagation();
    onSelectLayer(layer.id);
    (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
    dragStateRef.current = {
      id: layer.id,
      startX: e.clientX,
      startY: e.clientY,
      origOffsetX: layer.offsetX,
      origOffsetY: layer.offsetY,
    };
  };

  const handlePointerMove = (e: React.PointerEvent) => {
    const st = dragStateRef.current;
    const box = areaRef.current;
    if (!st || !box) return;
    const rect = box.getBoundingClientRect();
    if (!rect.width || !rect.height) return;

    const dxPct = ((e.clientX - st.startX) / rect.width) * 100;
    const dyPct = ((e.clientY - st.startY) / rect.height) * 100;
    const nextX = Math.max(-48, Math.min(48, Math.round((st.origOffsetX + dxPct) * 10) / 10));
    const nextY = Math.max(-48, Math.min(48, Math.round((st.origOffsetY + dyPct) * 10) / 10));
    onMoveLayer(st.id, nextX, nextY);
  };

  const handlePointerUp = () => {
    dragStateRef.current = null;
  };

  return (
    <div
      className="relative w-full max-w-[380px] aspect-[400/460] mx-auto select-none"
      onClick={() => onSelectLayer(null)}
    >
      {/* Realistic Product SVG Base */}
      <img
        src={baseSvgDataUrl}
        alt={`${product.name.en} ${side} mockup`}
        className="w-full h-full object-contain pointer-events-none drop-shadow-[0_22px_36px_rgba(0,0,0,0.55)]"
        draggable={false}
      />

      {/* Interactive Safe Print Area */}
      <div
        ref={areaRef}
        style={{
          left: `${area.xPct}%`,
          top: `${area.yPct}%`,
          width: `${area.wPct}%`,
          height: `${area.hPct}%`,
          borderRadius: `${area.borderRadiusPx ?? 6}px`,
        }}
        className={`absolute overflow-hidden transition-colors ${
          showPrintGuides
            ? color.isDark
              ? 'border border-dashed border-amber-400/45 bg-white/[0.02]'
              : 'border border-dashed border-slate-900/35 bg-slate-900/[0.02]'
            : ''
        }`}
      >
        {layers.length === 0 && showPrintGuides && (
          <div className="w-full h-full flex items-center justify-center p-2 text-center pointer-events-none">
            <span
              className={`text-[10px] font-semibold leading-tight ${
                color.isDark ? 'text-slate-300/60' : 'text-slate-700/60'
              }`}
            >
              Safe Print Area
            </span>
          </div>
        )}

        {layers.map((layer) => {
          const isSelected = layer.id === selectedLayerId;
          const scaleFactor = (layer.scale || 100) / 100;
          return (
            <div
              key={layer.id}
              onPointerDown={(e) => handlePointerDown(e, layer)}
              onPointerMove={handlePointerMove}
              onPointerUp={handlePointerUp}
              onClick={(e) => e.stopPropagation()}
              style={{
                left: `${50 + layer.offsetX}%`,
                top: `${50 + layer.offsetY}%`,
                opacity: layer.opacity ?? 1,
                transform: `translate(-50%, -50%) rotate(${layer.rotation || 0}deg) scale(${scaleFactor})`,
                touchAction: 'none',
              }}
              className={`absolute cursor-move flex items-center justify-center ${
                isSelected ? 'ring-1.5 ring-amber-400 rounded-md' : ''
              }`}
            >
              {(layer.kind === 'graphic' || layer.kind === 'image') && layer.imageUrl ? (
                <img
                  src={layer.imageUrl}
                  alt={layer.label}
                  className="w-24 h-24 sm:w-28 sm:h-28 object-contain pointer-events-none"
                  draggable={false}
                />
              ) : (
                <div
                  style={{
                    fontFamily:
                      layer.fontFamily ||
                      'Outfit, Noto Sans Bengali, Noto Sans Devanagari, sans-serif',
                    fontSize: `${layer.fontSize || 22}px`,
                    fontWeight: layer.fontWeight || '800',
                    color: layer.color || '#FFFFFF',
                    textAlign: layer.textAlign || 'center',
                    WebkitTextStroke:
                      layer.strokeWidth && layer.strokeWidth > 0
                        ? `${layer.strokeWidth}px ${layer.strokeColor || '#020617'}`
                        : undefined,
                    textShadow: layer.hasShadow ? '0 2px 6px rgba(0,0,0,0.65)' : undefined,
                  }}
                  className="whitespace-pre-line leading-tight px-1.5 py-0.5 select-none min-w-[60px]"
                >
                  {layer.text}
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
};
