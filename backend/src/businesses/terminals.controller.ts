import {
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  Patch,
  Post,
  Query,
} from '@nestjs/common';
import { AuditContext, type AuditRequestContext } from '../audit-logs';
import {
  BranchId,
  BusinessId,
  Permission,
  RequiredPermission,
} from '../authorization';
import { CurrentUser } from '../common/decorators/current-user.decorator';
import type { AuthenticatedUser } from '../common/types';
import {
  ActivateTerminalDto,
  ListTerminalsQueryDto,
  TerminalIdParamDto,
  UpdateTerminalDto,
} from './dto';
import { TerminalsService } from './terminals.service';

/** Terminal administration: list, activate, update, revoke. */
@Controller('businesses')
export class TerminalsController {
  constructor(private readonly terminals: TerminalsService) {}

  @Get(':businessId/terminals')
  @RequiredPermission(Permission.TERMINAL_READ)
  listTerminals(
    @BusinessId() businessId: string,
    @Query() query: ListTerminalsQueryDto,
    @CurrentUser() user: AuthenticatedUser,
  ) {
    return this.terminals.listTerminals(businessId, user, query);
  }

  @Patch(':businessId/terminals/:terminalId')
  @RequiredPermission(Permission.TERMINAL_UPDATE)
  updateTerminal(
    @BusinessId() businessId: string,
    @Param() params: TerminalIdParamDto,
    @Body() dto: UpdateTerminalDto,
    @CurrentUser() user: AuthenticatedUser,
    @AuditContext() auditContext: AuditRequestContext,
  ) {
    return this.terminals.updateTerminal(
      businessId,
      params.terminalId,
      dto,
      user,
      auditContext,
    );
  }

  @Post(':businessId/terminals/:terminalId/revoke')
  @HttpCode(HttpStatus.OK)
  @RequiredPermission(Permission.TERMINAL_REVOKE)
  revokeTerminal(
    @BusinessId() businessId: string,
    @Param() params: TerminalIdParamDto,
    @CurrentUser() user: AuthenticatedUser,
    @AuditContext() auditContext: AuditRequestContext,
  ) {
    return this.terminals.revokeTerminal(
      businessId,
      params.terminalId,
      user,
      auditContext,
    );
  }

  @Post(':businessId/terminals/:terminalId/reset-activation')
  @HttpCode(HttpStatus.OK)
  @RequiredPermission(Permission.TERMINAL_UPDATE)
  resetActivation(
    @BusinessId() businessId: string,
    @Param() params: TerminalIdParamDto,
    @CurrentUser() user: AuthenticatedUser,
    @AuditContext() auditContext: AuditRequestContext,
  ) {
    return this.terminals.resetActivation(
      businessId,
      params.terminalId,
      user,
      auditContext,
    );
  }

  @Post(':businessId/branches/:branchId/terminals/activate')
  @HttpCode(HttpStatus.OK)
  @RequiredPermission(Permission.TERMINAL_ACTIVATE)
  activateTerminal(
    @BusinessId() businessId: string,
    @BranchId() branchId: string,
    @Body() dto: ActivateTerminalDto,
    @CurrentUser() user: AuthenticatedUser,
    @AuditContext() auditContext: AuditRequestContext,
  ) {
    return this.terminals.activateTerminal(
      businessId,
      branchId,
      dto.terminalCode.trim().toUpperCase(),
      user,
      auditContext,
    );
  }
}
