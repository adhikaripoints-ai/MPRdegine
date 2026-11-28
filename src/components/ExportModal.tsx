import React, { useState, useEffect } from 'react';
import { X, Download, Copy, Check, Crown, Share2, ExternalLink, FileText } from 'lucide-react';
import { DesignProject } from '../types/design';
import { useLanguage, pickText, UI_TRANSLATIONS } from '../i18n/LanguageContext';
import { useSubscription } from '../contexts/SubscriptionContext';
import { useAuth } from '../contexts/AuthContext';
import { authFetch } from '../utils/authFetch';
import {
  renderSvgToPngBytes,
  createPdfFromImages,
  triggerPdfDownload,
  PdfPagePreset,
} from '../utils/pdfStudio';

interface ExportModalProps {
  isOpen: boolean;
  onClose: () => void;
  project: DesignProject;
  svgRef: React.RefObject<SVGSVGElement | null>;
  onOpenPdfStudio?: () => void;
}

export const ExportModal: React.FC<ExportModalProps> = ({
  isOpen,
  onClose,
  project,
  svgRef,
  onOpenPdfStudio,
}) => {
  const { lang, t } = useLanguage();
  const { isPro, openPricing } = useSubscription();
  const { isAdmin } = useAuth();
  const [scale, setScale] = useState<number>(isPro ? 2 : 1); // 1x Free, 2x/3x Pro
  const [format, setFormat] = useState<'png' | 'jpeg' | 'svg' | 'pdf'>('png');
  const [pdfPageSize, setPdfPageSize] = useState<PdfPagePreset>('match');
  const [exporting, setExporting] = useState<boolean>(false);
  const [exportError, setExportError] = useState<string | null>(null);
  const [sharing, setSharing] = useState<boolean>(false);
  const [shareNote, setShareNote] = useState<string | null>(null);
  const [copied, setCopied] = useState<boolean>(false);

  useEffect(() => {
    if (!isPro && scale > 1) {
      setScale(1);
    }
  }, [isPro, scale]);

  if (!isOpen) return null;

  const targetW = project.width * scale;
  const targetH = project.height * scale;

  const triggerDownload = (dataUrl: string, filename: string) => {
    const a = document.createElement('a');
    a.href = dataUrl;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
  };

  const getSvgString = (includeStylesForStandalone = false) => {
    if (!svgRef.current) return '';
    // Clone SVG to avoid modifying the active DOM
    const clone = svgRef.current.cloneNode(true) as SVGSVGElement;

    // Remove selection dashed outlines from exported output
    const selectionHighlights = clone.querySelectorAll('[stroke-dasharray="4 3"]');
    selectionHighlights.forEach((el) => {
      el.parentElement?.remove();
    });

    // Strip any foreignObject that taints HTML5 Canvas in Webkit/Blink
    const foreignObjects = clone.querySelectorAll('foreignObject');
    foreignObjects.forEach((el) => {
      el.remove();
    });

    // ONLY embed external @import when downloading standalone .svg file.
    // When drawing to <canvas>, external @import causes the browser to mark canvas as tainted!
    if (includeStylesForStandalone) {
      const styleEl = document.createElement('style');
      styleEl.textContent = `
        @import url('https://fonts.googleapis.com/css2?family=Hind+Siliguri:wght@400;500;600;700&family=Hind:wght@400;500;600;700&family=Noto+Sans+Bengali:wght@400;600;700;800&family=Noto+Sans+Devanagari:wght@400;600;700;800&family=Outfit:wght@400;500;600;700;800&family=Plus+Jakarta+Sans:wght@400;500;600;700&family=Tiro+Bangla:ital@0;1&family=Tiro+Devanagari+Hindi:ital@0;1&display=swap');
      `;
      clone.insertBefore(styleEl, clone.firstChild);
    }

    clone.setAttribute('width', `${project.width}`);
    clone.setAttribute('height', `${project.height}`);

    return new XMLSerializer().serializeToString(clone);
  };

  const handleExport = async () => {
    if (!svgRef.current) return;
    setExporting(true);
    setExportError(null);

    try {
      if (format === 'svg') {
        const svgString = getSvgString(true);
        const blob = new Blob([svgString], { type: 'image/svg+xml;charset=utf-8' });
        const url = URL.createObjectURL(blob);
        triggerDownload(url, `${project.title || 'mpr-studio'}.svg`);
        URL.revokeObjectURL(url);
        setExporting(false);
        return;
      }

      if (format === 'pdf') {
        const pngBytes = await renderSvgToPngBytes(
          svgRef.current,
          project.width,
          project.height,
          scale
        );
        const pdfBytes = await createPdfFromImages(
          [{ bytes: pngBytes, mimeType: 'image/png' }],
          pdfPageSize,
          project.title || 'MPR Studio'
        );
        triggerPdfDownload(pdfBytes, `${project.title || 'mpr-studio'}.pdf`);
        setExporting(false);
        return;
      }

      // Convert SVG to Canvas for PNG / JPEG (without @import to prevent tainted canvas)
      const svgString = getSvgString(false);
      const svgBlob = new Blob([svgString], { type: 'image/svg+xml;charset=utf-8' });
      const DOMURL = window.URL || window.webkitURL || window;
      const url = DOMURL.createObjectURL(svgBlob);

      const img = new Image();
      img.crossOrigin = 'anonymous';

      img.onload = async () => {
        try {
          const canvas = document.createElement('canvas');
          canvas.width = targetW;
          canvas.height = targetH;
          const ctx = canvas.getContext('2d');

          if (ctx) {
            ctx.imageSmoothingEnabled = true;
            ctx.imageSmoothingQuality = 'high';
            ctx.drawImage(img, 0, 0, targetW, targetH);

            const ext = format === 'png' ? 'png' : 'jpg';
            const filename = `${project.title || 'mpr-studio'}-${targetW}x${targetH}.${ext}`;
            const rawDataUrl =
              format === 'png'
                ? canvas.toDataURL('image/png')
                : canvas.toDataURL('image/jpeg', 0.95);

            let finalDownloadUrl = rawDataUrl;
            try {
              const wmRes = await authFetch('/api/media/watermark-image', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                  imageData: rawDataUrl,
                  format,
                  filename,
                  watermarkText: 'MPR Studio',
                  subtleOnly: isPro || isAdmin,
                }),
              });
              if (wmRes.ok) {
                const wmJson = await wmRes.json().catch(() => null);
                if (wmJson?.imageUrl) {
                  finalDownloadUrl = wmJson.imageUrl;
                }
              }
            } catch {
              // Edge / offline fallback uses clean canvas data URL
            }

            triggerDownload(finalDownloadUrl, filename);
          }
        } catch (taintErr: any) {
          console.warn('Canvas export tainted or blocked, using direct SVG fallback:', taintErr);
          const fallbackBlob = new Blob([getSvgString(true)], { type: 'image/svg+xml;charset=utf-8' });
          const fallbackUrl = DOMURL.createObjectURL(fallbackBlob);
          triggerDownload(fallbackUrl, `${project.title || 'mpr-studio'}.svg`);
          DOMURL.revokeObjectURL(fallbackUrl);
        } finally {
          DOMURL.revokeObjectURL(url);
          setExporting(false);
        }
      };

      img.onerror = (e) => {
        console.error('Canvas export error:', e);
        const fallbackUrl = DOMURL.createObjectURL(svgBlob);
        triggerDownload(fallbackUrl, `${project.title || 'mpr-studio'}.svg`);
        DOMURL.revokeObjectURL(fallbackUrl);
        setExporting(false);
      };

      img.src = url;
    } catch (err: any) {
      console.error('Export error:', err);
      setExportError(
        err?.message ||
          pickText(lang, {
            en: 'Could not prepare this file. Please try SVG or PDF Studio.',
            hi: 'फ़ाइल तैयार नहीं हो सकी। कृपया SVG या PDF स्टूडियो आज़माएँ।',
            bn: 'ফাইল তৈরি করা যায়নি। অনুগ্রহ করে SVG বা PDF স্টুডিও চেষ্টা করুন।',
          })
      );
      setExporting(false);
    }
  };

  const handleCopyToClipboard = async () => {
    if (!svgRef.current) return;
    try {
      // Use SVG without external @import to avoid taint
      const svgString = getSvgString(false);
      const svgBlob = new Blob([svgString], { type: 'image/svg+xml;charset=utf-8' });
      const DOMURL = window.URL || window.webkitURL || window;
      const url = DOMURL.createObjectURL(svgBlob);

      const img = new Image();
      img.crossOrigin = 'anonymous';
      img.onload = async () => {
        try {
          const canvas = document.createElement('canvas');
          canvas.width = project.width * 2;
          canvas.height = project.height * 2;
          const ctx = canvas.getContext('2d');
          if (ctx) {
            ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
            canvas.toBlob(async (blob) => {
              if (blob && navigator.clipboard?.write) {
                await navigator.clipboard.write([new ClipboardItem({ 'image/png': blob })]);
                setCopied(true);
                setTimeout(() => setCopied(false), 2500);
              }
            }, 'image/png');
          }
        } catch (clipErr) {
          console.warn('Clipboard image write failed:', clipErr);
        } finally {
          DOMURL.revokeObjectURL(url);
        }
      };
      img.src = url;
    } catch (err) {
      console.warn('Clipboard copy not supported by browser environment:', err);
    }
  };

  const renderDesignPngFile = (): Promise<File | null> => {
    return new Promise((resolve) => {
      if (!svgRef.current) {
        resolve(null);
        return;
      }
      const svgString = getSvgString(false);
      const svgBlob = new Blob([svgString], { type: 'image/svg+xml;charset=utf-8' });
      const DOMURL = window.URL || window.webkitURL || window;
      const url = DOMURL.createObjectURL(svgBlob);

      const img = new Image();
      img.crossOrigin = 'anonymous';
      img.onload = () => {
        try {
          const canvas = document.createElement('canvas');
          canvas.width = project.width * (isPro ? 2 : 1);
          canvas.height = project.height * (isPro ? 2 : 1);
          const ctx = canvas.getContext('2d');
          if (!ctx) {
            DOMURL.revokeObjectURL(url);
            resolve(null);
            return;
          }
          ctx.imageSmoothingEnabled = true;
          ctx.imageSmoothingQuality = 'high';
          ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
          canvas.toBlob((blob) => {
            DOMURL.revokeObjectURL(url);
            if (!blob) {
              resolve(null);
              return;
            }
            const safeName = `${(project.title || 'mpr-studio').replace(/[^a-zA-Z0-9-_]/g, '-')}.png`;
            resolve(new File([blob], safeName, { type: 'image/png' }));
          }, 'image/png');
        } catch {
          DOMURL.revokeObjectURL(url);
          resolve(null);
        }
      };
      img.onerror = () => {
        DOMURL.revokeObjectURL(url);
        resolve(null);
      };
      img.src = url;
    });
  };

  const shareText = pickText(lang, {
    en: `Check out "${project.title || 'MPR Studio'}" created with MPR Studio!`,
    hi: `एमपीआर स्टूडियो से बनाया गया मेरा नया डिज़ाइन "${project.title || 'एमपीआर स्टूडियो'}" देखें!`,
    bn: `এম্পিয়ার স্টুডিও দিয়ে তৈরি করা আমার নতুন ডিজাইন "${project.title || 'এম্পিয়ার স্টুডিও'}" দেখুন!`,
  });
  const sharePageUrl = typeof window !== 'undefined' ? window.location.origin : '';

  const handleNativeImageShare = async () => {
    setSharing(true);
    setShareNote(null);
    try {
      const file = await renderDesignPngFile();
      if (file && navigator.share && navigator.canShare?.({ files: [file] })) {
        await navigator.share({
          title: project.title || 'MPR Studio',
          text: shareText,
          files: [file],
        });
        setShareNote(
          pickText(lang, {
            en: 'Design image shared!',
            hi: 'डिज़ाइन इमेज शेयर हो गई!',
            bn: 'ডিজাইন ছবি শেয়ার করা হয়েছে!',
          })
        );
      } else if (file) {
        const dlUrl = URL.createObjectURL(file);
        triggerDownload(dlUrl, file.name);
        URL.revokeObjectURL(dlUrl);
        setShareNote(
          pickText(lang, {
            en: 'PNG downloaded! Attach it directly in WhatsApp, Facebook, or Instagram.',
            hi: 'PNG डाउनलोड हो गई! अब इसे सीधे WhatsApp, Facebook या Instagram पर भेजें।',
            bn: 'PNG ডাউনলোড হয়েছে! এবার সরাসরি WhatsApp, Facebook বা Instagram-এ পাঠান।',
          })
        );
      }
    } catch (err: any) {
      if (err?.name !== 'AbortError') {
        setShareNote(
          pickText(lang, {
            en: 'Could not open system share sheet. Try downloading PNG directly.',
            hi: 'शेयर मेनू नहीं खुल सका। कृपया सीधे PNG डाउनलोड करें।',
            bn: 'সিস্টেম শেয়ার খোলা যায়নি। সরাসরি PNG ডাউনলোড করে পাঠান।',
          })
        );
      }
    } finally {
      setSharing(false);
    }
  };

  const whatsappUrl = `https://wa.me/?text=${encodeURIComponent(`${shareText} ${sharePageUrl}`)}`;
  const facebookUrl = `https://www.facebook.com/sharer/sharer.php?u=${encodeURIComponent(sharePageUrl)}`;
  const telegramUrl = `https://t.me/share/url?url=${encodeURIComponent(sharePageUrl)}&text=${encodeURIComponent(shareText)}`;
  const xShareUrl = `https://twitter.com/intent/tweet?text=${encodeURIComponent(shareText)}&url=${encodeURIComponent(sharePageUrl)}`;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-black/80 backdrop-blur-sm animate-in fade-in duration-200">
      <div className="bg-slate-900 border border-slate-800 rounded-2xl w-full max-w-md max-h-[92vh] flex flex-col shadow-2xl overflow-hidden">
        {/* Header */}
        <div className="flex items-center justify-between px-5 sm:px-6 py-4 border-b border-slate-800 bg-slate-950/50 shrink-0">
          <div className="flex items-center gap-2">
            <div className="w-8 h-8 rounded-lg bg-amber-500/10 border border-amber-500/30 flex items-center justify-center">
              <Download className="w-4 h-4 text-amber-400" />
            </div>
            <div>
              <h2 className="text-sm font-bold text-white">
                {pickText(lang, {
                  en: 'Export Design',
                  hi: 'डिज़ाइन डाउनलोड करें',
                  bn: 'ডিজাইন ডাউনলোড (Export)',
                })}
              </h2>
              <p className="text-xs text-slate-400">
                {pickText(lang, {
                  en: 'High-resolution PNG, JPG, SVG & PDF formats',
                  hi: 'PNG, JPG, SVG और प्रिंट PDF फ़ॉर्मेट',
                  bn: 'হাই-রেজোলিউশন PNG, JPG, SVG ও PDF ফরম্যাট',
                })}
              </p>
            </div>
          </div>
          <button onClick={onClose} className="p-1.5 hover:bg-slate-800 rounded-lg text-slate-400 hover:text-white cursor-pointer">
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Body */}
        <div className="p-5 sm:p-6 space-y-5 overflow-y-auto flex-1">
          {/* Format Selection */}
          <div className="space-y-2">
            <label className="text-xs font-semibold text-slate-200">
              {pickText(lang, {
                en: 'Select File Format',
                hi: 'फ़ाइल फ़ॉर्मेट चुनें',
                bn: 'ফরম্যাট নির্বাচন করুন',
              })}
            </label>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
              <button
                type="button"
                onClick={() => setFormat('png')}
                className={`p-3 rounded-xl border text-center transition-colors cursor-pointer ${
                  format === 'png'
                    ? 'bg-amber-500/20 border-amber-500/60 text-amber-200 font-bold'
                    : 'bg-slate-950 border-slate-800 text-slate-400 hover:text-white'
                }`}
              >
                <div className="text-sm">PNG</div>
                <div className="text-[10px] text-slate-400">Crisp · Lossless</div>
              </button>
              <button
                type="button"
                onClick={() => setFormat('jpeg')}
                className={`p-3 rounded-xl border text-center transition-colors cursor-pointer ${
                  format === 'jpeg'
                    ? 'bg-amber-500/20 border-amber-500/60 text-amber-200 font-bold'
                    : 'bg-slate-950 border-slate-800 text-slate-400 hover:text-white'
                }`}
              >
                <div className="text-sm">JPG</div>
                <div className="text-[10px] text-slate-400">WhatsApp & Web</div>
              </button>
              <button
                type="button"
                onClick={() => setFormat('svg')}
                className={`p-3 rounded-xl border text-center transition-colors cursor-pointer ${
                  format === 'svg'
                    ? 'bg-amber-500/20 border-amber-500/60 text-amber-200 font-bold'
                    : 'bg-slate-950 border-slate-800 text-slate-400 hover:text-white'
                }`}
              >
                <div className="text-sm">SVG</div>
                <div className="text-[10px] text-slate-400">Vector · Scalable</div>
              </button>
              <button
                type="button"
                onClick={() => setFormat('pdf')}
                className={`p-3 rounded-xl border text-center transition-colors cursor-pointer relative ${
                  format === 'pdf'
                    ? 'bg-rose-500/20 border-rose-500/60 text-rose-200 font-bold'
                    : 'bg-slate-950 border-slate-800 text-slate-300 hover:border-rose-500/40 hover:text-white'
                }`}
              >
                <div className="text-sm flex items-center justify-center gap-1">
                  <FileText className="w-3.5 h-3.5 text-rose-400" />
                  <span>PDF</span>
                </div>
                <div className="text-[10px] text-slate-400">Print Ready</div>
              </button>
            </div>
          </div>

          {format === 'pdf' && (
            <div className="p-3.5 rounded-xl bg-rose-500/10 border border-rose-500/30 space-y-2.5">
              <div className="flex items-center justify-between text-xs">
                <span className="font-bold text-rose-200">
                  {pickText(lang, {
                    en: 'PDF Page Layout',
                    hi: 'PDF पेज साइज़',
                    bn: 'PDF পেজ সাইজ',
                  })}
                </span>
                {onOpenPdfStudio && (
                  <button
                    type="button"
                    onClick={() => {
                      onClose();
                      onOpenPdfStudio();
                    }}
                    className="text-[11px] font-bold text-amber-300 hover:text-amber-200 underline underline-offset-2 cursor-pointer"
                  >
                    {pickText(lang, {
                      en: 'Open PDF Studio (Edit / Merge / Sign)',
                      hi: 'PDF स्टूडियो खोलें (Edit / Merge / Sign)',
                      bn: 'PDF স্টুডিও খুলুন (Edit / Merge / Sign)',
                    })}
                  </button>
                )}
              </div>
              <div className="grid grid-cols-3 gap-1.5">
                {[
                  { id: 'match' as PdfPagePreset, label: 'Exact Canvas' },
                  { id: 'a4_portrait' as PdfPagePreset, label: 'A4 Portrait' },
                  { id: 'a4_landscape' as PdfPagePreset, label: 'A4 Landscape' },
                ].map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => setPdfPageSize(opt.id)}
                    className={`py-1.5 px-2 rounded-lg text-[11px] font-semibold border transition-colors cursor-pointer ${
                      pdfPageSize === opt.id
                        ? 'bg-rose-500 text-white border-rose-400'
                        : 'bg-slate-950 border-slate-800 text-slate-300 hover:border-slate-700'
                    }`}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            </div>
          )}

          {exportError && (
            <p className="text-[11px] text-rose-300 bg-rose-500/10 border border-rose-500/30 rounded-xl px-3 py-2">
              {exportError}
            </p>
          )}

          {/* Scale Resolution (for PNG & JPG) */}
          {format !== 'svg' && (
            <div className="space-y-2">
              <div className="flex items-center justify-between text-xs">
                <span className="font-semibold text-slate-200">
                  {pickText(lang, {
                    en: 'Resolution Scale',
                    hi: 'रेज़ोल्यूशन स्केल',
                    bn: 'রেজোলিউশন স্কেল',
                  })}
                </span>
                <span className="font-mono text-amber-400 font-bold">
                  {targetW} × {targetH} px
                </span>
              </div>
              <div className="grid grid-cols-3 gap-2">
                {[1, 2, 3].map((s) => {
                  const locked = s > 1 && !isPro;
                  return (
                    <button
                      key={s}
                      type="button"
                      onClick={() => {
                        if (locked) {
                          openPricing(
                            pickText(lang, {
                              en: 'Activate an MPR Studio Pro subscription for uninterrupted 2x HD and 3x Ultra-HD flex-board exports.',
                              hi: '2x HD और 3x अल्ट्रा-HD प्रिंट एक्सपोर्ट जारी रखने के लिए एमपीआर स्टूडियो प्रो लें।',
                              bn: '2x HD ও 3x Ultra-HD ফ্লেক্স প্রিন্ট এক্সপোর্ট পেতে এম্পিয়ার স্টুডিও প্রো সাবস্ক্রিপশন নিন।',
                            })
                          );
                          return;
                        }
                        setScale(s);
                      }}
                      className={`py-2 px-1.5 rounded-lg border text-xs font-semibold transition-colors flex items-center justify-center gap-1 cursor-pointer ${
                        scale === s
                          ? 'bg-amber-500 text-slate-950 font-bold border-amber-500'
                          : locked
                          ? 'bg-slate-950 border-amber-500/30 text-amber-300 hover:bg-amber-500/10'
                          : 'bg-slate-950 border-slate-800 text-slate-300 hover:bg-slate-800'
                      }`}
                    >
                      {locked && <Crown className="w-3 h-3 text-amber-400 shrink-0" />}
                      <span>
                        {s}x {s === 1 ? '(1x)' : s === 2 ? '(2x HD)' : '(3x Ultra)'}
                      </span>
                    </button>
                  );
                })}
              </div>
              <p className="text-[11px] text-slate-400">
                {pickText(lang, {
                  en: '2x or 3x scale guarantees crisp English, Hindi & Bengali text on shop flex boards and WhatsApp.',
                  hi: '2x या 3x स्केल से दुकान के फ़्लेक्स बोर्ड और व्हाट्सएप पर हिन्दी, বাংলা व English टेक्स्ट साफ़ दिखता है।',
                  bn: '2x বা 3x স্কেলে বাংলা, हिन्दी ও English লেখা দোকানের ফ্লেক্স ও হোয়াটসঅ্যাপে একদম স্পষ্ট থাকে।',
                })}
              </p>
            </div>
          )}

          {/* Quick Copy to Clipboard Button */}
          <button
            type="button"
            onClick={handleCopyToClipboard}
            className="w-full py-2.5 bg-slate-800 hover:bg-slate-750 text-slate-200 hover:text-white rounded-xl text-xs font-semibold transition-colors border border-slate-700 flex items-center justify-center gap-2"
          >
            {copied ? (
              <>
                <Check className="w-4 h-4 text-emerald-400" />
                <span className="text-emerald-300">
                  {pickText(lang, {
                    en: 'Copied to Clipboard!',
                    hi: 'क्लिपबोर्ड पर कॉपी हो गया!',
                    bn: 'ক্লিপবোর্ডে কপি করা হয়েছে!',
                  })}
                </span>
              </>
            ) : (
              <>
                <Copy className="w-4 h-4 text-slate-400" />
                <span>
                  {pickText(lang, {
                    en: 'Copy Image to Clipboard',
                    hi: 'इमेज क्लिपबोर्ड पर कॉपी करें',
                    bn: 'সরাসরি ইমেজ কপি করুন',
                  })}
                </span>
              </>
            )}
          </button>

          {/* Social Media Share Section */}
          <div className="pt-2 border-t border-slate-800 space-y-2.5">
            <div className="flex items-center justify-between text-xs">
              <span className="font-semibold text-slate-200 flex items-center gap-1.5">
                <Share2 className="w-3.5 h-3.5 text-amber-400" />
                <span>
                  {pickText(lang, {
                    en: 'Share to Social Media',
                    hi: 'सोशल मीडिया पर शेयर करें',
                    bn: 'সোশ্যাল মিডিয়ায় শেয়ার করুন',
                  })}
                </span>
              </span>
            </div>

            <button
              type="button"
              onClick={handleNativeImageShare}
              disabled={sharing}
              className="w-full py-2.5 px-3 bg-emerald-500/15 hover:bg-emerald-500/25 border border-emerald-500/40 text-emerald-200 rounded-xl text-xs font-bold transition-colors flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50"
            >
              <Share2 className="w-4 h-4 text-emerald-400" />
              <span>
                {sharing
                  ? pickText(lang, {
                      en: 'Preparing Image...',
                      hi: 'इमेज तैयार हो रही है...',
                      bn: 'ছবি তৈরি হচ্ছে...',
                    })
                  : pickText(lang, {
                      en: 'Share Image (WhatsApp / Instagram / Apps)',
                      hi: 'सीधे इमेज शेयर करें (WhatsApp / Instagram)',
                      bn: 'ছবি সহ শেয়ার করুন (WhatsApp / Instagram)',
                    })}
              </span>
            </button>

            <div className="grid grid-cols-4 gap-2 text-[11px] font-semibold">
              <a
                href={whatsappUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="py-2 px-2 rounded-xl bg-slate-950 border border-slate-800 hover:border-emerald-500/50 text-emerald-300 flex items-center justify-center gap-1 transition-colors"
              >
                <span>WhatsApp</span>
                <ExternalLink className="w-2.5 h-2.5 opacity-70" />
              </a>
              <a
                href={facebookUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="py-2 px-2 rounded-xl bg-slate-950 border border-slate-800 hover:border-blue-500/50 text-blue-300 flex items-center justify-center gap-1 transition-colors"
              >
                <span>Facebook</span>
                <ExternalLink className="w-2.5 h-2.5 opacity-70" />
              </a>
              <a
                href={telegramUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="py-2 px-2 rounded-xl bg-slate-950 border border-slate-800 hover:border-sky-500/50 text-sky-300 flex items-center justify-center gap-1 transition-colors"
              >
                <span>Telegram</span>
                <ExternalLink className="w-2.5 h-2.5 opacity-70" />
              </a>
              <a
                href={xShareUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="py-2 px-2 rounded-xl bg-slate-950 border border-slate-800 hover:border-slate-600 text-slate-300 flex items-center justify-center gap-1 transition-colors"
              >
                <span>X</span>
                <ExternalLink className="w-2.5 h-2.5 opacity-70" />
              </a>
            </div>

            {shareNote && (
              <p className="text-[11px] text-amber-300 bg-amber-500/10 border border-amber-500/30 rounded-lg px-2.5 py-1.5">
                {shareNote}
              </p>
            )}
          </div>
        </div>

        {/* Footer */}
        <div className="flex items-center justify-end gap-3 px-5 sm:px-6 py-4 border-t border-slate-800 bg-slate-950/70 shrink-0">
          <button
            onClick={onClose}
            className="px-4 py-2 hover:bg-slate-800 text-slate-400 hover:text-white rounded-xl text-xs font-medium transition-colors cursor-pointer"
          >
            {t(UI_TRANSLATIONS.common.cancel)}
          </button>
          <button
            onClick={handleExport}
            disabled={exporting}
            className="px-5 py-2.5 bg-gradient-to-r from-amber-400 to-amber-500 hover:from-amber-300 hover:to-amber-400 text-slate-950 rounded-xl text-xs font-bold transition-all shadow-md shadow-amber-500/20 flex items-center gap-2 cursor-pointer disabled:opacity-50"
          >
            <Download className="w-4 h-4" />
            <span>
              {exporting
                ? pickText(lang, {
                    en: 'Preparing Download...',
                    hi: 'डाउनलोड तैयार हो रहा है...',
                    bn: 'ডাউনলোড প্রস্তুত হচ্ছে...',
                  })
                : format === 'pdf'
                ? pickText(lang, {
                    en: 'Download PDF',
                    hi: 'PDF डाउनलोड करें',
                    bn: 'PDF ডাউনলোড করুন',
                  })
                : pickText(lang, {
                    en: 'Download File',
                    hi: 'डाउनलोड करें',
                    bn: 'ডাউনলোড করুন',
                  })}
            </span>
          </button>
        </div>
      </div>
    </div>
  );
};
