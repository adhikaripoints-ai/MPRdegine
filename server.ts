import express from 'express';
import path from 'path';
import { fileURLToPath } from 'url';
import dotenv from 'dotenv';
import { createServer as createViteServer } from 'vite';
import { GoogleGenAI } from '@google/genai';
import { getOfflineCopyPreset, CopyLanguage } from './shared/copyPresets';
import {
  handleRazorpayStatus,
  handleCreateCheckout,
  handleVerifyPayment,
  handleRazorpayCallbackRedirect,
} from './shared/razorpayHandlers';

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
const PORT = process.env.PORT ? parseInt(process.env.PORT, 10) : 3000;

app.use(express.json({ limit: '30mb' }));
app.use(express.urlencoded({ extended: true, limit: '2mb' }));

// Simple in-memory rate limiter per IP (prevents abuse)
const requestCounts = new Map<string, { count: number; resetTime: number }>();
const RATE_LIMIT_WINDOW = 60 * 1000; // 1 minute
const MAX_REQUESTS_PER_MINUTE = 25;

app.use('/api/', (req, res, next) => {
  const ip = (req.headers['x-forwarded-for'] as string) || req.socket.remoteAddress || 'unknown';
  const now = Date.now();
  const entry = requestCounts.get(ip);

  if (!entry || now > entry.resetTime) {
    requestCounts.set(ip, { count: 1, resetTime: now + RATE_LIMIT_WINDOW });
    return next();
  }

  if (entry.count >= MAX_REQUESTS_PER_MINUTE) {
    return res.status(429).json({
      success: false,
      error: 'Rate limit exceeded: Please wait a moment before sending more requests.',
      code: 'RATE_LIMIT_EXCEEDED',
    });
  }

  entry.count += 1;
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

// Config endpoint: returns provider configuration status WITHOUT leaking secrets
app.get('/api/config', (_req, res) => {
  res.json({
    status: 'ok',
    providers: {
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

/**
 * Universal Multi-Provider Image Generation API:
 * Supports:
 *  1. 'pollinations' (Default, free open-source FLUX.1 & SDXL)
 *  2. 'openai' (DALL-E-3 via OPENAI_API_KEY)
 *  3. 'huggingface' (FLUX.1 via HF_TOKEN)
 *  4. 'auto' (Chooses best available configured provider, falling back to free Pollinations)
 */
app.post('/api/generate-image', async (req, res) => {
  const {
    prompt,
    width = 1024,
    height = 1024,
    provider = 'auto', // 'auto' | 'pollinations' | 'openai' | 'huggingface'
    model = 'flux', // 'flux' | 'flux-realism' | 'turbo' | 'dall-e-3'
    seed,
  } = req.body;

  if (!prompt || typeof prompt !== 'string' || prompt.trim().length === 0) {
    return res.status(400).json({
      success: false,
      error: 'Please provide a valid prompt for image generation.',
    });
  }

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

      return res.json({
        success: true,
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

    try {
      const hfModel = 'black-forest-labs/FLUX.1-schnell';
      const controller = new AbortController();
      const timeout = setTimeout(() => controller.abort(), 45000);

      const response = await fetch(`https://router.huggingface.co/hf-inference/models/${hfModel}`, {
        method: 'POST',
        signal: controller.signal,
        headers: {
          'Authorization': `Bearer ${hfToken}`,
          'Content-Type': 'application/json',
          'Accept': 'image/jpeg, image/png',
        },
        body: JSON.stringify({
          inputs: cleanPrompt,
          parameters: {
            width: Math.min(safeWidth, 1024),
            height: Math.min(safeHeight, 1024),
            seed: currentSeed,
          },
        }),
      });

      clearTimeout(timeout);

      if (response.status === 401 || response.status === 403) {
        const errJson = await response.json().catch(() => null);
        return res.status(response.status).json({
          success: false,
          error: `Hugging Face Authentication Failed (HTTP ${response.status}): ${
            errJson?.error || 'Invalid or unauthorized HF_TOKEN'
          }.`,
          code: 'HF_AUTH_FAILED',
        });
      }

      if (!response.ok) {
        const errJson = await response.json().catch(() => null);
        throw new Error(errJson?.error || `Hugging Face returned status ${response.status}`);
      }

      const arrayBuffer = await response.arrayBuffer();
      const contentType = response.headers.get('content-type') || 'image/jpeg';
      const base64Data = Buffer.from(arrayBuffer).toString('base64');

      return res.json({
        success: true,
        imageUrl: `data:${contentType};base64,${base64Data}`,
        provider: 'Hugging Face',
        modelUsed: hfModel,
        dimensions: { width: safeWidth, height: safeHeight },
        seed: currentSeed,
      });
    } catch (err: any) {
      console.error('Hugging Face generation error:', err);
      return res.status(502).json({
        success: false,
        error: `Hugging Face inference failed: ${err.message}. Switch to the Free Open-Source provider (FLUX.1) or use curated templates.`,
        code: 'HF_GENERATION_FAILED',
      });
    }
  }

  // 3. FREE OPEN-SOURCE PROVIDER (Pollinations.ai / FLUX.1 & SDXL)
  // Default and 'auto' fallback path
  const pollinationsKey = process.env.POLLINATIONS_API_KEY?.trim();
  const hfTokenFallback = (process.env.HF_TOKEN || process.env.HUGGINGFACE_API_KEY)?.trim();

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
    const timeout = setTimeout(() => controller.abort(), 40000);

    const response = await fetch(pollinationsUrl, {
      signal: controller.signal,
      headers: reqHeaders,
    });

    clearTimeout(timeout);

    if (response.status === 402 || response.status === 401 || response.status === 403) {
      if (hfTokenFallback) {
        try {
          const hfRes = await fetch('https://router.huggingface.co/hf-inference/models/black-forest-labs/FLUX.1-schnell', {
            method: 'POST',
            headers: {
              'Authorization': `Bearer ${hfTokenFallback}`,
              'Content-Type': 'application/json',
              'Accept': 'image/jpeg, image/png',
            },
            body: JSON.stringify({
              inputs: cleanPrompt,
              parameters: { width: Math.min(safeWidth, 1024), height: Math.min(safeHeight, 1024), seed: currentSeed },
            }),
          });
          if (hfRes.ok) {
            const hfBuf = await hfRes.arrayBuffer();
            const hfType = hfRes.headers.get('content-type') || 'image/jpeg';
            return res.json({
              success: true,
              imageUrl: `data:${hfType};base64,${Buffer.from(hfBuf).toString('base64')}`,
              provider: 'Hugging Face (Auto-Fallback)',
              modelUsed: 'black-forest-labs/FLUX.1-schnell',
              dimensions: { width: safeWidth, height: safeHeight },
              seed: currentSeed,
            });
          }
        } catch {
          // continue to 402 error message
        }
      }
      return res.status(402).json({
        success: false,
        error:
          'Pollinations blocked anonymous cloud requests (HTTP 402: Payment Required). Add a FREE HF_TOKEN (huggingface.co/settings/tokens) or FREE POLLINATIONS_API_KEY (enter.pollinations.ai) in Environment Secrets.',
        code: 'POLLINATIONS_PAYMENT_REQUIRED',
      });
    }

    if (!response.ok) {
      throw new Error(`Open-source provider returned status ${response.status}: ${response.statusText}`);
    }

    const contentType = response.headers.get('content-type') || '';
    if (!contentType.startsWith('image/')) {
      throw new Error(`Unexpected non-image response type: ${contentType}`);
    }

    const arrayBuffer = await response.arrayBuffer();
    if (!arrayBuffer || arrayBuffer.byteLength < 500) {
      throw new Error('Image response payload was empty or incomplete.');
    }

    const base64Data = Buffer.from(arrayBuffer).toString('base64');
    const dataUrl = `data:${contentType};base64,${base64Data}`;

    return res.json({
      success: true,
      imageUrl: dataUrl,
      provider: pollinationsKey ? 'Pollinations.ai (FLUX.1)' : 'Pollinations.ai (Free Open-Source)',
      modelUsed: `FLUX.1 (${pollinationsModel})`,
      dimensions: { width: safeWidth, height: safeHeight },
      seed: currentSeed,
    });
  } catch (error: any) {
    console.error('Free open-source generation error:', error?.message || error);
    const isTimeout = error?.name === 'AbortError';

    // Never return fake results on failure. Provide an honest, clear diagnostic.
    return res.status(503).json({
      success: false,
      error: isTimeout
        ? 'The free open-source image model timed out after 40 seconds. The server might be experiencing heavy traffic. You can try again or use our pre-built Bharat templates and custom gradients.'
        : `Free image generation failed: ${error?.message || 'Server unreachable'}. All vector design, Bengali text editing, and logo features remain 100% operational without an AI API.`,
      code: isTimeout ? 'TIMEOUT' : 'SERVICE_UNAVAILABLE',
    });
  }
});

/**
 * Intelligent Trilingual (English / Hindi / Bengali) business copy assistant
 */
app.post('/api/suggest-copy', async (req, res) => {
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

async function startServer() {
  if (process.env.NODE_ENV !== 'production') {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    app.use(express.static(path.resolve(__dirname, 'dist')));
    app.get('*', (_req, res) => {
      res.sendFile(path.resolve(__dirname, 'dist', 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Bharat Design server listening on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Fatal server start error:', err);
  process.exit(1);
});
