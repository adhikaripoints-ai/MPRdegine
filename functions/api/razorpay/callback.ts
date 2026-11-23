import { CloudflarePagesContext } from '../_types';
import { handleRazorpayCallbackRedirect } from '../../../shared/razorpayHandlers';

async function parseCallbackBody(request: Request, url: URL): Promise<Record<string, unknown>> {
  const merged: Record<string, unknown> = {};
  url.searchParams.forEach((value, key) => {
    merged[key] = value;
  });

  if (request.method === 'POST') {
    const contentType = (request.headers.get('content-type') || '').toLowerCase();
    try {
      const rawText = await request.text();
      if (rawText) {
        if (contentType.includes('application/json')) {
          const parsed = JSON.parse(rawText);
          if (parsed && typeof parsed === 'object') {
            Object.assign(merged, parsed);
          }
        } else {
          const form = new URLSearchParams(rawText);
          form.forEach((value, key) => {
            merged[key] = value;
          });
        }
      }
    } catch {
      // Ignore malformed body; merged query params will still be inspected
    }
  }

  return merged;
}

export const onRequestPost = async ({ request, env }: CloudflarePagesContext) => {
  const url = new URL(request.url);
  const body = await parseCallbackBody(request, url);
  const { redirectUrl } = await handleRazorpayCallbackRedirect(body, url.origin, env);
  return Response.redirect(redirectUrl, 303);
};

export const onRequestGet = async ({ request, env }: CloudflarePagesContext) => {
  const url = new URL(request.url);
  const body = await parseCallbackBody(request, url);
  const { redirectUrl } = await handleRazorpayCallbackRedirect(body, url.origin, env);
  return Response.redirect(redirectUrl, 303);
};
