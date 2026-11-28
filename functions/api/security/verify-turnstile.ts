import { CloudflarePagesContext, jsonResponse } from '../_types';
import {
  normalizeClientIp,
  recordServerSecurityEvent,
  registerIpStrike,
} from '../../../shared/securityGuard';
import { verifyTurnstileToken } from '../../../shared/turnstile';

export const onRequestPost = async ({ request, env }: CloudflarePagesContext) => {
  const ip = normalizeClientIp(
    request.headers.get('cf-connecting-ip') || request.headers.get('x-forwarded-for')
  );

  let body: { token?: string } = {};
  try {
    body = await request.json();
  } catch {
    body = {};
  }

  const result = await verifyTurnstileToken({
    token: typeof body?.token === 'string' ? body.token : '',
    remoteIp: ip,
    env: env as Record<string, unknown>,
  });

  if (!result.ok) {
    registerIpStrike(ip, false);
    recordServerSecurityEvent({
      category: 'bot_attack',
      severity: 'high',
      title: 'Cloudflare Turnstile Challenge Failed',
      detail: result.error || 'Bot verification challenge failed.',
      ip,
      path: '/api/security/verify-turnstile',
      method: 'POST',
      blocked: true,
    });
    return jsonResponse(
      {
        success: false,
        code: 'TURNSTILE_FAILED',
        error: result.error || 'Cloudflare Turnstile verification failed.',
      },
      403
    );
  }

  return jsonResponse({ success: true, bypassed: Boolean(result.bypassed) });
};
