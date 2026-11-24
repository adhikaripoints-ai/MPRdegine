import React, { useRef, useState, useEffect, useMemo } from 'react';
import { DesignProject, DesignLayer, TextLayer, MotifLayer, ShapeLayer, ImageLayer, QrCodeLayer } from '../types/design';
import { INDIC_MOTIFS } from '../data/indicMotifs';
import { parseCssGradientToSvg } from '../utils/gradient';
import { generateQrSvgPath } from '../utils/qrcode';
import { useLanguage, UI_TRANSLATIONS, pickText } from '../i18n/LanguageContext';
import { ZoomIn, ZoomOut, Maximize2, Undo2, Redo2, Check, Keyboard, Share2, Grid3x3, Magnet } from 'lucide-react';

interface CanvasWorkspaceProps {
  project: DesignProject;
  onSelectLayer: (layerId: string | null) => void;
  onUpdateLayer: (updatedLayer: DesignLayer) => void;
  onLiveUpdateLayer?: (updatedLayer: DesignLayer) => void;
  onDragStart?: () => void;
  onDragEnd?: () => void;
  onUndo?: () => void;
  onRedo?: () => void;
  canUndo?: boolean;
  canRedo?: boolean;
  saveStatus?: 'saved' | 'saving' | 'error';
  onForceSave?: () => void;
  onOpenShortcuts?: () => void;
  onOpenExport?: () => void;
  svgRef: React.RefObject<SVGSVGElement | null>;
}

export const CanvasWorkspace: React.FC<CanvasWorkspaceProps> = ({
  project,
  onSelectLayer,
  onUpdateLayer,
  onLiveUpdateLayer,
  onDragStart,
  onDragEnd,
  onUndo,
  onRedo,
  canUndo = false,
  canRedo = false,
  saveStatus = 'saved',
  onForceSave,
  onOpenShortcuts,
  onOpenExport,
  svgRef,
}) => {
  const { lang, t } = useLanguage();
  const containerRef = useRef<HTMLDivElement>(null);
  const [zoom, setZoom] = useState<number>(0.85);
  const [showGuides, setShowGuides] = useState<boolean>(false);
  const [snapToCenter, setSnapToCenter] = useState<boolean>(true);
  const [activeSnapLines, setActiveSnapLines] = useState<{ x: boolean; y: boolean }>({ x: false, y: false });
  const [isDragging, setIsDragging] = useState<boolean>(false);
  const [dragStart, setDragStart] = useState<{ x: number; y: number; layerX: number; layerY: number }>({
    x: 0,
    y: 0,
    layerX: 0,
    layerY: 0,
  });

  const selectedLayer = project.layers.find((l) => l.id === project.selectedLayerId);
  const gradientDef = useMemo(
    () => parseCssGradientToSvg(project.background.gradient),
    [project.background.gradient]
  );

  // Auto-fit zoom on initial mount or aspect ratio change
  useEffect(() => {
    if (containerRef.current) {
      const containerW = containerRef.current.clientWidth - 80;
      const containerH = containerRef.current.clientHeight - 80;
      if (containerW > 0 && containerH > 0) {
        const scaleX = containerW / project.width;
        const scaleY = containerH / project.height;
        const autoFit = Math.min(Math.min(scaleX, scaleY), 1);
        setZoom(Number(autoFit.toFixed(2)));
      }
    }
  }, [project.width, project.height]);

  // Convert client mouse/touch point to SVG internal coordinate space
  const getSvgCoordinates = (clientX: number, clientY: number) => {
    if (!svgRef.current) return { x: 0, y: 0 };
    const pt = svgRef.current.createSVGPoint();
    pt.x = clientX;
    pt.y = clientY;
    const ctm = svgRef.current.getScreenCTM();
    if (!ctm) return { x: 0, y: 0 };
    const transformed = pt.matrixTransform(ctm.inverse());
    return { x: transformed.x, y: transformed.y };
  };

  const handlePointerDownLayer = (e: React.PointerEvent, layer: DesignLayer) => {
    if (layer.locked) return;
    e.stopPropagation();
    onSelectLayer(layer.id);

    onDragStart?.();

    const svgCoords = getSvgCoordinates(e.clientX, e.clientY);
    setIsDragging(true);
    setDragStart({
      x: svgCoords.x,
      y: svgCoords.y,
      layerX: layer.x,
      layerY: layer.y,
    });
  };

  const handlePointerMove = (e: React.PointerEvent) => {
    if (!isDragging || !selectedLayer || selectedLayer.locked) return;
    const svgCoords = getSvgCoordinates(e.clientX, e.clientY);
    const deltaX = svgCoords.x - dragStart.x;
    const deltaY = svgCoords.y - dragStart.y;

    let newX = Math.round(dragStart.layerX + deltaX);
    let newY = Math.round(dragStart.layerY + deltaY);
    let snappedX = false;
    let snappedY = false;

    if (snapToCenter) {
      const threshold = 12;
      const canvasCenterX = Math.round(project.width / 2);
      const canvasCenterY = Math.round(project.height / 2);

      if (selectedLayer.type === 'text') {
        if (Math.abs(newX - canvasCenterX) <= threshold) {
          newX = canvasCenterX;
          snappedX = true;
        }
        if (Math.abs(newY - canvasCenterY) <= threshold) {
          newY = canvasCenterY;
          snappedY = true;
        }
      } else {
        const layerCenterX = newX + (selectedLayer.width || 0) / 2;
        const layerCenterY = newY + (selectedLayer.height || 0) / 2;
        if (Math.abs(layerCenterX - canvasCenterX) <= threshold) {
          newX = Math.round(canvasCenterX - (selectedLayer.width || 0) / 2);
          snappedX = true;
        }
        if (Math.abs(layerCenterY - canvasCenterY) <= threshold) {
          newY = Math.round(canvasCenterY - (selectedLayer.height || 0) / 2);
          snappedY = true;
        }
      }
    }

    setActiveSnapLines({ x: snappedX, y: snappedY });

    const updater = onLiveUpdateLayer || onUpdateLayer;
    updater({
      ...selectedLayer,
      x: newX,
      y: newY,
    });
  };

  const handlePointerUp = () => {
    if (isDragging) {
      setIsDragging(false);
      setActiveSnapLines({ x: false, y: false });
      onDragEnd?.();
    }
  };

  const handleBackgroundClick = (e: React.MouseEvent) => {
    // If clicked empty canvas space, deselect layer
    if (e.target === svgRef.current || (e.target as HTMLElement).tagName === 'rect') {
      onSelectLayer(null);
    }
  };

  return (
    <div className="relative flex-1 h-full bg-slate-950 overflow-hidden flex flex-col select-none">
      {/* Undo/Redo & Zoom Viewport Toolbar */}
      <div className="absolute top-4 left-6 z-20 flex items-center gap-1.5 px-3 py-1.5 bg-slate-900/90 backdrop-blur-md border border-slate-800 rounded-lg text-xs shadow-lg">
        {/* Undo Button */}
        <button
          onClick={onUndo}
          disabled={!canUndo}
          className="p-1 hover:bg-slate-800 disabled:opacity-30 disabled:hover:bg-transparent rounded text-slate-300 hover:text-white transition-colors flex items-center gap-1 cursor-pointer disabled:cursor-not-allowed"
          title="Undo (Ctrl+Z)"
        >
          <Undo2 className="w-3.5 h-3.5" />
          <span className="text-[11px] font-medium hidden sm:inline">{t(UI_TRANSLATIONS.workspace.undo)}</span>
        </button>

        {/* Redo Button */}
        <button
          onClick={onRedo}
          disabled={!canRedo}
          className="p-1 hover:bg-slate-800 disabled:opacity-30 disabled:hover:bg-transparent rounded text-slate-300 hover:text-white transition-colors flex items-center gap-1 cursor-pointer disabled:cursor-not-allowed"
          title="Redo (Ctrl+Shift+Z / Ctrl+Y)"
        >
          <Redo2 className="w-3.5 h-3.5" />
          <span className="text-[11px] font-medium hidden sm:inline">{t(UI_TRANSLATIONS.workspace.redo)}</span>
        </button>

        <div className="w-[1px] h-3.5 bg-slate-800 mx-1" />

        {/* Zoom controls */}
        <button
          onClick={() => setZoom((z) => Math.max(0.3, z - 0.1))}
          className="p-1 hover:bg-slate-800 rounded text-slate-300 hover:text-white transition-colors"
          title="Zoom Out"
        >
          <ZoomOut className="w-3.5 h-3.5" />
        </button>
        <span className="w-11 text-center font-mono text-slate-300">{Math.round(zoom * 100)}%</span>
        <button
          onClick={() => setZoom((z) => Math.min(2.5, z + 0.1))}
          className="p-1 hover:bg-slate-800 rounded text-slate-300 hover:text-white transition-colors"
          title="Zoom In"
        >
          <ZoomIn className="w-3.5 h-3.5" />
        </button>
        <div className="w-[1px] h-3.5 bg-slate-800 mx-1" />
        <button
          onClick={() => {
            if (containerRef.current) {
              const scale = Math.min(
                (containerRef.current.clientWidth - 80) / project.width,
                (containerRef.current.clientHeight - 80) / project.height
              );
              setZoom(Number(Math.min(scale, 1).toFixed(2)));
            }
          }}
          className="p-1 hover:bg-slate-800 rounded text-slate-300 hover:text-white transition-colors flex items-center gap-1"
          title="Fit Canvas to Viewport"
        >
          <Maximize2 className="w-3.5 h-3.5" />
          <span className="text-[11px]">{t(UI_TRANSLATIONS.workspace.fit)}</span>
        </button>
        <div className="w-[1px] h-3.5 bg-slate-800 mx-1 hidden sm:block" />
        <button
          type="button"
          onClick={() => setShowGuides((g) => !g)}
          className={`p-1 rounded transition-colors flex items-center gap-1 cursor-pointer ${
            showGuides
              ? 'bg-sky-500/20 text-sky-300'
              : 'hover:bg-slate-800 text-slate-400 hover:text-white'
          }`}
          title="Toggle Print Safe Margin & Grid Guides"
        >
          <Grid3x3 className="w-3.5 h-3.5" />
          <span className="text-[11px] hidden md:inline">{t(UI_TRANSLATIONS.workspace.guides)}</span>
        </button>

        <button
          type="button"
          onClick={() => setSnapToCenter((s) => !s)}
          className={`p-1 rounded transition-colors flex items-center gap-1 cursor-pointer ${
            snapToCenter
              ? 'bg-amber-500/20 text-amber-300'
              : 'hover:bg-slate-800 text-slate-400 hover:text-white'
          }`}
          title="Toggle Smart Snap-to-Center"
        >
          <Magnet className="w-3.5 h-3.5" />
          <span className="text-[11px] hidden md:inline">{t(UI_TRANSLATIONS.workspace.snap)}</span>
        </button>

        <div className="w-[1px] h-3.5 bg-slate-800 mx-1 hidden sm:block" />
        <span className="text-[11px] text-slate-400 hidden sm:inline font-mono tabular-nums">
          {project.width} × {project.height} px
        </span>

        {onForceSave && (
          <>
            <div className="w-[1px] h-3.5 bg-slate-800 mx-1" />
            <button
              type="button"
              onClick={onForceSave}
              className="p-1 hover:bg-slate-800 rounded text-slate-300 hover:text-white transition-colors flex items-center gap-1 cursor-pointer"
              title="Auto-save enabled (Ctrl+S)"
            >
              <Check
                className={`w-3.5 h-3.5 ${
                  saveStatus === 'error'
                    ? 'text-rose-400'
                    : saveStatus === 'saving'
                    ? 'text-amber-400'
                    : 'text-emerald-400'
                }`}
              />
              <span className="text-[11px] text-slate-400 hidden md:inline">
                {saveStatus === 'saving'
                  ? pickText(lang, { en: 'Saving...', hi: 'सेव हो रहा...', bn: 'সেভ হচ্ছে...' })
                  : saveStatus === 'error'
                  ? pickText(lang, { en: 'Storage Full', hi: 'स्टोरेज भरा', bn: 'স্টোরেজ পূর্ণ' })
                  : pickText(lang, { en: 'Saved', hi: 'सेव्ड', bn: 'সেভড' })}
              </span>
            </button>
          </>
        )}

        {onOpenShortcuts && (
          <button
            type="button"
            onClick={onOpenShortcuts}
            className="p-1 hover:bg-slate-800 rounded text-slate-400 hover:text-amber-300 transition-colors hidden sm:flex items-center cursor-pointer"
            title="Keyboard Shortcuts (?)"
          >
            <Keyboard className="w-3.5 h-3.5" />
          </button>
        )}

        {onOpenExport && (
          <button
            type="button"
            onClick={onOpenExport}
            className="p-1 hover:bg-slate-800 rounded text-amber-400 hover:text-amber-300 transition-colors flex items-center cursor-pointer"
            title="Export & Social Share (Ctrl+E)"
          >
            <Share2 className="w-3.5 h-3.5" />
          </button>
        )}
      </div>

      {/* Main interactive scroll viewport */}
      <div
        ref={containerRef}
        className="flex-1 w-full h-full overflow-auto flex items-center justify-center p-8 cursor-default"
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
      >
        <div
          className="relative transition-transform duration-75 shadow-2xl rounded-sm ring-1 ring-slate-800/80 bg-slate-900"
          style={{
            width: project.width * zoom,
            height: project.height * zoom,
          }}
        >
          <svg
            ref={svgRef}
            viewBox={`0 0 ${project.width} ${project.height}`}
            width={project.width * zoom}
            height={project.height * zoom}
            className="w-full h-full block overflow-visible"
            onClick={handleBackgroundClick}
          >
            <defs>
              {/* Drop Shadow filter for text and badges */}
              <filter id="layer-drop-shadow" x="-30%" y="-30%" width="160%" height="160%">
                <feDropShadow dx="0" dy="4" stdDeviation="6" floodColor="#000000" floodOpacity="0.75" />
              </filter>
              <filter id="heavy-glow" x="-40%" y="-40%" width="180%" height="180%">
                <feDropShadow dx="0" dy="2" stdDeviation="12" floodColor="#F59E0B" floodOpacity="0.5" />
              </filter>
              {/* Native SVG Linear Gradient definition */}
              {gradientDef && (
                <linearGradient
                  id="bg-canvas-gradient"
                  x1={gradientDef.x1}
                  y1={gradientDef.y1}
                  x2={gradientDef.x2}
                  y2={gradientDef.y2}
                >
                  {gradientDef.stops.map((stop, idx) => (
                    <stop key={idx} offset={stop.offset} stopColor={stop.color} />
                  ))}
                </linearGradient>
              )}
            </defs>

            {/* Background Layer */}
            <g id="canvas-background">
              {project.background.type === 'solid' && (
                <rect
                  x="0"
                  y="0"
                  width={project.width}
                  height={project.height}
                  fill={project.background.color || '#0f172a'}
                />
              )}

              {project.background.type === 'gradient' && (
                <rect
                  x="0"
                  y="0"
                  width={project.width}
                  height={project.height}
                  fill={gradientDef ? 'url(#bg-canvas-gradient)' : '#1e1b4b'}
                />
              )}

              {/* Background Image (AI-generated or user upload) */}
              {project.background.imageUrl && (
                <image
                  href={project.background.imageUrl}
                  x="0"
                  y="0"
                  width={project.width}
                  height={project.height}
                  preserveAspectRatio="xMidYMid slice"
                  style={{
                    filter: project.background.blur > 0 ? `blur(${project.background.blur}px)` : undefined,
                  }}
                />
              )}

              {/* Scrim Overlay for contrast */}
              {project.background.scrimOpacity > 0 && (
                <rect
                  x="0"
                  y="0"
                  width={project.width}
                  height={project.height}
                  fill={project.background.scrimColor || '#000000'}
                  fillOpacity={project.background.scrimOpacity}
                  pointerEvents="none"
                />
              )}
            </g>

            {/* Render Layers in order */}
            {project.layers.map((layer) => {
              if (layer.visible === false) return null;
              const isSelected = layer.id === project.selectedLayerId;
              const rotOriginX = layer.type === 'text' ? layer.x : layer.x + (layer.width || 0) / 2;
              const rotOriginY = layer.type === 'text' ? layer.y : layer.y + (layer.height || 0) / 2;

              return (
                <g
                  key={layer.id}
                  id={`layer-${layer.id}`}
                  transform={`rotate(${layer.rotation || 0} ${rotOriginX} ${rotOriginY})`}
                  opacity={layer.opacity ?? 1}
                  className="cursor-move"
                  onPointerDown={(e) => handlePointerDownLayer(e, layer)}
                >
                  {/* TEXT LAYER */}
                  {layer.type === 'text' && (
                    <RenderTextLayer layer={layer as TextLayer} isSelected={isSelected} />
                  )}

                  {/* MOTIF LAYER */}
                  {layer.type === 'motif' && (
                    <RenderMotifLayer layer={layer as MotifLayer} isSelected={isSelected} />
                  )}

                  {/* SHAPE LAYER */}
                  {layer.type === 'shape' && (
                    <RenderShapeLayer layer={layer as ShapeLayer} isSelected={isSelected} />
                  )}

                  {/* IMAGE LAYER */}
                  {layer.type === 'image' && (
                    <RenderImageLayer layer={layer as ImageLayer} isSelected={isSelected} />
                  )}

                  {/* QR CODE LAYER */}
                  {layer.type === 'qrcode' && (
                    <RenderQrCodeLayer layer={layer as QrCodeLayer} isSelected={isSelected} />
                  )}

                  {/* Selection Bounding Box & Handles */}
                  {isSelected && (
                    <SelectionHighlight layer={layer} isDragging={isDragging} />
                  )}
                </g>
              );
            })}
          </svg>

          {/* Non-exported Safe Margin, Grid & Snap Guides Overlay */}
          {(showGuides || activeSnapLines.x || activeSnapLines.y) && (
            <svg
              viewBox={`0 0 ${project.width} ${project.height}`}
              width={project.width * zoom}
              height={project.height * zoom}
              className="pointer-events-none absolute inset-0 w-full h-full"
            >
              {showGuides && (
                <g opacity="0.55">
                  {/* 4% Print Safe Margin */}
                  <rect
                    x={project.width * 0.04}
                    y={project.height * 0.04}
                    width={project.width * 0.92}
                    height={project.height * 0.92}
                    fill="none"
                    stroke="#38BDF8"
                    strokeWidth={Math.max(project.width * 0.0015, 1.5)}
                    strokeDasharray="8 6"
                  />
                  {/* Rule of Thirds */}
                  <line
                    x1={project.width / 3}
                    y1={0}
                    x2={project.width / 3}
                    y2={project.height}
                    stroke="#94A3B8"
                    strokeWidth={1}
                    strokeDasharray="4 6"
                  />
                  <line
                    x1={(project.width * 2) / 3}
                    y1={0}
                    x2={(project.width * 2) / 3}
                    y2={project.height}
                    stroke="#94A3B8"
                    strokeWidth={1}
                    strokeDasharray="4 6"
                  />
                  <line
                    x1={0}
                    y1={project.height / 3}
                    x2={project.width}
                    y2={project.height / 3}
                    stroke="#94A3B8"
                    strokeWidth={1}
                    strokeDasharray="4 6"
                  />
                  <line
                    x1={0}
                    y1={(project.height * 2) / 3}
                    x2={project.width}
                    y2={(project.height * 2) / 3}
                    stroke="#94A3B8"
                    strokeWidth={1}
                    strokeDasharray="4 6"
                  />
                </g>
              )}

              {/* Center Snap Guides */}
              {(activeSnapLines.x || showGuides) && (
                <line
                  x1={project.width / 2}
                  y1={0}
                  x2={project.width / 2}
                  y2={project.height}
                  stroke={activeSnapLines.x ? '#F59E0B' : '#38BDF8'}
                  strokeWidth={activeSnapLines.x ? 2.5 : 1}
                  strokeDasharray={activeSnapLines.x ? undefined : '6 6'}
                  opacity={activeSnapLines.x ? 0.95 : 0.45}
                />
              )}
              {(activeSnapLines.y || showGuides) && (
                <line
                  x1={0}
                  y1={project.height / 2}
                  x2={project.width}
                  y2={project.height / 2}
                  stroke={activeSnapLines.y ? '#F59E0B' : '#38BDF8'}
                  strokeWidth={activeSnapLines.y ? 2.5 : 1}
                  strokeDasharray={activeSnapLines.y ? undefined : '6 6'}
                  opacity={activeSnapLines.y ? 0.95 : 0.45}
                />
              )}
            </svg>
          )}
        </div>
      </div>
    </div>
  );
};

// Sub-renderer for Text Layers with Bengali font styling & background badge
const RenderTextLayer: React.FC<{ layer: TextLayer; isSelected: boolean }> = ({ layer }) => {
  const textAnchor =
    layer.textAlign === 'center' ? 'middle' : layer.textAlign === 'right' ? 'end' : 'start';

  // Calculate approximate bounding box for text background pill
  const approxCharWidth = layer.fontSize * 0.58;
  const textLen = (layer.text || '').length;
  const estimatedWidth = Math.max(textLen * approxCharWidth + (layer.letterSpacing || 0) * textLen, 80);
  const estimatedHeight = layer.fontSize * (layer.lineHeight || 1.2);

  const padX = layer.bgBadgePaddingX ?? 24;
  const padY = layer.bgBadgePaddingY ?? 8;
  const boxWidth = estimatedWidth + padX * 2;
  const boxHeight = estimatedHeight + padY * 2;

  let badgeX = layer.x;
  if (textAnchor === 'middle') {
    badgeX = layer.x - boxWidth / 2;
  } else if (textAnchor === 'end') {
    badgeX = layer.x - boxWidth;
  }

  const badgeY = layer.y - boxHeight / 2;

  return (
    <g>
      {/* Background Badge / Ribbon */}
      {layer.hasBgBadge && (
        <rect
          x={badgeX}
          y={badgeY}
          width={boxWidth}
          height={boxHeight}
          rx={layer.bgBadgeRadius ?? 8}
          fill={layer.bgBadgeColor || '#F59E0B'}
          filter="url(#layer-drop-shadow)"
        />
      )}

      {/* Main Text Element with SVG filter and Indic font rendering */}
      <text
        x={layer.x}
        y={layer.y}
        textAnchor={textAnchor}
        dominantBaseline="central"
        fontFamily={layer.fontFamily || 'Noto Sans Bengali'}
        fontSize={layer.fontSize || 32}
        fontWeight={layer.fontWeight || '700'}
        fontStyle={layer.fontStyle || 'normal'}
        fill={layer.color || '#FFFFFF'}
        stroke={layer.strokeColor || 'none'}
        strokeWidth={layer.strokeWidth || 0}
        letterSpacing={`${layer.letterSpacing || 0}px`}
        filter={layer.hasShadow ? 'url(#layer-drop-shadow)' : undefined}
        style={{
          textShadow: layer.hasShadow
            ? `${layer.shadowOffsetX || 0}px ${layer.shadowOffsetY || 4}px ${layer.shadowBlur || 8}px ${
                layer.shadowColor || 'rgba(0,0,0,0.8)'
              }`
            : undefined,
        }}
      >
        {layer.text}
      </text>
    </g>
  );
};

// Sub-renderer for Indic motifs (Diya, Lotus, Kalash, Alpona, Verified seal, etc.)
const RenderMotifLayer: React.FC<{ layer: MotifLayer; isSelected: boolean }> = ({ layer }) => {
  const motif = INDIC_MOTIFS[layer.motifKey];
  if (!motif) return null;

  return (
    <svg
      x={layer.x}
      y={layer.y}
      width={layer.width}
      height={layer.height}
      viewBox={motif.viewBox}
      className="overflow-visible"
    >
      {motif.render(layer.fillColor, layer.strokeColor, layer.strokeWidth)}
    </svg>
  );
};

// Sub-renderer for geometric & frame shapes
const RenderShapeLayer: React.FC<{ layer: ShapeLayer; isSelected: boolean }> = ({ layer }) => {
  if (layer.shapeType === 'circle') {
    const r = Math.min(layer.width, layer.height) / 2;
    return (
      <circle
        cx={layer.x + layer.width / 2}
        cy={layer.y + layer.height / 2}
        r={r}
        fill={layer.fillColor}
        stroke={layer.strokeColor}
        strokeWidth={layer.strokeWidth || 0}
      />
    );
  }

  return (
    <rect
      x={layer.x}
      y={layer.y}
      width={layer.width}
      height={layer.height}
      rx={layer.borderRadius || 0}
      fill={layer.fillColor}
      stroke={layer.strokeColor}
      strokeWidth={layer.strokeWidth || 0}
    />
  );
};

// Sub-renderer for image elements (supports crisp rounded/circle passport photo clipping for ID cards)
const RenderImageLayer: React.FC<{ layer: ImageLayer; isSelected: boolean }> = ({ layer }) => {
  const clipShape = layer.clipShape || 'rect';
  const rx = clipShape === 'rounded' ? layer.borderRadius ?? 18 : 0;
  const clipId = `img-clip-${layer.id.replace(/[^a-zA-Z0-9_-]/g, '')}`;
  const borderWidth = layer.borderWidth || 0;
  const cx = layer.x + layer.width / 2;
  const cy = layer.y + layer.height / 2;
  const r = Math.min(layer.width, layer.height) / 2;

  return (
    <g>
      {clipShape !== 'rect' && (
        <defs>
          <clipPath id={clipId}>
            {clipShape === 'circle' ? (
              <circle cx={cx} cy={cy} r={r} />
            ) : (
              <rect x={layer.x} y={layer.y} width={layer.width} height={layer.height} rx={rx} />
            )}
          </clipPath>
        </defs>
      )}
      <image
        href={layer.src}
        x={layer.x}
        y={layer.y}
        width={layer.width}
        height={layer.height}
        preserveAspectRatio="xMidYMid slice"
        clipPath={clipShape !== 'rect' ? `url(#${clipId})` : undefined}
      />
      {borderWidth > 0 && clipShape === 'circle' && (
        <circle
          cx={cx}
          cy={cy}
          r={r}
          fill="none"
          stroke={layer.borderColor || '#FFFFFF'}
          strokeWidth={borderWidth}
        />
      )}
      {borderWidth > 0 && clipShape !== 'circle' && (
        <rect
          x={layer.x}
          y={layer.y}
          width={layer.width}
          height={layer.height}
          rx={rx}
          fill="none"
          stroke={layer.borderColor || '#FFFFFF'}
          strokeWidth={borderWidth}
        />
      )}
    </g>
  );
};

// Sub-renderer for QR Code layers (UPI payments, WhatsApp, URLs)
const RenderQrCodeLayer: React.FC<{ layer: QrCodeLayer; isSelected: boolean }> = ({ layer }) => {
  const qrSvg = useMemo(() => {
    return generateQrSvgPath(layer.content || 'upi://pay?pa=bharatdesign@upi', 'Q');
  }, [layer.content]);

  const hasBadge = Boolean(layer.badgeLabel && layer.badgeLabel.trim());
  const badgeHeight = hasBadge ? Math.round(layer.height * 0.18) : 0;
  const padding = Math.max(Math.round(layer.width * 0.06), 8);
  const qrSize = Math.max(Math.min(layer.width - padding * 2, layer.height - padding * 2 - badgeHeight), 20);
  const scale = qrSize / (qrSvg.size || 25);

  const qrOffsetX = layer.x + (layer.width - qrSize) / 2;
  const qrOffsetY = layer.y + padding;

  const centerSize = Math.round(qrSize * 0.22);
  const centerPos = qrSize / 2;

  return (
    <g>
      {/* Outer Card Background */}
      <rect
        x={layer.x}
        y={layer.y}
        width={layer.width}
        height={layer.height}
        rx={Math.max(Math.round(layer.width * 0.05), 8)}
        fill={layer.bgColor || '#FFFFFF'}
        stroke="#CBD5E1"
        strokeWidth="1.5"
        filter="url(#layer-drop-shadow)"
      />

      {/* QR Code Matrix Modules */}
      <g transform={`translate(${qrOffsetX}, ${qrOffsetY}) scale(${scale})`}>
        <path d={qrSvg.pathData} fill={layer.fgColor || '#0F172A'} />
      </g>

      {/* Center Icon Badge */}
      {layer.centerIcon === 'upi' && (
        <g transform={`translate(${qrOffsetX + centerPos}, ${qrOffsetY + centerPos})`}>
          <rect
            x={-centerSize / 2 - 4}
            y={-centerSize / 2 + 2}
            width={centerSize + 8}
            height={centerSize - 4}
            rx={4}
            fill="#FFFFFF"
            stroke="#94A3B8"
            strokeWidth="1.5"
          />
          <text
            x="0"
            y="3"
            textAnchor="middle"
            dominantBaseline="middle"
            fontFamily="system-ui, sans-serif"
            fontWeight="900"
            fontSize={Math.max(Math.round(centerSize * 0.4), 10)}
            fill="#0F172A"
          >
            UPI
          </text>
        </g>
      )}

      {layer.centerIcon === 'rupee' && (
        <g transform={`translate(${qrOffsetX + centerPos}, ${qrOffsetY + centerPos})`}>
          <circle
            cx="0"
            cy="0"
            r={centerSize / 2}
            fill="#F59E0B"
            stroke="#FFFFFF"
            strokeWidth="2"
          />
          <text
            x="0"
            y="1"
            textAnchor="middle"
            dominantBaseline="middle"
            fontFamily="system-ui, sans-serif"
            fontWeight="900"
            fontSize={Math.max(Math.round(centerSize * 0.6), 12)}
            fill="#FFFFFF"
          >
            ₹
          </text>
        </g>
      )}

      {layer.centerIcon === 'whatsapp' && (
        <g transform={`translate(${qrOffsetX + centerPos}, ${qrOffsetY + centerPos})`}>
          <circle
            cx="0"
            cy="0"
            r={centerSize / 2}
            fill="#10B981"
            stroke="#FFFFFF"
            strokeWidth="2"
          />
          <text
            x="0"
            y="1"
            textAnchor="middle"
            dominantBaseline="middle"
            fontFamily="system-ui, sans-serif"
            fontWeight="900"
            fontSize={Math.max(Math.round(centerSize * 0.45), 10)}
            fill="#FFFFFF"
          >
            WA
          </text>
        </g>
      )}

      {/* Bottom Text Pill Label */}
      {hasBadge && (
        <g>
          <rect
            x={layer.x + padding}
            y={layer.y + layer.height - badgeHeight - padding / 2}
            width={layer.width - padding * 2}
            height={badgeHeight}
            rx={Math.max(Math.round(badgeHeight * 0.25), 4)}
            fill="#0F172A"
          />
          <text
            x={layer.x + layer.width / 2}
            y={layer.y + layer.height - badgeHeight / 2 - padding / 2 + 1}
            textAnchor="middle"
            dominantBaseline="middle"
            fontFamily="'Hind Siliguri', 'Noto Sans Bengali', 'Noto Sans Devanagari', 'Hind', sans-serif"
            fontWeight="700"
            fontSize={Math.max(Math.round(badgeHeight * 0.45), 10)}
            fill="#FFFFFF"
          >
            {layer.badgeLabel}
          </text>
        </g>
      )}
    </g>
  );
};

// Visual bounding box indicator for selected layer
const SelectionHighlight: React.FC<{ layer: DesignLayer; isDragging: boolean }> = ({ layer, isDragging }) => {
  let boxX = layer.x;
  let boxY = layer.y;
  let boxW = layer.width;
  let boxH = layer.height;

  // Approximate for text layer if width/height not explicitly tracked
  if (layer.type === 'text') {
    const textLayer = layer as TextLayer;
    const approxW = Math.max((textLayer.text || '').length * (textLayer.fontSize * 0.6), 120);
    const approxH = textLayer.fontSize * 1.3;
    if (textLayer.textAlign === 'center') {
      boxX = layer.x - approxW / 2;
    } else if (textLayer.textAlign === 'right') {
      boxX = layer.x - approxW;
    }
    boxY = layer.y - approxH / 2;
    boxW = approxW;
    boxH = approxH;
  }

  return (
    <g pointerEvents="none">
      <rect
        x={boxX - 4}
        y={boxY - 4}
        width={boxW + 8}
        height={boxH + 8}
        fill="none"
        stroke="#F59E0B"
        strokeWidth="1.5"
        strokeDasharray="4 3"
        opacity={isDragging ? 0.9 : 0.75}
      />
      {/* Corner indicator dots */}
      <circle cx={boxX - 4} cy={boxY - 4} r="4" fill="#F59E0B" stroke="#000" strokeWidth="1" />
      <circle cx={boxX + boxW + 4} cy={boxY - 4} r="4" fill="#F59E0B" stroke="#000" strokeWidth="1" />
      <circle cx={boxX - 4} cy={boxY + boxH + 4} r="4" fill="#F59E0B" stroke="#000" strokeWidth="1" />
      <circle cx={boxX + boxW + 4} cy={boxY + boxH + 4} r="4" fill="#F59E0B" stroke="#000" strokeWidth="1" />
    </g>
  );
};
