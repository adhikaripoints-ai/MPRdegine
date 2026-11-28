import {
  encodeBase64Url,
  decodeBase64Url,
  hmacSha256Hex,
  timingSafeEqual,
} from './razorpayAuth';

export type SignedStorageMode = 'r2' | 's3' | 'hmac_vault';

export interface SignedStorageConfig {
  mode: SignedStorageMode;
  configuredExternal: boolean;
  endpointHost: string | null;
  bucket: string | null;
  region: string;
  accessKeyId: string;
  secretAccessKey: string;
}

export interface SignedAssetTokenPayload {
  assetId: string;
  ownerUid: string;
  mimeType: string;
  filename: string;
  issuedAt: number;
  expiresAt: number;
}

interface VaultEntry {
  bytes: Uint8Array;
  mimeType: string;
  filename: string;
  ownerUid: string;
  expiresAt: number;
}

const MAX_VAULT_ITEMS = 60;
const DEFAULT_VAULT_TTL_MS = 10 * 60 * 1000; // 10 minutes in-memory retention
const DEFAULT_SIGNED_URL_EXPIRY_SEC = 120; // 2-minute anti-hotlink signed URL
const mediaVault = new Map<string, VaultEntry>();

// Ephemeral in-process fallback secret if MEDIA_SIGNING_SECRET & RAZORPAY_KEY_SECRET are unset
const EPHEMERAL_FALLBACK_KEY = (() => {
  const arr = new Uint8Array(32);
  globalThis.crypto.getRandomValues(arr);
  return Array.from(arr, (b) => b.toString(16).padStart(2, '0')).join('');
})();

function readStr(val: unknown): string {
  return typeof val === 'string' ? val.trim() : '';
}

export function resolveMediaSigningSecret(env: Record<string, unknown>): string {
  return (
    readStr(env.MEDIA_SIGNING_SECRET) ||
    readStr(env.RAZORPAY_KEY_SECRET) ||
    readStr(env.TURNSTILE_SECRET_KEY) ||
    EPHEMERAL_FALLBACK_KEY
  );
}

export function resolveSignedStorageConfig(env: Record<string, unknown>): SignedStorageConfig {
  const r2AccountId = readStr(env.R2_ACCOUNT_ID);
  const s3Endpoint = readStr(env.S3_ENDPOINT);
  const bucket = readStr(env.S3_BUCKET) || readStr(env.R2_BUCKET);
  const accessKeyId = readStr(env.S3_ACCESS_KEY_ID) || readStr(env.R2_ACCESS_KEY_ID);
  const secretAccessKey =
    readStr(env.S3_SECRET_ACCESS_KEY) || readStr(env.R2_SECRET_ACCESS_KEY);
  const region = readStr(env.S3_REGION) || (r2AccountId ? 'auto' : 'ap-south-1');

  if (bucket && accessKeyId && secretAccessKey) {
    if (r2AccountId) {
      return {
        mode: 'r2',
        configuredExternal: true,
        endpointHost: `${r2AccountId}.r2.cloudflarestorage.com`,
        bucket,
        region: 'auto',
        accessKeyId,
        secretAccessKey,
      };
    }
    const cleanHost = s3Endpoint
      ? s3Endpoint.replace(/^https?:\/\//i, '').replace(/\/.*$/, '')
      : `s3.${region}.amazonaws.com`;
    return {
      mode: cleanHost.includes('r2.cloudflarestorage.com') ? 'r2' : 's3',
      configuredExternal: true,
      endpointHost: cleanHost,
      bucket,
      region,
      accessKeyId,
      secretAccessKey,
    };
  }

  return {
    mode: 'hmac_vault',
    configuredExternal: false,
    endpointHost: null,
    bucket: null,
    region,
    accessKeyId: '',
    secretAccessKey: '',
  };
}

function toHex(buf: ArrayBuffer | Uint8Array): string {
  const bytes = buf instanceof Uint8Array ? buf : new Uint8Array(buf);
  let out = '';
  for (let i = 0; i < bytes.length; i += 1) {
    out += bytes[i].toString(16).padStart(2, '0');
  }
  return out;
}

async function sha256Hex(data: Uint8Array | string): Promise<string> {
  const bytes = typeof data === 'string' ? new TextEncoder().encode(data) : data;
  const copy = new Uint8Array(bytes.byteLength);
  copy.set(bytes);
  const digest = await globalThis.crypto.subtle.digest('SHA-256', copy.buffer);
  return toHex(digest);
}

async function hmacRaw(key: Uint8Array | string, message: string): Promise<Uint8Array> {
  const enc = new TextEncoder();
  const keyBytes = typeof key === 'string' ? enc.encode(key) : key;
  const keyCopy = new Uint8Array(keyBytes.byteLength);
  keyCopy.set(keyBytes);
  const cryptoKey = await globalThis.crypto.subtle.importKey(
    'raw',
    keyCopy.buffer,
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['sign']
  );
  const sig = await globalThis.crypto.subtle.sign('HMAC', cryptoKey, enc.encode(message));
  return new Uint8Array(sig);
}

function encodeRfc3986(str: string): string {
  return encodeURIComponent(str).replace(
    /[!'()*]/g,
    (c) => `%${c.charCodeAt(0).toString(16).toUpperCase()}`
  );
}

function formatAmzDate(date: Date): { amzDate: string; dateStamp: string } {
  const iso = date.toISOString().replace(/[:-]|\.\d{3}/g, '');
  return {
    amzDate: iso.slice(0, 15) + 'Z',
    dateStamp: iso.slice(0, 8),
  };
}

async function deriveAwsSigningKey(
  secretAccessKey: string,
  dateStamp: string,
  region: string,
  service = 's3'
): Promise<Uint8Array> {
  const kDate = await hmacRaw(`AWS4${secretAccessKey}`, dateStamp);
  const kRegion = await hmacRaw(kDate, region);
  const kService = await hmacRaw(kRegion, service);
  return await hmacRaw(kService, 'aws4_request');
}

/**
 * Generates an AWS Signature V4 presigned GET URL for AWS S3 or Cloudflare R2.
 * Uses pure Web Crypto so it works identically in Node.js and Cloudflare Workers.
 */
export async function createAwsV4PresignedGetUrl(params: {
  cfg: SignedStorageConfig;
  objectKey: string;
  expiresInSec?: number;
  downloadFilename?: string;
}): Promise<string> {
  const { cfg, objectKey } = params;
  if (!cfg.endpointHost || !cfg.bucket) {
    throw new Error('External R2/S3 storage is not configured.');
  }

  const expires = Math.min(Math.max(Math.round(params.expiresInSec || DEFAULT_SIGNED_URL_EXPIRY_SEC), 30), 900);
  const { amzDate, dateStamp } = formatAmzDate(new Date());
  const credentialScope = `${dateStamp}/${cfg.region}/s3/aws4_request`;
  const cleanKey = objectKey.replace(/^\/+/, '');
  const canonicalUri = `/${encodeRfc3986(cfg.bucket)}/${cleanKey.split('/').map(encodeRfc3986).join('/')}`;

  const queryParams: Record<string, string> = {
    'X-Amz-Algorithm': 'AWS4-HMAC-SHA256',
    'X-Amz-Credential': `${cfg.accessKeyId}/${credentialScope}`,
    'X-Amz-Date': amzDate,
    'X-Amz-Expires': String(expires),
    'X-Amz-SignedHeaders': 'host',
  };

  if (params.downloadFilename) {
    const safeFile = params.downloadFilename.replace(/[^a-zA-Z0-9._-]/g, '_');
    queryParams['response-content-disposition'] = `attachment; filename="${safeFile}"`;
  }

  const canonicalQuery = Object.keys(queryParams)
    .sort()
    .map((k) => `${encodeRfc3986(k)}=${encodeRfc3986(queryParams[k])}`)
    .join('&');

  const canonicalHeaders = `host:${cfg.endpointHost}\n`;
  const canonicalRequest = [
    'GET',
    canonicalUri,
    canonicalQuery,
    canonicalHeaders,
    'host',
    'UNSIGNED-PAYLOAD',
  ].join('\n');

  const stringToSign = [
    'AWS4-HMAC-SHA256',
    amzDate,
    credentialScope,
    await sha256Hex(canonicalRequest),
  ].join('\n');

  const signingKey = await deriveAwsSigningKey(cfg.secretAccessKey, dateStamp, cfg.region, 's3');
  const signature = toHex(await hmacRaw(signingKey, stringToSign));

  return `https://${cfg.endpointHost}${canonicalUri}?${canonicalQuery}&X-Amz-Signature=${signature}`;
}

/**
 * Uploads binary object bytes to Cloudflare R2 or AWS S3 via AWS SigV4 PUT request.
 */
export async function uploadObjectToS3OrR2(params: {
  cfg: SignedStorageConfig;
  objectKey: string;
  bytes: Uint8Array;
  mimeType: string;
}): Promise<{ ok: boolean; error?: string }> {
  const { cfg, objectKey, bytes, mimeType } = params;
  if (!cfg.endpointHost || !cfg.bucket) {
    return { ok: false, error: 'S3/R2 bucket not configured.' };
  }

  const { amzDate, dateStamp } = formatAmzDate(new Date());
  const payloadHash = await sha256Hex(bytes);
  const credentialScope = `${dateStamp}/${cfg.region}/s3/aws4_request`;
  const cleanKey = objectKey.replace(/^\/+/, '');
  const canonicalUri = `/${encodeRfc3986(cfg.bucket)}/${cleanKey.split('/').map(encodeRfc3986).join('/')}`;

  const canonicalHeaders =
    `content-type:${mimeType}\n` +
    `host:${cfg.endpointHost}\n` +
    `x-amz-content-sha256:${payloadHash}\n` +
    `x-amz-date:${amzDate}\n`;
  const signedHeaders = 'content-type;host;x-amz-content-sha256;x-amz-date';

  const canonicalRequest = [
    'PUT',
    canonicalUri,
    '',
    canonicalHeaders,
    signedHeaders,
    payloadHash,
  ].join('\n');

  const stringToSign = [
    'AWS4-HMAC-SHA256',
    amzDate,
    credentialScope,
    await sha256Hex(canonicalRequest),
  ].join('\n');

  const signingKey = await deriveAwsSigningKey(cfg.secretAccessKey, dateStamp, cfg.region, 's3');
  const signature = toHex(await hmacRaw(signingKey, stringToSign));
  const authorization = `AWS4-HMAC-SHA256 Credential=${cfg.accessKeyId}/${credentialScope}, SignedHeaders=${signedHeaders}, Signature=${signature}`;

  const copy = new Uint8Array(bytes.byteLength);
  copy.set(bytes);

  const res = await fetch(`https://${cfg.endpointHost}${canonicalUri}`, {
    method: 'PUT',
    headers: {
      'Content-Type': mimeType,
      'x-amz-content-sha256': payloadHash,
      'x-amz-date': amzDate,
      Authorization: authorization,
    },
    body: copy.buffer,
  });

  if (!res.ok) {
    const errText = await res.text().catch(() => '');
    return {
      ok: false,
      error: `Storage upload failed (HTTP ${res.status}): ${errText.slice(0, 120)}`,
    };
  }
  return { ok: true };
}

function pruneExpiredVaultEntries() {
  const now = Date.now();
  for (const [k, v] of mediaVault.entries()) {
    if (v.expiresAt <= now) {
      mediaVault.delete(k);
    }
  }
  while (mediaVault.size > MAX_VAULT_ITEMS) {
    const oldestKey = mediaVault.keys().next().value;
    if (!oldestKey) break;
    mediaVault.delete(oldestKey);
  }
}

export async function createSignedVaultDownloadToken(
  payload: SignedAssetTokenPayload,
  secret: string
): Promise<string> {
  const encoded = encodeBase64Url(JSON.stringify(payload));
  const sig = await hmacSha256Hex(secret, `mpr_media_v1.${encoded}`);
  return `${encoded}.${sig}`;
}

export async function verifySignedVaultDownloadToken(
  token: string,
  secret: string
): Promise<SignedAssetTokenPayload | null> {
  if (!token || typeof token !== 'string' || !token.includes('.')) return null;
  const parts = token.split('.');
  if (parts.length !== 2) return null;
  const [encoded, providedSig] = parts;
  if (!encoded || !providedSig) return null;

  const expectedSig = await hmacSha256Hex(secret, `mpr_media_v1.${encoded}`);
  if (!timingSafeEqual(expectedSig, providedSig)) return null;

  try {
    const parsed = JSON.parse(decodeBase64Url(encoded)) as SignedAssetTokenPayload;
    if (
      !parsed ||
      typeof parsed.assetId !== 'string' ||
      typeof parsed.expiresAt !== 'number' ||
      parsed.expiresAt <= Date.now()
    ) {
      return null;
    }
    return parsed;
  } catch {
    return null;
  }
}

/**
 * Stores generated media safely and returns a short-lived Signed URL.
 * Uses Cloudflare R2 / AWS S3 SigV4 presigned URLs when configured,
 * otherwise stores in bounded server memory and returns an HMAC-SHA256 expiring URL.
 */
export async function protectAndSignGeneratedMedia(params: {
  bytes: Uint8Array;
  mimeType: string;
  filename: string;
  ownerUid: string;
  env: Record<string, unknown>;
  expiresInSec?: number;
}): Promise<{
  signedUrl: string;
  storageMode: SignedStorageMode;
  expiresInSec: number;
  assetId: string;
}> {
  const expiresInSec = Math.min(Math.max(Math.round(params.expiresInSec || DEFAULT_SIGNED_URL_EXPIRY_SEC), 30), 600);
  const safeFilename = params.filename.replace(/[^a-zA-Z0-9._-]/g, '_').slice(0, 80) || 'mpr-asset.bin';
  const assetId = `mpr_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 9)}`;
  const cfg = resolveSignedStorageConfig(params.env);

  if (cfg.configuredExternal) {
    const cleanUid = params.ownerUid.replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 48) || 'user';
    const objectKey = `protected/${cleanUid}/${assetId}_${safeFilename}`;
    const uploaded = await uploadObjectToS3OrR2({
      cfg,
      objectKey,
      bytes: params.bytes,
      mimeType: params.mimeType,
    });
    if (uploaded.ok) {
      const signedUrl = await createAwsV4PresignedGetUrl({
        cfg,
        objectKey,
        expiresInSec,
        downloadFilename: safeFilename,
      });
      return {
        signedUrl,
        storageMode: cfg.mode,
        expiresInSec,
        assetId,
      };
    }
  }

  // Edge/Local HMAC Signed Media Vault fallback (zero external creds required)
  pruneExpiredVaultEntries();
  mediaVault.set(assetId, {
    bytes: params.bytes,
    mimeType: params.mimeType,
    filename: safeFilename,
    ownerUid: params.ownerUid,
    expiresAt: Date.now() + DEFAULT_VAULT_TTL_MS,
  });

  const secret = resolveMediaSigningSecret(params.env);
  const token = await createSignedVaultDownloadToken(
    {
      assetId,
      ownerUid: params.ownerUid,
      mimeType: params.mimeType,
      filename: safeFilename,
      issuedAt: Date.now(),
      expiresAt: Date.now() + expiresInSec * 1000,
    },
    secret
  );

  return {
    signedUrl: `/api/media/download?token=${encodeURIComponent(token)}`,
    storageMode: 'hmac_vault',
    expiresInSec,
    assetId,
  };
}

export function readVaultEntry(assetId: string): VaultEntry | null {
  pruneExpiredVaultEntries();
  const entry = mediaVault.get(assetId);
  if (!entry || entry.expiresAt <= Date.now()) {
    mediaVault.delete(assetId);
    return null;
  }
  return entry;
}
