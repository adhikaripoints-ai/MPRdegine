import React, { useState, useEffect, useRef } from 'react';
import {
  Volume2,
  Sparkles,
  Download,
  AudioLines,
  Users,
  Mic2,
  Sliders,
  AlertCircle,
  Loader2,
  ArrowRight,
} from 'lucide-react';
import { useLanguage, pickText } from '../i18n/LanguageContext';
import { authFetch } from '../utils/authFetch';
import { useSubscription } from '../contexts/SubscriptionContext';

type TtsMode = 'single' | 'voice_design' | 'dialogue';
type VoiceId = 'Kore' | 'Puck' | 'Charon' | 'Fenrir' | 'Zephyr';

interface TextToAudioPanelProps {
  onLoadIntoEditor: (blob: Blob, title: string) => Promise<void> | void;
  initialScriptText?: string;
}

const VOICES: Array<{
  id: VoiceId;
  tone: { en: string; hi: string; bn: string };
}> = [
  {
    id: 'Kore',
    tone: {
      en: 'Warm & Clear',
      hi: 'साफ़ व मधुर',
      bn: 'স্পষ্ট ও মধুর',
    },
  },
  {
    id: 'Puck',
    tone: {
      en: 'Upbeat & Friendly',
      hi: 'ऊर्जावान व मित्रवत',
      bn: 'প্রাণবন্ত ও বন্ধুত্বপূর্ণ',
    },
  },
  {
    id: 'Charon',
    tone: {
      en: 'Deep & Authoritative',
      hi: 'गंभीर व दमदार',
      bn: 'গভীর ও গম্ভীর',
    },
  },
  {
    id: 'Fenrir',
    tone: {
      en: 'Bold & Expressive',
      hi: 'प्रभावशाली',
      bn: 'দৃঢ় ও স্পষ্ট',
    },
  },
  {
    id: 'Zephyr',
    tone: {
      en: 'Bright & Smooth',
      hi: 'हल्का व सहज',
      bn: 'সাবলীল ও মিষ্টি',
    },
  },
];

const QUICK_SCRIPTS: Array<{
  id: string;
  label: { en: string; hi: string; bn: string };
  text: string;
  style: string;
  voice: VoiceId;
}> = [
  {
    id: 'bn_shop',
    label: { en: 'Bengali Shop Ad', hi: 'बंगाली दुकान विज्ञापन', bn: 'বাংলা দোকানের বিজ্ঞাপন' },
    text: 'নমস্কার! আমাদের দোকানে চলছে উৎসবের বিশেষ ধামাকা অফার। আজই আসুন আর সব পণ্যে পান ৩০ শতাংশ পর্যন্ত আকর্ষণীয় ছাড়!',
    style: 'Warm, enthusiastic Bengali radio announcer',
    voice: 'Kore',
  },
  {
    id: 'hi_promo',
    label: { en: 'Hindi Store Offer', hi: 'हिन्दी स्टोर ऑफ़र', bn: 'হিন্দি স্টোর অফার' },
    text: 'नमस्ते दोस्तों! भारत सुपर मार्ट में त्योहारों का शानदार मेला शुरू हो चुका है। आज ही विज़िट करें और हर खरीदारी पर पाएं खास बचत।',
    style: 'Cheerful, welcoming Indian retail promo voice',
    voice: 'Puck',
  },
  {
    id: 'en_reel',
    label: { en: 'English Brand Intro', hi: 'अंग्रेज़ी ब्रांड इंट्रो', bn: 'ইংরেজি ব্র্যান্ড ইন্ট্রো' },
    text: 'Welcome to MPR Hub. Create custom print merch, festival banners, GST bills, and studio-grade audio promos in minutes.',
    style: 'Crisp, modern commercial voiceover',
    voice: 'Zephyr',
  },
];

const STYLE_PRESETS = [
  'Clear, professional studio voiceover',
  'Warm, enthusiastic festive shop advertisement',
  'Calm, soothing documentary storyteller',
  'Crisp news anchor delivery',
];

function base64ToWavBlob(base64: string, mimeType = 'audio/wav'): Blob {
  const binary = atob(base64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return new Blob([bytes], { type: mimeType });
}

export const TextToAudioPanel: React.FC<TextToAudioPanelProps> = ({
  onLoadIntoEditor,
  initialScriptText,
}) => {
  const { lang } = useLanguage();
  const { isPro } = useSubscription();
  const audioRef = useRef<HTMLAudioElement | null>(null);

  const [mode, setMode] = useState<TtsMode>('single');
  const [text, setText] = useState<string>(
    lang === 'bn'
      ? QUICK_SCRIPTS[0].text
      : lang === 'hi'
      ? QUICK_SCRIPTS[1].text
      : QUICK_SCRIPTS[2].text
  );
  const [voiceName, setVoiceName] = useState<VoiceId>('Kore');
  const [stylePrompt, setStylePrompt] = useState<string>(STYLE_PRESETS[0]);

  // Dual-speaker dialogue inputs
  const [speakerAName, setSpeakerAName] = useState<string>('Riya');
  const [speakerAVoice, setSpeakerAVoice] = useState<VoiceId>('Kore');
  const [speakerAStyle, setSpeakerAStyle] = useState<string>('Warm, cheerful shop host');
  const [speakerAText, setSpeakerAText] = useState<string>(
    'নমস্কার! উৎসবের শপিং কি শুরু হয়ে গেছে? <breath> আমাদের স্টোরে আজ নতুন কালেকশন এসেছে!'
  );

  const [speakerBName, setSpeakerBName] = useState<string>('Aarav');
  const [speakerBVoice, setSpeakerBVoice] = useState<VoiceId>('Puck');
  const [speakerBStyle, setSpeakerBStyle] = useState<string>('Curious, excited co-host');
  const [speakerBText, setSpeakerBText] = useState<string>(
    '|yeah| দারুণ খবর! আর সাথে কি বিশেষ ডিসকাউন্টও থাকছে নাকি?'
  );

  const [isGenerating, setIsGenerating] = useState<boolean>(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [generatedAudio, setGeneratedAudio] = useState<{
    blob: Blob;
    url: string;
    signedUrl?: string | null;
    storageMode?: string;
    watermarkEngine?: string;
    engineLabel: string;
    voiceLabel: string;
    title: string;
  } | null>(null);
  const [sendingToEditor, setSendingToEditor] = useState<boolean>(false);

  useEffect(() => {
    if (initialScriptText && initialScriptText.trim()) {
      setMode('single');
      setText(initialScriptText.trim());
    }
  }, [initialScriptText]);

  // Clean up object URLs on replace/unmount
  useEffect(() => {
    return () => {
      if (generatedAudio?.url) {
        URL.revokeObjectURL(generatedAudio.url);
      }
    };
  }, [generatedAudio]);

  const handleGenerate = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);

    if (mode !== 'dialogue' && !text.trim()) {
      setErrorMsg(
        pickText(lang, {
          en: 'Please enter the text you want to convert into audio.',
          hi: 'कृपया ऑडियो बनाने के लिए टेक्स्ट लिखें।',
          bn: 'অডিও তৈরি করার জন্য অনুগ্রহ করে কিছু লেখা লিখুন।',
        })
      );
      return;
    }

    if (mode === 'dialogue' && (!speakerAText.trim() || !speakerBText.trim())) {
      setErrorMsg(
        pickText(lang, {
          en: 'Please enter lines for both Speaker 1 and Speaker 2.',
          hi: 'कृपया दोनों वक्ताओं के लिए संवाद लिखें।',
          bn: 'অনুগ্রহ করে দুই বক্তার জন্যই সংলাপ লিখুন।',
        })
      );
      return;
    }

    setIsGenerating(true);
    try {
      const payload =
        mode === 'dialogue'
          ? {
              mode: 'dialogue',
              speakerA: {
                name: speakerAName.trim() || 'Speaker 1',
                voiceName: speakerAVoice,
                style: speakerAStyle.trim(),
                text: speakerAText.trim(),
              },
              speakerB: {
                name: speakerBName.trim() || 'Speaker 2',
                voiceName: speakerBVoice,
                style: speakerBStyle.trim(),
                text: speakerBText.trim(),
              },
            }
          : {
              mode,
              text: text.trim(),
              voiceName,
              stylePrompt: stylePrompt.trim(),
            };

      const res = await authFetch('/api/text-to-audio', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ...payload, watermark: !isPro }),
      });

      const json = (await res.json().catch(() => null)) as {
        success?: boolean;
        audioBase64?: string;
        mimeType?: string;
        engineLabel?: string;
        voiceLabel?: string;
        signedUrl?: string;
        storageMode?: string;
        watermarkEngine?: string;
        error?: string;
      } | null;

      if (!res.ok || !json?.success || !json.audioBase64) {
        throw new Error(
          json?.error || `Audio generation failed (HTTP ${res.status}).`
        );
      }

      const wavBlob = base64ToWavBlob(
        json.audioBase64,
        json.mimeType || 'audio/wav'
      );
      const nextUrl = URL.createObjectURL(wavBlob);

      setGeneratedAudio((prev) => {
        if (prev?.url) URL.revokeObjectURL(prev.url);
        return {
          blob: wavBlob,
          url: nextUrl,
          signedUrl: typeof json.signedUrl === 'string' ? json.signedUrl : null,
          storageMode: json.storageMode,
          watermarkEngine: json.watermarkEngine,
          engineLabel:
            mode === 'dialogue'
              ? '2-Speaker Dialogue · 24kHz WAV'
              : mode === 'voice_design'
              ? 'Voice Design · 24kHz WAV'
              : 'MPR Hub Voice · 24kHz WAV',
          voiceLabel: json.voiceLabel || voiceName,
          title:
            mode === 'dialogue'
              ? `tts-dialogue-${speakerAName.toLowerCase()}`
              : `tts-${voiceName.toLowerCase()}`,
        };
      });
    } catch (err: unknown) {
      setErrorMsg(
        err instanceof Error
          ? err.message
          : 'Could not generate audio from text.'
      );
    } finally {
      setIsGenerating(false);
    }
  };

  const handleDownloadGenerated = () => {
    if (!generatedAudio) return;
    const a = document.createElement('a');
    a.href = generatedAudio.url;
    a.download = `${generatedAudio.title}-${Date.now()}.wav`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
  };

  const handleSendToEditor = async () => {
    if (!generatedAudio) return;
    setSendingToEditor(true);
    try {
      await onLoadIntoEditor(generatedAudio.blob, generatedAudio.title);
    } finally {
      setSendingToEditor(false);
    }
  };

  const charCount =
    mode === 'dialogue'
      ? speakerAText.length + speakerBText.length
      : text.length;

  return (
    <form onSubmit={handleGenerate} className="space-y-4">
      {/* Header & Mode Switcher */}
      <div className="p-4 rounded-2xl bg-slate-950 border border-slate-800 space-y-3">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
          <div>
            <h3 className="text-sm font-bold text-white flex items-center gap-2">
              <Volume2 className="w-4 h-4 text-amber-400 shrink-0" />
              <span>
                {pickText(lang, {
                  en: 'AI Text-to-Audio Generator (Bengali · Hindi · English)',
                  hi: 'AI टेक्स्ट-टू-ऑडियो जनरेटर (हिन्दी · বাংলা · English)',
                  bn: 'AI টেক্সট-টু-অডিও জেনারেটর (বাংলা · हिन्दी · English)',
                })}
              </span>
            </h3>
            <p className="text-[11px] text-slate-400 mt-0.5">
              {pickText(lang, {
                en: 'Turn scripts into studio WAV speech, then trim, add EQ, or download instantly.',
                hi: 'किसी भी स्क्रिप्ट से स्टूडियो WAV आवाज़ बनाएँ, ट्रिम करें या डाउनलोड करें।',
                bn: 'যেকোনো লেখা থেকে স্টুডিও কোয়ালিটির WAV অডিও তৈরি করে ট্রিম বা ডাউনলোড করুন।',
              })}
            </p>
          </div>

          <div
            role="tablist"
            aria-label="TTS Mode"
            className="inline-flex items-center bg-slate-900 border border-slate-800 rounded-xl p-0.5 shrink-0"
          >
            <button
              type="button"
              role="tab"
              aria-selected={mode === 'single'}
              onClick={() => setMode('single')}
              className={`px-2.5 py-1.5 rounded-lg text-xs font-semibold flex items-center gap-1.5 cursor-pointer transition-colors ${
                mode === 'single'
                  ? 'bg-emerald-500 text-slate-950'
                  : 'text-slate-400 hover:text-white'
              }`}
            >
              <Mic2 className="w-3.5 h-3.5" />
              <span>
                {pickText(lang, { en: 'Standard Voice', hi: 'स्टैंडर्ड वॉइस', bn: 'সিঙ্গেল ভয়েস' })}
              </span>
            </button>

            <button
              type="button"
              role="tab"
              aria-selected={mode === 'voice_design'}
              onClick={() => setMode('voice_design')}
              className={`px-2.5 py-1.5 rounded-lg text-xs font-semibold flex items-center gap-1.5 cursor-pointer transition-colors ${
                mode === 'voice_design'
                  ? 'bg-amber-500 text-slate-950'
                  : 'text-slate-400 hover:text-white'
              }`}
            >
              <Sliders className="w-3.5 h-3.5" />
              <span>
                {pickText(lang, { en: 'Voice Design', hi: 'वॉइस डिज़ाइन', bn: 'ভয়েস ডিজাইন' })}
              </span>
            </button>

            <button
              type="button"
              role="tab"
              aria-selected={mode === 'dialogue'}
              onClick={() => setMode('dialogue')}
              className={`px-2.5 py-1.5 rounded-lg text-xs font-semibold flex items-center gap-1.5 cursor-pointer transition-colors ${
                mode === 'dialogue'
                  ? 'bg-sky-500 text-slate-950'
                  : 'text-slate-400 hover:text-white'
              }`}
            >
              <Users className="w-3.5 h-3.5" />
              <span>
                {pickText(lang, { en: '2-Speaker Dialogue', hi: '2-वक्ता संवाद', bn: '২ জনের সংলাপ' })}
              </span>
            </button>
          </div>
        </div>

        {/* Quick Sample Scripts for Single / Voice Design */}
        {mode !== 'dialogue' && (
          <div className="flex flex-wrap items-center gap-2 pt-1">
            <span className="text-[11px] text-slate-400">
              {pickText(lang, { en: 'Samples:', hi: 'उदाहरण:', bn: 'নমুনা:' })}
            </span>
            {QUICK_SCRIPTS.map((sample) => (
              <button
                key={sample.id}
                type="button"
                onClick={() => {
                  setText(sample.text);
                  setStylePrompt(sample.style);
                  setVoiceName(sample.voice);
                }}
                className="px-2.5 py-1 rounded-lg bg-slate-900 border border-slate-800 hover:border-amber-500/60 text-[11px] font-medium text-slate-300 hover:text-amber-300 transition-colors cursor-pointer"
              >
                {pickText(lang, sample.label)}
              </button>
            ))}
          </div>
        )}
      </div>

      {/* Script Input Area */}
      {mode !== 'dialogue' ? (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
          <div className="lg:col-span-7 p-4 rounded-2xl bg-slate-950 border border-slate-800 space-y-2.5">
            <div className="flex items-center justify-between text-xs">
              <label htmlFor="tts-script-input" className="font-bold text-slate-200">
                {pickText(lang, {
                  en: 'Script / Text to Speak',
                  hi: 'बोलने के लिए टेक्स्ट लिखें',
                  bn: 'অডিওর জন্য লেখা লিখুন',
                })}
              </label>
              <span className="font-mono text-[11px] text-slate-400 tabular-nums">
                {charCount} / 3200
              </span>
            </div>
            <textarea
              id="tts-script-input"
              rows={6}
              maxLength={3200}
              value={text}
              onChange={(e) => setText(e.target.value)}
              placeholder={pickText(lang, {
                en: 'Type or paste Bengali, Hindi, or English text here...',
                hi: 'यहाँ हिन्दी, বাংলা या English टेक्स्ट लिखें...',
                bn: 'এখানে বাংলা, হিন্দি বা ইংরেজি লেখা টাইপ বা পেস্ট করুন...',
              })}
              className="w-full rounded-xl bg-slate-900 border border-slate-800 focus:border-amber-500 focus:outline-none p-3 text-xs sm:text-sm text-white leading-relaxed resize-y"
            />
            {mode === 'voice_design' && (
              <p className="text-[11px] text-amber-300/90">
                {pickText(lang, {
                  en: 'Tip: Use vocal cues like <breath> or <laugh> inside Voice Design for natural expression.',
                  hi: 'टिप: प्राकृतिक आवाज़ के लिए <breath> या <laugh> जैसे संकेत उपयोग कर सकते हैं।',
                  bn: 'টিপস: স্বাভাবিক অনুভূতির জন্য লেখায় <breath> বা <laugh> ব্যবহার করতে পারেন।',
                })}
              </p>
            )}
          </div>

          <div className="lg:col-span-5 p-4 rounded-2xl bg-slate-950 border border-slate-800 space-y-4">
            <div className="space-y-2">
              <div className="text-xs font-bold text-slate-200">
                {pickText(lang, {
                  en: 'Select Voice Persona',
                  hi: 'आवाज़ चुनें',
                  bn: 'ভয়েস নির্বাচন করুন',
                })}
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-1 gap-1.5">
                {VOICES.map((v) => (
                  <button
                    key={v.id}
                    type="button"
                    onClick={() => setVoiceName(v.id)}
                    className={`px-3 py-2 rounded-xl border text-left flex items-center justify-between transition-colors cursor-pointer ${
                      voiceName === v.id
                        ? 'bg-emerald-500/15 border-emerald-400 text-white'
                        : 'bg-slate-900 border-slate-800 hover:border-slate-700 text-slate-300'
                    }`}
                  >
                    <span className="text-xs font-bold">{v.id}</span>
                    <span className="text-[11px] text-slate-400">
                      {pickText(lang, v.tone)}
                    </span>
                  </button>
                ))}
              </div>
            </div>

            <div className="space-y-1.5">
              <label htmlFor="tts-style-input" className="text-xs font-bold text-slate-200 block">
                {pickText(lang, {
                  en: 'Speaking Style & Emotion',
                  hi: 'बोलने का अंदाज़ (Style)',
                  bn: 'কথা বলার ধরন ও ভঙ্গি',
                })}
              </label>
              <input
                id="tts-style-input"
                type="text"
                value={stylePrompt}
                onChange={(e) => setStylePrompt(e.target.value)}
                placeholder="e.g. Warm, cheerful Bengali narrator"
                className="w-full rounded-xl bg-slate-900 border border-slate-800 focus:border-amber-500 focus:outline-none px-3 py-2 text-xs text-white"
              />
              <div className="flex flex-wrap gap-1.5 pt-1">
                {STYLE_PRESETS.map((preset) => (
                  <button
                    key={preset}
                    type="button"
                    onClick={() => setStylePrompt(preset)}
                    className="text-[10px] px-2 py-1 rounded bg-slate-900 border border-slate-800 hover:border-slate-600 text-slate-300 cursor-pointer"
                  >
                    {preset}
                  </button>
                ))}
              </div>
            </div>
          </div>
        </div>
      ) : (
        /* Dual-Speaker Dialogue Editor */
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div className="p-4 rounded-2xl bg-slate-950 border border-slate-800 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-bold text-emerald-300">
                {pickText(lang, { en: 'Speaker 1', hi: 'वक्ता 1', bn: 'বক্তা ১' })}
              </span>
              <select
                value={speakerAVoice}
                onChange={(e) => setSpeakerAVoice(e.target.value as VoiceId)}
                className="bg-slate-900 border border-slate-700 rounded-lg px-2 py-1 text-xs text-white"
              >
                {VOICES.map((v) => (
                  <option key={v.id} value={v.id}>
                    {v.id} ({v.tone.en})
                  </option>
                ))}
              </select>
            </div>
            <div className="grid grid-cols-2 gap-2">
              <input
                type="text"
                value={speakerAName}
                onChange={(e) => setSpeakerAName(e.target.value)}
                placeholder="Name"
                className="bg-slate-900 border border-slate-800 rounded-lg px-2.5 py-1.5 text-xs text-white"
              />
              <input
                type="text"
                value={speakerAStyle}
                onChange={(e) => setSpeakerAStyle(e.target.value)}
                placeholder="Tone/Style"
                className="bg-slate-900 border border-slate-800 rounded-lg px-2.5 py-1.5 text-xs text-white"
              />
            </div>
            <textarea
              rows={4}
              value={speakerAText}
              onChange={(e) => setSpeakerAText(e.target.value)}
              className="w-full rounded-xl bg-slate-900 border border-slate-800 focus:border-emerald-500 focus:outline-none p-2.5 text-xs text-white"
            />
          </div>

          <div className="p-4 rounded-2xl bg-slate-950 border border-slate-800 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-bold text-sky-300">
                {pickText(lang, { en: 'Speaker 2', hi: 'वक्ता 2', bn: 'বক্তা ২' })}
              </span>
              <select
                value={speakerBVoice}
                onChange={(e) => setSpeakerBVoice(e.target.value as VoiceId)}
                className="bg-slate-900 border border-slate-700 rounded-lg px-2 py-1 text-xs text-white"
              >
                {VOICES.map((v) => (
                  <option key={v.id} value={v.id}>
                    {v.id} ({v.tone.en})
                  </option>
                ))}
              </select>
            </div>
            <div className="grid grid-cols-2 gap-2">
              <input
                type="text"
                value={speakerBName}
                onChange={(e) => setSpeakerBName(e.target.value)}
                placeholder="Name"
                className="bg-slate-900 border border-slate-800 rounded-lg px-2.5 py-1.5 text-xs text-white"
              />
              <input
                type="text"
                value={speakerBStyle}
                onChange={(e) => setSpeakerBStyle(e.target.value)}
                placeholder="Tone/Style"
                className="bg-slate-900 border border-slate-800 rounded-lg px-2.5 py-1.5 text-xs text-white"
              />
            </div>
            <textarea
              rows={4}
              value={speakerBText}
              onChange={(e) => setSpeakerBText(e.target.value)}
              className="w-full rounded-xl bg-slate-900 border border-slate-800 focus:border-sky-500 focus:outline-none p-2.5 text-xs text-white"
            />
          </div>
        </div>
      )}

      {/* Action Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <span className="text-[11px] text-slate-400">
          {mode === 'single'
            ? pickText(lang, {
                en: 'MPR Voice Engine · 24kHz Studio WAV',
                hi: 'एमपीआर वॉइस इंजन · 24kHz स्टूडियो WAV',
                bn: 'এম্পিয়ার ভয়েস ইঞ্জিন · 24kHz স্টুডিও WAV',
              })
            : pickText(lang, {
                en: 'MPR Pro Voice Engine (Dialogue & Style) · 24kHz WAV',
                hi: 'एमपीआर प्रो वॉइस इंजन (संवाद व स्टाइल) · 24kHz WAV',
                bn: 'এম্পিয়ার প্রো ভয়েস ইঞ্জিন (সংলাপ ও স্টাইল) · 24kHz WAV',
              })}
        </span>

        <button
          type="submit"
          disabled={isGenerating}
          className="px-5 py-2.5 rounded-xl bg-gradient-to-r from-amber-400 to-amber-500 hover:from-amber-300 hover:to-amber-400 disabled:opacity-60 text-slate-950 font-bold text-xs flex items-center gap-2 shadow-md shadow-amber-500/20 cursor-pointer"
        >
          {isGenerating ? (
            <>
              <Loader2 className="w-4 h-4 animate-spin" />
              <span>
                {pickText(lang, {
                  en: 'Generating Audio...',
                  hi: 'ऑडियो बन रहा है...',
                  bn: 'অডিও তৈরি হচ্ছে...',
                })}
              </span>
            </>
          ) : (
            <>
              <Sparkles className="w-4 h-4" />
              <span>
                {pickText(lang, {
                  en: 'Generate Speech Audio',
                  hi: 'टेक्स्ट से ऑडियो बनाएँ',
                  bn: 'টেক্সট থেকে অডিও তৈরি করুন',
                })}
              </span>
            </>
          )}
        </button>
      </div>

      {/* Error Message */}
      {errorMsg && (
        <div className="p-3.5 rounded-xl bg-rose-500/15 border border-rose-500/40 text-xs text-rose-200 flex items-start gap-2">
          <AlertCircle className="w-4 h-4 text-rose-400 shrink-0 mt-0.5" />
          <span>{errorMsg}</span>
        </div>
      )}

      {/* Generated Audio Output Box */}
      {generatedAudio && (
        <div className="p-4 rounded-2xl bg-slate-950 border border-emerald-500/40 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <div className="text-xs font-bold text-emerald-300">
                {pickText(lang, {
                  en: 'Generated Studio Audio Ready',
                  hi: 'जेनरेट किया गया स्टूडियो ऑडियो तैयार है',
                  bn: 'তৈরি হওয়া স্টুডিও অডিও প্রস্তুত',
                })}
              </div>
              <div className="text-[11px] text-slate-400 font-mono">
                Voice: {generatedAudio.voiceLabel} · {generatedAudio.engineLabel}
                {generatedAudio.watermarkEngine ? ` · ${generatedAudio.watermarkEngine}` : ''}
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={handleSendToEditor}
                disabled={sendingToEditor}
                className="px-3 py-1.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 text-xs font-bold flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
              >
                <AudioLines className="w-3.5 h-3.5" />
                <span>
                  {pickText(lang, {
                    en: 'Edit / Trim in Studio',
                    hi: 'वेवफ़ॉर्म एडिटर में खोलें',
                    bn: 'ওয়েভফর্ম এডিটরে নিন',
                  })}
                </span>
                <ArrowRight className="w-3.5 h-3.5" />
              </button>

              <button
                type="button"
                onClick={handleDownloadGenerated}
                className="px-3 py-1.5 rounded-xl bg-slate-900 border border-slate-700 hover:border-amber-400 text-slate-200 text-xs font-semibold flex items-center gap-1.5 cursor-pointer"
              >
                <Download className="w-3.5 h-3.5 text-amber-400" />
                <span>
                  {pickText(lang, {
                    en: 'Download WAV',
                    hi: 'WAV डाउनलोड',
                    bn: 'WAV ডাউনলোড',
                  })}
                </span>
              </button>
            </div>
          </div>

          <audio
            ref={audioRef}
            controls
            src={generatedAudio.url}
            className="w-full h-10 rounded-lg"
          />
        </div>
      )}
    </form>
  );
};
