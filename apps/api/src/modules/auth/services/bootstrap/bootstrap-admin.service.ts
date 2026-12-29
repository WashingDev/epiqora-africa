import {
  ConflictException,
  Injectable,
  InternalServerErrorException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { DataSource, IsNull, QueryFailedError } from 'typeorm';

import { AuditLogsService } from '../../../audit-logs/audit-logs.service';
import { AuditLog } from '../../../audit-logs/entities/audit-log.entity';
import { OrganizationMembership } from '../../../organization-memberships/entities/organization-membership.entity';
import { MembershipStatus } from '../../../organization-memberships/enums/membership-status.enum';
import { Organization } from '../../../organizations/entities/organization.entity';
import { MembershipRole } from '../../../roles/entities/membership-role.entity';
import { Role } from '../../../roles/entities/role.entity';
import { BootstrapAdminDto } from '../../dto/bootstrap-admin.dto';
import { User } from '../../entities/user.entity';
import { PasswordService } from '../password/password.service';

@Injectable()
export class BootstrapAdminService {
  constructor(
    private readonly dataSource: DataSource,
    private readonly configService: ConfigService,
    private readonly passwordService: PasswordService,
    private readonly auditLogsService: AuditLogsService,
  ) {}

  async bootstrap(dto: BootstrapAdminDto) {
    const organizationId = this.configService
      .get<string>('EPIQORA_BOOTSTRAP_ORGANIZATION_ID')
      ?.trim();

    if (!organizationId) {
      throw new InternalServerErrorException(
        'Administrator bootstrap is not configured.',
      );
    }

    const passwordHash = await this.passwordService.hash(dto.password);

    try {
      return await this.dataSource.transaction(async (manager) => {
        const organizationRepository = manager.getRepository(Organization);
        const userRepository = manager.getRepository(User);
        const roleRepository = manager.getRepository(Role);
        const membershipRepository =
          manager.getRepository(OrganizationMembership);
        const membershipRoleRepository =
          manager.getRepository(MembershipRole);
        const auditRepository = manager.getRepository(AuditLog);

        const organization = await organizationRepository.findOne({
          where: { id: organizationId, isActive: true },
          lock: { mode: 'pessimistic_write' },
        });

        if (!organization) {
          throw new ConflictException(
            'The configured bootstrap organization is unavailable.',
          );
        }

        const previousBootstrap = await auditRepository.findOne({
          where: {
            organizationId,
            action: 'ADMIN_BOOTSTRAPPED',
          },
        });

        if (previousBootstrap) {
          throw new ConflictException(
            'Administrator bootstrap has already been completed.',
          );
        }

        const role = await roleRepository.findOne({
          where: {
            code: 'INSTITUTION_ADMIN',
            isSystemRole: true,
            isActive: true,
            organizationId: IsNull(),
          },
          lock: { mode: 'pessimistic_write' },
        });

        if (!role) {
          throw new InternalServerErrorException(
            'The institution administrator role is unavailable.',
          );
        }

        const existingAssignment = await membershipRoleRepository.findOne({
          where: {
            organizationId,
            roleId: role.id,
          },
        });

        if (existingAssignment) {
          throw new ConflictException(
            'An institution administrator is already assigned to this organization.',
          );
        }

        const email = dto.email.trim().toLowerCase();

        const existingUser = await userRepository.findOne({
          where: { email },
        });

        if (existingUser) {
          throw new ConflictException(
            'An account with this email address already exists.',
          );
        }

        const now = new Date();

        const user = await userRepository.save(
          userRepository.create({
            email,
            fullName: dto.fullName.trim(),
            passwordHash,
            status: 'ACTIVE',
            emailVerifiedAt: null,
          }),
        );

        const membership = await membershipRepository.save(
          membershipRepository.create({
            organizationId,
            userId: user.id,
            keycloakUserId: null,
            status: MembershipStatus.ACTIVE,
            joinedAt: now,
          }),
        );

        const assignment = await membershipRoleRepository.save(
          membershipRoleRepository.create({
            organizationId,
            membershipId: membership.id,
            roleId: role.id,
          }),
        );

        await this.auditLogsService.record(
          {
            organizationId,
            actorUserId: user.id,
            action: 'ADMIN_BOOTSTRAPPED',
            targetType: 'USER',
            targetId: user.id,
            metadata: {
              membershipId: membership.id,
              membershipRoleId: assignment.id,
              roleId: role.id,
            },
          },
          manager,
        );

        return {
          created: true,
          user: {
            id: user.id,
            email: user.email,
            fullName: user.fullName,
          },
          organization: {
            id: organization.id,
            name: organization.name,
          },
          membership: {
            id: membership.id,
            status: membership.status,
          },
          role: {
            id: role.id,
            code: role.code,
            name: role.name,
          },
        };
      });
    } catch (error: unknown) {
      if (
        error instanceof QueryFailedError &&
        (error.driverError as { code?: string }).code === '23505'
      ) {
        throw new ConflictException(
          'The administrator account or membership already exists.',
        );
      }

      throw error;
    }
  }
}
