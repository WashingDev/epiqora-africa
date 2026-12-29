import {
  BadRequestException,
  ForbiddenException,
  UnauthorizedException,
  ExecutionContext,
} from '@nestjs/common';
import { beforeEach, describe, expect, it, jest } from '@jest/globals';

import { OrganizationMembershipsService } from '../../../organization-memberships/organization-memberships.service';
import { OrganizationMembership } from '../../../organization-memberships/entities/organization-membership.entity';
import { NativeOrganizationContextGuard } from './native-organization-context.guard';

describe('NativeOrganizationContextGuard', () => {
  let guard: NativeOrganizationContextGuard;

  let membershipsService: {
    findActiveMembershipByUserId: jest.Mock<
      (
        organizationId: string,
        userId: string,
      ) => Promise<OrganizationMembership | null>
    >;
  };

  let request: {
    headers: Record<string, string | string[] | undefined>;
    user?: {
      id: string;
    };
    organizationContext?: {
      organizationId: string;
      membershipId: string;
    };
  };

  let context: ExecutionContext;

  const organizationId = '123e4567-e89b-42d3-a456-426614174000';
  const userId = 'user-123';

  const activeMembership = {
    id: 'membership-123',
    organizationId,
    userId,
  } as OrganizationMembership;

  beforeEach(() => {
    membershipsService = {
      findActiveMembershipByUserId: jest.fn<
        (
          organizationId: string,
          userId: string,
        ) => Promise<OrganizationMembership | null>
      >(),
    };

    request = {
      headers: {
        'x-organization-id': organizationId,
      },
      user: {
        id: userId,
      },
    };

    context = {
      switchToHttp: () => ({
        getRequest: () => request,
      }),
    } as unknown as ExecutionContext;

    guard = new NativeOrganizationContextGuard(
      membershipsService as unknown as OrganizationMembershipsService,
    );
  });

  it('should authorize an active native organization membership', async () => {
    membershipsService.findActiveMembershipByUserId.mockResolvedValue(
      activeMembership,
    );

    await expect(guard.canActivate(context)).resolves.toBe(true);

    expect(
      membershipsService.findActiveMembershipByUserId,
    ).toHaveBeenCalledWith(organizationId, userId);

    expect(request.organizationContext).toEqual({
      organizationId,
      membershipId: activeMembership.id,
    });
  });

  it('should reject a request without an authenticated user', async () => {
    request.user = undefined;

    await expect(
      guard.canActivate(context),
    ).rejects.toThrow(UnauthorizedException);

    expect(
      membershipsService.findActiveMembershipByUserId,
    ).not.toHaveBeenCalled();
  });

  it('should reject a missing organization header', async () => {
    delete request.headers['x-organization-id'];

    await expect(
      guard.canActivate(context),
    ).rejects.toThrow(BadRequestException);

    expect(
      membershipsService.findActiveMembershipByUserId,
    ).not.toHaveBeenCalled();
  });

  it('should reject multiple organization header values', async () => {
    request.headers['x-organization-id'] = [
      organizationId,
      organizationId,
    ];

    await expect(
      guard.canActivate(context),
    ).rejects.toThrow(BadRequestException);

    expect(
      membershipsService.findActiveMembershipByUserId,
    ).not.toHaveBeenCalled();
  });

  it('should reject an invalid organization UUID', async () => {
    request.headers['x-organization-id'] = 'not-a-valid-uuid';

    await expect(
      guard.canActivate(context),
    ).rejects.toThrow(BadRequestException);

    expect(
      membershipsService.findActiveMembershipByUserId,
    ).not.toHaveBeenCalled();
  });

  it('should reject a user without an active organization membership', async () => {
    membershipsService.findActiveMembershipByUserId.mockResolvedValue(null);

    await expect(
      guard.canActivate(context),
    ).rejects.toThrow(ForbiddenException);

    expect(
      membershipsService.findActiveMembershipByUserId,
    ).toHaveBeenCalledWith(organizationId, userId);

    expect(request.organizationContext).toBeUndefined();
  });
});