import 'fake-indexeddb/auto';
import { afterAll, beforeEach, describe, expect, it } from 'vitest';
import { db } from '../db/db';
import { authService, MASTER_OWNER_EMAIL, MASTER_OWNER_USERNAME } from './authService';

describe('authService PIN authentication (no master PIN override)', () => {
  beforeEach(async () => {
    await db.open();
    await db.auth_accounts.clear();
    await db.profiles.clear();
  });

  afterAll(() => {
    db.close();
  });

  it('does not seed a 1988 PIN on an owner account without a PIN', async () => {
    const salt = authService.generateSalt();
    const passwordHash = await authService.hashSecret('strong-pass-123', salt);
    await db.auth_accounts.put({
      id: 'account_owner_test',
      username: MASTER_OWNER_USERNAME,
      displayName: 'Ahmad',
      email: MASTER_OWNER_EMAIL,
      passwordHash,
      salt,
      isOwner: true,
      createdAt: new Date().toISOString(),
      lastLoginAt: new Date().toISOString(),
    });

    const owner = await authService.ensureDefaultOwnerAccount();
    expect(owner).not.toBeNull();
    expect(owner?.pinHash).toBeUndefined();

    const pin1988Res = await authService.loginWithPin('1988', 'account_owner_test');
    expect(pin1988Res.success).toBe(false);

    const password1988Res = await authService.login(MASTER_OWNER_USERNAME, '1988');
    expect(password1988Res.success).toBe(false);
  });

  it('allows normal PIN login for an account with a configured PIN and rejects 1988', async () => {
    const salt = authService.generateSalt();
    const passwordHash = await authService.hashSecret('strong-pass-123', salt);
    const pinHash = await authService.hashSecret('4321', salt);

    await db.auth_accounts.put({
      id: 'account_owner_pin',
      username: MASTER_OWNER_USERNAME,
      displayName: 'Ahmad',
      email: MASTER_OWNER_EMAIL,
      passwordHash,
      salt,
      pinHash,
      isOwner: true,
      createdAt: new Date().toISOString(),
      lastLoginAt: new Date().toISOString(),
    });

    const wrongPin = await authService.loginWithPin('1988', 'account_owner_pin');
    expect(wrongPin.success).toBe(false);

    const validPin = await authService.loginWithPin('4321', 'account_owner_pin');
    expect(validPin.success).toBe(true);
    expect(validPin.account?.id).toBe('account_owner_pin');
  });
});
