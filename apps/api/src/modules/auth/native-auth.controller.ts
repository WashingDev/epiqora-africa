import {
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  InternalServerErrorException,
  Post,
  Req,
  Res,
  UnauthorizedException,
  UseGuards,
} from '@nestjs/common';
import { ThrottlerGuard } from '@nestjs/throttler';
import { timingSafeEqual } from 'node:crypto';
import { ConfigService } from '@nestjs/config';
import { InjectRepository } from '@nestjs/typeorm';
import type { Request, Response } from 'express';
import { Repository } from 'typeorm';

import { User } from './entities/user.entity';
import { NativeLoginDto } from './dto/native-login.dto';
import { AcceptInvitationDto } from './dto/accept-invitation.dto';
import { BootstrapAdminDto } from './dto/bootstrap-admin.dto';
import { InvitationAcceptanceService } from './services/invitations/invitation-acceptance.service';
import { BootstrapAdminService } from './services/bootstrap/bootstrap-admin.service';
import { NativeSessionGuard } from './guards/native-session/native-session.guard';
import { CsrfGuard } from './guards/csrf/csrf.guard';
import { PasswordService } from './services/password/password.service';
import { SessionService } from './services/sessions/session.service';
import { CsrfService } from './services/csrf/csrf.service';
import {
  buildCsrfCookie,
  buildSessionCookie,
  clearCookie,
  CSRF_COOKIE_NAME,
  CSRF_HEADER_NAME,
  DEFAULT_COOKIE_PATH,
  parseCookieHeader,
  SESSION_COOKIE_NAME,
  type CookieSameSite,
} from './utils/cookie.utils';

interface NativeRequest extends Request {
  user: {
    id: string;
    email: string;
  };
}

@Controller('auth')
export class NativeAuthController {
  constructor(
    @InjectRepository(User)
    private readonly userRepository: Repository<User>,
    private readonly passwordService: PasswordService,
    private readonly sessionService: SessionService,
    private readonly csrfService: CsrfService,
    private readonly configService: ConfigService,
    private readonly invitationAcceptanceService: InvitationAcceptanceService,
    private readonly bootstrapAdminService: BootstrapAdminService,
  ) {}

  @UseGuards(ThrottlerGuard)
  @Post('bootstrap-admin')
  @HttpCode(HttpStatus.CREATED)
  async bootstrapAdmin(
    @Body() body: BootstrapAdminDto,
    @Req() request: Request,
    @Res({ passthrough: true }) response: Response,
  ) {
    this.assertTrustedOrigin(request);
    response.setHeader('Cache-Control', 'no-store');

    const configuredSecret = this.configService.get<string>(
      'EPIQORA_BOOTSTRAP_SECRET',
    );

    if (!configuredSecret || Buffer.byteLength(configuredSecret, 'utf8') < 32) {
      throw new InternalServerErrorException(
        'Administrator bootstrap is not securely configured.',
      );
    }

    const suppliedSecret = request.headers['x-epiqora-bootstrap-secret'];

    if (typeof suppliedSecret !== 'string') {
      throw new UnauthorizedException('Invalid bootstrap credentials.');
    }

    const expected = Buffer.from(configuredSecret, 'utf8');
    const supplied = Buffer.from(suppliedSecret, 'utf8');

    if (
      expected.length !== supplied.length ||
      !timingSafeEqual(expected, supplied)
    ) {
      throw new UnauthorizedException('Invalid bootstrap credentials.');
    }

    return this.bootstrapAdminService.bootstrap(body);
  }
  @Post('accept-invitation')
  @HttpCode(HttpStatus.OK)
  async acceptInvitation(
    @Body() body: AcceptInvitationDto,
    @Req() request: Request,
    @Res({ passthrough: true }) response: Response,
  ) {
    this.assertTrustedOrigin(request);
    response.setHeader('Cache-Control', 'no-store');

    return this.invitationAcceptanceService.accept(body);
  }
  @Post('login')
  @HttpCode(HttpStatus.OK)
  async login(
    @Body() body: NativeLoginDto,
    @Req() request: Request,
    @Res({ passthrough: true }) response: Response,
  ) {
    this.assertTrustedOrigin(request);
    response.setHeader('Cache-Control', 'no-store');

    const cookieOptions = this.getCookieOptions();
    const email = body.email.trim().toLowerCase();

    const user = await this.userRepository.findOne({
      where: { email },
    });

    if (
      !user ||
      user.status !== 'ACTIVE' ||
      !user.passwordHash ||
      !(await this.passwordService.verify(body.password, user.passwordHash))
    ) {
      throw new UnauthorizedException('Invalid email or password.');
    }

    const issuedSession = await this.sessionService.create(user.id);

    let csrfToken: string;

    try {
      csrfToken = this.csrfService.createToken(issuedSession.token);
    } catch (error) {
      await this.sessionService.revoke(issuedSession.token);
      throw error;
    }

    const maxAgeSeconds = Math.max(
      0,
      Math.floor((issuedSession.expiresAt.getTime() - Date.now()) / 1000),
    );

    response.setHeader('Set-Cookie', [
      buildSessionCookie(issuedSession.token, {
        ...cookieOptions,
        path: DEFAULT_COOKIE_PATH,
        maxAgeSeconds,
      }),
      buildCsrfCookie(csrfToken, {
        ...cookieOptions,
        path: '/',
        maxAgeSeconds,
      }),
    ]);

    return {
      authenticated: true,
      user: {
        id: user.id,
        email: user.email,
        fullName: user.fullName,
      },
      expiresAt: issuedSession.expiresAt,
      csrfToken,
    };
  }

  @Get('session')
  @UseGuards(NativeSessionGuard)
  getSession(
    @Req() request: NativeRequest,
    @Res({ passthrough: true }) response: Response,
  ) {
    response.setHeader('Cache-Control', 'no-store');

    return {
      authenticated: true,
      user: {
        id: request.user.id,
        email: request.user.email,
      },
    };
  }

  @Get('csrf')
  @UseGuards(NativeSessionGuard)
  getCsrfToken(
    @Req() request: Request,
    @Res({ passthrough: true }) response: Response,
  ) {
    response.setHeader('Cache-Control', 'no-store');
    const cookieOptions = this.getCookieOptions();

    const sessionToken = parseCookieHeader(
      request.headers.cookie,
      SESSION_COOKIE_NAME,
    );

    if (!sessionToken) {
      throw new UnauthorizedException('A valid session is required.');
    }

    const csrfToken = this.csrfService.createToken(sessionToken);

    response.setHeader(
      'Set-Cookie',
      buildCsrfCookie(csrfToken, {
        ...this.getCookieOptions(),
        path: '/',
      }),
    );

    return {
      csrfToken,
      headerName: CSRF_HEADER_NAME,
    };
  }

  @Post('logout')
  @HttpCode(HttpStatus.OK)
  @UseGuards(NativeSessionGuard, CsrfGuard)
  async logout(
    @Req() request: Request,
    @Res({ passthrough: true }) response: Response,
  ) {
    response.setHeader('Cache-Control', 'no-store');

    const sessionToken = parseCookieHeader(
      request.headers.cookie,
      SESSION_COOKIE_NAME,
    );

    if (sessionToken) {
      await this.sessionService.revoke(sessionToken);
    }

    const cookieOptions = this.getCookieOptions();

    response.setHeader('Set-Cookie', [
      clearCookie(SESSION_COOKIE_NAME, {
        ...cookieOptions,
        httpOnly: true,
        path: DEFAULT_COOKIE_PATH,
      }),
      clearCookie(CSRF_COOKIE_NAME, {
        ...cookieOptions,
        httpOnly: false,
        path: '/',
      }),
    ]);

    return {
      authenticated: false,
      message: 'Signed out successfully.',
    };
  }

  private getCookieOptions() {
    const configuredSecure = this.configService.get<string>('COOKIE_SECURE');
    const nodeEnvironment =
      this.configService.get<string>('NODE_ENV') ?? 'development';

    let secure: boolean;

    if (configuredSecure === undefined) {
      secure = nodeEnvironment === 'production';
    } else if (configuredSecure.toLowerCase() === 'true') {
      secure = true;
    } else if (configuredSecure.toLowerCase() === 'false') {
      secure = false;
    } else {
      throw new Error('COOKIE_SECURE must be either true or false.');
    }

    if (nodeEnvironment === 'production' && !secure) {
      throw new Error('Secure authentication cookies are required in production.');
    }

    const configuredSameSite =
      this.configService.get<string>('COOKIE_SAME_SITE') ?? 'Lax';

    const normalizedSameSite =
      configuredSameSite.toLowerCase();

    const sameSiteMap: Record<string, CookieSameSite> = {
      strict: 'Strict',
      lax: 'Lax',
      none: 'None',
    };

    const sameSite = sameSiteMap[normalizedSameSite];

    if (!sameSite) {
      throw new Error('COOKIE_SAME_SITE must be Strict, Lax, or None.');
    }

    if (sameSite === 'None' && !secure) {
      throw new Error('COOKIE_SECURE must be true when COOKIE_SAME_SITE is None.');
    }

    return {
      secure,
      sameSite,
    };
  }

  private assertTrustedOrigin(request: Request): void {
    const allowedOrigin =
      this.configService.get<string>('CSRF_ALLOWED_ORIGIN') ??
      this.configService.get<string>('CORS_ORIGIN') ??
      'http://localhost:3000';

    const origin = request.headers.origin;

    if (!origin || origin !== allowedOrigin) {
      throw new UnauthorizedException('Request origin is not allowed.');
    }
  }
}
