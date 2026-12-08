import { Transform } from 'class-transformer';
import {
  IsIn,
  IsOptional,
  IsString,
  MaxLength,
  MinLength,
} from 'class-validator';

/** Statuses a member may set by hand; activation and revocation have their own routes. */
export const SETTABLE_TERMINAL_STATUSES = ['active', 'maintenance'] as const;
export type SettableTerminalStatus =
  (typeof SETTABLE_TERMINAL_STATUSES)[number];

/** At least one field is required (checked by the service). */
export class UpdateTerminalDto {
  @IsOptional()
  @Transform(({ value }: { value: unknown }) =>
    typeof value === 'string' ? value.trim() : value,
  )
  @IsString()
  @MinLength(1)
  @MaxLength(100)
  name?: string;

  @IsOptional()
  @IsIn(SETTABLE_TERMINAL_STATUSES)
  status?: SettableTerminalStatus;
}
