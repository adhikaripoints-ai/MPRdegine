import { doc, setDoc, serverTimestamp } from 'firebase/firestore';
import { auth, db } from '../firebase';
import {
  SECURITY_CONSTRAINTS,
  SecurityAlertCategory,
  SecurityAlertSeverity,
  SecurityAlertSource,
} from '../types/security';

export interface ReportSecurityAlertParams {
  category: SecurityAlertCategory;
  severity: SecurityAlertSeverity;
  source: SecurityAlertSource;
  title: string;
  detail: string;
  actorUid?: string;
  actorEmail?: string;
  path?: string;
  blocked?: boolean;
}

const RECENT_ALERT_COOLDOWN_MS = 30_000;
const recentAlertTimestamps = new Map<string, number>();

function sanitizeForTelemetry(input: string, maxLen: number): string {
  return String(input || '')
    .replace(/</g, '[')
    .replace(/>/g, ']')
    .replace(/\b(javascript|vbscript)\s*:/gi, '[blocked-uri]:')
    .trim()
    .slice(0, maxLen);
}

/**
 * Reports a detected security intrusion or tamper attempt to:
 * 1) Server security telemetry endpoint (/api/security/report) for all callers (pre-auth & post-auth)
 * 2) Firestore /security_alerts/{alertId} when a verified Firebase user is signed in
 */
export async function reportSecurityAlert(params: ReportSecurityAlertParams): Promise<void> {
  try {
    const safeTitle = sanitizeForTelemetry(params.title, SECURITY_CONSTRAINTS.MAX_TITLE_LEN) || 'Security Alert';
    const safeDetail = sanitizeForTelemetry(params.detail, SECURITY_CONSTRAINTS.MAX_DETAIL_LEN);
    const dedupeKey = `${params.category}:${params.source}:${safeTitle}:${params.actorUid || params.actorEmail || 'anon'}`;

    const now = Date.now();
    const lastSent = recentAlertTimestamps.get(dedupeKey) || 0;
    if (now - lastSent < RECENT_ALERT_COOLDOWN_MS) {
      return;
    }
    recentAlertTimestamps.set(dedupeKey, now);

    const currentUser = auth.currentUser;
    const actorUid = (params.actorUid || currentUser?.uid || '').slice(0, SECURITY_CONSTRAINTS.MAX_ID_LEN);
    const actorEmail = sanitizeForTelemetry(
      params.actorEmail || currentUser?.email || '',
      SECURITY_CONSTRAINTS.MAX_EMAIL_LEN
    );

    // 1. Always notify server-side Security Feed (works even for unauthenticated/blocked users)
    try {
      await fetch('/api/security/report', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          category: params.category,
          severity: params.severity,
          title: safeTitle,
          detail: safeDetail,
          actorUid,
          actorEmail,
          path: typeof window !== 'undefined' ? window.location.pathname : params.path || '/',
          blocked: params.blocked ?? true,
        }),
      });
    } catch {
      // Non-blocking network fallback
    }

    // 2. Persist real-time alert directly in Firestore when user has verified identity
    if (
      currentUser?.uid &&
      currentUser.emailVerified &&
      currentUser.email &&
      actorUid === currentUser.uid
    ) {
      const alertId = `al_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`;
      await setDoc(doc(db, 'security_alerts', alertId), {
        alertId,
        category: params.category,
        severity: params.severity,
        title: safeTitle,
        detail: safeDetail,
        actorUid: currentUser.uid,
        actorEmail: currentUser.email.slice(0, SECURITY_CONSTRAINTS.MAX_EMAIL_LEN),
        source: params.source,
        status: 'open',
        adminNote: '',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
  } catch {
    // Security reporting must never break UI execution
  }
}

const CLIENT_THREAT_PATTERNS: RegExp[] = [
  /<\s*script\b/i,
  /\b(javascript|vbscript)\s*:/i,
  /\bdata\s*:\s*text\/html/i,
  /\bon(error|load|click|mouseover|focus|submit)\s*=/i,
  /__proto__|constructor\s*\[\s*["']prototype["']\s*\]/i,
];

export function containsXssOrInjection(text: string): boolean {
  if (!text || typeof text !== 'string') return false;
  const sample = text.slice(0, 12000);
  return CLIENT_THREAT_PATTERNS.some((rx) => rx.test(sample));
}

export function isValidSignedTokenShape(token: unknown): token is string {
  if (typeof token !== 'string') return false;
  const trimmed = token.trim();
  const parts = trimmed.split('.');
  return parts.length === 2 && parts[0].length >= 12 && parts[1].length >= 32;
}

export function sanitizeUploadedSvg(rawSvg: string): { safeSvg: string; hadThreat: boolean } {
  let hadThreat = false;
  let cleaned = rawSvg;

  if (/<\s*script\b/i.test(cleaned) || /<\s*foreignObject\b/i.test(cleaned)) {
    hadThreat = true;
    cleaned = cleaned.replace(/<\s*script\b[\s\S]*?<\s*\/\s*script\s*>/gi, '');
    cleaned = cleaned.replace(/<\s*script\b[^>]*\/?>/gi, '');
    cleaned = cleaned.replace(/<\s*foreignObject\b[\s\S]*?<\s*\/\s*foreignObject\s*>/gi, '');
  }

  if (/\son[a-z]+\s*=/i.test(cleaned)) {
    hadThreat = true;
    cleaned = cleaned.replace(/\son[a-z]+\s*=\s*(?:"[^"]*"|'[^']*'|[^\s>]+)/gi, '');
  }

  if (/\b(javascript|vbscript)\s*:/i.test(cleaned)) {
    hadThreat = true;
    cleaned = cleaned.replace(/\b(javascript|vbscript)\s*:[^"'\s>]*/gi, '#');
  }

  return { safeSvg: cleaned, hadThreat };
}
