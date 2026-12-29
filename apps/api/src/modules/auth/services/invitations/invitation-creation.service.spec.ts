import {
  beforeEach,
  describe,
  expect,
  it,
  jest,
} from '@jest/globals';

import { ForbiddenException } from '@nestjs/common';
import { DataSource } from 'typeorm';

import { AuditLogsService } from '../../../audit-logs/audit-logs.service';
import { Organization } from '../../../organizations/entities/organization.entity';
import { Role } from '../../../roles/entities/role.entity';
import { Invitation } from '../../entities/invitation.entity';
import { InvitationCreationService } from './invitation-creation.service';

describe('InvitationCreationService', () => {
  const organizationId = 'organization-id';
  const roleId = 'role-id';

  const organization = {
    id: organizationId,
    name: 'Example Institution',
    isActive: true,
  };

  const baseRole = {
    id: roleId,
    name: 'Example Role',
    code: 'PUBLIC_HEALTH_ANALYST',
    organizationId: null,
    isSystemRole: true,
    isActive: true,
  };

  let service: InvitationCreationService;
  let organizationRepository: Record<string, jest.Mock>;
  let roleRepository: Record<string, jest.Mock>;
  let invitationRepository: Record<string, jest.Mock>;
  let auditLogsService: {
    record: jest.Mock;
  };
  let transaction: jest.Mock;

  beforeEach(() => {
    organizationRepository = {
      findOne: jest.fn().mockResolvedValue({ ...organization }),
    };

    roleRepository = {
      findOne: jest.fn().mockResolvedValue({ ...baseRole }),
    };

    invitationRepository = {
      findOne: jest.fn().mockResolvedValue(null),
      create: jest.fn((value: unknown) => value),
      save: jest.fn(async (value: Record<string, unknown>) => ({
        ...value,
        id: 'invitation-id',
      })),
    };

    const repositories = new Map<Function, unknown>([
      [Organization, organizationRepository],
      [Role, roleRepository],
      [Invitation, invitationRepository],
    ]);

    const manager = {
      getRepository: jest.fn((entity: Function) =>
        repositories.get(entity),
      ),
    };

    transaction = jest.fn(
      async (callback: (manager: typeof manager) => Promise<unknown>) =>
        callback(manager),
    );

    const dataSource = {
      transaction,
    };

    auditLogsService = {
      record: jest.fn().mockResolvedValue(undefined),
    };

    service = new InvitationCreationService(
      dataSource as unknown as DataSource,
      auditLogsService as unknown as AuditLogsService,
    );
  });

  it.each([
    'PUBLIC_HEALTH_ANALYST',
    'RESPONSE_COORDINATOR',
    'SURVEILLANCE_OFFICER',
  ])(
    'should create an invitation for the permitted system role %s',
    async (roleCode) => {
      roleRepository.findOne.mockResolvedValue({
        ...baseRole,
        code: roleCode,
      });

      const result = await service.create({
        email: '  MEMBER@EXAMPLE.COM  ',
        roleId,
        organizationId,
        invitedByUserId: 'admin-user-id',
      });

      expect(result.created).toBe(true);
      expect(result.invitation).toEqual(
        expect.objectContaining({
          id: 'invitation-id',
          email: 'member@example.com',
          roleId,
          expiresAt: expect.any(Date),
        }),
      );
      expect(result.token).toEqual(expect.any(String));

      expect(invitationRepository.create).toHaveBeenCalledWith(
        expect.objectContaining({
          email: 'member@example.com',
          organizationId,
          roleId,
          invitedByUserId: 'admin-user-id',
          tokenHash: expect.any(String),
          acceptedAt: null,
        }),
      );

      expect(auditLogsService.record).toHaveBeenCalledWith(
        expect.objectContaining({
          action: 'INVITATION_CREATED',
          metadata: expect.objectContaining({
            roleCode,
            email: 'member@example.com',
          }),
        }),
        expect.anything(),
      );
    },
  );

  it.each([
    {
      description: 'the Institution Administrator system role',
      role: {
        ...baseRole,
        code: 'INSTITUTION_ADMIN',
      },
    },
    {
      description: 'a custom role belonging to the same organization',
      role: {
        ...baseRole,
        code: 'CUSTOM_ORGANIZATION_ROLE',
        organizationId,
        isSystemRole: false,
      },
    },
    {
      description: 'an unapproved system role',
      role: {
        ...baseRole,
        code: 'UNAPPROVED_SYSTEM_ROLE',
      },
    },
  ])(
    'should reject $description',
    async ({ role }) => {
      roleRepository.findOne.mockResolvedValue(role);

      await expect(
        service.create({
          email: 'member@example.com',
          roleId,
          organizationId,
          invitedByUserId: 'admin-user-id',
        }),
      ).rejects.toThrow(ForbiddenException);

      expect(invitationRepository.create).not.toHaveBeenCalled();
      expect(invitationRepository.save).not.toHaveBeenCalled();
      expect(auditLogsService.record).not.toHaveBeenCalled();
    },
  );
});
