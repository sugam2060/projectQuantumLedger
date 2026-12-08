import { IsIn, IsOptional } from 'class-validator';
import { PLATFORM_ROLES, type PlatformRole } from '../../authorization';

/** Statuses a staff account can be moved to through the API. */
export const SETTABLE_PLATFORM_USER_STATUSES = ['active', 'disabled'] as const;
export type SettablePlatformUserStatus =
  (typeof SETTABLE_PLATFORM_USER_STATUSES)[number];

/** At least one field is required (checked by the service). */
export class UpdatePlatformUserDto {
  @IsOptional()
  @IsIn(PLATFORM_ROLES)
  role?: PlatformRole;

  @IsOptional()
  @IsIn(SETTABLE_PLATFORM_USER_STATUSES)
  status?: SettablePlatformUserStatus;
}
