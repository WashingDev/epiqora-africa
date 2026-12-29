import { Module } from '@nestjs/common';
import { ThrottlerModule } from '@nestjs/throttler';
import { ConfigModule } from '@nestjs/config';
import { TypeOrmModule } from '@nestjs/typeorm';

import { OrganizationMembershipsModule } from '../organization-memberships/organization-memberships.module';

import { User } from './entities/user.entity';
import { Session } from './entities/session.entity';
import { Invitation } from './entities/invitation.entity';
import { PasswordSetupToken } from './entities/password-setup-token.entity';

import { NativeSessionGuard } from './guards/native-session/native-session.guard';
import { NativeOrganizationContextGuard } from './guards/native-organization-context/native-organization-context.guard';
import { PasswordService } from './services/password/password.service';
import { SessionService } from './services/sessions/session.service';
import { CsrfService } from './services/csrf/csrf.service';
import { CsrfGuard } from './guards/csrf/csrf.guard';
import { NativeAuthController } from './native-auth.controller';
import { AuditLogsModule } from '../audit-logs/audit-logs.module';
import { InvitationAcceptanceService } from './services/invitations/invitation-acceptance.service';
import { InvitationCreationService } from './services/invitations/invitation-creation.service';
import { BootstrapAdminService } from './services/bootstrap/bootstrap-admin.service';

@Module({
  controllers: [NativeAuthController],
  imports: [
    ThrottlerModule.forRoot([{ ttl: 60000, limit: 3 }]),
    ConfigModule,
    OrganizationMembershipsModule,
    AuditLogsModule,
    TypeOrmModule.forFeature([User, Session, Invitation, PasswordSetupToken]),
  ],
  providers: [
    InvitationAcceptanceService,
    InvitationCreationService,
    BootstrapAdminService,
    NativeSessionGuard,
    NativeOrganizationContextGuard,
    PasswordService,
    SessionService,
    CsrfService,
    CsrfGuard,
  ],
  exports: [
    InvitationAcceptanceService,
    InvitationCreationService,
    BootstrapAdminService,
    NativeSessionGuard,
    NativeOrganizationContextGuard,
    PasswordService,
    SessionService,
    CsrfService,
    CsrfGuard,
  ],
})
export class AuthModule {}
