import firebaseConfig from '../firebase-applet-config.json';
import { verifyFirebaseUserToken } from './customPlanServer';

export const BOOTSTRAPPED_ADMIN_EMAIL = 'prodyutadhikari99@gmail.com';

export type ServerThreatCategory =
  | 'permission_violation'
  | 'pin_bruteforce'
  | 'tamper_attempt'
  | 'xss_injection'
  | 'payment_tamper'
  | 'trial_tamper'
  | 'suspicious_activity'
  | 'rate_limit'
  | 'malicious_payload'
  | 'path_probe'
  | 'bot_attack';

export type ThreatSeverity = 'low' | 'medium' | 'high' | 'critical';

export interface ServerSecurityEventRecord {
  id: string;
  category: ServerThreatCategory;
  severity: ThreatSeverity;
  title: string;
  detail: string;
  ipMasked: string;
  rawIpKey: string;
  path: string;
  method: string;
  actorUid: string;
  actorEmail: string;
  blocked: boolean;
  status: 'open' | 'acknowledged' | 'resolved';
  createdAtMs: number;
}

export interface PayloadInspectionResult {
  safe: boolean;
  reason?: string;
  category?: ServerThreatCategory;
  severity?: ThreatSeverity;
}

const MAX_SECURITY_EVENTS = 150;
const STRIKE_WINDOW_MS = 10 * 60 * 1000;
const BLOCK_DURATION_MS = 15 * 60 * 1000;
const MAX_STRIKES_BEFORE_BLOCK = 3;

const securityEvents: ServerSecurityEventRecord[] = [];
const ipStrikeMap = new Map<string, { strikes: number; firstStrikeAt: number; blockedUntil: number }>();

const DANGEROUS_OBJECT_KEYS = new Set([
  '__proto__',
  'constructor',
  'prototype',
  '$where',
  '$gt',
  '$gte',
  '$lt',
  '$lte',
  '$ne',
  '$in',
  '$nin',
  '$regex',
  '$expr',
  '$function',
]);

const XSS_AND_INJECTION_PATTERNS: Array<{ pattern: RegExp; label: string; category: ServerThreatCategory; severity: ThreatSeverity }> = [
  {
    pattern: /<\s*script\b[^>]*>|<\s*\/\s*script\s*>/i,
    label: 'Script tag injection (<script>)',
    category: 'xss_injection',
    severity: 'critical',
  },
  {
    pattern: /\b(javascript|vbscript)\s*:/i,
    label: 'Executable URI scheme (javascript:/vbscript:)',
    category: 'xss_injection',
    severity: 'critical',
  },
  {
    pattern: /\bdata\s*:\s*text\/html/i,
    label: 'HTML data URI payload',
    category: 'xss_injection',
    severity: 'critical',
  },
  {
    pattern: /\bon(error|load|click|mouseover|focus|submit)\s*=\s*["'`]?[a-z0-9_$(]/i,
    label: 'Inline DOM event handler injection',
    category: 'xss_injection',
    severity: 'high',
  },
  {
    pattern: /\bdocument\.(cookie|write|location)\b|\bwindow\.location\s*=|\beval\s*\(/i,
    label: 'DOM/Cookie exfiltration payload',
    category: 'xss_injection',
    severity: 'critical',
  },
  {
    pattern: /(\.\.[\\/]){2,}|\/etc\/passwd|\/\.env\b|\/\.git\/|wp-login\.php|wp-admin/i,
    label: 'Path traversal or sensitive file probe',
    category: 'path_probe',
    severity: 'high',
  },
  {
    pattern: /\bunion\s+all?\s+select\b|\bdrop\s+table\b|;\s*--\s*$/i,
    label: 'SQL injection pattern detected',
    category: 'malicious_payload',
    severity: 'critical',
  },
];

const MALICIOUS_BOT_UA_PATTERN =
  /\b(sqlmap|nikto|nessus|masscan|zgrab|nmap|dirbuster|gobuster|wpscan|acunetix|nuclei|havij|hydra|wfuzz|ffuf|metasploit|burpsuite)\b/i;

export function inspectBotAndScannerSignals(params: {
  userAgent?: string | null;
  cfThreatScore?: string | null;
  method?: string;
  path?: string;
}): PayloadInspectionResult {
  const ua = (params.userAgent || '').trim();
  if (ua && MALICIOUS_BOT_UA_PATTERN.test(ua)) {
    return {
      safe: false,
      reason: `Automated vulnerability scanner detected (${ua.slice(0, 60)})`,
      category: 'bot_attack',
      severity: 'critical',
    };
  }

  const threatScoreNum = Number(params.cfThreatScore || '0');
  if (Number.isFinite(threatScoreNum) && threatScoreNum >= 35) {
    return {
      safe: false,
      reason: `High Cloudflare threat score (${threatScoreNum}) blocked at WAF`,
      category: 'bot_attack',
      severity: 'high',
    };
  }

  return { safe: true };
}

export function maskIpAddress(ip: string): string {
  const clean = (ip || 'unknown').split(',')[0].trim();
  if (!clean || clean === 'unknown') return 'unknown';
  if (clean.includes('.')) {
    const parts = clean.split('.');
    if (parts.length === 4) {
      return `${parts[0]}.${parts[1]}.xxx.xxx`;
    }
  }
  if (clean.includes(':')) {
    const parts = clean.split(':').filter(Boolean);
    if (parts.length >= 2) {
      return `${parts[0]}:${parts[1]}::***`;
    }
  }
  return clean.slice(0, 6) + '***';
}

export function normalizeClientIp(rawHeader: string | null | undefined, fallback?: string): string {
  const candidate = (rawHeader || fallback || 'unknown').split(',')[0].trim();
  return candidate.slice(0, 80) || 'unknown';
}

export function isIpBlocked(ip: string): { blocked: boolean; retryAfterSec: number } {
  const record = ipStrikeMap.get(ip);
  if (!record || record.blockedUntil <= 0) {
    return { blocked: false, retryAfterSec: 0 };
  }
  const now = Date.now();
  if (now >= record.blockedUntil) {
    ipStrikeMap.delete(ip);
    return { blocked: false, retryAfterSec: 0 };
  }
  return {
    blocked: true,
    retryAfterSec: Math.max(1, Math.ceil((record.blockedUntil - now) / 1000)),
  };
}

export function registerIpStrike(ip: string, immediateBlock = false): boolean {
  if (!ip || ip === 'unknown' || ip === '127.0.0.1' || ip === '::1') {
    // Track local strikes in events without locking out local dev preview loop permanently unless critical
    if (ip === '127.0.0.1' || ip === '::1') {
      return false;
    }
  }
  const now = Date.now();
  const existing = ipStrikeMap.get(ip);
  if (!existing || now - existing.firstStrikeAt > STRIKE_WINDOW_MS) {
    const strikes = immediateBlock ? MAX_STRIKES_BEFORE_BLOCK : 1;
    const blockedUntil = immediateBlock ? now + BLOCK_DURATION_MS : 0;
    ipStrikeMap.set(ip, { strikes, firstStrikeAt: now, blockedUntil });
    return blockedUntil > now;
  }

  existing.strikes += 1;
  if (immediateBlock || existing.strikes >= MAX_STRIKES_BEFORE_BLOCK) {
    existing.blockedUntil = now + BLOCK_DURATION_MS;
    return true;
  }
  return false;
}

export function unblockIpAddress(ipKey: string): boolean {
  return ipStrikeMap.delete(ipKey);
}

export function getBlockedIpsSummary(): Array<{ ipKey: string; ipMasked: string; strikes: number; blockedUntilMs: number }> {
  const now = Date.now();
  const list: Array<{ ipKey: string; ipMasked: string; strikes: number; blockedUntilMs: number }> = [];
  for (const [ipKey, val] of ipStrikeMap.entries()) {
    if (val.blockedUntil > now) {
      list.push({
        ipKey,
        ipMasked: maskIpAddress(ipKey),
        strikes: val.strikes,
        blockedUntilMs: val.blockedUntil,
      });
    } else if (now - val.firstStrikeAt > STRIKE_WINDOW_MS) {
      ipStrikeMap.delete(ipKey);
    }
  }
  return list;
}

export function inspectStringForThreats(value: string): PayloadInspectionResult {
  if (!value || typeof value !== 'string') return { safe: true };
  // Skip pure binary base64 data URIs after verifying they do not use text/html
  if (
    /^data:(image\/(png|jpeg|jpg|webp|gif)|audio\/(wav|mp3|mpeg|ogg|webm));base64,[a-zA-Z0-9+/=]+$/i.test(
      value.slice(0, 128)
    ) &&
    value.length > 512
  ) {
    return { safe: true };
  }

  const sample = value.slice(0, 12000);
  for (const rule of XSS_AND_INJECTION_PATTERNS) {
    if (rule.pattern.test(sample)) {
      return {
        safe: false,
        reason: rule.label,
        category: rule.category,
        severity: rule.severity,
      };
    }
  }
  return { safe: true };
}

export function inspectSecurityPayload(input: unknown, depth = 0): PayloadInspectionResult {
  if (depth > 12) {
    return {
      safe: false,
      reason: 'Excessively nested payload structure detected',
      category: 'malicious_payload',
      severity: 'high',
    };
  }

  if (input === null || input === undefined) return { safe: true };

  if (typeof input === 'string') {
    return inspectStringForThreats(input);
  }

  if (Array.isArray(input)) {
    const limit = Math.min(input.length, 300);
    for (let i = 0; i < limit; i += 1) {
      const check = inspectSecurityPayload(input[i], depth + 1);
      if (!check.safe) return check;
    }
    return { safe: true };
  }

  if (typeof input === 'object') {
    const obj = input as Record<string, unknown>;
    const keys = Object.getOwnPropertyNames(obj);
    for (const key of keys) {
      if (DANGEROUS_OBJECT_KEYS.has(key)) {
        return {
          safe: false,
          reason: `Dangerous object property "${key}" blocked`,
          category: 'malicious_payload',
          severity: 'critical',
        };
      }
      const keyCheck = inspectStringForThreats(key);
      if (!keyCheck.safe) return keyCheck;

      const valCheck = inspectSecurityPayload(obj[key], depth + 1);
      if (!valCheck.safe) return valCheck;
    }
  }

  return { safe: true };
}

export function recordServerSecurityEvent(params: {
  category: ServerThreatCategory;
  severity: ThreatSeverity;
  title: string;
  detail: string;
  ip?: string;
  path?: string;
  method?: string;
  actorUid?: string;
  actorEmail?: string;
  blocked?: boolean;
}): ServerSecurityEventRecord {
  const cleanIp = normalizeClientIp(params.ip);
  const record: ServerSecurityEventRecord = {
    id: `srv_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`,
    category: params.category,
    severity: params.severity,
    title: String(params.title || 'Security Event').trim().slice(0, 120),
    detail: String(params.detail || '').trim().slice(0, 500),
    ipMasked: maskIpAddress(cleanIp),
    rawIpKey: cleanIp,
    path: String(params.path || '/').slice(0, 140),
    method: String(params.method || 'GET').toUpperCase().slice(0, 12),
    actorUid: String(params.actorUid || '').slice(0, 128),
    actorEmail: String(params.actorEmail || '').slice(0, 150),
    blocked: Boolean(params.blocked),
    status: 'open',
    createdAtMs: Date.now(),
  };

  securityEvents.unshift(record);
  if (securityEvents.length > MAX_SECURITY_EVENTS) {
    securityEvents.length = MAX_SECURITY_EVENTS;
  }

  return record;
}

export function listServerSecurityEvents(): Array<Omit<ServerSecurityEventRecord, 'rawIpKey'>> {
  return securityEvents.map(({ rawIpKey: _omit, ...rest }) => rest);
}

export function applyServerSecurityAction(
  action: string,
  targetId?: string
): { ok: boolean; message: string } {
  if (action === 'acknowledge' && targetId) {
    const found = securityEvents.find((ev) => ev.id === targetId);
    if (!found) return { ok: false, message: 'Event not found.' };
    found.status = 'acknowledged';
    return { ok: true, message: 'Event acknowledged.' };
  }
  if (action === 'resolve' && targetId) {
    const found = securityEvents.find((ev) => ev.id === targetId);
    if (!found) return { ok: false, message: 'Event not found.' };
    found.status = 'resolved';
    return { ok: true, message: 'Event marked resolved.' };
  }
  if (action === 'delete' && targetId) {
    const idx = securityEvents.findIndex((ev) => ev.id === targetId);
    if (idx === -1) return { ok: false, message: 'Event not found.' };
    securityEvents.splice(idx, 1);
    return { ok: true, message: 'Event removed.' };
  }
  if (action === 'clear_resolved') {
    for (let i = securityEvents.length - 1; i >= 0; i -= 1) {
      if (securityEvents[i].status === 'resolved') {
        securityEvents.splice(i, 1);
      }
    }
    return { ok: true, message: 'Cleared resolved events.' };
  }
  if (action === 'unblock_ip' && targetId) {
    const removed = unblockIpAddress(targetId);
    return removed
      ? { ok: true, message: 'IP address unblocked.' }
      : { ok: false, message: 'IP block entry not found or already expired.' };
  }
  return { ok: false, message: 'Unsupported security action.' };
}

/**
 * Verifies that an incoming HTTP request carries a valid Firebase Auth ID token
 * belonging to the verified Administrator account.
 */
export async function verifyAdminAuthorizationHeader(
  authHeader: string | null | undefined
): Promise<{ ok: boolean; uid?: string; email?: string; error?: string }> {
  const token =
    typeof authHeader === 'string' && authHeader.toLowerCase().startsWith('bearer ')
      ? authHeader.slice(7).trim()
      : '';

  if (!token) {
    return { ok: false, error: 'Missing Authorization Bearer token.' };
  }

  const verified = await verifyFirebaseUserToken(token);
  if (!verified.ok || !verified.uid) {
    return { ok: false, error: verified.error || 'Invalid Firebase session token.' };
  }

  if (verified.email === BOOTSTRAPPED_ADMIN_EMAIL) {
    return { ok: true, uid: verified.uid, email: verified.email };
  }

  // Fallback check against /admins/{uid} using the verified user's own Bearer token
  const projectId = firebaseConfig.projectId;
  const databaseId = firebaseConfig.firestoreDatabaseId || '(default)';
  if (projectId) {
    try {
      const adminDocUrl = `https://firestore.googleapis.com/v1/projects/${encodeURIComponent(
        projectId
      )}/databases/${encodeURIComponent(databaseId)}/documents/admins/${encodeURIComponent(
        verified.uid
      )}`;
      const res = await fetch(adminDocUrl, {
        method: 'GET',
        headers: {
          Accept: 'application/json',
          Authorization: `Bearer ${token}`,
        },
      });
      if (res.ok) {
        return { ok: true, uid: verified.uid, email: verified.email };
      }
    } catch {
      // Ignore network error; fail closed below
    }
  }

  return { ok: false, error: 'Administrator privileges required.' };
}

/**
 * Verifies any protected API caller using Firebase Auth Bearer ID token.
 * Checks token validity via Google Identity Toolkit + verified email + active Firestore status
 * (with automatic exemption for BOOTSTRAPPED_ADMIN_EMAIL).
 */
export async function verifyAuthenticatedApiUser(
  authHeader: string | null | undefined
): Promise<{
  ok: boolean;
  status: number;
  uid?: string;
  email?: string;
  isAdmin?: boolean;
  code?: string;
  error?: string;
}> {
  const token =
    typeof authHeader === 'string' && authHeader.toLowerCase().startsWith('bearer ')
      ? authHeader.slice(7).trim()
      : '';

  if (!token || token.length < 20) {
    return {
      ok: false,
      status: 401,
      code: 'AUTH_REQUIRED',
      error: 'Authentication required. Please sign in to use this studio tool.',
    };
  }

  const apiKey = firebaseConfig.apiKey;
  if (!apiKey) {
    return {
      ok: false,
      status: 500,
      code: 'FIREBASE_CONFIG_MISSING',
      error: 'Firebase configuration missing on server.',
    };
  }

  // First try full Firebase verification (emailVerified + Firestore active user doc)
  const fullCheck = await verifyFirebaseUserToken(token);
  if (fullCheck.ok && fullCheck.uid) {
    return {
      ok: true,
      status: 200,
      uid: fullCheck.uid,
      email: fullCheck.email,
      isAdmin: fullCheck.email === BOOTSTRAPPED_ADMIN_EMAIL,
    };
  }

  // If PIN doc isn't created yet ONLY allow verified bootstrapped Admin
  try {
    const authRes = await fetch(
      `https://identitytoolkit.googleapis.com/v1/accounts:lookup?key=${encodeURIComponent(apiKey)}`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ idToken: token }),
      }
    );
    if (authRes.ok) {
      const json = (await authRes.json().catch(() => ({}))) as {
        users?: Array<{ localId?: string; email?: string; emailVerified?: boolean; disabled?: boolean }>;
      };
      const u = json?.users?.[0];
      if (u?.localId && !u.disabled && u.email === BOOTSTRAPPED_ADMIN_EMAIL) {
        return {
          ok: true,
          status: 200,
          uid: u.localId,
          email: u.email,
          isAdmin: true,
        };
      }
    }
  } catch {
    // Fall through
  }

  return {
    ok: false,
    status: fullCheck.code === 'ACCOUNT_RESTRICTED' || fullCheck.code === 'ACCOUNT_DISABLED' ? 403 : 401,
    code: fullCheck.code || 'AUTH_INVALID',
    error: fullCheck.error || 'Invalid or expired Firebase authentication token.',
  };
}

export const SECURITY_RESPONSE_HEADERS: Record<string, string> = {
  'X-Content-Type-Options': 'nosniff',
  'Referrer-Policy': 'strict-origin-when-cross-origin',
  'Permissions-Policy': 'camera=(), microphone=(self), geolocation=()',
  'Cross-Origin-Opener-Policy': 'same-origin-allow-popups',
  'X-XSS-Protection': '1; mode=block',
  'X-Robots-Tag': 'noindex',
};
