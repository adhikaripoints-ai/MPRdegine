import { jsonResponse } from './api/_types';
import {
  SECURITY_RESPONSE_HEADERS,
  inspectBotAndScannerSignals,
  inspectSecurityPayload,
  isIpBlocked,
  normalizeClientIp,
  recordServerSecurityEvent,
  registerIpStrike,
} from '../shared/securityGuard';

export const onRequest = async (context: {
  request: Request;
  next: () => Promise<Response>;
}): Promise<Response> => {
  const { request, next } = context;
  const url = new URL(request.url);
  const lowerPath = url.pathname.toLowerCase();
  const ip = normalizeClientIp(
    request.headers.get('cf-connecting-ip') || request.headers.get('x-forwarded-for')
  );

  // 1. Block common scanner & sensitive path probes immediately
  if (
    lowerPath === '/.env' ||
    lowerPath.startsWith('/.env.') ||
    lowerPath.startsWith('/.git') ||
    lowerPath.includes('wp-login') ||
    lowerPath.includes('wp-admin') ||
    lowerPath.includes('phpmyadmin') ||
    lowerPath.includes('..')
  ) {
    registerIpStrike(ip, true);
    recordServerSecurityEvent({
      category: 'path_probe',
      severity: 'high',
      title: 'Sensitive Edge Path Probe Blocked',
      detail: `Blocked probe request to ${url.pathname.slice(0, 100)}`,
      ip,
      path: url.pathname,
      method: request.method,
      blocked: true,
    });
    return jsonResponse(
      {
        success: false,
        code: 'SECURITY_BLOCKED',
        error: 'Access denied by MPR Studio Security Shield.',
      },
      403
    );
  }

  // 2. On /api/* routes, check IP block, bot/scanner signals & inspect URL + cloned JSON body
  if (lowerPath.startsWith('/api/')) {
    const blockStatus = isIpBlocked(ip);
    if (blockStatus.blocked) {
      return jsonResponse(
        {
          success: false,
          code: 'IP_TEMPORARILY_BLOCKED',
          error: `Security Shield blocked suspicious activity. Retry in ${blockStatus.retryAfterSec}s.`,
        },
        403
      );
    }

    const botCheck = inspectBotAndScannerSignals({
      userAgent: request.headers.get('user-agent'),
      cfThreatScore: request.headers.get('cf-threat-score'),
      method: request.method,
      path: url.pathname,
    });
    if (!botCheck.safe) {
      registerIpStrike(ip, true);
      recordServerSecurityEvent({
        category: botCheck.category || 'bot_attack',
        severity: botCheck.severity || 'critical',
        title: 'Automated Bot / DDoS Scanner Blocked',
        detail: botCheck.reason || 'Suspicious bot signature blocked at edge WAF.',
        ip,
        path: url.pathname,
        method: request.method,
        blocked: true,
      });
      return jsonResponse(
        {
          success: false,
          code: 'BOT_ATTACK_BLOCKED',
          error: 'Request blocked by MPR Studio WAF & Bot Shield.',
        },
        403
      );
    }

    const urlCheck = inspectSecurityPayload(`${url.pathname}${url.search}`);
    if (!urlCheck.safe) {
      registerIpStrike(ip, urlCheck.severity === 'critical');
      recordServerSecurityEvent({
        category: urlCheck.category || 'malicious_payload',
        severity: urlCheck.severity || 'high',
        title: 'Malicious API Query Blocked',
        detail: urlCheck.reason || 'Suspicious URL signature detected.',
        ip,
        path: url.pathname,
        method: request.method,
        blocked: true,
      });
      return jsonResponse(
        {
          success: false,
          code: 'SECURITY_BLOCKED',
          error: 'Request blocked by MPR Studio Security Shield.',
        },
        403
      );
    }

    const contentType = request.headers.get('content-type') || '';
    if (request.method !== 'GET' && contentType.includes('application/json')) {
      try {
        const rawText = await request.clone().text();
        if (rawText && rawText.length < 1_000_000) {
          const parsed = JSON.parse(rawText);
          const bodyCheck = inspectSecurityPayload(parsed);
          if (!bodyCheck.safe) {
            registerIpStrike(ip, bodyCheck.severity === 'critical');
            recordServerSecurityEvent({
              category: bodyCheck.category || 'malicious_payload',
              severity: bodyCheck.severity || 'high',
              title: 'Malicious API Payload Blocked',
              detail: bodyCheck.reason || 'Suspicious request payload blocked.',
              ip,
              path: url.pathname,
              method: request.method,
              blocked: true,
            });
            return jsonResponse(
              {
                success: false,
                code: 'SECURITY_BLOCKED',
                error: 'Request blocked by MPR Studio Security Shield.',
              },
              403
            );
          }
        }
      } catch {
        // Downstream endpoint handles invalid JSON syntax
      }
    }
  }

  const response = await next();
  const mutableHeaders = new Headers(response.headers);
  for (const [k, v] of Object.entries(SECURITY_RESPONSE_HEADERS)) {
    mutableHeaders.set(k, v);
  }
  if (lowerPath.startsWith('/api/')) {
    mutableHeaders.set('X-Robots-Tag', 'noindex, nofollow');
  } else {
    mutableHeaders.delete('X-Robots-Tag');
  }
  return new Response(response.body, {
    status: response.status,
    statusText: response.statusText,
    headers: mutableHeaders,
  });
};
