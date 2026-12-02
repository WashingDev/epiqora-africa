import {
  generateSessionToken,
  hashSessionToken,
} from './session.service';

describe('Session token utilities', () => {
  it('generates a 43-character base64url token', () => {
    const token = generateSessionToken();

    expect(token).toMatch(/^[A-Za-z0-9_-]{43}$/);
  });

  it('generates different tokens on successive calls', () => {
    expect(generateSessionToken()).not.toBe(generateSessionToken());
  });

  it('produces a 64-character SHA-256 hexadecimal digest', () => {
    expect(hashSessionToken('test-session-token')).toMatch(/^[a-f0-9]{64}$/);
  });

  it('produces the same digest for the same token', () => {
    const token = 'test-session-token';

    expect(hashSessionToken(token)).toBe(hashSessionToken(token));
  });

  it('produces different digests for different tokens', () => {
    expect(hashSessionToken('first-token')).not.toBe(
      hashSessionToken('second-token'),
    );
  });
});
