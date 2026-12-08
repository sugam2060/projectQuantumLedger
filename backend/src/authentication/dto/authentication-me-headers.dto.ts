import { Transform } from 'class-transformer';
import { IsBoolean, IsEnum, IsUUID, ValidateIf } from 'class-validator';
import { ClientType } from './client-login.dto';

/** `x-initial-load`: absent or "true" is true, "false" is false, anything else fails validation. */
export const parseInitialLoadHeader = ({ value }: { value: unknown }) => {
  if (value === undefined || value === 'true') return true;
  if (value === 'false') return false;
  return value;
};

export class AuthenticationMeHeadersDto {
  @IsEnum(ClientType)
  clientType!: ClientType;

  @ValidateIf(
    (headers: AuthenticationMeHeadersDto) =>
      headers.clientType !== ClientType.WEB || headers.terminalId !== undefined,
  )
  @IsUUID()
  terminalId?: string;

  @Transform(parseInitialLoadHeader)
  @IsBoolean()
  initialLoad = true;
}
