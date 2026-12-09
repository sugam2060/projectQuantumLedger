import {
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  Post,
  Put,
  Query,
} from '@nestjs/common';
import { AuditContext, type AuditRequestContext } from '../audit-logs';
import {
  PlatformPermission,
  RequiredPlatformPermission,
} from '../authorization';
import { CurrentUser } from '../common/decorators/current-user.decorator';
import { PlatformRoute } from '../common/decorators/platform-route.decorator';
import type { AuthenticatedUser } from '../common/types';
import { ClientHeaders } from './decorators/client-headers.decorator';
import {
  ListPlatformServiceRequestsQueryDto,
  PlatformServiceRequestParamsDto,
  RejectServiceRequestDto,
  UpdatePricingDto,
  WebClientHeadersDto,
} from './dto';
import { PlatformServiceRequestsService } from './platform-service-requests.service';
import { PricingService } from './pricing.service';

/** Fortis-staff routes for service requests and the price list. */
@Controller('platform')
@PlatformRoute()
export class PlatformServiceRequestsController {
  constructor(
    private readonly serviceRequests: PlatformServiceRequestsService,
    private readonly pricing: PricingService,
  ) {}

  @Get('service-requests')
  @RequiredPlatformPermission(PlatformPermission.REQUEST_READ)
  list(
    @Query() query: ListPlatformServiceRequestsQueryDto,
    @ClientHeaders() _headers: WebClientHeadersDto,
    @CurrentUser() user: AuthenticatedUser | undefined,
  ) {
    return this.serviceRequests.list(user, query);
  }

  @Get('service-requests/:id')
  @RequiredPlatformPermission(PlatformPermission.REQUEST_READ)
  get(
    @Param() params: PlatformServiceRequestParamsDto,
    @ClientHeaders() _headers: WebClientHeadersDto,
    @CurrentUser() user: AuthenticatedUser | undefined,
  ) {
    return this.serviceRequests.get(user, params.id);
  }

  @Post('service-requests/:id/provision')
  @HttpCode(HttpStatus.OK)
  @RequiredPlatformPermission(PlatformPermission.REQUEST_REVIEW)
  provision(
    @Param() params: PlatformServiceRequestParamsDto,
    @ClientHeaders() _headers: WebClientHeadersDto,
    @CurrentUser() user: AuthenticatedUser | undefined,
    @AuditContext() auditContext: AuditRequestContext,
  ) {
    return this.serviceRequests.provision(user, params.id, auditContext);
  }

  @Post('service-requests/:id/reject')
  @HttpCode(HttpStatus.OK)
  @RequiredPlatformPermission(PlatformPermission.REQUEST_REVIEW)
  reject(
    @Param() params: PlatformServiceRequestParamsDto,
    @Body() body: RejectServiceRequestDto,
    @ClientHeaders() _headers: WebClientHeadersDto,
    @CurrentUser() user: AuthenticatedUser | undefined,
    @AuditContext() auditContext: AuditRequestContext,
  ) {
    return this.serviceRequests.reject(
      user,
      params.id,
      body.notes,
      auditContext,
    );
  }

  @Post('service-requests/:id/approve-revoke')
  @HttpCode(HttpStatus.OK)
  @RequiredPlatformPermission(PlatformPermission.REQUEST_REVIEW)
  approveRevoke(
    @Param() params: PlatformServiceRequestParamsDto,
    @ClientHeaders() _headers: WebClientHeadersDto,
    @CurrentUser() user: AuthenticatedUser | undefined,
    @AuditContext() auditContext: AuditRequestContext,
  ) {
    return this.serviceRequests.approveRevoke(user, params.id, auditContext);
  }

  @Get('pricing')
  @RequiredPlatformPermission(PlatformPermission.PRICING_READ)
  getPricing(
    @ClientHeaders() _headers: WebClientHeadersDto,
    @CurrentUser() user: AuthenticatedUser | undefined,
  ) {
    return this.pricing.list(user);
  }

  @Put('pricing')
  @HttpCode(HttpStatus.OK)
  @RequiredPlatformPermission(PlatformPermission.PRICING_MANAGE)
  updatePricing(
    @Body() body: UpdatePricingDto,
    @ClientHeaders() _headers: WebClientHeadersDto,
    @CurrentUser() user: AuthenticatedUser | undefined,
    @AuditContext() auditContext: AuditRequestContext,
  ) {
    return this.pricing.update(user, body, auditContext);
  }
}
