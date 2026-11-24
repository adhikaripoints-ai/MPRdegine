import React, { useState, useEffect } from 'react';
import { X, Sparkles, AlertCircle, CheckCircle2, RefreshCw, Wand2, Download } from 'lucide-react';
import { useLanguage, pickText, UI_TRANSLATIONS } from '../i18n/LanguageContext';

interface AiImageModalProps {
  isOpen: boolean;
  onClose: () => void;
  onApplyAsBackground: (imageUrl: string) => void;
  onAddAsImageLayer: (imageUrl: string) => void;
  onApplyPresetTemplate: (templateId: string) => void;
  currentWidth: number;
  currentHeight: number;
}

const INDIC_PROMPT_PRESETS = [
  {
    title: {
      en: 'Durga Puja Autumn Sky',
      hi: 'शरद दुर्गा पूजा व काश फूल',
      bn: 'শারদীয় দুর্গোৎসব',
    },
    prompt:
      'Festive Bengali Durga Puja background with golden kash ful wild grass in autumn breeze, clear azure sky with fluffy white clouds, traditional dhak celebration atmosphere, soft golden hour sunlight, editorial aesthetic, high resolution photography',
  },
  {
    title: {
      en: 'Indian Sweets & Mithai Counter',
      hi: 'भारतीय मिठाई व रसगुल्ला थाली',
      bn: 'রসগোল্লা ও মিষ্টি ভান্ডার',
    },
    prompt:
      'Traditional Indian sweet shop counter with polished brass thali platters of white rasgulla in sugar syrup, delicate mithai sweets, fresh marigold flowers, soft warm ambient bakery lighting, commercial 4k food photography',
  },
  {
    title: {
      en: 'Royal Banarasi Silk & Zari',
      hi: 'शाही बनारसी सिल्क साड़ी',
      bn: 'বেনারসি সিল্ক ও অলঙ্কার',
    },
    prompt:
      'Luxury crimson and gold Indian Banarasi silk saree fabric folds with intricate golden zari embroidery patterns, authentic ethnic boutique backdrop, soft cinematic side lighting, rich tactile textile texture',
  },
  {
    title: {
      en: 'Diwali Festive Diyas & Rangoli',
      hi: 'दीपावली दीपक व रंगोली',
      bn: 'দীপাবলি ও প্রদীপ',
    },
    prompt:
      'Festive Diwali celebration background with warm glowing clay diyas, delicate marigold garlands, colorful rangoli powder patterns, dark rich background, sparkling celebratory bokeh lighting, 8k resolution',
  },
  {
    title: {
      en: 'Howrah Bridge Sunrise',
      hi: 'हावड़ा ब्रिज व गंगा घाट सवेरा',
      bn: 'হাওড়া ব্রিজ ও কলকাতা',
    },
    prompt:
      'Iconic Howrah Bridge over the Ganges river in morning golden mist, gentle water reflections, subtle vintage yellow taxi silhouette, atmospheric documentary photography, Leica 35mm aesthetic',
  },
  {
    title: {
      en: 'Temple Puja Thali & Lotus',
      hi: 'पूजा थाली व कमल पुष्प',
      bn: 'পূজা থালি ও পদ্ম',
    },
    prompt:
      'Auspicious Indian puja brass thali with fresh pink lotus flowers, burning incense stick with soft fragrant smoke curls, kumkum powder, warm spiritual temple glow, high detail close up',
  },
  {
    title: {
      en: 'Modern Indian Workspace',
      hi: 'आधुनिक भारतीय स्टूडियो ऑफिस',
      bn: 'মডার্ন ইন্ডিয়ান অফিস',
    },
    prompt:
      'Modern Indian creative design agency workspace, warm wooden desks, lush indoor plants, clean minimalist architecture, natural daylight from large windows, professional editorial quality',
  },
  {
    title: {
      en: 'Authentic Masala Chai Kulhad',
      hi: 'कुल्हड़ मसाला चाय व इलायची',
      bn: 'মাটির ভাঁড়ে মশলা চা',
    },
    prompt:
      'Steaming hot Indian masala chai pouring into traditional earthen clay kulhad cups, cinnamon and cardamom spices scattered on rustic wooden table, cozy morning steam, warm comforting photography',
  },
];

const ASPECT_RATIOS = [
  { id: '1:1', label: 'Square', width: 1024, height: 1024 },
  { id: '16:9', label: 'Landscape', width: 1280, height: 720 },
  { id: '9:16', label: 'Story', width: 720, height: 1280 },
  { id: '4:3', label: 'Standard', width: 1024, height: 768 },
  { id: '3:4', label: 'Portrait', width: 768, height: 1024 },
];

export const AiImageModal: React.FC<AiImageModalProps> = ({
  isOpen,
  onClose,
  onApplyAsBackground,
  onAddAsImageLayer,
  onApplyPresetTemplate,
}) => {
  const { lang, t } = useLanguage();
  const [prompt, setPrompt] = useState('');
  const [provider, setProvider] = useState<'auto' | 'openai' | 'huggingface'>('auto');
  const [model] = useState<'flux' | 'flux-realism' | 'turbo'>('flux');
  const [selectedRatio, setSelectedRatio] = useState('1:1');
  const [loading, setLoading] = useState(false);
  const [statusNotice, setStatusNotice] = useState<string | null>(null);
  const [elapsedSeconds, setElapsedSeconds] = useState(0);
  const [generatedImage, setGeneratedImage] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [modelInfo, setModelInfo] = useState<string | null>(null);
  const [providerConfig, setProviderConfig] = useState<any>(null);

  useEffect(() => {
    if (isOpen) {
      fetch('/api/config')
        .then((res) => res.json())
        .then((data) => {
          if (data?.providers) {
            setProviderConfig(data.providers);
          }
        })
        .catch(() => null);
    }
  }, [isOpen]);

  useEffect(() => {
    let timer: ReturnType<typeof setInterval>;
    if (loading) {
      setElapsedSeconds(0);
      timer = setInterval(() => {
        setElapsedSeconds((prev) => prev + 1);
      }, 1000);
    }
    return () => clearInterval(timer);
  }, [loading]);

  if (!isOpen) return null;

  const currentRatioObj = ASPECT_RATIOS.find((r) => r.id === selectedRatio) || ASPECT_RATIOS[0];

  const blobToDataUrl = (blob: Blob): Promise<string | null> =>
    new Promise((resolve) => {
      const reader = new FileReader();
      reader.onloadend = () => resolve(typeof reader.result === 'string' ? reader.result : null);
      reader.onerror = () => resolve(null);
      reader.readAsDataURL(blob);
    });

  const pollAiHordeFromBrowser = async (
    jobId: string,
    initialQueue: number,
    initialWait: number
  ): Promise<{ imageUrl: string; modelUsed: string } | null> => {
    setStatusNotice(
      pickText(lang, {
        en: `Community GPU rendering... (Queue #${initialQueue}, ~${initialWait}s)`,
        hi: `कम्युनिटी GPU इमेज बना रहा है... (कतार #${initialQueue}, ~${initialWait}s)`,
        bn: `ফ্রি কমিউনিটি GPU ছবি তৈরি করছে... (কিউ #${initialQueue}, ~${initialWait} সে.)`,
      })
    );

    for (let i = 0; i < 20; i++) {
      await new Promise((r) => setTimeout(r, 2500));
      try {
        const res = await fetch(`https://stablehorde.net/api/v2/generate/status/${jobId}`);
        if (!res.ok) continue;
        const stData: any = await res.json().catch(() => null);
        if (!stData) continue;
        if (stData.faulted) {
          throw new Error('Community GPU worker faulted. Please try again.');
        }

        if (typeof stData.queue_position === 'number' && !stData.done) {
          setStatusNotice(
            pickText(lang, {
              en: `Community GPU rendering... (Queue #${stData.queue_position}, ~${stData.wait_time ?? 10}s)`,
              hi: `कम्युनिटी GPU इमेज बना रहा है... (कतार #${stData.queue_position}, ~${stData.wait_time ?? 10}s)`,
              bn: `ফ্রি কমিউনিটি GPU ছবি তৈরি করছে... (কিউ #${stData.queue_position}, ~${stData.wait_time ?? 10} সে.)`,
            })
          );
        }

        const genImg: string | undefined = stData?.generations?.[0]?.img;
        if (stData.done && genImg) {
          if (genImg.startsWith('http')) {
            const imgRes = await fetch(genImg);
            if (!imgRes.ok) throw new Error('Failed to download rendered image.');
            const blob = await imgRes.blob();
            const dataUrl = await blobToDataUrl(blob);
            if (!dataUrl) throw new Error('Failed to read generated image.');
            return {
              imageUrl: dataUrl,
              modelUsed: stData.generations[0].model || 'Community SDXL/SD',
            };
          }
          return {
            imageUrl: genImg.startsWith('data:') ? genImg : `data:image/webp;base64,${genImg}`,
            modelUsed: stData.generations[0].model || 'Community SDXL/SD',
          };
        }
      } catch (err: any) {
        if (err?.message?.includes('faulted')) throw err;
      }
    }
    return null;
  };

  const submitAndPollBrowserAiHorde = async (
    cleanPrompt: string,
    width: number,
    height: number
  ): Promise<{ imageUrl: string; modelUsed: string }> => {
    let hordeW = 512;
    let hordeH = 512;
    if (width > height * 1.3) {
      hordeW = 512;
      hordeH = 320;
    } else if (height > width * 1.3) {
      hordeW = 320;
      hordeH = 512;
    } else if (width > height * 1.1) {
      hordeW = 512;
      hordeH = 384;
    } else if (height > width * 1.1) {
      hordeW = 384;
      hordeH = 512;
    }

    setStatusNotice(
      pickText(lang, {
        en: 'Connecting via your browser to Free Community GPU...',
        hi: 'सीधे ब्राउज़र से मुफ़्त कम्युनिटी GPU से जुड़ रहे हैं...',
        bn: 'সরাসরি আপনার ব্রাউজার দিয়ে ফ্রি কমিউনিটি GPU-তে যুক্ত হচ্ছে...',
      })
    );

    const submitRes = await fetch('https://stablehorde.net/api/v2/generate/async', {
      method: 'POST',
      headers: {
        apikey: '0000000000',
        'Content-Type': 'application/json',
        'Client-Agent': 'BharatDesign:2.0:https://mprdegine.pages.dev',
      },
      body: JSON.stringify({
        prompt: cleanPrompt,
        params: { width: hordeW, height: hordeH, steps: 20, n: 1, sampler_name: 'k_euler_a' },
        nsfw: false,
        censor_nsfw: true,
        r2: true,
      }),
    });

    const submitJson: any = await submitRes.json().catch(() => null);
    if (!submitRes.ok || !submitJson?.id) {
      throw new Error(submitJson?.message || `Community GPU returned status ${submitRes.status}`);
    }

    const res = await pollAiHordeFromBrowser(submitJson.id, 1, 15);
    if (!res) {
      throw new Error(
        pickText(lang, {
          en: 'Community GPU queue took longer than expected. Please try again, or bind Cloudflare Workers AI ("AI") for instant 3-second generation.',
          hi: 'कम्युनिटी GPU कतार व्यस्त है। पुनः प्रयास करें या तुरंत इमेज के लिए Cloudflare Workers AI ("AI") जोड़ें।',
          bn: 'কমিউনিটি GPU এখন একটু ব্যস্ত আছে। কিছুক্ষণ পর আবার চেষ্টা করুন অথবা ৩ সেকেন্ডে ছবি পেতে Cloudflare-এ Workers AI ("AI") যোগ করুন।',
        })
      );
    }
    return res;
  };

  const handleGenerate = async () => {
    if (!prompt.trim()) return;

    setLoading(true);
    setErrorMessage(null);
    setStatusNotice(null);
    setGeneratedImage(null);
    setModelInfo(null);

    const seed = Math.floor(Math.random() * 999999);

    try {
      const response = await fetch('/api/generate-image', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          prompt: prompt.trim(),
          provider,
          model,
          width: currentRatioObj.width,
          height: currentRatioObj.height,
          seed,
        }),
      });

      const data = await response.json();

      if (data.code === 'AI_HORDE_PENDING' && data.pendingHordeId) {
        const hordeResult = await pollAiHordeFromBrowser(
          data.pendingHordeId,
          data.queuePosition ?? 0,
          data.waitTime ?? 15
        );
        if (hordeResult) {
          setGeneratedImage(hordeResult.imageUrl);
          setModelInfo(`Model: ${hordeResult.modelUsed} · AI Horde Community (100% Free)`);
          return;
        }
        throw new Error(
          pickText(lang, {
            en: 'Free Community GPU queue is currently busy. Please click Generate again in a few seconds.',
            hi: 'मुफ़्त कम्युनिटी GPU अभी व्यस्त है। कृपया कुछ सेकंड बाद फिर से प्रयास करें।',
            bn: 'ফ্রি কমিউনিটি GPU এখন ব্যস্ত আছে। কয়েক সেকেন্ড পর আবার চেষ্টা করুন।',
          })
        );
      }

      if (!response.ok || !data.success) {
        // Cloud server IPs (Cloudflare / Cloud Run) can hit AI Horde IP abuse timeouts.
        // Automatically retry directly from the user's own browser IP!
        if (provider === 'auto') {
          const browserResult = await submitAndPollBrowserAiHorde(
            prompt.trim(),
            currentRatioObj.width,
            currentRatioObj.height
          );
          setGeneratedImage(browserResult.imageUrl);
          setModelInfo(`Model: ${browserResult.modelUsed} · AI Horde (Browser Direct Free)`);
          return;
        }
        throw new Error(data.error || 'Failed to generate image from model provider.');
      }

      setGeneratedImage(data.imageUrl);
      setModelInfo(`Model: ${data.modelUsed} · ${data.provider}`);
    } catch (err: any) {
      console.error('Image generation error:', err);
      setErrorMessage(err.message || 'Generation failed. No fake image was generated.');
    } finally {
      setStatusNotice(null);
      setLoading(false);
    }
  };

  const handleDownloadStandalone = (format: 'png' | 'jpeg') => {
    if (!generatedImage) return;
    const a = document.createElement('a');
    a.href = generatedImage;
    a.download = `bharat-ai-art-${Date.now()}.${format === 'png' ? 'png' : 'jpg'}`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-black/80 backdrop-blur-sm animate-in fade-in duration-200">
      <div className="bg-slate-900 border border-slate-800 rounded-2xl w-full max-w-2xl max-h-[92vh] flex flex-col shadow-2xl overflow-hidden">
        {/* Modal Header */}
        <div className="flex items-center justify-between px-5 py-3.5 border-b border-slate-800 bg-slate-950/60">
          <div className="flex items-center gap-2">
            <div className="w-8 h-8 rounded-lg bg-amber-500/10 border border-amber-500/30 flex items-center justify-center">
              <Sparkles className="w-4 h-4 text-amber-400" />
            </div>
            <div>
              <h2 className="text-sm font-bold text-white flex items-center gap-2 flex-wrap">
                <span>
                  {pickText(lang, {
                    en: 'AI Photo & Backdrop Generator',
                    hi: 'AI फ़ोटो और इमेज जनरेटर',
                    bn: 'AI ফটো ও ইমেজ জেনারেটর',
                  })}
                </span>
                <span className="text-[10px] font-semibold text-emerald-400 bg-emerald-500/10 border border-emerald-500/20 px-2 py-0.5 rounded">
                  {provider === 'auto'
                    ? providerConfig?.cloudflareAi?.configured
                      ? 'Workers AI (Free FLUX.1)'
                      : '100% Free AI (Zero Key)'
                    : provider === 'openai'
                    ? 'OpenAI DALL-E-3'
                    : 'Hugging Face'}
                </span>
              </h2>
              <p className="text-xs text-slate-400">
                {pickText(lang, {
                  en: 'Generate real AI images with prompt presets & aspect ratio options.',
                  hi: 'प्रॉम्प्ट प्रीसेट व साइज विकल्पों के साथ असली AI इमेज बनाएँ।',
                  bn: 'প্রম্পট ও রেশিও বেছে আসল AI ছবি তৈরি করুন।',
                })}
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 hover:bg-slate-800 rounded-lg text-slate-400 hover:text-white transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Modal Body */}
        <div className="p-5 overflow-y-auto space-y-4 flex-1 text-xs">
          {/* Provider Selection */}
          <div className="space-y-1.5">
            <label className="font-semibold text-slate-200">
              {pickText(lang, {
                en: 'Image Generation Provider',
                hi: 'इमेज जनरेशन प्रदाता (AI Provider)',
                bn: 'ইমেজ জেনারেশন প্রোভাইডার',
              })}
            </label>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
              <button
                type="button"
                onClick={() => setProvider('auto')}
                className={`p-2.5 rounded-xl border text-left transition-colors ${
                  provider === 'auto'
                    ? 'bg-amber-500/20 border-amber-500/60 text-amber-200 font-bold'
                    : 'bg-slate-950 border-slate-800 text-slate-400 hover:text-white'
                }`}
              >
                <div className="flex items-center justify-between">
                  <span className="text-white font-bold">Free AI Studio</span>
                  <span className="text-[10px] text-emerald-400 font-semibold bg-emerald-500/10 px-1.5 py-0.5 rounded">
                    100% Free
                  </span>
                </div>
                <div className="text-[10px] text-slate-400 mt-0.5">
                  {providerConfig?.cloudflareAi?.configured
                    ? 'Cloudflare Workers AI Active'
                    : 'Zero Key · Community AI'}
                </div>
              </button>

              <button
                type="button"
                onClick={() => setProvider('openai')}
                className={`p-2.5 rounded-xl border text-left transition-colors ${
                  provider === 'openai'
                    ? 'bg-amber-500/20 border-amber-500/60 text-amber-200 font-bold'
                    : 'bg-slate-950 border-slate-800 text-slate-400 hover:text-white'
                }`}
              >
                <div className="flex items-center justify-between">
                  <span className="text-white font-bold">OpenAI DALL-E-3</span>
                  {providerConfig?.openai?.configured ? (
                    <span className="text-[10px] text-emerald-400 bg-emerald-500/10 px-1.5 py-0.5 rounded">Key Set</span>
                  ) : (
                    <span className="text-[10px] text-amber-400 bg-amber-500/10 px-1.5 py-0.5 rounded">Needs Key</span>
                  )}
                </div>
                <div className="text-[10px] text-slate-400 mt-0.5">OPENAI_API_KEY</div>
              </button>

              <button
                type="button"
                onClick={() => setProvider('huggingface')}
                className={`p-2.5 rounded-xl border text-left transition-colors ${
                  provider === 'huggingface'
                    ? 'bg-amber-500/20 border-amber-500/60 text-amber-200 font-bold'
                    : 'bg-slate-950 border-slate-800 text-slate-400 hover:text-white'
                }`}
              >
                <div className="flex items-center justify-between">
                  <span className="text-white font-bold">Hugging Face</span>
                  {providerConfig?.huggingface?.configured ? (
                    <span className="text-[10px] text-emerald-400 bg-emerald-500/10 px-1.5 py-0.5 rounded">Token Set</span>
                  ) : (
                    <span className="text-[10px] text-amber-400 bg-amber-500/10 px-1.5 py-0.5 rounded">Needs Token</span>
                  )}
                </div>
                <div className="text-[10px] text-slate-400 mt-0.5">HF_TOKEN secret</div>
              </button>
            </div>
          </div>

          {/* Prompt Input */}
          <div className="space-y-1.5">
            <label className="font-semibold text-slate-200 flex items-center justify-between">
              <span>
                {pickText(lang, {
                  en: 'Image Prompt Description *',
                  hi: 'इमेज प्रॉम्प्ट विवरण *',
                  bn: 'ইমেজ প্রম্পট বিবরণ *',
                })}
              </span>
              <span className="text-[11px] text-slate-400 font-mono">
                {currentRatioObj.width} × {currentRatioObj.height} px
              </span>
            </label>
            <textarea
              rows={3}
              value={prompt}
              onChange={(e) => setPrompt(e.target.value)}
              placeholder={pickText(lang, {
                en: 'Describe your desired image in English (e.g. Traditional Indian sweet shop counter, warm festive lighting, 4k photography)...',
                hi: 'अपनी मनचाही इमेज का विवरण लिखें (बेहतर परिणाम के लिए अंग्रेज़ी प्रॉम्प्ट चुनें या टाइप करें)...',
                bn: 'আপনার পছন্দের ছবির বিবরণ লিখুন (সেরা ফলের জন্য নিচের আইডিয়া থেকে ক্লিক করতে পারেন)...',
              })}
              className="w-full px-3.5 py-2.5 bg-slate-950 border border-slate-800 focus:border-amber-500 focus:outline-none rounded-xl text-xs text-slate-100 placeholder:text-slate-500 resize-none leading-relaxed"
            />
          </div>

          {/* Aspect Ratio Selector */}
          <div className="space-y-1.5">
            <label className="font-semibold text-slate-200">
              {pickText(lang, {
                en: 'Image Size & Aspect Ratio',
                hi: 'इमेज साइज़ और अनुपात (Aspect Ratio)',
                bn: 'ইমেজ সাইজ ও রেশিও',
              })}
            </label>
            <div className="grid grid-cols-2 sm:grid-cols-5 gap-1.5">
              {ASPECT_RATIOS.map((r) => (
                <button
                  key={r.id}
                  type="button"
                  onClick={() => setSelectedRatio(r.id)}
                  className={`p-2 rounded-xl border text-center transition-colors ${
                    selectedRatio === r.id
                      ? 'bg-amber-500/20 border-amber-500/60 text-amber-200 font-bold'
                      : 'bg-slate-950 border-slate-800 text-slate-400 hover:text-white'
                  }`}
                >
                  <div className="font-bold text-xs">{r.id}</div>
                  <div className="text-[10px] text-slate-500 truncate">{r.label}</div>
                </button>
              ))}
            </div>
          </div>

          {/* Indic Prompt Ideas */}
          <div className="space-y-1.5">
            <label className="font-semibold text-slate-200 flex items-center gap-1.5">
              <Wand2 className="w-3.5 h-3.5 text-amber-400" />
              <span>
                {pickText(lang, {
                  en: 'Bharat Prompt Ideas (Click to fill)',
                  hi: 'भारतीय प्रॉम्प्ट आइडिया (भरने के लिए क्लिक करें)',
                  bn: 'ইন্ডিক প্রম্পট আইডিয়া (ক্লিক করে বসান)',
                })}
              </span>
            </label>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 max-h-32 overflow-y-auto pr-1">
              {INDIC_PROMPT_PRESETS.map((item, i) => (
                <button
                  key={i}
                  type="button"
                  onClick={() => setPrompt(item.prompt)}
                  className="p-2 bg-slate-950 hover:bg-slate-800 border border-slate-800/80 hover:border-amber-500/40 rounded-lg text-left text-xs text-slate-300 transition-colors"
                >
                  <div className="font-semibold text-amber-300/90 truncate">{pickText(lang, item.title)}</div>
                  <div className="text-[10px] text-slate-500 truncate">{item.prompt}</div>
                </button>
              ))}
            </div>
          </div>

          {/* Error Message & Honest Fallback Actions */}
          {errorMessage && (
            <div className="p-3.5 bg-rose-950/40 border border-rose-800/60 rounded-xl space-y-2.5 animate-in fade-in">
              <div className="flex items-start gap-2 text-rose-300 text-xs">
                <AlertCircle className="w-4 h-4 text-rose-400 shrink-0 mt-0.5" />
                <div className="leading-relaxed">
                  <span className="font-bold block text-rose-200 mb-0.5">
                    {pickText(lang, {
                      en: 'API Diagnostic Notice',
                      hi: 'API त्रुटि सूचना',
                      bn: 'API ডায়াগনস্টিক নোটিশ',
                    })}
                  </span>
                  {errorMessage}
                </div>
              </div>

              {provider === 'huggingface' && (
                <div className="text-[11px] text-slate-300 bg-slate-950/80 p-3 rounded-lg border border-amber-500/30 space-y-1.5">
                  <div className="font-semibold text-amber-300">
                    {pickText(lang, {
                      en: 'Hugging Face Free Credits Exhausted / Required',
                      hi: 'Hugging Face मुफ़्त क्रेडिट समाप्त',
                      bn: 'Hugging Face ফ্রি ক্রেডিট শেষ বা পেইড ক্রেডিট চাইছে',
                    })}
                  </div>
                  <p className="text-slate-300 leading-relaxed">
                    {pickText(lang, {
                      en: 'Hugging Face Inference Providers only include minimal free credits per month. Switch to Free AI Studio (100% Free, Zero Credits Needed) below:',
                      hi: 'Hugging Face के मुफ़्त मासिक क्रेडिट सीमित हैं। बिना क्रेडिट के मुफ़्त इमेज बनाने के लिए Free AI Studio पर स्विच करें:',
                      bn: 'Hugging Face-এ ফ্রি মাসিক ক্রেডিট খুব কম থাকে। কোনো ক্রেডিট ছাড়াই ১০০% ফ্রি-তে ছবি বানাতে নিচের বাটনে ক্লিক করে Free AI Studio-তে যান:',
                    })}
                  </p>
                  <button
                    type="button"
                    onClick={() => {
                      setProvider('auto');
                      setErrorMessage(null);
                    }}
                    className="mt-1 px-3 py-1.5 bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-bold rounded-lg text-[11px] cursor-pointer"
                  >
                    {pickText(lang, {
                      en: 'Switch to Free AI Studio (No Credits Needed)',
                      hi: 'Free AI Studio पर जाएँ (मुफ़्त)',
                      bn: 'Free AI Studio ব্যবহার করুন (১০০% ফ্রি)',
                    })}
                  </button>
                </div>
              )}

              {provider === 'openai' && (
                <div className="text-[11px] text-slate-300 bg-slate-950/80 p-2.5 rounded-lg border border-slate-800 space-y-1">
                  <div className="font-semibold text-amber-300">OpenAI Authentication Notice</div>
                  <p className="text-slate-400">
                    HTTP 401 occurs when OPENAI_API_KEY is missing, expired, or has no active billing. Switch to <strong>Free AI Studio</strong> above.
                  </p>
                  <button
                    type="button"
                    onClick={() => {
                      setProvider('auto');
                      setErrorMessage(null);
                    }}
                    className="mt-1 px-2.5 py-1 bg-amber-500 text-slate-950 font-bold rounded text-[11px]"
                  >
                    {pickText(lang, {
                      en: 'Switch to Free AI Studio',
                      hi: 'मुफ़्त AI Studio पर जाएँ',
                      bn: 'ফ্রি AI Studio-তে যান',
                    })}
                  </button>
                </div>
              )}

              <div className="pt-2 border-t border-rose-900/40">
                <div className="text-[11px] font-semibold text-slate-300 mb-1.5">
                  {pickText(lang, {
                    en: 'Or design offline with curated Bharat templates:',
                    hi: 'या मुफ़्त ऑफ़लाइन टेम्पलेट से डिज़ाइन करें:',
                    bn: 'অথবা অফলাইন কিউরেটেড টেমপ্লেট দিয়ে ডিজাইন করুন:',
                  })}
                </div>
                <div className="flex flex-wrap gap-1.5">
                  <button
                    onClick={() => {
                      onApplyPresetTemplate('hindi-diwali-sweets-banner');
                      onClose();
                    }}
                    className="px-2.5 py-1 bg-slate-800 hover:bg-slate-700 text-amber-300 rounded text-[11px]"
                  >
                    हिन्दी मिठाई बैनर
                  </button>
                  <button
                    onClick={() => {
                      onApplyPresetTemplate('sweet-shop-banner');
                      onClose();
                    }}
                    className="px-2.5 py-1 bg-slate-800 hover:bg-slate-700 text-rose-300 rounded text-[11px]"
                  >
                    বাংলা মিষ্টি ভান্ডার
                  </button>
                  <button
                    onClick={() => {
                      onApplyPresetTemplate('english-grand-opening-banner');
                      onClose();
                    }}
                    className="px-2.5 py-1 bg-slate-800 hover:bg-slate-700 text-yellow-300 rounded text-[11px]"
                  >
                    English Grand Opening
                  </button>
                </div>
              </div>
            </div>
          )}

          {/* Generated Result Preview */}
          {generatedImage && (
            <div className="space-y-3 p-3.5 bg-slate-950 border border-emerald-500/30 rounded-xl">
              <div className="flex items-center justify-between text-xs">
                <span className="text-emerald-400 font-semibold flex items-center gap-1.5">
                  <CheckCircle2 className="w-4 h-4" />
                  <span>
                    {pickText(lang, {
                      en: 'Image Generated Successfully!',
                      hi: 'इमेज सफलतापूर्वक तैयार हो गई!',
                      bn: 'ইমেজ সফলভাবে তৈরি হয়েছে!',
                    })}
                  </span>
                </span>
                <span className="text-[11px] text-slate-400">{modelInfo}</span>
              </div>

              <div className="relative rounded-lg overflow-hidden border border-slate-800 max-h-60 flex items-center justify-center bg-black">
                <img
                  src={generatedImage}
                  alt="Generated AI Art"
                  className="w-full h-auto max-h-60 object-contain"
                />
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => handleDownloadStandalone('png')}
                  className="py-2 bg-slate-800 hover:bg-slate-700 text-slate-200 rounded-lg text-xs font-semibold flex items-center justify-center gap-1.5 transition-colors border border-slate-700"
                >
                  <Download className="w-3.5 h-3.5" />
                  <span>PNG</span>
                </button>
                <button
                  type="button"
                  onClick={() => handleDownloadStandalone('jpeg')}
                  className="py-2 bg-slate-800 hover:bg-slate-700 text-slate-200 rounded-lg text-xs font-semibold flex items-center justify-center gap-1.5 transition-colors border border-slate-700"
                >
                  <Download className="w-3.5 h-3.5" />
                  <span>JPG</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    onApplyAsBackground(generatedImage);
                    onClose();
                  }}
                  className="py-2 bg-amber-500 hover:bg-amber-400 text-slate-950 rounded-lg text-xs font-bold transition-colors shadow"
                >
                  {pickText(lang, {
                    en: 'Set Background',
                    hi: 'बैकग्राउंड बनाएँ',
                    bn: 'ব্যাকগ্রাউন্ড করুন',
                  })}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    onAddAsImageLayer(generatedImage);
                    onClose();
                  }}
                  className="py-2 bg-slate-750 hover:bg-slate-700 text-white rounded-lg text-xs font-semibold transition-colors"
                >
                  {pickText(lang, {
                    en: 'Add as Layer',
                    hi: 'लेयर जोड़ें',
                    bn: 'লেয়ার হিসেবে নিন',
                  })}
                </button>
              </div>
            </div>
          )}
        </div>

        {/* Modal Footer */}
        <div className="flex items-center justify-between px-5 py-3.5 border-t border-slate-800 bg-slate-950/70">
          <div className="text-[11px] text-slate-400">
            {loading
              ? statusNotice || `Generating (${elapsedSeconds}s)...`
              : 'Real model output · No fake graphics'}
          </div>
          <div className="flex items-center gap-2">
            <button
              onClick={onClose}
              className="px-3.5 py-1.5 hover:bg-slate-800 text-slate-400 hover:text-white rounded-xl text-xs transition-colors"
            >
              {t(UI_TRANSLATIONS.common.close)}
            </button>
            <button
              onClick={handleGenerate}
              disabled={loading || !prompt.trim()}
              className="px-4 py-2 bg-gradient-to-r from-amber-500 to-amber-600 hover:from-amber-400 hover:to-amber-500 text-slate-950 rounded-xl text-xs font-bold transition-all shadow-md shadow-amber-500/20 flex items-center gap-2 cursor-pointer disabled:opacity-50"
            >
              {loading ? (
                <>
                  <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                  <span>{elapsedSeconds}s...</span>
                </>
              ) : (
                <>
                  <Sparkles className="w-3.5 h-3.5 text-slate-950" />
                  <span>
                    {pickText(lang, {
                      en: 'Generate AI Image',
                      hi: 'AI इमेज बनाएँ',
                      bn: 'ছবি তৈরি করুন',
                    })}
                  </span>
                </>
              )}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
