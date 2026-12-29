import {
  ExecutionContext,
  INestApplication,
  UnauthorizedException,
} from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import request from 'supertest';
import { App } from 'supertest/types';

import { AppModule } from './../src/app.module';
import { configureApp } from './../src/configure-app';
import { NativeSessionGuard } from './../src/modules/auth/guards/native-session/native-session.guard';
import { OrganizationMembershipsService } from './../src/modules/organization-memberships/organization-memberships.service';

describe('AppController and OrganizationsController (e2e)', () => {
  let app: INestApplication<App>;

  const testSessionToken = 'e2e-test-session';
  const organizationId = '550e8400-e29b-41d4-a716-446655440000';

  beforeEach(async () => {
    const moduleFixture: TestingModule = await Test.createTestingModule({
      imports: [AppModule],
    })
      .overrideGuard(NativeSessionGuard)
      .useValue({
        canActivate: (context: ExecutionContext) => {
          const request = context.switchToHttp().getRequest<{
            headers: { cookie?: string };
            user?: { id: string; email: string };
          }>();

          if (
            !request.headers.cookie?.includes(
              `epiqora_session=${testSessionToken}`,
            )
          ) {
            throw new UnauthorizedException();
          }

          request.user = {
            id: 'e2e-user-1',
            email: 'e2e@epiqora.test',
          };

          return true;
        },
      })
      .overrideProvider(OrganizationMembershipsService)
      .useValue({
        findActiveMembershipByUserId: async () => null,
      })
      .compile();

    app = moduleFixture.createNestApplication();

    configureApp(app);

    await app.init();
  });

  it('GET /api/v1 should return Hello World', () => {
    return request(app.getHttpServer())
      .get('/api/v1')
      .expect(200)
      .expect('Hello World!');
  });

  it('should reject unauthenticated requests', () => {
    return request(app.getHttpServer())
      .get('/api/v1/organizations/memberships')
      .expect(401);
  });

  it('should reject an authenticated request without organization context', () => {
    return request(app.getHttpServer())
      .get('/api/v1/organizations/memberships')
      .set('Cookie', `epiqora_session=${testSessionToken}`)
      .expect(400);
  });

  it('should reject a user without an active organization membership', () => {
    return request(app.getHttpServer())
      .get('/api/v1/organizations/memberships')
      .set('Cookie', `epiqora_session=${testSessionToken}`)
      .set('X-Organization-Id', organizationId)
      .expect(403);
  });

  afterEach(async () => {
    await app.close();
  });
});
