import {
  IsDateString,
  IsOptional,
  IsString,
  IsUUID,
  Matches,
  MaxLength,
} from 'class-validator';
import { KeysetPageQueryDto } from '../../common/dto/keyset-page-query.dto';

const TIMESTAMP_WITH_TIMEZONE =
  /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d+)?(?:Z|[+-]\d{2}:\d{2})$/;

/** Query of `GET /platform/businesses/:businessId/audit-logs`. */
export class ListPlatformBusinessAuditLogsQueryDto extends KeysetPageQueryDto {
  @IsOptional()
  @IsUUID()
  branchId?: string;

  @IsOptional()
  @IsUUID()
  terminalId?: string;

  /** Exact action: a platform action (`branch.created`) or access event type (`LOGIN_SUCCESS`). */
  @IsOptional()
  @IsString()
  @MaxLength(100)
  @Matches(/^[A-Za-z0-9_.:-]+$/)
  action?: string;

  @IsOptional()
  @IsDateString({ strict: true })
  @Matches(TIMESTAMP_WITH_TIMEZONE)
  from?: string;

  @IsOptional()
  @IsDateString({ strict: true })
  @Matches(TIMESTAMP_WITH_TIMEZONE)
  to?: string;
}
