import { IsIn, IsOptional } from 'class-validator';
import { KeysetPageQueryDto } from '../../common/dto/keyset-page-query.dto';

export const BUSINESS_REQUEST_STATUSES = [
  'pending',
  'approved',
  'rejected',
] as const;
export type BusinessRequestStatus = (typeof BUSINESS_REQUEST_STATUSES)[number];

export class ListBusinessRequestsQueryDto extends KeysetPageQueryDto {
  @IsOptional()
  @IsIn(BUSINESS_REQUEST_STATUSES)
  status?: BusinessRequestStatus;
}
