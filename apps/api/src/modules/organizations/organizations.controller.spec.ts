
import {
  beforeEach,
  describe,
  expect,
  it,
  jest,
} from '@jest/globals';

import { GUARDS_METADATA } from '@nestjs/common/constants';

import { NativeSessionGuard } from '../auth/guards/native-session/native-session.guard';
import { CsrfGuard } from '../auth/guards/csrf/csrf.guard';
import { NativeOrganizationContextGuard } from '../auth/guards/native-organization-context/native-organization-context.guard';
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
    findMyActiveMembershipsByUserId: jest.fn<
      (userId: string) => Promise<unknown>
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
    findMyActiveRoleAssignmentsByUserId: jest.fn<
      (userId: string) => Promise<unknown>
    >(),
    findOrganizationRoleAssignments: jest.fn<
      (organizationId: string) => Promise<unknown>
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

  it('should apply NativeSessionGuard to the controller', () => {
    const guards = Reflect.getMetadata(
      GUARDS_METADATA,
      OrganizationsController,
    );

    expect(guards).toContain(NativeSessionGuard);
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

  it('should apply NativeOrganizationContextGuard to the context endpoint', () => {
    const guards = Reflect.getMetadata(
      GUARDS_METADATA,
      OrganizationsController.prototype.getOrganizationContext,
    );

    expect(guards).toContain(NativeOrganizationContextGuard);
  });

  it('should not apply NativeOrganizationContextGuard to the authentication-check endpoint', () => {
    const guards = Reflect.getMetadata(
      GUARDS_METADATA,
      OrganizationsController.prototype.checkAuthentication,
    );

    expect(guards ?? []).not.toContain(NativeOrganizationContextGuard);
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

    organizationMembershipsService.findMyActiveMembershipsByUserId.mockResolvedValue(
      memberships,
    );

    membershipRolesService.findMyActiveRoleAssignmentsByUserId.mockResolvedValue(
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
      organizationMembershipsService.findMyActiveMembershipsByUserId,
    ).toHaveBeenCalledWith('test-user-123');

    expect(
      membershipRolesService.findMyActiveRoleAssignmentsByUserId,
    ).toHaveBeenCalledWith('test-user-123');

    expect(
      effectivePermissionsService.findEffectivePermissions,
    ).toHaveBeenNthCalledWith(1, 'organization-1', 'membership-1');

    expect(
      effectivePermissionsService.findEffectivePermissions,
    ).toHaveBeenNthCalledWith(2, 'organization-2', 'membership-2');
  });

  it('should return role assignments for the verified organization', async () => {
    const organizationId =
      '550e8400-e29b-41d4-a716-446655440000';

    const assignments = [
      {
        id: 'assignment-123',
        organizationId,
        membershipId: 'membership-123',
        roleId: 'role-123',
        role: {
          id: 'role-123',
          name: 'Public Health Analyst',
          code: 'PUBLIC_HEALTH_ANALYST',
        },
      },
    ];

    membershipRolesService.findOrganizationRoleAssignments.mockResolvedValue(
      assignments,
    );

    const request = {
      user: {
        id: 'test-user-123',
      },
      organizationContext: {
        organizationId,
        membershipId: 'current-membership-123',
      },
    };

    await expect(
      controller.findOrganizationRoleAssignments(request),
    ).resolves.toEqual(assignments);

    expect(
      membershipRolesService.findOrganizationRoleAssignments,
    ).toHaveBeenCalledWith(organizationId);
  });

  it('should apply organization context and permission guards to role assignment listing', () => {
    const guards = Reflect.getMetadata(
      GUARDS_METADATA,
      OrganizationsController.prototype.findOrganizationRoleAssignments,
    );

    expect(guards).toEqual([
      NativeOrganizationContextGuard,
      PermissionsGuard,
    ]);
  });

  it('should require roles.read to list organization role assignments', () => {
    const permissions = Reflect.getMetadata(
      REQUIRED_PERMISSIONS_KEY,
      OrganizationsController.prototype.findOrganizationRoleAssignments,
    );

    expect(permissions).toEqual(['roles.read']);
  });

  it('should apply CSRF, organization, and permission guards to role assignment in the correct order', () => {
    const guards = Reflect.getMetadata(
      GUARDS_METADATA,
      OrganizationsController.prototype.assignRole,
    );

    expect(guards).toEqual([
      CsrfGuard,
      NativeOrganizationContextGuard,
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

  it('should apply CSRF, organization, and permission guards to role removal in the correct order', () => {
    const guards = Reflect.getMetadata(
      GUARDS_METADATA,
      OrganizationsController.prototype.removeRole,
    );

    expect(guards).toEqual([
      CsrfGuard,
      NativeOrganizationContextGuard,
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
