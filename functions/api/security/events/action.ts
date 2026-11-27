import { CloudflarePagesContext, jsonResponse } from '../../_types';
import {
  applyServerSecurityAction,
  getBlockedIpsSummary,
  listServerSecurityEvents,
  verifyAdminAuthorizationHeader,
} from '../../../../shared/securityGuard';

export const onRequestPost = async ({ request }: CloudflarePagesContext) => {
  const authCheck = await verifyAdminAuthorizationHeader(request.headers.get('authorization'));
  if (!authCheck.ok) {
    return jsonResponse(
      {
        success: false,
        code: 'ADMIN_AUTH_REQUIRED',
        error: authCheck.error || 'Administrator privileges required.',
      },
      403
    );
  }

  let body: Record<string, unknown> = {};
  try {
    body = await request.json();
  } catch {
    return jsonResponse({ success: false, error: 'Invalid JSON request body.' }, 400);
  }

  const action = typeof body.action === 'string' ? body.action.trim() : '';
  const targetId = typeof body.targetId === 'string' ? body.targetId.trim() : undefined;
  const result = applyServerSecurityAction(action, targetId);

  return jsonResponse(
    {
      success: result.ok,
      message: result.message,
      events: listServerSecurityEvents(),
      blockedIps: getBlockedIpsSummary(),
    },
    result.ok ? 200 : 400
  );
};
