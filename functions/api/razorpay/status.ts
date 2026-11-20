import { CloudflarePagesContext, jsonResponse } from '../_types';
import { handleRazorpayStatus } from '../../../shared/razorpayHandlers';

export const onRequestGet = async ({ env }: CloudflarePagesContext) => {
  const result = handleRazorpayStatus(env);
  return jsonResponse(result.body, result.status);
};
