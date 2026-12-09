import {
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
import { InvitationIdParamDto } from './dto/invitation-id-param.dto';
import { ListPlatformInvitationsQueryDto } from './dto/list-platform-invitations-query.dto';
import { PlatformInvitationsService } from './platform-invitations.service';
import { requirePlatformUserId } from './utils/platform-user-id.util';

/** Fortis-staff invitations: list and revoke (inviting is in PlatformUsersController). */
@Controller('platform/users/invitations')
@PlatformRoute()
export class PlatformInvitationsController {
  constructor(private readonly invitations: PlatformInvitationsService) {}

  @Get()
  @RequiredPlatformPermission(PlatformPermission.INVITATION_READ)
  list(
    @Query() query: ListPlatformInvitationsQueryDto,
    @CurrentUser() user: AuthenticatedUser | undefined,
  ) {
    return this.invitations.list(query, requirePlatformUserId(user));
  }

  @Post(':invitationId/revoke')
  @HttpCode(HttpStatus.OK)
  @RequiredPlatformPermission(PlatformPermission.INVITATION_REVOKE)
  revoke(
    @Param() params: InvitationIdParamDto,
    @CurrentUser() user: AuthenticatedUser | undefined,
    @AuditContext() auditContext: AuditRequestContext,
  ) {
    return this.invitations.revoke(
      params.invitationId,
      requirePlatformUserId(user),
      auditContext,
    );
  }
}
