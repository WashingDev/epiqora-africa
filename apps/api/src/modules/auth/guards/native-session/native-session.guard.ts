import {
  CanActivate,
  ExecutionContext,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';

import { SessionService } from '../../services/sessions/session.service';
import {
  parseCookieHeader,
  SESSION_COOKIE_NAME,
} from '../../utils/cookie.utils';

interface NativeSessionRequest {
  headers: {
    cookie?: string | string[];
  };
  user?: {
    id: string;
    email: string;
  };
}

@Injectable()
export class NativeSessionGuard implements CanActivate {
  constructor(
    private readonly sessionService: SessionService,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const request =
      context.switchToHttp().getRequest<NativeSessionRequest>();

    const cookieHeader = request.headers.cookie;

    if (typeof cookieHeader !== 'string') {
      throw new UnauthorizedException(
        'Authentication is required.',
      );
    }

    const sessionToken = parseCookieHeader(
      cookieHeader,
      SESSION_COOKIE_NAME,
    );

    if (!sessionToken) {
      throw new UnauthorizedException(
        'Authentication is required.',
      );
    }

    const user = await this.sessionService.validate(sessionToken);

    if (!user) {
      throw new UnauthorizedException(
        'Your session is invalid or has expired.',
      );
    }

    request.user = {
      id: user.id,
      email: user.email,
    };

    return true;
  }
}
