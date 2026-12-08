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
import {
  PlatformPermission,
  RequiredPlatformPermission,
} from '../authorization';
import { CurrentUser } from '../common/decorators/current-user.decorator';
import { PlatformRoute } from '../common/decorators/platform-route.decorator';
import type { AuthenticatedUser } from '../common/types';
import { BusinessRequestReviewService } from './business-request-review.service';
import { BusinessRequestIdParamDto } from './dto/business-request-id-param.dto';
import { ListBusinessRequestsQueryDto } from './dto/list-business-requests-query.dto';
import { RejectBusinessRequestDto } from './dto/reject-business-request.dto';
import { requirePlatformUserId } from './utils/platform-user-id.util';

/**
 * Fortis-staff review of public business requests. Approving is provisioning
 * (`POST /platform/businesses/create?requested_business_id=`), which marks the
 * request approved in the same transaction as the business insert.
 */
@Controller('platform/business-requests')
@PlatformRoute()
export class BusinessRequestReviewController {
  constructor(private readonly review: BusinessRequestReviewService) {}

  @Get()
  @RequiredPlatformPermission(PlatformPermission.BUSINESS_REQUEST_READ)
  list(
    @Query() query: ListBusinessRequestsQueryDto,
    @CurrentUser() user: AuthenticatedUser | undefined,
  ) {
    return this.review.list(query, requirePlatformUserId(user));
  }

  @Get(':requestId')
  @RequiredPlatformPermission(PlatformPermission.BUSINESS_REQUEST_READ)
  get(
    @Param() params: BusinessRequestIdParamDto,
    @CurrentUser() user: AuthenticatedUser | undefined,
  ) {
    return this.review.get(params.requestId, requirePlatformUserId(user));
  }

  @Post(':requestId/reject')
  @HttpCode(HttpStatus.OK)
  @RequiredPlatformPermission(PlatformPermission.BUSINESS_REQUEST_REVIEW)
  reject(
    @Param() params: BusinessRequestIdParamDto,
    @Body() body: RejectBusinessRequestDto,
    @CurrentUser() user: AuthenticatedUser | undefined,
    @AuditContext() auditContext: AuditRequestContext,
  ) {
    return this.review.reject(
      params.requestId,
      body.notes,
      requirePlatformUserId(user),
      auditContext,
    );
  }
}
