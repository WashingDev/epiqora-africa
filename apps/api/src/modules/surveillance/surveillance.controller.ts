import {
  Body,
  Controller,
  Get,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  Query,
  Req,
  UseGuards,
} from '@nestjs/common';

import { NativeSessionGuard } from '../auth/guards/native-session/native-session.guard';
import { CsrfGuard } from '../auth/guards/csrf/csrf.guard';
import {
  NativeOrganizationContextGuard,
  type NativeOrganizationContext,
} from '../auth/guards/native-organization-context/native-organization-context.guard';
import { PermissionsGuard } from '../roles/guards/permissions/permissions.guard';
import { RequirePermissions } from '../roles/decorators/require-permissions.decorator';
import { CaseRecordsService } from './case-records.service';
import { SurveillanceReportsService } from './surveillance-reports.service';
import { CreateCaseRecordDto } from './dto/create-case-record.dto';
import { UpdateCaseRecordDto } from './dto/update-case-record.dto';
import { ReviewCaseRecordDto } from './dto/review-case-record.dto';
import { QueryCaseRecordsDto } from './dto/query-case-records.dto';
import { CreateSurveillanceReportDto } from './dto/create-surveillance-report.dto';
import { ReviewSurveillanceReportDto } from './dto/review-surveillance-report.dto';
import { QuerySurveillanceReportsDto } from './dto/query-surveillance-reports.dto';

interface AuthenticatedOrganizationRequest {
  user: {
    id: string;
    email?: string;
  };
  organizationContext: NativeOrganizationContext;
}

@Controller('surveillance')
@UseGuards(NativeSessionGuard, NativeOrganizationContextGuard, PermissionsGuard)
export class SurveillanceController {
  constructor(
    private readonly caseRecordsService: CaseRecordsService,
    private readonly surveillanceReportsService: SurveillanceReportsService,
  ) {}

  // ==========================================
  // CASE RECORDS (LINELISTS)
  // ==========================================

  @Get('cases')
  @RequirePermissions('surveillance.read')
  findCases(
    @Req() request: AuthenticatedOrganizationRequest,
    @Query() query: QueryCaseRecordsDto,
  ) {
    return this.caseRecordsService.findCaseRecords(
      request.organizationContext.organizationId,
      query,
    );
  }

  @Post('cases')
  @UseGuards(CsrfGuard)
  @RequirePermissions('surveillance.submit')
  createCase(
    @Req() request: AuthenticatedOrganizationRequest,
    @Body() dto: CreateCaseRecordDto,
  ) {
    return this.caseRecordsService.createCaseRecord(
      request.organizationContext.organizationId,
      dto,
      {
        userId: request.user.id,
        membershipId: request.organizationContext.membershipId,
      },
    );
  }

  @Get('cases/:id')
  @RequirePermissions('surveillance.read')
  findCaseById(
    @Req() request: AuthenticatedOrganizationRequest,
    @Param('id', ParseUUIDPipe) id: string,
  ) {
    return this.caseRecordsService.findCaseRecordById(
      request.organizationContext.organizationId,
      id,
    );
  }

  @Patch('cases/:id')
  @UseGuards(CsrfGuard)
  @RequirePermissions('surveillance.submit')
  updateCase(
    @Req() request: AuthenticatedOrganizationRequest,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdateCaseRecordDto,
  ) {
    return this.caseRecordsService.updateCaseRecord(
      request.organizationContext.organizationId,
      id,
      dto,
      {
        userId: request.user.id,
        membershipId: request.organizationContext.membershipId,
      },
    );
  }

  @Patch('cases/:id/review')
  @UseGuards(CsrfGuard)
  @RequirePermissions('data_quality.review')
  reviewCase(
    @Req() request: AuthenticatedOrganizationRequest,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: ReviewCaseRecordDto,
  ) {
    return this.caseRecordsService.reviewCaseRecord(
      request.organizationContext.organizationId,
      id,
      dto,
      {
        userId: request.user.id,
        membershipId: request.organizationContext.membershipId,
      },
    );
  }
  // ==========================================
  // PERIODIC SURVEILLANCE REPORTS (IDSR)
  // ==========================================

  @Get('reports')
  @RequirePermissions('surveillance.read')
  findReports(
    @Req() request: AuthenticatedOrganizationRequest,
    @Query() query: QuerySurveillanceReportsDto,
  ) {
    return this.surveillanceReportsService.findReports(
      request.organizationContext.organizationId,
      query,
    );
  }

  @Post('reports')
  @UseGuards(CsrfGuard)
  @RequirePermissions('surveillance.submit')
  createReport(
    @Req() request: AuthenticatedOrganizationRequest,
    @Body() dto: CreateSurveillanceReportDto,
  ) {
    return this.surveillanceReportsService.createReport(
      request.organizationContext.organizationId,
      dto,
      {
        userId: request.user.id,
        membershipId: request.organizationContext.membershipId,
      },
    );
  }

  @Get('reports/:id')
  @RequirePermissions('surveillance.read')
  findReportById(
    @Req() request: AuthenticatedOrganizationRequest,
    @Param('id', ParseUUIDPipe) id: string,
  ) {
    return this.surveillanceReportsService.findReportById(
      request.organizationContext.organizationId,
      id,
    );
  }

  @Patch('reports/:id/review')
  @UseGuards(CsrfGuard)
  @RequirePermissions('data_quality.review')
  reviewReport(
    @Req() request: AuthenticatedOrganizationRequest,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: ReviewSurveillanceReportDto,
  ) {
    return this.surveillanceReportsService.reviewReport(
      request.organizationContext.organizationId,
      id,
      dto,
      {
        userId: request.user.id,
        membershipId: request.organizationContext.membershipId,
      },
    );
  }
}
