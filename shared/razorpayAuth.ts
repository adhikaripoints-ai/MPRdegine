import { PlanId } from './subscriptionPlans';

export interface ProTokenPayload {
  planId: Exclude<PlanId, 'free'>;
  paymentId: string;
  referenceId: string;
  checkoutType: 'order' | 'subscription';
  customerName?: string;
  customerEmail?: string;
  customerPhone?: string;
  issuedAt: number;
  expiresAt: number;
}

function bytesToHex(bytes: Uint8Array): string {
  let hex = '';
  for (let i = 0; i < bytes.length; i++) {
    hex += bytes[i].toString(16).padStart(2, '0');
  }
  return hex;
}

export function encodeBase64Url(input: string): string {
  const bytes = new TextEncoder().encode(input);
  let binary = '';
  for (let i = 0; i < bytes.length; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

export function decodeBase64Url(input: string): string {
  const padded = input.replace(/-/g, '+').replace(/_/g, '/') + '==='.slice((input.length + 3) % 4);
  const binary = atob(padded);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return new TextDecoder().decode(bytes);
}

export function basicAuthHeader(keyId: string, keySecret: string): string {
  const bytes = new TextEncoder().encode(`${keyId}:${keySecret}`);
  let binary = '';
  for (let i = 0; i < bytes.length; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  return `Basic ${btoa(binary)}`;
}

export async function hmacSha256Hex(secret: string, message: string): Promise<string> {
  const enc = new TextEncoder();
  const key = await globalThis.crypto.subtle.importKey(
    'raw',
    enc.encode(secret),
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['sign']
  );
  const signature = await globalThis.crypto.subtle.sign('HMAC', key, enc.encode(message));
  return bytesToHex(new Uint8Array(signature));
}

export function timingSafeEqual(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) {
    diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  }
  return diff === 0;
}

export async function createProToken(
  payload: ProTokenPayload,
  secret: string
): Promise<string> {
  const encodedPayload = encodeBase64Url(JSON.stringify(payload));
  const sig = await hmacSha256Hex(secret, `bharat_pro_v1.${encodedPayload}`);
  return `${encodedPayload}.${sig}`;
}

export async function verifyProToken(
  token: string,
  secret: string
): Promise<ProTokenPayload | null> {
  if (!token || typeof token !== 'string' || !token.includes('.')) return null;
  const parts = token.split('.');
  if (parts.length !== 2) return null;

  const [encodedPayload, providedSig] = parts;
  if (!encodedPayload || !providedSig) return null;

  const expectedSig = await hmacSha256Hex(secret, `bharat_pro_v1.${encodedPayload}`);
  if (!timingSafeEqual(expectedSig, providedSig)) return null;

  try {
    const parsed = JSON.parse(decodeBase64Url(encodedPayload)) as ProTokenPayload;
    if (!parsed || typeof parsed.expiresAt !== 'number' || parsed.expiresAt <= Date.now()) {
      return null;
    }
    return parsed;
  } catch {
    return null;
  }
}
