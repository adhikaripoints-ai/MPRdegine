export interface TurnstileConfigStatus {
  enabled: boolean;
  siteKey: string | null;
}

export interface TurnstileVerificationResult {
  ok: boolean;
  bypassed?: boolean;
  error?: string;
  errorCodes?: string[];
  hostname?: string;
}

function readStr(val: unknown): string {
  return typeof val === 'string' ? val.trim() : '';
}

export function resolveTurnstileConfig(env: Record<string, unknown>): TurnstileConfigStatus {
  const siteKey =
    readStr(env.TURNSTILE_SITE_KEY) || readStr(env.VITE_TURNSTILE_SITE_KEY);
  const secretKey = readStr(env.TURNSTILE_SECRET_KEY);
  return {
    enabled: Boolean(siteKey && secretKey),
    siteKey: siteKey || null,
  };
}

/**
 * Verifies a Cloudflare Turnstile challenge response server-side using
 * https://challenges.cloudflare.com/turnstile/v0/siteverify.
 * Compatible with both Node.js Express and Cloudflare Workers.
 */
export async function verifyTurnstileToken(params: {
  token?: string | null;
  remoteIp?: string;
  env: Record<string, unknown>;
}): Promise<TurnstileVerificationResult> {
  const secretKey = readStr(params.env.TURNSTILE_SECRET_KEY);
  if (!secretKey) {
    return {
      ok: true,
      bypassed: true,
    };
  }

  const cleanToken = readStr(params.token);
  if (!cleanToken || cleanToken.length < 10 || cleanToken.length > 2048) {
    return {
      ok: false,
      error: 'Please complete the Cloudflare security verification first.',
      errorCodes: ['missing-input-response'],
    };
  }

  try {
    const formData = new URLSearchParams();
    formData.set('secret', secretKey);
    formData.set('response', cleanToken);
    if (params.remoteIp && params.remoteIp !== 'unknown') {
      formData.set('remoteip', params.remoteIp);
    }

    const res = await fetch('https://challenges.cloudflare.com/turnstile/v0/siteverify', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/x-www-form-urlencoded',
      },
      body: formData.toString(),
    });

    if (!res.ok) {
      return {
        ok: false,
        error: `Cloudflare Turnstile verification error (HTTP ${res.status}).`,
        errorCodes: [`http-${res.status}`],
      };
    }

    const json = (await res.json().catch(() => null)) as {
      success?: boolean;
      hostname?: string;
      'error-codes'?: string[];
    } | null;

    if (!json?.success) {
      return {
        ok: false,
        error: 'Bot check failed or expired. Please complete Cloudflare Turnstile again.',
        errorCodes: Array.isArray(json?.['error-codes']) ? json['error-codes'] : ['verification-failed'],
      };
    }

    return {
      ok: true,
      bypassed: false,
      hostname: json.hostname,
    };
  } catch {
    return {
      ok: false,
      error: 'Unable to reach Cloudflare Turnstile verification service.',
      errorCodes: ['network-error'],
    };
  }
}
