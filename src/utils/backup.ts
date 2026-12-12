import { db } from '../db/db';
import { isWebCryptoAvailable } from './cryptoFallback';
import { formatLocalDate } from './gamification';
import {
  classifyLocalKey,
  isBackupableLocalKey,
  MAX_LOCAL_TOTAL_LENGTH,
  MAX_LOCAL_VALUE_LENGTH,
} from './backupKeys';

/** Current backup format. v3 = all registry-allowlisted localStorage keys under `localData`. */
export const BACKUP_FORMAT_VERSION = 3;

export interface UniversalBackupData {
  version: number;
  exportDate: string;
  tables: Record<string, any[]>;
  /** v3+: category (a) localStorage keys (see backupKeys.ts). */
  localData?: Record<string, string>;
  /** v2 only (read on import for backwards compatibility; no longer written). */
  legacyLocalData?: Record<string, string | null>;
}

const isDevBuild = (): boolean => {
  try {
    return Boolean(import.meta.env?.DEV);
  } catch {
    return false;
  }
};

/**
 * Collect every category (a) user-data localStorage key. Secrets and transient keys are
 * never read into the backup. Unclassified `midmar_*` keys are excluded and reported in dev.
 */
export function collectBackupLocalData(): Record<string, string> {
  const localData: Record<string, string> = {};
  const unclassified: string[] = [];
  try {
    for (let i = 0; i < localStorage.length; i++) {
      const key = localStorage.key(i);
      if (!key || !key.startsWith('midmar_')) continue;
      const category = classifyLocalKey(key);
      if (category === 'user') {
        const val = localStorage.getItem(key);
        if (val !== null) localData[key] = val;
      } else if (category === 'unknown') {
        unclassified.push(key);
      }
    }
  } catch (e) {
    console.warn('Failed to read localStorage for backup:', e);
  }
  if (unclassified.length > 0 && isDevBuild()) {
    console.warn(
      `[backup] ${unclassified.length} unclassified midmar_* localStorage key(s) were NOT exported. ` +
        'Classify them in src/utils/backupKeys.ts:',
      unclassified.sort()
    );
  }
  return localData;
}

/**
 * Restore only category (a) keys from a backup's local-data map. Secret and transient keys
 * are ignored even if present (defense against crafted backups). Non-string values and
 * oversized values are skipped; restoration stops once the total size budget is exhausted.
 * Returns the number of keys written.
 */
export function restoreBackupLocalData(source: unknown): number {
  if (!source || typeof source !== 'object' || Array.isArray(source)) return 0;
  let written = 0;
  let total = 0;
  for (const [k, v] of Object.entries(source as Record<string, unknown>)) {
    if (typeof v !== 'string') continue;
    if (!isBackupableLocalKey(k)) continue;
    if (v.length > MAX_LOCAL_VALUE_LENGTH) {
      console.warn(`[backup] Skipped oversized value for ${k} (${v.length} chars).`);
      continue;
    }
    if (total + v.length > MAX_LOCAL_TOTAL_LENGTH) {
      console.warn('[backup] localStorage restore size budget exhausted; remaining keys skipped.');
      break;
    }
    try {
      localStorage.setItem(k, v);
      total += v.length;
      written++;
    } catch (e) {
      console.warn(`[backup] Failed to restore ${k}:`, e);
    }
  }
  return written;
}

/**
 * JSON replacer that drops binary values. No Dexie table stores Blob/ArrayBuffer today
 * (offline audio lives in CacheStorage, not IndexedDB), but JSON.stringify would silently
 * turn a Blob into `{}` and a typed array into an index map, so any future binary field is
 * explicitly excluded from the JSON backup rather than exported as garbage.
 */
function binarySafeReplacer(_key: string, value: unknown): unknown {
  if (typeof Blob !== 'undefined' && value instanceof Blob) return undefined;
  if (value instanceof ArrayBuffer || ArrayBuffer.isView(value)) return undefined;
  return value;
}

export async function exportDatabaseToJson(): Promise<string> {
  const tablesData: Record<string, any[]> = {};

  // Dynamically export all Dexie tables registered in the schema (16 tables)
  for (const table of db.tables) {
    try {
      const rows = await table.toArray();
      // Security: never export PIN hashes. A short PIN is cheap to brute-force offline from a
      // plaintext backup. After restore the user logs in with the password (or the server verifies the PIN).
      tablesData[table.name] =
        table.name === 'auth_accounts'
          ? rows.map((row) => {
              if (!row || typeof row !== 'object') return row;
              const { pinHash: _omitPinHash, ...rest } = row as Record<string, unknown>;
              return rest;
            })
          : rows;
    } catch (e) {
      console.warn(`Failed to export table ${table.name}:`, e);
      tablesData[table.name] = [];
    }
  }

  // Preserve all registry-allowlisted user data/settings without leaking secrets
  const backupData: UniversalBackupData = {
    version: BACKUP_FORMAT_VERSION,
    exportDate: new Date().toISOString(),
    tables: tablesData,
    localData: collectBackupLocalData(),
  };

  return JSON.stringify(backupData, binarySafeReplacer, 2);
}

export function downloadBackupFile(jsonString: string) {
  const blob = new Blob([jsonString], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  const dateStr = formatLocalDate();
  a.href = url;
  a.download = `midmar-lifeos-backup-${dateStr}.json`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

export async function importDatabaseFromJson(jsonString: string): Promise<boolean> {
  try {
    const parsed = JSON.parse(jsonString);
    const tablesData = parsed?.tables || parsed?.data;
    if (!tablesData || typeof tablesData !== 'object') {
      throw new Error('ملف النسخ الاحتياطي غير صالح');
    }

    // Mapping for backwards compatibility with v1 backups
    const legacyNameMap: Record<string, string> = {
      userState: 'user_state',
      quran: 'quran_progress',
      books: 'book_progress',
      goals: 'goals',
      dailyLogs: 'daily_logs',
      bufferQueue: 'buffer_queue',
      leads: 'leads',
      templates: 'templates',
    };

    const allTables = db.tables;
    await db.transaction('rw', allTables, async () => {
      for (const table of allTables) {
        // Look up by exact name, or by legacy key
        let records = tablesData[table.name];
        if (!records) {
          const legacyKey = Object.keys(legacyNameMap).find((k) => legacyNameMap[k] === table.name);
          if (legacyKey && tablesData[legacyKey]) {
            records = tablesData[legacyKey];
          }
        }

        if (Array.isArray(records) && records.length > 0) {
          // Tolerate malformed entries (e.g. `null`, primitives) instead of aborting the restore
          let rows = records.filter((r) => r !== null && typeof r === 'object' && !Array.isArray(r));
          if (rows.length === 0) continue;
          if (table.name === 'auth_accounts') {
            // Backups never contain PIN hashes. On a same-device restore, keep the existing local
            // PIN for the same account (same id + salt) so the user isn't forced to the password.
            const existing = (await table.toArray()) as Array<Record<string, unknown>>;
            const localPins = new Map(
              existing
                .filter((a) => typeof a.pinHash === 'string' && a.pinHash)
                .map((a) => [`${String(a.id)}|${String(a.salt)}`, a.pinHash])
            );
            rows = rows.map((row) => {
              const r = row as Record<string, unknown>;
              if (r.pinHash) return r;
              const pin = localPins.get(`${String(r.id)}|${String(r.salt)}`);
              return pin ? { ...r, pinHash: pin } : r;
            });
          }
          await table.clear();
          await table.bulkAdd(rows);
        }
      }
    });

    // Restore local preferences restricted to the category (a) registry.
    // v2 files carry `legacyLocalData`; v3+ carry `localData` (wins on conflict).
    restoreBackupLocalData(parsed.legacyLocalData);
    restoreBackupLocalData(parsed.localData);

    // Run seamless migration to ensure today's daily_logs has everything
    await migrateLocalStorageToDexie();

    return true;
  } catch (error) {
    console.error('فشل استيراد النسخة الاحتياطية:', error);
    return false;
  }
}

/**
 * Migration helper: seamlessly moves legacy localStorage wins and tomorrow anchor into Dexie daily_logs
 */
export async function migrateLocalStorageToDexie(): Promise<void> {
  try {
    const today = formatLocalDate();
    const win1 = localStorage.getItem('midmar_win_1');
    const win2 = localStorage.getItem('midmar_win_2');
    const win3 = localStorage.getItem('midmar_win_3');
    const anchor = localStorage.getItem('midmar_tomorrow_anchor');

    const wins = [win1, win2, win3].filter(Boolean) as string[];

    if (wins.length > 0 || anchor) {
      const existing = await db.daily_logs.get(today);
      if (existing) {
        await db.daily_logs.update(today, {
          wins: existing.wins && existing.wins.length > 0 ? existing.wins : wins,
          tomorrowAnchor: existing.tomorrowAnchor || anchor || undefined,
        });
      }
    }
  } catch (e) {
    console.warn('Migration of localStorage to Dexie skipped:', e);
  }
}

export interface EncryptedBackupContainer {
  encrypted: true;
  version: number;
  salt: number[];
  iv: number[];
  cipher: number[];
}

/**
 * Military-grade AES-GCM-256 encryption with PBKDF2 (100k iterations)
 * 100% Client-side sovereign privacy
 */
export async function encryptBackupPayload(plainText: string, pass: string): Promise<string> {
  if (!isWebCryptoAvailable()) {
    throw new Error('تشفير النسخ الاحتياطية يتطلب متصفحاً حديثاً يدعم Web Crypto API بالكامل. يرجى فتح الموقع في متصفح خارجي (Chrome أو Safari).');
  }
  const enc = new TextEncoder();
  const salt = crypto.getRandomValues(new Uint8Array(16));
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const keyMaterial = await crypto.subtle.importKey(
    'raw',
    enc.encode(pass),
    { name: 'PBKDF2' },
    false,
    ['deriveKey']
  );
  const key = await crypto.subtle.deriveKey(
    {
      name: 'PBKDF2',
      salt,
      iterations: 100000,
      hash: 'SHA-256',
    },
    keyMaterial,
    { name: 'AES-GCM', length: 256 },
    false,
    ['encrypt']
  );
  const cipherBuffer = await crypto.subtle.encrypt(
    { name: 'AES-GCM', iv },
    key,
    enc.encode(plainText)
  );
  const container: EncryptedBackupContainer = {
    encrypted: true,
    version: 1,
    salt: Array.from(salt),
    iv: Array.from(iv),
    cipher: Array.from(new Uint8Array(cipherBuffer)),
  };
  return JSON.stringify(container, null, 2);
}

/**
 * Decrypts an AES-GCM-256 container using user passphrase
 */
export async function decryptBackupPayload(payloadJson: string, pass: string): Promise<string> {
  const data = JSON.parse(payloadJson);
  if (!data.encrypted) return payloadJson;
  if (!isWebCryptoAvailable()) {
    throw new Error('فك تشفير النسخ الاحتياطية يتطلب متصفحاً حديثاً يدعم Web Crypto API بالكامل. يرجى فتح الموقع في متصفح خارجي (Chrome أو Safari).');
  }
  const dec = new TextDecoder();
  const enc = new TextEncoder();
  const salt = new Uint8Array(data.salt);
  const iv = new Uint8Array(data.iv);
  const cipher = new Uint8Array(data.cipher);
  const keyMaterial = await crypto.subtle.importKey(
    'raw',
    enc.encode(pass),
    { name: 'PBKDF2' },
    false,
    ['deriveKey']
  );
  const key = await crypto.subtle.deriveKey(
    {
      name: 'PBKDF2',
      salt,
      iterations: 100000,
      hash: 'SHA-256',
    },
    keyMaterial,
    { name: 'AES-GCM', length: 256 },
    false,
    ['decrypt']
  );
  const plainBuffer = await crypto.subtle.decrypt(
    { name: 'AES-GCM', iv },
    key,
    cipher
  );
  return dec.decode(plainBuffer);
}
