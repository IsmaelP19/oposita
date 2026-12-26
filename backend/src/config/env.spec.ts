import { isLocalRequest } from '../auth/auth.guard.js';
import { readEnv, TEST_USER_EMAIL } from './env.js';

const BASE = { DATABASE_URL: 'postgresql://localhost/x' };

describe('APP_USER', () => {
  it('asks for a login unless a user is given', () => {
    expect(readEnv(BASE).fixedUser).toBeNull();
    expect(readEnv({ ...BASE, APP_USER: '' }).fixedUser).toBeNull();
  });

  it('opens the app as the owner or as the test user', () => {
    const source = { ...BASE, ADMIN_EMAIL: 'Me@Example.com' };
    expect(readEnv({ ...source, APP_USER: 'owner' }).fixedUser).toEqual({
      kind: 'owner',
      email: 'me@example.com',
    });
    expect(readEnv({ ...source, APP_USER: 'test' }).fixedUser?.email).toBe(
      TEST_USER_EMAIL,
    );
  });

  it('refuses to start with a mistake', () => {
    expect(() => readEnv({ ...BASE, APP_USER: 'owner' })).toThrow();
    expect(() => readEnv({ ...BASE, APP_USER: 'tets' })).toThrow();
  });
});

describe('isLocalRequest', () => {
  it.each([
    [{ host: 'localhost:4200', 'sec-fetch-site': 'same-origin' }, true],
    [{ host: '127.0.0.1:3000' }, true],
    [{ host: 'localhost:3000', 'sec-fetch-site': 'cross-site' }, false],
    [{ host: 'localhost:3000', 'sec-fetch-site': 'same-site' }, false],
    [{ host: 'evil.example' }, false],
    [{ host: 'localhost.evil.example' }, false],
    [{}, false],
  ])('%o: %s', (headers, expected) => {
    expect(isLocalRequest(headers)).toBe(expected);
  });
});
