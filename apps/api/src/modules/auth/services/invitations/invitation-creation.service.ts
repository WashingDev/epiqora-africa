
import {
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { randomBytes, createHash } from 'crypto';
import {
  DataSource,
  IsNull,
  MoreThan,
} from 'typeorm';

import { Organization } from '../../../organizations/entities/organization.entity';
import { Role } from '../../../roles/entities/role.entity';
import { Invitation } from '../../entities/invitation.entity';
import { AuditLogsService } from '../../../audit-logs/audit-logs.service';

@Injectable()
export class InvitationCreationService {
  constructor(
    private readonly dataSource: DataSource,
    private readonly auditLogsService: AuditLogsService,
  ) {}

  async create(
    input: {
      email: string;
      roleId: string;
      organizationId: string;
      invitedByUserId: string;
    },
  ) {
    const email = input.email.trim().toLowerCase();

    const rawToken = randomBytes(32).toString('base64url');

    const tokenHash = createHash('sha256')
      .update(rawToken)
      .digest('hex');

    const now = new Date();

    const expiresAt = new Date(
      now.getTime() + 24 * 60 * 60 * 1000,
    );

    const invitation = await this.dataSource.transaction(
      async (manager) => {
        const organizationRepository =
          manager.getRepository(Organization);

        const organization = await organizationRepository.findOne({
          where: {
            id: input.organizationId,
            isActive: true,
          },
          lock: { mode: 'pessimistic_write' },
        });

        if (!organization) {
          throw new NotFoundException(
            'The active organization could not be found.',
          );
        }

        const roleRepository = manager.getRepository(Role);

        const role = await roleRepository.findOne({
          where: {
            id: input.roleId,
            isActive: true,
          },
          lock: { mode: 'pessimistic_read' },
        });

        if (
          !role ||
          (role.organizationId !== null &&
            role.organizationId !== input.organizationId)
        ) {
          throw new NotFoundException(
            'The requested active role is not available to this organization.',
          );
        }

        // Invitations are limited to approved operational system roles.
// Administrator and organization-specific custom roles are excluded.
        const invitableSystemRoleCodes = new Set([
          'PUBLIC_HEALTH_ANALYST',
          'RESPONSE_COORDINATOR',
          'SURVEILLANCE_OFFICER',
        ]);

        if (
          !role.isSystemRole ||
          !invitableSystemRoleCodes.has(role.code)
        ) {
          throw new ForbiddenException(
            'The selected role is not permitted through the invitation workflow.',
          );
        }

        const invitationRepository =
          manager.getRepository(Invitation);

        const existingInvitation =
          await invitationRepository.findOne({
            where: {
              email,
              organizationId: input.organizationId,
              acceptedAt: IsNull(),
              expiresAt: MoreThan(now),
            },
          });

        if (existingInvitation) {
          throw new ConflictException(
            'An active invitation already exists for this email address.',
          );
        }

        const createdInvitation = invitationRepository.create({
          email,
          organizationId: input.organizationId,
          roleId: role.id,
          invitedByUserId: input.invitedByUserId,
          tokenHash,
          expiresAt,
          acceptedAt: null,
        });

        const savedInvitation =
          await invitationRepository.save(createdInvitation);

        await this.auditLogsService.record(
          {
            organizationId: input.organizationId,
            actorUserId: input.invitedByUserId,
            action: 'INVITATION_CREATED',
            targetType: 'INVITATION',
            targetId: savedInvitation.id,
            metadata: {
              email,
              roleId: role.id,
              roleCode: role.code,
              expiresAt: expiresAt.toISOString(),
            },
          },
          manager,
        );

        return savedInvitation;
      },
    );

    return {
      created: true,
      invitation: {
        id: invitation.id,
        email: invitation.email,
        roleId: invitation.roleId,
        expiresAt: invitation.expiresAt,
      },
      token: rawToken,
    };
  }
}
