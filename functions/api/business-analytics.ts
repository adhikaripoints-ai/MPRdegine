import { CloudflarePagesContext, jsonResponse } from './_types';
import { getMockBusinessAnalytics } from '../../shared/businessAnalytics';

export const onRequestGet = async ({ request }: CloudflarePagesContext) => {
  const url = new URL(request.url);
  const range = url.searchParams.get('range');
  const payload = getMockBusinessAnalytics(range);
  return jsonResponse({
    success: true,
    ...payload,
  });
};
