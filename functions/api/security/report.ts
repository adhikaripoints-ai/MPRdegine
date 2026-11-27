import { CloudflarePagesContext, jsonResponse } from '../_types';
import { normalizeClientIp, recordServerSecurityEvent } from '../../../shared/securityGuard';

const ALLOWED_CATEGORIES = new Set([
  'permission_violation',
  'pin_bruteforce',
  'tamper_attempt',
  'xss_injection',
  'payment_tamper',
  'trial_tamper',
  'suspicious_activity',
]);
const ALLOWED_SEVERITIES = new Set(['low', 'medium', 'high', 'critical']);

export const onRequestPost = async ({ request }: CloudflarePagesContext) => {
  let body: Record<string, unknown> = {};
  try {
    body = await request.json();
  } catch {
    return jsonResponse({ success: false, error: 'Invalid JSON request body.' }, 400);
  }

  const ip = normalizeClientIp(
    request.headers.get('cf-connecting-ip') || request.headers.get('x-forwarded-for')
  );

  const category =
    typeof body.category === 'string' && ALLOWED_CATEGORIES.has(body.category)
      ? (body.category as any)
      : 'suspicious_activity';
  const severity =
    typeof body.severity === 'string' && ALLOWED_SEVERITIES.has(body.severity)
      ? (body.severity as any)
      : 'medium';
  const title =
    typeof body.title === 'string' && body.title.trim().length >= 3
      ? body.title.trim().slice(0, 120)
      : 'Client Security Shield Alert';
  const detail =
    typeof body.detail === 'string' ? body.detail.trim().slice(0, 500) : '';
  const actorUid =
    typeof body.actorUid === 'string' ? body.actorUid.trim().slice(0, 128) : '';
  const actorEmail =
    typeof body.actorEmail === 'string' ? body.actorEmail.trim().slice(0, 150) : '';

  const recorded = recordServerSecurityEvent({
    category,
    severity,
    title,
    detail,
    ip,
    path: typeof body.path === 'string' ? body.path.slice(0, 120) : '/',
    method: 'CLIENT',
    actorUid,
    actorEmail,
    blocked: Boolean(body.blocked ?? true),
  });

  return jsonResponse({ success: true, eventId: recorded.id }, 201);
};
