import { Controller, Get } from '@nestjs/common';
import {
  PlatformPermission,
  RequiredPlatformPermission,
} from '../authorization';
import { CurrentUser } from '../common/decorators/current-user.decorator';
import { PlatformRoute } from '../common/decorators/platform-route.decorator';
import type { AuthenticatedUser } from '../common/types';
import { PlatformDashboardService } from './platform-dashboard.service';
import { requirePlatformUserId } from './utils/platform-user-id.util';

/** Fortis-staff dashboard numbers. */
@Controller('platform/dashboard')
@PlatformRoute()
export class PlatformDashboardController {
  constructor(private readonly dashboard: PlatformDashboardService) {}

  @Get('summary')
  @RequiredPlatformPermission(PlatformPermission.DASHBOARD_READ)
  summary(@CurrentUser() user: AuthenticatedUser | undefined) {
    return this.dashboard.summary(requirePlatformUserId(user));
  }
}
