import {
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  Post,
  Query,
} from '@nestjs/common';
import { AuditContext, type AuditRequestContext } from '../audit-logs';
import { BusinessId, Permission, RequiredPermission } from '../authorization';
import { CurrentUser } from '../common/decorators/current-user.decorator';
import { Throttle } from '../common/decorators/strict-throttle.decorator';
import type { AuthenticatedUser } from '../common/types';
import { ClientHeaders } from './decorators/client-headers.decorator';
import {
  IdempotentWebClientHeadersDto,
  InitiatePaymentDto,
  ListServiceRequestsQueryDto,
  ServiceRequestParamsDto,
  ServiceRequestPaymentParamsDto,
  VerifyPaymentDto,
  WebClientHeadersDto,
} from './dto';
import { CreateServiceRequestValidationPipe } from './pipes/create-service-request-validation.pipe';
import { ServiceRequestsService } from './service-requests.service';
import type { CreateServiceRequestInput } from './types';

/**
 * Business side of service requests: the price list, requests for branches,
 * terminals and revocations, and the payment of creation requests. Business-wide
 * routes: members limited to one branch use the branch routes, not these.
 */
@Controller('businesses')
export class BusinessServiceRequestsController {
  constructor(private readonly serviceRequests: ServiceRequestsService) {}

  @Get(':businessId/pricing')
  @RequiredPermission(Permission.REQUEST_READ)
  getPricing(
    @BusinessId() businessId: string,
    @ClientHeaders() _headers: WebClientHeadersDto,
    @CurrentUser() user: AuthenticatedUser,
  ) {
    return this.serviceRequests.getPricing(businessId, user);
  }

  @Post(':businessId/service-requests')
  @HttpCode(HttpStatus.CREATED)
  @RequiredPermission(Permission.REQUEST_CREATE)
  @Throttle({ limit: 30, ttlMs: 60_000 })
  create(
    @BusinessId() businessId: string,
    @Body(new CreateServiceRequestValidationPipe())
    input: CreateServiceRequestInput,
    @ClientHeaders() headers: IdempotentWebClientHeadersDto,
    @CurrentUser() user: AuthenticatedUser,
    @AuditContext() auditContext: AuditRequestContext,
  ) {
    return this.serviceRequests.create(
      businessId,
      input,
      user,
      headers.idempotencyKey,
      auditContext,
    );
  }

  @Get(':businessId/service-requests')
  @RequiredPermission(Permission.REQUEST_READ)
  list(
    @BusinessId() businessId: string,
    @Query() query: ListServiceRequestsQueryDto,
    @ClientHeaders() _headers: WebClientHeadersDto,
    @CurrentUser() user: AuthenticatedUser,
  ) {
    return this.serviceRequests.list(businessId, user, query);
  }

  @Get(':businessId/service-requests/:requestId')
  @RequiredPermission(Permission.REQUEST_READ)
  get(
    @BusinessId() businessId: string,
    @Param() params: ServiceRequestParamsDto,
    @ClientHeaders() _headers: WebClientHeadersDto,
    @CurrentUser() user: AuthenticatedUser,
  ) {
    return this.serviceRequests.get(businessId, params.requestId, user);
  }

  @Post(':businessId/service-requests/:requestId/cancel')
  @HttpCode(HttpStatus.OK)
  @RequiredPermission(Permission.REQUEST_CREATE)
  cancel(
    @BusinessId() businessId: string,
    @Param() params: ServiceRequestParamsDto,
    @ClientHeaders() _headers: WebClientHeadersDto,
    @CurrentUser() user: AuthenticatedUser,
    @AuditContext() auditContext: AuditRequestContext,
  ) {
    return this.serviceRequests.cancel(
      businessId,
      params.requestId,
      user,
      auditContext,
    );
  }

  @Post(':businessId/service-requests/:requestId/payments')
  @HttpCode(HttpStatus.CREATED)
  @RequiredPermission(Permission.REQUEST_CREATE)
  @Throttle({ limit: 20, ttlMs: 60_000 })
  initiatePayment(
    @BusinessId() businessId: string,
    @Param() params: ServiceRequestParamsDto,
    @Body() body: InitiatePaymentDto,
    @ClientHeaders() headers: IdempotentWebClientHeadersDto,
    @CurrentUser() user: AuthenticatedUser,
    @AuditContext() auditContext: AuditRequestContext,
  ) {
    return this.serviceRequests.initiatePayment(
      businessId,
      params.requestId,
      body.provider,
      user,
      headers.idempotencyKey,
      auditContext,
    );
  }

  @Post(':businessId/service-requests/:requestId/payments/:paymentId/verify')
  @HttpCode(HttpStatus.OK)
  @RequiredPermission(Permission.REQUEST_CREATE)
  @Throttle({ limit: 30, ttlMs: 60_000 })
  verifyPayment(
    @BusinessId() businessId: string,
    @Param() params: ServiceRequestPaymentParamsDto,
    @Body() body: VerifyPaymentDto,
    @ClientHeaders() _headers: WebClientHeadersDto,
    @CurrentUser() user: AuthenticatedUser,
    @AuditContext() auditContext: AuditRequestContext,
  ) {
    return this.serviceRequests.verifyPayment(
      businessId,
      params.requestId,
      params.paymentId,
      body.params,
      user,
      auditContext,
    );
  }
}
