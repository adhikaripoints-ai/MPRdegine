export type SecurityAlertCategory =
  | 'permission_violation'
  | 'pin_bruteforce'
  | 'tamper_attempt'
  | 'xss_injection'
  | 'payment_tamper'
  | 'trial_tamper'
  | 'suspicious_activity';

export type SecurityAlertSeverity = 'low' | 'medium' | 'high' | 'critical';

export type SecurityAlertSource =
  | 'client_shield'
  | 'firestore_guard'
  | 'auth_guard'
  | 'payment_guard';

export type SecurityAlertStatus = 'open' | 'acknowledged' | 'resolved' | 'blocked';

export interface SecurityAlertDoc {
  alertId: string;
  category: SecurityAlertCategory;
  severity: SecurityAlertSeverity;
  title: string;
  detail: string;
  actorUid: string;
  actorEmail: string;
  source: SecurityAlertSource;
  status: SecurityAlertStatus;
  adminNote: string;
  createdAt?: any;
  updatedAt?: any;
}

export interface ServerSecurityEvent {
  id: string;
  category:
    | SecurityAlertCategory
    | 'rate_limit'
    | 'malicious_payload'
    | 'path_probe'
    | 'bot_attack';
  severity: SecurityAlertSeverity;
  title: string;
  detail: string;
  ipMasked: string;
  rawIpKey?: string;
  path: string;
  method: string;
  actorUid: string;
  actorEmail: string;
  blocked: boolean;
  status: 'open' | 'acknowledged' | 'resolved';
  createdAtMs: number;
}

export const SECURITY_CONSTRAINTS = {
  MAX_ID_LEN: 128,
  MAX_TITLE_LEN: 120,
  MAX_DETAIL_LEN: 500,
  MAX_NOTE_LEN: 300,
  MAX_EMAIL_LEN: 150,
} as const;
