import { describe, it, expect } from 'vitest';
import {
  AI_PROMPT_MAX_LENGTH,
  constantTimeCompare,
  isLoopbackAddress,
  validateStartupSecurity,
  evaluateRequestAuth,
  resolveAssignedRole,
  resolveAuthPepper,
  fakeSaltFor,
  toPublicUser,
  resolveClientIp,
  parseCorsAllowList,
  corsOriginFor,
  isSafeRelativeUrl,
  sanitizeRelativeUrl,
  ALLOWED_ALARM_ACTIONS,
  sanitizeAlarmData,
  sanitizeAlarmActions,
  buildPushNotificationPayload,
} from './security.mjs';

describe('server/security pure helpers', () => {
  describe('validateStartupSecurity & evaluateRequestAuth', () => {
    it('refuses startup in production when SERVER_API_SECRET is missing or whitespace', () => {
      expect(validateStartupSecurity({ nodeEnv: 'production', serverApiSecret: '' }).ok).toBe(false);
      expect(validateStartupSecurity({ nodeEnv: 'production', serverApiSecret: '   ' }).ok).toBe(false);
      expect(validateStartupSecurity({ nodeEnv: 'production', serverApiSecret: 'super-secret' })).toEqual({
        ok: true,
      });
    });

    it('allows startup in non-production without secret', () => {
      expect(validateStartupSecurity({ nodeEnv: 'development', serverApiSecret: '' })).toEqual({ ok: true });
      expect(validateStartupSecurity({ nodeEnv: undefined, serverApiSecret: '' })).toEqual({ ok: true });
    });

    it('enforces Bearer secret when SERVER_API_SECRET is configured', () => {
      const secret = 'top-secret-token-123';
      expect(
        evaluateRequestAuth({
          authHeader: '',
          serverApiSecret: secret,
          nodeEnv: 'production',
          remoteAddress: '127.0.0.1',
        })
      ).toMatchObject({ authorized: false, status: 401 });

      expect(
        evaluateRequestAuth({
          authHeader: 'Bearer ',
          serverApiSecret: secret,
          nodeEnv: 'production',
          remoteAddress: '127.0.0.1',
        })
      ).toMatchObject({ authorized: false, status: 401 });

      expect(
        evaluateRequestAuth({
          authHeader: 'Bearer wrong-token',
          serverApiSecret: secret,
          nodeEnv: 'production',
          remoteAddress: '127.0.0.1',
        })
      ).toMatchObject({ authorized: false, status: 403 });

      expect(
        evaluateRequestAuth({
          authHeader: `Bearer ${secret}`,
          serverApiSecret: secret,
          nodeEnv: 'production',
          remoteAddress: '203.0.113.10',
        })
      ).toEqual({ authorized: true, status: 200, warnLoopback: false });
    });

    it('never fails open in production even if evaluated without secret', () => {
      const decision = evaluateRequestAuth({
        authHeader: '',
        serverApiSecret: '',
        nodeEnv: 'production',
        remoteAddress: '127.0.0.1',
      });
      expect(decision.authorized).toBe(false);
      expect(decision.status).toBe(500);
    });

    it('allows only loopback addresses in non-production when no secret is set', () => {
      expect(isLoopbackAddress('127.0.0.1')).toBe(true);
      expect(isLoopbackAddress('::1')).toBe(true);
      expect(isLoopbackAddress('::ffff:127.0.0.1')).toBe(true);
      expect(isLoopbackAddress('192.168.1.25')).toBe(false);
      expect(isLoopbackAddress('10.0.0.1')).toBe(false);

      expect(
        evaluateRequestAuth({
          authHeader: '',
          serverApiSecret: '',
          nodeEnv: 'development',
          remoteAddress: '127.0.0.1',
        })
      ).toEqual({ authorized: true, status: 200, warnLoopback: true });

      expect(
        evaluateRequestAuth({
          authHeader: '',
          serverApiSecret: '',
          nodeEnv: 'development',
          remoteAddress: '::1',
        })
      ).toEqual({ authorized: true, status: 200, warnLoopback: true });

      expect(
        evaluateRequestAuth({
          authHeader: '',
          serverApiSecret: '',
          nodeEnv: 'development',
          remoteAddress: '192.168.1.25',
        })
      ).toMatchObject({ authorized: false, status: 401, warnLoopback: false });
    });
  });

  describe('resolveAssignedRole (no owner-by-username)', () => {
    it('never assigns owner based on username and requires matching OWNER_EMAIL with no existing owner', () => {
      expect(
        resolveAssignedRole({
          email: 'random@example.com',
          ownerEmail: 'Owner@Midmar.app',
          ownerExists: false,
        })
      ).toBe('user');

      expect(
        resolveAssignedRole({
          email: 'owner@midmar.app',
          ownerEmail: 'Owner@Midmar.app',
          ownerExists: false,
        })
      ).toBe('owner');

      // Second registration with same OWNER_EMAIL after an owner exists must get 'user'
      expect(
        resolveAssignedRole({
          email: 'owner@midmar.app',
          ownerEmail: 'Owner@Midmar.app',
          ownerExists: true,
        })
      ).toBe('user');

      // Unconfigured OWNER_EMAIL must never promote anyone
      expect(
        resolveAssignedRole({
          email: 'ahmadzohery@gmail.com',
          ownerEmail: '',
          ownerExists: false,
        })
      ).toBe('user');
    });
  });

  describe('fakeSaltFor & resolveAuthPepper', () => {
    it('derives pepper from AUTH_PEPPER or SERVER_API_SECRET', () => {
      expect(resolveAuthPepper({ authPepper: 'custom-pepper', serverApiSecret: 'sec' })).toBe(
        'custom-pepper'
      );

      const derived1 = resolveAuthPepper({ authPepper: '', serverApiSecret: 'sec-1' });
      const derived2 = resolveAuthPepper({ authPepper: '', serverApiSecret: 'sec-1' });
      const derived3 = resolveAuthPepper({ authPepper: '', serverApiSecret: 'sec-2' });
      expect(derived1).toBe(derived2);
      expect(derived1).not.toBe(derived3);
      expect(derived1).toMatch(/^[0-9a-f]{64}$/);
    });

    it('generates deterministic 32-char lowercase hex fake salts matching real salt format', () => {
      const pepper = 'test-pepper-value';
      const saltA1 = fakeSaltFor('UnknownUser', pepper);
      const saltA2 = fakeSaltFor('  unknownuser  ', pepper);
      const saltB = fakeSaltFor('otheruser', pepper);

      expect(saltA1).toMatch(/^[0-9a-f]{32}$/);
      expect(saltA1).toBe(saltA2);
      expect(saltA1).not.toBe(saltB);
      expect(() => fakeSaltFor('user', '')).toThrow();
    });
  });

  describe('toPublicUser', () => {
    it('whitelists only non-sensitive public fields and strips secrets', () => {
      const rawUser = {
        id: 'u_1',
        username: 'alice',
        email: 'alice@example.com',
        displayName: 'Alice',
        passwordHash: 'secret-pw-hash',
        password_hash: 'secret-pw-hash-snake',
        salt: '0123456789abcdef0123456789abcdef',
        pinHash: 'secret-pin-hash',
        pin_hash: 'secret-pin-hash-snake',
        role: 'owner',
        onboardingCompleted: 1,
        createdAt: '2026-01-01T00:00:00.000Z',
        lastLoginAt: '2026-01-02T00:00:00.000Z',
        internalFlag: 'should-not-leak',
      };

      const pub = toPublicUser(rawUser);
      expect(pub).toEqual({
        id: 'u_1',
        username: 'alice',
        email: 'alice@example.com',
        displayName: 'Alice',
        role: 'owner',
        hasPin: true,
        onboardingCompleted: true,
        createdAt: '2026-01-01T00:00:00.000Z',
        lastLoginAt: '2026-01-02T00:00:00.000Z',
      });
      expect(pub).not.toHaveProperty('passwordHash');
      expect(pub).not.toHaveProperty('password_hash');
      expect(pub).not.toHaveProperty('salt');
      expect(pub).not.toHaveProperty('pinHash');
      expect(pub).not.toHaveProperty('pin_hash');
      expect(pub).not.toHaveProperty('internalFlag');
    });

    it('normalizes unknown roles to user and handles missing pin', () => {
      const pub = toPublicUser({ id: 'u_2', username: 'bob', role: 'admin' });
      expect(pub?.role).toBe('user');
      expect(pub?.hasPin).toBe(false);
      expect(pub?.onboardingCompleted).toBe(false);
      expect(toPublicUser(null)).toBeNull();
    });
  });

  describe('resolveClientIp', () => {
    const req = {
      headers: { 'x-forwarded-for': '203.0.113.9, 10.0.0.2' },
      socket: { remoteAddress: '10.0.0.2' },
    };

    it('ignores X-Forwarded-For when TRUST_PROXY is not 1', () => {
      expect(resolveClientIp(req, false)).toBe('10.0.0.2');
      expect(resolveClientIp(req, '0')).toBe('10.0.0.2');
      expect(resolveClientIp(req, 'true')).toBe('10.0.0.2');
      expect(resolveClientIp(req, undefined)).toBe('10.0.0.2');
    });

    it('uses the first IP in X-Forwarded-For when TRUST_PROXY=1 or true', () => {
      expect(resolveClientIp(req, '1')).toBe('203.0.113.9');
      expect(resolveClientIp(req, true)).toBe('203.0.113.9');
      expect(resolveClientIp({ headers: {}, socket: { remoteAddress: '127.0.0.1' } }, '1')).toBe(
        '127.0.0.1'
      );
    });
  });

  describe('corsOriginFor & parseCorsAllowList', () => {
    it('includes Capacitor and localhost dev origins by default and echoes matching Origin', () => {
      expect(corsOriginFor('capacitor://localhost', '')).toBe('capacitor://localhost');
      expect(corsOriginFor('https://localhost', '')).toBe('https://localhost');
      expect(corsOriginFor('http://localhost:5173', '')).toBe('http://localhost:5173');
      expect(corsOriginFor('https://evil.example', '')).toBeNull();
      expect(corsOriginFor('', '')).toBeNull();
    });

    it('adds comma-separated CORS_ORIGINS and ignores wildcards', () => {
      const env = ' https://app.midmar.io/ , https://staging.midmar.io , * ';
      const list = parseCorsAllowList(env);
      expect(list.has('https://app.midmar.io')).toBe(true);
      expect(list.has('https://staging.midmar.io')).toBe(true);
      expect(list.has('*')).toBe(false);

      expect(corsOriginFor('https://app.midmar.io', env)).toBe('https://app.midmar.io');
      expect(corsOriginFor('https://other.midmar.io', env)).toBeNull();
    });
  });

  describe('isSafeRelativeUrl & sanitizeRelativeUrl', () => {
    it('accepts valid same-origin relative paths', () => {
      expect(isSafeRelativeUrl('/')).toBe(true);
      expect(isSafeRelativeUrl('/stations/quran?ayah=5#top')).toBe(true);
      expect(sanitizeRelativeUrl('/stations/prayer')).toBe('/stations/prayer');
    });

    it('rejects protocol-relative, absolute URLs, schemes, backslashes, and control chars', () => {
      expect(isSafeRelativeUrl('//evil.com')).toBe(false);
      expect(isSafeRelativeUrl('///evil.com')).toBe(false);
      expect(isSafeRelativeUrl('https://evil.com/phish')).toBe(false);
      expect(isSafeRelativeUrl('http://localhost:8080/')).toBe(false);
      expect(isSafeRelativeUrl('javascript:alert(1)')).toBe(false);
      expect(isSafeRelativeUrl('data:text/html,<h1>x</h1>')).toBe(false);
      expect(isSafeRelativeUrl('/\\evil.com')).toBe(false);
      expect(isSafeRelativeUrl('/path\r\ninject')).toBe(false);
      expect(isSafeRelativeUrl('relative/no-leading-slash')).toBe(false);
      expect(isSafeRelativeUrl('')).toBe(false);
      expect(isSafeRelativeUrl(null)).toBe(false);

      expect(sanitizeRelativeUrl('https://evil.com')).toBe('/');
      expect(sanitizeRelativeUrl('//evil.com')).toBe('/');
      expect(sanitizeRelativeUrl(undefined)).toBe('/');
    });
  });

  describe('constantTimeCompare & AI limit constant', () => {
    it('compares strings safely and exposes 8000 char AI cap', () => {
      expect(constantTimeCompare('abc', 'abc')).toBe(true);
      expect(constantTimeCompare('abc', 'abd')).toBe(false);
      expect(constantTimeCompare('abc', 'ab')).toBe(false);
      expect(constantTimeCompare(null, 'abc')).toBe(false);
      expect(AI_PROMPT_MAX_LENGTH).toBe(8000);
    });
  });

  describe('sanitizeAlarmData', () => {
    it('keeps only allowlisted keys with valid string values or numeric scheduledAt', () => {
      const input = {
        stationId: 'WORK_MICRO_SPRINT',
        prayerName: 'fajr',
        scheduledAt: 1765000000000,
        type: 'prep',
        courseId: 'course-101:part_2',
        taskId: 'task.42',
        reminderId: 'rem_99',
      };
      expect(sanitizeAlarmData(input)).toEqual(input);

      expect(
        sanitizeAlarmData({
          scheduledAt: '2026-12-06T05:00:00.000Z',
        })
      ).toEqual({
        scheduledAt: '2026-12-06T05:00:00.000Z',
      });
    });

    it('drops unknown keys, prototype pollution keys, and invalid value types or characters', () => {
      const malicious = Object.assign(Object.create(null), {
        stationId: 'GYM_ANCHOR',
        url: 'https://evil.com',
        extra: 'bad',
        prayerName: 'fajr<script>',
        courseId: 'course with spaces',
        taskId: '',
        reminderId: 'a'.repeat(65),
        type: 12345,
        scheduledAt: Number.NaN,
      });
      malicious.__proto__ = { polluted: true };

      expect(sanitizeAlarmData(malicious)).toEqual({
        stationId: 'GYM_ANCHOR',
      });

      expect(sanitizeAlarmData({ stationId: 'a'.repeat(64) })).toEqual({
        stationId: 'a'.repeat(64),
      });
      expect(sanitizeAlarmData({ scheduledAt: Infinity })).toEqual({});
      expect(sanitizeAlarmData({ scheduledAt: true })).toEqual({});
      expect(sanitizeAlarmData(null)).toEqual({});
      expect(sanitizeAlarmData(['stationId'])).toEqual({});
      expect(sanitizeAlarmData('string')).toEqual({});
      expect(sanitizeAlarmData(new Date())).toEqual({});
    });
  });

  describe('sanitizeAlarmActions', () => {
    it('accepts all allowlisted actions up to 2 items and strips extra fields', () => {
      const allActions = [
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
      ];
      expect(allActions.every((a) => ALLOWED_ALARM_ACTIONS.has(a))).toBe(true);

      const result = sanitizeAlarmActions([
        { action: 'mark_prayed', title: 'صليت في وقتها ✔', extra: 'drop-me' },
        { action: 'snooze', title: 'تذكير بعد 10د ⏰' },
        { action: 'start_task', title: 'Third action ignored' },
      ]);
      expect(result).toEqual([
        { action: 'mark_prayed', title: 'صليت في وقتها ✔' },
        { action: 'snooze', title: 'تذكير بعد 10د ⏰' },
      ]);
    });

    it('drops invalid actions, oversized/empty/control titles, and non-arrays', () => {
      const result = sanitizeAlarmActions([
        { action: 'evil_action', title: 'Click me' },
        { action: 'mark_done', title: 'a'.repeat(41) },
        { action: 'mark_done', title: '   ' },
        { action: 'mark_done', title: 'Line\nBreak' },
        { action: 'mark_done', title: 123 },
        'not-an-object',
        null,
        { action: 'start_study', title: '  ابدأ المذاكرة 🎓  ' },
      ]);
      expect(result).toEqual([{ action: 'start_study', title: 'ابدأ المذاكرة 🎓' }]);
      expect(sanitizeAlarmActions(null)).toEqual([]);
      expect(sanitizeAlarmActions({ action: 'snooze', title: 'Snooze' })).toEqual([]);
      expect(sanitizeAlarmActions([{ action: 'snooze', title: 'x'.repeat(40) }])).toEqual([
        { action: 'snooze', title: 'x'.repeat(40) },
      ]);
    });
  });

  describe('buildPushNotificationPayload', () => {
    it('preserves sanitized data, actions, and safe relative url for sw.js', () => {
      const payload = buildPushNotificationPayload({
        title: 'صلاة الفجر',
        body: 'حان الآن موعد الصلاة',
        tag: 'adhan-fajr',
        url: '/?station=HOME',
        data: {
          prayerName: 'fajr',
          scheduledAt: 1765000000000,
          injected: 'drop',
        },
        actions: [
          { action: 'mark_prayed', title: 'صليت ✔' },
          { action: 'bad_action', title: 'Bad' },
          { action: 'snooze', title: 'تأجيل ⏰' },
        ],
      });

      expect(payload).toEqual({
        title: 'صلاة الفجر',
        body: 'حان الآن موعد الصلاة',
        tag: 'adhan-fajr',
        url: '/?station=HOME',
        icon: '/icons/icon-192x192.png',
        badge: '/icons/notification-badge-96x96.png',
        data: {
          prayerName: 'fajr',
          scheduledAt: 1765000000000,
        },
        actions: [
          { action: 'mark_prayed', title: 'صليت ✔' },
          { action: 'snooze', title: 'تأجيل ⏰' },
        ],
      });
    });

    it('omits empty data/actions and sanitizes unsafe url', () => {
      const payload = buildPushNotificationPayload({
        title: 'Reminder',
        body: 'Check in',
        tag: 'checkin',
        url: 'https://evil.example/phish',
        data: { evil: 'x' },
        actions: [{ action: 'unknown', title: 'Nope' }],
      });

      expect(payload).toEqual({
        title: 'Reminder',
        body: 'Check in',
        tag: 'checkin',
        url: '/',
        icon: '/icons/icon-192x192.png',
        badge: '/icons/notification-badge-96x96.png',
      });
      expect(payload).not.toHaveProperty('data');
      expect(payload).not.toHaveProperty('actions');
    });
  });
});
