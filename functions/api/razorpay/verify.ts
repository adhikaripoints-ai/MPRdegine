import { CloudflarePagesContext, jsonResponse } from '../_types';
import { handleVerifyPayment } from '../../../shared/razorpayHandlers';

export const onRequestPost = async ({ request, env }: CloudflarePagesContext) => {
  let body: Record<string, unknown> = {};
  try {
    body = await request.json();
  } catch {
    return jsonResponse({ success: false, error: 'Invalid JSON request body.' }, 400);
  }

  const result = await handleVerifyPayment(body, env);
  return jsonResponse(result.body, result.status);
};
