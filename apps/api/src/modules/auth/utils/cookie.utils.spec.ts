import {
  buildCsrfCookie,
  buildSessionCookie,
  clearCookie,
  parseCookieHeader,
  serializeCookie,
} from './cookie.utils';

describe('Cookie utilities', () => {
  it('parses a named cookie', () => {
    expect(
      parseCookieHeader('other=value; epiqora_session=abc123', 'epiqora_session'),
    ).toBe('abc123');
  });

  it('decodes cookie values', () => {
    expect(parseCookieHeader('sample=hello%20world', 'sample')).toBe('hello world');
  });

  it('rejects duplicate cookie names', () => {
    expect(
      parseCookieHeader('epiqora_session=first; epiqora_session=second', 'epiqora_session'),
    ).toBeNull();
  });

  it('rejects malformed encoded values', () => {
    expect(parseCookieHeader('sample=%E0%A4%A', 'sample')).toBeNull();
  });

  it('creates an HttpOnly session cookie', () => {
    const cookie = buildSessionCookie('opaque-token', {
      secure: true,
      sameSite: 'Lax',
      maxAgeSeconds: 3600,
    });

    expect(cookie).toContain('HttpOnly');
    expect(cookie).toContain('Secure');
    expect(cookie).toContain('SameSite=Lax');
    expect(cookie).toContain('Path=/api/v1');
    expect(cookie).toContain('Max-Age=3600');
  });

  it('creates a readable CSRF cookie', () => {
    const cookie = buildCsrfCookie('csrf-token', {
      secure: true,
      sameSite: 'Lax',
      maxAgeSeconds: 3600,
    });

    expect(cookie).not.toContain('HttpOnly');
    expect(cookie).toContain('Secure');
  });

  it('rejects SameSite=None without Secure', () => {
    expect(() =>
      serializeCookie('sample', 'value', {
        httpOnly: true,
        secure: false,
        sameSite: 'None',
      }),
    ).toThrow('SameSite=None cookies require Secure.');
  });

  it('clears cookies using zero max age', () => {
    const cookie = clearCookie('sample', {
      httpOnly: true,
      secure: true,
      sameSite: 'Lax',
    });

    expect(cookie).toContain('Max-Age=0');
    expect(cookie).toContain('Expires=Thu, 01 Jan 1970');
  });
});