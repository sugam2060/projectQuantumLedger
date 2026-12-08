import { Controller, Get, Query } from '@nestjs/common';
import { BusinessId, Permission, RequiredPermission } from '../authorization';
import { CurrentUser } from '../common/decorators/current-user.decorator';
import type { AuthenticatedUser } from '../common/types';
import { AuditLogsService } from './audit-logs.service';
import { ListAuditLogsQueryDto } from './dto/list-audit-logs-query.dto';

/** Read side of the business audit trail. */
@Controller('businesses')
export class AuditLogsController {
  constructor(private readonly auditLogs: AuditLogsService) {}

  @Get(':businessId/audit-logs')
  @RequiredPermission(Permission.AUDIT_READ)
  list(
    @BusinessId() businessId: string,
    @Query() query: ListAuditLogsQueryDto,
    @CurrentUser() user: AuthenticatedUser,
  ) {
    return this.auditLogs.listForBusiness(businessId, user, query);
  }
}
