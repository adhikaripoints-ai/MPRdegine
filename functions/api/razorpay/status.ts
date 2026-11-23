import { CloudflarePagesContext, jsonResponse } from '../_types';
import { handleRazorpayStatus } from '../../../shared/razorpayHandlers';

export const onRequestGet = async ({ request, env }: CloudflarePagesContext) => {
  let verifyAuth = false;
  try {
    const url = new URL(request.url);
    verifyAuth = url.searchParams.get('verify') === '1';
  } catch {
    verifyAuth = false;
  }
  const result = await handleRazorpayStatus(env, { verifyAuth });
  return jsonResponse(result.body, result.status);
};
