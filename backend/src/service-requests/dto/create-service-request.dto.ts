import { Transform, Type } from 'class-transformer';
import {
  ArrayMaxSize,
  ArrayMinSize,
  ArrayUnique,
  IsArray,
  IsNotEmpty,
  IsOptional,
  IsString,
  IsUUID,
  Matches,
  MaxLength,
  MinLength,
  ValidateNested,
} from 'class-validator';

const trim = ({ value }: { value: unknown }): unknown =>
  typeof value === 'string' ? value.trim() : value;

const trimEach = ({ value }: { value: unknown }): unknown =>
  Array.isArray(value)
    ? value.map((entry: unknown) =>
        typeof entry === 'string' ? entry.trim() : entry,
      )
    : value;

const MAX_TERMINALS = 20;

/** Terminal names of one request: 1..20 distinct, trimmed, at most 100 characters. */
function TerminalNames() {
  return function (target: object, propertyKey: string): void {
    const decorators = [
      Transform(trimEach),
      IsArray(),
      ArrayMinSize(1),
      ArrayMaxSize(MAX_TERMINALS),
      ArrayUnique((name: unknown) =>
        typeof name === 'string' ? name.toLowerCase() : name,
      ),
      IsString({ each: true }),
      IsNotEmpty({ each: true }),
      MaxLength(100, { each: true }),
    ];
    for (const decorate of decorators) decorate(target, propertyKey);
  };
}

export class BranchDetailsDto {
  @Transform(trim)
  @IsString()
  @IsNotEmpty()
  @MaxLength(160)
  name!: string;

  /** Uppercased by the service; letters, digits, `.`, `_` and `-` only. */
  @Transform(trim)
  @IsString()
  @IsNotEmpty()
  @MaxLength(32)
  @Matches(/^[A-Za-z0-9][A-Za-z0-9._-]*$/, {
    message: 'code may only contain letters, digits, ".", "_" and "-"',
  })
  code!: string;

  @IsOptional()
  @Transform(trim)
  @IsString()
  @MaxLength(255)
  address?: string;

  @IsOptional()
  @Transform(trim)
  @IsString()
  @MaxLength(32)
  contactNumber?: string;

  @TerminalNames()
  terminalNames!: string[];
}

export class CreateBranchRequestDto {
  @ValidateNested()
  @Type(() => BranchDetailsDto)
  branch!: BranchDetailsDto;
}

export class CreateTerminalsRequestDto {
  @IsUUID()
  branchId!: string;

  @TerminalNames()
  terminalNames!: string[];
}

export class CreateTerminalRevokeRequestDto {
  @IsUUID()
  terminalId!: string;

  @Transform(trim)
  @IsString()
  @MinLength(10)
  @MaxLength(500)
  reason!: string;
}

export class CreateBranchRevokeRequestDto {
  @IsUUID()
  branchId!: string;

  @Transform(trim)
  @IsString()
  @MinLength(10)
  @MaxLength(500)
  reason!: string;
}
