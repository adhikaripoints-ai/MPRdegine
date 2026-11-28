import { CloudflarePagesContext, jsonResponse } from './_types';
import { handleTextToAudio, TtsRequestPayload } from '../../shared/ttsHandler';
import { verifyAuthenticatedApiUser } from '../../shared/securityGuard';
import { protectAndSignGeneratedMedia } from '../../shared/signedStorage';

function decodeBase64Bytes(b64: string): Uint8Array {
  const binary = atob(b64.replace(/\s+/g, ''));
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i += 1) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes;
}

export const onRequestPost = async ({ request, env }: CloudflarePagesContext) => {
  const authCheck = await verifyAuthenticatedApiUser(request.headers.get('authorization'));
  if (!authCheck.ok || !authCheck.uid) {
    return jsonResponse(
      { success: false, code: authCheck.code, error: authCheck.error },
      authCheck.status
    );
  }

  let body: TtsRequestPayload = {};
  try {
    body = await request.json();
  } catch {
    body = {};
  }

  const result = await handleTextToAudio(body, env.GEMINI_API_KEY);
  if (result.status === 200 && result.body?.success && typeof result.body.audioBase64 === 'string') {
    const bytes = decodeBase64Bytes(result.body.audioBase64);
    const mimeType = typeof result.body.mimeType === 'string' ? result.body.mimeType : 'audio/wav';
    const signed = await protectAndSignGeneratedMedia({
      bytes,
      mimeType,
      filename: `mpr-voice-${Date.now()}.wav`,
      ownerUid: authCheck.uid,
      env: env as Record<string, unknown>,
    });
    return jsonResponse(
      {
        ...result.body,
        signedUrl: signed.signedUrl,
        storageMode: signed.storageMode,
        expiresInSec: signed.expiresInSec,
      },
      200
    );
  }
  return jsonResponse(result.body, result.status);
};
