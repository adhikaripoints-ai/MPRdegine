import { CloudflarePagesContext, jsonResponse } from './_types';
import { resolveTurnstileConfig } from '../../shared/turnstile';
import { resolveSignedStorageConfig } from '../../shared/signedStorage';

export const onRequestGet = async ({ env }: CloudflarePagesContext) => {
  const turnstile = resolveTurnstileConfig(env as Record<string, unknown>);
  const storageCfg = resolveSignedStorageConfig(env as Record<string, unknown>);

  return jsonResponse({
    status: 'ok',
    turnstile,
    securityStack: {
      wafAndRateLimit: true,
      turnstileEnabled: turnstile.enabled,
      firebaseAuthEnforced: true,
      signedStorageMode: storageCfg.mode,
      signedStorageExternal: storageCfg.configuredExternal,
      jsObfuscatorEnabled: true,
      watermarkEngines: {
        sharpReady: false,
        ffmpegReady: false,
      },
    },
    providers: {
      cloudflareAi: {
        name: 'Cloudflare Workers AI (FLUX.1 Schnell)',
        configured: Boolean(env.AI && typeof env.AI.run === 'function'),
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
        hasKey: Boolean(env.POLLINATIONS_API_KEY && env.POLLINATIONS_API_KEY.trim().length > 5),
        free: true,
        requiresKey: false,
      },
      openai: {
        name: 'OpenAI DALL-E-3',
        configured: Boolean(env.OPENAI_API_KEY && env.OPENAI_API_KEY.trim().length > 10),
        free: false,
        requiresKey: true,
      },
      huggingface: {
        name: 'Hugging Face Inference (FLUX.1-schnell)',
        configured: Boolean(
          (env.HF_TOKEN && env.HF_TOKEN.trim().length > 5) ||
          (env.HUGGINGFACE_API_KEY && env.HUGGINGFACE_API_KEY.trim().length > 5)
        ),
        free: false,
        requiresKey: true,
      },
    },
    geminiAssistant: Boolean(env.GEMINI_API_KEY && env.GEMINI_API_KEY.trim().length > 5),
  });
};
