import { hashPassword, verifyPassword } from './password.js';

describe('password hashing', () => {
  it('verifies the right password only', async () => {
    const hash = await hashPassword('una clave larga');
    expect(hash).not.toContain('una clave larga');
    expect(await verifyPassword('una clave larga', hash)).toBe(true);
    expect(await verifyPassword('otra clave larga', hash)).toBe(false);
  });

  it('salts each hash', async () => {
    expect(await hashPassword('misma')).not.toBe(await hashPassword('misma'));
  });

  it('rejects malformed hashes', async () => {
    expect(await verifyPassword('x', '')).toBe(false);
    expect(await verifyPassword('x', 'md5$abc')).toBe(false);
  });
});
