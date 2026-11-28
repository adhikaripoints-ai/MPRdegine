import { auth } from '../firebase';

/**
 * Returns request headers including a fresh Firebase Auth ID Bearer token
 * whenever the user is signed in, so backend routes verify identity token-by-token.
 */
export async function getAuthHeaders(
  extraHeaders?: Record<string, string>
): Promise<Record<string, string>> {
  const headers: Record<string, string> = {
    'X-Requested-With': 'MPR-Studio',
    ...(extraHeaders || {}),
  };

  try {
    const user = auth.currentUser;
    if (user) {
      const idToken = await user.getIdToken();
      if (idToken) {
        headers.Authorization = `Bearer ${idToken}`;
      }
    }
  } catch {
    // Allow call to proceed; protected routes enforce strict Bearer checks server-side
  }

  return headers;
}

export async function authFetch(
  input: RequestInfo | URL,
  init: RequestInit = {}
): Promise<Response> {
  const incomingHeaders =
    init.headers instanceof Headers
      ? Object.fromEntries(init.headers.entries())
      : Array.isArray(init.headers)
      ? Object.fromEntries(init.headers)
      : (init.headers as Record<string, string> | undefined);

  const mergedHeaders = await getAuthHeaders(incomingHeaders);
  return fetch(input, {
    ...init,
    headers: mergedHeaders,
  });
}
