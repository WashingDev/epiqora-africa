import { createHash } from 'node:crypto';

import {
  ConflictException,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import { DataSource, IsNull, QueryFailedError } from 'typeorm';

import { AuditLogsService } from '../../../audit-logs/audit-logs.service';
import { OrganizationMembership } from '../../../organization-memberships/entities/organization-membership.entity';
import { MembershipStatus } from '../../../organization-memberships/enums/membership-status.enum';
import { Organization } from '../../../organizations/entities/organization.entity';
import { MembershipRole } from '../../../roles/entities/membership-role.entity';
import { Role } from '../../../roles/entities/role.entity';
import { AcceptInvitationDto } from '../../dto/accept-invitation.dto';
import { Invitation } from '../../entities/invitation.entity';
import { User } from '../../entities/user.entity';
import { PasswordService } from '../password/password.service';

@Injectable()
export class InvitationAcceptanceService {
  constructor(
    private readonly dataSource: DataSource,
    private readonly passwordService: PasswordService,
    private readonly auditLogsService: AuditLogsService,
  ) {}

  async accept(dto: AcceptInvitationDto) {
    const tokenHash = createHash('sha256')
      .update(dto.token)
      .digest('hex');

    try {
      return await this.dataSource.transaction(async (manager) => {
        const now = new Date();

        const invitationRepository = manager.getRepository(Invitation);
        const userRepository = manager.getRepository(User);
        const organizationRepository = manager.getRepository(Organization);
        const roleRepository = manager.getRepository(Role);
        const membershipRepository =
          manager.getRepository(OrganizationMembership);
        const membershipRoleRepository =
          manager.getRepository(MembershipRole);

        const invitation = await invitationRepository.findOne({
          where: {
            tokenHash,
            acceptedAt: IsNull(),
          },
          lock: { mode: 'pessimistic_write' },
        });

        if (
          !invitation ||
          invitation.expiresAt.getTime() <= now.getTime()
        ) {
          throw this.invalidInvitation();
        }

        const organization = await organizationRepository.findOne({
          where: {
            id: invitation.organizationId,
            isActive: true,
          },
          lock: { mode: 'pessimistic_write' },
        });

        const role = await roleRepository.findOne({
          where: {
            id: invitation.roleId,
            isActive: true,
          },
          lock: { mode: 'pessimistic_write' },
        });

        if (
          !organization ||
          !role ||
          (!role.isSystemRole &&
            role.organizationId !== invitation.organizationId) ||
          (role.isSystemRole && role.organizationId !== null)
        ) {
          throw this.invalidInvitation();
        }

        const email = invitation.email.trim().toLowerCase();

        let user = await userRepository.findOne({
          where: { email },
          lock: { mode: 'pessimistic_write' },
        });

        if (!user) {
          user = userRepository.create({
            email,
            fullName: dto.fullName,
            passwordHash: await this.passwordService.hash(dto.password),
            status: 'ACTIVE',
          });
          user = await userRepository.save(user);
        } else if (user.status === 'DISABLED') {
          throw this.invalidInvitation();
        } else if (user.status === 'ACTIVE') {
          if (
            !user.passwordHash ||
            !(await this.passwordService.verify(
              dto.password,
              user.passwordHash,
            ))
          ) {
            throw new UnauthorizedException(
              'The supplied account password is incorrect.',
            );
          }
        } else if (user.status === 'PENDING') {
          if (user.passwordHash) {
            const passwordMatches = await this.passwordService.verify(
              dto.password,
              user.passwordHash,
            );

            if (!passwordMatches) {
              throw new UnauthorizedException(
                'The supplied account password is incorrect.',
              );
            }
          } else {
            user.passwordHash = await this.passwordService.hash(dto.password);
          }

          user.status = 'ACTIVE';
          if (!user.fullName.trim()) {
            user.fullName = dto.fullName;
          }
          user = await userRepository.save(user);
        } else {
          throw this.invalidInvitation();
        }

        const existingMembership = await membershipRepository.findOne({
          where: {
            organizationId: invitation.organizationId,
            userId: user.id,
          },
          lock: { mode: 'pessimistic_write' },
        });

        if (existingMembership) {
          throw new ConflictException(
            'An account membership already exists for this organization.',
          );
        }

        const membership = await membershipRepository.save(
          membershipRepository.create({
            organizationId: invitation.organizationId,
            userId: user.id,
            keycloakUserId: null,
            status: MembershipStatus.ACTIVE,
            joinedAt: now,
          }),
        );

        const assignment = await membershipRoleRepository.save(
          membershipRoleRepository.create({
            organizationId: invitation.organizationId,
            membershipId: membership.id,
            roleId: role.id,
          }),
        );

        await this.auditLogsService.record(
          {
            organizationId: invitation.organizationId,
            actorUserId: user.id,
            action: 'INVITATION_ACCEPTED',
            targetType: 'INVITATION',
            targetId: invitation.id,
            metadata: {
              membershipId: membership.id,
              membershipRoleId: assignment.id,
              roleId: role.id,
            },
          },
          manager,
        );

        invitation.acceptedAt = now;
        await invitationRepository.save(invitation);

        return {
          accepted: true,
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
            name: role.name,
            code: role.code,
          },
        };
      });
    } catch (error: unknown) {
      if (this.isUniqueConstraintViolation(error)) {
        throw new ConflictException(
          'The invitation could not be accepted because the account or membership already exists.',
        );
      }

      throw error;
    }
  }

  private invalidInvitation(): UnauthorizedException {
    return new UnauthorizedException('The invitation is invalid or expired.');
  }

  private isUniqueConstraintViolation(error: unknown): boolean {
    if (!(error instanceof QueryFailedError)) {
      return false;
    }

    const driverError = error.driverError as { code?: string };
    return driverError.code === '23505';
  }
}
