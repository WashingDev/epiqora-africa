import {
  beforeEach,
  describe,
  expect,
  it,
  jest,
} from '@jest/globals';

import {
  ConflictException,
  InternalServerErrorException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { DataSource } from 'typeorm';

import { AuditLog } from '../../../audit-logs/entities/audit-log.entity';
import { AuditLogsService } from '../../../audit-logs/audit-logs.service';
import { OrganizationMembership } from '../../../organization-memberships/entities/organization-membership.entity';
import { MembershipStatus } from '../../../organization-memberships/enums/membership-status.enum';
import { Organization } from '../../../organizations/entities/organization.entity';
import { MembershipRole } from '../../../roles/entities/membership-role.entity';
import { Role } from '../../../roles/entities/role.entity';
import { BootstrapAdminDto } from '../../dto/bootstrap-admin.dto';
import { User } from '../../entities/user.entity';
import { PasswordService } from '../password/password.service';
import { BootstrapAdminService } from './bootstrap-admin.service';

describe('BootstrapAdminService', () => {
  const organizationId = 'organization-id';

  const dto: BootstrapAdminDto = {
    email: ' ADMIN@EXAMPLE.COM ',
    fullName: ' Epiqora Admin ',
    password: 'a-strong-password-123',
  };

  const organization = {
    id: organizationId,
    name: 'Epiqora Demo Health Institution',
    isActive: true,
  };

  const role = {
    id: 'role-id',
    name: 'Institution Administrator',
    code: 'INSTITUTION_ADMIN',
    organizationId: null,
    isSystemRole: true,
    isActive: true,
  };

  let service: BootstrapAdminService;
  let transaction: jest.Mock;
  let organizationRepository: Record<string, jest.Mock>;
  let userRepository: Record<string, jest.Mock>;
  let roleRepository: Record<string, jest.Mock>;
  let membershipRepository: Record<string, jest.Mock>;
  let membershipRoleRepository: Record<string, jest.Mock>;
  let auditRepository: Record<string, jest.Mock>;
  let passwordService: { hash: jest.Mock };
  let auditLogsService: { record: jest.Mock };
  let configService: { get: jest.Mock };

  beforeEach(() => {
    organizationRepository = {
      findOne: jest.fn().mockResolvedValue({ ...organization }),
    };

    userRepository = {
      findOne: jest.fn().mockResolvedValue(null),
      create: jest.fn((value: unknown) => value),
      save: jest.fn(async (value: Record<string, unknown>) => ({
        ...value,
        id: 'user-id',
      })),
    };

    roleRepository = {
      findOne: jest.fn().mockResolvedValue({ ...role }),
    };

    membershipRepository = {
      create: jest.fn((value: unknown) => value),
      save: jest.fn(async (value: Record<string, unknown>) => ({
        ...value,
        id: 'membership-id',
      })),
    };

    membershipRoleRepository = {
      findOne: jest.fn().mockResolvedValue(null),
      create: jest.fn((value: unknown) => value),
      save: jest.fn(async (value: Record<string, unknown>) => ({
        ...value,
        id: 'membership-role-id',
      })),
    };

    auditRepository = {
      findOne: jest.fn().mockResolvedValue(null),
    };

    const repositories = new Map<Function, unknown>([
      [Organization, organizationRepository],
      [User, userRepository],
      [Role, roleRepository],
      [OrganizationMembership, membershipRepository],
      [MembershipRole, membershipRoleRepository],
      [AuditLog, auditRepository],
    ]);

    const manager = {
      getRepository: jest.fn((entity: Function) => repositories.get(entity)),
    };

    transaction = jest.fn(
      async (callback: (manager: unknown) => Promise<unknown>) =>
        callback(manager),
    );

    passwordService = {
      hash: jest.fn().mockResolvedValue('hashed-password'),
    };

    auditLogsService = {
      record: jest.fn().mockResolvedValue(undefined),
    };

    configService = {
      get: jest.fn().mockReturnValue(organizationId),
    };

    service = new BootstrapAdminService(
      { transaction } as unknown as DataSource,
      configService as unknown as ConfigService,
      passwordService as unknown as PasswordService,
      auditLogsService as unknown as AuditLogsService,
    );
  });

  it('should create the administrator, membership, role assignment and audit record', async () => {
    const result = await service.bootstrap(dto);

    expect(result).toEqual({
      created: true,
      user: {
        id: 'user-id',
        email: 'admin@example.com',
        fullName: 'Epiqora Admin',
      },
      organization: {
        id: organizationId,
        name: organization.name,
      },
      membership: {
        id: 'membership-id',
        status: MembershipStatus.ACTIVE,
      },
      role: {
        id: 'role-id',
        code: 'INSTITUTION_ADMIN',
        name: 'Institution Administrator',
      },
    });

    expect(passwordService.hash).toHaveBeenCalledWith(dto.password);

    expect(organizationRepository.findOne).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { id: organizationId, isActive: true },
        lock: { mode: 'pessimistic_write' },
      }),
    );

    expect(roleRepository.findOne).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({
          code: 'INSTITUTION_ADMIN',
          isSystemRole: true,
          isActive: true,
        }),
        lock: { mode: 'pessimistic_write' },
      }),
    );

    expect(userRepository.create).toHaveBeenCalledWith({
      email: 'admin@example.com',
      fullName: 'Epiqora Admin',
      passwordHash: 'hashed-password',
      status: 'ACTIVE',
      emailVerifiedAt: null,
    });

    expect(membershipRepository.create).toHaveBeenCalledWith(
      expect.objectContaining({
        organizationId,
        userId: 'user-id',
        keycloakUserId: null,
        status: MembershipStatus.ACTIVE,
        joinedAt: expect.any(Date),
      }),
    );

    expect(membershipRoleRepository.create).toHaveBeenCalledWith({
      organizationId,
      membershipId: 'membership-id',
      roleId: 'role-id',
    });

    expect(auditLogsService.record).toHaveBeenCalledWith(
      expect.objectContaining({
        organizationId,
        actorUserId: 'user-id',
        action: 'ADMIN_BOOTSTRAPPED',
        targetType: 'USER',
        targetId: 'user-id',
      }),
      expect.anything(),
    );
  });

  it('should fail closed when the organization configuration is missing', async () => {
    configService.get.mockReturnValue(' ');

    await expect(service.bootstrap(dto)).rejects.toThrow(
      InternalServerErrorException,
    );

    expect(passwordService.hash).not.toHaveBeenCalled();
    expect(transaction).not.toHaveBeenCalled();
  });

  it('should reject when the configured organization is unavailable', async () => {
    organizationRepository.findOne.mockResolvedValue(null);

    await expect(service.bootstrap(dto)).rejects.toThrow(ConflictException);

    expect(userRepository.save).not.toHaveBeenCalled();
    expect(auditLogsService.record).not.toHaveBeenCalled();
  });

  it('should reject when bootstrap has already been completed', async () => {
    auditRepository.findOne.mockResolvedValue({
      id: 'existing-audit-id',
      action: 'ADMIN_BOOTSTRAPPED',
    });

    await expect(service.bootstrap(dto)).rejects.toThrow(ConflictException);

    expect(roleRepository.findOne).not.toHaveBeenCalled();
    expect(userRepository.save).not.toHaveBeenCalled();
    expect(auditLogsService.record).not.toHaveBeenCalled();
  });

  it('should reject when the institution administrator role is unavailable', async () => {
    roleRepository.findOne.mockResolvedValue(null);

    await expect(service.bootstrap(dto)).rejects.toThrow(
      InternalServerErrorException,
    );

    expect(userRepository.save).not.toHaveBeenCalled();
  });

  it('should reject when an institution administrator is already assigned', async () => {
    membershipRoleRepository.findOne.mockResolvedValue({
      id: 'existing-assignment-id',
    });

    await expect(service.bootstrap(dto)).rejects.toThrow(ConflictException);

    expect(userRepository.findOne).not.toHaveBeenCalled();
    expect(userRepository.save).not.toHaveBeenCalled();
    expect(auditLogsService.record).not.toHaveBeenCalled();
  });

  it('should reject when the email address already belongs to an account', async () => {
    userRepository.findOne.mockResolvedValue({
      id: 'existing-user-id',
      email: 'admin@example.com',
    });

    await expect(service.bootstrap(dto)).rejects.toThrow(ConflictException);

    expect(userRepository.save).not.toHaveBeenCalled();
    expect(membershipRepository.save).not.toHaveBeenCalled();
    expect(auditLogsService.record).not.toHaveBeenCalled();
  });

  it('should propagate audit failures so the database transaction can roll back', async () => {
    auditLogsService.record.mockRejectedValue(
      new Error('Audit storage unavailable'),
    );

    await expect(service.bootstrap(dto)).rejects.toThrow(
      'Audit storage unavailable',
    );

    expect(userRepository.save).toHaveBeenCalled();
    expect(membershipRepository.save).toHaveBeenCalled();
    expect(membershipRoleRepository.save).toHaveBeenCalled();
  });
});