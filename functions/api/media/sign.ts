import { CloudflarePagesContext, jsonResponse } from '../_types';
import { verifyAuthenticatedApiUser } from '../../../shared/securityGuard';
import { protectAndSignGeneratedMedia } from '../../../shared/signedStorage';

function decodeBase64ToBytes(input: string): { bytes: Uint8Array; mimeType: string } | null {
  const trimmed = (input || '').trim();
  const dataMatch = /^data:([a-zA-Z0-9/+.-]+);base64,([A-Za-z0-9+/=\s]+)$/.exec(trimmed);
  const mimeType = dataMatch ? dataMatch[1] : 'application/octet-stream';
  const rawB64 = (dataMatch ? dataMatch[2] : trimmed).replace(/\s+/g, '');
  if (!rawB64 || rawB64.length < 16) return null;

  try {
    const binary = atob(rawB64);
    const bytes = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i += 1) {
      bytes[i] = binary.charCodeAt(i);
    }
    return { bytes, mimeType };
  } catch {
    return null;
  }
}

export const onRequestPost = async ({ request, env }: CloudflarePagesContext) => {
  const authCheck = await verifyAuthenticatedApiUser(request.headers.get('authorization'));
  if (!authCheck.ok || !authCheck.uid) {
    return jsonResponse(
      { success: false, code: authCheck.code, error: authCheck.error },
      authCheck.status
    );
  }

  let body: { data?: string; mimeType?: string; filename?: string } = {};
  try {
    body = await request.json();
  } catch {
    return jsonResponse({ success: false, error: 'Invalid JSON request body.' }, 400);
  }

  const parsed = decodeBase64ToBytes(typeof body.data === 'string' ? body.data : '');
  if (!parsed || parsed.bytes.length < 16) {
    return jsonResponse({ success: false, error: 'Valid media payload is required.' }, 400);
  }

  const signed = await protectAndSignGeneratedMedia({
    bytes: parsed.bytes,
    mimeType: typeof body.mimeType === 'string' ? body.mimeType : parsed.mimeType,
    filename: typeof body.filename === 'string' ? body.filename : 'mpr-file.bin',
    ownerUid: authCheck.uid,
    env: env as Record<string, unknown>,
  });

  return jsonResponse({
    success: true,
    signedUrl: signed.signedUrl,
    storageMode: signed.storageMode,
    expiresInSec: signed.expiresInSec,
  });
};
