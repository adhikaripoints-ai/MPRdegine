import { CloudflarePagesContext, jsonResponse } from '../_types';
import {
  normalizeClientIp,
  recordServerSecurityEvent,
  registerIpStrike,
} from '../../../shared/securityGuard';
import {
  readVaultEntry,
  resolveMediaSigningSecret,
  verifySignedVaultDownloadToken,
} from '../../../shared/signedStorage';

export const onRequestGet = async ({ request, env }: CloudflarePagesContext) => {
  const url = new URL(request.url);
  const ip = normalizeClientIp(
    request.headers.get('cf-connecting-ip') || request.headers.get('x-forwarded-for')
  );
  const token = url.searchParams.get('token') || '';
  const secret = resolveMediaSigningSecret(env as Record<string, unknown>);
  const verified = await verifySignedVaultDownloadToken(token, secret);

  if (!verified) {
    registerIpStrike(ip, false);
    recordServerSecurityEvent({
      category: 'tamper_attempt',
      severity: 'medium',
      title: 'Expired or Forged Signed Media Link Blocked',
      detail: 'Blocked unauthorized direct access attempt to signed media endpoint.',
      ip,
      path: url.pathname,
      method: 'GET',
      blocked: true,
    });
    return jsonResponse(
      {
        success: false,
        code: 'SIGNED_URL_INVALID_OR_EXPIRED',
        error: 'This signed download link has expired or is invalid.',
      },
      403
    );
  }

  const entry = readVaultEntry(verified.assetId);
  if (!entry) {
    return jsonResponse(
      {
        success: false,
        code: 'MEDIA_EXPIRED',
        error: 'Protected file expired from edge vault. Please export again.',
      },
      404
    );
  }

  const copy = new Uint8Array(entry.bytes.byteLength);
  copy.set(entry.bytes);
  return new Response(copy.buffer, {
    status: 200,
    headers: {
      'Content-Type': entry.mimeType,
      'Content-Disposition': `attachment; filename="${entry.filename}"`,
      'Cache-Control': 'private, no-store, max-age=0',
      'Referrer-Policy': 'no-referrer',
      'X-Content-Type-Options': 'nosniff',
    },
  });
};
