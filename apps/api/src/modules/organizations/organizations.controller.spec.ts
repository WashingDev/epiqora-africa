import {
  beforeEach,
  describe,
  expect,
  it,
  jest,
} from '@jest/globals';

import { GUARDS_METADATA } from '@nestjs/common/constants';

import { JwtAuthGuard } from '../auth/guards/jwt-auth/jwt-auth.guard';
import { OrganizationContextGuard } from '../organization-memberships/guards/organization-context/organization-context.guard';
import { PermissionsGuard } from '../roles/guards/permissions/permissions.guard';
import { REQUIRED_PERMISSIONS_KEY } from '../roles/decorators/require-permissions.decorator';
import { RolesService } from '../roles/services/roles/roles.service';
import { MembershipRolesService } from '../roles/services/membership-roles/membership-roles.service';
import { OrganizationMembershipsService } from '../organization-memberships/organization-memberships.service';
import { EffectivePermissionsService } from '../roles/services/permissions/effective-permissions.service';

import { OrganizationsController } from './organizations.controller';

describe('OrganizationsController', () => {
  let controller: OrganizationsController;

  const rolesService = {
    findAvailableRoles: jest.fn<
      (organizationId: string) => Promise<unknown>
    >(),
  };

  const organizationMembershipsService = {
    findMyActiveMemberships: jest.fn<
      (keycloakUserId: string) => Promise<unknown>
    >(),
    findOrganizationMemberships: jest.fn<
      (organizationId: string, page: number, limit: number) => Promise<unknown>
    >(),
  };

  const effectivePermissionsService = {
    findEffectivePermissions: jest.fn<
      (organizationId: string, membershipId: string) => Promise<string[]>
    >(),
  };

  const membershipRolesService = {
    findMyActiveRoleAssignments: jest.fn<
      (keycloakUserId: string) => Promise<unknown>
    >(),
    assignRole: jest.fn<
      (
        organizationId: string,
        membershipId: string,
        roleId: string,
        actorUserId: string,
      ) => Promise<{
        id: string;
        organizationId: string;
        membershipId: string;
        roleId: string;
        assignedAt: Date;
      }>
    >(),
    removeRole: jest.fn<
      (
        organizationId: string,
        membershipId: string,
        roleId: string,
        actorUserId: string,
      ) => Promise<void>
    >(),
  };

  beforeEach(() => {
    jest.clearAllMocks();

    controller = new OrganizationsController(
      rolesService as unknown as RolesService,
      membershipRolesService as unknown as MembershipRolesService,
      organizationMembershipsService as unknown as OrganizationMembershipsService,
      effectivePermissionsService as unknown as EffectivePermissionsService,
    );
  });

  it('should be defined', () => {
    expect(controller).toBeDefined();
  });

  it('should confirm successful authentication', () => {
    const request = {
      user: {
        id: 'test-user-123',
      },
    };

    expect(controller.checkAuthentication(request)).toEqual({
      authenticated: true,
      userId: 'test-user-123',
      message: 'Epiqora API authentication successful.',
    });
  });

  it('should apply JwtAuthGuard to the controller', () => {
    const guards = Reflect.getMetadata(
      GUARDS_METADATA,
      OrganizationsController,
    );

    expect(guards).toContain(JwtAuthGuard);
  });

  it('should return the verified organization context', () => {
    const request = {
      user: {
        id: 'test-user-123',
      },
      organizationContext: {
        organizationId: '550e8400-e29b-41d4-a716-446655440000',
        membershipId: 'membership-123',
      },
    };

    expect(
      controller.getOrganizationContext(request),
    ).toEqual({
      authenticated: true,
      organizationId: '550e8400-e29b-41d4-a716-446655440000',
      membershipId: 'membership-123',
      message: 'Organization context successfully verified.',
    });
  });

  it('should apply OrganizationContextGuard to the context endpoint', () => {
    const guards = Reflect.getMetadata(
      GUARDS_METADATA,
      OrganizationsController.prototype.getOrganizationContext,
    );

    expect(guards).toContain(OrganizationContextGuard);
  });

  it('should not apply OrganizationContextGuard to the authentication-check endpoint', () => {
    const guards = Reflect.getMetadata(
      GUARDS_METADATA,
      OrganizationsController.prototype.checkAuthentication,
    );

    expect(guards ?? []).not.toContain(OrganizationContextGuard);
  });

  it('should return active memberships with assigned roles and effective permissions', async () => {
    const memberships = {
      data: [
        {
          membershipId: 'membership-1',
          organizationId: 'organization-1',
          organization: {
            id: 'organization-1',
            name: 'County Health Department',
            code: 'CHD',
            organizationType: 'GOVERNMENT',
          },
          joinedAt: new Date('2026-01-01T00:00:00.000Z'),
        },
        {
          membershipId: 'membership-2',
          organizationId: 'organization-2',
          organization: {
            id: 'organization-2',
            name: 'Public Health Institute',
            code: 'PHI',
            organizationType: 'HEALTH_INSTITUTION',
          },
          joinedAt: new Date('2026-02-01T00:00:00.000Z'),
        },
      ],
    };

    const assignments = [
      {
        membershipId: 'membership-1',
        organizationId: 'organization-1',
        role: {
          id: 'role-1',
          name: 'Surveillance Officer',
          code: 'SURVEILLANCE_OFFICER',
        },
      },
    ];

    organizationMembershipsService.findMyActiveMemberships.mockResolvedValue(
      memberships,
    );

    membershipRolesService.findMyActiveRoleAssignments.mockResolvedValue(
      assignments,
    );

    effectivePermissionsService.findEffectivePermissions
      .mockResolvedValueOnce([
        'surveillance.read',
        'surveillance.submit',
      ])
      .mockResolvedValueOnce([]);

    await expect(
      controller.findMyDashboardContext({
        user: { id: 'test-user-123' },
      }),
    ).resolves.toEqual({
      data: [
        {
          ...memberships.data[0],
          roles: assignments.map((assignment) => assignment.role),
          permissions: [
            'surveillance.read',
            'surveillance.submit',
          ],
        },
        {
          ...memberships.data[1],
          roles: [],
          permissions: [],
        },
      ],
    });

    expect(
      organizationMembershipsService.findMyActiveMemberships,
    ).toHaveBeenCalledWith('test-user-123');

    expect(
      membershipRolesService.findMyActiveRoleAssignments,
    ).toHaveBeenCalledWith('test-user-123');

    expect(
      effectivePermissionsService.findEffectivePermissions,
    ).toHaveBeenNthCalledWith(1, 'organization-1', 'membership-1');

    expect(
      effectivePermissionsService.findEffectivePermissions,
    ).toHaveBeenNthCalledWith(2, 'organization-2', 'membership-2');
  });

  it('should apply organization and permission guards to role assignment in the correct order', () => {
    const guards = Reflect.getMetadata(
      GUARDS_METADATA,
      OrganizationsController.prototype.assignRole,
    );

    expect(guards).toEqual([
      OrganizationContextGuard,
      PermissionsGuard,
    ]);
  });

  it('should require roles.assign on the assignment endpoint', () => {
    const permissions = Reflect.getMetadata(
      REQUIRED_PERMISSIONS_KEY,
      OrganizationsController.prototype.assignRole,
    );

    expect(permissions).toEqual(['roles.assign']);
  });

  it('should remove a role using the verified organization context', async () => {
    const organizationId = '550e8400-e29b-41d4-a716-446655440000';
    const membershipId = '660e8400-e29b-41d4-a716-446655440000';
    const roleId = '770e8400-e29b-41d4-a716-446655440000';

    membershipRolesService.removeRole.mockResolvedValue(undefined);

    const request = {
      user: {
        id: 'test-user-123',
      },
      organizationContext: {
        organizationId,
        membershipId: '990e8400-e29b-41d4-a716-446655440000',
      },
    };

    await expect(
      controller.removeRole(
        membershipId,
        roleId,
        request,
      ),
    ).resolves.toEqual({
      message: 'Role assignment removed successfully.',
    });

    expect(
      membershipRolesService.removeRole,
    ).toHaveBeenCalledWith(
      organizationId,
      membershipId,
      roleId,
      'test-user-123',
    );
  });

  it('should apply organization and permission guards to role removal in the correct order', () => {
    const guards = Reflect.getMetadata(
      GUARDS_METADATA,
      OrganizationsController.prototype.removeRole,
    );

    expect(guards).toEqual([
      OrganizationContextGuard,
      PermissionsGuard,
    ]);
  });

  it('should require roles.assign on the role removal endpoint', () => {
    const permissions = Reflect.getMetadata(
      REQUIRED_PERMISSIONS_KEY,
      OrganizationsController.prototype.removeRole,
    );

    expect(permissions).toEqual(['roles.assign']);
  });
});


