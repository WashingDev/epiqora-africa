import {
  Body,
  Controller,
  Get,
  Header,
  HttpCode,
  HttpStatus,
  Post,
  Req,
  UseGuards,
} from '@nestjs/common';

import { NativeSessionGuard } from '../auth/guards/native-session/native-session.guard';
import { NativeOrganizationContextGuard } from '../auth/guards/native-organization-context/native-organization-context.guard';
import { CsrfGuard } from '../auth/guards/csrf/csrf.guard';
import { InvitationCreationService } from '../auth/services/invitations/invitation-creation.service';
import { CreateInvitationDto } from '../auth/dto/create-invitation.dto';
import { OrganizationMembershipsService } from '../organization-memberships/organization-memberships.service';
import { MembershipRolesService } from '../roles/services/membership-roles/membership-roles.service';
import { EffectivePermissionsService } from '../roles/services/permissions/effective-permissions.service';
import { PermissionsGuard } from '../roles/guards/permissions/permissions.guard';
import { RequirePermissions } from '../roles/decorators/require-permissions.decorator';

interface NativeAuthenticatedRequest {
  user: {
    id: string;
    email: string;
  };
}

interface NativeOrganizationRequest extends NativeAuthenticatedRequest {
  organizationContext: {
    organizationId: string;
    membershipId: string;
  };
}

@Controller('native/organizations')
@UseGuards(NativeSessionGuard)
export class NativeOrganizationsController {
  constructor(
    private readonly organizationMembershipsService: OrganizationMembershipsService,
    private readonly membershipRolesService: MembershipRolesService,
    private readonly effectivePermissionsService: EffectivePermissionsService,
    private readonly invitationCreationService: InvitationCreationService,
  ) {}

  @Get('auth-check')
  checkAuthentication(@Req() request: NativeAuthenticatedRequest) {
    return {
      authenticated: true,
      userId: request.user.id,
      message: 'Epiqora API authentication successful.',
    };
  }

  @Get('my-dashboard-context')
  async findMyDashboardContext(
    @Req() request: NativeAuthenticatedRequest,
  ) {
    const userId = request.user.id;

    const [membershipsResult, assignments] = await Promise.all([
      this.organizationMembershipsService.findMyActiveMembershipsByUserId(
        userId,
      ),
      this.membershipRolesService.findMyActiveRoleAssignmentsByUserId(
        userId,
      ),
    ]);

    const data = await Promise.all(
      membershipsResult.data.map(async (membership) => {
        const roles = assignments
          .filter(
            (assignment) =>
              assignment.membershipId === membership.membershipId &&
              assignment.organizationId === membership.organizationId,
          )
          .map((assignment) => assignment.role);

        const permissions =
          await this.effectivePermissionsService.findEffectivePermissions(
            membership.organizationId,
            membership.membershipId,
          );

        return {
          ...membership,
          roles,
          permissions,
        };
      }),
    );

    return { data };
  }

  @Get('context')
  @UseGuards(NativeOrganizationContextGuard)
  getOrganizationContext(
    @Req() request: NativeOrganizationRequest,
  ) {
    return {
      authenticated: true,
      organizationId: request.organizationContext.organizationId,
      membershipId: request.organizationContext.membershipId,
      message: 'Organization context successfully verified.',
    };
  }

  @Post('invitations')
  @HttpCode(HttpStatus.CREATED)
  @Header('Cache-Control', 'no-store')
  @UseGuards(
    NativeOrganizationContextGuard,
    CsrfGuard,
    PermissionsGuard,
  )
  @RequirePermissions('memberships.manage', 'roles.assign')
  createInvitation(
    @Body() dto: CreateInvitationDto,
    @Req() request: NativeOrganizationRequest,
  ) {
    return this.invitationCreationService.create({
      email: dto.email,
      roleId: dto.roleId,
      organizationId: request.organizationContext.organizationId,
      invitedByUserId: request.user.id,
    });
  }
}
