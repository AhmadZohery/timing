import crypto from 'node:crypto';

export const AI_PROMPT_MAX_LENGTH = 8000;

export const DEFAULT_CORS_ORIGINS = [
  'capacitor://localhost',
  'https://localhost',
  'http://localhost:5173',
];

const LOOPBACK_ADDRESSES = new Set(['127.0.0.1', '::1', '::ffff:127.0.0.1']);

/**
 * Constant-time string comparison using SHA-256 digests and crypto.timingSafeEqual.
 */
export function constantTimeCompare(a, b) {
  if (typeof a !== 'string' || typeof b !== 'string') return false;
  const hashA = crypto.createHash('sha256').update(a).digest();
  const hashB = crypto.createHash('sha256').update(b).digest();
  return crypto.timingSafeEqual(hashA, hashB);
}

/**
 * Return true only for IPv4/IPv6 loopback peer addresses.
 */
export function isLoopbackAddress(address) {
  if (typeof address !== 'string') return false;
  const normalized = address.trim().toLowerCase();
  return LOOPBACK_ADDRESSES.has(normalized);
}

/**
 * Validate required security configuration before booting the server.
 */
export function validateStartupSecurity({ nodeEnv, serverApiSecret }) {
  const secret = typeof serverApiSecret === 'string' ? serverApiSecret.trim() : '';
  if (nodeEnv === 'production' && !secret) {
    return {
      ok: false,
      error:
        'SERVER_API_SECRET (or MIDMAR_AUTH_SECRET) must be set when NODE_ENV=production. Refusing to start.',
    };
  }
  return { ok: true };
}

/**
 * Evaluate authorization for protected server API routes.
 */
export function evaluateRequestAuth({ authHeader, serverApiSecret, nodeEnv, remoteAddress }) {
  const secret = typeof serverApiSecret === 'string' ? serverApiSecret.trim() : '';

  if (secret) {
    const header = typeof authHeader === 'string' ? authHeader : '';
    if (!header.startsWith('Bearer ')) {
      return {
        authorized: false,
        status: 401,
        error: 'Unauthorized: Missing Bearer token',
        warnLoopback: false,
      };
    }
    const token = header.slice(7).trim();
    if (!token) {
      return {
        authorized: false,
        status: 401,
        error: 'Unauthorized: Missing Bearer token',
        warnLoopback: false,
      };
    }
    if (!constantTimeCompare(token, secret)) {
      return {
        authorized: false,
        status: 403,
        error: 'Forbidden: Invalid authorization token',
        warnLoopback: false,
      };
    }
    return { authorized: true, status: 200, warnLoopback: false };
  }

  if (nodeEnv === 'production') {
    return {
      authorized: false,
      status: 500,
      error: 'Server authentication is not configured',
      warnLoopback: false,
    };
  }

  if (isLoopbackAddress(remoteAddress)) {
    return { authorized: true, status: 200, warnLoopback: true };
  }

  return {
    authorized: false,
    status: 401,
    error: 'Unauthorized: SERVER_API_SECRET required for non-loopback requests',
    warnLoopback: false,
  };
}

/**
 * Assign 'owner' only if email matches configured OWNER_EMAIL (case-insensitive)
 * and no owner exists yet; otherwise assign 'user'.
 */
export function resolveAssignedRole({ email, ownerEmail, ownerExists }) {
  const configuredOwner = typeof ownerEmail === 'string' ? ownerEmail.trim().toLowerCase() : '';
  const candidateEmail = typeof email === 'string' ? email.trim().toLowerCase() : '';

  if (configuredOwner && candidateEmail && !ownerExists && candidateEmail === configuredOwner) {
    return 'owner';
  }
  return 'user';
}

/**
 * Resolve HMAC pepper from AUTH_PEPPER, or derive deterministically from SERVER_API_SECRET.
 */
export function resolveAuthPepper({ authPepper, serverApiSecret, fallbackSecret } = {}) {
  const explicit = typeof authPepper === 'string' ? authPepper.trim() : '';
  if (explicit) return explicit;

  const secret = typeof serverApiSecret === 'string' ? serverApiSecret.trim() : '';
  if (secret) {
    return crypto.createHmac('sha256', secret).update('midmar-auth-pepper-v1').digest('hex');
  }

  if (typeof fallbackSecret === 'string' && fallbackSecret.trim()) {
    return fallbackSecret.trim();
  }

  return crypto.randomBytes(32).toString('hex');
}

/**
 * Generate a deterministic fake salt (32 lowercase hex chars, matching client 16-byte salts)
 * for unknown accounts to prevent account enumeration via requestSaltOnly.
 */
export function fakeSaltFor(identifier, pepper) {
  if (typeof pepper !== 'string' || !pepper) {
    throw new Error('Auth pepper is required for fakeSaltFor');
  }
  const normalized = String(identifier ?? '').trim().toLowerCase();
  return crypto.createHmac('sha256', pepper).update(normalized).digest('hex').slice(0, 32);
}

/**
 * Whitelist only non-sensitive public user attributes.
 */
export function toPublicUser(user) {
  if (!user || typeof user !== 'object') return null;
  return {
    id: user.id ?? null,
    username: user.username ?? '',
    email: user.email ?? '',
    displayName: user.displayName ?? user.display_name ?? user.username ?? '',
    role: user.role === 'owner' ? 'owner' : 'user',
    hasPin: Boolean(user.hasPin ?? user.pinHash ?? user.pin_hash),
    onboardingCompleted: Boolean(user.onboardingCompleted ?? user.onboarding_completed),
    createdAt: user.createdAt ?? user.created_at ?? null,
    lastLoginAt: user.lastLoginAt ?? user.last_login_at ?? null,
  };
}

/**
 * Resolve client IP for rate limiting.
 * Honors the first IP in X-Forwarded-For ONLY when trustProxy is enabled ('1' or true).
 */
export function resolveClientIp(req, trustProxy = false) {
  const isTrusted = trustProxy === true || trustProxy === '1';
  if (isTrusted) {
    const rawXff = req?.headers?.['x-forwarded-for'];
    const xffHeader = Array.isArray(rawXff) ? rawXff[0] : rawXff;
    if (typeof xffHeader === 'string') {
      const firstIp = xffHeader.split(',')[0].trim();
      if (firstIp) {
        return firstIp;
      }
    }
  }
  return req?.socket?.remoteAddress || req?.connection?.remoteAddress || 'unknown';
}

/**
 * Parse comma-separated CORS_ORIGINS combined with default local/Capacitor origins.
 */
export function parseCorsAllowList(corsOriginsEnv) {
  const allowSet = new Set(DEFAULT_CORS_ORIGINS);
  if (typeof corsOriginsEnv === 'string' && corsOriginsEnv.trim()) {
    for (const part of corsOriginsEnv.split(',')) {
      const origin = part.trim().replace(/\/+$/, '');
      if (origin && origin !== '*') {
        allowSet.add(origin);
      }
    }
  }
  return allowSet;
}

/**
 * Return matching origin if present in allow-list, otherwise null.
 */
export function corsOriginFor(requestOrigin, corsOriginsEnv) {
  if (typeof requestOrigin !== 'string') return null;
  const origin = requestOrigin.trim();
  if (!origin) return null;

  const allowSet = corsOriginsEnv instanceof Set ? corsOriginsEnv : parseCorsAllowList(corsOriginsEnv);
  return allowSet.has(origin) ? origin : null;
}

/**
 * Verify that a push notification URL is a same-origin relative path starting with '/'
 * (not '//', no backslash, no control characters, and no URL scheme).
 */
export function isSafeRelativeUrl(url) {
  if (typeof url !== 'string' || url.length === 0) return false;
  if (url !== url.trim()) return false;
  if (url.includes('\\')) return false;
  for (let i = 0; i < url.length; i++) {
    const code = url.charCodeAt(i);
    if (code < 0x20 || code === 0x7f) return false;
  }
  if (!url.startsWith('/') || url.startsWith('//')) return false;
  if (/^[a-zA-Z][a-zA-Z\d+\-.]*:/.test(url)) return false;

  try {
    const parsed = new URL(url, 'https://midmar.local');
    return (
      parsed.origin === 'https://midmar.local' &&
      parsed.pathname.startsWith('/') &&
      !parsed.pathname.startsWith('//')
    );
  } catch {
    return false;
  }
}

/**
 * Return url when it is a safe same-origin relative path, otherwise '/'.
 */
export function sanitizeRelativeUrl(url) {
  return isSafeRelativeUrl(url) ? url : '/';
}

export const ALLOWED_ALARM_DATA_KEYS = [
  'stationId',
  'prayerName',
  'scheduledAt',
  'type',
  'courseId',
  'taskId',
  'reminderId',
];

export const ALARM_DATA_MAX_VALUE_LENGTH = 64;
const ALARM_DATA_VALUE_PATTERN = /^[A-Za-z0-9_\-:.]+$/;

export const ALLOWED_ALARM_ACTIONS = new Set([
  'mark_done',
  'mark_prayed',
  'mark_late_prayer',
  'snooze',
  'start_timer',
  'defer_to_buffer',
  'open_sleep',
  'open_wird',
  'open_prayer',
  'open_checkin',
  'start_task',
  'start_study',
]);

export const ALARM_ACTION_MAX_ITEMS = 2;
export const ALARM_ACTION_MAX_TITLE_LENGTH = 40;

function isPlainObject(value) {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return false;
  const proto = Object.getPrototypeOf(value);
  return proto === Object.prototype || proto === null;
}

function hasControlChars(str) {
  for (let i = 0; i < str.length; i++) {
    const code = str.charCodeAt(i);
    if (code < 0x20 || code === 0x7f) return true;
  }
  return false;
}

/**
 * Sanitize alarm.data to an allowlisted plain object.
 * Keeps only ALLOWED_ALARM_DATA_KEYS with safe string values (<= 64 chars matching /^[A-Za-z0-9_\-:.]+$/)
 * or finite number for scheduledAt. Drops everything else.
 */
export function sanitizeAlarmData(data) {
  if (!isPlainObject(data)) return {};
  const sanitized = {};

  for (const key of ALLOWED_ALARM_DATA_KEYS) {
    if (!Object.prototype.hasOwnProperty.call(data, key)) continue;
    const value = data[key];
    if (key === 'scheduledAt' && typeof value === 'number') {
      if (Number.isFinite(value)) {
        sanitized.scheduledAt = value;
      }
      continue;
    }
    if (
      typeof value === 'string' &&
      value.length > 0 &&
      value.length <= ALARM_DATA_MAX_VALUE_LENGTH &&
      ALARM_DATA_VALUE_PATTERN.test(value)
    ) {
      sanitized[key] = value;
    }
  }

  return sanitized;
}

/**
 * Sanitize alarm.actions to at most 2 valid { action, title } entries
 * whose action is in ALLOWED_ALARM_ACTIONS and title is a non-empty string <= 40 chars.
 */
export function sanitizeAlarmActions(actions) {
  if (!Array.isArray(actions)) return [];
  const sanitized = [];

  for (const item of actions) {
    if (sanitized.length >= ALARM_ACTION_MAX_ITEMS) break;
    if (!isPlainObject(item)) continue;

    const action = item.action;
    const rawTitle = item.title;
    if (typeof action !== 'string' || !ALLOWED_ALARM_ACTIONS.has(action)) continue;
    if (typeof rawTitle !== 'string' || hasControlChars(rawTitle)) continue;

    const title = rawTitle.trim();
    if (title.length === 0 || title.length > ALARM_ACTION_MAX_TITLE_LENGTH) continue;

    sanitized.push({ action, title });
  }

  return sanitized;
}

/**
 * Build the Web Push notification payload consumed by public/sw.js.
 * Omits empty data/actions so sw.js fallback action logic remains intact.
 */
export function buildPushNotificationPayload(alarm) {
  const safeData = sanitizeAlarmData(alarm?.data);
  const safeActions = sanitizeAlarmActions(alarm?.actions);

  const payload = {
    title: alarm?.title,
    body: alarm?.body,
    tag: alarm?.tag,
    url: sanitizeRelativeUrl(alarm?.url),
    icon: '/icons/icon-192x192.png',
    badge: '/icons/notification-badge-96x96.png',
  };

  if (Object.keys(safeData).length > 0) {
    payload.data = safeData;
  }
  if (safeActions.length > 0) {
    payload.actions = safeActions;
  }

  return payload;
}
