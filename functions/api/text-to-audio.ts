import { CloudflarePagesContext, jsonResponse } from './_types';
import { handleTextToAudio, TtsRequestPayload } from '../../shared/ttsHandler';

export const onRequestPost = async ({ request, env }: CloudflarePagesContext) => {
  let body: TtsRequestPayload = {};
  try {
    body = await request.json();
  } catch {
    body = {};
  }

  const result = await handleTextToAudio(body, env.GEMINI_API_KEY);
  return jsonResponse(result.body, result.status);
};
