import { IsIn, IsOptional } from 'class-validator';
import { KeysetPageQueryDto } from '../../common/dto/keyset-page-query.dto';

export const PLATFORM_INVITATION_STATUSES = [
  'open',
  'accepted',
  'revoked',
  'expired',
] as const;
export type PlatformInvitationStatus =
  (typeof PLATFORM_INVITATION_STATUSES)[number];

export class ListPlatformInvitationsQueryDto extends KeysetPageQueryDto {
  @IsOptional()
  @IsIn(PLATFORM_INVITATION_STATUSES)
  status?: PlatformInvitationStatus;
}
