export interface AudioEditSettings {
  noiseRemoval: number; // 0 .. 100
  rumbleCut: boolean; // 90Hz highpass filter for fan/AC/wind hum
  voiceClarity: boolean; // +4.5dB presence boost around 2.8kHz + gentle broadcast compression
  normalize: boolean; // peak normalize to -1 dBFS
  gainPct: number; // 25 .. 250 (%)
  bassDb: number; // -12 .. +12 dB
  trebleDb: number; // -12 .. +12 dB
  fadeInSec: number; // 0 .. 4 s
  fadeOutSec: number; // 0 .. 4 s
  speed: number; // 0.75 .. 1.5
  reverse: boolean;
  trimStartSec: number;
  trimEndSec: number;
}

export const DEFAULT_AUDIO_SETTINGS: AudioEditSettings = {
  noiseRemoval: 0,
  rumbleCut: false,
  voiceClarity: false,
  normalize: false,
  gainPct: 100,
  bassDb: 0,
  trebleDb: 0,
  fadeInSec: 0,
  fadeOutSec: 0,
  speed: 1,
  reverse: false,
  trimStartSec: 0,
  trimEndSec: 0,
};

/**
 * Decodes an audio Blob / File / ArrayBuffer into a standard Web Audio AudioBuffer.
 */
export async function decodeAudioToBuffer(data: ArrayBuffer): Promise<AudioBuffer> {
  const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
  const ctx = new AudioCtx();
  try {
    // Copy slice because decodeAudioData detaches the passed buffer
    const copy = data.slice(0);
    return await ctx.decodeAudioData(copy);
  } finally {
    await ctx.close().catch(() => {});
  }
}

/**
 * Extracts normalized min/max waveform peak pairs for canvas rendering.
 */
export function computeWaveformPeaks(buffer: AudioBuffer, bucketCount = 160): number[] {
  const ch0 = buffer.getChannelData(0);
  const ch1 = buffer.numberOfChannels > 1 ? buffer.getChannelData(1) : null;
  const totalSamples = ch0.length;
  if (totalSamples === 0) return new Array(bucketCount).fill(0);

  const step = Math.max(1, Math.floor(totalSamples / bucketCount));
  const peaks: number[] = [];

  for (let i = 0; i < bucketCount; i++) {
    const start = i * step;
    const end = Math.min(totalSamples, start + step);
    let maxAbs = 0;
    const stride = Math.max(1, Math.floor((end - start) / 48));
    for (let j = start; j < end; j += stride) {
      const val = ch1 ? (Math.abs(ch0[j]) + Math.abs(ch1[j])) * 0.5 : Math.abs(ch0[j]);
      if (val > maxAbs) maxAbs = val;
    }
    peaks.push(Math.min(1, maxAbs));
  }
  return peaks;
}

/**
 * Estimates background noise RMS floor from the quietest 15% of 25ms frames
 * and applies an adaptive smooth-envelope expander/noise-gate to reduce fan/hiss noise.
 */
function applyAdaptiveNoiseGate(buffer: AudioBuffer, strengthPct: number): AudioBuffer {
  if (strengthPct <= 0) return buffer;

  const strength = Math.max(0, Math.min(1, strengthPct / 100));
  const sr = buffer.sampleRate;
  const frameSize = Math.max(128, Math.floor(sr * 0.025)); // 25ms frames
  const totalLen = buffer.length;
  const channels = buffer.numberOfChannels;

  // Measure frame RMS energy across mixed mono signal
  const frameRms: number[] = [];
  const chArrays: Float32Array[] = [];
  for (let c = 0; c < channels; c++) {
    chArrays.push(buffer.getChannelData(c));
  }

  for (let start = 0; start < totalLen; start += frameSize) {
    const end = Math.min(totalLen, start + frameSize);
    let sumSq = 0;
    for (let i = start; i < end; i++) {
      let s = 0;
      for (let c = 0; c < channels; c++) s += chArrays[c][i];
      s /= channels;
      sumSq += s * s;
    }
    frameRms.push(Math.sqrt(sumSq / Math.max(1, end - start)));
  }

  if (frameRms.length === 0) return buffer;

  // Quietest 12% percentile approximates ambient room/mic hiss floor
  const sorted = [...frameRms].sort((a, b) => a - b);
  const floorIdx = Math.min(sorted.length - 1, Math.max(0, Math.floor(sorted.length * 0.12)));
  const noiseFloor = sorted[floorIdx];
  const peakRms = sorted[sorted.length - 1] || 0.01;

  // Adaptive threshold between detected room noise floor and speech threshold
  const minThresh = Math.max(0.0025, noiseFloor * (1.6 + strength * 2.6));
  const threshold = Math.min(peakRms * 0.42, minThresh);

  // Maximum attenuation during silent/background sections
  const floorGain = 1 - strength * 0.92; // Up to 92% reduction on noise floor

  const attackCoeff = Math.exp(-1 / (sr * 0.008)); // 8ms fast open on voice onset
  const releaseCoeff = Math.exp(-1 / (sr * 0.09)); // 90ms smooth release to preserve word tails

  let env = 0;
  let gateGain = 1;

  for (let i = 0; i < totalLen; i++) {
    let absMono = 0;
    for (let c = 0; c < channels; c++) {
      absMono += Math.abs(chArrays[c][i]);
    }
    absMono /= channels;

    // Track signal envelope
    if (absMono > env) {
      env = attackCoeff * env + (1 - attackCoeff) * absMono;
    } else {
      env = releaseCoeff * env + (1 - releaseCoeff) * absMono;
    }

    // Soft-knee gain ratio
    let targetGain = 1;
    if (env < threshold) {
      const ratio = Math.max(0, env / Math.max(1e-6, threshold));
      const shaped = ratio * ratio; // Quadratic curve prevents abrupt cutoff
      targetGain = floorGain + (1 - floorGain) * shaped;
    }

    if (targetGain > gateGain) {
      gateGain = attackCoeff * gateGain + (1 - attackCoeff) * targetGain;
    } else {
      gateGain = releaseCoeff * gateGain + (1 - releaseCoeff) * targetGain;
    }

    for (let c = 0; c < channels; c++) {
      chArrays[c][i] *= gateGain;
    }
  }

  return buffer;
}

/**
 * Crops an AudioBuffer cleanly to [startSec, endSec].
 */
export function cropAudioBuffer(
  sourceBuffer: AudioBuffer,
  startSec: number,
  endSec: number
): AudioBuffer {
  const sr = sourceBuffer.sampleRate;
  const safeStart = Math.max(0, Math.min(startSec, sourceBuffer.duration - 0.05));
  const safeEnd = Math.max(safeStart + 0.05, Math.min(endSec, sourceBuffer.duration));
  const startSample = Math.floor(safeStart * sr);
  const endSample = Math.floor(safeEnd * sr);
  const length = Math.max(1, endSample - startSample);

  const cropped = new AudioBuffer({
    length,
    numberOfChannels: sourceBuffer.numberOfChannels,
    sampleRate: sr,
  });

  for (let c = 0; c < sourceBuffer.numberOfChannels; c++) {
    cropped.getChannelData(c).set(sourceBuffer.getChannelData(c).subarray(startSample, endSample));
  }

  return cropped;
}

/**
 * Renders trimmed + noise-cleaned + EQ'd + normalized AudioBuffer via OfflineAudioContext.
 */
export async function processAudioBuffer(
  sourceBuffer: AudioBuffer,
  settings: AudioEditSettings
): Promise<AudioBuffer> {
  const sr = sourceBuffer.sampleRate;
  const startSec = Math.max(0, Math.min(settings.trimStartSec, sourceBuffer.duration - 0.05));
  const rawEnd = settings.trimEndSec > startSec ? settings.trimEndSec : sourceBuffer.duration;
  const endSec = Math.max(startSec + 0.05, Math.min(rawEnd, sourceBuffer.duration));

  const startSample = Math.floor(startSec * sr);
  const endSample = Math.floor(endSec * sr);
  const slicedLen = Math.max(1, endSample - startSample);

  const channels = sourceBuffer.numberOfChannels;
  const slicedBuffer = new AudioBuffer({
    length: slicedLen,
    numberOfChannels: channels,
    sampleRate: sr,
  });

  for (let c = 0; c < channels; c++) {
    const src = sourceBuffer.getChannelData(c);
    const dst = slicedBuffer.getChannelData(c);
    if (settings.reverse) {
      for (let i = 0; i < slicedLen; i++) {
        dst[i] = src[endSample - 1 - i];
      }
    } else {
      dst.set(src.subarray(startSample, endSample));
    }
  }

  // Output duration accounts for playback rate
  const safeSpeed = Math.max(0.5, Math.min(2, settings.speed));
  const outLength = Math.max(1, Math.round(slicedLen / safeSpeed));

  const offline = new OfflineAudioContext(channels, outLength, sr);
  const sourceNode = offline.createBufferSource();
  sourceNode.buffer = slicedBuffer;
  sourceNode.playbackRate.value = safeSpeed;

  let currentNode: AudioNode = sourceNode;

  // 1. Highpass rumble / fan hum removal
  if (settings.rumbleCut || settings.noiseRemoval >= 25) {
    const hp = offline.createBiquadFilter();
    hp.type = 'highpass';
    hp.frequency.value = settings.rumbleCut ? 110 : 80;
    hp.Q.value = 0.85;
    currentNode.connect(hp);
    currentNode = hp;
  }

  // 2. High-frequency hiss attenuation when high noise removal is dialed in
  if (settings.noiseRemoval >= 45) {
    const lp = offline.createBiquadFilter();
    lp.type = 'lowpass';
    // Scale cutoff between 13.5kHz and 8.5kHz smoothly
    const norm = (settings.noiseRemoval - 45) / 55;
    lp.frequency.value = 13500 - norm * 5000;
    lp.Q.value = 0.7;
    currentNode.connect(lp);
    currentNode = lp;
  }

  // 3. Voice Clarity presence peaking boost (2.8kHz)
  if (settings.voiceClarity) {
    const presence = offline.createBiquadFilter();
    presence.type = 'peaking';
    presence.frequency.value = 2800;
    presence.Q.value = 1.1;
    presence.gain.value = 4.5;
    currentNode.connect(presence);
    currentNode = presence;
  }

  // 4. Bass Low-Shelf EQ (130Hz)
  if (settings.bassDb !== 0) {
    const bass = offline.createBiquadFilter();
    bass.type = 'lowshelf';
    bass.frequency.value = 130;
    bass.gain.value = settings.bassDb;
    currentNode.connect(bass);
    currentNode = bass;
  }

  // 5. Treble High-Shelf EQ (6kHz)
  if (settings.trebleDb !== 0) {
    const treble = offline.createBiquadFilter();
    treble.type = 'highshelf';
    treble.frequency.value = 6000;
    treble.gain.value = settings.trebleDb;
    currentNode.connect(treble);
    currentNode = treble;
  }

  // 6. Broadcast Voice Compression (stabilizes loud/quiet speech)
  if (settings.voiceClarity || settings.normalize) {
    const comp = offline.createDynamicsCompressor();
    comp.threshold.value = -20;
    comp.knee.value = 18;
    comp.ratio.value = 3.5;
    comp.attack.value = 0.006;
    comp.release.value = 0.16;
    currentNode.connect(comp);
    currentNode = comp;
  }

  // 7. Gain + Fade In / Fade Out envelope
  const masterGain = offline.createGain();
  const baseGain = Math.max(0.05, Math.min(3, settings.gainPct / 100));
  const outDuration = outLength / sr;
  const fadeIn = Math.min(outDuration * 0.45, Math.max(0, settings.fadeInSec));
  const fadeOut = Math.min(outDuration * 0.45, Math.max(0, settings.fadeOutSec));

  if (fadeIn > 0) {
    masterGain.gain.setValueAtTime(0.0001, 0);
    masterGain.gain.linearRampToValueAtTime(baseGain, fadeIn);
  } else {
    masterGain.gain.setValueAtTime(baseGain, 0);
  }

  if (fadeOut > 0 && outDuration > fadeOut) {
    masterGain.gain.setValueAtTime(baseGain, Math.max(fadeIn, outDuration - fadeOut));
    masterGain.gain.linearRampToValueAtTime(0.0001, outDuration);
  }

  currentNode.connect(masterGain);
  masterGain.connect(offline.destination);

  sourceNode.start(0);
  const rendered = await offline.startRendering();

  // 8. Adaptive noise-floor expander/gate (removes quiet background hum/hiss between phrases)
  if (settings.noiseRemoval > 0) {
    applyAdaptiveNoiseGate(rendered, settings.noiseRemoval);
  }

  // 9. Peak normalization (-1 dBFS ≈ 0.891) + soft safety clipping prevention
  if (settings.normalize) {
    let peak = 0;
    for (let c = 0; c < rendered.numberOfChannels; c++) {
      const data = rendered.getChannelData(c);
      for (let i = 0; i < data.length; i++) {
        const a = Math.abs(data[i]);
        if (a > peak) peak = a;
      }
    }
    if (peak > 0.001) {
      const factor = 0.891 / peak;
      for (let c = 0; c < rendered.numberOfChannels; c++) {
        const data = rendered.getChannelData(c);
        for (let i = 0; i < data.length; i++) {
          data[i] = Math.max(-0.99, Math.min(0.99, data[i] * factor));
        }
      }
    }
  } else {
    // Hard-clip guard so gain boosts never distort into harsh wraparound
    for (let c = 0; c < rendered.numberOfChannels; c++) {
      const data = rendered.getChannelData(c);
      for (let i = 0; i < data.length; i++) {
        if (data[i] > 0.99) data[i] = 0.99;
        else if (data[i] < -0.99) data[i] = -0.99;
      }
    }
  }

  return rendered;
}

/**
 * Encodes an AudioBuffer into a standard 16-bit PCM WAV Blob.
 */
export function encodeAudioBufferToWav(buffer: AudioBuffer): Blob {
  const numChannels = buffer.numberOfChannels;
  const sampleRate = buffer.sampleRate;
  const numSamples = buffer.length;
  const bytesPerSample = 2;
  const blockAlign = numChannels * bytesPerSample;
  const dataByteLength = numSamples * blockAlign;
  const arrayBuffer = new ArrayBuffer(44 + dataByteLength);
  const view = new DataView(arrayBuffer);

  const writeStr = (offset: number, str: string) => {
    for (let i = 0; i < str.length; i++) {
      view.setUint8(offset + i, str.charCodeAt(i));
    }
  };

  writeStr(0, 'RIFF');
  view.setUint32(4, 36 + dataByteLength, true);
  writeStr(8, 'WAVE');
  writeStr(12, 'fmt ');
  view.setUint32(16, 16, true); // PCM chunk size
  view.setUint16(20, 1, true); // Linear PCM
  view.setUint16(22, numChannels, true);
  view.setUint32(24, sampleRate, true);
  view.setUint32(28, sampleRate * blockAlign, true);
  view.setUint16(32, blockAlign, true);
  view.setUint16(34, 16, true); // Bits per sample
  writeStr(36, 'data');
  view.setUint32(40, dataByteLength, true);

  const channels: Float32Array[] = [];
  for (let c = 0; c < numChannels; c++) {
    channels.push(buffer.getChannelData(c));
  }

  let offset = 44;
  for (let i = 0; i < numSamples; i++) {
    for (let c = 0; c < numChannels; c++) {
      const sample = Math.max(-1, Math.min(1, channels[c][i]));
      view.setInt16(offset, sample < 0 ? sample * 0x8000 : sample * 0x7fff, true);
      offset += 2;
    }
  }

  return new Blob([arrayBuffer], { type: 'audio/wav' });
}

export function formatAudioTime(seconds: number): string {
  if (!Number.isFinite(seconds) || seconds < 0) return '00:00';
  const totalSec = Math.floor(seconds);
  const mins = Math.floor(totalSec / 60);
  const secs = totalSec % 60;
  const tenths = Math.floor((seconds - totalSec) * 10);
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}.${tenths}`;
}
