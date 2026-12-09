import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { AuditLogsModule } from '../audit-logs';
import { AuthorizationModule } from '../authorization';
import { paymentConfig } from '../config';
import { PaymentsModule } from '../payments';
import { PlatformModule } from '../platform/platform.module';
import { RedisModule } from '../redis/redis.module';
import { BusinessServiceRequestsController } from './business-service-requests.controller';
import { PlatformServiceRequestsController } from './platform-service-requests.controller';
import { PlatformServiceRequestsService } from './platform-service-requests.service';
import { PricingRepository } from './pricing.repository';
import { PricingService } from './pricing.service';
import { ServiceRequestIdempotencyService } from './service-request-idempotency.service';
import { ServiceRequestsRepository } from './service-requests.repository';
import { ServiceRequestsService } from './service-requests.service';

/**
 * Paid requests for branches and terminals, free requests to revoke them, and the
 * price list. Uses the payments module for money and the platform module's
 * internal provisioning for the actual branch and terminal rows.
 */
@Module({
  imports: [
    AuditLogsModule,
    AuthorizationModule,
    ConfigModule.forFeature(paymentConfig),
    PaymentsModule,
    PlatformModule,
    RedisModule,
  ],
  controllers: [
    BusinessServiceRequestsController,
    PlatformServiceRequestsController,
  ],
  providers: [
    ServiceRequestsRepository,
    ServiceRequestsService,
    PlatformServiceRequestsService,
    PricingRepository,
    PricingService,
    ServiceRequestIdempotencyService,
  ],
})
export class ServiceRequestsModule {}
