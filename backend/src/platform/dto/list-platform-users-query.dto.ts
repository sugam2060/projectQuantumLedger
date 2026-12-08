import { IsIn, IsOptional } from 'class-validator';
import { KeysetPageQueryDto } from '../../common/dto/keyset-page-query.dto';
import { PLATFORM_ROLES, type PlatformRole } from '../../authorization';

export const PLATFORM_USER_STATUSES = [
  'active',
  'disabled',
  'suspended',
] as const;
export type PlatformUserStatus = (typeof PLATFORM_USER_STATUSES)[number];

export class ListPlatformUsersQueryDto extends KeysetPageQueryDto {
  @IsOptional()
  @IsIn(PLATFORM_USER_STATUSES)
  status?: PlatformUserStatus;

  @IsOptional()
  @IsIn(PLATFORM_ROLES)
  role?: PlatformRole;
}
