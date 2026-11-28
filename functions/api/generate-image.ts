import { CloudflarePagesContext, jsonResponse, arrayBufferToBase64 } from './_types';
import { verifyAuthenticatedApiUser } from '../../shared/securityGuard';

interface GenerateImageBody {
  prompt?: string;
  width?: number;
  height?: number;
  provider?: 'auto' | 'free' | 'cloudflare' | 'aihorde' | 'pollinations' | 'openai' | 'huggingface';
  model?: string;
  seed?: number;
}

export const onRequestPost = async ({ request, env }: CloudflarePagesContext) => {
  const authCheck = await verifyAuthenticatedApiUser(request.headers.get('authorization'));
  if (!authCheck.ok) {
    return jsonResponse(
      { success: false, code: authCheck.code, error: authCheck.error },
      authCheck.status
    );
  }

  let body: GenerateImageBody = {};
  try {
    body = await request.json();
  } catch {
    return jsonResponse({ success: false, error: 'Invalid JSON request body.' }, 400);
  }

  const {
    prompt,
    width = 1024,
    height = 1024,
    provider = 'auto',
    model = 'flux',
    seed,
  } = body;

  if (!prompt || typeof prompt !== 'string' || prompt.trim().length === 0) {
    return jsonResponse(
      { success: false, error: 'Please provide a valid prompt for image generation.' },
      400
    );
  }

  const cleanPrompt = prompt.trim();
  const currentSeed = seed || Math.floor(Math.random() * 1000000);
  const safeWidth = Math.min(Math.max(Math.round(width), 256), 1792);
  const safeHeight = Math.min(Math.max(Math.round(height), 256), 1792);

  // Helper: Run Hugging Face Inference Providers Router (fal-ai -> z-image-turbo -> fast-sdxl -> hf-inference)
  const runHuggingFace = async (): Promise<Response> => {
    const hfToken = (env.HF_TOKEN || env.HUGGINGFACE_API_KEY)?.trim();
    if (!hfToken) {
      return jsonResponse(
        {
          success: false,
          error:
            'Hugging Face Token is not configured on Cloudflare Pages. Add HF_TOKEN in Environment variables, or switch provider.',
          code: 'HF_TOKEN_MISSING',
        },
        400
      );
    }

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
            Authorization: `Bearer ${hfToken}`,
            'Content-Type': 'application/json',
            Accept: 'image/jpeg, image/png, application/json',
          },
          body: JSON.stringify(bodyPayload),
        });

        clearTimeout(timeout);

        if (response.status === 401) {
          const errJson: any = await response.json().catch(() => null);
          return jsonResponse(
            {
              success: false,
              error: `Hugging Face Authentication Failed (HTTP 401): ${
                errJson?.error || 'Invalid HF_TOKEN. Please verify your token in Cloudflare Variables.'
              }`,
              code: 'HF_AUTH_FAILED',
            },
            401
          );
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
          // Try next active provider/model in waterfall
          continue;
        }

        const contentType = response.headers.get('content-type') || '';

        if (contentType.includes('application/json')) {
          const json: any = await response.json().catch(() => null);
          const remoteUrl: string | undefined =
            json?.images?.[0]?.url || json?.image?.url || json?.url;

          if (remoteUrl && remoteUrl.startsWith('data:')) {
            return jsonResponse({
              success: true,
              imageUrl: remoteUrl,
              provider: 'Hugging Face Router',
              modelUsed: candidate.label,
              dimensions: { width: safeWidth, height: safeHeight },
              seed: currentSeed,
            });
          }

          if (remoteUrl && remoteUrl.startsWith('http')) {
            const imgRes = await fetch(remoteUrl);
            if (!imgRes.ok) {
              throw new Error(`Failed to fetch generated image asset (${imgRes.status})`);
            }
            const imgBuf = await imgRes.arrayBuffer();
            const imgType = imgRes.headers.get('content-type') || 'image/jpeg';
            return jsonResponse({
              success: true,
              imageUrl: `data:${imgType};base64,${arrayBufferToBase64(imgBuf)}`,
              provider: 'Hugging Face Router',
              modelUsed: candidate.label,
              dimensions: { width: safeWidth, height: safeHeight },
              seed: currentSeed,
            });
          }

          throw new Error(json?.error || 'Hugging Face JSON response did not include an image.');
        }

        const arrayBuffer = await response.arrayBuffer();
        if (!arrayBuffer || arrayBuffer.byteLength < 500) {
          throw new Error('Hugging Face returned an empty image payload.');
        }
        const imgType = contentType.startsWith('image/') ? contentType : 'image/jpeg';

        return jsonResponse({
          success: true,
          imageUrl: `data:${imgType};base64,${arrayBufferToBase64(arrayBuffer)}`,
          provider: 'Hugging Face Router',
          modelUsed: candidate.label,
          dimensions: { width: safeWidth, height: safeHeight },
          seed: currentSeed,
        });
      } catch (err: any) {
        lastError = err?.message || 'Unknown error';
        continue;
      }
    }

    return jsonResponse(
      {
        success: false,
        error:
          lastStatus === 403
            ? `Hugging Face Permission Error (403): ${lastError}. Make sure your HF_TOKEN has the "Inference" preset ("Make calls to Inference Providers") enabled.`
            : `Hugging Face inference failed: ${lastError}`,
        code: lastStatus === 403 ? 'HF_AUTH_FAILED' : 'HF_GENERATION_FAILED',
      },
      lastStatus === 403 ? 403 : 502
    );
  };

  // Helper: Run OpenAI DALL-E-3
  const runOpenAI = async (): Promise<Response> => {
    const openaiKey = env.OPENAI_API_KEY?.trim();
    if (!openaiKey) {
      return jsonResponse(
        {
          success: false,
          error:
            'OpenAI API Key is not configured on Cloudflare Pages. Add OPENAI_API_KEY in Settings -> Environment variables.',
          code: 'OPENAI_KEY_MISSING',
        },
        400
      );
    }

    try {
      let openAiSize: '1024x1024' | '1024x1792' | '1792x1024' = '1024x1024';
      if (safeHeight > safeWidth * 1.3) {
        openAiSize = '1024x1792';
      } else if (safeWidth > safeHeight * 1.3) {
        openAiSize = '1792x1024';
      }

      const controller = new AbortController();
      const timeout = setTimeout(() => controller.abort(), 45000);

      const response = await fetch('https://api.openai.com/v1/images/generations', {
        method: 'POST',
        signal: controller.signal,
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${openaiKey}`,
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

      if (response.status === 401) {
        const errorJson: any = await response.json().catch(() => null);
        return jsonResponse(
          {
            success: false,
            error: `OpenAI Authentication Failed (HTTP 401): ${
              errorJson?.error?.message ||
              'The OPENAI_API_KEY provided is invalid, expired, or has insufficient quota.'
            }`,
            code: 'OPENAI_AUTH_FAILED',
          },
          401
        );
      }

      if (!response.ok) {
        const errorJson: any = await response.json().catch(() => null);
        throw new Error(
          errorJson?.error?.message || `OpenAI returned status ${response.status}: ${response.statusText}`
        );
      }

      const data: any = await response.json();
      const b64 = data?.data?.[0]?.b64_json;
      if (!b64) {
        throw new Error('OpenAI response did not contain image data.');
      }

      return jsonResponse({
        success: true,
        imageUrl: `data:image/png;base64,${b64}`,
        provider: 'OpenAI',
        modelUsed: model === 'dall-e-2' ? 'dall-e-2' : 'dall-e-3',
        dimensions: { width: safeWidth, height: safeHeight },
        seed: currentSeed,
      });
    } catch (err: any) {
      return jsonResponse(
        {
          success: false,
          error: `OpenAI image generation failed: ${err?.message || 'Unknown error'}.`,
          code: 'OPENAI_GENERATION_FAILED',
        },
        502
      );
    }
  };

  // Helper: Run Cloudflare Workers AI (@cf/black-forest-labs/flux-1-schnell - 10,000 free Neurons/day)
  const runCloudflareWorkersAi = async (): Promise<Response | null> => {
    if (!env.AI || typeof env.AI.run !== 'function') return null;
    try {
      const result = await env.AI.run('@cf/black-forest-labs/flux-1-schnell', {
        prompt: cleanPrompt,
        steps: 4,
      });

      if (result && typeof result === 'object' && 'image' in result && typeof result.image === 'string') {
        const b64 = result.image.startsWith('data:')
          ? result.image
          : `data:image/jpeg;base64,${result.image}`;
        return jsonResponse({
          success: true,
          imageUrl: b64,
          provider: 'Cloudflare Workers AI (Free)',
          modelUsed: '@cf/black-forest-labs/flux-1-schnell',
          dimensions: { width: safeWidth, height: safeHeight },
          seed: currentSeed,
        });
      }

      if (result instanceof ArrayBuffer || result instanceof Uint8Array) {
        const buf =
          result instanceof Uint8Array
            ? result.buffer.slice(result.byteOffset, result.byteOffset + result.byteLength)
            : result;
        return jsonResponse({
          success: true,
          imageUrl: `data:image/png;base64,${arrayBufferToBase64(buf)}`,
          provider: 'Cloudflare Workers AI (Free)',
          modelUsed: '@cf/black-forest-labs/flux-1-schnell',
          dimensions: { width: safeWidth, height: safeHeight },
          seed: currentSeed,
        });
      }

      if (result && typeof (result as ReadableStream).getReader === 'function') {
        const buf = await new Response(result as ReadableStream).arrayBuffer();
        return jsonResponse({
          success: true,
          imageUrl: `data:image/png;base64,${arrayBufferToBase64(buf)}`,
          provider: 'Cloudflare Workers AI (Free)',
          modelUsed: '@cf/black-forest-labs/flux-1-schnell',
          dimensions: { width: safeWidth, height: safeHeight },
          seed: currentSeed,
        });
      }
      return null;
    } catch {
      return null;
    }
  };

  // Helper: Run AI Horde (100% Free Community GPU, Zero Key & Zero Credit Card Required)
  const runAiHorde = async (): Promise<Response> => {
    // Keep pixel area within anonymous 512x512 limit, multiples of 64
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
          'Client-Agent': 'MPRStudio:2.0:https://mprdegine.pages.dev',
        },
        body: JSON.stringify({
          prompt: cleanPrompt,
          params: {
            width: hordeW,
            height: hordeH,
            steps: 20,
            n: 1,
            sampler_name: 'k_euler_a',
          },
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

      // Poll up to 7 times (~16s) server-side; if still queued, hand off jobId to browser polling
      for (let i = 0; i < 7; i++) {
        await new Promise((r) => setTimeout(r, 2300));
        const stRes = await fetch(`https://stablehorde.net/api/v2/generate/status/${jobId}`, {
          headers: { 'Client-Agent': 'MPRStudio:2.0:https://mprdegine.pages.dev' },
        });
        if (!stRes.ok) continue;
        const stData: any = await stRes.json().catch(() => null);
        latestStatus = stData;

        if (stData?.faulted) {
          throw new Error('Community GPU worker faulted while generating image.');
        }

        const genImg: string | undefined = stData?.generations?.[0]?.img;
        if (stData?.done && genImg) {
          if (genImg.startsWith('http')) {
            const imgRes = await fetch(genImg);
            if (!imgRes.ok) throw new Error('Failed to download AI Horde image.');
            const imgBuf = await imgRes.arrayBuffer();
            const imgType = imgRes.headers.get('content-type') || 'image/webp';
            return jsonResponse({
              success: true,
              imageUrl: `data:${imgType};base64,${arrayBufferToBase64(imgBuf)}`,
              provider: 'AI Horde Community (100% Free)',
              modelUsed: stData.generations[0].model || 'Community SDXL/SD',
              dimensions: { width: hordeW, height: hordeH },
              seed: currentSeed,
            });
          }
          const dataUrl = genImg.startsWith('data:') ? genImg : `data:image/webp;base64,${genImg}`;
          return jsonResponse({
            success: true,
            imageUrl: dataUrl,
            provider: 'AI Horde Community (100% Free)',
            modelUsed: stData.generations[0].model || 'Community SDXL/SD',
            dimensions: { width: hordeW, height: hordeH },
            seed: currentSeed,
          });
        }
      }

      // Still queued/processing: let browser continue polling the free CORS-enabled AI Horde status endpoint
      return jsonResponse(
        {
          success: false,
          code: 'AI_HORDE_PENDING',
          pendingHordeId: jobId,
          queuePosition: latestStatus?.queue_position ?? 0,
          waitTime: latestStatus?.wait_time ?? 15,
          dimensions: { width: hordeW, height: hordeH },
          error: 'Community GPU is still rendering your image...',
        },
        202
      );
    } catch (err: any) {
      return jsonResponse(
        {
          success: false,
          error: `Free Community AI failed: ${err?.message || 'Service busy'}. Try again in a few seconds.`,
          code: 'AI_HORDE_FAILED',
        },
        503
      );
    }
  };

  // Explicit provider routing
  if (provider === 'openai') {
    return runOpenAI();
  }
  if (provider === 'huggingface') {
    return runHuggingFace();
  }
  if (provider === 'cloudflare') {
    const cfRes = await runCloudflareWorkersAi();
    if (cfRes) return cfRes;
    return runAiHorde();
  }
  if (provider === 'aihorde') {
    return runAiHorde();
  }

  const pollinationsKey = env.POLLINATIONS_API_KEY?.trim();

  // For 'auto' / 'free' mode:
  // 1. Try Cloudflare Workers AI (if bound - instant & 10k neurons/day free!)
  if (provider === 'auto' || provider === 'free') {
    const cfRes = await runCloudflareWorkersAi();
    if (cfRes) return cfRes;
  }

  // 2. Try Pollinations if explicitly selected OR if POLLINATIONS_API_KEY is set
  if (provider === 'pollinations' || pollinationsKey) {
    try {
      const pollinationsModel =
        model === 'turbo' ? 'turbo' : model === 'flux-realism' ? 'flux-realism' : 'flux';
      const encodedPrompt = encodeURIComponent(cleanPrompt);
      const w = Math.min(safeWidth, 1280);
      const h = Math.min(safeHeight, 1280);

      const pollinationsUrl = pollinationsKey
        ? `https://gen.pollinations.ai/image/${encodedPrompt}?width=${w}&height=${h}&model=${pollinationsModel}&nologo=true&seed=${currentSeed}`
        : `https://image.pollinations.ai/prompt/${encodedPrompt}?width=${w}&height=${h}&model=${pollinationsModel}&nologo=true&seed=${currentSeed}`;

      const headers: Record<string, string> = {
        Accept: 'image/jpeg, image/png, image/webp, */*',
        'User-Agent': 'MPRStudio/2.0',
      };
      if (pollinationsKey) {
        headers.Authorization = `Bearer ${pollinationsKey}`;
      }

      const controller = new AbortController();
      const timeout = setTimeout(() => controller.abort(), 30000);

      const response = await fetch(pollinationsUrl, {
        signal: controller.signal,
        headers,
      });

      clearTimeout(timeout);

      if (response.ok) {
        const contentType = response.headers.get('content-type') || '';
        if (contentType.startsWith('image/')) {
          const arrayBuffer = await response.arrayBuffer();
          if (arrayBuffer && arrayBuffer.byteLength >= 500) {
            return jsonResponse({
              success: true,
              imageUrl: `data:${contentType};base64,${arrayBufferToBase64(arrayBuffer)}`,
              provider: pollinationsKey ? 'Pollinations.ai (FLUX.1)' : 'Pollinations.ai (Free Open-Source)',
              modelUsed: `FLUX.1 (${pollinationsModel})`,
              dimensions: { width: safeWidth, height: safeHeight },
              seed: currentSeed,
            });
          }
        }
      }
    } catch {
      // Fall through cleanly to zero-key free AI Horde
    }
  }

  // 3. Universal 100% Free Community GPU Fallback (AI Horde - zero key, zero credits needed!)
  return runAiHorde();
};
