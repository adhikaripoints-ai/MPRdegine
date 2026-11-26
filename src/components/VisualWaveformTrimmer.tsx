import React, { useRef, useEffect, useState, useCallback } from 'react';
import { Scissors, RotateCcw, Undo2, MoveHorizontal } from 'lucide-react';
import { useLanguage, pickText } from '../i18n/LanguageContext';
import { formatAudioTime } from '../utils/audioStudio';

interface VisualWaveformTrimmerProps {
  peaks: number[];
  duration: number;
  trimStartSec: number;
  trimEndSec: number;
  playheadSec: number;
  compareOriginal: boolean;
  canRestoreOriginal?: boolean;
  onChangeTrim: (startSec: number, endSec: number) => void;
  onSeek: (sec: number) => void;
  onCropApply: () => void;
  onResetTrim: () => void;
  onRestoreOriginal?: () => void;
}

type DragTarget = 'start' | 'end' | 'window' | 'seek' | null;

export const VisualWaveformTrimmer: React.FC<VisualWaveformTrimmerProps> = ({
  peaks,
  duration,
  trimStartSec,
  trimEndSec,
  playheadSec,
  compareOriginal,
  canRestoreOriginal,
  onChangeTrim,
  onSeek,
  onCropApply,
  onResetTrim,
  onRestoreOriginal,
}) => {
  const { lang } = useLanguage();
  const trackRef = useRef<HTMLDivElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  const [dragTarget, setDragTarget] = useState<DragTarget>(null);
  const dragOriginRef = useRef<{
    clientX: number;
    startSec: number;
    endSec: number;
  }>({ clientX: 0, startSec: 0, endSec: 0 });

  const safeDur = Math.max(0.1, duration);
  const clampedStart = Math.max(0, Math.min(trimStartSec, safeDur - 0.05));
  const clampedEnd = Math.max(clampedStart + 0.05, Math.min(trimEndSec || safeDur, safeDur));

  const startPct = (clampedStart / safeDur) * 100;
  const endPct = (clampedEnd / safeDur) * 100;
  const playheadPct = Math.max(0, Math.min(100, (playheadSec / safeDur) * 100));
  const selectionLen = Math.max(0, clampedEnd - clampedStart);
  const isTrimmed = clampedStart > 0.02 || clampedEnd < safeDur - 0.02;

  // Render full-clip waveform bars with active region & playhead highlights
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const w = canvas.width;
    const h = canvas.height;
    ctx.clearRect(0, 0, w, h);

    // Horizontal center baseline
    ctx.strokeStyle = 'rgba(148, 163, 184, 0.16)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(0, h / 2);
    ctx.lineTo(w, h / 2);
    ctx.stroke();

    if (peaks.length === 0) return;

    const step = w / peaks.length;
    const barW = Math.max(2, step - 1.5);
    const startRatio = clampedStart / safeDur;
    const endRatio = clampedEnd / safeDur;
    const headRatio = Math.max(0, Math.min(1, playheadSec / safeDur));

    peaks.forEach((p, idx) => {
      const ratio = (idx + 0.5) / peaks.length;
      const x = idx * step;
      const barH = Math.max(4, p * (h - 18));
      const y = (h - barH) / 2;

      const inSelection = ratio >= startRatio && ratio <= endRatio;
      const played = inSelection && ratio <= headRatio;

      if (!inSelection) {
        ctx.fillStyle = '#334155'; // Muted cropped-out bars
      } else if (played) {
        ctx.fillStyle = '#fbbf24'; // Amber played progress
      } else {
        ctx.fillStyle = compareOriginal ? '#38bdf8' : '#10b981';
      }

      ctx.beginPath();
      ctx.roundRect(x, y, barW, barH, 2);
      ctx.fill();
    });
  }, [peaks, clampedStart, clampedEnd, playheadSec, safeDur, compareOriginal]);

  const clientXToSeconds = useCallback(
    (clientX: number) => {
      const el = trackRef.current;
      if (!el) return 0;
      const rect = el.getBoundingClientRect();
      const ratio = Math.max(0, Math.min(1, (clientX - rect.left) / Math.max(1, rect.width)));
      return Number((ratio * safeDur).toFixed(2));
    },
    [safeDur]
  );

  const handlePointerDownTrack = (e: React.PointerEvent<HTMLDivElement>) => {
    const sec = clientXToSeconds(e.clientX);
    setDragTarget('seek');
    onSeek(Math.max(clampedStart, Math.min(clampedEnd, sec)));
    e.currentTarget.setPointerCapture(e.pointerId);
  };

  const handlePointerDownHandle = (
    target: Exclude<DragTarget, null>,
    e: React.PointerEvent<HTMLElement>
  ) => {
    e.stopPropagation();
    setDragTarget(target);
    dragOriginRef.current = {
      clientX: e.clientX,
      startSec: clampedStart,
      endSec: clampedEnd,
    };
    trackRef.current?.setPointerCapture(e.pointerId);
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!dragTarget) return;
    const minSpan = Math.min(0.15, safeDur * 0.1);

    if (dragTarget === 'start') {
      const sec = clientXToSeconds(e.clientX);
      const nextStart = Math.max(0, Math.min(sec, clampedEnd - minSpan));
      onChangeTrim(Number(nextStart.toFixed(2)), clampedEnd);
      if (playheadSec < nextStart) onSeek(nextStart);
    } else if (dragTarget === 'end') {
      const sec = clientXToSeconds(e.clientX);
      const nextEnd = Math.min(safeDur, Math.max(sec, clampedStart + minSpan));
      onChangeTrim(clampedStart, Number(nextEnd.toFixed(2)));
      if (playheadSec > nextEnd) onSeek(nextEnd);
    } else if (dragTarget === 'window') {
      const el = trackRef.current;
      if (!el) return;
      const rect = el.getBoundingClientRect();
      const deltaSec = ((e.clientX - dragOriginRef.current.clientX) / Math.max(1, rect.width)) * safeDur;
      const span = dragOriginRef.current.endSec - dragOriginRef.current.startSec;
      let nextStart = dragOriginRef.current.startSec + deltaSec;
      nextStart = Math.max(0, Math.min(nextStart, safeDur - span));
      const nextEnd = nextStart + span;
      onChangeTrim(Number(nextStart.toFixed(2)), Number(nextEnd.toFixed(2)));
    } else if (dragTarget === 'seek') {
      const sec = clientXToSeconds(e.clientX);
      onSeek(Math.max(clampedStart, Math.min(clampedEnd, sec)));
    }
  };

  const handlePointerUp = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!dragTarget) return;
    setDragTarget(null);
    try {
      e.currentTarget.releasePointerCapture(e.pointerId);
    } catch {
      // ignore if not captured
    }
  };

  // Build 5 clean timeline tick labels
  const ticks = [0, 0.25, 0.5, 0.75, 1].map((r) => formatAudioTime(r * safeDur));

  return (
    <div className="space-y-2.5">
      {/* Timeline Ruler */}
      <div className="flex items-center justify-between text-[10px] font-mono text-slate-500 px-0.5 select-none">
        {ticks.map((label, i) => (
          <span key={i}>{label}</span>
        ))}
      </div>

      {/* Interactive Waveform Trimmer Track */}
      <div
        ref={trackRef}
        onPointerDown={handlePointerDownTrack}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        onPointerCancel={handlePointerUp}
        className="relative h-28 sm:h-32 w-full rounded-xl bg-slate-900 border border-slate-800 overflow-hidden select-none touch-none cursor-crosshair"
      >
        <canvas
          ref={canvasRef}
          width={920}
          height={128}
          className="w-full h-full block pointer-events-none"
        />

        {/* Excluded Left Region Mask */}
        {startPct > 0 && (
          <div
            style={{ width: `${startPct}%` }}
            className="absolute inset-y-0 left-0 bg-slate-950/70 border-r border-amber-400/30 pointer-events-none"
          />
        )}

        {/* Excluded Right Region Mask */}
        {endPct < 100 && (
          <div
            style={{ left: `${endPct}%`, right: 0 }}
            className="absolute inset-y-0 bg-slate-950/70 border-l border-amber-400/30 pointer-events-none"
          />
        )}

        {/* Active Selection Frame + Draggable Top Move Bar */}
        <div
          style={{ left: `${startPct}%`, width: `${Math.max(1, endPct - startPct)}%` }}
          className="absolute inset-y-0 border-y-2 border-amber-400/80 pointer-events-none"
        >
          {isTrimmed && (
            <button
              type="button"
              onPointerDown={(e) => handlePointerDownHandle('window', e)}
              title="Drag selection window"
              className="pointer-events-auto absolute top-0 left-1/2 -translate-x-1/2 px-2 py-0.5 bg-amber-400 text-slate-950 rounded-b-md text-[9px] font-extrabold flex items-center gap-1 shadow cursor-grab active:cursor-grabbing"
            >
              <MoveHorizontal className="w-3 h-3" />
              <span>{formatAudioTime(selectionLen)}s</span>
            </button>
          )}
        </div>

        {/* Left Trim Handle (Start / In) */}
        <div
          onPointerDown={(e) => handlePointerDownHandle('start', e)}
          role="slider"
          aria-label="Trim Start"
          aria-valuemin={0}
          aria-valuemax={clampedEnd}
          aria-valuenow={clampedStart}
          style={{ left: `calc(${startPct}% - 8px)` }}
          className="absolute inset-y-0 w-4 flex items-center justify-center cursor-ew-resize z-20 group"
        >
          <div className="w-1.5 h-full bg-amber-400 group-hover:bg-amber-300 shadow-[0_0_10px_rgba(251,191,36,0.5)]" />
          <div className="absolute top-1/2 -translate-y-1/2 w-3.5 h-9 rounded-md bg-amber-400 group-hover:bg-amber-300 border border-slate-950 flex flex-col items-center justify-center gap-0.5 shadow-md">
            <span className="w-0.5 h-1 rounded-full bg-slate-950" />
            <span className="w-0.5 h-1 rounded-full bg-slate-950" />
            <span className="w-0.5 h-1 rounded-full bg-slate-950" />
          </div>
        </div>

        {/* Right Trim Handle (End / Out) */}
        <div
          onPointerDown={(e) => handlePointerDownHandle('end', e)}
          role="slider"
          aria-label="Trim End"
          aria-valuemin={clampedStart}
          aria-valuemax={safeDur}
          aria-valuenow={clampedEnd}
          style={{ left: `calc(${endPct}% - 8px)` }}
          className="absolute inset-y-0 w-4 flex items-center justify-center cursor-ew-resize z-20 group"
        >
          <div className="w-1.5 h-full bg-rose-400 group-hover:bg-rose-300 shadow-[0_0_10px_rgba(251,113,133,0.5)]" />
          <div className="absolute top-1/2 -translate-y-1/2 w-3.5 h-9 rounded-md bg-rose-400 group-hover:bg-rose-300 border border-slate-950 flex flex-col items-center justify-center gap-0.5 shadow-md">
            <span className="w-0.5 h-1 rounded-full bg-slate-950" />
            <span className="w-0.5 h-1 rounded-full bg-slate-950" />
            <span className="w-0.5 h-1 rounded-full bg-slate-950" />
          </div>
        </div>

        {/* Live Playhead Needle */}
        <div
          style={{ left: `${playheadPct}%` }}
          className="absolute inset-y-0 w-0.5 bg-white shadow-[0_0_8px_rgba(255,255,255,0.85)] pointer-events-none z-10"
        >
          <div className="w-2.5 h-2.5 -ml-[4px] -mt-0.5 rotate-45 bg-white border border-slate-950" />
        </div>
      </div>

      {/* Trimmer Controls & Crop Actions */}
      <div className="flex flex-wrap items-center justify-between gap-2 text-[11px]">
        <div className="flex flex-wrap items-center gap-2 font-mono">
          <span className="px-2 py-1 rounded-lg bg-amber-500/10 border border-amber-500/30 text-amber-300">
            In: {formatAudioTime(clampedStart)}s
          </span>
          <span className="px-2 py-1 rounded-lg bg-emerald-500/10 border border-emerald-500/30 text-emerald-300 font-bold">
            {pickText(lang, { en: 'Selected', hi: 'चयनित', bn: 'সিলেক্টেড' })}:{' '}
            {formatAudioTime(selectionLen)}s
          </span>
          <span className="px-2 py-1 rounded-lg bg-rose-500/10 border border-rose-500/30 text-rose-300">
            Out: {formatAudioTime(clampedEnd)}s
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          {isTrimmed && (
            <>
              <button
                type="button"
                onClick={onCropApply}
                className="px-2.5 py-1.5 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold flex items-center gap-1 shadow cursor-pointer"
              >
                <Scissors className="w-3.5 h-3.5" />
                <span>
                  {pickText(lang, {
                    en: 'Crop Selection',
                    hi: 'क्रॉप लागू करें',
                    bn: 'সিলেকশন ক্রপ করুন',
                  })}
                </span>
              </button>
              <button
                type="button"
                onClick={onResetTrim}
                className="px-2.5 py-1.5 rounded-lg bg-slate-900 border border-slate-700 hover:border-slate-500 text-slate-200 font-semibold flex items-center gap-1 cursor-pointer"
              >
                <RotateCcw className="w-3 h-3" />
                <span>
                  {pickText(lang, { en: 'Clear Trim', hi: 'ट्रिम हटाएँ', bn: 'ট্রিম রিসেট' })}
                </span>
              </button>
            </>
          )}

          {canRestoreOriginal && onRestoreOriginal && (
            <button
              type="button"
              onClick={onRestoreOriginal}
              className="px-2.5 py-1.5 rounded-lg bg-slate-900 border border-sky-500/40 hover:border-sky-400 text-sky-300 font-semibold flex items-center gap-1 cursor-pointer"
            >
              <Undo2 className="w-3.5 h-3.5" />
              <span>
                {pickText(lang, {
                  en: 'Restore Uncropped',
                  hi: 'मूल क्लिप वापस लाएँ',
                  bn: 'আসল ক্লিপ ফিরিয়ে আনুন',
                })}
              </span>
            </button>
          )}
        </div>
      </div>
    </div>
  );
};
