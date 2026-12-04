import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  X,
  Video,
  Sparkles,
  RefreshCw,
  Copy,
  Check,
  Download,
  Image as ImageIcon,
  Upload,
  Wand2,
  Volume2,
  Clapperboard,
  FileText,
  Layers,
  AlertCircle,
  Eye,
  Trash2,
} from 'lucide-react';
import { AppLanguage, DesignProject } from '../types/design';
import {
  ContentScriptBundle,
  CreatorDuration,
  CreatorGenre,
  CreatorPlatform,
  CreatorTone,
  ThumbnailConceptItem,
  ThumbnailDraftState,
} from '../types/creator';
import {
  CREATOR_DURATIONS,
  CREATOR_GENRES,
  CREATOR_PLATFORMS,
  CREATOR_STARTER_TOPICS,
  CREATOR_TONES,
  THUMBNAIL_ASPECT_PRESETS,
  THUMBNAIL_COLOR_THEMES,
  THUMBNAIL_LAYOUTS,
  buildThumbnailDesignProject,
  defaultFontForLanguage,
  splitHeadlineLines,
} from '../data/creatorPresets';
import { parseCssGradientToSvg } from '../utils/gradient';
import { authFetch } from '../utils/authFetch';
import { useLanguage, pickText } from '../i18n/LanguageContext';

interface CreatorStudioModalProps {
  isOpen: boolean;
  onClose: () => void;
  onApplyThumbnailProject: (project: DesignProject) => void;
  onSendScriptToVoiceover?: (scriptText: string) => void;
  defaultChannelName?: string;
}

const THUMB_FONTS = [
  { id: 'Hind Siliguri', label: 'Hind Siliguri (বাংলা)' },
  { id: 'Noto Sans Bengali', label: 'Noto Sans Bengali (বাংলা)' },
  { id: 'Noto Sans Devanagari', label: 'Noto Sans Devanagari (हिन्दी)' },
  { id: 'Outfit', label: 'Outfit Bold (EN)' },
  { id: 'Plus Jakarta Sans', label: 'Plus Jakarta Sans (EN)' },
];

export const CreatorStudioModal: React.FC<CreatorStudioModalProps> = ({
  isOpen,
  onClose,
  onApplyThumbnailProject,
  onSendScriptToVoiceover,
  defaultChannelName = 'MPR Hub Creator',
}) => {
  const { lang } = useLanguage();
  const [activeTab, setActiveTab] = useState<'script' | 'thumbnail'>('script');
  const [contentLang, setContentLang] = useState<AppLanguage>(lang);

  // Script & Story generator state
  const [platform, setPlatform] = useState<CreatorPlatform>('youtube_video');
  const [genre, setGenre] = useState<CreatorGenre>('storytelling');
  const [tone, setTone] = useState<CreatorTone>('energetic');
  const [duration, setDuration] = useState<CreatorDuration>('3min');
  const [topic, setTopic] = useState('');
  const [targetAudience, setTargetAudience] = useState('');
  const [generatingScript, setGeneratingScript] = useState(false);
  const [scriptError, setScriptError] = useState<string | null>(null);
  const [bundle, setBundle] = useState<ContentScriptBundle | null>(null);
  const [editableScript, setEditableScript] = useState('');
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  // Thumbnail Maker state
  const [thumbDraft, setThumbDraft] = useState<ThumbnailDraftState>({
    aspectId: 'yt_16_9',
    layoutId: 'viral_split',
    language: lang,
    headline:
      lang === 'bn'
        ? 'অজানা রহস্য উন্মোচন!'
        : lang === 'hi'
        ? 'सबसे बड़ा सच सामने आया!'
        : 'THE HIDDEN TRUTH!',
    subBadge: lang === 'bn' ? 'নতুন পর্ব' : lang === 'hi' ? 'नया वीडियो' : 'WATCH NOW',
    cornerTag: 'EP 01',
    channelName: defaultChannelName || 'MPR Hub',
    headlineColor: '#FFFFFF',
    accentColor: '#F59E0B',
    bgGradient: THUMBNAIL_COLOR_THEMES[0].bgGradient,
    backgroundImageUrl: '',
    aiPhotoPrompt:
      'Dramatic cinematic studio portrait atmosphere, moody warm rim lighting, deep shadows, space for bold typography, ultra detailed 8k photography, no text',
    scrimOpacity: 0.45,
    headlineSizeScale: 1,
    fontFamily: defaultFontForLanguage(lang),
    showSafeZone: false,
  });

  const [generatingThumbImg, setGeneratingThumbImg] = useState(false);
  const [thumbImgStatus, setThumbImgStatus] = useState<string | null>(null);
  const [thumbImgError, setThumbImgError] = useState<string | null>(null);
  const [exportingPng, setExportingPng] = useState(false);

  const thumbSvgRef = useRef<SVGSVGElement | null>(null);
  const photoUploadRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (isOpen) {
      setContentLang(lang);
    }
  }, [isOpen, lang]);

  const currentAspect = useMemo(
    () =>
      THUMBNAIL_ASPECT_PRESETS.find((p) => p.id === thumbDraft.aspectId) ||
      THUMBNAIL_ASPECT_PRESETS[0],
    [thumbDraft.aspectId]
  );

  const gradientDef = useMemo(
    () => parseCssGradientToSvg(thumbDraft.bgGradient),
    [thumbDraft.bgGradient]
  );

  const headlineLines = useMemo(() => {
    const isPortrait = currentAspect.height > currentAspect.width;
    return splitHeadlineLines(thumbDraft.headline, isPortrait ? 13 : 15);
  }, [thumbDraft.headline, currentAspect.width, currentAspect.height]);

  if (!isOpen) return null;

  const handleSelectPlatform = (nextPlatform: CreatorPlatform) => {
    setPlatform(nextPlatform);
    const meta = CREATOR_PLATFORMS.find((p) => p.id === nextPlatform);
    if (meta) {
      setDuration(meta.defaultDuration);
      setThumbDraft((prev) => ({ ...prev, aspectId: meta.defaultAspect }));
    }
  };

  const handleCopyText = async (key: string, value: string) => {
    try {
      await navigator.clipboard.writeText(value);
      setCopiedKey(key);
      window.setTimeout(() => setCopiedKey(null), 1800);
    } catch {
      // Ignore clipboard rejection in restricted contexts
    }
  };

  const handleGenerateScript = async () => {
    if (!topic.trim()) {
      setScriptError(
        pickText(lang, {
          en: 'Please enter your video topic or story idea first.',
          hi: 'कृपया पहले वीडियो का विषय या कहानी का आइडिया लिखें।',
          bn: 'অনুগ্রহ করে প্রথমে ভিডিওর বিষয় বা গল্পের আইডিয়া লিখুন।',
        })
      );
      return;
    }

    setGeneratingScript(true);
    setScriptError(null);
    try {
      const res = await authFetch('/api/content-creator', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          platform,
          genre,
          tone,
          duration,
          topic: topic.trim(),
          language: contentLang,
          targetAudience: targetAudience.trim(),
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data?.success || !data?.bundle) {
        setScriptError(data?.error || 'Could not generate script right now. Please try again.');
        return;
      }

      const nextBundle = data.bundle as ContentScriptBundle;
      setBundle(nextBundle);
      setEditableScript(nextBundle.fullNarrationScript || '');

      const firstConcept = nextBundle.thumbnailConcepts?.[0];
      if (firstConcept) {
        setThumbDraft((prev) => ({
          ...prev,
          language: contentLang,
          fontFamily: defaultFontForLanguage(contentLang),
          headline: firstConcept.headlineText || prev.headline,
          subBadge: firstConcept.subBadgeText || prev.subBadge,
          cornerTag: firstConcept.cornerTag || prev.cornerTag,
          accentColor: firstConcept.accentColor || prev.accentColor,
          bgGradient: firstConcept.bgGradient || prev.bgGradient,
          aiPhotoPrompt: firstConcept.visualPrompt || prev.aiPhotoPrompt,
        }));
      }
    } catch (err: any) {
      setScriptError(err?.message || 'Network error while generating script.');
    } finally {
      setGeneratingScript(false);
    }
  };

  const applyThumbnailConcept = (concept: ThumbnailConceptItem, goToTab = true) => {
    setThumbDraft((prev) => ({
      ...prev,
      language: contentLang,
      fontFamily: defaultFontForLanguage(contentLang),
      headline: concept.headlineText || prev.headline,
      subBadge: concept.subBadgeText || prev.subBadge,
      cornerTag: concept.cornerTag || prev.cornerTag,
      accentColor: concept.accentColor || prev.accentColor,
      bgGradient: concept.bgGradient || prev.bgGradient,
      aiPhotoPrompt: concept.visualPrompt || prev.aiPhotoPrompt,
    }));
    if (goToTab) setActiveTab('thumbnail');
  };

  const blobToDataUrl = (blob: Blob): Promise<string | null> =>
    new Promise((resolve) => {
      const reader = new FileReader();
      reader.onloadend = () => resolve(typeof reader.result === 'string' ? reader.result : null);
      reader.onerror = () => resolve(null);
      reader.readAsDataURL(blob);
    });

  const pollAiHordeJob = async (jobId: string): Promise<string | null> => {
    for (let i = 0; i < 18; i++) {
      await new Promise((r) => setTimeout(r, 2500));
      try {
        const res = await fetch(`https://stablehorde.net/api/v2/generate/status/${jobId}`);
        if (!res.ok) continue;
        const data: any = await res.json().catch(() => null);
        if (data?.faulted) return null;
        if (typeof data?.queue_position === 'number') {
          setThumbImgStatus(
            pickText(lang, {
              en: `Rendering background... (Queue #${data.queue_position})`,
              hi: `बैकग्राउंड बन रहा है... (कतार #${data.queue_position})`,
              bn: `ব্যাকগ্রাউন্ড তৈরি হচ্ছে... (কিউ #${data.queue_position})`,
            })
          );
        }
        const genImg: string | undefined = data?.generations?.[0]?.img;
        if (data?.done && genImg) {
          if (genImg.startsWith('http')) {
            const imgRes = await fetch(genImg);
            if (imgRes.ok) {
              const b64 = await blobToDataUrl(await imgRes.blob());
              if (b64) return b64;
            }
          }
          return genImg.startsWith('data:') ? genImg : `data:image/webp;base64,${genImg}`;
        }
      } catch {
        // continue polling
      }
    }
    return null;
  };

  const handleGenerateThumbnailBg = async (overridePrompt?: string) => {
    const promptToUse = (overridePrompt ?? thumbDraft.aiPhotoPrompt).trim();
    if (!promptToUse) {
      setThumbImgError(
        pickText(lang, {
          en: 'Enter a visual description for the thumbnail background.',
          hi: 'थंबनेल बैकग्राउंड के लिए विवरण लिखें।',
          bn: 'থাম্বনেলের ব্যাকগ্রাউন্ড ছবির বিবরণ লিখুন।',
        })
      );
      return;
    }

    setGeneratingThumbImg(true);
    setThumbImgError(null);
    setThumbImgStatus(
      pickText(lang, {
        en: 'Creating thumbnail artwork...',
        hi: 'थंबनेल बैकग्राउंड बन रहा है...',
        bn: 'থাম্বনেল ব্যাকগ্রাউন্ড তৈরি হচ্ছে...',
      })
    );

    try {
      const isPortrait = currentAspect.height > currentAspect.width;
      const reqW = isPortrait ? 720 : 1280;
      const reqH = isPortrait ? 1280 : currentAspect.width === currentAspect.height ? 1024 : 720;

      const res = await authFetch('/api/generate-image', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          prompt: `${promptToUse}, vibrant cinematic lighting, ultra clean composition, no text, no watermark`,
          width: reqW,
          height: reqH,
          provider: 'auto',
          watermark: false,
        }),
      });
      const data = await res.json().catch(() => ({}));

      if (res.status === 202 && data?.pendingHordeId) {
        const polled = await pollAiHordeJob(data.pendingHordeId);
        if (polled) {
          setThumbDraft((prev) => ({
            ...prev,
            backgroundImageUrl: polled,
            scrimOpacity: Math.max(prev.scrimOpacity, 0.4),
          }));
          setThumbImgStatus(null);
          return;
        }
        setThumbImgError('Free GPU queue timed out. Please try again in a few seconds.');
        return;
      }

      if (!res.ok || !data?.success || !data?.imageUrl) {
        setThumbImgError(data?.error || 'Thumbnail background generation failed.');
        return;
      }

      setThumbDraft((prev) => ({
        ...prev,
        backgroundImageUrl: data.imageUrl,
        scrimOpacity: Math.max(prev.scrimOpacity, 0.4),
      }));
      setThumbImgStatus(null);
    } catch (err: any) {
      setThumbImgError(err?.message || 'Failed to generate background photo.');
    } finally {
      setGeneratingThumbImg(false);
    }
  };

  const handleUploadThumbPhoto = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file || !file.type.startsWith('image/') || file.size > 15 * 1024 * 1024) return;
    const reader = new FileReader();
    reader.onload = (ev) => {
      const dataUrl = typeof ev.target?.result === 'string' ? ev.target.result : '';
      if (dataUrl.startsWith('data:image/')) {
        setThumbDraft((prev) => ({
          ...prev,
          backgroundImageUrl: dataUrl,
          scrimOpacity: Math.max(prev.scrimOpacity, 0.4),
        }));
      }
    };
    reader.readAsDataURL(file);
  };

  const handleDownloadScriptTxt = () => {
    if (!bundle) return;
    const lines: string[] = [
      `TITLE OPTIONS:`,
      ...(bundle.titleOptions || []).map((t, i) => `${i + 1}. ${t}`),
      '',
      `OPENING HOOK:`,
      bundle.hook,
      '',
      `STORY SYNOPSIS:`,
      bundle.storySynopsis,
      '',
      `SCENE-BY-SCENE STORYBOARD:`,
      ...(bundle.scenes || []).map(
        (s) =>
          `[Scene ${s.sceneNumber} | ${s.timestamp}]\nVisual: ${s.visualCue}\nOn-Screen Text: ${s.onScreenText}\nVoiceover: ${s.narration}\n`
      ),
      `FULL VOICEOVER SCRIPT:`,
      editableScript || bundle.fullNarrationScript,
      '',
      `CALL TO ACTION:`,
      bundle.ctaLine,
      '',
      `CAPTION / DESCRIPTION:`,
      bundle.captionAndDescription,
      '',
      `HASHTAGS:`,
      (bundle.hashtags || []).join(' '),
    ];

    const blob = new Blob([lines.join('\n')], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `mpr-hub-script-${Date.now()}.txt`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  const handleDownloadThumbnailPng = async () => {
    if (!thumbSvgRef.current) return;
    setExportingPng(true);
    try {
      const serializer = new XMLSerializer();
      const svgString = serializer.serializeToString(thumbSvgRef.current);
      const svgBlob = new Blob([svgString], { type: 'image/svg+xml;charset=utf-8' });
      const svgUrl = URL.createObjectURL(svgBlob);

      const img = new Image();
      img.crossOrigin = 'anonymous';
      await new Promise<void>((resolve, reject) => {
        img.onload = () => resolve();
        img.onerror = () => reject(new Error('Failed to render thumbnail image.'));
        img.src = svgUrl;
      });

      const canvas = document.createElement('canvas');
      canvas.width = currentAspect.width;
      canvas.height = currentAspect.height;
      const ctx = canvas.getContext('2d');
      if (ctx) {
        ctx.drawImage(img, 0, 0, currentAspect.width, currentAspect.height);
        const pngUrl = canvas.toDataURL('image/png', 1.0);
        const link = document.createElement('a');
        link.href = pngUrl;
        link.download = `mpr-hub-thumbnail-${currentAspect.id}-${Date.now()}.png`;
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
      }
      URL.revokeObjectURL(svgUrl);
    } catch {
      setThumbImgError('Could not export PNG. Try opening in Full Canvas Editor.');
    } finally {
      setExportingPng(false);
    }
  };

  const handleOpenInMainCanvas = () => {
    const project = buildThumbnailDesignProject(thumbDraft);
    onApplyThumbnailProject(project);
    onClose();
  };

  // Compute SVG layout geometry
  const W = currentAspect.width;
  const H = currentAspect.height;
  const isPortrait = H > W;
  const isSquare = W === H;
  const scaleFactor = isPortrait ? W / 1080 : isSquare ? W / 1080 : W / 1280;
  const isCentered =
    thumbDraft.layoutId === 'center_cinematic' ||
    thumbDraft.layoutId === 'story_glow' ||
    isPortrait;

  const fontSizePx = Math.round(
    (isPortrait ? 84 : isSquare ? 80 : 82) * thumbDraft.headlineSizeScale * scaleFactor
  );
  const lineSpacing = Math.round(fontSizePx * 1.18);
  const blockStartY = isPortrait
    ? H * 0.42
    : thumbDraft.layoutId === 'breaking_alert'
    ? H * 0.54
    : H * 0.44;
  const textAnchor = isCentered ? 'middle' : 'start';
  const textX = isCentered ? W * 0.5 : W * 0.065;

  const badgeFontPx = Math.round(30 * scaleFactor);
  const badgeTextLen = (thumbDraft.subBadge || '').length;
  const badgeBoxW = Math.max(badgeTextLen * badgeFontPx * 0.62 + 44, 150);
  const badgeBoxH = Math.round(badgeFontPx + 24);
  const badgeBoxX = isCentered ? W * 0.5 - badgeBoxW / 2 : W * 0.065;
  const badgeBoxY = blockStartY - fontSizePx - badgeBoxH - 22;

  const tagFontPx = Math.round(24 * scaleFactor);
  const tagTextLen = (thumbDraft.cornerTag || '').length;
  const tagBoxW = Math.max(tagTextLen * tagFontPx * 0.65 + 32, 108);
  const tagBoxH = Math.round(tagFontPx + 20);
  const tagBoxX = W - tagBoxW - W * 0.045;
  const tagBoxY = H * 0.055;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-2 sm:p-5 bg-black/85 backdrop-blur-md animate-in fade-in duration-200">
      <div className="bg-slate-900 border border-slate-800 rounded-3xl w-full max-w-6xl max-h-[94vh] flex flex-col shadow-2xl overflow-hidden">
        {/* Top Bar */}
        <div className="flex flex-wrap items-center justify-between gap-3 px-5 py-3.5 border-b border-slate-800 bg-slate-950/75">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-xl bg-gradient-to-tr from-rose-500 to-amber-500 flex items-center justify-center text-slate-950 shadow-md shrink-0">
              <Clapperboard className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-sm sm:text-base font-bold text-white whitespace-nowrap">
                {pickText(lang, {
                  en: 'YouTube & Facebook Content + Thumbnail Studio',
                  hi: 'YouTube व Facebook स्क्रिप्ट, कहानी और थंबनेल स्टूडियो',
                  bn: 'YouTube ও Facebook স্ক্রিপ্ট, গল্প এবং থাম্বনেল স্টুডিও',
                })}
              </h2>
              <p className="text-xs text-slate-400">
                {pickText(lang, {
                  en: 'Write viral video scripts, stories, scenes & design 16:9 / 9:16 thumbnails in one place.',
                  hi: 'वायरल वीडियो स्क्रिप्ट, कहानी, सीन लिखें और 16:9 / 9:16 थंबनेल तुरंत बनाएँ।',
                  bn: 'ভাইরাল ভিডিও স্ক্রিপ্ট, গল্প ও সিন তৈরি করুন এবং সাথেই ১৬:৯ / ৯:১৬ থাম্বনেল বানান।',
                })}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 flex-wrap">
            {/* Mode Switcher */}
            <div
              role="tablist"
              aria-label="Creator Studio Sections"
              className="flex items-center p-1 bg-slate-950 border border-slate-800 rounded-xl"
            >
              <button
                type="button"
                role="tab"
                aria-selected={activeTab === 'script'}
                onClick={() => setActiveTab('script')}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer flex items-center gap-1.5 ${
                  activeTab === 'script'
                    ? 'bg-amber-500 text-slate-950'
                    : 'text-slate-300 hover:text-white'
                }`}
              >
                <FileText className="w-3.5 h-3.5" />
                <span>
                  {pickText(lang, {
                    en: 'Script & Story',
                    hi: 'स्क्रिप्ट व कहानी',
                    bn: 'স্ক্রিপ্ট ও গল্প',
                  })}
                </span>
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={activeTab === 'thumbnail'}
                onClick={() => setActiveTab('thumbnail')}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer flex items-center gap-1.5 ${
                  activeTab === 'thumbnail'
                    ? 'bg-amber-500 text-slate-950'
                    : 'text-slate-300 hover:text-white'
                }`}
              >
                <ImageIcon className="w-3.5 h-3.5" />
                <span>
                  {pickText(lang, {
                    en: 'Thumbnail Maker',
                    hi: 'थंबनेल मेकर',
                    bn: 'থাম্বনেল মেকার',
                  })}
                </span>
              </button>
            </div>

            <button
              type="button"
              onClick={onClose}
              className="p-2 hover:bg-slate-800 rounded-xl text-slate-400 hover:text-white transition-colors cursor-pointer"
              aria-label="Close Creator Studio"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto p-4 sm:p-6">
          {activeTab === 'script' ? (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
              {/* Left Config Column */}
              <div className="lg:col-span-5 space-y-4 bg-slate-950 border border-slate-800 rounded-2xl p-4 sm:p-5">
                {/* Output Language */}
                <div className="space-y-1.5">
                  <label className="text-xs font-semibold text-slate-200 block">
                    {pickText(lang, {
                      en: 'Script & Story Language',
                      hi: 'स्क्रिप्ट और कहानी की भाषा',
                      bn: 'স্ক্রিপ্ট ও গল্পের ভাষা',
                    })}
                  </label>
                  <div className="grid grid-cols-3 gap-1.5 p-1 bg-slate-900 border border-slate-800 rounded-xl">
                    {(['en', 'hi', 'bn'] as AppLanguage[]).map((code) => (
                      <button
                        key={code}
                        type="button"
                        onClick={() => setContentLang(code)}
                        className={`py-1.5 rounded-lg text-xs font-bold transition-colors cursor-pointer ${
                          contentLang === code
                            ? 'bg-amber-500 text-slate-950'
                            : 'text-slate-400 hover:text-white'
                        }`}
                      >
                        {code === 'en' ? 'English' : code === 'hi' ? 'हिन्दी' : 'বাংলা'}
                      </button>
                    ))}
                  </div>
                </div>

                {/* Platform Selection */}
                <div className="space-y-1.5">
                  <label className="text-xs font-semibold text-slate-200 block">
                    {pickText(lang, {
                      en: 'Target Platform',
                      hi: 'प्लेटफ़ॉर्म चुनें',
                      bn: 'প্ল্যাটফর্ম নির্বাচন করুন',
                    })}
                  </label>
                  <div className="grid grid-cols-2 sm:grid-cols-3 gap-1.5">
                    {CREATOR_PLATFORMS.map((p) => (
                      <button
                        key={p.id}
                        type="button"
                        onClick={() => handleSelectPlatform(p.id)}
                        className={`px-2.5 py-2 rounded-xl text-xs font-semibold border transition-colors text-left cursor-pointer truncate ${
                          platform === p.id
                            ? 'bg-amber-500/15 border-amber-500 text-amber-300'
                            : 'bg-slate-900 border-slate-800 text-slate-300 hover:border-slate-700'
                        }`}
                      >
                        {pickText(lang, p.label)}
                      </button>
                    ))}
                  </div>
                </div>

                {/* Genre + Tone + Duration */}
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                  <div className="space-y-1">
                    <label className="text-[11px] font-semibold text-slate-400 block">
                      {pickText(lang, { en: 'Content Style', hi: 'शैली', bn: 'ধরন' })}
                    </label>
                    <select
                      value={genre}
                      onChange={(e) => setGenre(e.target.value as CreatorGenre)}
                      className="w-full px-2.5 py-2 bg-slate-900 border border-slate-800 rounded-xl text-xs text-slate-100 focus:border-amber-500 focus:outline-none"
                    >
                      {CREATOR_GENRES.map((g) => (
                        <option key={g.id} value={g.id}>
                          {pickText(lang, g.label)}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="space-y-1">
                    <label className="text-[11px] font-semibold text-slate-400 block">
                      {pickText(lang, { en: 'Tone', hi: 'टोन', bn: 'টোন' })}
                    </label>
                    <select
                      value={tone}
                      onChange={(e) => setTone(e.target.value as CreatorTone)}
                      className="w-full px-2.5 py-2 bg-slate-900 border border-slate-800 rounded-xl text-xs text-slate-100 focus:border-amber-500 focus:outline-none"
                    >
                      {CREATOR_TONES.map((tItem) => (
                        <option key={tItem.id} value={tItem.id}>
                          {pickText(lang, tItem.label)}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="space-y-1">
                    <label className="text-[11px] font-semibold text-slate-400 block">
                      {pickText(lang, { en: 'Length', hi: 'अवधि', bn: 'সময়' })}
                    </label>
                    <select
                      value={duration}
                      onChange={(e) => setDuration(e.target.value as CreatorDuration)}
                      className="w-full px-2.5 py-2 bg-slate-900 border border-slate-800 rounded-xl text-xs text-slate-100 focus:border-amber-500 focus:outline-none tabular-nums"
                    >
                      {CREATOR_DURATIONS.map((d) => (
                        <option key={d.id} value={d.id}>
                          {pickText(lang, d.label)}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                {/* Starter Idea Chips */}
                <div className="space-y-1.5">
                  <label className="text-[11px] font-semibold text-slate-400 block">
                    {pickText(lang, {
                      en: 'Quick Story & Video Starters',
                      hi: 'तुरंत आइडिया चुनें',
                      bn: 'দ্রুত গল্প / ভিডিও আইডিয়া',
                    })}
                  </label>
                  <div className="flex flex-wrap gap-1.5">
                    {CREATOR_STARTER_TOPICS.map((item, i) => (
                      <button
                        key={i}
                        type="button"
                        onClick={() => {
                          setTopic(item.topic[contentLang]);
                          setGenre(item.genre);
                          setTone(item.tone);
                        }}
                        className="px-2.5 py-1 rounded-lg bg-slate-900 border border-slate-800 hover:border-amber-500/60 text-[11px] text-slate-300 hover:text-amber-300 transition-colors cursor-pointer"
                      >
                        {pickText(lang, item.label)}
                      </button>
                    ))}
                  </div>
                </div>

                {/* Topic Input */}
                <div className="space-y-1.5">
                  <label className="text-xs font-semibold text-slate-200 block">
                    {pickText(lang, {
                      en: 'Your Video Topic / Story Idea',
                      hi: 'आपका वीडियो विषय या कहानी का आइडिया',
                      bn: 'আপনার ভিডিওর বিষয় বা গল্পের আইডিয়া',
                    })}
                  </label>
                  <textarea
                    rows={3}
                    value={topic}
                    onChange={(e) => setTopic(e.target.value)}
                    placeholder={pickText(contentLang, {
                      en: 'e.g. A suspenseful village folk tale with a strong moral twist...',
                      hi: 'उदाहरण: एक गाँव की रहस्यमयी कहानी जिसमें अंत में बड़ा संदेश हो...',
                      bn: 'যেমন: বাংলার একটি গ্রামের রহস্যময় গল্প যার শেষে দারুণ শিক্ষণীয় মোড় রয়েছে...',
                    })}
                    className="w-full px-3.5 py-2.5 bg-slate-900 border border-slate-800 focus:border-amber-500 focus:outline-none rounded-xl text-xs text-slate-100 leading-relaxed resize-none"
                  />
                </div>

                {/* Optional Audience */}
                <div className="space-y-1">
                  <label className="text-[11px] font-medium text-slate-400 block">
                    {pickText(lang, {
                      en: 'Target Audience (Optional)',
                      hi: 'लक्षित दर्शक (वैकल्पिक)',
                      bn: 'কোন দর্শকদের জন্য (ঐচ্ছিক)',
                    })}
                  </label>
                  <input
                    type="text"
                    value={targetAudience}
                    onChange={(e) => setTargetAudience(e.target.value)}
                    placeholder={pickText(lang, {
                      en: 'e.g. Students, Bengali families, small shop owners...',
                      hi: 'जैसे: छात्र, परिवार, छोटे दुकानदार...',
                      bn: 'যেমন: ছাত্রছাত্রী, পরিবার, ছোট ব্যবসায়ী...',
                    })}
                    className="w-full px-3 py-2 bg-slate-900 border border-slate-800 focus:border-amber-500 focus:outline-none rounded-xl text-xs text-slate-100"
                  />
                </div>

                {scriptError && (
                  <div className="p-3 rounded-xl bg-rose-500/10 border border-rose-500/30 text-xs text-rose-300 flex items-start gap-2">
                    <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                    <span>{scriptError}</span>
                  </div>
                )}

                <button
                  type="button"
                  onClick={handleGenerateScript}
                  disabled={generatingScript}
                  className="w-full py-3 px-4 bg-gradient-to-r from-amber-500 to-rose-500 hover:from-amber-400 hover:to-rose-400 text-slate-950 font-bold rounded-xl text-xs transition-all shadow-lg shadow-amber-500/20 flex items-center justify-center gap-2 cursor-pointer disabled:opacity-55"
                >
                  {generatingScript ? (
                    <>
                      <RefreshCw className="w-4 h-4 animate-spin" />
                      <span>
                        {pickText(lang, {
                          en: 'Writing Script, Story & Thumbnails...',
                          hi: 'स्क्रिप्ट, कहानी और थंबनेल आइडिया बन रहे हैं...',
                          bn: 'স্ক্রিপ্ট, গল্প ও থাম্বনেল আইডিয়া তৈরি হচ্ছে...',
                        })}
                      </span>
                    </>
                  ) : (
                    <>
                      <Sparkles className="w-4 h-4" />
                      <span>
                        {pickText(lang, {
                          en: 'Generate Script, Story & Thumbnail Ideas',
                          hi: 'स्क्रिप्ट, कहानी और थंबनेल आइडिया बनाएँ',
                          bn: 'স্ক্রিপ্ট, গল্প ও থাম্বনেল আইডিয়া তৈরি করুন',
                        })}
                      </span>
                    </>
                  )}
                </button>
              </div>

              {/* Right Results Column */}
              <div className="lg:col-span-7 space-y-4">
                {!bundle ? (
                  <div className="p-8 bg-slate-950 border border-slate-800 rounded-2xl text-center space-y-3">
                    <div className="w-12 h-12 rounded-2xl bg-amber-500/10 border border-amber-500/25 flex items-center justify-center text-amber-400 mx-auto">
                      <Video className="w-6 h-6" />
                    </div>
                    <h3 className="text-sm font-bold text-white">
                      {pickText(lang, {
                        en: 'Ready to craft your next YouTube or Facebook hit',
                        hi: 'आपकी अगली YouTube या Facebook वीडियो स्क्रिप्ट के लिए तैयार',
                        bn: 'আপনার পরবর্তী YouTube বা Facebook ভিডিওর জন্য প্রস্তুত',
                      })}
                    </h3>
                    <p className="text-xs text-slate-400 max-w-md mx-auto leading-relaxed">
                      {pickText(lang, {
                        en: 'Pick a platform, write your topic or story idea, and generate a complete hook, scene-by-scene storyboard, voiceover script, hashtags, plus 3 thumbnail concepts you can design immediately.',
                        hi: 'प्लेटफ़ॉर्म और विषय चुनें — आपको हुक, सीन-दर-सीन स्टोरीबोर्ड, वॉइसओवर स्क्रिप्ट, हैशटैग और 3 रेडी-टू-डिज़ाइन थंबनेल आइडिया मिलेंगे।',
                        bn: 'প্ল্যাটফর্ম ও বিষয় বেছে নিন — সাথে সাথেই পাবেন ভাইরাল হুক, দৃশ্য অনুযায়ী স্টোরিবোর্ড, ভয়েসওভার স্ক্রিপ্ট, হ্যাশট্যাগ এবং ৩টি থাম্বনেল ডিজাইন আইডিয়া।',
                      })}
                    </p>
                    <button
                      type="button"
                      onClick={() => setActiveTab('thumbnail')}
                      className="px-4 py-2 bg-slate-900 border border-slate-700 hover:border-amber-400 text-amber-300 font-semibold rounded-xl text-xs transition-colors cursor-pointer inline-flex items-center gap-1.5"
                    >
                      <ImageIcon className="w-3.5 h-3.5" />
                      <span>
                        {pickText(lang, {
                          en: 'Or jump straight to Thumbnail Maker',
                          hi: 'सीधे थंबनेल मेकर खोलें',
                          bn: 'অথবা সরাসরি থাম্বনেল মেকার খুলুন',
                        })}
                      </span>
                    </button>
                  </div>
                ) : (
                  <div className="space-y-4">
                    {/* Top Quick Export Bar */}
                    <div className="flex flex-wrap items-center justify-between gap-2 p-3.5 bg-slate-950 border border-slate-800 rounded-2xl">
                      <div className="text-xs text-slate-300 font-semibold">
                        {pickText(lang, {
                          en: 'Generated Creator Pack',
                          hi: 'तैयार क्रिएटर पैक',
                          bn: 'তৈরি ক্রিয়েটর প্যাক',
                        })}
                        <span className="text-slate-500 mx-1.5">·</span>
                        <span className="text-amber-300 tabular-nums">
                          {bundle.scenes.length}{' '}
                          {pickText(lang, { en: 'Scenes', hi: 'सीन', bn: 'দৃশ্য' })}
                        </span>
                      </div>

                      <div className="flex items-center gap-2 flex-wrap">
                        <button
                          type="button"
                          onClick={handleDownloadScriptTxt}
                          className="px-3 py-1.5 bg-slate-900 border border-slate-700 hover:border-slate-500 text-slate-200 rounded-lg text-xs font-semibold flex items-center gap-1.5 cursor-pointer"
                        >
                          <Download className="w-3.5 h-3.5" />
                          <span>.TXT</span>
                        </button>
                        {onSendScriptToVoiceover && (
                          <button
                            type="button"
                            onClick={() => {
                              onClose();
                              onSendScriptToVoiceover(editableScript || bundle.fullNarrationScript);
                            }}
                            className="px-3 py-1.5 bg-emerald-500 hover:bg-emerald-400 text-slate-950 rounded-lg text-xs font-bold flex items-center gap-1.5 cursor-pointer"
                          >
                            <Volume2 className="w-3.5 h-3.5" />
                            <span>
                              {pickText(lang, {
                                en: 'Send to Voiceover (TTS)',
                                hi: 'वॉइसओवर (TTS) बनाएँ',
                                bn: 'ভয়েসওভার (TTS) বানান',
                              })}
                            </span>
                          </button>
                        )}
                      </div>
                    </div>

                    {/* Titles & Hook */}
                    <div className="p-4 bg-slate-950 border border-slate-800 rounded-2xl space-y-3">
                      <div className="flex items-center justify-between">
                        <h3 className="text-xs font-bold text-amber-400">
                          {pickText(lang, {
                            en: 'Viral Title Suggestions',
                            hi: 'वायरल टाइटल सुझाव',
                            bn: 'ভাইরাল টাইটেল অপশন',
                          })}
                        </h3>
                      </div>
                      <div className="space-y-1.5">
                        {bundle.titleOptions.map((titleText, idx) => (
                          <div
                            key={idx}
                            className="flex items-center justify-between gap-2 p-2.5 bg-slate-900 border border-slate-800 rounded-xl text-xs text-white"
                          >
                            <span className="font-semibold leading-snug">
                              {idx + 1}. {titleText}
                            </span>
                            <button
                              type="button"
                              onClick={() => handleCopyText(`title-${idx}`, titleText)}
                              className="px-2 py-1 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 text-[11px] shrink-0 cursor-pointer flex items-center gap-1"
                            >
                              {copiedKey === `title-${idx}` ? (
                                <Check className="w-3 h-3 text-emerald-400" />
                              ) : (
                                <Copy className="w-3 h-3" />
                              )}
                            </button>
                          </div>
                        ))}
                      </div>

                      <div className="pt-2 border-t border-slate-800 grid grid-cols-1 md:grid-cols-2 gap-3">
                        <div className="space-y-1">
                          <div className="text-[11px] font-bold text-rose-400">
                            {pickText(lang, {
                              en: '0–5s Opening Hook',
                              hi: 'शुरुआती हुक (0–5 सेकंड)',
                              bn: 'প্রথম ৫ সেকেন্ডের হুক',
                            })}
                          </div>
                          <p className="text-xs text-slate-200 leading-relaxed">{bundle.hook}</p>
                        </div>
                        <div className="space-y-1">
                          <div className="text-[11px] font-bold text-sky-400">
                            {pickText(lang, {
                              en: 'Story Arc / Synopsis',
                              hi: 'कहानी का सारांश',
                              bn: 'গল্পের সারসংক্ষেপ',
                            })}
                          </div>
                          <p className="text-xs text-slate-300 leading-relaxed">
                            {bundle.storySynopsis}
                          </p>
                        </div>
                      </div>
                    </div>

                    {/* Scene-by-Scene Storyboard */}
                    <div className="p-4 bg-slate-950 border border-slate-800 rounded-2xl space-y-3">
                      <h3 className="text-xs font-bold text-amber-400">
                        {pickText(lang, {
                          en: 'Scene-by-Scene Script & Storyboard',
                          hi: 'सीन-दर-सीन स्क्रिप्ट और स्टोरीबोर्ड',
                          bn: 'দৃশ্য অনুযায়ী স্ক্রিপ্ট ও স্টোরিবোর্ড',
                        })}
                      </h3>
                      <div className="divide-y divide-slate-800/80">
                        {bundle.scenes.map((scene) => (
                          <div key={scene.sceneNumber} className="py-3 first:pt-0 last:pb-0 space-y-1.5">
                            <div className="flex items-center justify-between gap-2 text-xs">
                              <span className="font-bold text-white">
                                Scene {String(scene.sceneNumber).padStart(2, '0')}
                              </span>
                              <span className="text-[11px] font-mono text-amber-300 tabular-nums">
                                {scene.timestamp}
                              </span>
                            </div>
                            <div className="text-[11px] text-sky-300">
                              <span className="text-slate-400 font-semibold">Visual: </span>
                              {scene.visualCue}
                            </div>
                            <div className="text-xs text-slate-100 leading-relaxed">
                              {scene.narration}
                            </div>
                            {scene.onScreenText && (
                              <div className="text-[11px] text-emerald-300">
                                <span className="text-slate-400 font-semibold">On-Screen Text: </span>
                                {scene.onScreenText}
                              </div>
                            )}
                          </div>
                        ))}
                      </div>
                    </div>

                    {/* Full Voiceover Script (Editable) */}
                    <div className="p-4 bg-slate-950 border border-slate-800 rounded-2xl space-y-2.5">
                      <div className="flex items-center justify-between gap-2">
                        <h3 className="text-xs font-bold text-amber-400">
                          {pickText(lang, {
                            en: 'Full Spoken Voiceover Script (Editable)',
                            hi: 'पूरी वॉइसओवर स्क्रिप्ट (एडिट करें)',
                            bn: 'সম্পূর্ণ ভয়েসওভার স্ক্রিপ্ট (এডিটযোগ্য)',
                          })}
                        </h3>
                        <button
                          type="button"
                          onClick={() => handleCopyText('full-script', editableScript)}
                          className="px-2.5 py-1 rounded-lg bg-slate-900 border border-slate-700 hover:border-amber-400 text-xs text-slate-200 flex items-center gap-1 cursor-pointer"
                        >
                          {copiedKey === 'full-script' ? (
                            <>
                              <Check className="w-3 h-3 text-emerald-400" />
                              <span>Copied</span>
                            </>
                          ) : (
                            <>
                              <Copy className="w-3 h-3" />
                              <span>Copy</span>
                            </>
                          )}
                        </button>
                      </div>
                      <textarea
                        rows={5}
                        value={editableScript}
                        onChange={(e) => setEditableScript(e.target.value)}
                        className="w-full px-3.5 py-2.5 bg-slate-900 border border-slate-800 focus:border-amber-500 focus:outline-none rounded-xl text-xs text-slate-100 leading-relaxed"
                      />
                      <div className="text-[11px] text-slate-400">
                        <span className="font-semibold text-amber-300">CTA: </span>
                        {bundle.ctaLine}
                      </div>
                    </div>

                    {/* Caption + Hashtags */}
                    <div className="p-4 bg-slate-950 border border-slate-800 rounded-2xl space-y-2">
                      <div className="flex items-center justify-between gap-2">
                        <h3 className="text-xs font-bold text-amber-400">
                          {pickText(lang, {
                            en: 'Caption, Description & Hashtags',
                            hi: 'कैप्शन, विवरण व हैशटैग',
                            bn: 'ক্যাপশন, ডেসক্রিপশন ও হ্যাশট্যাগ',
                          })}
                        </h3>
                        <button
                          type="button"
                          onClick={() =>
                            handleCopyText(
                              'caption',
                              `${bundle.captionAndDescription}\n\n${bundle.hashtags.join(' ')}`
                            )
                          }
                          className="px-2.5 py-1 rounded-lg bg-slate-900 border border-slate-700 hover:border-amber-400 text-xs text-slate-200 flex items-center gap-1 cursor-pointer"
                        >
                          {copiedKey === 'caption' ? (
                            <>
                              <Check className="w-3 h-3 text-emerald-400" />
                              <span>Copied</span>
                            </>
                          ) : (
                            <>
                              <Copy className="w-3 h-3" />
                              <span>Copy All</span>
                            </>
                          )}
                        </button>
                      </div>
                      <p className="text-xs text-slate-300 leading-relaxed">
                        {bundle.captionAndDescription}
                      </p>
                      <p className="text-xs text-sky-300 font-medium">
                        {bundle.hashtags.join(' ')}
                      </p>
                    </div>

                    {/* 3 AI Thumbnail Concepts */}
                    <div className="p-4 bg-slate-950 border border-amber-500/35 rounded-2xl space-y-3">
                      <div className="flex items-center justify-between gap-2">
                        <h3 className="text-xs font-bold text-amber-400">
                          {pickText(lang, {
                            en: 'AI Thumbnail Concepts (Click to Design)',
                            hi: 'AI थंबनेल कॉन्सेप्ट (डिज़ाइन करने के लिए चुनें)',
                            bn: 'AI থাম্বনেল আইডিয়া (থাম্বনেল বানাতে ক্লিক করুন)',
                          })}
                        </h3>
                      </div>

                      <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                        {bundle.thumbnailConcepts.map((concept, idx) => (
                          <div
                            key={idx}
                            className="p-3 bg-slate-900 border border-slate-800 rounded-xl flex flex-col justify-between gap-2.5"
                          >
                            <div className="space-y-1.5">
                              <div
                                className="h-20 rounded-lg p-2.5 flex flex-col justify-between border border-white/10"
                                style={{ background: concept.bgGradient }}
                              >
                                <div className="flex items-center justify-between gap-1 text-[9px] font-extrabold">
                                  <span
                                    className="px-1.5 py-0.5 rounded text-slate-950 truncate"
                                    style={{ backgroundColor: concept.accentColor }}
                                  >
                                    {concept.subBadgeText}
                                  </span>
                                  <span className="text-white/90 bg-black/50 px-1.5 py-0.5 rounded">
                                    {concept.cornerTag}
                                  </span>
                                </div>
                                <div className="text-xs font-black text-white leading-tight line-clamp-2 drop-shadow">
                                  {concept.headlineText}
                                </div>
                              </div>
                              <div className="text-xs font-bold text-white">
                                {concept.conceptName}
                              </div>
                              <p className="text-[11px] text-slate-400 line-clamp-2">
                                {concept.visualPrompt}
                              </p>
                            </div>

                            <button
                              type="button"
                              onClick={() => applyThumbnailConcept(concept, true)}
                              className="w-full py-1.5 px-2.5 bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold rounded-lg text-[11px] transition-colors cursor-pointer"
                            >
                              {pickText(lang, {
                                en: 'Design This Thumbnail',
                                hi: 'यह थंबनेल बनाएँ',
                                bn: 'এই থাম্বনেলটি বানান',
                              })}
                            </button>
                          </div>
                        ))}
                      </div>
                    </div>
                  </div>
                )}
              </div>
            </div>
          ) : (
            /* TAB 2: THUMBNAIL MAKER */
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
              {/* Left Thumbnail Controls */}
              <div className="lg:col-span-5 space-y-4 bg-slate-950 border border-slate-800 rounded-2xl p-4 sm:p-5">
                {/* Aspect / Platform Format */}
                <div className="space-y-1.5">
                  <label className="text-xs font-semibold text-slate-200 block">
                    {pickText(lang, {
                      en: 'Thumbnail Size & Platform',
                      hi: 'थंबनेल साइज़ व प्लेटफ़ॉर्म',
                      bn: 'থাম্বনেল সাইজ ও প্ল্যাটফর্ম',
                    })}
                  </label>
                  <div className="grid grid-cols-2 gap-1.5">
                    {THUMBNAIL_ASPECT_PRESETS.map((preset) => (
                      <button
                        key={preset.id}
                        type="button"
                        onClick={() =>
                          setThumbDraft((prev) => ({ ...prev, aspectId: preset.id }))
                        }
                        className={`p-2 rounded-xl border text-left transition-colors cursor-pointer ${
                          thumbDraft.aspectId === preset.id
                            ? 'bg-amber-500/15 border-amber-500 text-amber-300'
                            : 'bg-slate-900 border-slate-800 text-slate-300 hover:border-slate-700'
                        }`}
                      >
                        <div className="text-xs font-bold truncate">
                          {pickText(lang, preset.label)}
                        </div>
                        <div className="text-[10px] text-slate-400 tabular-nums">
                          {preset.width}×{preset.height} · {preset.ratioLabel}
                        </div>
                      </button>
                    ))}
                  </div>
                </div>

                {/* Layout Style */}
                <div className="space-y-1.5">
                  <label className="text-xs font-semibold text-slate-200 block">
                    {pickText(lang, {
                      en: 'Thumbnail Layout Style',
                      hi: 'लेआउट स्टाइल',
                      bn: 'লেআউট স্টাইল',
                    })}
                  </label>
                  <div className="flex flex-wrap gap-1.5">
                    {THUMBNAIL_LAYOUTS.map((layout) => (
                      <button
                        key={layout.id}
                        type="button"
                        onClick={() =>
                          setThumbDraft((prev) => ({ ...prev, layoutId: layout.id }))
                        }
                        className={`px-2.5 py-1.5 rounded-lg text-[11px] font-semibold border transition-colors cursor-pointer ${
                          thumbDraft.layoutId === layout.id
                            ? 'bg-amber-500 text-slate-950 border-amber-500'
                            : 'bg-slate-900 border-slate-800 text-slate-300 hover:border-slate-700'
                        }`}
                      >
                        {pickText(lang, layout.label)}
                      </button>
                    ))}
                  </div>
                </div>

                {/* Text Fields */}
                <div className="space-y-2.5">
                  <div className="space-y-1">
                    <label className="text-xs font-semibold text-slate-200 block">
                      {pickText(lang, {
                        en: 'Big Thumbnail Headline',
                        hi: 'मुख्य थंबनेल शीर्षक',
                        bn: 'থাম্বনেলের বড় লেখা',
                      })}
                    </label>
                    <input
                      type="text"
                      value={thumbDraft.headline}
                      onChange={(e) =>
                        setThumbDraft((prev) => ({ ...prev, headline: e.target.value }))
                      }
                      className="w-full px-3 py-2 bg-slate-900 border border-slate-800 focus:border-amber-500 focus:outline-none rounded-xl text-xs text-white font-semibold"
                    />
                  </div>

                  <div className="grid grid-cols-3 gap-2">
                    <div className="space-y-1">
                      <label className="text-[11px] text-slate-400 block">
                        {pickText(lang, { en: 'Top Badge', hi: 'बैज', bn: 'ব্যাজ' })}
                      </label>
                      <input
                        type="text"
                        value={thumbDraft.subBadge}
                        onChange={(e) =>
                          setThumbDraft((prev) => ({ ...prev, subBadge: e.target.value }))
                        }
                        className="w-full px-2.5 py-1.5 bg-slate-900 border border-slate-800 rounded-lg text-xs text-white"
                      />
                    </div>
                    <div className="space-y-1">
                      <label className="text-[11px] text-slate-400 block">
                        {pickText(lang, { en: 'Corner Tag', hi: 'कॉर्नर टैग', bn: 'কর্নার ট্যাগ' })}
                      </label>
                      <input
                        type="text"
                        value={thumbDraft.cornerTag}
                        onChange={(e) =>
                          setThumbDraft((prev) => ({ ...prev, cornerTag: e.target.value }))
                        }
                        className="w-full px-2.5 py-1.5 bg-slate-900 border border-slate-800 rounded-lg text-xs text-white"
                      />
                    </div>
                    <div className="space-y-1">
                      <label className="text-[11px] text-slate-400 block">
                        {pickText(lang, { en: 'Channel Name', hi: 'चैनल नाम', bn: 'চ্যানেলের নাম' })}
                      </label>
                      <input
                        type="text"
                        value={thumbDraft.channelName}
                        onChange={(e) =>
                          setThumbDraft((prev) => ({ ...prev, channelName: e.target.value }))
                        }
                        className="w-full px-2.5 py-1.5 bg-slate-900 border border-slate-800 rounded-lg text-xs text-white"
                      />
                    </div>
                  </div>
                </div>

                {/* Font, Size & Colors */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  <div className="space-y-1">
                    <label className="text-[11px] text-slate-400 block">
                      {pickText(lang, { en: 'Font Style', hi: 'फ़ॉन्ट', bn: 'ফন্ট স্টাইল' })}
                    </label>
                    <select
                      value={thumbDraft.fontFamily}
                      onChange={(e) =>
                        setThumbDraft((prev) => ({ ...prev, fontFamily: e.target.value }))
                      }
                      className="w-full px-2.5 py-1.5 bg-slate-900 border border-slate-800 rounded-lg text-xs text-slate-100"
                    >
                      {THUMB_FONTS.map((f) => (
                        <option key={f.id} value={f.id}>
                          {f.label}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="space-y-1">
                    <label className="text-[11px] text-slate-400 flex items-center justify-between">
                      <span>{pickText(lang, { en: 'Text Size', hi: 'टेक्स्ट साइज', bn: 'টেক্সট সাইজ' })}</span>
                      <span className="tabular-nums text-amber-300">
                        {Math.round(thumbDraft.headlineSizeScale * 100)}%
                      </span>
                    </label>
                    <input
                      type="range"
                      min={0.65}
                      max={1.35}
                      step={0.05}
                      value={thumbDraft.headlineSizeScale}
                      onChange={(e) =>
                        setThumbDraft((prev) => ({
                          ...prev,
                          headlineSizeScale: parseFloat(e.target.value),
                        }))
                      }
                      className="w-full accent-amber-500"
                    />
                  </div>
                </div>

                {/* Color Themes */}
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between">
                    <span className="text-[11px] font-semibold text-slate-300">
                      {pickText(lang, {
                        en: 'Color Themes & Accent',
                        hi: 'रंग थीम',
                        bn: 'কালার থিম',
                      })}
                    </span>
                    <div className="flex items-center gap-2">
                      <label className="text-[10px] text-slate-400 flex items-center gap-1 cursor-pointer">
                        <span>Text</span>
                        <input
                          type="color"
                          value={thumbDraft.headlineColor}
                          onChange={(e) =>
                            setThumbDraft((prev) => ({ ...prev, headlineColor: e.target.value }))
                          }
                          className="w-5 h-5 rounded cursor-pointer bg-transparent border-0"
                        />
                      </label>
                      <label className="text-[10px] text-slate-400 flex items-center gap-1 cursor-pointer">
                        <span>Accent</span>
                        <input
                          type="color"
                          value={thumbDraft.accentColor}
                          onChange={(e) =>
                            setThumbDraft((prev) => ({ ...prev, accentColor: e.target.value }))
                          }
                          className="w-5 h-5 rounded cursor-pointer bg-transparent border-0"
                        />
                      </label>
                    </div>
                  </div>
                  <div className="grid grid-cols-5 gap-1.5">
                    {THUMBNAIL_COLOR_THEMES.map((theme) => (
                      <button
                        key={theme.id}
                        type="button"
                        onClick={() =>
                          setThumbDraft((prev) => ({
                            ...prev,
                            bgGradient: theme.bgGradient,
                            accentColor: theme.accentColor,
                            headlineColor: theme.headlineColor,
                          }))
                        }
                        title={theme.name}
                        className="h-8 rounded-lg border border-white/15 hover:scale-105 transition-transform cursor-pointer relative overflow-hidden"
                        style={{ background: theme.bgGradient }}
                      >
                        <span
                          className="absolute bottom-1 right-1 w-2.5 h-2.5 rounded-full"
                          style={{ backgroundColor: theme.accentColor }}
                        />
                      </button>
                    ))}
                  </div>
                </div>

                {/* AI Photo Background & Upload */}
                <div className="pt-2 border-t border-slate-800 space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <label className="text-xs font-semibold text-slate-200">
                      {pickText(lang, {
                        en: 'Thumbnail Background Photo',
                        hi: 'थंबनेल बैकग्राउंड फ़ोटो',
                        bn: 'থাম্বনেল ব্যাকগ্রাউন্ড ছবি',
                      })}
                    </label>
                    {thumbDraft.backgroundImageUrl && (
                      <button
                        type="button"
                        onClick={() =>
                          setThumbDraft((prev) => ({ ...prev, backgroundImageUrl: '' }))
                        }
                        className="text-[11px] text-rose-400 hover:text-rose-300 flex items-center gap-1 cursor-pointer"
                      >
                        <Trash2 className="w-3 h-3" />
                        <span>Remove Photo</span>
                      </button>
                    )}
                  </div>

                  <textarea
                    rows={2}
                    value={thumbDraft.aiPhotoPrompt}
                    onChange={(e) =>
                      setThumbDraft((prev) => ({ ...prev, aiPhotoPrompt: e.target.value }))
                    }
                    placeholder="Describe the thumbnail photo scene in English..."
                    className="w-full px-3 py-2 bg-slate-900 border border-slate-800 focus:border-amber-500 focus:outline-none rounded-xl text-[11px] text-slate-200 resize-none"
                  />

                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => handleGenerateThumbnailBg()}
                      disabled={generatingThumbImg}
                      className="flex-1 py-2 px-3 bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold rounded-xl text-xs transition-colors flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-50 whitespace-nowrap"
                    >
                      {generatingThumbImg ? (
                        <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                      ) : (
                        <Wand2 className="w-3.5 h-3.5" />
                      )}
                      <span>
                        {pickText(lang, {
                          en: 'Generate AI Photo',
                          hi: 'AI फ़ोटो बनाएँ',
                          bn: 'AI ছবি তৈরি করুন',
                        })}
                      </span>
                    </button>

                    <button
                      type="button"
                      onClick={() => photoUploadRef.current?.click()}
                      className="py-2 px-3 bg-slate-900 border border-slate-700 hover:border-slate-500 text-slate-200 font-semibold rounded-xl text-xs transition-colors flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
                    >
                      <Upload className="w-3.5 h-3.5" />
                      <span>
                        {pickText(lang, { en: 'Upload', hi: 'अपलोड', bn: 'আপলোড' })}
                      </span>
                    </button>
                    <input
                      ref={photoUploadRef}
                      type="file"
                      accept="image/*"
                      onChange={handleUploadThumbPhoto}
                      className="hidden"
                    />
                  </div>

                  {thumbImgStatus && (
                    <div className="text-[11px] text-amber-300">{thumbImgStatus}</div>
                  )}
                  {thumbImgError && (
                    <div className="text-[11px] text-rose-300">{thumbImgError}</div>
                  )}

                  <div className="space-y-1 pt-1">
                    <label className="text-[11px] text-slate-400 flex items-center justify-between">
                      <span>
                        {pickText(lang, {
                          en: 'Dark Contrast Overlay',
                          hi: 'डार्क कॉन्ट्रास्ट ओवरले',
                          bn: 'ডার্ক কনট্রাস্ট',
                        })}
                      </span>
                      <span className="tabular-nums text-slate-300">
                        {Math.round(thumbDraft.scrimOpacity * 100)}%
                      </span>
                    </label>
                    <input
                      type="range"
                      min={0}
                      max={0.85}
                      step={0.05}
                      value={thumbDraft.scrimOpacity}
                      onChange={(e) =>
                        setThumbDraft((prev) => ({
                          ...prev,
                          scrimOpacity: parseFloat(e.target.value),
                        }))
                      }
                      className="w-full accent-amber-500"
                    />
                  </div>
                </div>
              </div>

              {/* Right Live Preview & Export Column */}
              <div className="lg:col-span-7 space-y-4">
                <div className="p-4 bg-slate-950 border border-slate-800 rounded-2xl space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="text-xs font-bold text-white">
                      {pickText(lang, {
                        en: 'Live Thumbnail Preview',
                        hi: 'लाइव थंबनेल प्रीव्यू',
                        bn: 'লাইভ থাম্বনেল প্রিভিউ',
                      })}
                      <span className="text-slate-500 mx-1.5">·</span>
                      <span className="text-amber-300 tabular-nums">
                        {currentAspect.width}×{currentAspect.height}
                      </span>
                    </div>

                    <button
                      type="button"
                      onClick={() =>
                        setThumbDraft((prev) => ({ ...prev, showSafeZone: !prev.showSafeZone }))
                      }
                      className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold border flex items-center gap-1.5 cursor-pointer ${
                        thumbDraft.showSafeZone
                          ? 'bg-sky-500/15 border-sky-500/40 text-sky-300'
                          : 'bg-slate-900 border-slate-800 text-slate-400 hover:text-white'
                      }`}
                    >
                      <Eye className="w-3.5 h-3.5" />
                      <span>
                        {pickText(lang, {
                          en: 'Platform Safe Zones',
                          hi: 'सेफ़ ज़ोन गाइड',
                          bn: 'সেফ-জোন গাইড',
                        })}
                      </span>
                    </button>
                  </div>

                  {/* SVG Preview Frame */}
                  <div className="flex items-center justify-center bg-slate-900/80 border border-slate-800 rounded-xl p-3 overflow-hidden">
                    <div
                      className="relative inline-flex items-center justify-center max-w-full"
                      style={{
                        maxHeight: isPortrait ? '460px' : '420px',
                      }}
                    >
                      <svg
                        ref={thumbSvgRef}
                        xmlns="http://www.w3.org/2000/svg"
                        viewBox={`0 0 ${W} ${H}`}
                        className="rounded-lg shadow-2xl border border-white/10 max-w-full max-h-[420px] block"
                        style={{
                          aspectRatio: `${W} / ${H}`,
                        }}
                      >
                        <defs>
                          {gradientDef && (
                            <linearGradient
                              id="creatorThumbBgGrad"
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
                          <linearGradient id="creatorThumbVignette" x1="0%" y1="0%" x2="100%" y2="0%">
                            <stop offset="0%" stopColor="#020617" stopOpacity="0.82" />
                            <stop offset="55%" stopColor="#020617" stopOpacity="0.38" />
                            <stop offset="100%" stopColor="#020617" stopOpacity="0.1" />
                          </linearGradient>
                          <filter id="thumbTextShadow" x="-15%" y="-15%" width="130%" height="130%">
                            <feDropShadow
                              dx="0"
                              dy="6"
                              stdDeviation="8"
                              floodColor="#000000"
                              floodOpacity="0.85"
                            />
                          </filter>
                        </defs>

                        {/* Base Gradient */}
                        <rect
                          x={0}
                          y={0}
                          width={W}
                          height={H}
                          fill={gradientDef ? 'url(#creatorThumbBgGrad)' : '#0F172A'}
                        />

                        {/* Uploaded / AI Background Image */}
                        {thumbDraft.backgroundImageUrl && (
                          <image
                            href={thumbDraft.backgroundImageUrl}
                            x={0}
                            y={0}
                            width={W}
                            height={H}
                            preserveAspectRatio="xMidYMid slice"
                          />
                        )}

                        {/* Scrim Contrast Overlay */}
                        <rect
                          x={0}
                          y={0}
                          width={W}
                          height={H}
                          fill="#020617"
                          opacity={thumbDraft.scrimOpacity}
                        />

                        {thumbDraft.layoutId === 'viral_split' && !isPortrait && (
                          <rect
                            x={0}
                            y={0}
                            width={W}
                            height={H}
                            fill="url(#creatorThumbVignette)"
                          />
                        )}

                        {/* Layout Specific Accents */}
                        {(thumbDraft.layoutId === 'story_glow' ||
                          thumbDraft.layoutId === 'breaking_alert') && (
                          <rect
                            x={W * 0.025}
                            y={H * 0.035}
                            width={W * 0.95}
                            height={H * 0.93}
                            rx={22}
                            fill="none"
                            stroke={thumbDraft.accentColor}
                            strokeWidth={Math.max(4, Math.round(8 * scaleFactor))}
                            opacity={0.92}
                          />
                        )}

                        {thumbDraft.layoutId === 'breaking_alert' && (
                          <rect
                            x={0}
                            y={H * 0.78}
                            width={W}
                            height={H * 0.22}
                            fill="#991B1B"
                            opacity={0.9}
                          />
                        )}

                        {/* Top Left Accent Stripe for minimal_clean or viral_split */}
                        {(thumbDraft.layoutId === 'viral_split' ||
                          thumbDraft.layoutId === 'minimal_clean') &&
                          !isPortrait && (
                            <rect
                              x={W * 0.038}
                              y={blockStartY - fontSizePx * 0.85}
                              width={Math.max(6, Math.round(10 * scaleFactor))}
                              height={Math.max(110, headlineLines.length * lineSpacing)}
                              rx={5}
                              fill={thumbDraft.accentColor}
                            />
                          )}

                        {/* Kicker Badge */}
                        {thumbDraft.subBadge.trim() && (
                          <g>
                            <rect
                              x={badgeBoxX}
                              y={badgeBoxY}
                              width={badgeBoxW}
                              height={badgeBoxH}
                              rx={12}
                              fill={thumbDraft.accentColor}
                              filter="url(#thumbTextShadow)"
                            />
                            <text
                              x={badgeBoxX + badgeBoxW / 2}
                              y={badgeBoxY + badgeBoxH / 2}
                              textAnchor="middle"
                              dominantBaseline="central"
                              fontFamily={thumbDraft.fontFamily}
                              fontWeight="800"
                              fontSize={badgeFontPx}
                              fill="#090D16"
                            >
                              {thumbDraft.subBadge.trim()}
                            </text>
                          </g>
                        )}

                        {/* Corner Tag */}
                        {thumbDraft.cornerTag.trim() && (
                          <g>
                            <rect
                              x={tagBoxX}
                              y={tagBoxY}
                              width={tagBoxW}
                              height={tagBoxH}
                              rx={10}
                              fill="#0F172A"
                              stroke={thumbDraft.accentColor}
                              strokeWidth={2}
                            />
                            <text
                              x={tagBoxX + tagBoxW / 2}
                              y={tagBoxY + tagBoxH / 2}
                              textAnchor="middle"
                              dominantBaseline="central"
                              fontFamily="Outfit"
                              fontWeight="800"
                              fontSize={tagFontPx}
                              fill="#FFFFFF"
                            >
                              {thumbDraft.cornerTag.trim()}
                            </text>
                          </g>
                        )}

                        {/* Main Multi-line Bold Headline */}
                        {headlineLines.map((line, idx) => (
                          <text
                            key={idx}
                            x={textX}
                            y={blockStartY + idx * lineSpacing}
                            textAnchor={textAnchor}
                            fontFamily={thumbDraft.fontFamily}
                            fontWeight="800"
                            fontSize={fontSizePx}
                            fill={
                              idx === 1 && headlineLines.length >= 2
                                ? thumbDraft.accentColor
                                : thumbDraft.headlineColor
                            }
                            stroke="#020617"
                            strokeWidth={Math.max(5, Math.round(9 * scaleFactor))}
                            paintOrder="stroke fill"
                            strokeLinejoin="round"
                            filter="url(#thumbTextShadow)"
                          >
                            {line}
                          </text>
                        ))}

                        {/* Channel / Page Footer */}
                        {thumbDraft.channelName.trim() && (
                          <text
                            x={isCentered ? W * 0.5 : W * 0.065}
                            y={isPortrait ? H * 0.84 : H * 0.9}
                            textAnchor={isCentered ? 'middle' : 'start'}
                            fontFamily={thumbDraft.fontFamily}
                            fontWeight="700"
                            fontSize={Math.round(28 * scaleFactor)}
                            fill="#F8FAFC"
                            stroke="#020617"
                            strokeWidth={4}
                            paintOrder="stroke fill"
                          >
                            {thumbDraft.channelName.trim()}
                          </text>
                        )}
                      </svg>

                      {/* Non-exported Platform Safe-Zone Visual Overlay */}
                      {thumbDraft.showSafeZone && (
                        <svg
                          viewBox={`0 0 ${W} ${H}`}
                          className="pointer-events-none absolute inset-0 w-full h-full rounded-lg"
                        >
                          <rect
                            x={W * 0.04}
                            y={H * 0.04}
                            width={W * 0.92}
                            height={H * 0.92}
                            fill="none"
                            stroke="#38BDF8"
                            strokeWidth={Math.max(2, Math.round(3 * scaleFactor))}
                            strokeDasharray="12 8"
                            opacity={0.75}
                          />
                          {!isPortrait ? (
                            <g>
                              <rect
                                x={W - 190}
                                y={H - 72}
                                width={166}
                                height={48}
                                rx={8}
                                fill="rgba(2,6,23,0.85)"
                                stroke="#F43F5E"
                                strokeWidth={2}
                              />
                              <text
                                x={W - 107}
                                y={H - 48}
                                textAnchor="middle"
                                dominantBaseline="central"
                                fill="#FDA4AF"
                                fontSize={20}
                                fontFamily="Outfit"
                                fontWeight="700"
                              >
                                YT Duration Area
                              </text>
                            </g>
                          ) : (
                            <g>
                              <rect
                                x={W - 160}
                                y={H - 640}
                                width={132}
                                height={380}
                                rx={16}
                                fill="rgba(244,63,94,0.22)"
                                stroke="#FB7185"
                                strokeWidth={2}
                              />
                              <rect
                                x={W * 0.05}
                                y={H - 230}
                                width={W * 0.72}
                                height={190}
                                rx={16}
                                fill="rgba(244,63,94,0.22)"
                                stroke="#FB7185"
                                strokeWidth={2}
                              />
                            </g>
                          )}
                        </svg>
                      )}
                    </div>
                  </div>

                  {/* Thumbnail Concept Strip if bundle exists */}
                  {bundle && bundle.thumbnailConcepts.length > 0 && (
                    <div className="pt-1 flex flex-wrap items-center gap-2">
                      <span className="text-[11px] font-semibold text-slate-400">
                        {pickText(lang, {
                          en: 'AI Script Concepts:',
                          hi: 'AI कॉन्सेप्ट:',
                          bn: 'AI কনসেপ্ট:',
                        })}
                      </span>
                      {bundle.thumbnailConcepts.map((c, idx) => (
                        <button
                          key={idx}
                          type="button"
                          onClick={() => applyThumbnailConcept(c, false)}
                          className="px-2.5 py-1 rounded-lg bg-slate-900 border border-slate-700 hover:border-amber-400 text-[11px] text-amber-300 font-medium cursor-pointer"
                        >
                          {idx + 1}. {c.conceptName}
                        </button>
                      ))}
                    </div>
                  )}

                  {/* Primary Export & Canvas Buttons */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
                    <button
                      type="button"
                      onClick={handleDownloadThumbnailPng}
                      disabled={exportingPng}
                      className="py-2.5 px-4 bg-gradient-to-r from-amber-500 to-amber-600 hover:from-amber-400 hover:to-amber-500 text-slate-950 font-bold rounded-xl text-xs transition-all shadow-md flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50"
                    >
                      <Download className="w-4 h-4" />
                      <span>
                        {exportingPng
                          ? 'Exporting PNG...'
                          : pickText(lang, {
                              en: `Download PNG (${currentAspect.ratioLabel})`,
                              hi: `PNG डाउनलोड करें (${currentAspect.ratioLabel})`,
                              bn: `PNG ডাউনলোড (${currentAspect.ratioLabel})`,
                            })}
                      </span>
                    </button>

                    <button
                      type="button"
                      onClick={handleOpenInMainCanvas}
                      className="py-2.5 px-4 bg-slate-900 border border-amber-500/50 hover:border-amber-400 text-amber-300 font-bold rounded-xl text-xs transition-colors flex items-center justify-center gap-2 cursor-pointer"
                    >
                      <Layers className="w-4 h-4" />
                      <span>
                        {pickText(lang, {
                          en: 'Open in Full Canvas Editor',
                          hi: 'मुख्य कैनवास में एडिट करें',
                          bn: 'মূল ক্যানভাসে এডিট করুন',
                        })}
                      </span>
                    </button>
                  </div>
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
