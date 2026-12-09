import {
  Controller,
  Get,
  Headers,
  Param,
  ParseUUIDPipe,
  Query,
  BadRequestException,
} from '@nestjs/common';
import {
  AuditLogsService,
  ListPlatformBusinessAuditLogsQueryDto,
} from '../audit-logs';
import {
  PlatformPermission,
  RequiredPlatformPermission,
} from '../authorization';
import { CurrentUser } from '../common/decorators/current-user.decorator';
import { PlatformRoute } from '../common/decorators/platform-route.decorator';
import type { AuthenticatedUser } from '../common/types';
import { requirePlatformUserId } from './utils/platform-user-id.util';

const READ_CLIENT_TYPES = ['web', 'mobile', 'desktop'];

/** Fortis-staff read of a business's combined audit trail. */
@Controller('platform')
@PlatformRoute()
export class PlatformAuditLogsController {
  constructor(private readonly auditLogs: AuditLogsService) {}

  @Get('businesses/:businessId/audit-logs')
  @RequiredPlatformPermission(PlatformPermission.AUDIT_READ)
  list(
    @Param('businessId', new ParseUUIDPipe()) businessId: string,
    @Query() query: ListPlatformBusinessAuditLogsQueryDto,
    @Headers('x-client-type') clientType: string | undefined,
    @CurrentUser() user: AuthenticatedUser | undefined,
  ) {
    if (
      typeof clientType !== 'string' ||
      !READ_CLIENT_TYPES.includes(clientType)
    ) {
      throw new BadRequestException('A valid x-client-type header is required');
    }
    return this.auditLogs.listForPlatformBusiness(
      requirePlatformUserId(user),
      businessId,
      query,
    );
  }
}
