import { CloudflarePagesContext, jsonResponse } from '../_types';
import {
  getBlockedIpsSummary,
  listServerSecurityEvents,
  normalizeClientIp,
  recordServerSecurityEvent,
  registerIpStrike,
  verifyAdminAuthorizationHeader,
} from '../../../shared/securityGuard';
import { resolveTurnstileConfig } from '../../../shared/turnstile';
import { resolveSignedStorageConfig } from '../../../shared/signedStorage';

export const onRequestGet = async ({ request, env }: CloudflarePagesContext) => {
  const authCheck = await verifyAdminAuthorizationHeader(request.headers.get('authorization'));
  if (!authCheck.ok) {
    const ip = normalizeClientIp(
      request.headers.get('cf-connecting-ip') || request.headers.get('x-forwarded-for')
    );
    registerIpStrike(ip, true);
    recordServerSecurityEvent({
      category: 'permission_violation',
      severity: 'critical',
      title: 'Unauthorized Admin Security Feed Access Blocked',
      detail: authCheck.error || 'Non-admin attempted to read /api/security/events',
      ip,
      path: '/api/security/events',
      method: 'GET',
      blocked: true,
    });
    return jsonResponse(
      {
        success: false,
        code: 'ADMIN_AUTH_REQUIRED',
        error: authCheck.error || 'Administrator privileges required.',
      },
      403
    );
  }

  const turnstile = resolveTurnstileConfig(env as Record<string, unknown>);
  const storageCfg = resolveSignedStorageConfig(env as Record<string, unknown>);

  return jsonResponse({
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
      watermarkEngines: {
        sharpReady: false,
        ffmpegReady: false,
      },
    },
  });
};
