import { CloudflarePagesContext, jsonResponse } from './_types';

export const onRequestGet = async ({ env }: CloudflarePagesContext) => {
  return jsonResponse({
    status: 'ok',
    runtime: 'cloudflare-pages',
    freeModelProvider: 'Pollinations.ai (FLUX.1 / SDXL Open-Source)',
    geminiAssistant: Boolean(env.GEMINI_API_KEY && env.GEMINI_API_KEY.trim().length > 5),
  });
};
