import { Controller, Get, Req, UseGuards } from '@nestjs/common';

import { NativeSessionGuard } from '../auth/guards/native-session/native-session.guard';
import {
  NativeOrganizationContextGuard,
  type NativeOrganizationContext,
} from '../auth/guards/native-organization-context/native-organization-context.guard';
import { PermissionsGuard } from '../roles/guards/permissions/permissions.guard';
import { RequirePermissions } from '../roles/decorators/require-permissions.decorator';
import { AnalyticsService } from './analytics.service';

interface AuthenticatedOrganizationRequest {
  organizationContext: NativeOrganizationContext;
}

@Controller('surveillance/analytics')
@UseGuards(NativeSessionGuard, NativeOrganizationContextGuard, PermissionsGuard)
export class AnalyticsController {
  constructor(private readonly analyticsService: AnalyticsService) {}

  @Get()
  @RequirePermissions('analytics.read')
  getAnalytics(@Req() request: AuthenticatedOrganizationRequest) {
    return this.analyticsService.getOrganizationAnalytics(
      request.organizationContext.organizationId,
    );
  }
}