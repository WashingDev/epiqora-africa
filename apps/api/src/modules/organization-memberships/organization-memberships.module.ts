import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';

import { OrganizationMembership } from './entities/organization-membership.entity';
import { OrganizationMembershipsService } from './organization-memberships.service';

@Module({
  imports: [TypeOrmModule.forFeature([OrganizationMembership])],
  providers: [OrganizationMembershipsService],
  exports: [TypeOrmModule, OrganizationMembershipsService],
})
export class OrganizationMembershipsModule {}
