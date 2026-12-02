import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { PassportModule } from '@nestjs/passport';
import { TypeOrmModule } from '@nestjs/typeorm';

import { User } from './entities/user.entity';
import { Session } from './entities/session.entity';
import { Invitation } from './entities/invitation.entity';
import { PasswordSetupToken } from './entities/password-setup-token.entity';

import { JwtAuthGuard } from './guards/jwt-auth/jwt-auth.guard';
import { JwtStrategy } from './strategies/jwt.strategy';
import { PasswordService } from './services/password/password.service';
import { SessionService } from './services/sessions/session.service';
import { CsrfService } from './services/csrf/csrf.service';
import { CsrfGuard } from './guards/csrf/csrf.guard';

@Module({
  imports: [
    ConfigModule,
    TypeOrmModule.forFeature([User, Session, Invitation, PasswordSetupToken]),
    PassportModule.register({
      defaultStrategy: 'jwt',
    }),
  ],
  providers: [JwtStrategy, JwtAuthGuard, PasswordService, SessionService, CsrfService, CsrfGuard],
  exports: [PassportModule, JwtAuthGuard, PasswordService, SessionService, CsrfService, CsrfGuard],
})
export class AuthModule {}
