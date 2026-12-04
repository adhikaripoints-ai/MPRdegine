import express from 'express';
import http from 'http';
import path from 'path';
import { fileURLToPath } from 'url';
import dotenv from 'dotenv';
import { createServer as createViteServer } from 'vite';
import { GoogleGenAI, Type } from '@google/genai';
import { getOfflineCopyPreset, CopyLanguage } from './shared/copyPresets';
import {
  handleRazorpayStatus,
  handleCreateCheckout,
  handleVerifyPayment,
  handleRazorpayCallbackRedirect,
} from './shared/razorpayHandlers';
import { getMockBusinessAnalytics } from './shared/businessAnalytics';
import { handleTextToAudio } from './shared/ttsHandler';
import {
  SECURITY_RESPONSE_HEADERS,
  applyServerSecurityAction,
  getBlockedIpsSummary,
  inspectBotAndScannerSignals,
  inspectSecurityPayload,
  isIpBlocked,
  listServerSecurityEvents,
  normalizeClientIp,
  recordServerSecurityEvent,
  registerIpStrike,
  verifyAdminAuthorizationHeader,
  verifyAuthenticatedApiUser,
} from './shared/securityGuard';
import { resolveTurnstileConfig, verifyTurnstileToken } from './shared/turnstile';
import {
  protectAndSignGeneratedMedia,
  readVaultEntry,
  resolveMediaSigningSecret,
  resolveSignedStorageConfig,
  verifySignedVaultDownloadToken,
} from './shared/signedStorage';
import {
  applyFfmpegAudioWatermark,
  applySharpImageWatermark,
  probeMediaWatermarkCapabilities,
} from './server/mediaWatermark';

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

function resolveServerPort(): number {
  const portFlagIdx = process.argv.indexOf('--port');
  if (portFlagIdx !== -1 && process.argv[portFlagIdx + 1]) {
    const cliPort = parseInt(process.argv[portFlagIdx + 1], 10);
    if (Number.isFinite(cliPort) && cliPort > 0) return cliPort;
  }
  if (process.env.NODE_ENV !== 'production') {
    const devPort = process.env.DEFAULT_APP_PORT ? parseInt(process.env.DEFAULT_APP_PORT, 10) : 3000;
    if (Number.isFinite(devPort) && devPort > 0) return devPort;
    return 3000;
  }
  const prodPort = process.env.PORT ? parseInt(process.env.PORT, 10) : 3000;
  return Number.isFinite(prodPort) && prodPort > 0 ? prodPort : 3000;
}

const app = express();
app.disable('x-powered-by');
const PORT = resolveServerPort();

// Apply strict iframe-compatible security headers on all responses
app.use((_req, res, next) => {
  for (const [header, value] of Object.entries(SECURITY_RESPONSE_HEADERS)) {
    res.setHeader(header, value);
  }
  next();
});

app.use(express.json({ limit: '30mb' }));
app.use(express.urlencoded({ extended: true, limit: '2mb' }));

// Block common scanner / sensitive-file intrusion probes immediately and alert Admin
app.use((req, res, next) => {
  const lowerPath = (req.path || '').toLowerCase();
  const isSensitiveProbe =
    lowerPath === '/.env' ||
    lowerPath.startsWith('/.env.') ||
    lowerPath.startsWith('/.git') ||
    lowerPath.includes('wp-login') ||
    lowerPath.includes('wp-admin') ||
    lowerPath.includes('phpmyadmin') ||
    lowerPath.includes('..');

  if (isSensitiveProbe) {
    const ip = normalizeClientIp(req.headers['x-forwarded-for'] as string, req.socket.remoteAddress);
    registerIpStrike(ip, true);
    recordServerSecurityEvent({
      category: 'path_probe',
      severity: 'high',
      title: 'Sensitive Server Path Probe Blocked',
      detail: `Blocked probe request to ${req.path.slice(0, 100)}`,
      ip,
      path: req.path,
      method: req.method,
      blocked: true,
    });
    return res.status(403).json({
      success: false,
      code: 'SECURITY_BLOCKED',
      error: 'Access denied by MPR Hub Security Shield.',
    });
  }
  next();
});

// Progressive rate limiter, bot WAF & payload threat detector on /api/*
const requestCounts = new Map<string, { count: number; heavyCount: number; resetTime: number; alertedWindow?: boolean }>();
const reportRateCounts = new Map<string, { count: number; resetTime: number }>();
const RATE_LIMIT_WINDOW = 60 * 1000; // 1 minute
const MAX_REQUESTS_PER_MINUTE = 60;
const MAX_HEAVY_API_PER_MINUTE = 18;
const MAX_SECURITY_REPORTS_PER_MINUTE = 12;

function dataUrlToBuffer(input: string): { buffer: Buffer; mimeType: string } | null {
  const trimmed = (input || '').trim();
  const dataMatch = /^data:([a-zA-Z0-9/+.-]+);base64,([A-Za-z0-9+/=\s]+)$/.exec(trimmed);
  if (dataMatch) {
    return {
      mimeType: dataMatch[1],
      buffer: Buffer.from(dataMatch[2].replace(/\s+/g, ''), 'base64'),
    };
  }
  if (/^[A-Za-z0-9+/=\s]{64,}$/.test(trimmed)) {
    return {
      mimeType: 'application/octet-stream',
      buffer: Buffer.from(trimmed.replace(/\s+/g, ''), 'base64'),
    };
  }
  return null;
}

app.use('/api/', (req, res, next) => {
  res.setHeader('X-Robots-Tag', 'noindex, nofollow');
  const ip = normalizeClientIp(
    (req.headers['cf-connecting-ip'] as string) || (req.headers['x-forwarded-for'] as string),
    req.socket.remoteAddress
  );
  const now = Date.now();

  // 1. Check active temporary IP block
  const blockStatus = isIpBlocked(ip);
  if (blockStatus.blocked) {
    res.setHeader('Retry-After', String(blockStatus.retryAfterSec));
    return res.status(403).json({
      success: false,
      code: 'IP_TEMPORARILY_BLOCKED',
      error: `Security Shield blocked suspicious activity. Retry in ${blockStatus.retryAfterSec}s.`,
    });
  }

  // 2. Inspect automated scanner / bot signatures & Cloudflare Threat Score
  const botCheck = inspectBotAndScannerSignals({
    userAgent: req.headers['user-agent'],
    cfThreatScore: req.headers['cf-threat-score'] as string | undefined,
    method: req.method,
    path: req.originalUrl,
  });
  if (!botCheck.safe) {
    registerIpStrike(ip, true);
    recordServerSecurityEvent({
      category: botCheck.category || 'bot_attack',
      severity: botCheck.severity || 'critical',
      title: 'Automated Bot / DDoS Scanner Blocked',
      detail: botCheck.reason || 'Suspicious bot signature blocked at WAF.',
      ip,
      path: req.originalUrl,
      method: req.method,
      blocked: true,
    });
    return res.status(403).json({
      success: false,
      code: 'BOT_ATTACK_BLOCKED',
      error: 'Request blocked by MPR Hub WAF & Bot Shield.',
    });
  }

  // 3. Inspect URL query & request body for XSS / prototype pollution / NoSQL / traversal attacks
  const urlCheck = inspectSecurityPayload(req.originalUrl);
  const queryCheck = inspectSecurityPayload(req.query);
  const bodyCheck = inspectSecurityPayload(req.body);
  const failedCheck = !urlCheck.safe ? urlCheck : !queryCheck.safe ? queryCheck : !bodyCheck.safe ? bodyCheck : null;

  if (failedCheck) {
    const immediate = failedCheck.severity === 'critical';
    const nowBlocked = registerIpStrike(ip, immediate);
    recordServerSecurityEvent({
      category: failedCheck.category || 'malicious_payload',
      severity: failedCheck.severity || 'high',
      title: nowBlocked ? 'Attack Blocked & IP Quarantined' : 'Malicious API Payload Blocked',
      detail: failedCheck.reason || 'Suspicious request signature blocked by Security Shield.',
      ip,
      path: req.originalUrl,
      method: req.method,
      blocked: true,
    });
    return res.status(403).json({
      success: false,
      code: 'SECURITY_BLOCKED',
      error: 'Request blocked by MPR Hub Security Shield.',
    });
  }

  // 4. Enforce per-IP sliding-window rate limiting (global + heavy generation endpoints)
  const isHeavyRoute =
    req.path.startsWith('/generate-image') ||
    req.path.startsWith('/text-to-audio') ||
    req.path.startsWith('/print-design-suggest') ||
    req.path.startsWith('/content-creator') ||
    req.path.startsWith('/media/watermark');

  let entry = requestCounts.get(ip);
  if (!entry || now > entry.resetTime) {
    entry = { count: 0, heavyCount: 0, resetTime: now + RATE_LIMIT_WINDOW, alertedWindow: false };
    requestCounts.set(ip, entry);
  }

  const limit = isHeavyRoute ? MAX_HEAVY_API_PER_MINUTE : MAX_REQUESTS_PER_MINUTE;
  const currentCount = isHeavyRoute ? entry.heavyCount : entry.count;

  res.setHeader('X-RateLimit-Limit', String(limit));
  res.setHeader('X-RateLimit-Remaining', String(Math.max(0, limit - currentCount - 1)));
  res.setHeader('X-RateLimit-Reset', String(Math.ceil(entry.resetTime / 1000)));

  if (currentCount >= limit) {
    const retryAfterSec = Math.max(1, Math.ceil((entry.resetTime - now) / 1000));
    res.setHeader('Retry-After', String(retryAfterSec));
    if (!entry.alertedWindow) {
      entry.alertedWindow = true;
      registerIpStrike(ip, false);
      recordServerSecurityEvent({
        category: 'rate_limit',
        severity: 'medium',
        title: 'API Rate-Limit Flood Detected',
        detail: `IP exceeded ${limit} requests/min on ${req.path}`,
        ip,
        path: req.originalUrl,
        method: req.method,
        blocked: true,
      });
    }
    return res.status(429).json({
      success: false,
      error: 'Rate limit exceeded: Please wait a moment before sending more requests.',
      code: 'RATE_LIMIT_EXCEEDED',
    });
  }

  entry.count += 1;
  if (isHeavyRoute) entry.heavyCount += 1;
  next();
});

// Initialize Gemini if key exists in server env
let geminiAi: GoogleGenAI | null = null;
if (process.env.GEMINI_API_KEY) {
  try {
    geminiAi = new GoogleGenAI({
      apiKey: process.env.GEMINI_API_KEY,
      httpOptions: {
        headers: {
          'User-Agent': 'aistudio-build',
        },
      },
    });
  } catch (err) {
    console.error('Failed to initialize Google GenAI SDK:', err);
  }
}

// Config endpoint: returns provider & security stack status WITHOUT leaking secrets
app.get('/api/config', async (_req, res) => {
  const turnstile = resolveTurnstileConfig(process.env);
  const storageCfg = resolveSignedStorageConfig(process.env);
  const watermarkEngines = await probeMediaWatermarkCapabilities();

  res.json({
    status: 'ok',
    turnstile,
    securityStack: {
      wafAndRateLimit: true,
      turnstileEnabled: turnstile.enabled,
      firebaseAuthEnforced: true,
      signedStorageMode: storageCfg.mode,
      signedStorageExternal: storageCfg.configuredExternal,
      jsObfuscatorEnabled: true,
      watermarkEngines,
    },
    providers: {
      cloudflareAi: {
        name: 'Cloudflare Workers AI (FLUX.1 Schnell)',
        configured: false,
        free: true,
        requiresKey: false,
      },
      aihorde: {
        name: 'AI Horde Community (100% Free, Zero Key)',
        configured: true,
        free: true,
        requiresKey: false,
      },
      pollinations: {
        name: 'Pollinations Open-Source (FLUX.1 Schnell)',
        configured: true,
        hasKey: Boolean(process.env.POLLINATIONS_API_KEY && process.env.POLLINATIONS_API_KEY.trim().length > 5),
        free: true,
        requiresKey: false,
      },
      openai: {
        name: 'OpenAI DALL-E-3',
        configured: Boolean(process.env.OPENAI_API_KEY && process.env.OPENAI_API_KEY.trim().length > 10),
        free: false,
        requiresKey: true,
      },
      huggingface: {
        name: 'Hugging Face Inference (FLUX.1-schnell)',
        configured: Boolean(
          (process.env.HF_TOKEN && process.env.HF_TOKEN.trim().length > 5) ||
          (process.env.HUGGINGFACE_API_KEY && process.env.HUGGINGFACE_API_KEY.trim().length > 5)
        ),
        free: false,
        requiresKey: true,
      },
    },
    geminiAssistant: Boolean(geminiAi),
  });
});

app.get('/api/health', (_req, res) => {
  res.json({
    status: 'ok',
    freeModelProvider: 'Pollinations.ai (FLUX.1 / SDXL Open-Source)',
    geminiAssistant: Boolean(geminiAi),
  });
});

app.post('/api/security/verify-turnstile', async (req, res) => {
  const ip = normalizeClientIp(
    (req.headers['cf-connecting-ip'] as string) || (req.headers['x-forwarded-for'] as string),
    req.socket.remoteAddress
  );
  const token = typeof req.body?.token === 'string' ? req.body.token : '';
  const result = await verifyTurnstileToken({ token, remoteIp: ip, env: process.env });
  if (!result.ok) {
    registerIpStrike(ip, false);
    recordServerSecurityEvent({
      category: 'bot_attack',
      severity: 'high',
      title: 'Cloudflare Turnstile Challenge Failed',
      detail: result.error || 'Bot verification challenge failed.',
      ip,
      path: req.originalUrl,
      method: req.method,
      blocked: true,
    });
    return res.status(403).json({
      success: false,
      code: 'TURNSTILE_FAILED',
      error: result.error || 'Cloudflare Turnstile verification failed.',
    });
  }
  return res.json({ success: true, bypassed: Boolean(result.bypassed) });
});

app.get('/api/business-analytics', async (req, res) => {
  const authCheck = await verifyAuthenticatedApiUser(req.headers.authorization);
  if (!authCheck.ok) {
    return res.status(authCheck.status).json({
      success: false,
      code: authCheck.code,
      error: authCheck.error,
    });
  }
  const rawRange = typeof req.query.range === 'string' ? req.query.range : '7d';
  const payload = getMockBusinessAnalytics(rawRange);
  return res.json({
    success: true,
    ...payload,
  });
});

app.post('/api/text-to-audio', async (req, res) => {
  const authCheck = await verifyAuthenticatedApiUser(req.headers.authorization);
  if (!authCheck.ok || !authCheck.uid) {
    return res.status(authCheck.status).json({
      success: false,
      code: authCheck.code,
      error: authCheck.error,
    });
  }

  const result = await handleTextToAudio(req.body || {}, process.env.GEMINI_API_KEY);
  if (result.status === 200 && result.body?.success && typeof result.body.audioBase64 === 'string') {
    const rawBuf = Buffer.from(result.body.audioBase64, 'base64');
    const wm = await applyFfmpegAudioWatermark(rawBuf, {
      inputFormat: 'wav',
      audibleChime: req.body?.watermark !== false,
      creatorLabel: 'MPR Hub',
    });
    const signed = await protectAndSignGeneratedMedia({
      bytes: new Uint8Array(wm.buffer),
      mimeType: wm.mimeType,
      filename: `mpr-voice-${Date.now()}.wav`,
      ownerUid: authCheck.uid,
      env: process.env,
    });
    return res.status(200).json({
      ...result.body,
      audioBase64: wm.buffer.toString('base64'),
      mimeType: wm.mimeType,
      watermarked: wm.watermarked,
      watermarkEngine: wm.engine,
      signedUrl: signed.signedUrl,
      storageMode: signed.storageMode,
      expiresInSec: signed.expiresInSec,
    });
  }
  return res.status(result.status).json(result.body);
});

/**
 * Universal Multi-Provider Image Generation API (Firebase Token Auth + Sharp Watermark + Signed URL)
 */
app.post('/api/generate-image', async (req, res) => {
  const authCheck = await verifyAuthenticatedApiUser(req.headers.authorization);
  if (!authCheck.ok || !authCheck.uid) {
    return res.status(authCheck.status).json({
      success: false,
      code: authCheck.code,
      error: authCheck.error,
    });
  }

  const {
    prompt,
    width = 1024,
    height = 1024,
    provider = 'auto', // 'auto' | 'pollinations' | 'openai' | 'huggingface'
    model = 'flux', // 'flux' | 'flux-realism' | 'turbo' | 'dall-e-3'
    seed,
    watermark = true,
  } = req.body;

  if (!prompt || typeof prompt !== 'string' || prompt.trim().length === 0) {
    return res.status(400).json({
      success: false,
      error: 'Please provide a valid prompt for image generation.',
    });
  }

  const sendProtectedImage = async (payload: {
    imageUrl: string;
    provider: string;
    modelUsed: string;
    dimensions: { width: number; height: number };
    seed: number;
  }) => {
    const parsed = dataUrlToBuffer(payload.imageUrl);
    if (!parsed) {
      return res.json({ success: true, ...payload });
    }
    try {
      const wmResult = await applySharpImageWatermark(parsed.buffer, {
        watermarkText: 'MPR Hub',
        subtleOnly: watermark === false,
      });
      const signed = await protectAndSignGeneratedMedia({
        bytes: new Uint8Array(wmResult.buffer),
        mimeType: wmResult.mimeType,
        filename: `mpr-ai-${Date.now()}.png`,
        ownerUid: authCheck.uid!,
        env: process.env,
      });
      return res.json({
        success: true,
        imageUrl: `data:${wmResult.mimeType};base64,${wmResult.buffer.toString('base64')}`,
        provider: payload.provider,
        modelUsed: payload.modelUsed,
        dimensions: payload.dimensions,
        seed: payload.seed,
        watermarked: true,
        watermarkEngine: wmResult.engine,
        signedUrl: signed.signedUrl,
        storageMode: signed.storageMode,
        expiresInSec: signed.expiresInSec,
      });
    } catch {
      return res.json({ success: true, ...payload });
    }
  };

  const cleanPrompt = prompt.trim();
  const currentSeed = seed || Math.floor(Math.random() * 1000000);
  const safeWidth = Math.min(Math.max(Math.round(width), 256), 1792);
  const safeHeight = Math.min(Math.max(Math.round(height), 256), 1792);

  // 1. OPENAI DALL-E-3 ROUTE
  if (provider === 'openai') {
    const openaiKey = process.env.OPENAI_API_KEY?.trim();
    if (!openaiKey) {
      return res.status(400).json({
        success: false,
        error:
          'OpenAI API Key is not configured on the server. Please add OPENAI_API_KEY in your environment secrets, or switch provider to "Free Open-Source (FLUX.1)".',
        code: 'OPENAI_KEY_MISSING',
      });
    }

    try {
      // Determine closest supported DALL-E-3 size
      let openAiSize: '1024x1024' | '1024x1792' | '1792x1024' = '1024x1024';
      if (safeHeight > safeWidth * 1.3) {
        openAiSize = '1024x1792'; // Portrait / Story
      } else if (safeWidth > safeHeight * 1.3) {
        openAiSize = '1792x1024'; // Landscape / Banner
      }

      const controller = new AbortController();
      const timeout = setTimeout(() => controller.abort(), 45000);

      const response = await fetch('https://api.openai.com/v1/images/generations', {
        method: 'POST',
        signal: controller.signal,
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${openaiKey}`,
        },
        body: JSON.stringify({
          model: model === 'dall-e-2' ? 'dall-e-2' : 'dall-e-3',
          prompt: cleanPrompt,
          n: 1,
          size: openAiSize,
          response_format: 'b64_json',
        }),
      });

      clearTimeout(timeout);

      // Handle HTTP 401 Unauthorized specifically (invalid / expired / missing key)
      if (response.status === 401) {
        const errorJson = await response.json().catch(() => null);
        console.error('OpenAI 401 Unauthorized error:', errorJson);
        return res.status(401).json({
          success: false,
          error: `OpenAI Authentication Failed (HTTP 401): ${
            errorJson?.error?.message ||
            'The OPENAI_API_KEY provided is invalid, expired, or has insufficient quota.'
          }. We will not retry this key. Please verify your secret in server settings or switch to the Free Open-Source provider (FLUX.1).`,
          code: 'OPENAI_AUTH_FAILED',
        });
      }

      if (!response.ok) {
        const errorJson = await response.json().catch(() => null);
        throw new Error(
          errorJson?.error?.message || `OpenAI returned status ${response.status}: ${response.statusText}`
        );
      }

      const data = await response.json();
      const b64 = data?.data?.[0]?.b64_json;
      if (!b64) {
        throw new Error('OpenAI response did not contain image data.');
      }

      return await sendProtectedImage({
        imageUrl: `data:image/png;base64,${b64}`,
        provider: 'OpenAI',
        modelUsed: model === 'dall-e-2' ? 'dall-e-2' : 'dall-e-3',
        dimensions: { width: safeWidth, height: safeHeight },
        seed: currentSeed,
      });
    } catch (err: any) {
      console.error('OpenAI generation error:', err);
      return res.status(502).json({
        success: false,
        error: `OpenAI image generation failed: ${err.message}. You can switch to our Free Open-Source provider or continue designing with curated Bharat vector templates.`,
        code: 'OPENAI_GENERATION_FAILED',
      });
    }
  }

  const runServerHuggingFace = async (hfToken: string) => {
    const candidates: Array<{
      label: string;
      url: string;
      mode: 'fal' | 'hf-inference';
    }> = [
      {
        label: 'black-forest-labs/FLUX.1-schnell (fal-ai)',
        url: 'https://router.huggingface.co/fal-ai/fal-ai/flux/schnell',
        mode: 'fal',
      },
      {
        label: 'Tongyi-MAI/Z-Image-Turbo (fal-ai)',
        url: 'https://router.huggingface.co/fal-ai/fal-ai/z-image/turbo',
        mode: 'fal',
      },
      {
        label: 'stabilityai/stable-diffusion-xl-base-1.0 (fal-ai)',
        url: 'https://router.huggingface.co/fal-ai/fal-ai/fast-sdxl',
        mode: 'fal',
      },
      {
        label: 'stabilityai/stable-diffusion-3-medium-diffusers (hf-inference)',
        url: 'https://router.huggingface.co/hf-inference/models/stabilityai/stable-diffusion-3-medium-diffusers',
        mode: 'hf-inference',
      },
    ];

    let lastStatus = 502;
    let lastError = 'Unknown Hugging Face inference error';

    for (const candidate of candidates) {
      try {
        const controller = new AbortController();
        const timeout = setTimeout(() => controller.abort(), 35000);

        const bodyPayload =
          candidate.mode === 'fal'
            ? {
                prompt: cleanPrompt,
                image_size: {
                  width: Math.min(safeWidth, 1024),
                  height: Math.min(safeHeight, 1024),
                },
                num_inference_steps: 4,
                seed: currentSeed,
              }
            : {
                inputs: cleanPrompt,
                parameters: {
                  width: Math.min(safeWidth, 1024),
                  height: Math.min(safeHeight, 1024),
                  seed: currentSeed,
                },
              };

        const response = await fetch(candidate.url, {
          method: 'POST',
          signal: controller.signal,
          headers: {
            'Authorization': `Bearer ${hfToken}`,
            'Content-Type': 'application/json',
            'Accept': 'image/jpeg, image/png, application/json',
          },
          body: JSON.stringify(bodyPayload),
        });

        clearTimeout(timeout);

        if (response.status === 401) {
          const errJson: any = await response.json().catch(() => null);
          return {
            ok: false as const,
            status: 401,
            code: 'HF_AUTH_FAILED',
            error: `Hugging Face Authentication Failed (HTTP 401): ${
              errJson?.error || 'Invalid HF_TOKEN.'
            }`,
          };
        }

        if (!response.ok) {
          lastStatus = response.status;
          const errText = await response.text().catch(() => '');
          try {
            const errJson = JSON.parse(errText);
            lastError =
              errJson?.error ||
              errJson?.message ||
              errJson?.detail ||
              `Status ${response.status}`;
          } catch {
            lastError = errText.slice(0, 180) || `Hugging Face returned status ${response.status}`;
          }
          continue;
        }

        const contentType = response.headers.get('content-type') || '';
        if (contentType.includes('application/json')) {
          const json: any = await response.json().catch(() => null);
          const remoteUrl: string | undefined =
            json?.images?.[0]?.url || json?.image?.url || json?.url;

          if (remoteUrl && remoteUrl.startsWith('data:')) {
            return { ok: true as const, imageUrl: remoteUrl, modelUsed: candidate.label };
          }
          if (remoteUrl && remoteUrl.startsWith('http')) {
            const imgRes = await fetch(remoteUrl);
            if (!imgRes.ok) throw new Error(`Failed to fetch generated image (${imgRes.status})`);
            const imgBuf = await imgRes.arrayBuffer();
            const imgType = imgRes.headers.get('content-type') || 'image/jpeg';
            return {
              ok: true as const,
              imageUrl: `data:${imgType};base64,${Buffer.from(imgBuf).toString('base64')}`,
              modelUsed: candidate.label,
            };
          }
          throw new Error(json?.error || 'Hugging Face response did not include an image.');
        }

        const arrayBuffer = await response.arrayBuffer();
        if (!arrayBuffer || arrayBuffer.byteLength < 500) {
          throw new Error('Empty image payload from Hugging Face.');
        }
        const imgType = contentType.startsWith('image/') ? contentType : 'image/jpeg';
        return {
          ok: true as const,
          imageUrl: `data:${imgType};base64,${Buffer.from(arrayBuffer).toString('base64')}`,
          modelUsed: candidate.label,
        };
      } catch (err: any) {
        lastError = err?.message || 'Unknown error';
        continue;
      }
    }

    return {
      ok: false as const,
      status: lastStatus === 403 ? 403 : 502,
      code: lastStatus === 403 ? 'HF_AUTH_FAILED' : 'HF_GENERATION_FAILED',
      error:
        lastStatus === 403
          ? `Hugging Face Permission Error (403): ${lastError}. Make sure your HF_TOKEN has the "Inference" preset enabled.`
          : `Hugging Face inference failed: ${lastError}`,
    };
  };

  // 2. HUGGING FACE INFERENCE ROUTE
  if (provider === 'huggingface') {
    const hfToken = (process.env.HF_TOKEN || process.env.HUGGINGFACE_API_KEY)?.trim();
    if (!hfToken) {
      return res.status(400).json({
        success: false,
        error:
          'Hugging Face Token is not configured on the server. Please add HF_TOKEN in your environment secrets, or switch to the Free Open-Source provider.',
        code: 'HF_TOKEN_MISSING',
      });
    }

    const hfResult = await runServerHuggingFace(hfToken);
    if (hfResult.ok) {
      return await sendProtectedImage({
        imageUrl: hfResult.imageUrl,
        provider: 'Hugging Face Router',
        modelUsed: hfResult.modelUsed,
        dimensions: { width: safeWidth, height: safeHeight },
        seed: currentSeed,
      });
    }

    return res.status(hfResult.status).json({
      success: false,
      error: hfResult.error,
      code: hfResult.code,
    });
  }

  // 3. FREE OPEN-SOURCE PROVIDER (Pollinations.ai -> AI Horde 100% Free Zero-Key Community GPU)
  const pollinationsKey = process.env.POLLINATIONS_API_KEY?.trim();

  if (provider === 'pollinations' || pollinationsKey) {
    try {
      const pollinationsModel = model === 'turbo' ? 'turbo' : model === 'flux-realism' ? 'flux-realism' : 'flux';
      const encodedPrompt = encodeURIComponent(cleanPrompt);
      const w = Math.min(safeWidth, 1280);
      const h = Math.min(safeHeight, 1280);
      const pollinationsUrl = pollinationsKey
        ? `https://gen.pollinations.ai/image/${encodedPrompt}?width=${w}&height=${h}&model=${pollinationsModel}&nologo=true&seed=${currentSeed}`
        : `https://image.pollinations.ai/prompt/${encodedPrompt}?width=${w}&height=${h}&model=${pollinationsModel}&nologo=true&seed=${currentSeed}`;

      const reqHeaders: Record<string, string> = {
        'Accept': 'image/jpeg, image/png, image/webp, */*',
        'User-Agent': 'BharatDesign/2.0',
      };
      if (pollinationsKey) {
        reqHeaders['Authorization'] = `Bearer ${pollinationsKey}`;
      }

      const controller = new AbortController();
      const timeout = setTimeout(() => controller.abort(), 25000);
      const response = await fetch(pollinationsUrl, { signal: controller.signal, headers: reqHeaders });
      clearTimeout(timeout);

      if (response.ok) {
        const contentType = response.headers.get('content-type') || '';
        if (contentType.startsWith('image/')) {
          const arrayBuffer = await response.arrayBuffer();
          if (arrayBuffer && arrayBuffer.byteLength >= 500) {
            return await sendProtectedImage({
              imageUrl: `data:${contentType};base64,${Buffer.from(arrayBuffer).toString('base64')}`,
              provider: pollinationsKey ? 'Pollinations.ai (FLUX.1)' : 'Pollinations.ai (Free Open-Source)',
              modelUsed: `FLUX.1 (${pollinationsModel})`,
              dimensions: { width: safeWidth, height: safeHeight },
              seed: currentSeed,
            });
          }
        }
      }
    } catch {
      // Fall through to AI Horde free community GPU
    }
  }

  // AI Horde 100% Free Community GPU (Zero Key & Zero Credits)
  let hordeW = 512;
  let hordeH = 512;
  if (safeWidth > safeHeight * 1.3) {
    hordeW = 512;
    hordeH = 320;
  } else if (safeHeight > safeWidth * 1.3) {
    hordeW = 320;
    hordeH = 512;
  } else if (safeWidth > safeHeight * 1.1) {
    hordeW = 512;
    hordeH = 384;
  } else if (safeHeight > safeWidth * 1.1) {
    hordeW = 384;
    hordeH = 512;
  }

  try {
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
      throw new Error(submitJson?.message || `AI Horde returned status ${submitRes.status}`);
    }

    const jobId = submitJson.id as string;
    let latestStatus: any = null;

    for (let i = 0; i < 7; i++) {
      await new Promise((r) => setTimeout(r, 2300));
      const stRes = await fetch(`https://stablehorde.net/api/v2/generate/status/${jobId}`, {
        headers: { 'Client-Agent': 'BharatDesign:2.0:https://mprdegine.pages.dev' },
      });
      if (!stRes.ok) continue;
      const stData: any = await stRes.json().catch(() => null);
      latestStatus = stData;
      if (stData?.faulted) throw new Error('Community GPU worker faulted.');

      const genImg: string | undefined = stData?.generations?.[0]?.img;
      if (stData?.done && genImg) {
        if (genImg.startsWith('http')) {
          const imgRes = await fetch(genImg);
          if (!imgRes.ok) throw new Error('Failed to fetch AI Horde image.');
          const imgBuf = await imgRes.arrayBuffer();
          const imgType = imgRes.headers.get('content-type') || 'image/webp';
          return await sendProtectedImage({
            imageUrl: `data:${imgType};base64,${Buffer.from(imgBuf).toString('base64')}`,
            provider: 'AI Horde Community (100% Free)',
            modelUsed: stData.generations[0].model || 'Community SDXL/SD',
            dimensions: { width: hordeW, height: hordeH },
            seed: currentSeed,
          });
        }
        return await sendProtectedImage({
          imageUrl: genImg.startsWith('data:') ? genImg : `data:image/webp;base64,${genImg}`,
          provider: 'AI Horde Community (100% Free)',
          modelUsed: stData.generations[0].model || 'Community SDXL/SD',
          dimensions: { width: hordeW, height: hordeH },
          seed: currentSeed,
        });
      }
    }

    return res.status(202).json({
      success: false,
      code: 'AI_HORDE_PENDING',
      pendingHordeId: jobId,
      queuePosition: latestStatus?.queue_position ?? 0,
      waitTime: latestStatus?.wait_time ?? 15,
      dimensions: { width: hordeW, height: hordeH },
      error: 'Community GPU is still rendering your image...',
    });
  } catch (error: any) {
    console.error('Free open-source generation error:', error?.message || error);
    return res.status(503).json({
      success: false,
      error: `Free image generation failed: ${error?.message || 'Server unreachable'}. All vector design, Bengali text editing, and logo features remain 100% operational without an AI API.`,
      code: 'SERVICE_UNAVAILABLE',
    });
  }
});

/**
 * Intelligent Trilingual (English / Hindi / Bengali) business copy assistant
 */
app.post('/api/suggest-copy', async (req, res) => {
  const authCheck = await verifyAuthenticatedApiUser(req.headers.authorization);
  if (!authCheck.ok) {
    return res.status(authCheck.status).json({
      success: false,
      code: authCheck.code,
      error: authCheck.error,
    });
  }
  const { businessType, language = 'en', festivalOrTopic = '' } = req.body;
  const targetLang: CopyLanguage =
    language === 'hi' ? 'hi' : language === 'bn' ? 'bn' : 'en';

  const langDesc =
    targetLang === 'hi'
      ? 'Hindi (Devanagari script - हिन्दी)'
      : targetLang === 'bn'
      ? 'Bengali (বাংলা लिपि)'
      : 'English';

  if (geminiAi) {
    try {
      const prompt = `You are an expert Indian graphic designer & copywriter specializing in ${langDesc} business branding for Bharat.
Topic / Business: ${businessType || 'General Retail & Service'}
Context/Festival: ${festivalOrTopic || 'General Promotion'}
Target Language: ${langDesc}

Generate a JSON object with ALL user-facing copy written naturally in ${langDesc}:
1. "businessName": An authentic Indian shop/business name in ${langDesc}
2. "headlineLocal": Catchy headline in ${langDesc} for banner/advertisement
3. "headlineEnglish": Complementary concise English title
4. "taglineLocal": 1-line subhead in ${langDesc}
5. "offerBadge": Eye-catching discount/offer text in ${langDesc}
6. "priceText": Price indicator in ${langDesc} using ₹ (e.g. Starting at ₹199 / शुरुआत ₹१९९ / শুরু ₹১৯৯)
7. "contactText": Indian phone and city format in ${langDesc} (e.g. "📞 +91 98300 12345 | 📍 City")
8. "suggestedTheme": Primary color scheme ("saffron-gold", "royal-bengal-red", "festive-marigold", "modern-indigo")
9. "imagePrompt": An English text-to-image prompt for open source image models to generate a clean aesthetic background without any text.

Return ONLY raw JSON, no markdown formatting.`;

      const response = await geminiAi.models.generateContent({
        model: 'gemini-3.8-flash',
        contents: prompt,
        config: {
          responseMimeType: 'application/json',
        },
      });

      const responseText = response.text || '{}';
      const parsed = JSON.parse(responseText);
      return res.json({
        success: true,
        suggestions: {
          ...parsed,
          headlineLocal: parsed.headlineLocal || parsed.headlineBengali || parsed.headlineEnglish,
          taglineLocal: parsed.taglineLocal || parsed.taglineBengali || '',
          headlineBengali: parsed.headlineLocal || parsed.headlineBengali || '',
          taglineBengali: parsed.taglineLocal || parsed.taglineBengali || '',
        },
      });
    } catch (err: any) {
      console.warn('Gemini copy generation failed, using curated trilingual fallback:', err?.message);
    }
  }

  // Fallback curated trilingual business presets (100% offline & free)
  return res.json({
    success: true,
    suggestions: getOfflineCopyPreset(businessType || '', targetLang),
  });
});

/**
 * AI-powered Custom Print Pattern & Motif Suggester (Gemini 4 Hydrogen)
 */
const ALLOWED_PRINT_PATTERNS = new Set([
  'mandala',
  'halftone',
  'waves',
  'grid',
  'stars',
  'diagonal',
  'none',
]);
const ALLOWED_PRINT_MOTIFS = new Set([
  'tiger',
  'lotus',
  'heart',
  'crown',
  'bolt',
  'shield',
  'sun',
  'mountain',
]);
const ALLOWED_PRINT_FRAMES = new Set(['crest', 'box', 'circle', 'arch', 'clean']);

app.post('/api/print-design-suggest', async (req, res) => {
  const authCheck = await verifyAuthenticatedApiUser(req.headers.authorization);
  if (!authCheck.ok) {
    return res.status(authCheck.status).json({
      success: false,
      code: authCheck.code,
      error: authCheck.error,
    });
  }

  if (!geminiAi) {
    return res.status(503).json({
      success: false,
      code: 'GEMINI_NOT_CONFIGURED',
      error: 'AI Print Design engine requires GEMINI_API_KEY configured on the server.',
    });
  }

  const body = (req.body || {}) as Record<string, unknown>;
  const productType =
    typeof body.productType === 'string' ? body.productType.trim().slice(0, 40) : 'tshirt';
  const productName =
    typeof body.productName === 'string' ? body.productName.trim().slice(0, 80) : 'Custom T-Shirt';
  const userText =
    typeof body.userText === 'string' && body.userText.trim()
      ? body.userText.trim().slice(0, 120)
      : 'MPR HUB';
  const colorName =
    typeof body.colorName === 'string' ? body.colorName.trim().slice(0, 50) : 'Classic';
  const colorIsDark = Boolean(body.colorIsDark);
  const side = body.side === 'back' ? 'back' : 'front';
  const language = body.language === 'hi' ? 'hi' : body.language === 'bn' ? 'bn' : 'en';

  const reasonLang =
    language === 'bn' ? 'Bengali' : language === 'hi' ? 'Hindi' : 'English';

  const productGuidance: Record<string, string> = {
    tshirt: 'wearable chest/back streetwear apparel composition, bold focal centerpiece',
    mug: '360-degree ceramic wrap-around coffee/tea gift composition, cozy aesthetic',
    phone_cover: 'vertical tall smartphone back case layout avoiding top-left camera cutout',
    hoodie: 'heavyweight fleece streetwear emblem with bold contrast and back statement energy',
    tote_bag: 'eco-canvas vertical tote bag illustration with editorial balance',
    cushion: 'square soft velvet pillow centerpiece for room decor or gifting',
    cap: 'compact crisp front-crown patch emblem suited for curved headwear',
  };

  const prompt = `You are a lead merch print art director for MPR Hub.
Target Item: ${productName} (type: "${productType}", surface: ${side} side, base color: "${colorName}", ${
    colorIsDark ? 'dark surface' : 'light surface'
  }).
Item Layout Note: ${productGuidance[productType] || 'balanced merch print graphic'}.
Customer Text / Concept: "${userText}"
Explanation Language for "reason": ${reasonLang}

Design 3 DISTINCT artistic print concepts tailored specifically to this item AND the customer's text.
Rules:
- Preserve or creatively adapt the customer's text inside "headline" (max 22 chars) so it stays authentic to what they typed (keep Bengali/Hindi script if provided).
- Pair each concept with the most fitting artistic background pattern ("pattern") and foreground emblem ("motif") for that product shape & mood:
  - "pattern" MUST be one of: "mandala", "halftone", "waves", "grid", "stars", "diagonal"
  - "motif" MUST be one of: "tiger", "lotus", "heart", "crown", "bolt", "shield", "sun", "mountain"
  - "frameStyle" MUST be one of: "crest", "box", "circle", "arch", "clean"
  - "paletteIndex" MUST be an integer from 0 to 7 (high-contrast against ${
    colorIsDark ? 'dark' : 'light'
  } material)
- Write "conceptTitle" (short name like "Bengal Mandala Wrap" or "Cyber Halftone Crest").
- Write "subline" (max 32 chars, crisp subtitle complementing the headline).
- Write "badgeText" (max 12 chars uppercase tag, e.g. "EDITION 26", "CUSTOM", "HERITAGE").
- Write "reason" (1 concise sentence in ${reasonLang} explaining why this background pattern and motif suit ${productName} + "${userText}").
- Write "artworkPrompt" (concise English illustration prompt for AI image rendering with no mockup background, reflecting the chosen pattern, motif, and text theme).`;

  try {
    const response = await geminiAi.models.generateContent({
      model: 'gemini-4-hydrogen',
      contents: prompt,
      config: {
        responseMimeType: 'application/json',
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            suggestions: {
              type: Type.ARRAY,
              items: {
                type: Type.OBJECT,
                properties: {
                  conceptTitle: { type: Type.STRING },
                  pattern: {
                    type: Type.STRING,
                    enum: ['mandala', 'halftone', 'waves', 'grid', 'stars', 'diagonal', 'none'],
                  },
                  motif: {
                    type: Type.STRING,
                    enum: ['tiger', 'lotus', 'heart', 'crown', 'bolt', 'shield', 'sun', 'mountain'],
                  },
                  frameStyle: {
                    type: Type.STRING,
                    enum: ['crest', 'box', 'circle', 'arch', 'clean'],
                  },
                  paletteIndex: { type: Type.INTEGER },
                  headline: { type: Type.STRING },
                  subline: { type: Type.STRING },
                  badgeText: { type: Type.STRING },
                  reason: { type: Type.STRING },
                  artworkPrompt: { type: Type.STRING },
                },
                required: [
                  'conceptTitle',
                  'pattern',
                  'motif',
                  'frameStyle',
                  'paletteIndex',
                  'headline',
                  'subline',
                  'badgeText',
                  'reason',
                  'artworkPrompt',
                ],
              },
            },
          },
          required: ['suggestions'],
        },
      },
    });

    const rawText = response.text || '{}';
    const parsed = JSON.parse(rawText) as { suggestions?: Array<Record<string, unknown>> };
    const list = Array.isArray(parsed?.suggestions) ? parsed.suggestions : [];
    if (list.length === 0) {
      return res.status(502).json({
        success: false,
        code: 'EMPTY_AI_RESPONSE',
        error: 'Gemini returned no print design suggestions. Please try again.',
      });
    }

    const suggestions = list.slice(0, 3).map((item) => ({
      conceptTitle: String(item.conceptTitle || 'Custom Artistic Print').slice(0, 60),
      pattern: ALLOWED_PRINT_PATTERNS.has(String(item.pattern)) ? String(item.pattern) : 'halftone',
      motif: ALLOWED_PRINT_MOTIFS.has(String(item.motif)) ? String(item.motif) : 'sun',
      frameStyle: ALLOWED_PRINT_FRAMES.has(String(item.frameStyle))
        ? String(item.frameStyle)
        : 'crest',
      paletteIndex: Math.abs(Math.round(Number(item.paletteIndex) || 0)) % 8,
      headline: String(item.headline || userText).slice(0, 22),
      subline: String(item.subline || 'MPR HUB CUSTOM').slice(0, 34),
      badgeText: String(item.badgeText || 'CUSTOM').slice(0, 14),
      reason: String(item.reason || '').slice(0, 220),
      artworkPrompt: String(item.artworkPrompt || userText).slice(0, 260),
    }));

    return res.json({
      success: true,
      model: 'gemini-4-hydrogen',
      suggestions,
    });
  } catch (err: any) {
    console.error('Gemini print-design-suggest failed:', err?.message || err);
    return res.status(502).json({
      success: false,
      code: 'GEMINI_UPSTREAM_ERROR',
      error: `AI print design suggestion failed: ${err?.message || 'Service temporarily unavailable'}`,
    });
  }
});

/**
 * AI-powered YouTube / Facebook / Reels Script, Story & Thumbnail Generator (Gemini 4 Hydrogen)
 */
app.post('/api/content-creator', async (req, res) => {
  const authCheck = await verifyAuthenticatedApiUser(req.headers.authorization);
  if (!authCheck.ok) {
    return res.status(authCheck.status).json({
      success: false,
      code: authCheck.code,
      error: authCheck.error,
    });
  }

  if (!geminiAi) {
    return res.status(503).json({
      success: false,
      code: 'GEMINI_NOT_CONFIGURED',
      error: 'Creator AI Studio requires GEMINI_API_KEY configured on the server.',
    });
  }

  const body = (req.body || {}) as Record<string, unknown>;
  const topic = typeof body.topic === 'string' ? body.topic.trim().slice(0, 300) : '';
  if (!topic) {
    return res.status(400).json({
      success: false,
      error: 'Please enter a video topic or story idea first.',
    });
  }

  const platformMap: Record<string, string> = {
    youtube_video: 'YouTube Long-Form Video (16:9 horizontal, strong intro hook, retention pacing)',
    youtube_shorts: 'YouTube Shorts (9:16 vertical, ultra-fast 3-sec hook, tight punchy pacing)',
    facebook_video: 'Facebook Watch / In-Stream Video (16:9 or 4:5, share-worthy emotional or informative hook)',
    facebook_reels: 'Facebook Reels (9:16 vertical, relatable mass-appeal storytelling & clear captions)',
    instagram_reels: 'Instagram Reels (9:16 vertical, crisp aesthetic pacing, save/share trigger)',
    story_series: 'Multi-Part Story / Episodic Reel Series (cliffhanger & narrative arc)',
  };

  const genreMap: Record<string, string> = {
    storytelling: 'Emotional, suspenseful, or moral narrative story',
    vlog_lifestyle: 'Relatable daily life / travel / food vlog narrative',
    tech_tutorial: 'Clear step-by-step tech review, gadget guide, or how-to explainer',
    motivational: 'Inspiring life lesson, mindset shift, or success story',
    news_explainer: 'Crisp trending news / fact-check / deep-dive explainer',
    comedy_skit: 'Funny relatable skit or witty commentary',
    business_promo: 'High-converting local business / product storytelling promo',
  };

  const platform =
    typeof body.platform === 'string' && platformMap[body.platform] ? body.platform : 'youtube_video';
  const genre =
    typeof body.genre === 'string' && genreMap[body.genre] ? body.genre : 'storytelling';
  const tone = typeof body.tone === 'string' ? body.tone.trim().slice(0, 40) : 'energetic';
  const duration = typeof body.duration === 'string' ? body.duration.trim().slice(0, 20) : '60s';
  const language = body.language === 'hi' ? 'hi' : body.language === 'bn' ? 'bn' : 'en';
  const targetAudience =
    typeof body.targetAudience === 'string' ? body.targetAudience.trim().slice(0, 120) : '';

  const langDesc =
    language === 'bn'
      ? 'Bengali (বাংলা লিপি — natural spoken West Bengal/Bangladesh creator style)'
      : language === 'hi'
      ? 'Hindi (हिन्दी देवनागरी — natural engaging Indian creator style)'
      : 'English (clear conversational creator style)';

  const sceneCountHint = duration === '30s' ? '4' : duration === '60s' ? '5' : duration === '3min' ? '6' : '7';

  const prompt = `You are an expert YouTube & Facebook viral content scriptwriter, story director, and high-CTR thumbnail strategist.

Target Platform: ${platformMap[platform]}
Content Genre / Style: ${genreMap[genre]}
Topic / Core Idea: "${topic}"
Tone: ${tone}
Target Duration: ${duration}
Output Language for Titles, Hook, Story, Script, Captions & Thumbnail Text: ${langDesc}
${targetAudience ? `Target Audience: ${targetAudience}` : ''}

Create a complete, production-ready Creator Pack:
1. "titleOptions": Exactly 3 scroll-stopping titles in the target language.
2. "hook": A punchy first 3-5 seconds opening line that stops viewers from scrolling.
3. "storySynopsis": A crisp 2-3 sentence story/narrative summary.
4. "scenes": ${sceneCountHint} sequential scenes with "sceneNumber" (integer starting at 1), "timestamp" (e.g. "0:00 - 0:08"), "visualCue" (what to film or show on screen), "narration" (exact spoken dialogue/voiceover in target language), and "onScreenText" (short bold caption overlay).
5. "fullNarrationScript": Clean, cohesive spoken voiceover script combining the hook, scenes, and CTA so a creator can read it or send it straight to Text-to-Audio voiceover.
6. "ctaLine": Engaging Subscribe / Follow / Comment call-to-action in target language.
7. "captionAndDescription": Ready-to-post YouTube description or Facebook post caption with hook & engagement question.
8. "hashtags": 8 to 10 relevant hashtags (each starting with #).
9. "thumbnailConcepts": Exactly 3 high-CTR thumbnail concepts:
   - "conceptName": Short style name (e.g. "Shock & Mystery", "Bold Proof", "Emotional Story")
   - "headlineText": Ultra-punchy 2 to 4 words max (in target language) for giant thumbnail typography
   - "subBadgeText": 1 to 2 words kicker badge (e.g. "WATCH NOW", "নতুন রহস্য", "সতর্কতা")
   - "cornerTag": Short tag like "EP 01", "FULL STORY", "100% REAL"
   - "visualPrompt": Detailed English prompt for an AI image generator to create the thumbnail background scene (dramatic lighting, expressive subject/environment, clean space for headline text, NO text inside the image)
   - "accentColor": High-contrast hex color like "#F59E0B", "#EF4444", "#10B981", "#38BDF8"
   - "bgGradient": CSS linear-gradient string like "linear-gradient(135deg, #0f172a 0%, #7f1d1d 55%, #b91c1c 100%)"`;

  try {
    const response = await geminiAi.models.generateContent({
      model: 'gemini-4-hydrogen',
      contents: prompt,
      config: {
        responseMimeType: 'application/json',
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            titleOptions: {
              type: Type.ARRAY,
              items: { type: Type.STRING },
            },
            hook: { type: Type.STRING },
            storySynopsis: { type: Type.STRING },
            scenes: {
              type: Type.ARRAY,
              items: {
                type: Type.OBJECT,
                properties: {
                  sceneNumber: { type: Type.INTEGER },
                  timestamp: { type: Type.STRING },
                  visualCue: { type: Type.STRING },
                  narration: { type: Type.STRING },
                  onScreenText: { type: Type.STRING },
                },
                required: ['sceneNumber', 'timestamp', 'visualCue', 'narration', 'onScreenText'],
              },
            },
            fullNarrationScript: { type: Type.STRING },
            ctaLine: { type: Type.STRING },
            captionAndDescription: { type: Type.STRING },
            hashtags: {
              type: Type.ARRAY,
              items: { type: Type.STRING },
            },
            thumbnailConcepts: {
              type: Type.ARRAY,
              items: {
                type: Type.OBJECT,
                properties: {
                  conceptName: { type: Type.STRING },
                  headlineText: { type: Type.STRING },
                  subBadgeText: { type: Type.STRING },
                  cornerTag: { type: Type.STRING },
                  visualPrompt: { type: Type.STRING },
                  accentColor: { type: Type.STRING },
                  bgGradient: { type: Type.STRING },
                },
                required: [
                  'conceptName',
                  'headlineText',
                  'subBadgeText',
                  'cornerTag',
                  'visualPrompt',
                  'accentColor',
                  'bgGradient',
                ],
              },
            },
          },
          required: [
            'titleOptions',
            'hook',
            'storySynopsis',
            'scenes',
            'fullNarrationScript',
            'ctaLine',
            'captionAndDescription',
            'hashtags',
            'thumbnailConcepts',
          ],
        },
      },
    });

    const rawText = response.text || '{}';
    const parsed = JSON.parse(rawText);
    if (!parsed || !Array.isArray(parsed.scenes) || parsed.scenes.length === 0) {
      return res.status(502).json({
        success: false,
        code: 'EMPTY_AI_RESPONSE',
        error: 'AI returned an empty script. Please try again with a clearer topic.',
      });
    }

    return res.json({
      success: true,
      model: 'gemini-4-hydrogen',
      bundle: parsed,
    });
  } catch (err: any) {
    console.error('Gemini content-creator failed:', err?.message || err);
    return res.status(502).json({
      success: false,
      code: 'GEMINI_UPSTREAM_ERROR',
      error: `AI content script failed: ${err?.message || 'Service temporarily unavailable'}`,
    });
  }
});

/**
 * Razorpay Subscription & Pro Membership API routes
 */
app.get('/api/razorpay/status', async (req, res) => {
  const verifyAuth = req.query.verify === '1';
  const result = await handleRazorpayStatus(process.env, { verifyAuth });
  return res.status(result.status).json(result.body);
});

app.post('/api/razorpay/create-checkout', async (req, res) => {
  const result = await handleCreateCheckout(req.body || {}, process.env);
  return res.status(result.status).json(result.body);
});

app.post('/api/razorpay/verify', async (req, res) => {
  const result = await handleVerifyPayment(req.body || {}, process.env);
  if (result.body?.code === 'PAYMENT_SIGNATURE_INVALID') {
    const ip = normalizeClientIp(req.headers['x-forwarded-for'] as string, req.socket.remoteAddress);
    registerIpStrike(ip, true);
    recordServerSecurityEvent({
      category: 'payment_tamper',
      severity: 'critical',
      title: 'Forged Razorpay Payment Signature Blocked',
      detail: 'Submitted payment verification signature failed HMAC verification.',
      ip,
      path: req.originalUrl,
      method: req.method,
      actorEmail: typeof req.body?.customerEmail === 'string' ? req.body.customerEmail : '',
      blocked: true,
    });
  }
  return res.status(result.status).json(result.body);
});

app.post('/api/razorpay/callback', async (req, res) => {
  const origin = `${req.protocol}://${req.get('host') || 'localhost:3000'}`;
  const merged = { ...(req.query || {}), ...(req.body || {}) };
  const { redirectUrl } = await handleRazorpayCallbackRedirect(merged, origin, process.env);
  return res.redirect(303, redirectUrl);
});

app.get('/api/razorpay/callback', async (req, res) => {
  const origin = `${req.protocol}://${req.get('host') || 'localhost:3000'}`;
  const { redirectUrl } = await handleRazorpayCallbackRedirect(
    (req.query || {}) as Record<string, unknown>,
    origin,
    process.env
  );
  return res.redirect(303, redirectUrl);
});

/**
 * Server-Side Media Watermarking (Sharp + FFmpeg) & Signed URL Vault (R2 / S3 / HMAC)
 */
app.post('/api/media/watermark-image', async (req, res) => {
  const authCheck = await verifyAuthenticatedApiUser(req.headers.authorization);
  if (!authCheck.ok || !authCheck.uid) {
    return res.status(authCheck.status).json({
      success: false,
      code: authCheck.code,
      error: authCheck.error,
    });
  }

  const parsed = dataUrlToBuffer(typeof req.body?.imageData === 'string' ? req.body.imageData : '');
  if (!parsed || parsed.buffer.length < 32) {
    return res.status(400).json({ success: false, error: 'Valid imageData base64 payload is required.' });
  }

  try {
    const format = req.body?.format === 'jpeg' ? 'jpeg' : req.body?.format === 'webp' ? 'webp' : 'png';
    const wm = await applySharpImageWatermark(parsed.buffer, {
      watermarkText: typeof req.body?.watermarkText === 'string' ? req.body.watermarkText : 'MPR Hub',
      format,
      subtleOnly: Boolean(req.body?.subtleOnly),
    });
    const signed = await protectAndSignGeneratedMedia({
      bytes: new Uint8Array(wm.buffer),
      mimeType: wm.mimeType,
      filename: typeof req.body?.filename === 'string' ? req.body.filename : `mpr-export.${format === 'jpeg' ? 'jpg' : format}`,
      ownerUid: authCheck.uid,
      env: process.env,
    });
    return res.json({
      success: true,
      imageUrl: `data:${wm.mimeType};base64,${wm.buffer.toString('base64')}`,
      signedUrl: signed.signedUrl,
      storageMode: signed.storageMode,
      expiresInSec: signed.expiresInSec,
      watermarkEngine: wm.engine,
    });
  } catch {
    return res.status(422).json({ success: false, error: 'Could not process image with Sharp watermark engine.' });
  }
});

app.post('/api/media/watermark-audio', async (req, res) => {
  const authCheck = await verifyAuthenticatedApiUser(req.headers.authorization);
  if (!authCheck.ok || !authCheck.uid) {
    return res.status(authCheck.status).json({
      success: false,
      code: authCheck.code,
      error: authCheck.error,
    });
  }

  const parsed = dataUrlToBuffer(typeof req.body?.audioData === 'string' ? req.body.audioData : '');
  if (!parsed || parsed.buffer.length < 128) {
    return res.status(400).json({ success: false, error: 'Valid audioData base64 payload is required.' });
  }

  const wm = await applyFfmpegAudioWatermark(parsed.buffer, {
    inputFormat: parsed.mimeType.includes('mpeg') ? 'mp3' : 'wav',
    audibleChime: req.body?.audibleChime !== false,
    creatorLabel: typeof req.body?.creatorLabel === 'string' ? req.body.creatorLabel : 'MPR Hub',
  });
  const signed = await protectAndSignGeneratedMedia({
    bytes: new Uint8Array(wm.buffer),
    mimeType: wm.mimeType,
    filename: typeof req.body?.filename === 'string' ? req.body.filename : 'mpr-audio-studio.wav',
    ownerUid: authCheck.uid,
    env: process.env,
  });

  return res.json({
    success: true,
    audioBase64: wm.buffer.toString('base64'),
    mimeType: wm.mimeType,
    watermarked: wm.watermarked,
    watermarkEngine: wm.engine,
    signedUrl: signed.signedUrl,
    storageMode: signed.storageMode,
    expiresInSec: signed.expiresInSec,
  });
});

app.post('/api/media/sign', async (req, res) => {
  const authCheck = await verifyAuthenticatedApiUser(req.headers.authorization);
  if (!authCheck.ok || !authCheck.uid) {
    return res.status(authCheck.status).json({
      success: false,
      code: authCheck.code,
      error: authCheck.error,
    });
  }

  const parsed = dataUrlToBuffer(typeof req.body?.data === 'string' ? req.body.data : '');
  if (!parsed || parsed.buffer.length < 16) {
    return res.status(400).json({ success: false, error: 'Valid media payload is required.' });
  }

  const mimeType = typeof req.body?.mimeType === 'string' ? req.body.mimeType : parsed.mimeType;
  const filename = typeof req.body?.filename === 'string' ? req.body.filename : 'mpr-file.bin';
  const signed = await protectAndSignGeneratedMedia({
    bytes: new Uint8Array(parsed.buffer),
    mimeType,
    filename,
    ownerUid: authCheck.uid,
    env: process.env,
  });

  return res.json({
    success: true,
    signedUrl: signed.signedUrl,
    storageMode: signed.storageMode,
    expiresInSec: signed.expiresInSec,
  });
});

app.get('/api/media/download', async (req, res) => {
  const ip = normalizeClientIp(
    (req.headers['cf-connecting-ip'] as string) || (req.headers['x-forwarded-for'] as string),
    req.socket.remoteAddress
  );
  const token = typeof req.query.token === 'string' ? req.query.token : '';
  const secret = resolveMediaSigningSecret(process.env);
  const verified = await verifySignedVaultDownloadToken(token, secret);

  if (!verified) {
    registerIpStrike(ip, false);
    recordServerSecurityEvent({
      category: 'tamper_attempt',
      severity: 'medium',
      title: 'Expired or Forged Signed Media Link Blocked',
      detail: 'Blocked unauthorized direct access attempt to signed media endpoint.',
      ip,
      path: req.originalUrl,
      method: req.method,
      blocked: true,
    });
    return res.status(403).json({
      success: false,
      code: 'SIGNED_URL_INVALID_OR_EXPIRED',
      error: 'This signed download link has expired or is invalid.',
    });
  }

  const entry = readVaultEntry(verified.assetId);
  if (!entry) {
    return res.status(404).json({
      success: false,
      code: 'MEDIA_EXPIRED',
      error: 'Protected file expired from server vault. Please export again.',
    });
  }

  res.setHeader('Content-Type', entry.mimeType);
  res.setHeader('Content-Disposition', `attachment; filename="${entry.filename}"`);
  res.setHeader('Cache-Control', 'private, no-store, max-age=0');
  res.setHeader('Referrer-Policy', 'no-referrer');
  return res.status(200).send(Buffer.from(entry.bytes));
});

/**
 * Security Shield Telemetry & Admin Intrusion Command Center API
 */
app.post('/api/security/report', (req, res) => {
  const ip = normalizeClientIp(req.headers['x-forwarded-for'] as string, req.socket.remoteAddress);
  const now = Date.now();
  const rEntry = reportRateCounts.get(ip);
  if (!rEntry || now > rEntry.resetTime) {
    reportRateCounts.set(ip, { count: 1, resetTime: now + RATE_LIMIT_WINDOW });
  } else if (rEntry.count >= MAX_SECURITY_REPORTS_PER_MINUTE) {
    return res.status(429).json({ success: false, error: 'Too many security reports.' });
  } else {
    rEntry.count += 1;
  }

  const body = (req.body || {}) as Record<string, unknown>;
  const allowedCategories = new Set([
    'permission_violation',
    'pin_bruteforce',
    'tamper_attempt',
    'xss_injection',
    'payment_tamper',
    'trial_tamper',
    'suspicious_activity',
  ]);
  const allowedSeverities = new Set(['low', 'medium', 'high', 'critical']);

  const category =
    typeof body.category === 'string' && allowedCategories.has(body.category)
      ? (body.category as any)
      : 'suspicious_activity';
  const severity =
    typeof body.severity === 'string' && allowedSeverities.has(body.severity)
      ? (body.severity as any)
      : 'medium';
  const title =
    typeof body.title === 'string' && body.title.trim().length >= 3
      ? body.title.trim().slice(0, 120)
      : 'Client Security Shield Alert';
  const detail =
    typeof body.detail === 'string' ? body.detail.trim().slice(0, 500) : '';
  const actorUid =
    typeof body.actorUid === 'string' ? body.actorUid.trim().slice(0, 128) : '';
  const actorEmail =
    typeof body.actorEmail === 'string' ? body.actorEmail.trim().slice(0, 150) : '';

  const recorded = recordServerSecurityEvent({
    category,
    severity,
    title,
    detail,
    ip,
    path: typeof body.path === 'string' ? body.path.slice(0, 120) : '/',
    method: 'CLIENT',
    actorUid,
    actorEmail,
    blocked: Boolean(body.blocked ?? true),
  });

  return res.status(201).json({ success: true, eventId: recorded.id });
});

app.get('/api/security/events', async (req, res) => {
  const authCheck = await verifyAdminAuthorizationHeader(req.headers.authorization);
  if (!authCheck.ok) {
    const ip = normalizeClientIp(req.headers['x-forwarded-for'] as string, req.socket.remoteAddress);
    registerIpStrike(ip, true);
    recordServerSecurityEvent({
      category: 'permission_violation',
      severity: 'critical',
      title: 'Unauthorized Admin Security Feed Access Blocked',
      detail: authCheck.error || 'Non-admin attempted to read /api/security/events',
      ip,
      path: req.originalUrl,
      method: req.method,
      blocked: true,
    });
    return res.status(403).json({
      success: false,
      code: 'ADMIN_AUTH_REQUIRED',
      error: authCheck.error || 'Administrator privileges required.',
    });
  }

  const turnstile = resolveTurnstileConfig(process.env);
  const storageCfg = resolveSignedStorageConfig(process.env);
  const watermarkEngines = await probeMediaWatermarkCapabilities();

  return res.json({
    success: true,
    events: listServerSecurityEvents(),
    blockedIps: getBlockedIpsSummary(),
    securityStack: {
      wafAndRateLimit: true,
      turnstileEnabled: turnstile.enabled,
      firebaseAuthEnforced: true,
      signedStorageMode: storageCfg.mode,
      signedStorageExternal: storageCfg.configuredExternal,
      jsObfuscatorEnabled: true,
      watermarkEngines,
    },
  });
});

app.post('/api/security/events/action', async (req, res) => {
  const authCheck = await verifyAdminAuthorizationHeader(req.headers.authorization);
  if (!authCheck.ok) {
    return res.status(403).json({
      success: false,
      code: 'ADMIN_AUTH_REQUIRED',
      error: authCheck.error || 'Administrator privileges required.',
    });
  }

  const action = typeof req.body?.action === 'string' ? req.body.action.trim() : '';
  const targetId = typeof req.body?.targetId === 'string' ? req.body.targetId.trim() : undefined;
  const result = applyServerSecurityAction(action, targetId);
  return res.status(result.ok ? 200 : 400).json({
    success: result.ok,
    message: result.message,
    events: listServerSecurityEvents(),
    blockedIps: getBlockedIpsSummary(),
  });
});

function resolveRequestOrigin(req: express.Request): string {
  const envUrl = process.env.APP_URL?.trim();
  if (envUrl) return envUrl.replace(/\/+$/, '');
  const protoHeader = (req.headers['x-forwarded-proto'] as string)?.split(',')[0]?.trim();
  const proto = protoHeader || req.protocol || 'https';
  const host =
    (req.headers['x-forwarded-host'] as string)?.split(',')[0]?.trim() ||
    req.get('host') ||
    'localhost:3000';
  return `${proto}://${host}`.replace(/\/+$/, '');
}

app.get('/robots.txt', (req, res) => {
  const origin = resolveRequestOrigin(req);
  res.setHeader('Content-Type', 'text/plain; charset=utf-8');
  res.setHeader('Cache-Control', 'public, max-age=3600');
  return res.status(200).send(
    `User-agent: *\nAllow: /\nDisallow: /api/\n\nSitemap: ${origin}/sitemap.xml\n`
  );
});

app.get('/sitemap.xml', (req, res) => {
  const origin = resolveRequestOrigin(req);
  const lastmod = new Date().toISOString().split('T')[0];
  res.setHeader('Content-Type', 'application/xml; charset=utf-8');
  res.setHeader('Cache-Control', 'public, max-age=3600');
  return res.status(200).send(
    `<?xml version="1.0" encoding="UTF-8"?>\n` +
      `<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n` +
      `  <url>\n` +
      `    <loc>${origin}/</loc>\n` +
      `    <lastmod>${lastmod}</lastmod>\n` +
      `    <changefreq>weekly</changefreq>\n` +
      `    <priority>1.0</priority>\n` +
      `  </url>\n` +
      `</urlset>\n`
  );
});

async function startServer() {
  const httpServer = http.createServer(app);

  if (process.env.NODE_ENV !== 'production') {
    const vitePromise = createViteServer({
      server: {
        middlewareMode: true,
        ws: { server: httpServer },
        allowedHosts: true,
        hmr: process.env.DISABLE_HMR === 'true' ? false : { server: httpServer },
      },
      appType: 'spa',
    });

    app.use((req, res, next) => {
      vitePromise
        .then((vite) => vite.middlewares(req, res, next))
        .catch(next);
    });

    httpServer.listen(PORT, '0.0.0.0', () => {
      console.log(`MPR Hub server listening on http://0.0.0.0:${PORT}`);
    });

    await vitePromise;
  } else {
    app.use(express.static(path.resolve(__dirname, 'dist')));
    app.get('*', (_req, res) => {
      res.sendFile(path.resolve(__dirname, 'dist', 'index.html'));
    });

    httpServer.listen(PORT, '0.0.0.0', () => {
      console.log(`MPR Hub server listening on http://0.0.0.0:${PORT}`);
    });
  }
}

startServer().catch((err) => {
  console.error('Fatal server start error:', err);
  process.exit(1);
});
