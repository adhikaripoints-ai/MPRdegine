import React, { useState, useRef, useEffect, useCallback } from 'react';
import {
  X,
  Mic,
  Square,
  Pause,
  Play,
  Upload,
  Download,
  AudioLines,
  Scissors,
  SlidersHorizontal,
  Sparkles,
  RefreshCw,
  Volume2,
  ShieldCheck,
} from 'lucide-react';
import { useLanguage, pickText } from '../i18n/LanguageContext';
import { useAuth } from '../contexts/AuthContext';
import { useSubscription } from '../contexts/SubscriptionContext';
import { authFetch } from '../utils/authFetch';
import { VisualWaveformTrimmer } from './VisualWaveformTrimmer';
import { TextToAudioPanel } from './TextToAudioPanel';
import {
  AudioEditSettings,
  DEFAULT_AUDIO_SETTINGS,
  decodeAudioToBuffer,
  computeWaveformPeaks,
  cropAudioBuffer,
  processAudioBuffer,
  encodeAudioBufferToWav,
  formatAudioTime,
} from '../utils/audioStudio';

interface AudioStudioModalProps {
  isOpen: boolean;
  onClose: () => void;
  initialMode?: 'editor' | 'tts';
  initialTtsText?: string;
}

type AudioTab = 'noise' | 'edit' | 'presets';

interface AudioPreset {
  id: string;
  label: { en: string; hi: string; bn: string };
  desc: { en: string; hi: string; bn: string };
  patch: Partial<AudioEditSettings>;
}

const AUDIO_PRESETS: AudioPreset[] = [
  {
    id: 'original',
    label: { en: 'Original Raw', hi: 'मूल ऑडियो', bn: 'আসল অডিও' },
    desc: { en: 'No noise gate or EQ applied', hi: 'बिना किसी फ़िल्टर के', bn: 'কোনো ফিল্টার ছাড়া' },
    patch: {
      noiseRemoval: 0,
      rumbleCut: false,
      voiceClarity: false,
      normalize: false,
      gainPct: 100,
      bassDb: 0,
      trebleDb: 0,
      speed: 1,
      reverse: false,
    },
  },
  {
    id: 'podcast',
    label: { en: 'Podcast & Voiceover', hi: 'पॉडकास्ट / वॉइसओवर', bn: 'পডকাস্ট ও ভয়েসওভার' },
    desc: { en: '75% Noise Removal + Voice Boost + Normalize', hi: '75% नॉइज़ रिमूवल + वॉइस बूस्ट', bn: '৭৫% নয়েজ রিমুভাল + ভয়েস বুস্ট' },
    patch: {
      noiseRemoval: 75,
      rumbleCut: true,
      voiceClarity: true,
      normalize: true,
      gainPct: 105,
      bassDb: 2,
      trebleDb: 3,
      fadeInSec: 0.1,
      fadeOutSec: 0.2,
    },
  },
  {
    id: 'deep_clean',
    label: { en: 'Deep Noise Clean', hi: 'डीप नॉइज़ क्लीन', bn: 'ডিপ নয়েজ ক্লিন' },
    desc: { en: '92% Fan/Hiss Cut + 110Hz Rumble Filter', hi: 'पंखे और बैकग्राउंड शोर की पूरी सफ़ाई', bn: 'ফ্যান ও ব্যাকগ্রাউন্ড শব্দের সর্বোচ্চ রিমুভাল' },
    patch: {
      noiseRemoval: 92,
      rumbleCut: true,
      voiceClarity: true,
      normalize: true,
      gainPct: 110,
      bassDb: -2,
      trebleDb: 2,
    },
  },
  {
    id: 'radio',
    label: { en: 'Warm Studio Host', hi: 'वॉर्म रेडियो होस्ट', bn: 'ওয়ার্ম রেডিও হোস্ট' },
    desc: { en: 'Rich Bass + Broadcast Compression', hi: 'गहरी आवाज़ और ब्रॉडकास्ट क्लैरिटी', bn: 'গভীর ভয়েস ও ব্রডকাস্ট কোয়ালিটি' },
    patch: {
      noiseRemoval: 55,
      rumbleCut: true,
      voiceClarity: true,
      normalize: true,
      bassDb: 5,
      trebleDb: 2,
      gainPct: 100,
    },
  },
  {
    id: 'ad_promo',
    label: { en: 'Crisp Shop Ad', hi: 'शॉप विज्ञापन वॉइस', bn: 'বিজ্ঞাপন ভয়েস (Crisp)' },
    desc: { en: 'Energetic 1.05x + Bright Treble + Normalized', hi: 'साफ़ और तेज़ विज्ञापन ऑडियो', bn: 'স্পষ্ট ও জোরালো বিজ্ঞাপনের ভয়েস' },
    patch: {
      noiseRemoval: 68,
      rumbleCut: true,
      voiceClarity: true,
      normalize: true,
      trebleDb: 5,
      bassDb: 1,
      speed: 1.05,
    },
  },
];

export const AudioStudioModal: React.FC<AudioStudioModalProps> = ({
  isOpen,
  onClose,
  initialMode = 'editor',
  initialTtsText,
}) => {
  const { lang } = useLanguage();
  const { isAdmin } = useAuth();
  const { isPro } = useSubscription();
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const micMeterCanvasRef = useRef<HTMLCanvasElement | null>(null);

  // Audio Buffers & Metadata
  const [studioMode, setStudioMode] = useState<'editor' | 'tts'>(initialMode);
  const [clipName, setClipName] = useState<string>('voice-recording');
  const [uncroppedBuffer, setUncroppedBuffer] = useState<AudioBuffer | null>(null);
  const [sourceBuffer, setSourceBuffer] = useState<AudioBuffer | null>(null);
  const [processedBuffer, setProcessedBuffer] = useState<AudioBuffer | null>(null);
  const [peaks, setPeaks] = useState<number[]>([]);
  const [settings, setSettings] = useState<AudioEditSettings>(DEFAULT_AUDIO_SETTINGS);
  const [activeTab, setActiveTab] = useState<AudioTab>('noise');
  const [compareOriginal, setCompareOriginal] = useState<boolean>(false);
  const [isProcessing, setIsProcessing] = useState<boolean>(false);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  // Playback state
  const [isPlaying, setIsPlaying] = useState<boolean>(false);
  const [playheadSec, setPlayheadSec] = useState<number>(0);
  const playCtxRef = useRef<AudioContext | null>(null);
  const playSourceRef = useRef<AudioBufferSourceNode | null>(null);
  const playOffsetRef = useRef<number>(0);
  const playStartedAtRef = useRef<number>(0);
  const playRafRef = useRef<number | null>(null);

  // Voice recording state
  const [recState, setRecState] = useState<'idle' | 'recording' | 'paused'>('idle');
  const [recSeconds, setRecSeconds] = useState<number>(0);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const micStreamRef = useRef<MediaStream | null>(null);
  const micAnalyserRef = useRef<AnalyserNode | null>(null);
  const micCtxRef = useRef<AudioContext | null>(null);
  const micRafRef = useRef<number | null>(null);
  const recTimerRef = useRef<number | null>(null);
  const recChunksRef = useRef<Blob[]>([]);

  const stopPlayback = useCallback(() => {
    if (playRafRef.current) {
      cancelAnimationFrame(playRafRef.current);
      playRafRef.current = null;
    }
    if (playSourceRef.current) {
      try {
        playSourceRef.current.onended = null;
        playSourceRef.current.stop();
        playSourceRef.current.disconnect();
      } catch {
        // already stopped
      }
      playSourceRef.current = null;
    }
    if (playCtxRef.current) {
      playCtxRef.current.close().catch(() => {});
      playCtxRef.current = null;
    }
    setIsPlaying(false);
  }, []);

  const cleanupRecorder = useCallback(() => {
    if (micRafRef.current) {
      cancelAnimationFrame(micRafRef.current);
      micRafRef.current = null;
    }
    if (recTimerRef.current) {
      window.clearInterval(recTimerRef.current);
      recTimerRef.current = null;
    }
    if (mediaRecorderRef.current && mediaRecorderRef.current.state !== 'inactive') {
      try {
        mediaRecorderRef.current.stop();
      } catch {
        // ignore
      }
    }
    mediaRecorderRef.current = null;
    if (micStreamRef.current) {
      micStreamRef.current.getTracks().forEach((t) => t.stop());
      micStreamRef.current = null;
    }
    if (micCtxRef.current) {
      micCtxRef.current.close().catch(() => {});
      micCtxRef.current = null;
    }
    micAnalyserRef.current = null;
    setRecState('idle');
  }, []);

  // Sync requested initialMode when modal opens, cleanup when closed
  useEffect(() => {
    if (isOpen) {
      setStudioMode(initialMode);
    } else {
      stopPlayback();
      cleanupRecorder();
    }
  }, [isOpen, initialMode, stopPlayback, cleanupRecorder]);

  // Cleanup on unmount
  useEffect(() => {
    return () => {
      stopPlayback();
      cleanupRecorder();
    };
  }, [stopPlayback, cleanupRecorder]);

  // Load decoded AudioBuffer into editor
  const loadAudioBuffer = useCallback(
    (buf: AudioBuffer, title: string) => {
      stopPlayback();
      setClipName(title);
      setUncroppedBuffer(buf);
      setSourceBuffer(buf);
      setProcessedBuffer(buf);
      setPeaks(computeWaveformPeaks(buf, 180));
      setSettings({
        ...DEFAULT_AUDIO_SETTINGS,
        trimStartSec: 0,
        trimEndSec: Number(buf.duration.toFixed(2)),
      });
      setPlayheadSec(0);
      playOffsetRef.current = 0;
      setCompareOriginal(false);
      setErrorMsg(null);
    },
    [stopPlayback]
  );

  // Re-render processedBuffer whenever sourceBuffer or settings change
  useEffect(() => {
    if (!sourceBuffer) return;
    let cancelled = false;
    setIsProcessing(true);

    const timer = window.setTimeout(async () => {
      try {
        const rendered = await processAudioBuffer(sourceBuffer, settings);
        if (!cancelled) {
          setProcessedBuffer(rendered);
          setIsProcessing(false);
        }
      } catch (err: any) {
        if (!cancelled) {
          console.error('Audio processing failed:', err);
          setIsProcessing(false);
        }
      }
    }, 140);

    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [sourceBuffer, settings]);

  // Live microphone level visualizer
  const drawMicVisualizer = useCallback(() => {
    const analyser = micAnalyserRef.current;
    const canvas = micMeterCanvasRef.current;
    if (!analyser || !canvas) return;

    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const dataArray = new Uint8Array(analyser.frequencyBinCount);
    const renderFrame = () => {
      if (!micAnalyserRef.current) return;
      micAnalyserRef.current.getByteFrequencyData(dataArray);
      const w = canvas.width;
      const h = canvas.height;
      ctx.clearRect(0, 0, w, h);

      const bars = 40;
      const step = Math.floor(dataArray.length / bars);
      const barW = w / bars - 2;

      for (let i = 0; i < bars; i++) {
        const val = dataArray[i * step] / 255;
        const bh = Math.max(4, val * (h - 8));
        const x = i * (w / bars);
        const y = (h - bh) / 2;
        ctx.fillStyle = val > 0.72 ? '#fb7185' : val > 0.35 ? '#f59e0b' : '#34d399';
        ctx.beginPath();
        ctx.roundRect(x, y, barW, bh, 2);
        ctx.fill();
      }
      micRafRef.current = requestAnimationFrame(renderFrame);
    };

    micRafRef.current = requestAnimationFrame(renderFrame);
  }, []);

  if (!isOpen) return null;

  // Upload Audio File
  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setErrorMsg(null);
    setStatusMsg(null);
    try {
      const arr = await file.arrayBuffer();
      const buf = await decodeAudioToBuffer(arr);
      const cleanTitle = file.name.replace(/\.[^.]+$/, '') || 'audio-clip';
      loadAudioBuffer(buf, cleanTitle);
      setStatusMsg(
        pickText(lang, {
          en: `Loaded "${file.name}" (${formatAudioTime(buf.duration)}s)`,
          hi: `"${file.name}" लोड हो गया (${formatAudioTime(buf.duration)}s)`,
          bn: `"${file.name}" লোড হয়েছে (${formatAudioTime(buf.duration)}s)`,
        })
      );
    } catch {
      setErrorMsg(
        pickText(lang, {
          en: 'Unsupported audio file or corrupted encoding. Try MP3, WAV, M4A, or WebM.',
          hi: 'यह ऑडियो फ़ाइल खोली नहीं जा सकी। कृपया MP3, WAV, M4A या WebM चुनें।',
          bn: 'অডিও ফাইলটি ডিকোড করা যায়নি। অনুগ্রহ করে MP3, WAV, M4A বা WebM ব্যবহার করুন।',
        })
      );
    }
    e.target.value = '';
  };

  // Load AI-generated TTS WAV Blob straight into the waveform editor
  const handleLoadGeneratedTts = async (blob: Blob, title: string) => {
    setErrorMsg(null);
    setStatusMsg(null);
    try {
      const arr = await blob.arrayBuffer();
      const buf = await decodeAudioToBuffer(arr);
      loadAudioBuffer(buf, title || 'ai-voice');
      setStudioMode('editor');
      setStatusMsg(
        pickText(lang, {
          en: `AI audio loaded into editor (${formatAudioTime(buf.duration)}s). Trim, adjust EQ, or export WAV!`,
          hi: `AI ऑडियो एडिटर में लोड हो गया (${formatAudioTime(buf.duration)}s)। अब ट्रिम, EQ या WAV एक्सपोर्ट करें!`,
          bn: `AI অডিও এডিটরে লোড হয়েছে (${formatAudioTime(buf.duration)}s)। এখন ট্রিম, EQ বা WAV এক্সপোর্ট করুন!`,
        })
      );
    } catch {
      setErrorMsg(
        pickText(lang, {
          en: 'Could not decode generated TTS audio into waveform editor.',
          hi: 'जेनरेट किया गया ऑडियो एडिटर में लोड नहीं हो सका।',
          bn: 'তৈরি হওয়া অডিও এডিটরে লোড করা যায়নি।',
        })
      );
    }
  };

  // Start Mic Recording
  const handleStartRecording = async () => {
    setErrorMsg(null);
    setStatusMsg(null);
    stopPlayback();

    if (!navigator.mediaDevices?.getUserMedia) {
      setErrorMsg(
        pickText(lang, {
          en: 'Microphone recording is not supported in this browser.',
          hi: 'इस ब्राउज़र में माइक्रोफ़ोन रिकॉर्डिंग उपलब्ध नहीं है।',
          bn: 'এই ব্রাউজারে মাইক্রোফোন রেকর্ডিং সাপোর্ট করছে না।',
        })
      );
      return;
    }

    try {
      let stream: MediaStream;
      try {
        stream = await navigator.mediaDevices.getUserMedia({
          audio: {
            echoCancellation: true,
            noiseSuppression: true,
            autoGainControl: true,
          },
        });
      } catch {
        stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      }

      micStreamRef.current = stream;

      // Setup Web Audio visualizer
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      const mCtx = new AudioCtx();
      micCtxRef.current = mCtx;
      const src = mCtx.createMediaStreamSource(stream);
      const analyser = mCtx.createAnalyser();
      analyser.fftSize = 128;
      src.connect(analyser);
      micAnalyserRef.current = analyser;
      drawMicVisualizer();

      // Choose supported recorder mimeType
      const candidates = ['audio/webm;codecs=opus', 'audio/webm', 'audio/mp4', 'audio/ogg'];
      const chosenMime = candidates.find((m) => MediaRecorder.isTypeSupported?.(m)) || '';
      const recorder = chosenMime ? new MediaRecorder(stream, { mimeType: chosenMime }) : new MediaRecorder(stream);

      recChunksRef.current = [];
      recorder.ondataavailable = (ev) => {
        if (ev.data && ev.data.size > 0) recChunksRef.current.push(ev.data);
      };
      recorder.onstop = async () => {
        const blob = new Blob(recChunksRef.current, { type: recorder.mimeType || 'audio/webm' });
        try {
          const arr = await blob.arrayBuffer();
          const buf = await decodeAudioToBuffer(arr);
          const stamp = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }).replace(/[:\s]/g, '-');
          loadAudioBuffer(buf, `voice-${stamp}`);
          setStatusMsg(
            pickText(lang, {
              en: 'Voice recording captured! Apply Noise Removal or Export WAV below.',
              hi: 'वॉइस रिकॉर्डिंग तैयार है! अब नॉइज़ रिमूवल या एडिट करें।',
              bn: 'ভয়েস রেকর্ডিং লোড হয়েছে! এখন নয়েজ রিমুভ বা এডিট করুন।',
            })
          );
        } catch {
          setErrorMsg(
            pickText(lang, {
              en: 'Recording finished, but browser could not decode captured audio.',
              hi: 'रिकॉर्डिंग प्रोसेस नहीं हो सकी। दोबारा कोशिश करें।',
              bn: 'রেকর্ড করা অডিও প্রসেস করা যায়নি। আবার চেষ্টা করুন।',
            })
          );
        }
      };

      mediaRecorderRef.current = recorder;
      recorder.start(200);
      setRecSeconds(0);
      setRecState('recording');

      recTimerRef.current = window.setInterval(() => {
        setRecSeconds((s) => s + 1);
      }, 1000);
    } catch {
      cleanupRecorder();
      setErrorMsg(
        pickText(lang, {
          en: 'Microphone permission denied. Please allow Mic access in browser settings.',
          hi: 'माइक्रोफ़ोन की अनुमति नहीं मिली। कृपया ब्राउज़र में Mic अनुमति दें।',
          bn: 'মাইক্রোফোনের অনুমতি মেলেনি। ব্রাউজার সেটিংস থেকে Mic অ্যাক্সেস চালু করুন।',
        })
      );
    }
  };

  const handleTogglePauseRecording = () => {
    const rec = mediaRecorderRef.current;
    if (!rec) return;
    if (recState === 'recording' && rec.state === 'recording') {
      rec.pause();
      if (recTimerRef.current) {
        window.clearInterval(recTimerRef.current);
        recTimerRef.current = null;
      }
      setRecState('paused');
    } else if (recState === 'paused' && rec.state === 'paused') {
      rec.resume();
      recTimerRef.current = window.setInterval(() => {
        setRecSeconds((s) => s + 1);
      }, 1000);
      setRecState('recording');
    }
  };

  const handleStopRecording = () => {
    const rec = mediaRecorderRef.current;
    if (micRafRef.current) {
      cancelAnimationFrame(micRafRef.current);
      micRafRef.current = null;
    }
    if (recTimerRef.current) {
      window.clearInterval(recTimerRef.current);
      recTimerRef.current = null;
    }
    if (rec && rec.state !== 'inactive') {
      rec.stop();
    }
    if (micStreamRef.current) {
      micStreamRef.current.getTracks().forEach((t) => t.stop());
      micStreamRef.current = null;
    }
    if (micCtxRef.current) {
      micCtxRef.current.close().catch(() => {});
      micCtxRef.current = null;
    }
    micAnalyserRef.current = null;
    setRecState('idle');
  };

  // Playback Toggle synced with visual waveform trim selection
  const handleTogglePlay = async () => {
    const activeBuf = compareOriginal ? sourceBuffer : processedBuffer;
    if (!activeBuf || !sourceBuffer) return;

    if (isPlaying) {
      stopPlayback();
      return;
    }

    const trimStart = Math.max(0, Math.min(settings.trimStartSec, sourceBuffer.duration - 0.05));
    const trimEnd = Math.max(
      trimStart + 0.05,
      Math.min(settings.trimEndSec || sourceBuffer.duration, sourceBuffer.duration)
    );

    const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    const ctx = new AudioCtx();
    playCtxRef.current = ctx;

    const src = ctx.createBufferSource();
    src.buffer = activeBuf;
    src.connect(ctx.destination);

    let bufferOffset = 0;
    let playDuration: number | undefined = undefined;
    let visualOrigin = trimStart;

    if (compareOriginal) {
      const clampedHead =
        playheadSec < trimStart || playheadSec >= trimEnd - 0.05 ? trimStart : playheadSec;
      bufferOffset = clampedHead;
      playDuration = Math.max(0.05, trimEnd - clampedHead);
      visualOrigin = clampedHead;
    } else {
      const clampedHead =
        playheadSec < trimStart || playheadSec >= trimEnd - 0.05 ? trimStart : playheadSec;
      const offsetInRaw = clampedHead - trimStart;
      bufferOffset = Math.max(
        0,
        Math.min(activeBuf.duration - 0.05, offsetInRaw / Math.max(0.5, settings.speed))
      );
      visualOrigin = clampedHead;
    }

    playOffsetRef.current = bufferOffset;
    playStartedAtRef.current = ctx.currentTime;

    src.onended = () => {
      if (playSourceRef.current === src) {
        stopPlayback();
        setPlayheadSec(trimStart);
        playOffsetRef.current = 0;
      }
    };

    playSourceRef.current = src;
    if (playDuration !== undefined) {
      src.start(0, bufferOffset, playDuration);
    } else {
      src.start(0, bufferOffset);
    }
    setIsPlaying(true);

    const speedRate = compareOriginal ? 1 : Math.max(0.5, settings.speed);
    const tick = () => {
      if (!playCtxRef.current || !playSourceRef.current) return;
      const elapsed = playCtxRef.current.currentTime - playStartedAtRef.current;
      const nextVisual = visualOrigin + elapsed * speedRate;
      if (nextVisual >= trimEnd) {
        setPlayheadSec(trimEnd);
        return;
      }
      setPlayheadSec(nextVisual);
      playRafRef.current = requestAnimationFrame(tick);
    };
    playRafRef.current = requestAnimationFrame(tick);
  };

  const handleSeekTimeline = (sec: number) => {
    setPlayheadSec(sec);
    playOffsetRef.current = sec;
    if (isPlaying) {
      stopPlayback();
    }
  };

  const handleTrimChange = (startSec: number, endSec: number) => {
    if (isPlaying) stopPlayback();
    setSettings((s) => ({
      ...s,
      trimStartSec: startSec,
      trimEndSec: endSec,
    }));
  };

  const handleCropApply = () => {
    if (!sourceBuffer) return;
    stopPlayback();
    const cropped = cropAudioBuffer(
      sourceBuffer,
      settings.trimStartSec,
      settings.trimEndSec || sourceBuffer.duration
    );
    setSourceBuffer(cropped);
    setPeaks(computeWaveformPeaks(cropped, 180));
    setSettings((s) => ({
      ...s,
      trimStartSec: 0,
      trimEndSec: Number(cropped.duration.toFixed(2)),
    }));
    setPlayheadSec(0);
    setStatusMsg(
      pickText(lang, {
        en: `Audio cropped cleanly to ${formatAudioTime(cropped.duration)}s!`,
        hi: `ऑडियो सफलतापूर्वक ${formatAudioTime(cropped.duration)}s तक क्रॉप हो गया!`,
        bn: `অডিওটি ${formatAudioTime(cropped.duration)}s-এ ক্রপ করা হয়েছে!`,
      })
    );
  };

  const handleResetTrim = () => {
    if (!sourceBuffer) return;
    stopPlayback();
    setSettings((s) => ({
      ...s,
      trimStartSec: 0,
      trimEndSec: Number(sourceBuffer.duration.toFixed(2)),
    }));
    setPlayheadSec(0);
  };

  const handleRestoreUncropped = () => {
    if (!uncroppedBuffer) return;
    stopPlayback();
    setSourceBuffer(uncroppedBuffer);
    setPeaks(computeWaveformPeaks(uncroppedBuffer, 180));
    setSettings((s) => ({
      ...s,
      trimStartSec: 0,
      trimEndSec: Number(uncroppedBuffer.duration.toFixed(2)),
    }));
    setPlayheadSec(0);
    setStatusMsg(
      pickText(lang, {
        en: 'Full uncropped audio clip restored.',
        hi: 'मूल पूरा ऑडियो क्लिप वापस आ गया।',
        bn: 'সম্পূর্ণ আসল অডিও ক্লিপ ফিরিয়ে আনা হয়েছে।',
      })
    );
  };

  const handleDownloadWav = async () => {
    if (!sourceBuffer) return;
    setIsProcessing(true);
    setErrorMsg(null);
    try {
      const finalBuf = processedBuffer || (await processAudioBuffer(sourceBuffer, settings));
      const wavBlob = encodeAudioBufferToWav(finalBuf);
      const filename = `${clipName || 'audio'}-studio.wav`;

      let downloadBlob = wavBlob;
      try {
        const audioDataUrl = await new Promise<string>((resolve, reject) => {
          const reader = new FileReader();
          reader.onloadend = () =>
            typeof reader.result === 'string' ? resolve(reader.result) : reject(new Error('read failed'));
          reader.onerror = () => reject(new Error('read failed'));
          reader.readAsDataURL(wavBlob);
        });
        const wmRes = await authFetch('/api/media/watermark-audio', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            audioData: audioDataUrl,
            filename,
            audibleChime: !isPro && !isAdmin,
            creatorLabel: 'MPR Hub',
          }),
        });
        if (wmRes.ok) {
          const wmJson = await wmRes.json().catch(() => null);
          if (wmJson?.audioBase64) {
            const bin = atob(wmJson.audioBase64);
            const bytes = new Uint8Array(bin.length);
            for (let i = 0; i < bin.length; i++) {
              bytes[i] = bin.charCodeAt(i);
            }
            downloadBlob = new Blob([bytes], { type: wmJson.mimeType || 'audio/wav' });
          }
        }
      } catch {
        // Fallback smoothly to client-side WAV blob if offline or on edge deployment
      }

      const url = URL.createObjectURL(downloadBlob);
      const a = document.createElement('a');
      a.href = url;
      a.download = filename;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
      setStatusMsg(
        pickText(lang, {
          en: 'Studio WAV exported cleanly!',
          hi: 'स्टूडियो WAV फ़ाइल डाउनलोड हो गई!',
          bn: 'স্টুডিও WAV অডিও ডাউনলোড হয়েছে!',
        })
      );
    } catch {
      setErrorMsg(
        pickText(lang, {
          en: 'Could not export WAV file.',
          hi: 'WAV एक्सपोर्ट नहीं हो सका।',
          bn: 'WAV এক্সপোর্ট করা যায়নি।',
        })
      );
    } finally {
      setIsProcessing(false);
    }
  };

  const handleResetEffects = () => {
    if (!sourceBuffer) return;
    stopPlayback();
    setSettings({
      ...DEFAULT_AUDIO_SETTINGS,
      trimStartSec: 0,
      trimEndSec: Number(sourceBuffer.duration.toFixed(2)),
    });
    setPlayheadSec(0);
    setCompareOriginal(false);
  };

  const activeDuration = (compareOriginal ? sourceBuffer : processedBuffer)?.duration || 0;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-2 sm:p-4 bg-black/85 backdrop-blur-md animate-in fade-in duration-200">
      <div className="bg-slate-900 border border-slate-800 rounded-2xl w-full max-w-5xl max-h-[94vh] flex flex-col shadow-2xl overflow-hidden">
        {/* Top Studio Bar */}
        <div className="flex flex-wrap items-center justify-between px-4 sm:px-6 py-3.5 border-b border-slate-800 bg-slate-950/90 gap-3 shrink-0">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-9 h-9 rounded-xl bg-gradient-to-tr from-emerald-400 to-teal-500 flex items-center justify-center text-slate-950 shadow-md shadow-emerald-500/20 shrink-0">
              <AudioLines className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <h2 className="text-sm sm:text-base font-bold text-white flex items-center gap-2 truncate">
                <span>
                  {pickText(lang, {
                    en: 'MPR Audio Studio',
                    hi: 'एमपीआर ऑडियो स्टूडियो',
                    bn: 'এম্পিয়ার অডিও স্টুডিও',
                  })}
                </span>
                <span className="hidden md:inline-block text-[10px] font-bold px-2 py-0.5 rounded bg-emerald-500/15 text-emerald-300 border border-emerald-500/30">
                  TEXT TO AUDIO · VOICE REC · NOISE CLEAN
                </span>
              </h2>
              <p className="text-[11px] text-slate-400 truncate">
                {studioMode === 'tts'
                  ? pickText(lang, {
                      en: 'Generate natural Bengali, Hindi & English speech from text',
                      hi: 'टेक्स्ट से प्राकृतिक हिन्दी, বাংলা व English आवाज़ बनाएँ',
                      bn: 'লেখা থেকে স্বাভাবিক বাংলা, হিন্দি ও ইংরেজি ভয়েস তৈরি করুন',
                    })
                  : sourceBuffer
                  ? `${clipName} · ${formatAudioTime(activeDuration)}s · ${sourceBuffer.sampleRate}Hz`
                  : pickText(lang, {
                      en: 'Record Voice, Remove Background Noise, Trim, EQ & Export Clean WAV',
                      hi: 'वॉइस रिकॉर्ड करें, बैकग्राउंड शोर हटाएँ, ट्रिम करें और साफ़ WAV डाउनलोड करें',
                      bn: 'ভয়েস রেকর্ড, ব্যাকগ্রাউন্ড নয়েজ রিমুভ, ট্রিম ও ক্লিন WAV ডাউনলোড করুন',
                    })}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <div
              role="tablist"
              aria-label="Audio Studio Mode"
              className="flex items-center bg-slate-900 border border-slate-800 rounded-xl p-0.5"
            >
              <button
                type="button"
                role="tab"
                aria-selected={studioMode === 'editor'}
                onClick={() => setStudioMode('editor')}
                className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-colors cursor-pointer whitespace-nowrap ${
                  studioMode === 'editor'
                    ? 'bg-emerald-500 text-slate-950'
                    : 'text-slate-400 hover:text-white'
                }`}
              >
                {pickText(lang, {
                  en: 'Rec & Editor',
                  hi: 'रिकॉर्ड व एडिटर',
                  bn: 'রেকর্ড ও এডিটর',
                })}
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={studioMode === 'tts'}
                onClick={() => setStudioMode('tts')}
                className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-colors cursor-pointer whitespace-nowrap inline-flex items-center gap-1.5 ${
                  studioMode === 'tts'
                    ? 'bg-amber-500 text-slate-950'
                    : 'text-amber-300 hover:text-amber-200'
                }`}
              >
                <Sparkles className="w-3.5 h-3.5" />
                <span>
                  {pickText(lang, {
                    en: 'Text to Audio',
                    hi: 'टेक्स्ट टू ऑडियो',
                    bn: 'টেক্সট টু অডিও',
                  })}
                </span>
              </button>
            </div>

            <button
              type="button"
              onClick={onClose}
              className="p-2 hover:bg-slate-800 rounded-xl text-slate-400 hover:text-white transition-colors cursor-pointer shrink-0"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        <input
          ref={fileInputRef}
          type="file"
          accept="audio/*"
          onChange={handleFileUpload}
          className="hidden"
        />

        {/* Body */}
        <div className="flex-1 overflow-y-auto p-4 sm:p-6 space-y-5">
          {studioMode === 'tts' ? (
            <TextToAudioPanel
              onLoadIntoEditor={handleLoadGeneratedTts}
              initialScriptText={initialTtsText}
            />
          ) : (
            <>
          {/* 1. Voice Recorder & Upload Bar */}
          <div className="p-4 rounded-2xl bg-slate-950 border border-slate-800 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2 flex-wrap">
                {recState === 'idle' ? (
                  <button
                    type="button"
                    onClick={handleStartRecording}
                    className="px-4 py-2 rounded-xl bg-rose-500 hover:bg-rose-400 text-white text-xs font-bold flex items-center gap-2 shadow-md shadow-rose-500/20 cursor-pointer"
                  >
                    <Mic className="w-4 h-4" />
                    <span>
                      {pickText(lang, {
                        en: 'Record Voice',
                        hi: 'वॉइस रिकॉर्ड करें',
                        bn: 'ভয়েস রেকর্ড করুন',
                      })}
                    </span>
                  </button>
                ) : (
                  <>
                    <button
                      type="button"
                      onClick={handleTogglePauseRecording}
                      className="px-3.5 py-2 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 text-xs font-bold flex items-center gap-1.5 cursor-pointer"
                    >
                      {recState === 'recording' ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
                      <span>{recState === 'recording' ? 'Pause' : 'Resume'}</span>
                    </button>
                    <button
                      type="button"
                      onClick={handleStopRecording}
                      className="px-3.5 py-2 rounded-xl bg-rose-600 hover:bg-rose-500 text-white text-xs font-bold flex items-center gap-1.5 cursor-pointer"
                    >
                      <Square className="w-3.5 h-3.5 fill-current" />
                      <span>
                        {pickText(lang, { en: 'Stop & Edit', hi: 'रोकें व एडिट करें', bn: 'থামুন ও এডিট' })}
                      </span>
                    </button>
                    <span className="px-2.5 py-1 rounded-lg bg-rose-500/15 border border-rose-500/40 text-rose-300 font-mono text-xs font-bold">
                      ● {String(Math.floor(recSeconds / 60)).padStart(2, '0')}:{String(recSeconds % 60).padStart(2, '0')}
                    </span>
                  </>
                )}

                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  className="px-3.5 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-700 text-xs font-semibold flex items-center gap-1.5 cursor-pointer"
                >
                  <Upload className="w-3.5 h-3.5 text-amber-400" />
                  <span>
                    {pickText(lang, {
                      en: 'Upload Audio (MP3 / WAV)',
                      hi: 'ऑडियो अपलोड करें',
                      bn: 'অডিও ফাইল আপলোড',
                    })}
                  </span>
                </button>
              </div>

              {sourceBuffer && (
                <button
                  type="button"
                  onClick={() => {
                    stopPlayback();
                    setCompareOriginal((v) => !v);
                  }}
                  className={`px-3 py-1.5 rounded-xl border text-[11px] font-bold flex items-center gap-1.5 cursor-pointer ${
                    compareOriginal
                      ? 'bg-sky-500/20 border-sky-400 text-sky-200'
                      : 'bg-emerald-500/15 border-emerald-500/40 text-emerald-300'
                  }`}
                >
                  <Volume2 className="w-3.5 h-3.5" />
                  <span>
                    {compareOriginal
                      ? pickText(lang, { en: 'Hearing: Original', hi: 'ऑरिजिनल सुन रहे हैं', bn: 'শুনছেন: আসল অডিও' })
                      : pickText(lang, { en: 'Hearing: Studio Clean', hi: 'स्टूडियो क्लीन सुन रहे हैं', bn: 'শুনছেন: ক্লিন স্টুডিও' })}
                  </span>
                </button>
              )}
            </div>

            {recState !== 'idle' && (
              <div className="p-2.5 rounded-xl bg-slate-900 border border-rose-500/30">
                <canvas ref={micMeterCanvasRef} width={720} height={54} className="w-full h-12 rounded-lg" />
              </div>
            )}
          </div>

          {/* 2. Interactive Visual Waveform Trimmer & Transport Player */}
          {sourceBuffer && (
            <div className="p-4 rounded-2xl bg-slate-950 border border-slate-800 space-y-3">
              <div className="flex items-center justify-between gap-2 text-xs">
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={handleTogglePlay}
                    className="w-9 h-9 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 flex items-center justify-center shadow cursor-pointer shrink-0"
                  >
                    {isPlaying ? <Pause className="w-4 h-4" /> : <Play className="w-4 h-4 ml-0.5" />}
                  </button>
                  <div className="font-mono text-xs text-slate-200">
                    <span className="text-amber-400 font-bold">{formatAudioTime(playheadSec)}</span>
                    <span className="text-slate-500"> / {formatAudioTime(sourceBuffer.duration)}</span>
                  </div>
                </div>
                <span className="text-[11px] text-slate-400">
                  {isProcessing
                    ? pickText(lang, { en: 'Processing audio...', hi: 'प्रोसेसिंग हो रही है...', bn: 'অডিও প্রসেস হচ্ছে...' })
                    : pickText(lang, {
                        en: 'Drag amber/rose handles to trim · Tap waveform to seek',
                        hi: 'ट्रिम के लिए हैंडल खींचें · सीक करने के लिए टैप करें',
                        bn: 'ট্রিম করতে হ্যান্ডেল টানুন · শুনতে ওয়েভফর্মে ট্যাপ করুন',
                      })}
                </span>
              </div>

              <VisualWaveformTrimmer
                peaks={peaks}
                duration={sourceBuffer.duration}
                trimStartSec={settings.trimStartSec}
                trimEndSec={settings.trimEndSec}
                playheadSec={playheadSec}
                compareOriginal={compareOriginal}
                canRestoreOriginal={
                  Boolean(uncroppedBuffer && Math.abs(uncroppedBuffer.duration - sourceBuffer.duration) > 0.05)
                }
                onChangeTrim={handleTrimChange}
                onSeek={handleSeekTimeline}
                onCropApply={handleCropApply}
                onResetTrim={handleResetTrim}
                onRestoreOriginal={handleRestoreUncropped}
              />
            </div>
          )}

          {/* 3. Studio Processing Controls */}
          {sourceBuffer ? (
            <div className="space-y-4">
              {/* Sub-tabs */}
              <div className="grid grid-cols-3 gap-1.5 p-1 bg-slate-950 border border-slate-800 rounded-xl">
                <button
                  type="button"
                  onClick={() => setActiveTab('noise')}
                  className={`py-2 px-3 rounded-lg text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer transition-colors ${
                    activeTab === 'noise'
                      ? 'bg-emerald-500 text-slate-950'
                      : 'text-slate-400 hover:text-white'
                  }`}
                >
                  <ShieldCheck className="w-3.5 h-3.5" />
                  <span>
                    {pickText(lang, { en: 'Noise Removal', hi: 'नॉइज़ रिमूवल', bn: 'নয়েজ রিমুভাল' })}
                  </span>
                </button>
                <button
                  type="button"
                  onClick={() => setActiveTab('edit')}
                  className={`py-2 px-3 rounded-lg text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer transition-colors ${
                    activeTab === 'edit'
                      ? 'bg-amber-500 text-slate-950'
                      : 'text-slate-400 hover:text-white'
                  }`}
                >
                  <Scissors className="w-3.5 h-3.5" />
                  <span>
                    {pickText(lang, { en: 'Trim & EQ', hi: 'ट्रिम व EQ', bn: 'ট্রিম ও EQ' })}
                  </span>
                </button>
                <button
                  type="button"
                  onClick={() => setActiveTab('presets')}
                  className={`py-2 px-3 rounded-lg text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer transition-colors ${
                    activeTab === 'presets'
                      ? 'bg-sky-500 text-slate-950'
                      : 'text-slate-400 hover:text-white'
                  }`}
                >
                  <Sparkles className="w-3.5 h-3.5" />
                  <span>
                    {pickText(lang, { en: 'Presets', hi: 'प्रीसेट्स', bn: 'প্রিসেট' })}
                  </span>
                </button>
              </div>

              {activeTab === 'noise' && (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div className="p-4 rounded-2xl bg-slate-950 border border-slate-800 space-y-3">
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-bold text-emerald-300">
                        {pickText(lang, {
                          en: 'Background Noise Reduction',
                          hi: 'बैकग्राउंड नॉइज़ रिमूवल',
                          bn: 'ব্যাকগ্রাউন্ড নয়েজ রিমুভাল',
                        })}
                      </span>
                      <span className="font-mono font-bold text-amber-400">{settings.noiseRemoval}%</span>
                    </div>
                    <input
                      type="range"
                      min={0}
                      max={100}
                      value={settings.noiseRemoval}
                      onChange={(e) =>
                        setSettings((s) => ({ ...s, noiseRemoval: Number(e.target.value) }))
                      }
                      className="w-full accent-emerald-400 cursor-pointer"
                    />
                    <p className="text-[11px] text-slate-400">
                      {pickText(lang, {
                        en: 'Detects ambient fan/mic hiss floor and attenuates quiet noise between words cleanly.',
                        hi: 'पंखे, हवा और माइक के बैकग्राउंड शोर को पहचानकर शब्दों के बीच से हटाता है।',
                        bn: 'ফ্যান ও মাইকের বাড়তি শোঁ শোঁ শব্দ কমিয়ে কণ্ঠস্বর স্পষ্ট করে।',
                      })}
                    </p>
                  </div>

                  <div className="p-4 rounded-2xl bg-slate-950 border border-slate-800 space-y-2.5">
                    <div className="text-xs font-bold text-slate-200 mb-1">
                      {pickText(lang, {
                        en: 'Studio Voice Cleanup Filters',
                        hi: 'स्टूडियो वॉइस फ़िल्टर',
                        bn: 'স্টুডিও ভয়েস ফিল্টার',
                      })}
                    </div>

                    {[
                      {
                        key: 'rumbleCut' as const,
                        label: {
                          en: 'Fan & AC Rumble Filter (110Hz Cut)',
                          hi: 'पंखा व AC गूँज फ़िल्टर (110Hz कट)',
                          bn: 'ফ্যান ও বাতাসের গুমগুম শব্দ রিমুভ (110Hz)',
                        },
                      },
                      {
                        key: 'voiceClarity' as const,
                        label: {
                          en: 'Voice Clarity & Broadcast Compression',
                          hi: 'वॉइस क्लैरिटी व ब्रॉडकास्ट कम्प्रेशन',
                          bn: 'ভয়েস ক্ল্যারিটি ও ব্রডকাস্ট কমপ্রেশন',
                        },
                      },
                      {
                        key: 'normalize' as const,
                        label: {
                          en: 'Auto-Normalize Loudness (-1 dB)',
                          hi: 'ऑटो-नॉर्मलाइज़ वॉल्यूम (-1 dB)',
                          bn: 'অটো-নরমালাইজ ভলিউম (-1 dB)',
                        },
                      },
                    ].map((opt) => (
                      <label
                        key={opt.key}
                        className="flex items-center justify-between gap-3 p-2.5 rounded-xl bg-slate-900 border border-slate-800 cursor-pointer hover:border-slate-700"
                      >
                        <span className="text-xs text-slate-200">{pickText(lang, opt.label)}</span>
                        <input
                          type="checkbox"
                          checked={settings[opt.key]}
                          onChange={(e) =>
                            setSettings((s) => ({ ...s, [opt.key]: e.target.checked }))
                          }
                          className="w-4 h-4 accent-emerald-400 rounded cursor-pointer"
                        />
                      </label>
                    ))}
                  </div>
                </div>
              )}

              {activeTab === 'edit' && (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  {/* Trim & Fade */}
                  <div className="p-4 rounded-2xl bg-slate-950 border border-slate-800 space-y-3">
                    <div className="text-xs font-bold text-amber-400 flex items-center gap-1.5">
                      <Scissors className="w-3.5 h-3.5" />
                      <span>
                        {pickText(lang, { en: 'Trim & Fades', hi: 'ट्रिम व फ़ेड', bn: 'ট্রিম ও ফেড' })}
                      </span>
                    </div>

                    <div className="space-y-1">
                      <div className="flex justify-between text-xs">
                        <span className="text-slate-300">Trim Start</span>
                        <span className="font-mono text-amber-400">{formatAudioTime(settings.trimStartSec)}s</span>
                      </div>
                      <input
                        type="range"
                        min={0}
                        max={Math.max(0.1, Number((sourceBuffer.duration - 0.1).toFixed(2)))}
                        step={0.05}
                        value={settings.trimStartSec}
                        onChange={(e) => {
                          const v = Number(e.target.value);
                          setSettings((s) => ({
                            ...s,
                            trimStartSec: Math.min(v, s.trimEndSec - 0.1),
                          }));
                        }}
                        className="w-full accent-amber-400 cursor-pointer"
                      />
                    </div>

                    <div className="space-y-1">
                      <div className="flex justify-between text-xs">
                        <span className="text-slate-300">Trim End</span>
                        <span className="font-mono text-amber-400">{formatAudioTime(settings.trimEndSec)}s</span>
                      </div>
                      <input
                        type="range"
                        min={0.1}
                        max={Number(sourceBuffer.duration.toFixed(2))}
                        step={0.05}
                        value={settings.trimEndSec}
                        onChange={(e) => {
                          const v = Number(e.target.value);
                          setSettings((s) => ({
                            ...s,
                            trimEndSec: Math.max(v, s.trimStartSec + 0.1),
                          }));
                        }}
                        className="w-full accent-amber-400 cursor-pointer"
                      />
                    </div>

                    <div className="grid grid-cols-2 gap-3 pt-1">
                      <div className="space-y-1">
                        <div className="flex justify-between text-[11px]">
                          <span className="text-slate-300">Fade In</span>
                          <span className="font-mono text-amber-400">{settings.fadeInSec.toFixed(1)}s</span>
                        </div>
                        <input
                          type="range"
                          min={0}
                          max={4}
                          step={0.1}
                          value={settings.fadeInSec}
                          onChange={(e) =>
                            setSettings((s) => ({ ...s, fadeInSec: Number(e.target.value) }))
                          }
                          className="w-full accent-amber-400 cursor-pointer"
                        />
                      </div>
                      <div className="space-y-1">
                        <div className="flex justify-between text-[11px]">
                          <span className="text-slate-300">Fade Out</span>
                          <span className="font-mono text-amber-400">{settings.fadeOutSec.toFixed(1)}s</span>
                        </div>
                        <input
                          type="range"
                          min={0}
                          max={4}
                          step={0.1}
                          value={settings.fadeOutSec}
                          onChange={(e) =>
                            setSettings((s) => ({ ...s, fadeOutSec: Number(e.target.value) }))
                          }
                          className="w-full accent-amber-400 cursor-pointer"
                        />
                      </div>
                    </div>
                  </div>

                  {/* EQ, Gain, Speed & Reverse */}
                  <div className="p-4 rounded-2xl bg-slate-950 border border-slate-800 space-y-3">
                    <div className="text-xs font-bold text-amber-400 flex items-center gap-1.5">
                      <SlidersHorizontal className="w-3.5 h-3.5" />
                      <span>
                        {pickText(lang, { en: 'Gain, EQ & Speed', hi: 'गेन, EQ व स्पीड', bn: 'গেইন, EQ ও স্পিড' })}
                      </span>
                    </div>

                    <div className="space-y-1">
                      <div className="flex justify-between text-xs">
                        <span className="text-slate-300">Volume Gain</span>
                        <span className="font-mono text-amber-400">{settings.gainPct}%</span>
                      </div>
                      <input
                        type="range"
                        min={25}
                        max={220}
                        value={settings.gainPct}
                        onChange={(e) =>
                          setSettings((s) => ({ ...s, gainPct: Number(e.target.value) }))
                        }
                        className="w-full accent-amber-400 cursor-pointer"
                      />
                    </div>

                    <div className="grid grid-cols-2 gap-3">
                      <div className="space-y-1">
                        <div className="flex justify-between text-[11px]">
                          <span className="text-slate-300">Bass (130Hz)</span>
                          <span className="font-mono text-amber-400">
                            {settings.bassDb > 0 ? `+${settings.bassDb}` : settings.bassDb}dB
                          </span>
                        </div>
                        <input
                          type="range"
                          min={-12}
                          max={12}
                          value={settings.bassDb}
                          onChange={(e) =>
                            setSettings((s) => ({ ...s, bassDb: Number(e.target.value) }))
                          }
                          className="w-full accent-amber-400 cursor-pointer"
                        />
                      </div>
                      <div className="space-y-1">
                        <div className="flex justify-between text-[11px]">
                          <span className="text-slate-300">Treble (6kHz)</span>
                          <span className="font-mono text-amber-400">
                            {settings.trebleDb > 0 ? `+${settings.trebleDb}` : settings.trebleDb}dB
                          </span>
                        </div>
                        <input
                          type="range"
                          min={-12}
                          max={12}
                          value={settings.trebleDb}
                          onChange={(e) =>
                            setSettings((s) => ({ ...s, trebleDb: Number(e.target.value) }))
                          }
                          className="w-full accent-amber-400 cursor-pointer"
                        />
                      </div>
                    </div>

                    <div className="flex items-center justify-between gap-3 pt-1">
                      <div className="flex-1 space-y-1">
                        <div className="flex justify-between text-[11px]">
                          <span className="text-slate-300">Speed</span>
                          <span className="font-mono text-amber-400">{settings.speed.toFixed(2)}x</span>
                        </div>
                        <input
                          type="range"
                          min={0.75}
                          max={1.5}
                          step={0.05}
                          value={settings.speed}
                          onChange={(e) =>
                            setSettings((s) => ({ ...s, speed: Number(e.target.value) }))
                          }
                          className="w-full accent-amber-400 cursor-pointer"
                        />
                      </div>
                      <button
                        type="button"
                        onClick={() => setSettings((s) => ({ ...s, reverse: !s.reverse }))}
                        className={`px-3 py-2 rounded-xl border text-xs font-bold cursor-pointer ${
                          settings.reverse
                            ? 'bg-amber-500 text-slate-950 border-amber-400'
                            : 'bg-slate-900 border-slate-800 text-slate-300'
                        }`}
                      >
                        Reverse
                      </button>
                    </div>
                  </div>
                </div>
              )}

              {activeTab === 'presets' && (
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                  {AUDIO_PRESETS.map((preset) => (
                    <button
                      key={preset.id}
                      type="button"
                      onClick={() =>
                        setSettings((s) => ({
                          ...s,
                          ...preset.patch,
                        }))
                      }
                      className="p-3.5 rounded-2xl bg-slate-950 border border-slate-800 hover:border-emerald-400/60 text-left transition-all cursor-pointer space-y-1"
                    >
                      <div className="text-xs font-bold text-white">{pickText(lang, preset.label)}</div>
                      <div className="text-[11px] text-slate-400">{pickText(lang, preset.desc)}</div>
                    </button>
                  ))}
                </div>
              )}
            </div>
          ) : (
            <div className="p-8 rounded-2xl border border-dashed border-slate-800 bg-slate-950/60 text-center space-y-2">
              <AudioLines className="w-10 h-10 text-emerald-400 mx-auto" />
              <p className="text-sm font-bold text-white">
                {pickText(lang, {
                  en: 'Tap "Record Voice" or "Upload Audio" above to begin',
                  hi: 'शुरू करने के लिए ऊपर "वॉइस रिकॉर्ड करें" या "ऑडियो अपलोड करें" दबाएँ',
                  bn: 'শুরু করতে উপরে "ভয়েস রেকর্ড করুন" অথবা "অডিও ফাইল আপলোড" চাপুন',
                })}
              </p>
              <p className="text-xs text-slate-400 max-w-md mx-auto">
                {pickText(lang, {
                  en: '100% browser-based studio: remove fan & background noise, boost vocal clarity, trim silence, adjust Bass/Treble EQ, and export clean WAV.',
                  hi: '100% ब्राउज़र स्टूडियो: पंखे का शोर हटाएँ, आवाज़ साफ़ करें, ट्रिम करें और WAV डाउनलोड करें।',
                  bn: '১০০% ব্রাউজারের ভেতরেই ফ্যান ও ব্যাকগ্রাউন্ড শব্দ রিমুভ, ভয়েস ক্ল্যারিটি বুস্ট, ট্রিম এবং WAV ডাউনলোড করুন।',
                })}
              </p>
            </div>
          )}

          {errorMsg && (
            <div className="p-3 rounded-xl bg-rose-500/15 border border-rose-500/40 text-xs text-rose-200">
              {errorMsg}
            </div>
          )}
          {statusMsg && (
            <div className="p-3 rounded-xl bg-emerald-500/15 border border-emerald-500/40 text-xs text-emerald-200">
              {statusMsg}
            </div>
          )}
            </>
          )}
        </div>

        {/* Footer */}
        <div className="flex flex-wrap items-center justify-between gap-2 px-4 sm:px-6 py-3.5 border-t border-slate-800 bg-slate-950/90 shrink-0">
          <button
            type="button"
            onClick={handleResetEffects}
            disabled={!sourceBuffer}
            className="px-3.5 py-2 rounded-xl bg-slate-900 border border-slate-800 hover:border-slate-700 disabled:opacity-40 text-xs font-semibold text-slate-300 flex items-center gap-1.5 cursor-pointer"
          >
            <RefreshCw className="w-3.5 h-3.5" />
            <span>
              {pickText(lang, { en: 'Reset Effects', hi: 'रीसेट करें', bn: 'রিসেট করুন' })}
            </span>
          </button>

          <div className="flex items-center gap-2 ml-auto">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-xl hover:bg-slate-800 text-slate-400 hover:text-white text-xs font-medium cursor-pointer"
            >
              {pickText(lang, { en: 'Close', hi: 'बंद करें', bn: 'বন্ধ' })}
            </button>
            <button
              type="button"
              onClick={handleDownloadWav}
              disabled={!sourceBuffer || isProcessing}
              className="px-4 py-2 rounded-xl bg-gradient-to-r from-emerald-400 to-teal-500 hover:from-emerald-300 hover:to-teal-400 disabled:opacity-40 text-slate-950 text-xs font-bold flex items-center gap-1.5 shadow-md shadow-emerald-500/20 cursor-pointer"
            >
              <Download className="w-4 h-4" />
              <span>
                {pickText(lang, {
                  en: 'Download Clean WAV',
                  hi: 'क्लीन WAV डाउनलोड करें',
                  bn: 'ক্লিন WAV ডাউনলোড',
                })}
              </span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
