export interface CloudflareAiBinding {
  run: (
    model: string,
    inputs: Record<string, unknown>
  ) => Promise<{ image?: string } | ReadableStream | ArrayBuffer | Uint8Array>;
}

export interface CloudflareEnv {
  AI?: CloudflareAiBinding;
  GEMINI_API_KEY?: string;
  OPENAI_API_KEY?: string;
  POLLINATIONS_API_KEY?: string;
  HF_TOKEN?: string;
  HUGGINGFACE_API_KEY?: string;
  RAZORPAY_KEY_ID?: string;
  VITE_RAZORPAY_KEY_ID?: string;
  RAZORPAY_KEY_SECRET?: string;
  RAZORPAY_PLAN_ID_MONTHLY?: string;
  RAZORPAY_PLAN_ID_YEARLY?: string;
  TURNSTILE_SITE_KEY?: string;
  VITE_TURNSTILE_SITE_KEY?: string;
  TURNSTILE_SECRET_KEY?: string;
  R2_ACCOUNT_ID?: string;
  S3_ENDPOINT?: string;
  S3_REGION?: string;
  S3_BUCKET?: string;
  S3_ACCESS_KEY_ID?: string;
  S3_SECRET_ACCESS_KEY?: string;
  MEDIA_SIGNING_SECRET?: string;
  [key: string]: unknown;
}

export interface CloudflarePagesContext {
  request: Request;
  env: CloudflareEnv;
}

export function jsonResponse(data: unknown, status = 200): Response {
  return new Response(JSON.stringify(data), {
    status,
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      'Cache-Control': 'no-store',
    },
  });
}

export function arrayBufferToBase64(buffer: ArrayBufferLike): string {
  const bytes = new Uint8Array(buffer);
  const chunkSize = 0x8000;
  let binary = '';
  for (let i = 0; i < bytes.length; i += chunkSize) {
    const chunk = bytes.subarray(i, i + chunkSize);
    binary += String.fromCharCode(...chunk);
  }
  return btoa(binary);
}
