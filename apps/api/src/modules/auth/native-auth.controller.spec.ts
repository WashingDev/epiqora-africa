import {
  beforeEach,
  describe,
  expect,
  it,
  jest,
} from '@jest/globals';

import { GUARDS_METADATA } from '@nestjs/common/constants';
import { UnauthorizedException } from '@nestjs/common';
import type { Request, Response } from 'express';
import type { Repository } from 'typeorm';

import { User } from './entities/user.entity';
import type { NativeAuthController as NativeAuthControllerType } from './native-auth.controller';
import { AcceptInvitationDto } from './dto/accept-invitation.dto';
import { BootstrapAdminDto } from './dto/bootstrap-admin.dto';
import { InvitationAcceptanceService } from './services/invitations/invitation-acceptance.service';
import { BootstrapAdminService } from './services/bootstrap/bootstrap-admin.service';
import { NativeSessionGuard } from './guards/native-session/native-session.guard';
import { CsrfGuard } from './guards/csrf/csrf.guard';
import { PasswordService } from './services/password/password.service';
import { SessionService } from './services/sessions/session.service';
import { CsrfService } from './services/csrf/csrf.service';

class MockThrottlerGuard {}

jest.unstable_mockModule('@nestjs/throttler', () => ({
  ThrottlerGuard: MockThrottlerGuard,
}));

const { NativeAuthController } = await import('./native-auth.controller');

describe('NativeAuthController', () => {
  let controller: NativeAuthControllerType;

  const user = {
    id: 'user-123',
    email: 'user@example.com',
    fullName: 'Example User',
    passwordHash: 'argon2-hash',
    status: 'ACTIVE',
  } as User;

  const expiresAt = new Date(Date.now() + 60 * 60 * 1000);

  const userRepository = {
    findOne: jest.fn<(options: unknown) => Promise<User | null>>(),
  };

  const passwordService = {
    verify: jest.fn<(password: string, hash: string) => Promise<boolean>>(),
  };

  const sessionService = {
    create: jest.fn<(userId: string) => Promise<{
      token: string;
      expiresAt: Date;
    }>>(),
    revoke: jest.fn<(token: string) => Promise<void>>(),
  };

  const csrfService = {
    createToken: jest.fn<(token: string) => string>(),
  };

  const invitationAcceptanceService = {
    accept: jest.fn<(dto: AcceptInvitationDto) => Promise<unknown>>(),
  };

  const bootstrapAdminService = {
    bootstrap: jest.fn<(dto: BootstrapAdminDto) => Promise<unknown>>(),
  };

  const configService = {
    get: jest.fn<(key: string) => string | undefined>(),
  };

  const response = {
    setHeader: jest.fn<(name: string, value: string | string[]) => Response>(),
  };

  const request = (headers: Record<string, string> = {}) =>
    ({
      headers,
    }) as unknown as Request;

  beforeEach(() => {
    jest.clearAllMocks();

    configService.get.mockImplementation((key: string) => {
      const values: Record<string, string> = {
        CSRF_ALLOWED_ORIGIN: 'http://localhost:3000',
        NODE_ENV: 'development',
        COOKIE_SAME_SITE: 'Lax',
        EPIQORA_BOOTSTRAP_SECRET: 'S'.repeat(48),
      };

      return values[key];
    });

    userRepository.findOne.mockResolvedValue(user);
    passwordService.verify.mockResolvedValue(true);

    sessionService.create.mockResolvedValue({
      token: 'A'.repeat(43),
      expiresAt,
    });

    sessionService.revoke.mockResolvedValue(undefined);
    csrfService.createToken.mockReturnValue('B'.repeat(43) + '.' + 'C'.repeat(43));

    response.setHeader.mockReturnValue(response);
    invitationAcceptanceService.accept.mockResolvedValue({ accepted: true });
    bootstrapAdminService.bootstrap.mockResolvedValue({ created: true });

    controller = new NativeAuthController(
      userRepository as unknown as Repository<User>,
      passwordService as unknown as PasswordService,
      sessionService as unknown as SessionService,
      csrfService as unknown as CsrfService,
      configService as never,
      invitationAcceptanceService as unknown as InvitationAcceptanceService,
      bootstrapAdminService as unknown as BootstrapAdminService,
    );
  });

  it('should bootstrap an administrator with a valid secret and trusted origin', async () => {
    const dto: BootstrapAdminDto = {
      email: 'admin@example.com',
      fullName: 'Epiqora Admin',
      password: 'a-secure-password-123',
    };

    const result = await controller.bootstrapAdmin(
      dto,
      request({
        origin: 'http://localhost:3000',
        'x-epiqora-bootstrap-secret': 'S'.repeat(48),
      }),
      response as unknown as Response,
    );

    expect(bootstrapAdminService.bootstrap).toHaveBeenCalledWith(dto);
    expect(response.setHeader).toHaveBeenCalledWith(
      'Cache-Control',
      'no-store',
    );
    expect(result).toEqual({ created: true });
  });

  it('should reject bootstrap without the trusted origin', async () => {
    await expect(
      controller.bootstrapAdmin(
        {
          email: 'admin@example.com',
          fullName: 'Epiqora Admin',
          password: 'a-secure-password-123',
        },
        request({
          'x-epiqora-bootstrap-secret': 'S'.repeat(48),
        }),
        response as unknown as Response,
      ),
    ).rejects.toThrow(UnauthorizedException);

    expect(bootstrapAdminService.bootstrap).not.toHaveBeenCalled();
  });

  it('should reject bootstrap when the secret header is missing', async () => {
    await expect(
      controller.bootstrapAdmin(
        {
          email: 'admin@example.com',
          fullName: 'Epiqora Admin',
          password: 'a-secure-password-123',
        },
        request({ origin: 'http://localhost:3000' }),
        response as unknown as Response,
      ),
    ).rejects.toThrow(UnauthorizedException);

    expect(bootstrapAdminService.bootstrap).not.toHaveBeenCalled();
  });

  it('should reject bootstrap with an incorrect secret', async () => {
    await expect(
      controller.bootstrapAdmin(
        {
          email: 'admin@example.com',
          fullName: 'Epiqora Admin',
          password: 'a-secure-password-123',
        },
        request({
          origin: 'http://localhost:3000',
          'x-epiqora-bootstrap-secret': 'X'.repeat(48),
        }),
        response as unknown as Response,
      ),
    ).rejects.toThrow(UnauthorizedException);

    expect(bootstrapAdminService.bootstrap).not.toHaveBeenCalled();
  });

  it('should fail closed when the configured bootstrap secret is missing', async () => {
    configService.get.mockImplementation((key: string) => {
      const values: Record<string, string> = {
        CSRF_ALLOWED_ORIGIN: 'http://localhost:3000',
      };

      return values[key];
    });

    await expect(
      controller.bootstrapAdmin(
        {
          email: 'admin@example.com',
          fullName: 'Epiqora Admin',
          password: 'a-secure-password-123',
        },
        request({
          origin: 'http://localhost:3000',
          'x-epiqora-bootstrap-secret': 'S'.repeat(48),
        }),
        response as unknown as Response,
      ),
    ).rejects.toThrow('Administrator bootstrap is not securely configured.');

    expect(bootstrapAdminService.bootstrap).not.toHaveBeenCalled();
  });
  it('should accept an invitation from the trusted origin without creating a session', async () => {
    const dto: AcceptInvitationDto = {
      token: 'T'.repeat(64),
      fullName: 'New User',
      password: 'a-strong-password-123',
    };

    const result = await controller.acceptInvitation(
      dto,
      request({ origin: 'http://localhost:3000' }),
      response as unknown as Response,
    );

    expect(invitationAcceptanceService.accept).toHaveBeenCalledWith(dto);
    expect(response.setHeader).toHaveBeenCalledWith(
      'Cache-Control',
      'no-store',
    );
    expect(result).toEqual({ accepted: true });
    expect(sessionService.create).not.toHaveBeenCalled();
  });

  it('should reject invitation acceptance without the trusted origin', async () => {
    const dto: AcceptInvitationDto = {
      token: 'T'.repeat(64),
      fullName: 'New User',
      password: 'a-strong-password-123',
    };

    await expect(
      controller.acceptInvitation(
        dto,
        request(),
        response as unknown as Response,
      ),
    ).rejects.toThrow(UnauthorizedException);

    expect(invitationAcceptanceService.accept).not.toHaveBeenCalled();
  });
  it('should be defined', () => {
    expect(controller).toBeDefined();
  });

  it('should reject login requests without the trusted origin', async () => {
    await expect(
      controller.login(
        {
          email: 'user@example.com',
          password: 'correct-password',
        },
        request(),
        response as unknown as Response,
      ),
    ).rejects.toThrow(UnauthorizedException);

    expect(userRepository.findOne).not.toHaveBeenCalled();
  });

  it('should reject unknown users with a generic authentication error', async () => {
    userRepository.findOne.mockResolvedValue(null);

    await expect(
      controller.login(
        {
          email: 'unknown@example.com',
          password: 'incorrect-password',
        },
        request({ origin: 'http://localhost:3000' }),
        response as unknown as Response,
      ),
    ).rejects.toThrow('Invalid email or password.');

    expect(passwordService.verify).not.toHaveBeenCalled();
  });

  it('should reject incorrect passwords', async () => {
    passwordService.verify.mockResolvedValue(false);

    await expect(
      controller.login(
        {
          email: 'user@example.com',
          password: 'incorrect-password',
        },
        request({ origin: 'http://localhost:3000' }),
        response as unknown as Response,
      ),
    ).rejects.toThrow('Invalid email or password.');

    expect(sessionService.create).not.toHaveBeenCalled();
  });

  it('should reject inactive accounts', async () => {
    userRepository.findOne.mockResolvedValue({
      ...user,
      status: 'DISABLED',
    } as User);

    await expect(
      controller.login(
        {
          email: 'user@example.com',
          password: 'correct-password',
        },
        request({ origin: 'http://localhost:3000' }),
        response as unknown as Response,
      ),
    ).rejects.toThrow('Invalid email or password.');

    expect(passwordService.verify).not.toHaveBeenCalled();
    expect(sessionService.create).not.toHaveBeenCalled();
  });

  it('should create a session and set session and CSRF cookies after successful login', async () => {
    const result = await controller.login(
      {
        email: ' USER@EXAMPLE.COM ',
        password: 'correct-password',
      },
      request({ origin: 'http://localhost:3000' }),
      response as unknown as Response,
    );

    expect(userRepository.findOne).toHaveBeenCalledWith({
      where: { email: 'user@example.com' },
    });

    expect(passwordService.verify).toHaveBeenCalledWith(
      'correct-password',
      'argon2-hash',
    );

    expect(sessionService.create).toHaveBeenCalledWith('user-123');
    expect(csrfService.createToken).toHaveBeenCalledWith('A'.repeat(43));

    expect(response.setHeader).toHaveBeenCalledWith(
      'Set-Cookie',
      expect.arrayContaining([
        expect.stringContaining('epiqora_session='),
        expect.stringContaining('epiqora_csrf='),
      ]),
    );

    expect(result).toMatchObject({
      authenticated: true,
      user: {
        id: 'user-123',
        email: 'user@example.com',
        fullName: 'Example User',
      },
      expiresAt,
    });

    expect(result).not.toHaveProperty('token');
  });

  it('should return the authenticated native session identity', () => {
    expect(
      controller.getSession(
        {
          user: {
            id: 'user-123',
            email: 'user@example.com',
          },
        } as never,
        response as unknown as Response,
      ),
    ).toEqual({
      authenticated: true,
      user: {
        id: 'user-123',
        email: 'user@example.com',
      },
    });
  });

  it('should issue a CSRF token for an authenticated session', () => {
    const result = controller.getCsrfToken(
      request({
        cookie: `epiqora_session=${'A'.repeat(43)}`,
      }),
      response as unknown as Response,
    );

    expect(csrfService.createToken).toHaveBeenCalledWith('A'.repeat(43));
    expect(response.setHeader).toHaveBeenCalledWith(
      'Set-Cookie',
      expect.stringContaining('epiqora_csrf='),
    );

    expect(result).toEqual({
      csrfToken: 'B'.repeat(43) + '.' + 'C'.repeat(43),
      headerName: 'x-csrf-token',
    });
  });

  it('should reject CSRF token requests without a session cookie', () => {
    expect(() =>
      controller.getCsrfToken(
        request(),
        response as unknown as Response,
      ),
    ).toThrow(UnauthorizedException);

    expect(csrfService.createToken).not.toHaveBeenCalled();
  });

  it('should revoke the session and clear both cookies on logout', async () => {
    const result = await controller.logout(
      request({
        cookie: `epiqora_session=${'A'.repeat(43)}`,
      }),
      response as unknown as Response,
    );

    expect(sessionService.revoke).toHaveBeenCalledWith('A'.repeat(43));

    const setCookieCall = response.setHeader.mock.calls.find(
      ([name]) => name === 'Set-Cookie',
    );

    expect(setCookieCall).toBeDefined();

    const cookies = setCookieCall?.[1] as string[];

    expect(cookies).toHaveLength(2);
    expect(cookies[0]).toContain('epiqora_session=');
    expect(cookies[0]).toContain('HttpOnly');
    expect(cookies[0]).toContain('Max-Age=0');

    expect(cookies[1]).toContain('epiqora_csrf=');
    expect(cookies[1]).not.toContain('HttpOnly');
    expect(cookies[1]).toContain('Max-Age=0');

    expect(result).toEqual({
      authenticated: false,
      message: 'Signed out successfully.',
    });
  });

  it('should reject invalid COOKIE_SECURE configuration before looking up a user', async () => {
    configService.get.mockImplementation((key: string) => {
      const values: Record<string, string> = {
        CSRF_ALLOWED_ORIGIN: 'http://localhost:3000',
        NODE_ENV: 'development',
        COOKIE_SAME_SITE: 'Lax',
        EPIQORA_BOOTSTRAP_SECRET: 'S'.repeat(48),
        COOKIE_SECURE: 'sometimes',
      };

      return values[key];
    });

    await expect(
      controller.login(
        {
          email: 'user@example.com',
          password: 'correct-password',
        },
        request({ origin: 'http://localhost:3000' }),
        response as unknown as Response,
      ),
    ).rejects.toThrow('COOKIE_SECURE must be either true or false.');

    expect(userRepository.findOne).not.toHaveBeenCalled();
    expect(sessionService.create).not.toHaveBeenCalled();
  });

  it('should require Secure cookies when SameSite is None', async () => {
    configService.get.mockImplementation((key: string) => {
      const values: Record<string, string> = {
        CSRF_ALLOWED_ORIGIN: 'http://localhost:3000',
        NODE_ENV: 'development',
        COOKIE_SAME_SITE: 'None',
        COOKIE_SECURE: 'false',
      };

      return values[key];
    });

    await expect(
      controller.login(
        {
          email: 'user@example.com',
          password: 'correct-password',
        },
        request({ origin: 'http://localhost:3000' }),
        response as unknown as Response,
      ),
    ).rejects.toThrow(
      'COOKIE_SECURE must be true when COOKIE_SAME_SITE is None.',
    );

    expect(userRepository.findOne).not.toHaveBeenCalled();
    expect(sessionService.create).not.toHaveBeenCalled();
  });

  it('should revoke a newly created session if CSRF token creation fails', async () => {
    csrfService.createToken.mockImplementation(() => {
      throw new Error('CSRF token creation failed.');
    });

    await expect(
      controller.login(
        {
          email: 'user@example.com',
          password: 'correct-password',
        },
        request({ origin: 'http://localhost:3000' }),
        response as unknown as Response,
      ),
    ).rejects.toThrow('CSRF token creation failed.');

    expect(sessionService.create).toHaveBeenCalledWith('user-123');
    expect(sessionService.revoke).toHaveBeenCalledWith('A'.repeat(43));
  });
  it('should apply NativeSessionGuard and CsrfGuard to logout', () => {
    const guards = Reflect.getMetadata(
      GUARDS_METADATA,
      NativeAuthController.prototype.logout,
    );

    expect(guards).toEqual([
      NativeSessionGuard,
      CsrfGuard,
    ]);
  });
  it('should apply ThrottlerGuard to bootstrap-admin', () => {
    const guards = Reflect.getMetadata(
      GUARDS_METADATA,
      NativeAuthController.prototype.bootstrapAdmin,
    );

    expect(guards).toContain(MockThrottlerGuard);
  });
});