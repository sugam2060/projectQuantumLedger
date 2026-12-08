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

export class ListAuditLogsQueryDto extends KeysetPageQueryDto {
  /** Exact event type, e.g. `TERMINAL_ACTIVATED`. */
  @IsOptional()
  @IsString()
  @MaxLength(100)
  @Matches(/^[A-Z0-9_]+$/)
  eventType?: string;

  @IsOptional()
  @IsUUID()
  userId?: string;

  @IsOptional()
  @IsUUID()
  terminalId?: string;

  @IsOptional()
  @IsDateString({ strict: true })
  @Matches(TIMESTAMP_WITH_TIMEZONE)
  from?: string;

  @IsOptional()
  @IsDateString({ strict: true })
  @Matches(TIMESTAMP_WITH_TIMEZONE)
  to?: string;
}
