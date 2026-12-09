import { AuthenticationModule } from '../authentication';
import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { AuditLogsModule } from '../audit-logs';
import { appConfig } from '../config';
import { EmailModule } from '../jobs/email';
import { RedisModule } from '../redis/redis.module';
import { StorageModule } from '../storage';
import { BusinessRequestReviewController } from './business-request-review.controller';
import { BusinessRequestReviewService } from './business-request-review.service';
import { BusinessRequestsController } from './business-requests.controller';
import { BusinessRequestsRepository } from './business-requests.repository';
import { BusinessRequestsService } from './business-requests.service';
import { PlatformAuditLogsController } from './platform-audit-logs.controller';
import { PlatformDashboardController } from './platform-dashboard.controller';
import { PlatformDashboardRepository } from './platform-dashboard.repository';
import { PlatformDashboardService } from './platform-dashboard.service';
import { PlatformInvitationsController } from './platform-invitations.controller';
import { PlatformInvitationsRepository } from './platform-invitations.repository';
import { PlatformInvitationsService } from './platform-invitations.service';
import { PlatformStaffService } from './platform-staff.service';
import { PlatformBusinessesController } from './platform-businesses.controller';
import { PlatformBusinessesRepository } from './platform-businesses.repository';
import { PlatformBusinessesService } from './platform-businesses.service';
import { PlatformUsersController } from './platform-users.controller';
import { PlatformUsersRepository } from './platform-users.repository';
import { PlatformUsersService } from './platform-users.service';

/** Fortis-staff side: provisioning, business requests, platform users and invitations, dashboard. */
@Module({
  imports: [
    AuditLogsModule,
    AuthenticationModule,
    ConfigModule.forFeature(appConfig),
    EmailModule,
    StorageModule,
    RedisModule,
  ],
  controllers: [
    PlatformBusinessesController,
    BusinessRequestsController,
    PlatformUsersController,
    PlatformInvitationsController,
    BusinessRequestReviewController,
    PlatformDashboardController,
    PlatformAuditLogsController,
  ],
  providers: [
    PlatformBusinessesRepository,
    PlatformBusinessesService,
    BusinessRequestsRepository,
    BusinessRequestsService,
    PlatformUsersRepository,
    PlatformUsersService,
    PlatformStaffService,
    PlatformInvitationsRepository,
    PlatformInvitationsService,
    BusinessRequestReviewService,
    PlatformDashboardRepository,
    PlatformDashboardService,
  ],
  // Used by the service requests module to create branches and terminals once a request is paid.
  exports: [PlatformBusinessesService],
})
export class PlatformModule {}
