import { ConfigService } from '@nestjs/config';
import { ForbiddenException } from '@nestjs/common';
import type { ExecutionContext, Request } from '@nestjs/common';
import { CsrfGuard } from './csrf.guard';
import { CsrfService } from '../../services/csrf/csrf.service';

describe('CsrfGuard', () => {
  const allowedOrigin = 'http://localhost:3000';

  function createGuard(verifyResult = true) {
    const csrfService = {
      verifyToken: () => verifyResult,
    } as unknown as CsrfService;

    const configService = {
      get: (key: string) =>
        key === 'CSRF_ALLOWED_ORIGIN' ? allowedOrigin : undefined,
    } as unknown as ConfigService;

    return new CsrfGuard(csrfService, configService);
  }

  function createContext(
    method: string,
    headers: Record<string, string> = {},
  ): ExecutionContext {
    const request = {
      method,
      headers,
    } as unknown as Request;

    return {
      switchToHttp: () => ({
        getRequest: () => request,
      }),
    } as unknown as ExecutionContext;
  }

  const validHeaders = {
    origin: allowedOrigin,
    cookie:
      'epiqora_session=' + 'A'.repeat(43) +
      '; epiqora_csrf=nonce.signature',
    'x-csrf-token': 'nonce.signature',
  };

  it('allows safe GET requests without CSRF headers', () => {
    expect(
      createGuard().canActivate(createContext('GET')),
    ).toBe(true);
  });

  it('rejects unsafe requests without an Origin header', () => {
    expect(() =>
      createGuard().canActivate(createContext('POST')),
    ).toThrow(ForbiddenException);
  });

  it('rejects requests from an untrusted origin', () => {
    expect(() =>
      createGuard().canActivate(
        createContext('POST', {
          ...validHeaders,
          origin: 'https://untrusted.example',
        }),
      ),
    ).toThrow(ForbiddenException);
  });

  it('rejects requests with a missing session cookie', () => {
    expect(() =>
      createGuard().canActivate(
        createContext('POST', {
          origin: allowedOrigin,
          cookie: 'epiqora_csrf=nonce.signature',
          'x-csrf-token': 'nonce.signature',
        }),
      ),
    ).toThrow(ForbiddenException);
  });

  it('rejects requests with a missing CSRF header', () => {
    expect(() =>
      createGuard().canActivate(
        createContext('POST', {
          origin: allowedOrigin,
          cookie: validHeaders.cookie,
        }),
      ),
    ).toThrow(ForbiddenException);
  });

  it('rejects requests with a missing CSRF cookie', () => {
    expect(() =>
      createGuard().canActivate(
        createContext('POST', {
          origin: allowedOrigin,
          cookie: 'epiqora_session=' + 'A'.repeat(43),
          'x-csrf-token': 'nonce.signature',
        }),
      ),
    ).toThrow(ForbiddenException);
  });

  it('rejects invalid CSRF tokens', () => {
    expect(() =>
      createGuard(false).canActivate(
        createContext('POST', validHeaders),
      ),
    ).toThrow(ForbiddenException);
  });

  it('allows a valid cookie-authenticated unsafe request', () => {
    expect(
      createGuard(true).canActivate(
        createContext('POST', validHeaders),
      ),
    ).toBe(true);
  });
});