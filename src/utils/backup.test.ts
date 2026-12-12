// @vitest-environment jsdom
import 'fake-indexeddb/auto';
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { afterAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { db } from '../db/db';
import { exportDatabaseToJson, importDatabaseFromJson, restoreBackupLocalData } from './backup';
import {
  classifyLocalKey,
  looksLikeSecretKey,
  MAX_LOCAL_VALUE_LENGTH,
  USER_DATA_KEYS,
  USER_DATA_PREFIXES,
} from './backupKeys';

const USER_KEYS: Record<string, string> = {
  midmar_theme: 'dark',
  midmar_lang: 'ar',
  midmar_win_1: 'shipped backup fix',
  midmar_header_pins: '["quran","gym"]',
  midmar_custom_dhikrs_v1: '[{"id":"d1","text":"سبحان الله"}]',
  midmar_calm_notifications_migrated_v1: '1',
  'midmar_muhasabah_2026-12-05': '{"score":7}',
  'midmar_sessions_2026-12-05': '3',
  midmar_active_tasbih_preset_1: '{"count":33}',
};

const SECRET_KEYS: Record<string, string> = {
  midmar_server_sync_token: 'tok_SECRET',
  midmar_ai_config: '{"apiKey":"sk-SECRET"}',
  midmar_auth_session: '{"token":"abc"}',
  midmar_auth_persistent_session: '{"token":"def"}',
  midmar_client_device_id: 'device-123',
  midmar_autolock_minutes: '0',
};

const TRANSIENT_KEYS: Record<string, string> = {
  midmar_notified_prayers_v2: '["fajr-2026-12-05"]',
  midmar_pin_attempts_map: '{"u1":5}',
  'midmar_prayer_online_2026_12_5_25.20_55.27': '{}',
  midmar_nlp_parse_cache: '{}',
  midmar_server_last_delta_sync_ts: '123',
  'midmar_anchor_injected_2026-12-05': 'true',
};

function seedLocalStorage() {
  for (const group of [USER_KEYS, SECRET_KEYS, TRANSIENT_KEYS]) {
    for (const [k, v] of Object.entries(group)) localStorage.setItem(k, v);
  }
  localStorage.setItem('unrelated_third_party', 'x');
}

async function seedDexie() {
  await db.goals.bulkAdd([
    { id: 'g1', title: 'Goal 1', category: 'spiritual', targetValue: 10, currentValue: 2, unit: 'p', startDate: '2026-01-01', etaDate: '2026-02-01', milestones: [], microSteps: [] } as any,
  ]);
  await db.daily_logs.add({ date: '2026-12-05', wins: ['a'], tomorrowAnchor: 'b' } as any);
  await db.custom_habits.add({ id: 'h1', title: 'Walk', date: '2026-12-05', category: 'body', recurrence: 'daily', completed: false, updatedAt: 1, isDeleted: false } as any);
}

async function clearAll() {
  await Promise.all(db.tables.map((t) => t.clear()));
  localStorage.clear();
}

async function snapshotTables() {
  const out: Record<string, unknown[]> = {};
  for (const t of db.tables) out[t.name] = await t.toArray();
  return out;
}

describe('backup v3 round-trip (localStorage registry + Dexie)', () => {
  beforeEach(async () => {
    await db.open();
    await clearAll();
  });

  afterAll(() => {
    db.close();
  });

  it('exports only category (a) keys and restores them; (b)/(c) stay absent', async () => {
    await seedDexie();
    seedLocalStorage();
    const before = await snapshotTables();

    const json = await exportDatabaseToJson();
    const parsed = JSON.parse(json);
    expect(parsed.version).toBe(3);
    expect(parsed.legacyLocalData).toBeUndefined();
    expect(Object.keys(parsed.localData).sort()).toEqual(Object.keys(USER_KEYS).sort());
    for (const secret of ['tok_SECRET', 'sk-SECRET', 'device-123']) {
      expect(json).not.toContain(secret);
    }

    await clearAll();
    expect(await db.goals.count()).toBe(0);

    expect(await importDatabaseFromJson(json)).toBe(true);

    for (const [k, v] of Object.entries(USER_KEYS)) expect(localStorage.getItem(k)).toBe(v);
    for (const k of [...Object.keys(SECRET_KEYS), ...Object.keys(TRANSIENT_KEYS)]) {
      expect(localStorage.getItem(k)).toBeNull();
    }
    expect(await snapshotTables()).toEqual(before);
  });

  it('never exports PIN hashes from auth_accounts', async () => {
    await db.auth_accounts.put({
      id: 'acc_1',
      username: 'tester',
      displayName: 'Tester',
      passwordHash: 'pw_hash_value',
      salt: 'salt_value',
      pinHash: 'PIN_HASH_MUST_NOT_LEAK',
      isOwner: false,
      createdAt: new Date().toISOString(),
    } as never);
    const json = await exportDatabaseToJson();
    expect(json).not.toContain('PIN_HASH_MUST_NOT_LEAK');
    const parsed = JSON.parse(json);
    const acc = parsed.tables.auth_accounts.find((a: { id: string }) => a.id === 'acc_1');
    expect(acc).toBeDefined();
    expect(acc.passwordHash).toBe('pw_hash_value');
    expect('pinHash' in acc).toBe(false);
  });

  it('keeps the local PIN on a same-device restore (same id + salt)', async () => {
    const account = {
      id: 'acc_pin',
      username: 'pinuser',
      displayName: 'Pin User',
      passwordHash: 'pw',
      salt: 'salt_same',
      pinHash: 'LOCAL_PIN_HASH',
      isOwner: false,
      createdAt: new Date().toISOString(),
    };
    await db.auth_accounts.put(account as never);
    const json = await exportDatabaseToJson();
    expect(await importDatabaseFromJson(json)).toBe(true);
    const restored = (await db.auth_accounts.get('acc_pin')) as unknown as Record<string, unknown>;
    expect(restored.pinHash).toBe('LOCAL_PIN_HASH');
  });

  it('still imports v2 backups (legacyLocalData) through the registry', async () => {
    const v2 = {
      version: 2,
      exportDate: '2026-11-01T00:00:00.000Z',
      tables: { goals: [{ id: 'g2', title: 'Legacy', category: 'learning' }] },
      legacyLocalData: {
        midmar_win_2: 'legacy win',
        midmar_luxury_theme: 'true',
        midmar_server_sync_token: 'tok_V2',
        midmar_notified_prayers_v2: '[]',
      },
    };
    expect(await importDatabaseFromJson(JSON.stringify(v2))).toBe(true);
    expect((await db.goals.get('g2'))?.title).toBe('Legacy');
    expect(localStorage.getItem('midmar_win_2')).toBe('legacy win');
    expect(localStorage.getItem('midmar_luxury_theme')).toBe('true');
    expect(localStorage.getItem('midmar_server_sync_token')).toBeNull();
    expect(localStorage.getItem('midmar_notified_prayers_v2')).toBeNull();
  });

  it('ignores secrets, transient keys, unknown keys and non-string/oversized values in crafted backups', async () => {
    const crafted = {
      version: 3,
      exportDate: '2026-12-05T00:00:00.000Z',
      tables: { goals: [null, 42, { id: 'g3', title: 'ok', category: 'career' }] },
      localData: {
        midmar_server_sync_token: 'attacker',
        midmar_ai_config: '{"apiKey":"attacker"}',
        midmar_auth_session_local: '{}',
        midmar_autolock_minutes: '0',
        midmar_pin_attempts_map: '{}',
        midmar_brand_new_unknown_key: 'x',
        evil_key: 'x',
        midmar_theme: { not: 'a string' },
        midmar_palette: 'a'.repeat(MAX_LOCAL_VALUE_LENGTH + 1),
        midmar_lang: 'en',
      },
    };
    expect(await importDatabaseFromJson(JSON.stringify(crafted))).toBe(true);
    expect(await db.goals.count()).toBe(1);
    expect(localStorage.getItem('midmar_lang')).toBe('en');
    for (const k of [
      'midmar_server_sync_token',
      'midmar_ai_config',
      'midmar_auth_session_local',
      'midmar_autolock_minutes',
      'midmar_pin_attempts_map',
      'midmar_brand_new_unknown_key',
      'evil_key',
      'midmar_theme',
      'midmar_palette',
    ]) {
      expect(localStorage.getItem(k)).toBeNull();
    }
  });

  it('rejects files without tables', async () => {
    const spy = vi.spyOn(console, 'error').mockImplementation(() => {});
    expect(await importDatabaseFromJson('{"version":3,"localData":{"midmar_lang":"en"}}')).toBe(false);
    expect(localStorage.getItem('midmar_lang')).toBeNull();
    spy.mockRestore();
  });

  it('warns (dev) about unclassified midmar_* keys and does not export them', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    localStorage.setItem('midmar_totally_new_feature', 'v');
    const parsed = JSON.parse(await exportDatabaseToJson());
    expect(parsed.localData.midmar_totally_new_feature).toBeUndefined();
    expect(warn.mock.calls.some((c) => JSON.stringify(c).includes('midmar_totally_new_feature'))).toBe(true);
    warn.mockRestore();
  });

  it('restoreBackupLocalData tolerates non-object input', () => {
    expect(restoreBackupLocalData(null)).toBe(0);
    expect(restoreBackupLocalData('x')).toBe(0);
    expect(restoreBackupLocalData(['midmar_lang'])).toBe(0);
  });
});

describe('backupKeys registry', () => {
  it('no allowlisted user key looks like a credential', () => {
    for (const k of [...USER_DATA_KEYS, ...USER_DATA_PREFIXES]) {
      expect(looksLikeSecretKey(k), k).toBe(false);
      expect(classifyLocalKey(k.endsWith('_') ? `${k}x` : k), k).toBe('user');
    }
  });

  it('every midmar_* storage key referenced in src is classified', () => {
    // Identifiers that are not storage keys: event name, download file name, and the bare
    // `midmar_` namespace prefix used by the backup scanner itself.
    const NON_STORAGE = new Set(['midmar_switch_work_mode', 'midmar_vocabulary_anki_export_', 'midmar_']);
    const srcRoot = resolve(__dirname, '..');
    const files: string[] = [];
    const walk = (dir: string) => {
      for (const name of readdirSync(dir)) {
        const p = join(dir, name);
        if (statSync(p).isDirectory()) walk(p);
        else if (/\.(ts|tsx)$/.test(name) && !/\.test\.tsx?$/.test(name) && !p.includes('backupKeys')) files.push(p);
      }
    };
    walk(srcRoot);
    const unclassified = new Set<string>();
    for (const f of files) {
      const text = readFileSync(f, 'utf8');
      for (const m of text.matchAll(/midmar_[A-Za-z0-9_]*(\$\{)?/g)) {
        const isPrefix = Boolean(m[1]) || m[0].endsWith('_');
        const base = m[0].replace('${', '');
        if (NON_STORAGE.has(base)) continue;
        // `1` also lets `midmar_win_${num}` resolve to the exact keys midmar_win_1..3
        const probe = isPrefix ? `${base}1` : base;
        if (classifyLocalKey(probe) === 'unknown') unclassified.add(base);
      }
    }
    expect([...unclassified].sort()).toEqual([]);
  });
});
