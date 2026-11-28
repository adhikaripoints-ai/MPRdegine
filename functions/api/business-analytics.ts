import { CloudflarePagesContext, jsonResponse } from './_types';
import { getMockBusinessAnalytics } from '../../shared/businessAnalytics';
import { verifyAuthenticatedApiUser } from '../../shared/securityGuard';

export const onRequestGet = async ({ request }: CloudflarePagesContext) => {
  const authCheck = await verifyAuthenticatedApiUser(request.headers.get('authorization'));
  if (!authCheck.ok) {
    return jsonResponse(
      { success: false, code: authCheck.code, error: authCheck.error },
      authCheck.status
    );
  }

  const url = new URL(request.url);
  const range = url.searchParams.get('range');
  const payload = getMockBusinessAnalytics(range);
  return jsonResponse({
    success: true,
    ...payload,
  });
};
