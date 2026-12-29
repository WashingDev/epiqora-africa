import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';

import { CaseRecord } from './entities/case-record.entity';
import { SurveillanceReport } from './entities/surveillance-report.entity';
import { Disease } from '../diseases/entities/disease.entity';
import { County } from '../geography/entities/county.entity';
import { SubCounty } from '../geography/entities/sub-county.entity';
import { AuditLogsModule } from '../audit-logs/audit-logs.module';
import { AuthModule } from '../auth/auth.module';
import { RolesModule } from '../roles/roles.module';
import { OrganizationMembershipsModule } from '../organization-memberships/organization-memberships.module';
import { CaseRecordsService } from './case-records.service';
import { SurveillanceReportsService } from './surveillance-reports.service';
import { AnalyticsService } from './analytics.service';
import { SurveillanceController } from './surveillance.controller';
import { AnalyticsController } from './analytics.controller';
import { SyntheticSurveillanceSeeder } from './seeds/synthetic-surveillance.seeder';

@Module({
  imports: [
    TypeOrmModule.forFeature([
      CaseRecord,
      SurveillanceReport,
      Disease,
      County,
      SubCounty,
    ]),
    AuthModule,
    AuditLogsModule,
    RolesModule,
    OrganizationMembershipsModule,
  ],
  controllers: [SurveillanceController, AnalyticsController],
  providers: [
    CaseRecordsService,
    SurveillanceReportsService,
    AnalyticsService,
    SyntheticSurveillanceSeeder,
  ],
  exports: [
    CaseRecordsService,
    SurveillanceReportsService,
    SyntheticSurveillanceSeeder,
  ],
})
export class SurveillanceModule {}
