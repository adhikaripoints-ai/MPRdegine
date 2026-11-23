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
  const [provider, setProvider] = useState<'pollinations' | 'openai' | 'huggingface'>('pollinations');
  const [model] = useState<'flux' | 'flux-realism' | 'turbo'>('flux');
  const [selectedRatio, setSelectedRatio] = useState('1:1');
  const [loading, setLoading] = useState(false);
  const [elapsedSeconds, setElapsedSeconds] = useState(0);
  const [generatedImage, setGeneratedImage] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [errorCode, setErrorCode] = useState<string | null>(null);
  const [modelInfo, setModelInfo] = useState<string | null>(null);
  const [providerConfig, setProviderConfig] = useState<any>(null);

  useEffect(() => {
    if (isOpen) {
      fetch('/api/config')
        .then((res) => res.json())
        .then((data) => {
          const providers = data?.providers;
          setProviderConfig(providers);
          if (providers) {
            if (!providers.pollinations?.hasKey && providers.huggingface?.configured) {
              setProvider('huggingface');
            } else if (
              !providers.pollinations?.hasKey &&
              !providers.huggingface?.configured &&
              providers.openai?.configured
            ) {
              setProvider('openai');
            }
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

  const tryDirectBrowserPollinations = async (
    cleanPrompt: string,
    width: number,
    height: number,
    seed: number
  ): Promise<string | null> => {
    try {
      const controller = new AbortController();
      const tId = setTimeout(() => controller.abort(), 14000);
      const url = `https://image.pollinations.ai/prompt/${encodeURIComponent(
        cleanPrompt
      )}?width=${Math.min(width, 1024)}&height=${Math.min(height, 1024)}&model=${model}&nologo=true&seed=${seed}`;
      const res = await fetch(url, { signal: controller.signal });
      clearTimeout(tId);
      if (!res.ok) return null;
      const cType = res.headers.get('content-type') || '';
      if (!cType.startsWith('image/')) return null;
      const blob = await res.blob();
      if (blob.size < 500) return null;
      return await new Promise<string | null>((resolve) => {
        const reader = new FileReader();
        reader.onloadend = () => resolve(typeof reader.result === 'string' ? reader.result : null);
        reader.onerror = () => resolve(null);
        reader.readAsDataURL(blob);
      });
    } catch {
      return null;
    }
  };

  const handleGenerate = async () => {
    if (!prompt.trim()) return;

    setLoading(true);
    setErrorMessage(null);
    setErrorCode(null);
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

      if (!response.ok || !data.success) {
        // If server IP received 402 from Pollinations, try user's own browser IP once before surfacing 402
        if (
          provider === 'pollinations' &&
          (response.status === 402 || data.code === 'POLLINATIONS_PAYMENT_REQUIRED')
        ) {
          const browserDataUrl = await tryDirectBrowserPollinations(
            prompt.trim(),
            currentRatioObj.width,
            currentRatioObj.height,
            seed
          );
          if (browserDataUrl) {
            setGeneratedImage(browserDataUrl);
            setModelInfo(`Model: FLUX.1 (${model}) · Direct Browser Fetch`);
            return;
          }
          setErrorCode('POLLINATIONS_PAYMENT_REQUIRED');
        } else if (data.code) {
          setErrorCode(data.code);
        }
        throw new Error(data.error || 'Failed to generate image from model provider.');
      }

      setGeneratedImage(data.imageUrl);
      setModelInfo(`Model: ${data.modelUsed} · ${data.provider}`);
    } catch (err: any) {
      console.error('Image generation error:', err);
      setErrorMessage(err.message || 'Generation failed. No fake image was generated.');
    } finally {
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
                  {provider === 'pollinations'
                    ? 'Free Open-Source (FLUX.1)'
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
                onClick={() => setProvider('pollinations')}
                className={`p-2.5 rounded-xl border text-left transition-colors ${
                  provider === 'pollinations'
                    ? 'bg-amber-500/20 border-amber-500/60 text-amber-200 font-bold'
                    : 'bg-slate-950 border-slate-800 text-slate-400 hover:text-white'
                }`}
              >
                <div className="flex items-center justify-between">
                  <span className="text-white font-bold">FLUX.1 Schnell</span>
                  {providerConfig?.pollinations?.hasKey ? (
                    <span className="text-[10px] text-emerald-400 font-semibold bg-emerald-500/10 px-1.5 py-0.5 rounded">
                      Key Set
                    </span>
                  ) : (
                    <span className="text-[10px] text-emerald-400 font-semibold bg-emerald-500/10 px-1.5 py-0.5 rounded">
                      Free Tier
                    </span>
                  )}
                </div>
                <div className="text-[10px] text-slate-400 mt-0.5">
                  {providerConfig?.pollinations?.hasKey ? 'POLLINATIONS_API_KEY' : 'Optional POLLINATIONS_API_KEY'}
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

              {provider === 'pollinations' &&
                (errorCode === 'POLLINATIONS_PAYMENT_REQUIRED' || errorMessage.includes('402')) && (
                  <div className="text-[11px] text-slate-300 bg-slate-950/80 p-3 rounded-lg border border-amber-500/30 space-y-1.5">
                    <div className="font-semibold text-amber-300">
                      {pickText(lang, {
                        en: 'Why HTTP 402 Happened & Free 1-Minute Fix:',
                        hi: 'HTTP 402 क्यों आया और मुफ़्त समाधान:',
                        bn: 'HTTP 402 কেন দেখাচ্ছে ও ১ মিনিটে ফ্রি সমাধান:',
                      })}
                    </div>
                    <p className="text-slate-300 leading-relaxed">
                      {pickText(lang, {
                        en: 'Pollinations now blocks shared cloud servers without a key (HTTP 402). Add any ONE of these 100% FREE keys in Cloudflare Pages -> Settings -> Variables and Secrets (Production + Preview), then redeploy:',
                        hi: 'Pollinations अब बिना कुंजी वाले क्लाउड अनुरोधों को 402 देता है। Cloudflare Pages -> Settings -> Variables and Secrets में नीचे दी गई कोई भी एक मुफ़्त कुंजी जोड़ें और फिर से डिप्लॉय करें:',
                        bn: 'Pollinations ফ্রি সার্ভার এখন API Key ছাড়া ক্লাউড রিকোয়েস্টে 402 দিচ্ছে। নিচের যেকোনো একটি ১০০% ফ্রি Key Cloudflare Pages → Settings → Variables and Secrets (Production + Preview)-এ সেভ করে পুনরায় Deploy করুন:',
                      })}
                    </p>
                    <ul className="list-disc pl-4 space-y-0.5 text-slate-300">
                      <li>
                        <strong className="text-emerald-300">HF_TOKEN</strong> — Hugging Face Free Token (huggingface.co/settings/tokens)
                      </li>
                      <li>
                        <strong className="text-amber-300">POLLINATIONS_API_KEY</strong> — Free Pollinations Key (enter.pollinations.ai)
                      </li>
                    </ul>
                  </div>
                )}

              {provider === 'openai' && (
                <div className="text-[11px] text-slate-300 bg-slate-950/80 p-2.5 rounded-lg border border-slate-800 space-y-1">
                  <div className="font-semibold text-amber-300">OpenAI Authentication Notice</div>
                  <p className="text-slate-400">
                    HTTP 401 occurs when OPENAI_API_KEY is missing, expired, or has no active billing. Switch to <strong>FLUX.1 Schnell</strong> or <strong>Hugging Face</strong> above.
                  </p>
                  <button
                    type="button"
                    onClick={() => {
                      setProvider(providerConfig?.huggingface?.configured ? 'huggingface' : 'pollinations');
                      setErrorMessage(null);
                      setErrorCode(null);
                    }}
                    className="mt-1 px-2.5 py-1 bg-amber-500 text-slate-950 font-bold rounded text-[11px]"
                  >
                    {pickText(lang, {
                      en: 'Switch to Free Open-Source Model',
                      hi: 'मुफ़्त ओपन-सोर्स मॉडल पर जाएँ',
                      bn: 'ফ্রি ওপেন-সোর্স মডেলে যান',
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
            {loading ? `Generating (${elapsedSeconds}s)...` : 'Real model output · No fake graphics'}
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
