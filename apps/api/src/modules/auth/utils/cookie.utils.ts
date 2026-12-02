export type CookieSameSite = 'Strict' | 'Lax' | 'None';

export interface CookieOptions {
  httpOnly: boolean;
  secure: boolean;
  sameSite: CookieSameSite;
  path?: string;
  maxAgeSeconds?: number;
}

export const SESSION_COOKIE_NAME = 'epiqora_session';
export const CSRF_COOKIE_NAME = 'epiqora_csrf';
export const CSRF_HEADER_NAME = 'x-csrf-token';
export const DEFAULT_COOKIE_PATH = '/api/v1';

export function parseCookieHeader(
  header: string | undefined,
  name: string,
): string | null {
  if (!header || !/^[A-Za-z0-9_-]+$/.test(name)) {
    return null;
  }

  const matches = header
    .split(';')
    .map((part) => part.trim())
    .filter((part) => part.startsWith(`${name}=`));

  // Reject duplicate cookie names rather than choosing an ambiguous value.
  if (matches.length !== 1) {
    return null;
  }

  const value = matches[0].slice(name.length + 1);

  try {
    return decodeURIComponent(value);
  } catch {
    return null;
  }
}

export function serializeCookie(
  name: string,
  value: string,
  options: CookieOptions,
): string {
  if (!/^[A-Za-z0-9_-]+$/.test(name)) {
    throw new TypeError('Invalid cookie name.');
  }

  if (/[\r\n;]/.test(value)) {
    throw new TypeError('Invalid cookie value.');
  }

  const path = options.path ?? DEFAULT_COOKIE_PATH;

  if (!path.startsWith('/') || /[\r\n;]/.test(path)) {
    throw new TypeError('Invalid cookie path.');
  }

  if (
    options.sameSite === 'None' &&
    !options.secure
  ) {
    throw new TypeError('SameSite=None cookies require Secure.');
  }

  const parts = [
    `${name}=${encodeURIComponent(value)}`,
    `Path=${path}`,
    `SameSite=${options.sameSite}`,
  ];

  if (options.httpOnly) {
    parts.push('HttpOnly');
  }

  if (options.secure) {
    parts.push('Secure');
  }

  if (options.maxAgeSeconds !== undefined) {
    if (
      !Number.isSafeInteger(options.maxAgeSeconds) ||
      options.maxAgeSeconds < 0
    ) {
      throw new TypeError('Invalid cookie Max-Age.');
    }

    parts.push(`Max-Age=${options.maxAgeSeconds}`);
  }

  return parts.join('; ');
}

export function clearCookie(
  name: string,
  options: Omit<CookieOptions, 'maxAgeSeconds'>,
): string {
  return serializeCookie(name, '', {
    ...options,
    maxAgeSeconds: 0,
  }) + '; Expires=Thu, 01 Jan 1970 00:00:00 GMT';
}

export function buildSessionCookie(
  token: string,
  options: Omit<CookieOptions, 'httpOnly'>,
): string {
  return serializeCookie(SESSION_COOKIE_NAME, token, {
    ...options,
    httpOnly: true,
  });
}

export function buildCsrfCookie(
  token: string,
  options: Omit<CookieOptions, 'httpOnly'>,
): string {
  return serializeCookie(CSRF_COOKIE_NAME, token, {
    ...options,
    path: options.path ?? '/',
    httpOnly: false,
  });
}