import {
  ExecutionContext,
  UnauthorizedException,
} from '@nestjs/common';
import { beforeEach, describe, expect, it, jest } from '@jest/globals';

import { SessionService } from '../../services/sessions/session.service';
import { User } from '../../entities/user.entity';
import { NativeSessionGuard } from './native-session.guard';

describe('NativeSessionGuard', () => {
  let guard: NativeSessionGuard;

  let sessionService: {
    validate: jest.Mock<(token: string) => Promise<User | null>>;
  };

  let request: {
    headers: {
      cookie?: string | string[];
    };
    user?: {
      id: string;
      email: string;
    };
  };

  let context: ExecutionContext;

  const activeUser = {
    id: 'user-123',
    email: 'admin@example.com',
    status: 'ACTIVE',
  } as User;

  beforeEach(() => {
    sessionService = {
      validate: jest.fn<(token: string) => Promise<User | null>>(),
    };

    request = {
      headers: {
        cookie: 'epiqora_session=valid-session-token',
      },
    };

    context = {
      switchToHttp: () => ({
        getRequest: () => request,
      }),
    } as unknown as ExecutionContext;

    guard = new NativeSessionGuard(
      sessionService as unknown as SessionService,
    );
  });

  it('should authenticate a valid native session', async () => {
    sessionService.validate.mockResolvedValue(activeUser);

    await expect(guard.canActivate(context)).resolves.toBe(true);

    expect(sessionService.validate).toHaveBeenCalledWith(
      'valid-session-token',
    );

    expect(request.user).toEqual({
      id: activeUser.id,
      email: activeUser.email,
    });
  });

  it('should reject a missing cookie header', async () => {
    request.headers.cookie = undefined;

    await expect(
      guard.canActivate(context),
    ).rejects.toThrow(UnauthorizedException);

    expect(sessionService.validate).not.toHaveBeenCalled();
  });

  it('should reject an invalid session', async () => {
    sessionService.validate.mockResolvedValue(null);

    await expect(
      guard.canActivate(context),
    ).rejects.toThrow(UnauthorizedException);
  });

  it('should reject duplicate session cookies', async () => {
    request.headers.cookie =
      'epiqora_session=first; epiqora_session=second';

    await expect(
      guard.canActivate(context),
    ).rejects.toThrow(UnauthorizedException);

    expect(sessionService.validate).not.toHaveBeenCalled();
  });

  it('should reject a cookie with an invalid token shape', async () => {
    request.headers.cookie = 'epiqora_session=invalid';
    sessionService.validate.mockResolvedValue(null);

    await expect(
      guard.canActivate(context),
    ).rejects.toThrow(UnauthorizedException);
  });

  it('should reject a cookie with invalid encoding', async () => {
    request.headers.cookie = 'epiqora_session=%E0%A4%A';

    await expect(
      guard.canActivate(context),
    ).rejects.toThrow(UnauthorizedException);

    expect(sessionService.validate).not.toHaveBeenCalled();
  });
});
