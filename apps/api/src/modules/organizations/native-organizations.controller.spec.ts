import {
  beforeEach,
  describe,
  expect,
  it,
  jest,
} from '@jest/globals';

import { GUARDS_METADATA } from '@nestjs/common/constants';

import { NativeSessionGuard } from '../auth/guards/native-session/native-session.guard';
import { NativeOrganizationContextGuard } from '../auth/guards/native-organization-context/native-organization-context.guard';
import { OrganizationMembershipsService } from '../organization-memberships/organization-memberships.service';
import { MembershipRolesService } from '../roles/services/membership-roles/membership-roles.service';
import { EffectivePermissionsService } from '../roles/services/permissions/effective-permissions.service';

import { NativeOrganizationsController } from './native-organizations.controller';

describe('NativeOrganizationsController', () => {
  let controller: NativeOrganizationsController;

  const memberships = {
    findMyActiveMembershipsByUserId: jest.fn<
      (userId: string) => Promise<{
        data: Array<{
          membershipId: string;
          organizationId: string;
          organization: {
            id: string;
            name: string;
            code: string;
            organizationType: string;
          };
          joinedAt: Date;
        }>;
      }>
    >(),
  };

  const membershipRoles = {
    findMyActiveRoleAssignmentsByUserId: jest.fn<
      (userId: string) => Promise<Array<{
        membershipId: string;
        organizationId: string;
        organization: {
          id: string;
          name: string;
          code: string;
        };
        role: {
          id: string;
          name: string;
          code: string;
        };
      }>>
    >(),
  };

  const effectivePermissions = {
    findEffectivePermissions: jest.fn<
      (organizationId: string, membershipId: string) => Promise<string[]>
    >(),
  };

  beforeEach(() => {
    jest.clearAllMocks();

    controller = new NativeOrganizationsController(
      memberships as unknown as OrganizationMembershipsService,
      membershipRoles as unknown as MembershipRolesService,
      effectivePermissions as unknown as EffectivePermissionsService,
    );
  });

  it('should be defined', () => {
    expect(controller).toBeDefined();
  });

  it('should confirm native session authentication', () => {
    expect(
      controller.checkAuthentication({
        user: {
          id: 'native-user-123',
          email: 'user@example.com',
        },
      }),
    ).toEqual({
      authenticated: true,
      userId: 'native-user-123',
      message: 'Epiqora API authentication successful.',
    });
  });

  it('should apply NativeSessionGuard to the controller', () => {
    const guards = Reflect.getMetadata(
      GUARDS_METADATA,
      NativeOrganizationsController,
    );

    expect(guards).toContain(NativeSessionGuard);
  });

  it('should build dashboard context using native user identity', async () => {
    const joinedAt = new Date('2026-01-01T00:00:00.000Z');

    memberships.findMyActiveMembershipsByUserId.mockResolvedValue({
      data: [
        {
          membershipId: 'membership-123',
          organizationId: 'organization-123',
          organization: {
            id: 'organization-123',
            name: 'Example Health Institution',
            code: 'EHI',
            organizationType: 'HEALTH_FACILITY',
          },
          joinedAt,
        },
      ],
    });

    membershipRoles.findMyActiveRoleAssignmentsByUserId.mockResolvedValue([
      {
        membershipId: 'membership-123',
        organizationId: 'organization-123',
        organization: {
          id: 'organization-123',
          name: 'Example Health Institution',
          code: 'EHI',
        },
        role: {
          id: 'role-123',
          name: 'Institution Admin',
          code: 'INSTITUTION_ADMIN',
        },
      },
      {
        membershipId: 'another-membership',
        organizationId: 'another-organization',
        organization: {
          id: 'another-organization',
          name: 'Another Institution',
          code: 'AI',
        },
        role: {
          id: 'role-456',
          name: 'Analyst',
          code: 'PUBLIC_HEALTH_ANALYST',
        },
      },
    ]);

    effectivePermissions.findEffectivePermissions.mockResolvedValue([
      'memberships.read',
      'roles.read',
    ]);

    const result = await controller.findMyDashboardContext({
      user: {
        id: 'native-user-123',
        email: 'user@example.com',
      },
    });

    expect(
      memberships.findMyActiveMembershipsByUserId,
    ).toHaveBeenCalledWith('native-user-123');

    expect(
      membershipRoles.findMyActiveRoleAssignmentsByUserId,
    ).toHaveBeenCalledWith('native-user-123');

    expect(
      effectivePermissions.findEffectivePermissions,
    ).toHaveBeenCalledWith('organization-123', 'membership-123');

    expect(result).toEqual({
      data: [
        {
          membershipId: 'membership-123',
          organizationId: 'organization-123',
          organization: {
            id: 'organization-123',
            name: 'Example Health Institution',
            code: 'EHI',
            organizationType: 'HEALTH_FACILITY',
          },
          joinedAt,
          roles: [
            {
              id: 'role-123',
              name: 'Institution Admin',
              code: 'INSTITUTION_ADMIN',
            },
          ],
          permissions: ['memberships.read', 'roles.read'],
        },
      ],
    });
  });

  it('should return the verified native organization context', () => {
    const result = controller.getOrganizationContext({
      user: {
        id: 'native-user-123',
        email: 'user@example.com',
      },
      organizationContext: {
        organizationId: 'organization-123',
        membershipId: 'membership-123',
      },
    });

    expect(result).toEqual({
      authenticated: true,
      organizationId: 'organization-123',
      membershipId: 'membership-123',
      message: 'Organization context successfully verified.',
    });
  });

  it('should apply NativeOrganizationContextGuard to the context route', () => {
    const guards = Reflect.getMetadata(
      GUARDS_METADATA,
      NativeOrganizationsController.prototype.getOrganizationContext,
    );

    expect(guards).toContain(NativeOrganizationContextGuard);
  });
});
