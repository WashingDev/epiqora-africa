import {
  CanActivate,
  ExecutionContext,
  ForbiddenException,
  Injectable,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import type { Request } from 'express';

import {
  CSRF_COOKIE_NAME,
  CSRF_HEADER_NAME,
  parseCookieHeader,
  SESSION_COOKIE_NAME,
} from '../../utils/cookie.utils';
import { CsrfService } from '../../services/csrf/csrf.service';

const SAFE_METHODS = new Set(['GET', 'HEAD', 'OPTIONS']);

@Injectable()
export class CsrfGuard implements CanActivate {
  constructor(
    private readonly csrfService: CsrfService,
    private readonly configService: ConfigService,
  ) {}

  canActivate(context: ExecutionContext): boolean {
    const request = context.switchToHttp().getRequest<Request>();
    const method = request.method.toUpperCase();

    if (SAFE_METHODS.has(method)) {
      return true;
    }

    const allowedOrigin =
      this.configService.get<string>('CSRF_ALLOWED_ORIGIN') ??
      this.configService.get<string>('CORS_ORIGIN') ??
      'http://localhost:3000';

    const origin = request.headers.origin;

    if (
      typeof origin !== 'string' ||
      !this.isExactAllowedOrigin(origin, allowedOrigin)
    ) {
      throw new ForbiddenException('Request origin is not allowed.');
    }

    const sessionToken = parseCookieHeader(
      request.headers.cookie,
      SESSION_COOKIE_NAME,
    );
    const csrfCookie = parseCookieHeader(
      request.headers.cookie,
      CSRF_COOKIE_NAME,
    );
    const csrfHeader = request.headers[CSRF_HEADER_NAME];

    if (
      !sessionToken ||
      !csrfCookie ||
      typeof csrfHeader !== 'string' ||
      !this.csrfService.verifyToken(sessionToken, csrfCookie, csrfHeader)
    ) {
      throw new ForbiddenException('CSRF validation failed.');
    }

    return true;
  }

  private isExactAllowedOrigin(
    requestOrigin: string,
    configuredOrigin: string,
  ): boolean {
    try {
      const requestUrl = new URL(requestOrigin);
      const configuredUrl = new URL(configuredOrigin);

      return (
        requestUrl.origin === requestOrigin &&
        configuredUrl.origin === configuredOrigin &&
        requestUrl.origin === configuredUrl.origin
      );
    } catch {
      return false;
    }
  }
}