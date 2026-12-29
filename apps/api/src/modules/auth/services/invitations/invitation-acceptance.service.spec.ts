import { createHash } from 'node:crypto';

import {
  beforeEach,
  describe,
  expect,
  it,
  jest,
} from '@jest/globals';

import { ConflictException, UnauthorizedException } from '@nestjs/common';
import { DataSource } from 'typeorm';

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
import { InvitationAcceptanceService } from './invitation-acceptance.service';

describe('InvitationAcceptanceService', () => {
  const token = 'T'.repeat(64);
  const dto: AcceptInvitationDto = {
    token,
    fullName: 'New User',
    password: 'a-strong-password-123',
  };

  const invitation = {
    id: 'invitation-id',
    email: ' NEW.USER@example.com ',
    organizationId: 'organization-id',
    roleId: 'role-id',
    tokenHash: createHash('sha256').update(token).digest('hex'),
    expiresAt: new Date(Date.now() + 60_000),
    acceptedAt: null,
  };

  const organization = {
    id: 'organization-id',
    name: 'Example Institution',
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

  let service: InvitationAcceptanceService;
  let transaction: jest.Mock;
  let invitationRepository: Record<string, jest.Mock>;
  let userRepository: Record<string, jest.Mock>;
  let organizationRepository: Record<string, jest.Mock>;
  let roleRepository: Record<string, jest.Mock>;
  let membershipRepository: Record<string, jest.Mock>;
  let membershipRoleRepository: Record<string, jest.Mock>;
  let passwordService: {
    hash: jest.Mock;
    verify: jest.Mock;
  };
  let auditLogsService: {
    record: jest.Mock;
  };

  beforeEach(() => {
    invitationRepository = {
      findOne: jest.fn().mockResolvedValue({ ...invitation }),
      create: jest.fn((value: unknown) => value),
      save: jest.fn(async (value: unknown) => value),
    };

    userRepository = {
      findOne: jest.fn().mockResolvedValue(null),
      create: jest.fn((value: unknown) => value),
      save: jest.fn(async (value: Record<string, unknown>) => ({
        ...value,
        id: value.id ?? 'user-id',
      })),
    };

    organizationRepository = {
      findOne: jest.fn().mockResolvedValue({ ...organization }),
    };

    roleRepository = {
      findOne: jest.fn().mockResolvedValue({ ...role }),
    };

    membershipRepository = {
      findOne: jest.fn().mockResolvedValue(null),
      create: jest.fn((value: unknown) => value),
      save: jest.fn(async (value: Record<string, unknown>) => ({
        ...value,
        id: 'membership-id',
      })),
    };

    membershipRoleRepository = {
      create: jest.fn((value: unknown) => value),
      save: jest.fn(async (value: Record<string, unknown>) => ({
        ...value,
        id: 'membership-role-id',
      })),
    };

    const repositories = new Map<Function, unknown>([
      [Invitation, invitationRepository],
      [User, userRepository],
      [Organization, organizationRepository],
      [Role, roleRepository],
      [OrganizationMembership, membershipRepository],
      [MembershipRole, membershipRoleRepository],
    ]);

    const manager = {
      getRepository: jest.fn((entity: Function) => repositories.get(entity)),
    };

    transaction = jest.fn(
      async (callback: (manager: unknown) => Promise<unknown>) =>
        callback(manager),
    );

    const dataSource = {
      transaction,
    };

    passwordService = {
      hash: jest.fn().mockResolvedValue('hashed-password'),
      verify: jest.fn().mockResolvedValue(true),
    };

    auditLogsService = {
      record: jest.fn().mockResolvedValue(undefined),
    };

    service = new InvitationAcceptanceService(
      dataSource as unknown as DataSource,
      passwordService as unknown as PasswordService,
      auditLogsService as unknown as AuditLogsService,
    );
  });

  it('should create a new account, membership and role assignment', async () => {
    const result = await service.accept(dto);

    expect(result).toEqual({
      accepted: true,
      user: {
        id: 'user-id',
        email: 'new.user@example.com',
        fullName: 'New User',
      },
      organization: {
        id: 'organization-id',
        name: 'Example Institution',
      },
      membership: {
        id: 'membership-id',
        status: MembershipStatus.ACTIVE,
      },
      role: {
        id: 'role-id',
        name: 'Institution Administrator',
        code: 'INSTITUTION_ADMIN',
      },
    });

    expect(invitationRepository.findOne).toHaveBeenCalledWith(
      expect.objectContaining({
        where: {
          tokenHash: createHash('sha256').update(token).digest('hex'),
          acceptedAt: expect.anything(),
        },
      }),
    );

    expect(passwordService.hash).toHaveBeenCalledWith(dto.password);
    expect(userRepository.create).toHaveBeenCalledWith({
      email: 'new.user@example.com',
      fullName: dto.fullName,
      passwordHash: 'hashed-password',
      status: 'ACTIVE',
    });

    expect(membershipRepository.create).toHaveBeenCalledWith(
      expect.objectContaining({
        organizationId: 'organization-id',
        userId: 'user-id',
        keycloakUserId: null,
        status: MembershipStatus.ACTIVE,
      }),
    );

    expect(membershipRoleRepository.create).toHaveBeenCalledWith({
      organizationId: 'organization-id',
      membershipId: 'membership-id',
      roleId: 'role-id',
    });

    expect(auditLogsService.record).toHaveBeenCalledWith(
      expect.objectContaining({
        action: 'INVITATION_ACCEPTED',
        actorUserId: 'user-id',
        targetId: 'invitation-id',
      }),
      expect.anything(),
    );

    expect(invitationRepository.save).toHaveBeenCalledWith(
      expect.objectContaining({
        acceptedAt: expect.any(Date),
      }),
    );
  });

  it('should accept an invitation for an existing active account with the correct password', async () => {
    userRepository.findOne.mockResolvedValue({
      id: 'existing-user-id',
      email: 'new.user@example.com',
      fullName: 'Existing User',
      passwordHash: 'existing-hash',
      status: 'ACTIVE',
    });

    passwordService.verify.mockResolvedValue(true);

    const result = await service.accept(dto);

    expect(passwordService.verify).toHaveBeenCalledWith(
      dto.password,
      'existing-hash',
    );

    expect(passwordService.hash).not.toHaveBeenCalled();

    expect(membershipRepository.create).toHaveBeenCalledWith(
      expect.objectContaining({
        userId: 'existing-user-id',
        organizationId: 'organization-id',
      }),
    );

    expect(result.user).toEqual({
      id: 'existing-user-id',
      email: 'new.user@example.com',
      fullName: 'Existing User',
    });

    expect(auditLogsService.record).toHaveBeenCalled();
  });

  it('should set a password and activate an existing pending account without a password hash', async () => {
    userRepository.findOne.mockResolvedValue({
      id: 'pending-user-id',
      email: 'new.user@example.com',
      fullName: '',
      passwordHash: null,
      status: 'PENDING',
    });

    const result = await service.accept(dto);

    expect(passwordService.hash).toHaveBeenCalledWith(dto.password);

    expect(userRepository.save).toHaveBeenCalledWith(
      expect.objectContaining({
        id: 'pending-user-id',
        email: 'new.user@example.com',
        fullName: dto.fullName,
        passwordHash: 'hashed-password',
        status: 'ACTIVE',
      }),
    );

    expect(membershipRepository.create).toHaveBeenCalledWith(
      expect.objectContaining({
        userId: 'pending-user-id',
        organizationId: 'organization-id',
      }),
    );

    expect(result.user).toEqual({
      id: 'pending-user-id',
      email: 'new.user@example.com',
      fullName: dto.fullName,
    });

    expect(auditLogsService.record).toHaveBeenCalled();
  });
  it('should reject an expired invitation', async () => {
    invitationRepository.findOne.mockResolvedValue({
      ...invitation,
      expiresAt: new Date(Date.now() - 60_000),
    });

    await expect(service.accept(dto)).rejects.toThrow(
      UnauthorizedException,
    );

    expect(userRepository.findOne).not.toHaveBeenCalled();
    expect(membershipRepository.save).not.toHaveBeenCalled();
    expect(auditLogsService.record).not.toHaveBeenCalled();
  });

  it('should reject an active account when its password is incorrect', async () => {
    userRepository.findOne.mockResolvedValue({
      id: 'existing-user-id',
      email: 'new.user@example.com',
      fullName: 'Existing User',
      passwordHash: 'existing-hash',
      status: 'ACTIVE',
    });

    passwordService.verify.mockResolvedValue(false);

    await expect(service.accept(dto)).rejects.toThrow(
      UnauthorizedException,
    );

    expect(passwordService.verify).toHaveBeenCalledWith(
      dto.password,
      'existing-hash',
    );
    expect(membershipRepository.save).not.toHaveBeenCalled();
    expect(auditLogsService.record).not.toHaveBeenCalled();
  });

  it('should reject an existing membership instead of creating a duplicate', async () => {
    userRepository.findOne.mockResolvedValue({
      id: 'existing-user-id',
      email: 'new.user@example.com',
      fullName: 'Existing User',
      passwordHash: 'existing-hash',
      status: 'ACTIVE',
    });

    membershipRepository.findOne.mockResolvedValue({
      id: 'existing-membership-id',
      organizationId: 'organization-id',
      userId: 'existing-user-id',
    });

    await expect(service.accept(dto)).rejects.toThrow(
      ConflictException,
    );

    expect(membershipRepository.save).not.toHaveBeenCalled();
    expect(membershipRoleRepository.save).not.toHaveBeenCalled();
    expect(auditLogsService.record).not.toHaveBeenCalled();
  });

  it('should reject a custom role belonging to another organization', async () => {
    roleRepository.findOne.mockResolvedValue({
      ...role,
      isSystemRole: false,
      organizationId: 'another-organization-id',
    });

    await expect(service.accept(dto)).rejects.toThrow(
      UnauthorizedException,
    );

    expect(userRepository.findOne).not.toHaveBeenCalled();
    expect(membershipRepository.save).not.toHaveBeenCalled();
  });

  it('should reject disabled accounts', async () => {
    userRepository.findOne.mockResolvedValue({
      id: 'disabled-user-id',
      email: 'new.user@example.com',
      fullName: 'Disabled User',
      passwordHash: 'existing-hash',
      status: 'DISABLED',
    });

    await expect(service.accept(dto)).rejects.toThrow(
      UnauthorizedException,
    );

    expect(passwordService.verify).not.toHaveBeenCalled();
    expect(membershipRepository.save).not.toHaveBeenCalled();
  });
});
