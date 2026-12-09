import { IsIn, IsOptional, IsUUID } from 'class-validator';
import { KeysetPageQueryDto } from '../../common/dto/keyset-page-query.dto';

export const TERMINAL_STATUSES = [
  'active',
  'inactive',
  'maintenance',
  'revoked',
] as const;
export type TerminalStatus = (typeof TERMINAL_STATUSES)[number];

export class ListTerminalsQueryDto extends KeysetPageQueryDto {
  @IsOptional()
  @IsUUID()
  branchId?: string;

  @IsOptional()
  @IsIn(TERMINAL_STATUSES)
  status?: TerminalStatus;
}
