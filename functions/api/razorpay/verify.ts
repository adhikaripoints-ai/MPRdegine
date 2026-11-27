import { CloudflarePagesContext, jsonResponse } from '../_types';
import { handleVerifyPayment } from '../../../shared/razorpayHandlers';
import {
  normalizeClientIp,
  recordServerSecurityEvent,
  registerIpStrike,
} from '../../../shared/securityGuard';

export const onRequestPost = async ({ request, env }: CloudflarePagesContext) => {
  let body: Record<string, unknown> = {};
  try {
    body = await request.json();
  } catch {
    return jsonResponse({ success: false, error: 'Invalid JSON request body.' }, 400);
  }

  const result = await handleVerifyPayment(body, env);
  if (result.body?.code === 'PAYMENT_SIGNATURE_INVALID') {
    const ip = normalizeClientIp(
      request.headers.get('cf-connecting-ip') || request.headers.get('x-forwarded-for')
    );
    registerIpStrike(ip, true);
    recordServerSecurityEvent({
      category: 'payment_tamper',
      severity: 'critical',
      title: 'Forged Razorpay Payment Signature Blocked',
      detail: 'Submitted payment verification signature failed HMAC verification.',
      ip,
      path: '/api/razorpay/verify',
      method: 'POST',
      actorEmail: typeof body.customerEmail === 'string' ? body.customerEmail : '',
      blocked: true,
    });
  }
  return jsonResponse(result.body, result.status);
};
